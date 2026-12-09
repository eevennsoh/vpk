"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const express = require("express");

const {
	registerVpkHtmlRoutes,
	resolveVpkHtmlFilePath,
} = require("./vpk-html");

async function withServer(rootDir, run, dependencies = {}) {
	const app = express();
	app.use(express.json({ limit: "1mb" }));
	registerVpkHtmlRoutes(app, { rootDir, ...dependencies });

	const server = http.createServer(app);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	const baseUrl = `http://127.0.0.1:${address.port}`;

	try {
		await run(baseUrl);
	} finally {
		await new Promise((resolve, reject) => {
			server.close((error) => {
				if (error) {
					reject(error);
					return;
				}
				resolve();
			});
		});
	}
}

function postWithHeaders(baseUrl, routePath, headers, { body = "{}", method = "POST" } = {}) {
	const url = new URL(routePath, baseUrl);
	return new Promise((resolve, reject) => {
		const req = http.request({
			headers: { "Content-Type": "application/json", ...headers },
			host: url.hostname,
			method,
			path: url.pathname,
			port: url.port,
		}, (res) => {
			let text = "";
			res.setEncoding("utf8");
			res.on("data", (chunk) => { text += chunk; });
			res.on("end", () => resolve({ status: res.statusCode, text }));
		});
		req.on("error", reject);
		req.end(body);
	});
}

function createFixtureRoot(t) {
	const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-html-route-"));
	t.after(() => {
		fs.rmSync(rootDir, { force: true, recursive: true });
	});

	fs.mkdirSync(path.join(rootDir, "assets", "demos", "media"), { recursive: true });
	fs.mkdirSync(path.join(rootDir, "assets", "unlisted"), { recursive: true });
	fs.mkdirSync(path.join(rootDir, "scripts"), { recursive: true });
	fs.writeFileSync(path.join(rootDir, "index.html"), "<!doctype html><style>:root { --accent: red; --ink: black; }</style><title>vpk-html</title>");
	fs.writeFileSync(path.join(rootDir, "SKILL.md"), "# vpk-html");
	fs.writeFileSync(path.join(rootDir, "assets", "demos", "demo.html"), "<!doctype html><style>:root { --accent: blue; }\n[data-theme=\"dark\"] { --accent: navy; }</style><title>Demo</title>");
	fs.writeFileSync(path.join(rootDir, "assets", "demos", "untouched.html"), "<!doctype html><style>.demo { --other: blue; }</style><title>Untouched</title>");
	fs.writeFileSync(path.join(rootDir, "assets", "demos", "media", "clip.mp4"), "fake-mp4-bytes");
	fs.writeFileSync(path.join(rootDir, "assets", "demos", "notes.txt"), "not servable");
	fs.writeFileSync(path.join(rootDir, "assets", "unlisted", "page.html"), "<!doctype html><title>Unlisted</title>");
	fs.writeFileSync(path.join(rootDir, "scripts", "build.mjs"), "console.log('internal')");
	fs.mkdirSync(path.join(rootDir, "assets", "examples", "data-story"), { recursive: true });
	fs.mkdirSync(path.join(rootDir, "assets", "diagrams"), { recursive: true });
	fs.mkdirSync(path.join(rootDir, "assets", "illustrations"), { recursive: true });
	fs.writeFileSync(path.join(rootDir, "assets", "examples", "data-story", "data-story.html"), "<!doctype html><title>Data story</title>");
	fs.writeFileSync(path.join(rootDir, "assets", "examples", "data-story", "build.mjs"), "console.log('build')");
	fs.writeFileSync(path.join(rootDir, "assets", "examples", "data-story", "content.mjs"), "export const story = {};");
	fs.writeFileSync(path.join(rootDir, "assets", "diagrams", "line-chart.html"), "<!doctype html><title>Line chart</title>");
	fs.writeFileSync(path.join(rootDir, "assets", "illustrations", "isometric-pipeline.html"), "<!doctype html><title>Pipeline</title>");
	return rootDir;
}

function createDotDirectoryFixtureRoot(t) {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-html-route-dot-"));
	const rootDir = path.join(tempDir, ".agents", "skills", "vpk-html");
	t.after(() => {
		fs.rmSync(tempDir, { force: true, recursive: true });
	});

	fs.mkdirSync(rootDir, { recursive: true });
	fs.writeFileSync(path.join(rootDir, "index.html"), "<!doctype html><title>Dot root</title>");
	return rootDir;
}

test("vpk-html route serves index and nested assets from the skill root", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		const indexResponse = await fetch(`${baseUrl}/api/vpk-html`);
		assert.equal(indexResponse.status, 200);
		assert.match(await indexResponse.text(), /vpk-html/u);

		const assetResponse = await fetch(`${baseUrl}/api/vpk-html/assets/demos/demo.html`);
		assert.equal(assetResponse.status, 200);
		assert.match(await assetResponse.text(), /Demo/u);

		const skillResponse = await fetch(`${baseUrl}/api/vpk-html/SKILL.md`);
		assert.equal(skillResponse.status, 200);
		assert.match(await skillResponse.text(), /vpk-html/u);
	});
});

