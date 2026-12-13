"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const test = require("node:test");
const zlib = require("node:zlib");
const express = require("express");

const {
	registerApiCompressionMiddleware,
} = require("./api-compression");

function rawRequest(url, headers = {}, method = "GET") {
	return new Promise((resolve, reject) => {
		const req = http.request(url, { headers, method }, (response) => {
			const chunks = [];
			response.on("data", (chunk) => chunks.push(chunk));
			response.on("end", () => resolve({
				status: response.statusCode,
				headers: response.headers,
				body: Buffer.concat(chunks),
			}));
			response.on("error", reject);
		});
		req.on("error", reject);
		req.end();
	});
}

async function withTestServer(t, registerRoutes) {
	const app = express();
	registerApiCompressionMiddleware(app);
	registerRoutes(app);
	const server = http.createServer(app);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(() => new Promise((resolve) => server.close(resolve)));
	return `http://127.0.0.1:${server.address().port}`;
}

test("registerApiCompressionMiddleware validates the Express app", () => {
	assert.throws(() => registerApiCompressionMiddleware(null), /Express app/u);
});

test("compresses large /api JSON and text responses with brotli or gzip", async (t) => {
	const largePayload = {
		items: Array.from({ length: 80 }, (_, index) => ({
			id: `item-${index}`,
			title: "Repeated API payload content for compression testing",
		})),
	};
	const largeText = "Repeated plain text response line.\n".repeat(60);

	const baseUrl = await withTestServer(t, (app) => {
		app.get("/api/json", (_req, res) => res.json(largePayload));
		app.get("/api/send-object", (_req, res) => res.send(largePayload));
		app.get("/api/send-text", (_req, res) => res.type("text/plain").send(largeText));
		app.get("/api/send-html-default", (_req, res) => res.send(`<p>${largeText}</p>`));
		app.get("/api/send-json-buffer", (_req, res) => {
			res.type("application/json").send(Buffer.from(JSON.stringify(largePayload), "utf8"));
		});
		app.get("/outside-api", (_req, res) => res.json(largePayload));
	});

	const br = await rawRequest(`${baseUrl}/api/json`, { "Accept-Encoding": "gzip, deflate, br, zstd" });
	assert.equal(br.status, 200);
	assert.equal(br.headers["content-encoding"], "br");
	assert.match(br.headers.vary, /Accept-Encoding/u);
	assert.match(br.headers["content-type"], /application\/json/u);
	assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(br.body).toString()), largePayload);

	const gzPreferred = await rawRequest(`${baseUrl}/api/json`, { "Accept-Encoding": "br;q=0.5, gzip;q=1" });
	assert.equal(gzPreferred.status, 200);
	assert.equal(gzPreferred.headers["content-encoding"], "gzip");
	assert.deepEqual(JSON.parse(zlib.gunzipSync(gzPreferred.body).toString()), largePayload);

	const gz = await rawRequest(`${baseUrl}/api/json`, { "Accept-Encoding": "gzip" });
	assert.equal(gz.status, 200);
	assert.equal(gz.headers["content-encoding"], "gzip");
	assert.match(gz.headers.vary, /Accept-Encoding/u);
	assert.deepEqual(JSON.parse(zlib.gunzipSync(gz.body).toString()), largePayload);

	const sendObject = await rawRequest(`${baseUrl}/api/send-object`, { "Accept-Encoding": "br" });
	assert.equal(sendObject.headers["content-encoding"], "br");
	assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(sendObject.body).toString()), largePayload);

	const sendText = await rawRequest(`${baseUrl}/api/send-text`, { "Accept-Encoding": "gzip" });
	assert.equal(sendText.headers["content-encoding"], "gzip");
	assert.match(sendText.headers["content-type"], /text\/plain/u);
	assert.equal(zlib.gunzipSync(sendText.body).toString(), largeText);

	const sendDefaultHtml = await rawRequest(`${baseUrl}/api/send-html-default`, { "Accept-Encoding": "br" });
	assert.equal(sendDefaultHtml.headers["content-encoding"], "br");
	assert.match(sendDefaultHtml.headers["content-type"], /text\/html/u);
	assert.equal(zlib.brotliDecompressSync(sendDefaultHtml.body).toString(), `<p>${largeText}</p>`);

	const sendJsonBuffer = await rawRequest(`${baseUrl}/api/send-json-buffer`, { "Accept-Encoding": "br" });
	assert.equal(sendJsonBuffer.headers["content-encoding"], "br");
	assert.deepEqual(JSON.parse(zlib.brotliDecompressSync(sendJsonBuffer.body).toString()), largePayload);

	const outside = await rawRequest(`${baseUrl}/outside-api`, { "Accept-Encoding": "br, gzip" });
	assert.equal(outside.headers["content-encoding"], undefined);
	assert.deepEqual(JSON.parse(outside.body.toString()), largePayload);
});

