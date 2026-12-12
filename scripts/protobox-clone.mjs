import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import {
	isProtoboxCloneSlug, protoboxCloneBranch, protoboxCloneBuildDirectory, readProtoboxClones, writeProtoboxClones,
} from "../lib/protobox-clones.mjs";
import { isProtoboxSlug, mainCheckout, protoboxCloneRoutes, protoboxPreviewProblem, readProtoboxRecord } from "./lib/protobox-links.mjs";

const usage = [
	"Usage:",
	"  pnpm run protobox:clone create <project> <clone> [--component <directory>]... [--name <text>] [--from <checkout>] [--branch <name>] [--skip-install]",
	"  pnpm run protobox:clone build <project> <clone>",
	"  pnpm run protobox:clone sync <project> [<clone>]",
	"  pnpm run protobox:clone remove <project> <clone>",
].join("\n");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

async function readProject(root, project) {
	if (!isProtoboxSlug(project)) throw new Error(usage);
	const record = await readProtoboxRecord(root, project);
	if (!record) throw new Error(`${project} has no Protobox link record.`);
	return record;
}

async function findClone(root, project, slug) {
	const clones = await readProtoboxClones(root, project);
	const clone = clones.find((candidate) => candidate.slug === slug);
	if (!clone) throw new Error(`No clone named ${slug} is registered for ${project} in ${root}.`);
	return { clone, clones };
}

/** The checkout a clone copies: the one given, or the connected personal checkout. */
async function sourceCheckout(root, project, from) {
	if (from) return resolve(from);
	for (const stateRoot of [root, mainCheckout(root)].filter(Boolean)) {
		const connection = await readFile(join(stateRoot, "output/protobox", project, "connection.json"), "utf8").then(JSON.parse).catch(() => undefined);
		if (typeof connection?.personal?.worktree === "string") return connection.personal.worktree;
	}
	throw new Error(`Connect ${project} to VPK first, or pass --from <personal-checkout>.`);
}

/**
 * Creates a clone: a new native branch at the tip of the personal branch, in
 * its own worktree beside the personal one, registered in this VPK checkout.
 * Without `components` VPK shows the whole project from it; with them, only
 * those components.
 */
export async function createProtoboxClone({ root, project, slug, name, components = [], from, branch, install = true }) {
	if (!isProtoboxCloneSlug(slug)) throw new Error("Name the clone with lowercase letters, numbers and single hyphens.");
	const record = await readProject(root, project);
	if (!record.clone) throw new Error(`${project} does not say how to build a clone. Add "clone" to its link record first.`);
	const clones = await readProtoboxClones(root, project);
	if (clones.some((clone) => clone.slug === slug)) throw new Error(`${project} already has a clone named ${slug}.`);

	const directories = record.previews.filter((preview) => !protoboxPreviewProblem(preview) && preview.directory).map(({ directory }) => directory);
	const unknown = components.filter((directory) => !directories.includes(directory));
	if (unknown.length) throw new Error(`${project} has no component named ${unknown.join(", ")}. Choose from ${directories.join(", ")}.`);

	const source = await sourceCheckout(root, project, from);
	const sourceBranch = git(source, "branch", "--show-current");
	if (!sourceBranch) throw new Error(`${source} is not on a branch.`);
	const cloneBranch = branch ?? protoboxCloneBranch(sourceBranch, slug);
	if (!cloneBranch) throw new Error(`${sourceBranch} is not a <team>/<prototype>/<user> branch. Pass --branch <name> for the clone.`);
	if (cloneBranch === sourceBranch || cloneBranch === record.native?.teamBranch) throw new Error("A clone needs a branch of its own.");
	const worktree = join(dirname(source), `${cloneBranch.replaceAll("/", "-")}--vpk-clone`);
	if (existsSync(worktree)) throw new Error(`${worktree} already exists.`);

	const leftBehind = Boolean(git(source, "status", "--porcelain"));
	git(source, "worktree", "add", "-b", cloneBranch, worktree, sourceBranch);
	const clone = { slug, name: name || slug, branch: cloneBranch, worktree, source: sourceBranch, scope: components.length ? components : "project" };
	await writeProtoboxClones(root, project, [...clones, clone]);
	if (install && record.clone.install) {
		const [command, ...args] = record.clone.install.trim().split(/\s+/u);
		execFileSync(command, args, { cwd: worktree, stdio: "inherit" });
	}
	return { clone, routes: protoboxCloneRoutes(record, clone), leftBehind };
}