test("vpk-html route serves catalog files from a dot-directory skill root", async (t) => {
	const rootDir = createDotDirectoryFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/index.html`);
		assert.equal(response.status, 200);
		assert.match(await response.text(), /Dot root/u);
	});
});

test("vpk-html route does not serve unlisted skill source files", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/scripts/build.mjs`);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), { error: "Invalid vpk-html asset path" });
	});
});

test("vpk-html route serves gallery examples and asset files, never their sources", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		for (const [page, title] of [
			["assets/examples/data-story/data-story.html", "Data story"],
			["assets/diagrams/line-chart.html", "Line chart"],
			["assets/illustrations/isometric-pipeline.html", "Pipeline"],
		]) {
			const response = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			assert.equal(response.status, 200, page);
			assert.match(await response.text(), new RegExp(title, "u"));
		}
		for (const page of [
			"assets/examples/data-story/build.mjs",
			"assets/examples/data-story/content.mjs",
			"assets/examples/data-story/nested/deeper.html",
			"assets/examples/data-story.html",
			"assets/unlisted/page.html",
		]) {
			const response = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			assert.equal(response.status, 400, page);
		}
		const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/examples/data-story/data-story.html`);
		assert.equal(notes.status, 200, "an example document answers the notes route, so its document actions find the host");
	}, { notesPath: path.join(rootDir, "notes-output", "notes.json") });
});

test("vpk-html route rejects non-html files under assets/demos", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		for (const asset of ["assets/demos/notes.txt", "assets/demos/media/clip.mp4"]) {
			const response = await fetch(`${baseUrl}/api/vpk-html/${asset}`);
			assert.equal(response.status, 400, asset);
			assert.deepEqual(await response.json(), { error: "Invalid vpk-html asset path" });
		}
	});
});

test("vpk-html route rejects traversal outside the skill root", (t) => {
	const rootDir = createFixtureRoot(t);
	const outsidePath = path.join(rootDir, "..", "secret.txt");
	fs.writeFileSync(outsidePath, "secret");
	t.after(() => {
		fs.rmSync(outsidePath, { force: true });
	});

	assert.equal(resolveVpkHtmlFilePath("../secret.txt", { rootDir }), null);
	assert.equal(resolveVpkHtmlFilePath("assets/demos/../unlisted/source.html", { rootDir }), null);
	assert.equal(resolveVpkHtmlFilePath("assets/\0/demo.html", { rootDir }), null);
});

test("vpk-html refuses diagram symlinks outside the skill root for GET and publish", async (t) => {
	const rootDir = createFixtureRoot(t);
	const outsideDir = createFixtureRoot(t);
	const page = "assets/diagrams/symlink.html";
	fs.symlinkSync(path.join(outsideDir, "index.html"), path.join(rootDir, page));
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));

	await withServer(rootDir, async (baseUrl) => {
		const asset = await fetch(`${baseUrl}/api/vpk-html/${page}`);
		const publish = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
		assert.deepEqual([asset.status, publish.status, execFileImpl.mock.callCount()], [400, 400, 0]);
		const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=${encodeURIComponent(page)}`);
		assert.equal(notes.status, 400);
	}, { execFileImpl, notesPath: path.join(rootDir, "notes.json"), prepublishScanImpl: () => [] });
});

test("vpk-html route returns a 404 for missing assets", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/assets/demos/missing.html`);
		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { error: "vpk-html asset not found" });
		const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/demos/missing.html`);
		assert.equal(notes.status, 404);
		assert.deepEqual(await notes.json(), { error: "vpk-html asset not found" });
	});
});

test("vpk-html notes persist by validated artifact page", async (t) => {
	const rootDir = createFixtureRoot(t);
	const notesPath = path.join(rootDir, "notes-output", "notes.json");
	const page = "assets/demos/notes-alias.html";
	fs.symlinkSync("demo.html", path.join(rootDir, page));

	await withServer(rootDir, async (baseUrl) => {
		const empty = await fetch(`${baseUrl}/api/vpk-html/notes?page=${page}`);
		assert.equal(empty.status, 200);
		assert.deepEqual(await empty.json(), { notes: "", revision: 0 });

		const saved = await fetch(`${baseUrl}/api/vpk-html/notes?page=${page}`, {
			body: JSON.stringify({ notes: "Presenter reminder", revision: 1 }),
			headers: { "Content-Type": "application/json" },
			method: "PUT",
		});
		assert.equal(saved.status, 200);
		assert.deepEqual(await saved.json(), { stored: true, notes: "Presenter reminder", revision: 1 });

		const loaded = await fetch(`${baseUrl}/api/vpk-html/notes?page=${page}`);
		assert.equal(loaded.status, 200);
		assert.deepEqual(await loaded.json(), { notes: "Presenter reminder", revision: 1 });

		const invalidPath = await fetch(`${baseUrl}/api/vpk-html/notes?page=scripts/build.mjs`);
		assert.equal(invalidPath.status, 400);
		assert.deepEqual(await invalidPath.json(), { error: "Invalid vpk-html asset path" });
	}, { notesPath });

	assert.deepEqual(JSON.parse(fs.readFileSync(notesPath, "utf8")), {
		[page]: { notes: "Presenter reminder", revision: 1 },
	});
});

