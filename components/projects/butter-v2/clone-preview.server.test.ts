import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { writeProtoboxClones } from "@/lib/protobox-clones.mjs";

import { getButterCloneFrameSrc, resolveButterCloneEntry } from "./clone-preview.server";

test("a clone route opens the clone's latest saved build on the surface the route shows", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "butter-clone-preview-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const clone = { slug: "dense", name: "Dense rows", branch: "jira/butter-dense/me", worktree: "/native/dense", source: "jira/butter/me" };
	await writeProtoboxClones(root, "butter-v2", [
		{ ...clone, scope: "project" as const },
		{ ...clone, slug: "card", name: "Card", scope: ["work-item"] },
	]);

	assert.equal(getButterCloneFrameSrc("dense", "project", {}), "/api/butter-v2/clone/latest/index.html?clone=dense&surface=project");
	assert.equal(
		getButterCloneFrameSrc("dense", "work-item", { item: "R1S-2", role: "member", clone: "dense" }),
		"/api/butter-v2/clone/latest/index.html?clone=dense&surface=work-item&item=R1S-2&role=member",
	);
	// The name travels as a query value, so it never becomes part of a path.
	assert.equal(getButterCloneFrameSrc("../board&surface=x", "project", {}), "/api/butter-v2/clone/latest/index.html?clone=..%2Fboard%26surface%3Dx&surface=project");

	assert.deepEqual(await resolveButterCloneEntry("dense", "board", {}, root), {
		problem: "Dense rows has no saved build yet. Run pnpm run protobox:clone build butter-v2 dense.",
	});
	assert.deepEqual(await resolveButterCloneEntry("missing", "board", {}, root), { problem: "This VPK checkout has no Butter clone named missing." });
	assert.deepEqual(await resolveButterCloneEntry("../board", "board", {}, root), { problem: "This VPK checkout has no Butter clone named ../board." });

	for (const slug of ["dense", "card"]) {
		const output = join(root, "output/protobox/butter-v2", `clone-${slug}`);
		await mkdir(join(output, "builds/0123456789a-built"), { recursive: true });
		await writeFile(join(output, "builds/0123456789a-built/index.html"), "<main>Clone</main>");
		await writeFile(join(output, "latest.json"), JSON.stringify({ buildId: "0123456789a-built", entryPath: "/teamwork/jira/full-butter" }));
	}
	const entry = "/api/butter-v2/clone-dense/0123456789a-built/index.html#/teamwork/jira/full-butter";
	assert.deepEqual(await resolveButterCloneEntry("dense", "project", { role: "member" }, root), { location: `${entry}?role=member` });
	assert.deepEqual(await resolveButterCloneEntry("dense", "work-item", {}, root), { location: `${entry}?item=R1S-14&preview=work-item` });
	assert.deepEqual(await resolveButterCloneEntry("dense", "board", {}, root), { location: `${entry}?vpk-view=board` });
	assert.deepEqual(await resolveButterCloneEntry("dense", "list", { role: "member" }, root), { location: `${entry}?role=member&vpk-view=list` });

	// A component clone shows only the components it was made for.
	assert.deepEqual(await resolveButterCloneEntry("card", "work-item", { item: "R1S-2" }, root), {
		location: "/api/butter-v2/clone-card/0123456789a-built/index.html#/teamwork/jira/full-butter?item=R1S-2&preview=work-item",
	});
	assert.deepEqual(await resolveButterCloneEntry("card", "board", {}, root), { problem: "Card was cloned for work-item, so it doesn’t show this component." });
	assert.deepEqual(await resolveButterCloneEntry("card", "project", {}, root), { problem: "Card was cloned for work-item, so it doesn’t show this project." });
});
