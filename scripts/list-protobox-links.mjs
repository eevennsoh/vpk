import { existsSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { protoboxCloneBuildDirectory, readProtoboxClones } from "../lib/protobox-clones.mjs";
import { hasSavedProtoboxBuild, listProtoboxRecords, mainCheckout, protoboxCloneRoutes, protoboxPreviewProblem } from "./lib/protobox-links.mjs";

async function readJson(file) {
	try {
		return JSON.parse(await readFile(file, "utf8"));
	} catch (error) {
		if (error.code === "ENOENT" || error.code === "ENOTDIR" || error instanceof SyntaxError) return undefined;
		throw error;
	}
}

/** The revision a saved build was made from, or null when there is none. */
async function readBuild(directory) {
	const latest = await readJson(join(directory, "latest.json"));
	return typeof latest?.revision === "string"
		? { branch: latest.branch, revision: latest.revision, includesUncommittedEdits: latest.buildIncludesUncommittedEdits === true }
		: null;
}

/**
 * Joins each tracked record with the local preview state: the saved connection,
 * the build each component preview currently serves, and the project's clones. That state is ignored
 * output, so a worktree usually has none and the main checkout holds it;
 * `stateRoots` lists the checkouts to look in, first match first.
 */
export async function collectProtoboxLinks(root, stateRoots = [root]) {
	const records = await listProtoboxRecords(root);
	return Promise.all(records.map(async ({ slug, record }) => {
		const stateRoot = stateRoots.find((candidate) => existsSync(join(candidate, "output/protobox", slug)));
		const local = join(stateRoot ?? root, "output/protobox", slug);
		const connection = await readJson(join(local, "connection.json"));
		const selected = connection?.[connection.selectedCheckout];
		const previews = await Promise.all(record.previews.map(async (preview) => {
			const problem = protoboxPreviewProblem(preview);
			return {
				...preview,
				...(problem ? { problem } : {}),
				build: problem || !hasSavedProtoboxBuild(preview) ? null : await readBuild(join(local, preview.directory)),
			};
		}));
		const clones = await Promise.all((await readProtoboxClones(stateRoot ?? root, slug)).map(async (clone) => ({
			...clone,
			routes: protoboxCloneRoutes(record, clone),
			build: await readBuild(join(local, protoboxCloneBuildDirectory(clone.slug))),
		})));
		return {
			slug,
			name: record.name,
			native: record.native ?? null,
			live: record.live === true,
			routes: record.routes,
			stateRoot: stateRoot ?? null,
			connection: typeof selected?.branch === "string"
				? { checkout: connection.selectedCheckout, branch: selected.branch, runtimeMode: connection.runtimeMode }
				: null,
			previews,
			clones,
		};
	}));
}

function savedBuildLine(build) {
	return build
		? `    Saved build: ${build.revision.slice(0, 11)} from ${build.branch || "detached HEAD"}${build.includesUncommittedEdits ? ", with uncommitted edits" : ""}`
		: "    Saved build: none here";
}

export function formatProtoboxLinks(links) {
	if (!links.length) return "No Protobox projects are linked to VPK.";
	const lines = [];
	let routeCount = 0;
	let previewCount = 0;
	const shownLive = "    Shown live from the connected checkout";
	let cloneCount = 0;
	for (const { slug, name, native, live, routes, stateRoot, connection, previews, clones } of links) {
		lines.push(`${name} (${slug})`);
		if (native) lines.push(`  Native source: ${native.projectPath}, team branch ${native.teamBranch}`);
		lines.push(connection
			? `  Local preview: serves ${connection.branch} (${connection.checkout} checkout, ${connection.runtimeMode})`
			: "  Local preview: not connected");
		if (stateRoot) lines.push(`  Local state: ${stateRoot}`);
		lines.push("  Project");
		if (live) lines.push(shownLive);
		for (const route of routes) lines.push(`    ${route}`);
		routeCount += routes.length;
		for (const preview of previews) {
			const { name: previewName, directory, script, routes: previewRoutes, build, problem } = preview;
			lines.push(`  ${previewName}`);
			if (problem) {
				lines.push(`    Invalid entry: ${problem}`);
				continue;
			}
			previewCount += 1;
			routeCount += previewRoutes.length;
			if (preview.live) lines.push(shownLive);
			if (hasSavedProtoboxBuild(preview)) {
				const sharedWith = previews.filter((other) => other.name !== previewName && other.directory === directory && !other.problem).map((other) => other.name);
				lines.push(`    Built by: pnpm run ${script}${sharedWith.length ? ` (one build, shared with ${sharedWith.join(", ")})` : ""}`);
				lines.push(savedBuildLine(build));
			}
			for (const route of previewRoutes) lines.push(`    ${route}`);
		}
		for (const clone of clones) {
			cloneCount += 1;
			routeCount += clone.routes.length;
			lines.push(`  Clone: ${clone.name} (${clone.slug})`);
			lines.push(`    Branch ${clone.branch}, copied from ${clone.source}`);
			lines.push(`    Shows: ${clone.scope === "project" ? "the whole project" : clone.scope.join(", ")}`);
			lines.push(`    Built by: pnpm run protobox:clone build ${slug} ${clone.slug}`);
			lines.push(savedBuildLine(clone.build));
			for (const route of clone.routes) lines.push(`    ${route}`);
		}
		lines.push("");
	}
	const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;
	const counts = [plural(links.length, "project"), plural(previewCount, "component preview"), ...(cloneCount ? [plural(cloneCount, "clone")] : []), plural(routeCount, "route")];
	lines.push(`${counts.join(", ")}.`);
	return lines.join("\n");
}

const entry = process.argv[1];
if (entry && existsSync(entry) && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
	const root = resolve(import.meta.dirname, "..");
	const links = await collectProtoboxLinks(root, [root, mainCheckout(root)].filter(Boolean));
	console.log(process.argv.includes("--json") ? JSON.stringify(links, null, "\t") : formatProtoboxLinks(links));
	if (links.some(({ previews }) => previews.some(({ problem }) => problem))) process.exitCode = 1;
}
