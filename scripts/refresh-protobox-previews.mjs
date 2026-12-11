import { execFileSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { hasSavedProtoboxBuild, isProtoboxSlug, protoboxPreviewProblem, protoboxRecordPath, readProtoboxRecord } from "./lib/protobox-links.mjs";

const vpkRoot = resolve(import.meta.dirname, "..");
const { values, positionals: [project, nativePath, extra] } = parseArgs({
	options: { saved: { type: "boolean" } },
	allowPositionals: true,
});

if (!isProtoboxSlug(project) || !nativePath || extra !== undefined) {
	throw new Error("Usage: pnpm run refresh:protobox-previews <project-slug> <personal-checkout> [--saved]");
}

const record = await readProtoboxRecord(vpkRoot, project);

async function readPreview(directory) {
	try {
		const latest = JSON.parse(await readFile(join(directory, "latest.json"), "utf8"));
		if (!isProtoboxSlug(latest?.buildId)) return undefined;
		await access(join(directory, "builds", latest.buildId, "index.html"));
		return latest;
	} catch (error) {
		if (error.code === "ENOENT" || error instanceof SyntaxError) return undefined;
		throw error;
	}
}

if (!record || (!record.previews.length && !record.live)) {
	console.log(`No harvested previews are registered for ${project}.`);
} else {
	const checkout = resolve(nativePath);
	const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
	const revision = git("rev-parse", "HEAD");
	const branch = git("branch", "--show-current");
	const dirty = Boolean(git("status", "--porcelain"));
	const reportLive = (name, routes) => {
		console.log(`${name} is registered for live preview from ${branch} at ${revision.slice(0, 11)}${dirty ? " with local edits" : ""}.`);
		for (const route of routes) console.log(`  ${route}`);
	};

	// A live preview follows the checkout as it is, so it has nothing to rebuild.
	// `--saved` refreshes the saved builds that back those previews instead.
	if (record.live && !values.saved) reportLive(record.name, record.routes);

	// Components that share one build are separate entries with the same
	// directory and script. The build runs once and every entry reports it.
	const builds = new Map();

	for (const preview of record.previews) {
		const { name, directory, script, routes, live } = preview;
		try {
			const problem = protoboxPreviewProblem(preview);
			if (problem) throw new Error(`Invalid preview entry in ${protoboxRecordPath(vpkRoot, project)}: ${problem}.`);
			if (live && !values.saved) {
				reportLive(name, routes);
				continue;
			}
			if (!hasSavedProtoboxBuild(preview)) {
				console.log(`${name} has no saved build registered.`);
				continue;
			}
			const build = builds.get(directory) ?? { script };
			if (build.script !== script) throw new Error(`An earlier entry builds ${directory} with ${build.script}.`);
			if (!builds.has(directory)) {
				builds.set(directory, build);
				try {
					const output = join(vpkRoot, "output/protobox", project, directory);
					const previous = await readPreview(output);
					const current = previous?.revision === revision && previous.branch === branch && previous.buildIncludesUncommittedEdits === false && !dirty;
					if (!current) {
						execFileSync("pnpm", ["run", script, checkout], { cwd: vpkRoot, stdio: "inherit" });
						const published = await readPreview(output);
						if (published?.revision !== revision || published.branch !== branch) {
							throw new Error("The build did not publish the verified checkout revision.");
						}
					}
					build.outcome = current ? "already serves" : "rebuilt from";
				} catch (error) {
					build.failure = error;
				}
			}
			if (build.failure) throw build.failure;
			console.log(`${name} ${build.outcome} ${revision.slice(0, 11)}.`);
			for (const route of routes) console.log(`  ${route}`);
		} catch (error) {
			console.error(`${name} refresh failed. ${error.message}`);
			process.exitCode = 1;
		}
	}
}
