import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
	BUTTER_PREVIEW_BUILD_ROOT, butterCloneBuild, butterCloneSlug, readActiveButterPreviewBuild, readButterPreviewAsset,
} from "./butter-v2-preview-build.mjs";

test("serves versioned Butter resources from the selected build and rejects paths outside it", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "butter-preview-build-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const output = join(root, BUTTER_PREVIEW_BUILD_ROOT, "work-item");
	const buildId = "a609f1149cb-first";
	const nextBuildId = "a609f1149cb-second";
	const firstBuild = join(output, "builds", buildId);
	const nextBuild = join(output, "builds", nextBuildId);
	await mkdir(firstBuild, { recursive: true });
	await mkdir(nextBuild, { recursive: true });
	await writeFile(join(firstBuild, "index.html"), "<main>First preview</main>");
	await writeFile(join(firstBuild, "module.js"), "export const preview = true;");
	await writeFile(join(nextBuild, "index.html"), "<main>Second preview</main>");
	await writeFile(join(root, "other.json"), "{}");
	await symlink(join(root, "other.json"), join(firstBuild, "other.json"));

	assert.equal(await readActiveButterPreviewBuild("work-item", root), undefined);
	await writeFile(join(output, "latest.json"), JSON.stringify({ buildId, entryPath: "/teamwork/jira/full-butter" }));
	assert.deepEqual(await readActiveButterPreviewBuild("work-item", root), { buildId, base: "/api/butter-v2/work-item/a609f1149cb-first/", entryPath: "/teamwork/jira/full-butter" });
	await writeFile(join(output, "latest.json"), JSON.stringify({ buildId: nextBuildId }));
	assert.equal((await readActiveButterPreviewBuild("work-item", root))?.buildId, nextBuildId);

	const asset = await readButterPreviewAsset("work-item", buildId, ["module.js"], root);
	assert.equal(asset?.contentType, "text/javascript; charset=utf-8");
	assert.equal(new TextDecoder().decode(asset?.body), "export const preview = true;");
	assert.equal(await readButterPreviewAsset("work-item", buildId, ["other.json"], root), undefined);
	assert.equal(await readButterPreviewAsset("work-item", buildId, ["..", "index.html"], root), undefined);
	assert.equal(await readButterPreviewAsset("work-item", "../first", ["index.html"], root), undefined);

	const list = join(root, BUTTER_PREVIEW_BUILD_ROOT, "list");
	const listBuild = join(list, "builds", buildId);
	await mkdir(listBuild, { recursive: true });
	await writeFile(join(listBuild, "index.html"), "<main>List preview</main>");
	await writeFile(join(list, "latest.json"), JSON.stringify({ buildId, entryPath: "/teamwork/jira/full-butter" }));
	assert.deepEqual(await readActiveButterPreviewBuild("list", root), {
		buildId,
		base: "/api/butter-v2/list/a609f1149cb-first/",
		entryPath: "/teamwork/jira/full-butter",
	});
	// Each component has its own build, so a saved List says nothing about Board.
	assert.equal(await readActiveButterPreviewBuild("board", root), undefined);
	assert.equal((await readActiveButterPreviewBuild("work-item", root))?.buildId, nextBuildId);
	assert.equal(await readButterPreviewAsset("list", buildId, ["module.js"], root), undefined);

	// A clone's build is kept and served the same way, under the clone's own directory.
	const cloneBuild = butterCloneBuild("dense-rows");
	assert.equal(cloneBuild, "clone-dense-rows");
	assert.equal(butterCloneSlug("clone-dense-rows"), "dense-rows");
	for (const value of ["board", "clone-", "clone-Dense", "clone-../board", undefined]) assert.equal(butterCloneSlug(value), undefined, String(value));
	for (const value of ["../board", "Dense", "", undefined]) assert.equal(butterCloneBuild(value), undefined, String(value));
	const clone = join(root, BUTTER_PREVIEW_BUILD_ROOT, cloneBuild, "builds", buildId);
	await mkdir(clone, { recursive: true });
	await writeFile(join(clone, "index.html"), "<main>Clone preview</main>");
	await writeFile(join(root, BUTTER_PREVIEW_BUILD_ROOT, cloneBuild, "latest.json"), JSON.stringify({ buildId, entryPath: "/teamwork/jira/full-butter" }));
	assert.deepEqual(await readActiveButterPreviewBuild(cloneBuild, root), {
		buildId,
		base: "/api/butter-v2/clone-dense-rows/a609f1149cb-first/",
		entryPath: "/teamwork/jira/full-butter",
	});
	assert.equal(new TextDecoder().decode((await readButterPreviewAsset(cloneBuild, buildId, ["index.html"], root))?.body), "<main>Clone preview</main>");
});