test("skips small payloads, HEAD, 204/304, already-encoded, no-transform, SSE, binary, and identity", async (t) => {
	const largePayload = { data: "x".repeat(2048) };
	const preCompressed = zlib.gzipSync(Buffer.from(JSON.stringify(largePayload)));

	const baseUrl = await withTestServer(t, (app) => {
		app.get("/api/small", (_req, res) => res.json({ ok: true }));
		app.get("/api/large", (_req, res) => res.json(largePayload));
		app.get("/api/no-content", (_req, res) => res.status(204).send(""));
		app.get("/api/not-modified", (_req, res) => res.status(304).send(""));
		app.get("/api/already-encoded", (_req, res) => {
			res.setHeader("Content-Encoding", "gzip");
			res.type("application/json").send(preCompressed);
		});
		app.get("/api/no-transform", (_req, res) => {
			res.setHeader("Cache-Control", "private, no-transform");
			res.json(largePayload);
		});
		app.get("/api/sse-stream", (_req, res) => {
			res.setHeader("Content-Type", "text/event-stream");
			res.write(`data: ${"a".repeat(2048)}\n\n`);
			res.end();
		});
		app.get("/api/sse-send", (_req, res) => {
			res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
			res.send(`data: ${"a".repeat(2048)}\n\n`);
		});
		app.get("/api/binary", (_req, res) => {
			res.type("image/png").send(Buffer.alloc(2048, 0x41));
		});
		app.get("/api/raw-buffer", (_req, res) => {
			res.send(Buffer.alloc(2048, 0x41));
		});
	});

	const small = await rawRequest(`${baseUrl}/api/small`, { "Accept-Encoding": "br, gzip" });
	assert.equal(small.headers["content-encoding"], undefined);
	assert.deepEqual(JSON.parse(small.body.toString()), { ok: true });

	const head = await rawRequest(`${baseUrl}/api/large`, { "Accept-Encoding": "br, gzip" }, "HEAD");
	assert.equal(head.status, 200);
	assert.equal(head.headers["content-encoding"], undefined);
	assert.equal(head.body.length, 0);

	const noContent = await rawRequest(`${baseUrl}/api/no-content`, { "Accept-Encoding": "br" });
	assert.equal(noContent.status, 204);
	assert.equal(noContent.headers["content-encoding"], undefined);

	const notModified = await rawRequest(`${baseUrl}/api/not-modified`, { "Accept-Encoding": "br" });
	assert.equal(notModified.status, 304);
	assert.equal(notModified.headers["content-encoding"], undefined);

	const alreadyEncoded = await rawRequest(`${baseUrl}/api/already-encoded`, { "Accept-Encoding": "br, gzip" });
	assert.equal(alreadyEncoded.headers["content-encoding"], "gzip");
	assert.deepEqual(JSON.parse(zlib.gunzipSync(alreadyEncoded.body).toString()), largePayload);

	const noTransform = await rawRequest(`${baseUrl}/api/no-transform`, { "Accept-Encoding": "br, gzip" });
	assert.equal(noTransform.headers["content-encoding"], undefined);
	assert.deepEqual(JSON.parse(noTransform.body.toString()), largePayload);

	const sseStream = await rawRequest(`${baseUrl}/api/sse-stream`, { "Accept-Encoding": "br, gzip" });
	assert.equal(sseStream.headers["content-encoding"], undefined);
	assert.match(sseStream.body.toString(), /^data: a+\n\n$/u);

	const sseSend = await rawRequest(`${baseUrl}/api/sse-send`, { "Accept-Encoding": "br, gzip" });
	assert.equal(sseSend.headers["content-encoding"], undefined);
	assert.match(sseSend.body.toString(), /^data: a+\n\n$/u);

	const binary = await rawRequest(`${baseUrl}/api/binary`, { "Accept-Encoding": "br, gzip" });
	assert.equal(binary.headers["content-encoding"], undefined);
	assert.equal(binary.body.length, 2048);

	const rawBuffer = await rawRequest(`${baseUrl}/api/raw-buffer`, { "Accept-Encoding": "br, gzip" });
	assert.equal(rawBuffer.headers["content-encoding"], undefined);
	assert.equal(rawBuffer.body.length, 2048);

	const identity = await rawRequest(`${baseUrl}/api/large`, { "Accept-Encoding": "identity" });
	assert.equal(identity.headers["content-encoding"], undefined);
	assert.deepEqual(JSON.parse(identity.body.toString()), largePayload);

	const noAcceptEncoding = await rawRequest(`${baseUrl}/api/large`, {});
	assert.equal(noAcceptEncoding.headers["content-encoding"], undefined);
	assert.deepEqual(JSON.parse(noAcceptEncoding.body.toString()), largePayload);
});
