import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { protoboxCloneCovers, protoboxCloneRoute } from "../../lib/protobox-clones.mjs";

/**
 * The tracked record of what a VPK project shows from a Protobox prototype:
 * `components/projects/<slug>/protobox.json`. It names the project's own
 * routes and every component preview built from the native checkout.
 */
export const PROTOBOX_RECORD = "protobox.json";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const scriptPattern = /^[a-z][a-z0-9:-]+$/u;

export function isProtoboxSlug(value) {
	return typeof value === "string" && slugPattern.test(value);
}

export function protoboxRecordPath(root, slug) {
	return join(root, "components/projects", slug, PROTOBOX_RECORD);
}

function isRouteList(value) {
	return Array.isArray(value) && value.length > 0 && value.every((route) => typeof route === "string" && route.startsWith("/") && !route.startsWith("//"));
}

/** Whether an entry names a saved build: a build directory and the script that fills it. */
export function hasSavedProtoboxBuild(preview) {
	return preview?.directory !== undefined || preview?.script !== undefined;
}

/**
 * Returns what is wrong with one component preview entry, or undefined. An
 * entry is shown live from the connected checkout (`"live": true`), from a
 * saved build (`directory` and `script`), or live with the build as fallback.
 */
export function protoboxPreviewProblem(preview) {
	if (typeof preview?.name !== "string" || !preview.name) return "a preview needs a name";
	if (preview.live !== undefined && typeof preview.live !== "boolean") return `${preview.name} needs live to be true or false`;
	if (hasSavedProtoboxBuild(preview)) {
		if (!isProtoboxSlug(preview.directory)) return `${preview.name} needs a lowercase build directory`;
		if (typeof preview.script !== "string" || !scriptPattern.test(preview.script)) return `${preview.name} needs a package script that builds it`;
	} else if (!preview.live) {
		return `${preview.name} needs a saved build or a live preview`;
	}
	if (!isRouteList(preview.routes)) return `${preview.name} needs the VPK routes that show it`;
	return undefined;
}

/** Reads one project's record. Returns undefined when the project has none. */
export async function readProtoboxRecord(root, slug) {
	const file = protoboxRecordPath(root, slug);
	const source = await readFile(file, "utf8").catch((error) => {
		if (error.code === "ENOENT" || error.code === "ENOTDIR") return undefined;
		throw error;
	});
	if (source === undefined) return undefined;

	const record = JSON.parse(source);
	const native = record?.native;
	if (typeof record?.name !== "string" || !record.name || !isRouteList(record.routes) || !Array.isArray(record.previews)
		|| (record.live !== undefined && typeof record.live !== "boolean")
		|| (native !== undefined && (typeof native?.projectPath !== "string" || typeof native.teamBranch !== "string"))) {
		throw new Error(`Expected a name, the project's routes, and a list of previews in ${file}`);
	}
	const clone = record.clone;
	if (clone !== undefined && (typeof clone?.script !== "string" || !scriptPattern.test(clone.script)
		|| (clone.install !== undefined && (typeof clone.install !== "string" || !clone.install.trim()))
		|| (clone.skipRoutes !== undefined && !isRouteList(clone.skipRoutes)))) {
		throw new Error(`Expected clone to name the package script that builds a clone in ${file}`);
	}
	return record;
}

/**
 * The VPK routes that show a clone: the project's own routes for a project
 * clone, plus the routes of every component it covers. Routes the record lists
 * under `clone.skipRoutes` cannot show a clone and are left out.
 */
export function protoboxCloneRoutes(record, clone) {
	const skipped = new Set(record.clone?.skipRoutes ?? []);
	const components = record.previews.filter((preview) => !protoboxPreviewProblem(preview) && protoboxCloneCovers(clone, preview.directory));
	return [...(clone.scope === "project" ? record.routes : []), ...components.flatMap(({ routes }) => routes)]
		.filter((route) => !skipped.has(route))
		.map((route) => protoboxCloneRoute(route, clone.slug));
}

/** The checkout that owns the shared Git directory, when `root` is a worktree of it. */
export function mainCheckout(root) {
	try {
		const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
		const main = dirname(common);
		return main === root ? undefined : main;
	} catch {
		return undefined;
	}
}

/** Every project that records a Protobox link, in slug order. */
export async function listProtoboxRecords(root) {
	const entries = await readdir(join(root, "components/projects"), { withFileTypes: true });
	const slugs = entries.filter((entry) => entry.isDirectory() && isProtoboxSlug(entry.name)).map((entry) => entry.name).sort();
	const records = await Promise.all(slugs.map(async (slug) => ({ slug, record: await readProtoboxRecord(root, slug) })));
	return records.filter(({ record }) => record !== undefined);
}