test("vpk-html notes validate payloads and are dev-only", async (t) => {
	const rootDir = createFixtureRoot(t);

	await withServer(rootDir, async (baseUrl) => {
		const invalidBody = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/demos/demo.html`, {
			body: JSON.stringify({ notes: 7 }),
			headers: { "Content-Type": "application/json" },
			method: "PUT",
		});
		const tooLarge = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/demos/demo.html`, {
			body: JSON.stringify({ notes: "x".repeat(32 * 1024 + 1) }),
			headers: { "Content-Type": "application/json" },
			method: "PUT",
		});

		assert.equal(invalidBody.status, 400);
		assert.deepEqual(await invalidBody.json(), { error: "notes must be a string up to 32KB" });
		assert.equal(tooLarge.status, 400);
		assert.deepEqual(await tooLarge.json(), { error: "notes must be a string up to 32KB" });
	});

	await withServer(rootDir, async (baseUrl) => {
		const getResponse = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/demos/demo.html`);
		const putResponse = await fetch(`${baseUrl}/api/vpk-html/notes?page=assets/demos/demo.html`, {
			body: JSON.stringify({ notes: "hidden", revision: 1 }),
			headers: { "Content-Type": "application/json" },
			method: "PUT",
		});

		assert.equal(getResponse.status, 404);
		assert.deepEqual(await getResponse.json(), { error: "Not available" });
		assert.equal(putResponse.status, 404);
		assert.deepEqual(await putResponse.json(), { error: "Not available" });
	}, { env: { NODE_ENV: "production" } });
});

test("vpk-html notes keep the highest revision, so a late older save cannot replace a newer one", async (t) => {
	const rootDir = createFixtureRoot(t);
	const notesPath = path.join(rootDir, "notes-output", "notes.json");
	const page = "assets/demos/demo.html";
	fs.mkdirSync(path.dirname(notesPath), { recursive: true });
	// An entry written before revisions existed: a plain string.
	fs.writeFileSync(notesPath, JSON.stringify({ [page]: "Legacy reminder" }));

	await withServer(rootDir, async (baseUrl) => {
		const url = `${baseUrl}/api/vpk-html/notes?page=${page}`;
		const put = async (body) => {
			const response = await fetch(url, { body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, method: "PUT" });
			return { status: response.status, body: await response.json() };
		};
		const get = async () => (await fetch(url)).json();

		assert.deepEqual(await get(), { notes: "Legacy reminder", revision: 0 }, "a legacy string entry loads as the lowest revision");
		assert.deepEqual(await put({ notes: "First save", revision: 1 }), { status: 200, body: { stored: true, notes: "First save", revision: 1 } }, "the first revisioned save replaces the legacy entry");

		// The keepalive save (revision 3) lands before the save still in flight (revision 2).
		assert.deepEqual(await put({ notes: "Typed before reload", revision: 3 }), { status: 200, body: { stored: true, notes: "Typed before reload", revision: 3 } });
		assert.deepEqual(await put({ notes: "Held save", revision: 2 }), { status: 200, body: { stored: false, notes: "Typed before reload", revision: 3 } }, "a lower revision is superseded and the answer names what the server holds");
		assert.deepEqual(await put({ notes: "Same revision, other text", revision: 3 }), { status: 200, body: { stored: false, notes: "Typed before reload", revision: 3 } });
		assert.deepEqual(await put({ notes: "Typed before reload", revision: 3 }), { status: 200, body: { stored: true, notes: "Typed before reload", revision: 3 } }, "a repeat of the held save is acknowledged");
		assert.deepEqual(await get(), { notes: "Typed before reload", revision: 3 });

		assert.deepEqual(await put({ notes: "Later edit", revision: 4 }), { status: 200, body: { stored: true, notes: "Later edit", revision: 4 } }, "a higher revision replaces the stored text");

		for (const revision of [undefined, 0, -1, 1.5, "5", null, Number.MAX_SAFE_INTEGER + 1]) {
			assert.deepEqual(await put({ notes: "Malformed", revision }), { status: 400, body: { error: "revision must be a positive integer" } }, `revision ${String(revision)} is refused`);
		}
		assert.deepEqual(await get(), { notes: "Later edit", revision: 4 });
	}, { notesPath });

	assert.deepEqual(JSON.parse(fs.readFileSync(notesPath, "utf8")), { [page]: { notes: "Later edit", revision: 4 } });
});

test("vpk-html publish-gist publishes the scanned bytes after a rebuild and removes the snapshot", async (t) => {
	const rootDir = createFixtureRoot(t);
	const artifactPath = path.join(rootDir, "assets", "demos", "demo.html");
	const original = Buffer.from("\uFEFF<!doctype html>\r\n<title>Résumé — 東京</title>\r\n", "utf8");
	fs.writeFileSync(artifactPath, original);
	let scanned;
	const prepublishScanImpl = (html) => {
		scanned = html;
		fs.writeFileSync(artifactPath, "<!doctype html><title>Rebuilt</title>");
		return [];
	};
	const calls = [];
	const execFileImpl = (file, [command, action, snapshot, ...flags], callback) => {
		calls.push({
			file, command, action, snapshot, flags,
			bytes: fs.readFileSync(snapshot),
			directoryMode: fs.statSync(path.dirname(snapshot)).mode,
			fileMode: fs.statSync(snapshot).mode,
		});
		callback(null, "https://gist.github.com/user/abc123\n", "");
	};

	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, {
			body: JSON.stringify({ page: "assets/demos/demo.html" }),
			headers: { "Content-Type": "application/json" },
			method: "POST",
		});

		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), { ok: true, url: "https://gist.github.com/user/abc123" });
	}, { execFileImpl, prepublishScanImpl });

	assert.equal(scanned, original.toString("utf8"));
	assert.equal(calls.length, 1);
	const { file, command, action, snapshot, flags, bytes, directoryMode, fileMode } = calls[0];
	assert.equal(Buffer.compare(bytes, original), 0, "gh reads the bytes from before the rebuild");
	assert.deepEqual([file, command, action], ["gh", "gist", "create"]);
	assert.deepEqual(flags, ["--desc", "vpk-html: assets/demos/demo.html"]);
	assert.equal(path.basename(snapshot), "demo.html");
	assert.equal(path.dirname(path.dirname(snapshot)), os.tmpdir());
	assert.equal(directoryMode & 0o077, 0);
	assert.equal(fileMode & 0o777, 0o400);
	assert.equal(fs.existsSync(path.dirname(snapshot)), false);
});

test("vpk-html publish-gist maps validation and gh failures", async (t) => {
	const rootDir = createFixtureRoot(t);
	const snapshots = [];
	const failures = [
		{ error: new Error("failed"), stderr: "  gh: not authenticated\n", expected: "gh: not authenticated" },
		{ error: new Error("spawn gh ENOENT"), stderr: " \n", expected: "spawn gh ENOENT" },
	];
	const execFileImpl = (_file, args, callback) => {
		const { error, stderr } = failures[snapshots.length];
		snapshots.push(args[2]);
		callback(error, "", stderr);
	};

	await withServer(rootDir, async (baseUrl) => {
		const invalidPath = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, {
			body: JSON.stringify({ page: "../secret.html" }),
			headers: { "Content-Type": "application/json" },
			method: "POST",
		});
		const missingFile = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, {
			body: JSON.stringify({ page: "assets/demos/missing.html" }),
			headers: { "Content-Type": "application/json" },
			method: "POST",
		});
		assert.equal(invalidPath.status, 400);
		assert.deepEqual(await invalidPath.json(), { error: "Invalid vpk-html asset path" });
		assert.equal(missingFile.status, 404);
		assert.deepEqual(await missingFile.json(), { error: "vpk-html asset not found" });

		for (const { expected } of failures) {
			const failure = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, {
				body: JSON.stringify({ page: "assets/demos/demo.html" }),
			});
			assert.equal(failure.status, 500);
			assert.deepEqual(JSON.parse(failure.text), { error: expected });
		}
	}, { execFileImpl });
	assert.equal(snapshots.length, failures.length);
	for (const snapshot of snapshots) {
		assert.equal(fs.existsSync(path.dirname(snapshot)), false);
	}

	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, {
			body: JSON.stringify({ page: "assets/demos/demo.html" }),
			headers: { "Content-Type": "application/json" },
			method: "POST",
		});

		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { error: "Not available" });
	}, { env: { NODE_ENV: "production" }, execFileImpl });
});

test("vpk-html publish-gist reports why the preflight could not run", async (t) => {
	const rootDir = createFixtureRoot(t);
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));
	const prepublishScanImpl = () => { throw new Error("scanner unavailable"); };

	await withServer(rootDir, async (baseUrl) => {
		const response = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, {
			body: JSON.stringify({ page: "assets/demos/demo.html" }),
		});
		assert.equal(response.status, 500);
		assert.deepEqual(JSON.parse(response.text), { error: "Publish preflight could not run: scanner unavailable" });
		assert.equal(execFileImpl.mock.callCount(), 0);
	}, { execFileImpl, prepublishScanImpl });
});

test("vpk-html publish-gist preserves the gh result when snapshot cleanup fails", async (t) => {
	const rootDir = createFixtureRoot(t);
	const snapshotDirs = [];
	t.after(() => {
		for (const snapshotDir of snapshotDirs) {
			fs.rmSync(snapshotDir, { recursive: true, force: true });
		}
	});
	const fsModule = {
		...fs,
		rmSync(snapshotDir) {
			snapshotDirs.push(snapshotDir);
			throw new Error("snapshot cleanup failed");
		},
	};
	const url = "https://gist.github.com/user/abc123";
	const execFileImpl = (_file, _args, callback) => {
		if (snapshotDirs.length === 0) {
			callback(null, url);
			return;
		}
		callback(new Error("failed"), "", "gh: not authenticated\n");
	};

	await withServer(rootDir, async (baseUrl) => {
		const request = { body: JSON.stringify({ page: "assets/demos/demo.html" }) };
		const published = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, request);
		const rejected = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, request);
		assert.deepEqual([published.status, JSON.parse(published.text)], [200, { ok: true, url }]);
		assert.deepEqual([rejected.status, JSON.parse(rejected.text)], [500, { error: "gh: not authenticated" }]);
	}, { execFileImpl, fsModule, prepublishScanImpl: () => [] });
	assert.equal(snapshotDirs.length, 2);
});

test("vpk-html publish-gist refuses invalid UTF-8 and UTF-16 before scanning", async (t) => {
	const rootDir = createFixtureRoot(t);
	const page = "assets/demos/demo.html";
	const html = "<!doctype html><title>Encoding fixture</title>";
	const utf16 = Buffer.from(html, "utf16le");
	const samples = [
		Buffer.concat([Buffer.from(html), Buffer.from([0xff])]),
		Buffer.concat([Buffer.from([0xff, 0xfe]), utf16]),
		utf16,
	];
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));
	const prepublishScanImpl = t.mock.fn(() => []);

	await withServer(rootDir, async (baseUrl) => {
		for (const bytes of samples) {
			fs.writeFileSync(path.join(rootDir, page), bytes);
			const response = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
			assert.equal(response.status, 422);
			assert.deepEqual(JSON.parse(response.text), { error: "Publish preflight requires UTF-8 text without NUL characters" });
		}
	}, { execFileImpl, prepublishScanImpl });
	assert.equal(prepublishScanImpl.mock.callCount(), 0);
	assert.equal(execFileImpl.mock.callCount(), 0);
});

function createLocalRepo(t) {
	const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-html-local-"));
	t.after(() => {
		fs.rmSync(repoRoot, { force: true, recursive: true });
	});
	const rootDir = path.join(repoRoot, ".agents", "skills", "vpk-html");
	fs.mkdirSync(path.join(rootDir, "assets", "demos"), { recursive: true });
	fs.writeFileSync(path.join(rootDir, "index.html"), "<!doctype html><title>index</title>");
	fs.mkdirSync(path.join(repoRoot, "artifacts", "vpk-html", "eu26", "_src"), { recursive: true });
	fs.mkdirSync(path.join(repoRoot, "output", "vpk-html-v2", "spike"), { recursive: true });
	fs.mkdirSync(path.join(repoRoot, "elsewhere"), { recursive: true });
	fs.writeFileSync(path.join(repoRoot, "artifacts", "vpk-html", "eu26", "eu26.html"), "<!doctype html><title>EU26</title>");
	fs.writeFileSync(path.join(repoRoot, "artifacts", "vpk-html", "eu26", "_src", "body.html"), "<p>source</p>");
	fs.writeFileSync(path.join(repoRoot, "artifacts", "vpk-html", "eu26", "notes.md"), "# notes");
	fs.writeFileSync(path.join(repoRoot, "output", "vpk-html-v2", "spike", "copy.html"), "<!doctype html><title>Spike</title>");
	fs.writeFileSync(path.join(repoRoot, "elsewhere", "secret.html"), "<!doctype html><title>Secret</title>");
	fs.writeFileSync(path.join(repoRoot, ".env"), "SECRET=1");
	fs.symlinkSync(path.join(repoRoot, "elsewhere", "secret.html"), path.join(repoRoot, "output", "vpk-html-v2", "spike", "escape.html"));
	return { repoRoot, rootDir };
}

test("T-BE1 dev serves allowed local artifact html with no-store and nosniff", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	await withServer(rootDir, async (baseUrl) => {
		for (const page of ["local/artifacts/vpk-html/eu26/eu26.html", "local/output/vpk-html-v2/spike/copy.html"]) {
			const response = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			assert.equal(response.status, 200, page);
			assert.equal(response.headers.get("cache-control"), "no-store");
			assert.equal(response.headers.get("x-content-type-options"), "nosniff");
			assert.match(await response.text(), /<title>/);
		}
		const missing = await fetch(`${baseUrl}/api/vpk-html/local/output/vpk-html-v2/spike/missing.html`);
		assert.equal(missing.status, 404);
	}, { env: { NODE_ENV: "development" }, repoRoot });
});

test("T-BE2 local pages reject traversal, dot files, _src sources, other roots, non-html and symlink escapes", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const { resolveLocalArtifactFilePath } = require("./vpk-html");
	for (const bad of ["artifacts/vpk-html/../../.env", "artifacts/vpk-html/eu26/_src/body.html", "artifacts/vpk-html/eu26/notes.md", "elsewhere/secret.html", ".env", "output/vpk-html-v2/spike/escape.html", "output/vpk-html-v2/.hidden/x.html", "artifacts/other/x.html"]) {
		assert.equal(resolveLocalArtifactFilePath(bad, { repoRoot }), null, bad);
	}
	assert.equal(resolveLocalArtifactFilePath("output/vpk-html/a/b.html", { repoRoot }), path.join(repoRoot, "output/vpk-html/a/b.html"), "a missing file under an allowed root resolves (404 later)");
	await withServer(rootDir, async (baseUrl) => {
		for (const page of ["local/artifacts/vpk-html/eu26/_src/body.html", "local/artifacts/vpk-html/eu26/notes.md", "local/elsewhere/secret.html", "local/output/vpk-html-v2/spike/escape.html", "local/%2e%2e/.env"]) {
			const response = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			assert.ok([400, 404].includes(response.status), `${page} -> ${response.status}`);
			assert.doesNotMatch(await response.text(), /Secret|SECRET|source/);
		}
	}, { env: { NODE_ENV: "development" }, repoRoot });
});

test("vpk-html refuses local artifact roots that resolve outside the repository", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const outsideDir = createFixtureRoot(t);
	fs.symlinkSync(outsideDir, path.join(repoRoot, "output", "vpk-html-external"), "dir");
	const page = "local/output/vpk-html-external/index.html";
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));

	await withServer(rootDir, async (baseUrl) => {
		const asset = await fetch(`${baseUrl}/api/vpk-html/${page}`);
		const publish = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
		assert.deepEqual([asset.status, publish.status, execFileImpl.mock.callCount()], [400, 400, 0]);
		const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=${encodeURIComponent(page)}`);
		assert.equal(notes.status, 400);
	}, { repoRoot, execFileImpl, notesPath: path.join(rootDir, "notes.json"), prepublishScanImpl: () => [] });
});

