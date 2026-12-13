"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsPromises = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const zlib = require("node:zlib");
const express = require("express");

const {
	createPrecompressedMiddleware,
	indexPrecompressedFiles,
	isImmutableNextAssetPath,
	sendPrecompressedFile,
	setStaticCacheHeaders,
} = require("./static-asset-delivery");

function createTempDir() {
	return fs.mkdtempSync(path.join(os.tmpdir(), "vpk-static-delivery-"));
}

function writeFile(filePath, content) {
	fs.mkdirSync(path.dirname(filePath), { recursive: true });
	fs.writeFileSync(filePath, content);
}

function rawRequest(url, headers = {}, method = "GET") {
	return new Promise((resolve, reject) => {
		http.get(url, { headers, method }, (response) => {
			const chunks = [];
			response.on("data", (chunk) => chunks.push(chunk));
			response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
			response.on("error", reject);
		}).on("error", reject);
	});
}

function captureCacheControl(relativeFile) {
	const headers = {};
	const res = {
		setHeader(name, value) {
			headers[name.toLowerCase()] = value;
		},
	};
	const publicPath = path.resolve("/tmp/vpk-public");
	setStaticCacheHeaders(res, path.join(publicPath, relativeFile), publicPath);
	return headers["cache-control"];
}

test("isImmutableNextAssetPath identifies immutable hashed Next assets", () => {
	assert.equal(isImmutableNextAssetPath("_next/static/chunks/abc123.js"), true);
	assert.equal(isImmutableNextAssetPath("_next/static/css/app.css"), true);
	assert.equal(isImmutableNextAssetPath("_next/static/media/font.woff2"), true);
	assert.equal(isImmutableNextAssetPath("_next/static/development/_buildManifest.js"), false);
	assert.equal(isImmutableNextAssetPath("_next/static/_buildManifest.js"), false);
	assert.equal(isImmutableNextAssetPath("_next/static/_ssgManifest.js"), false);
	assert.equal(isImmutableNextAssetPath("index.html"), false);
});

test("setStaticCacheHeaders applies immutable, media SWR, and revalidation policies", () => {
	assert.equal(
		captureCacheControl("_next/static/chunks/main-abc.js"),
		"public, max-age=31536000, immutable",
	);
	assert.equal(
		captureCacheControl("_next/static/css/app.css.br"),
		"public, max-age=31536000, immutable",
	);

	for (const revalidated of [
		"index.html",
		"rovo.html.br",
		"rovo/__next._full.txt",
		"manifest.json",
		"_next/static/_buildManifest.js",
		"_next/static/_ssgManifest.js",
		"_next/static/development/app.js",
		"_next/static/development/icon.svg",
	]) {
		assert.equal(captureCacheControl(revalidated), "public, max-age=0", revalidated);
	}

	for (const media of [
		"favicon.ico",
		"website/hero.svg",
		"website/hero.svg.br",
		"website/hero.svg.gz",
		"fonts/inter.woff2",
		"fonts/inter.woff",
		"fonts/inter.ttf",
		"fonts/inter.otf",
		"images/logo.png",
		"images/photo.jpg",
		"images/photo.jpeg",
		"images/photo.webp",
		"images/photo.avif",
		"images/anim.gif",
		"videos/demo.mp4",
		"videos/demo.webm",
	]) {
		assert.equal(
			captureCacheControl(media),
			"public, max-age=86400, stale-while-revalidate=604800",
			media,
		);
	}
});

test("indexPrecompressedFiles skips stale, larger, and dot-prefixed siblings", (t) => {
	const publicPath = createTempDir();
	t.after(() => fs.rmSync(publicPath, { force: true, recursive: true }));

	const content = "const repeated = 123;\n".repeat(100);
	const good = path.join(publicPath, "_next/static/chunks/good.js");
	writeFile(good, content);
	writeFile(`${good}.br`, zlib.brotliCompressSync(content));
	writeFile(`${good}.gz`, zlib.gzipSync(content));

	const stale = path.join(publicPath, "stale.html");
	writeFile(stale, content);
	writeFile(`${stale}.gz`, zlib.gzipSync(content));
	fs.utimesSync(`${stale}.gz`, new Date(0), new Date(0));

	const bigger = path.join(publicPath, "tiny.json");
	writeFile(bigger, "{}");
	writeFile(`${bigger}.br`, zlib.brotliCompressSync("{}"));

	const hidden = path.join(publicPath, ".hidden.json");
	writeFile(hidden, content);
	writeFile(`${hidden}.br`, zlib.brotliCompressSync(content));

	const index = indexPrecompressedFiles(path.resolve(publicPath));
	assert.deepEqual(index.get(path.resolve(good)), {
		br: `${path.resolve(good)}.br`,
		gz: `${path.resolve(good)}.gz`,
	});
	assert.equal(index.has(path.resolve(stale)), false);
	assert.equal(index.has(path.resolve(bigger)), false);
	assert.equal(index.has(path.resolve(hidden)), false);
});

