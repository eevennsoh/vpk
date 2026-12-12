import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
	isProtoboxCloneSlug, protoboxCloneBranch, protoboxCloneBuildDirectory, protoboxCloneCovers, protoboxCloneProblem, protoboxCloneRoute,
	protoboxClonesPath, readProtoboxClones, writeProtoboxClones,
} from "./protobox-clones.mjs";

const clone = { slug: "dense", name: "Dense rows", branch: "jira/butter-dense/me", worktree: "/native/dense", source: "jira/butter/me", scope: "project" };

test("a clone's branch, build directory and routes are named after its slug", () => {
	assert.equal(protoboxCloneBranch("jira/butter/me", "dense"), "jira/butter-dense/me");
	// Only a <team>/<prototype>/<user> branch has a place for the clone's name.
	assert.equal(protoboxCloneBranch("main", "dense"), undefined);
	assert.equal(protoboxCloneBranch("jira/butter/me/extra", "dense"), undefined);
	assert.equal(protoboxCloneBuildDirectory("dense"), "clone-dense");
	assert.equal(protoboxCloneRoute("/butter-v2", "dense"), "/butter-v2?clone=dense");
	assert.equal(protoboxCloneRoute("/butter-v2?role=member", "dense"), "/butter-v2?role=member&clone=dense");
	for (const slug of ["dense", "dense-rows-2"]) assert.equal(isProtoboxCloneSlug(slug), true, slug);
	for (const slug of ["Dense", "dense--rows", "-dense", "dense/rows", "..", "", "a".repeat(41), undefined]) assert.equal(isProtoboxCloneSlug(slug), false, String(slug));
});

test("a clone shows the whole project or only the components it was made for", () => {
	assert.equal(protoboxCloneCovers(clone, "project"), true);
	assert.equal(protoboxCloneCovers(clone, "board"), true);
	const workItem = { ...clone, scope: ["work-item"] };
	assert.equal(protoboxCloneCovers(workItem, "work-item"), true);
	assert.equal(protoboxCloneCovers(workItem, "board"), false);
	assert.equal(protoboxCloneCovers(workItem, "project"), false);
});

test("the clone list keeps valid entries and survives a missing or damaged file", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "protobox-clones-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	assert.deepEqual(await readProtoboxClones(root, "butter-v2"), []);

	await writeProtoboxClones(root, "butter-v2", [clone, { ...clone, slug: "card", scope: ["work-item"] }]);
	assert.deepEqual((await readProtoboxClones(root, "butter-v2")).map(({ slug, scope }) => [slug, scope]), [["dense", "project"], ["card", ["work-item"]]]);

	assert.equal(protoboxCloneProblem(clone), undefined);
	for (const [change, problem] of [
		[{ slug: "Dense" }, /lowercase slug/u],
		[{ name: "" }, /needs a name/u],
		[{ branch: "has space" }, /needs a branch branch/u],
		[{ source: "../main" }, /needs a source branch/u],
		[{ worktree: "relative/path" }, /worktree path/u],
		[{ scope: [] }, /needs a scope/u],
		[{ scope: ["../board"] }, /needs a scope/u],
	]) assert.match(protoboxCloneProblem({ ...clone, ...change }) ?? "", problem);

	await writeFile(protoboxClonesPath(root, "butter-v2"), JSON.stringify({ clones: [{ ...clone, worktree: "relative" }, clone] }));
	assert.deepEqual((await readProtoboxClones(root, "butter-v2")).map(({ slug }) => slug), ["dense"]);
	await writeFile(protoboxClonesPath(root, "butter-v2"), "{");
	assert.deepEqual(await readProtoboxClones(root, "butter-v2"), []);
});
