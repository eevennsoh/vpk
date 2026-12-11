import { execFileSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const vpkRoot = resolve(import.meta.dirname, "..");
const { values, positionals: [project, nativePath, extra] } = parseArgs({
	options: { saved: { type: "boolean" } },
	allowPositionals: true,
});
const directoryName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

if (!directoryName.test(project ?? "") || !nativePath || extra !== undefined) {
	throw new Error("Usage: pnpm run refresh:protobox-previews <project-slug> <personal-checkout> [--saved]");
}

const manifestPath = join(vpkRoot, "components/projects", project, "harvested-previews.json");
const manifest = await readFile(manifestPath, "utf8").catch((error) => {
	if (error.code === "ENOENT") return undefined;
	throw error;
});

async function readPreview(directory) {
	try {
		const record = JSON.parse(await readFile(join(directory, "latest.json"), "utf8"));
		if (typeof record?.buildId !== "string" || !directoryName.test(record.buildId)) return undefined;
		await access(join(directory, "builds", record.buildId, "index.html"));
		return record;
	} catch (error) {
		if (error.code === "ENOENT" || error instanceof SyntaxError) return undefined;
		throw error;
	}
}

if (manifest === undefined) {
	console.log(`No harvested previews are registered for ${project}.`);
} else {
	const previews = JSON.parse(manifest);
	if (!Array.isArray(previews)) throw new Error(`Expected a list of previews in ${manifestPath}`);
	const checkout = resolve(nativePath);
	const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
	const revision = git("rev-parse", "HEAD");
	const branch = git("branch", "--show-current");
	const dirty = Boolean(git("status", "--porcelain"));

	for (const { name, directory, script, routes, live } of previews) {
		try {
			const hasSavedBuild = directory !== undefined || script !== undefined;
			if (typeof name !== "string" || !name || !Array.isArray(routes) || !routes.length
				|| routes.some((route) => typeof route !== "string" || !route.startsWith("/") || route.startsWith("//"))
				|| (live !== undefined && typeof live !== "boolean")
				|| (hasSavedBuild && (!directoryName.test(directory) || !/^[a-z][a-z0-9:-]+$/u.test(script)))
				|| (!live && !hasSavedBuild)) {
				throw new Error(`Invalid preview entry in ${manifestPath}`);
			}
			if (live && !values.saved) {
				console.log(`${name} is registered for live preview from ${branch} at ${revision.slice(0, 11)}${dirty ? " with local edits" : ""}.`);
				for (const route of routes) console.log(`  ${route}`);
				continue;
			}
			if (!hasSavedBuild) {
				console.log(`${name} has no saved build registered.`);
				continue;
			}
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
			console.log(`${name} ${current ? "already serves" : "rebuilt from"} ${revision.slice(0, 11)}.`);
			for (const route of routes) console.log(`  ${route}`);
		} catch (error) {
			console.error(`${name} refresh failed. ${error.message}`);
			process.exitCode = 1;
		}
	}
}