test("createPrecompressedMiddleware serves precompressed assets without per-request fs.stat calls", async (t) => {
	const publicPath = createTempDir();
	t.after(() => fs.rmSync(publicPath, { force: true, recursive: true }));

	const svgContent = `<svg>${"<rect width='10' height='10'/>".repeat(80)}</svg>`;
	const svgFile = path.join(publicPath, "website/hero.svg");
	writeFile(svgFile, svgContent);
	writeFile(`${svgFile}.br`, zlib.brotliCompressSync(svgContent));
	writeFile(`${svgFile}.gz`, zlib.gzipSync(svgContent));

	let postStartupSyncStats = 0;
	let startupDone = false;
	const countingFs = {
		readdirSync: (...args) => fs.readdirSync(...args),
		statSync: (...args) => {
			if (startupDone) postStartupSyncStats += 1;
			return fs.statSync(...args);
		},
	};

	const app = express();
	app.use(createPrecompressedMiddleware(publicPath, { fsModule: countingFs }));
	app.use(express.static(publicPath, {
		setHeaders: (res, filePath) => setStaticCacheHeaders(res, filePath, path.resolve(publicPath)),
	}));
	startupDone = true;

	let asyncStatCalls = 0;
	const originalAsyncStat = fsPromises.stat;
	fsPromises.stat = (...args) => {
		asyncStatCalls += 1;
		return originalAsyncStat(...args);
	};
	t.after(() => {
		fsPromises.stat = originalAsyncStat;
	});

	const server = http.createServer(app);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(() => new Promise((resolve) => server.close(resolve)));
	const baseUrl = `http://127.0.0.1:${server.address().port}`;

	const br = await rawRequest(`${baseUrl}/website/hero.svg`, { "Accept-Encoding": "br, gzip" });
	assert.equal(br.status, 200);
	assert.equal(br.headers["content-encoding"], "br");
	assert.equal(br.headers["cache-control"], "public, max-age=86400, stale-while-revalidate=604800");
	assert.match(br.headers.vary, /Accept-Encoding/u);
	assert.equal(zlib.brotliDecompressSync(br.body).toString(), svgContent);

	const gz = await rawRequest(`${baseUrl}/website/hero.svg`, { "Accept-Encoding": "gzip" });
	assert.equal(gz.status, 200);
	assert.equal(gz.headers["content-encoding"], "gzip");
	assert.equal(zlib.gunzipSync(gz.body).toString(), svgContent);

	assert.equal(postStartupSyncStats, 0);
	assert.equal(asyncStatCalls, 0);
});

test("sendPrecompressedFile continues to work standalone with dynamic mtime checks", async (t) => {
	const publicPath = createTempDir();
	t.after(() => fs.rmSync(publicPath, { force: true, recursive: true }));

	const content = "<main>Standalone fallback</main>".repeat(80);
	const indexFile = path.join(publicPath, "index.html");
	writeFile(indexFile, content);
	writeFile(`${indexFile}.gz`, zlib.gzipSync(content));

	const app = express();
	app.get("/fallback", async (req, res, next) => {
		try {
			if (await sendPrecompressedFile(req, res, indexFile, path.resolve(publicPath))) return;
			res.sendFile("index.html", { root: path.resolve(publicPath) });
		} catch (error) {
			next(error);
		}
	});

	const server = http.createServer(app);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(() => new Promise((resolve) => server.close(resolve)));
	const baseUrl = `http://127.0.0.1:${server.address().port}`;

	const compressed = await rawRequest(`${baseUrl}/fallback`, { "Accept-Encoding": "gzip" });
	assert.equal(compressed.headers["content-encoding"], "gzip");
	assert.equal(zlib.gunzipSync(compressed.body).toString(), content);

	fs.utimesSync(`${indexFile}.gz`, new Date(0), new Date(0));
	const stale = await rawRequest(`${baseUrl}/fallback`, { "Accept-Encoding": "gzip" });
	assert.equal(stale.headers["content-encoding"], undefined);
	assert.equal(stale.body.toString(), content);
});