test("vpk-html refuses aliases to in-root files that fail the allowlist", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const localDir = path.join(repoRoot, "artifacts", "vpk-html", "eu26");
	fs.mkdirSync(path.join(rootDir, "assets", "examples", "story", "_figures"), { recursive: true });
	for (const [dir, target, alias] of [
		[rootDir, "assets/examples/story/_figures/source.html", "assets/demos/source.html"],
		[rootDir, "assets/demos/data.json", "assets/demos/data.html"],
		[localDir, "_src/body.html", "source.html"],
		[localDir, ".private.html", "private.html"],
		[localDir, "notes.md", "notes.html"],
	]) {
		fs.writeFileSync(path.join(dir, target), "private fixture");
		fs.symlinkSync(path.join(dir, target), path.join(dir, alias));
	}
	const pages = ["assets/demos/source.html", "assets/demos/data.html", ...["source", "private", "notes"].map(
		(name) => `local/artifacts/vpk-html/eu26/${name}.html`,
	)];
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));

	await withServer(rootDir, async (baseUrl) => {
		for (const page of pages) {
			const asset = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			const publish = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
			const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=${encodeURIComponent(page)}`);
			assert.deepEqual([asset.status, publish.status, notes.status], [400, 400, 400], page);
		}
	}, { repoRoot, execFileImpl, notesPath: path.join(rootDir, "notes.json"), prepublishScanImpl: () => [] });
	assert.equal(execFileImpl.mock.callCount(), 0);
});

test("vpk-html returns the same refusal for present and missing files across a symlink escape", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const outsideDir = createFixtureRoot(t);
	const artifactRoot = path.join(repoRoot, "artifacts", "vpk-html");
	fs.symlinkSync(outsideDir, path.join(artifactRoot, "link"), "dir");
	fs.symlinkSync(path.join(outsideDir, "missing.html"), path.join(artifactRoot, "dangling.html"));
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));

	await withServer(rootDir, async (baseUrl) => {
		for (const relativePath of ["link/index.html", "link/missing.html", "link/missing/deeper.html", "dangling.html"]) {
			const page = `local/artifacts/vpk-html/${relativePath}`;
			const asset = await fetch(`${baseUrl}/api/vpk-html/${page}`);
			const publish = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
			const notes = await fetch(`${baseUrl}/api/vpk-html/notes?page=${encodeURIComponent(page)}`);
			assert.deepEqual([asset.status, publish.status, notes.status], [400, 400, 400], page);
		}
	}, { repoRoot, execFileImpl, prepublishScanImpl: () => [] });
	assert.equal(execFileImpl.mock.callCount(), 0);
});

test("T-BE3 local pages are 404 in production", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/local/artifacts/vpk-html/eu26/eu26.html`);
		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { error: "Not available" });
		const index = await fetch(`${baseUrl}/api/vpk-html/index.html`);
		assert.equal(index.status, 200, "catalog pages still serve");
	}, { env: { NODE_ENV: "production" }, repoRoot });
});

