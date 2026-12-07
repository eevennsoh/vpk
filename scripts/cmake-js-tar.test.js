"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { realpathSync } = require("node:fs");
const { mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { createRequire } = require("node:module");
const { tmpdir } = require("node:os");
const { extname, join } = require("node:path");
const test = require("node:test");

test("QMD's CMake downloader extracts Node headers before resolving", { timeout: 10_000 }, async (t) => {
	const requireFromQmd = createRequire(realpathSync(join(__dirname, "../node_modules/@tobilu/qmd/package.json")));
	const requireFromLlama = createRequire(requireFromQmd.resolve("node-llama-cpp"));
	const downloaderPath = requireFromLlama.resolve("cmake-js/lib/downloader.js");
	const requireFromDownloader = createRequire(downloaderPath);
	const Downloader = requireFromLlama(downloaderPath);
	const tar = requireFromDownloader("tar");

	const fixture = await mkdtemp(join(tmpdir(), "vpk-cmake-headers-"));
	t.after(() => rm(fixture, { recursive: true, force: true }));
	const headers = "node-fixture/include/node";
	const header = "#define VPK_TEST_HEADER 1\n";
	const destination = join(fixture, "headers");
	await mkdir(join(fixture, headers), { recursive: true });
	await mkdir(destination);
	await writeFile(join(fixture, headers, "fixture.h"), header);
	await writeFile(join(fixture, headers, "fixture.cc"), "fixture source\n");

	const archive = join(fixture, "node-fixture.tar.gz");
	await tar.create({ cwd: fixture, file: archive, gzip: true }, [`${headers}/fixture.h`, `${headers}/fixture.cc`]);
	const bytes = await readFile(archive);
	const sum = createHash("sha256").update(bytes).digest("hex");
	const url = `data:application/gzip;base64,${bytes.toString("base64")}`;

	assert.equal(await new Downloader().downloadTgz(url, {
		cwd: destination,
		strip: 1,
		filter: (entryPath) => extname(entryPath) === ".h",
		hash: "sha256",
		sum,
	}), sum);
	assert.equal(await readFile(join(destination, "include/node/fixture.h"), "utf8"), header);
	await assert.rejects(readFile(join(destination, "include/node/fixture.cc")), { code: "ENOENT" });
});
