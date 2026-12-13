import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { readProtoboxClones } from "../lib/protobox-clones.mjs";
import { createProtoboxClone, removeProtoboxClone, syncProtoboxClones } from "./protobox-clone.mjs";

async function write(root, file, value) {
	await mkdir(dirname(join(root, file)), { recursive: true });
	await writeFile(join(root, file), typeof value === "string" ? value : JSON.stringify(value));
}

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** A VPK checkout linked to a native repository whose personal checkout is on `roadmap/plan/me`. */
async function linkedProject(t) {
	const base = await realpath(await mkdtemp(join(tmpdir(), "protobox-clone-")));
	t.after(() => rm(base, { recursive: true, force: true }));
	const root = join(base, "vpk");
	const personal = join(base, "native/personal");
	await write(root, "components/projects/plan/protobox.json", {
		name: "Plan",
		native: { projectPath: "packages/prototypes/plan", teamBranch: "roadmap/plan/main" },
		clone: { script: "build:plan-clone", install: "git commit --allow-empty -m installed", skipRoutes: ["/plan-classic"] },
		routes: ["/plan"],
		previews: [
			{ name: "Timeline", directory: "timeline", script: "build:plan-timeline", routes: ["/components/blocks/timeline", "/plan-classic"] },
			{ name: "Card", directory: "card", script: "build:plan-card", routes: ["/components/blocks/card"] },
		],
	});
	await write(personal, "plan.txt", "team\n");
	git(personal, "init", "--initial-branch", "roadmap/plan/me");
	git(personal, "config", "user.email", "clone@example.test");
	git(personal, "config", "user.name", "Clone Test");
	git(personal, "add", ".");
	git(personal, "commit", "-m", "Start the plan");
	await write(root, "output/protobox/plan/connection.json", { personal: { branch: "roadmap/plan/me", worktree: personal } });
	return { root, personal };
}

test("a clone is a new native branch and worktree, registered for the whole project or for named components", async (t) => {
	const { root, personal } = await linkedProject(t);
	await writeFile(join(personal, "draft.txt"), "not committed\n");

	const project = await createProtoboxClone({ root, project: "plan", slug: "dense", name: "Dense rows" });
	const worktree = join(dirname(personal), "roadmap-plan-dense-me--vpk-clone");
	assert.deepEqual(project.clone, { slug: "dense", name: "Dense rows", branch: "roadmap/plan-dense/me", worktree, source: "roadmap/plan/me", scope: "project" });
	assert.deepEqual(project.routes, ["/plan?clone=dense", "/components/blocks/timeline?clone=dense", "/components/blocks/card?clone=dense"]);
	assert.equal(project.leftBehind, true);
	assert.equal(git(worktree, "branch", "--show-current"), "roadmap/plan-dense/me");
	assert.equal(await readFile(join(worktree, "plan.txt"), "utf8"), "team\n");
	assert.equal(existsSync(join(worktree, "draft.txt")), false);
	// The record's install command ran in the new worktree.
	assert.equal(git(worktree, "log", "-1", "--format=%s"), "installed");
	assert.equal(git(personal, "branch", "--show-current"), "roadmap/plan/me");

	const component = await createProtoboxClone({ root, project: "plan", slug: "card-only", components: ["card"], install: false });
	assert.deepEqual(component.clone.scope, ["card"]);
	assert.equal(component.clone.name, "card-only");
	assert.deepEqual(component.routes, ["/components/blocks/card?clone=card-only"]);
	assert.equal(git(component.clone.worktree, "log", "-1", "--format=%s"), "Start the plan");
	assert.deepEqual((await readProtoboxClones(root, "plan")).map(({ slug }) => slug), ["dense", "card-only"]);

	await assert.rejects(createProtoboxClone({ root, project: "plan", slug: "dense" }), /already has a clone named dense/u);
	await assert.rejects(createProtoboxClone({ root, project: "plan", slug: "Dense Rows" }), /lowercase letters/u);
	await assert.rejects(createProtoboxClone({ root, project: "plan", slug: "list", components: ["list"] }), /no component named list\. Choose from timeline, card/u);
	await assert.rejects(createProtoboxClone({ root, project: "plan", slug: "team", branch: "roadmap/plan/main" }), /branch of its own/u);
	await assert.rejects(createProtoboxClone({ root, project: "missing", slug: "dense" }), /no Protobox link record/u);
});

test("syncing merges the personal branch into each clone and leaves conflicts and unsaved work to their owner", async (t) => {
	const { root, personal } = await linkedProject(t);
	const clones = {};
	for (const slug of ["current", "behind", "conflicted", "editing"]) {
		({ clone: clones[slug] } = await createProtoboxClone({ root, project: "plan", slug, install: false }));
	}
	await writeFile(join(clones.conflicted.worktree, "plan.txt"), "clone\n");
	git(clones.conflicted.worktree, "commit", "-am", "Change the plan in the clone");
	await writeFile(join(personal, "plan.txt"), "personal\n");
	git(personal, "commit", "-am", "Change the plan");
	git(clones.current.worktree, "merge", "--no-edit", "roadmap/plan/me");
	await writeFile(join(clones.editing.worktree, "notes.txt"), "unsaved\n");

	const results = await syncProtoboxClones({ root, project: "plan" });
	assert.deepEqual(results.map(({ clone, outcome, conflicts }) => [clone.slug, outcome, conflicts]), [
		["current", "already current", undefined],
		["behind", "merged", undefined],
		["conflicted", "conflicts", ["plan.txt"]],
		["editing", "has uncommitted edits", undefined],
	]);
	assert.equal(await readFile(join(clones.behind.worktree, "plan.txt"), "utf8"), "personal\n");
	assert.equal(await readFile(join(clones.editing.worktree, "plan.txt"), "utf8"), "team\n");
	// The personal branch never receives a clone's commits.
	assert.equal(git(personal, "log", "-1", "--format=%s"), "Change the plan");

	const [one] = await syncProtoboxClones({ root, project: "plan", slug: "behind" });
	assert.equal(one.outcome, "already current");
	await assert.rejects(syncProtoboxClones({ root, project: "plan", slug: "missing" }), /No clone named missing/u);
});

test("removing a clone forgets it in VPK and deletes its builds, and keeps the native branch", async (t) => {
	const { root } = await linkedProject(t);
	const { clone } = await createProtoboxClone({ root, project: "plan", slug: "dense", install: false });
	await createProtoboxClone({ root, project: "plan", slug: "wide", install: false });
	await write(root, "output/protobox/plan/clone-dense/latest.json", {});

	assert.deepEqual(await removeProtoboxClone({ root, project: "plan", slug: "dense" }), clone);
	assert.deepEqual((await readProtoboxClones(root, "plan")).map(({ slug }) => slug), ["wide"]);
	assert.equal(existsSync(join(root, "output/protobox/plan/clone-dense")), false);
	assert.equal(git(clone.worktree, "branch", "--show-current"), "roadmap/plan-dense/me");
});