test("T-BE4 speaker notes round-trip for local pages", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const notesPath = path.join(repoRoot, "output", "vpk-html", "notes.json");
	await withServer(rootDir, async (baseUrl) => {
		const page = encodeURIComponent("local/output/vpk-html-v2/spike/copy.html");
		const put = await fetch(`${baseUrl}/api/vpk-html/notes?page=${page}`, { body: JSON.stringify({ notes: "Narrate the spike.", revision: 1 }), headers: { "Content-Type": "application/json" }, method: "PUT" });
		assert.equal(put.status, 200);
		const get = await fetch(`${baseUrl}/api/vpk-html/notes?page=${page}`);
		assert.deepEqual(await get.json(), { notes: "Narrate the spike.", revision: 1 });
		assert.deepEqual(JSON.parse(fs.readFileSync(notesPath, "utf8"))["local/output/vpk-html-v2/spike/copy.html"], { notes: "Narrate the spike.", revision: 1 });
		const bad = await fetch(`${baseUrl}/api/vpk-html/notes?page=${encodeURIComponent("local/elsewhere/secret.html")}`);
		assert.equal(bad.status, 400);
	}, { env: { NODE_ENV: "development" }, notesPath, repoRoot });
});

// Built at runtime so no credential-shaped literal sits in the repository.
const FAKE_SECRET = ["sk", "proj", "Zz9".repeat(9)].join("-");

