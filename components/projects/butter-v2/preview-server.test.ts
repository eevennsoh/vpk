import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { readButterV2Preview } from "./preview-server";

test("saved gallery builds can start with either Full Butter path spelling", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "butter-gallery-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const connectionFile = join(root, "connection.json");
	const previousConnectionFile = process.env.VPK_BUTTER_V2_CONNECTION_FILE;
	process.env.VPK_BUTTER_V2_CONNECTION_FILE = connectionFile;
	t.after(() => {
		if (previousConnectionFile === undefined) delete process.env.VPK_BUTTER_V2_CONNECTION_FILE;
		else process.env.VPK_BUTTER_V2_CONNECTION_FILE = previousConnectionFile;
	});
	const checkout = { branch: "jira/butter/main", worktree: root };
	const vite = join(root, "services/gallery/node_modules/vite");
	const buildDirectory = join(root, "build");
	await Promise.all([mkdir(join(vite, "bin"), { recursive: true }), mkdir(buildDirectory)]);
	await Promise.all([
		writeFile(join(vite, "package.json"), '{"name":"vite"}'),
		writeFile(join(vite, "bin/vite.js"), ""),
		writeFile(join(buildDirectory, "index.html"), ""),
	]);

	for (const suffix of ["", "/"]) {
		const nativeEntryUrl = `http://127.0.0.1:4310/prototypes/butter/teamwork/jira/full-butter${suffix}`;
		await writeFile(connectionFile, JSON.stringify({
			personal: checkout,
			team: checkout,
			selectedCheckout: "team",
			runtimeMode: "gallery-build",
			nativeEntryUrl,
			buildDirectory,
		}));
		const { gallery } = await readButterV2Preview(nativeEntryUrl, root);
		assert.equal(gallery?.buildDirectory, buildDirectory, nativeEntryUrl);
	}
});