/** Builds the clone's saved snapshot, which is what its VPK routes show. */
export async function buildProtoboxClone({ root, project, slug }) {
	const record = await readProject(root, project);
	await findClone(root, project, slug);
	if (!record.clone) throw new Error(`${project} does not say how to build a clone.`);
	execFileSync("pnpm", ["run", record.clone.script, slug], { cwd: root, stdio: "inherit" });
}

/**
 * Merges the branch each clone copies into it, so a clone keeps receiving what
 * lands on the personal branch. A clone with uncommitted edits is left alone;
 * a conflicted merge is left in its worktree to resolve.
 */
export async function syncProtoboxClones({ root, project, slug }) {
	await readProject(root, project);
	const clones = slug ? [(await findClone(root, project, slug)).clone] : await readProtoboxClones(root, project);
	return clones.map((clone) => {
		if (git(clone.worktree, "status", "--porcelain")) return { clone, outcome: "has uncommitted edits" };
		const before = git(clone.worktree, "rev-parse", "HEAD");
		try {
			git(clone.worktree, "merge", "--no-edit", clone.source);
		} catch (error) {
			const conflicts = git(clone.worktree, "diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean);
			if (!conflicts.length) throw error;
			return { clone, outcome: "conflicts", conflicts };
		}
		return { clone, outcome: git(clone.worktree, "rev-parse", "HEAD") === before ? "already current" : "merged" };
	});
}

/** Forgets a clone in VPK and deletes its saved builds. The native branch and worktree are kept. */
export async function removeProtoboxClone({ root, project, slug }) {
	await readProject(root, project);
	const { clone, clones } = await findClone(root, project, slug);
	await writeProtoboxClones(root, project, clones.filter((candidate) => candidate !== clone));
	await rm(join(root, "output/protobox", project, protoboxCloneBuildDirectory(slug)), { recursive: true, force: true });
	return clone;
}

async function main(root) {
	const { values, positionals: [command, project, slug, extra] } = parseArgs({
		options: {
			component: { type: "string", multiple: true },
			name: { type: "string" },
			from: { type: "string" },
			branch: { type: "string" },
			"skip-install": { type: "boolean" },
		},
		allowPositionals: true,
	});
	if (!command || !project || extra !== undefined || (!slug && command !== "sync")) throw new Error(usage);

	if (command === "create") {
		const { clone, routes, leftBehind } = await createProtoboxClone({
			root, project, slug, name: values.name, components: values.component, from: values.from, branch: values.branch, install: !values["skip-install"],
		});
		console.log(`Created ${clone.name}: branch ${clone.branch} from ${clone.source}.`);
		console.log(`  Worktree: ${clone.worktree}`);
		if (leftBehind) console.log(`  Uncommitted edits on ${clone.source} are not in the clone.`);
		console.log(`  Shows: ${clone.scope === "project" ? "the whole project" : clone.scope.join(", ")}`);
		for (const route of routes) console.log(`    ${route}`);
		console.log(`Build it before opening those routes: pnpm run protobox:clone build ${project} ${slug}`);
	} else if (command === "build") {
		await buildProtoboxClone({ root, project, slug });
	} else if (command === "sync") {
		const results = await syncProtoboxClones({ root, project, slug });
		if (!results.length) console.log(`${project} has no clones in ${root}.`);
		for (const { clone, outcome, conflicts } of results) {
			if (outcome === "merged") console.log(`${clone.slug}: merged ${clone.source}. Rebuild it to show the result.`);
			else if (outcome === "already current") console.log(`${clone.slug}: already has ${clone.source}.`);
			else if (outcome === "conflicts") console.error(`${clone.slug}: ${clone.source} conflicts in ${conflicts.join(", ")}. Resolve the merge in ${clone.worktree}.`);
			else console.error(`${clone.slug}: skipped, ${clone.worktree} has uncommitted edits.`);
			if (outcome === "conflicts" || outcome === "has uncommitted edits") process.exitCode = 1;
		}
	} else if (command === "remove") {
		const clone = await removeProtoboxClone({ root, project, slug });
		console.log(`Removed ${clone.name} from VPK and deleted its saved builds.`);
		console.log(`Its branch ${clone.branch} and worktree ${clone.worktree} are untouched.`);
	} else {
		throw new Error(usage);
	}
}

const entry = process.argv[1];
if (entry && existsSync(entry) && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
	await main(resolve(import.meta.dirname, ".."));
}