test("T-BE5 publish-gist publishes a local artifact once the preflight scan passes", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const calls = [];
	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, { body: JSON.stringify({ page: "local/artifacts/vpk-html/eu26/eu26.html" }), headers: { "Content-Type": "application/json" }, method: "POST" });
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), { ok: true, url: "https://gist.github.com/user/local123" });
	}, {
		env: { NODE_ENV: "development" },
		execFileImpl: (file, args, callback) => { calls.push({ args, file }); callback(null, "https://gist.github.com/user/local123\n", ""); },
		repoRoot,
	});
	assert.equal(calls.length, 1);
	const { file, args: [command, action, snapshot, ...flags] } = calls[0];
	assert.deepEqual([file, command, action], ["gh", "gist", "create"]);
	assert.equal(path.basename(snapshot), "eu26.html");
	assert.deepEqual(flags, ["--desc", "vpk-html: local/artifacts/vpk-html/eu26/eu26.html"]);
});

test("T-BE6 publish-gist refuses a local artifact with a planted secret, never runs gh and never echoes the secret", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	const leaky = path.join(repoRoot, "artifacts", "vpk-html", "eu26", "leaky.html");
	fs.writeFileSync(leaky, `<!doctype html><title>Leaky</title><script>const key = "${FAKE_SECRET}";</script>`);
	let called = false;
	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, { body: JSON.stringify({ page: "local/artifacts/vpk-html/eu26/leaky.html" }), headers: { "Content-Type": "application/json" }, method: "POST" });
		const text = await response.text();
		assert.equal(response.status, 422);
		const payload = JSON.parse(text);
		assert.match(payload.error, /^Publish preflight failed \(1 error\)/u);
		assert.deepEqual(payload.findings.map(({ id, rule, severity }) => ({ id, rule, severity })), [{ id: "P1", rule: "secret", severity: "error" }]);
		assert.equal(text.includes(FAKE_SECRET.slice(0, 12)), false, "the response carries no part of the matched secret");
		assert.equal(text.includes("sk-p"), false, "not even the scanner's four-character preview");
	}, { env: { NODE_ENV: "development" }, execFileImpl: () => { called = true; }, repoRoot });
	assert.equal(called, false, "gh never runs when the scan fails");
});

