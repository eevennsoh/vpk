import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";

/**
 * A clone is a side branch of a Protobox prototype with its own worktree: a
 * copy to try another direction in without touching the personal or team
 * branch. This checkout's clones are listed in ignored
 * `output/protobox/<project>/clones.json`, next to the saved connection.
 *
 * A branch always holds the whole prototype, so `scope` only says what VPK
 * shows from it: `"project"` for the project and every component, or the
 * build directories of the components it was made for.
 *
 * @typedef {{ slug: string, name: string, branch: string, worktree: string, source: string, scope: "project" | string[] }} ProtoboxClone
 */

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
// One Git ref segment per part: no spaces, control characters or ref syntax.
const branchPattern = /^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/u;

/** @param {unknown} value @returns {value is string} */
export function isProtoboxCloneSlug(value) {
	return typeof value === "string" && value.length <= 40 && slugPattern.test(value);
}

/** @param {string} root @param {string} project */
export function protoboxClonesPath(root, project) {
	return join(root, "output/protobox", project, "clones.json");
}

/** The directory under `output/protobox/<project>/` that holds a clone's saved build. @param {string} slug */
export function protoboxCloneBuildDirectory(slug) {
	return `clone-${slug}`;
}

/**
 * Names a clone's branch after the branch it copies. The native repository
 * names prototype branches `<team>/<prototype>/<user>`, so the clone of
 * `jira/butter/esoh` called `compact` is `jira/butter-compact/esoh`.
 * @param {string} source @param {string} slug
 */
export function protoboxCloneBranch(source, slug) {
	const parts = source.split("/");
	if (parts.length !== 3 || parts.some((part) => !part)) return undefined;
	return `${parts[0]}/${parts[1]}-${slug}/${parts[2]}`;
}

/** Returns what is wrong with one clone entry, or undefined. @param {any} clone */
export function protoboxCloneProblem(clone) {
	if (!isProtoboxCloneSlug(clone?.slug)) return "a clone needs a lowercase slug";
	if (typeof clone.name !== "string" || !clone.name) return `${clone.slug} needs a name`;
	for (const key of ["branch", "source"]) {
		if (typeof clone[key] !== "string" || !branchPattern.test(clone[key])) return `${clone.slug} needs a ${key} branch`;
	}
	if (typeof clone.worktree !== "string" || !isAbsolute(clone.worktree)) return `${clone.slug} needs its worktree path`;
	const components = clone.scope;
	if (components !== "project" && !(Array.isArray(components) && components.length > 0 && components.every((directory) => slugPattern.test(directory)))) {
		return `${clone.slug} needs a scope: "project" or the components it covers`;
	}
	return undefined;
}

/** Whether VPK shows `surface` from this clone: `"project"` or a component's build directory. @param {ProtoboxClone} clone @param {string} surface */
export function protoboxCloneCovers(clone, surface) {
	return clone.scope === "project" || clone.scope.includes(surface);
}

/** Adds the clone to a VPK route. @param {string} route @param {string} slug */
export function protoboxCloneRoute(route, slug) {
	return `${route}${route.includes("?") ? "&" : "?"}clone=${slug}`;
}

/** This checkout's valid clones of a project. @param {string} root @param {string} project @returns {Promise<ProtoboxClone[]>} */
export async function readProtoboxClones(root, project) {
	try {
		const { clones } = JSON.parse(await readFile(protoboxClonesPath(root, project), "utf8"));
		return Array.isArray(clones) ? clones.filter((clone) => !protoboxCloneProblem(clone)) : [];
	} catch (error) {
		if (/** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT" || error instanceof SyntaxError) return [];
		throw error;
	}
}

/** @param {string} root @param {string} project @param {ProtoboxClone[]} clones */
export async function writeProtoboxClones(root, project, clones) {
	const file = protoboxClonesPath(root, project);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(`${file}.pending`, `${JSON.stringify({ clones }, null, "\t")}\n`);
	await rename(`${file}.pending`, file);
}