test("vpk-html publish-gist redacts a planted secret inside a matched local path and returns numeric offsets", async (t) => {
	const { prepublishScan } = await import("../../.agents/skills/vpk-html/scripts/publish.mjs");
	const { repoRoot, rootDir } = createLocalRepo(t);
	const page = "local/artifacts/vpk-html/eu26/leaky.html";
	const localPath = `/Users/${FAKE_SECRET}/`;
	const html = `<!doctype html>
<p>${localPath} /home/reviewer/ http://localhost:3000 http://127.0.0.1:8080</p>
<p>[DATA NEEDED: inbox] [DATA NEEDED: projects]</p>
<script type="application/json" data-vpk-review>{"comments":["first","second"]}</script>`;
	fs.writeFileSync(path.join(repoRoot, page.slice("local/".length)), html);
	const prepublishScanImpl = (source, options) => prepublishScan(source, { ...options, weightWarnings: () => [`Size warning for ${localPath} at offset 999`] });
	const execFileImpl = t.mock.fn((_file, _args, callback) => callback(null, "https://gist.github.com/user/ignored"));

	await withServer(rootDir, async (baseUrl) => {
		const response = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", {}, { body: JSON.stringify({ page }) });
		assert.equal(response.status, 422);
		assert.equal(execFileImpl.mock.callCount(), 0);
		for (const sensitiveText of [FAKE_SECRET, localPath, "/home/reviewer/", "http://localhost:3000", page]) {
			assert.equal(response.text.includes(sensitiveText), false);
		}
		assert.deepEqual(JSON.parse(response.text).findings, [
			{ id: "P1", rule: "secret", severity: "error", message: "Potential credential detected (1 match)", offset: html.indexOf(FAKE_SECRET) },
			{ id: "P2", rule: "local-path", severity: "error", message: "Local filesystem path detected (2 matches)", offset: html.indexOf(localPath) },
			{ id: "P3", rule: "local-url", severity: "warning", message: "Local URL detected (2 matches)", offset: html.indexOf("http://localhost:3000") },
			{ id: "P4", rule: "review-data", severity: "error", message: "Embedded review data detected (2 matches)" },
			{ id: "P5", rule: "data-needed", severity: "warning", message: "Unresolved data marker detected (2 matches)" },
			{ id: "P6", rule: "size", severity: "warning", message: "Document size warning (1 match)" },
		]);
	}, { repoRoot, execFileImpl, prepublishScanImpl });
});

test("T-BE7 publish-gist scans catalog pages too and stays local-only and dev-only for local artifacts", async (t) => {
	const { repoRoot, rootDir } = createLocalRepo(t);
	fs.writeFileSync(path.join(rootDir, "assets", "demos", "leaky.html"), `<!doctype html><title>Leaky demo</title><p>${FAKE_SECRET}</p>`);
	const execCalls = [];
	const execFileImpl = (...args) => { execCalls.push(args); args.at(-1)(null, "https://gist.github.com/x", ""); };
	await withServer(rootDir, async (baseUrl) => {
		const catalog = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, { body: JSON.stringify({ page: "assets/demos/leaky.html" }), headers: { "Content-Type": "application/json" }, method: "POST" });
		assert.equal(catalog.status, 422);
		for (const headers of [{ Host: "rebound.example" }, { Origin: "https://evil.example" }]) {
			const response = await postWithHeaders(baseUrl, "/api/vpk-html/publish-gist", headers, { body: JSON.stringify({ page: "local/artifacts/vpk-html/eu26/eu26.html" }) });
			assert.equal(response.status, 403, JSON.stringify(headers));
		}
		const escape = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, { body: JSON.stringify({ page: "local/elsewhere/secret.html" }), headers: { "Content-Type": "application/json" }, method: "POST" });
		assert.equal(escape.status, 400);
	}, { env: { NODE_ENV: "development" }, execFileImpl, repoRoot });
	await withServer(rootDir, async (baseUrl) => {
		const response = await fetch(`${baseUrl}/api/vpk-html/publish-gist`, { body: JSON.stringify({ page: "local/artifacts/vpk-html/eu26/eu26.html" }), headers: { "Content-Type": "application/json" }, method: "POST" });
		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { error: "Not available" });
	}, { env: { NODE_ENV: "production" }, execFileImpl, repoRoot });
	assert.equal(execCalls.length, 0);
});

test("vpk-html write routes refuse non-local requests", async (t) => {
	const rootDir = createFixtureRoot(t);
	const before = fs.readFileSync(path.join(rootDir, "assets", "demos", "demo.html"), "utf8");
	const execCalls = [];
	await withServer(rootDir, async (baseUrl) => {
		const routes = [
			["PUT", "/api/vpk-html/notes?page=assets/demos/demo.html", { notes: "x" }],
			["POST", "/api/vpk-html/publish-gist", { page: "assets/demos/demo.html" }],
		];
		for (const [method, routePath, body] of routes) {
			for (const headers of [{ Host: "rebound.example" }, { Origin: "https://evil.example" }]) {
				const response = await postWithHeaders(baseUrl, routePath, headers, { body: JSON.stringify(body), method });
				assert.equal(response.status, 403, `${method} ${routePath} ${JSON.stringify(headers)}`);
			}
		}
	}, {
		env: { NODE_ENV: "development" },
		execFileImpl: (...args) => { execCalls.push(args); args.at(-1)(null, "https://gist.github.com/x", ""); },
		notesPath: path.join(rootDir, "notes.json"),
	});
	assert.equal(fs.readFileSync(path.join(rootDir, "assets", "demos", "demo.html"), "utf8"), before);
	assert.equal(fs.existsSync(path.join(rootDir, "notes.json")), false);
	assert.equal(execCalls.length, 0);
});
