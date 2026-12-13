import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request } from "node:http";
import test from "node:test";

import { createViteRelay } from "./vite-relay.mjs";

async function listen(server, t) {
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => new Promise((resolve) => server.close(resolve)));
	return "http://127.0.0.1:" + server.address().port;
}

test("forwards native routes and restores only bare Vite flags", async (t) => {
	const received = [];
	const upstream = await listen(createServer((request, response) => {
		received.push({ method: request.method, url: request.url });
		response.writeHead(200, { "content-type": "text/plain" }).end(request.url);
	}), t);
	const relay = await listen(createViteRelay({
		upstream,
		prefixes: ["/prototypes/roadmap/", "/__roadmap-assets"],
	}), t);

	const entry = await fetch(relay + "/prototypes/roadmap/board", { method: "HEAD" });
	assert.equal(entry.status, 200);
	const module = await fetch(relay + "/prototypes/roadmap/assets/photo.png?url=&version=1&raw=keep&value=%3Furl%3D&import=");
	assert.equal(await module.text(), "/prototypes/roadmap/assets/photo.png?url&version=1&raw=keep&value=%3Furl%3D&import");
	const icon = await fetch(relay + "/__roadmap-assets/icon.svg?raw=&empty=");
	assert.equal(await icon.text(), "/__roadmap-assets/icon.svg?raw&empty=");

	const otherProject = await fetch(relay + "/prototypes/roadmap-other/board");
	assert.equal(otherProject.status, 404);
	const outsideMount = await fetch(relay + "/prototypes/roadmap/%2e%2e/other");
	assert.equal(outsideMount.status, 404);
	assert.deepEqual(received.map(({ method }) => method), ["HEAD", "GET", "GET"]);
});

function upgrade(url) {
	return new Promise((resolve, reject) => {
		const attempt = request(url, {
			headers: { connection: "Upgrade", upgrade: "websocket", "sec-websocket-protocol": "vite-hmr" },
		});
		attempt.on("upgrade", (response, socket, head) => {
			// Bytes that arrived with the handshake belong to the socket's stream.
			if (head.length) socket.unshift(head);
			resolve({ status: response.statusCode, headers: response.headers, socket });
		});
		attempt.on("response", (response) => {
			response.resume();
			resolve({ status: response.statusCode });
		});
		attempt.on("error", reject);
		attempt.setTimeout(2000, () => attempt.destroy(new Error("The relay left the hot-reload handshake hanging.")));
		attempt.end();
	});
}

// The line Vite 7 serves in /@vite/client for a server with this base.
const viteClient = [
	"const hmrPort = null;",
	"const socketHost = `${null || importMetaUrl.hostname}:${hmrPort || importMetaUrl.port}${\"/prototypes/roadmap/\"}`;",
	"const directSocketHost = \"127.0.0.1:5173/prototypes/roadmap/\";",
].join("\n");

test("forwards the hot-reload socket in both directions", async (t) => {
	const received = [];
	const clientRequests = [];
	const native = createServer((incoming, response) => {
		clientRequests.push({ url: incoming.url, revalidates: "if-none-match" in incoming.headers });
		response.writeHead(200, { "content-type": "text/javascript", etag: "W/\"client\"" }).end(viteClient);
	});
	native.on("upgrade", (incoming, socket) => {
		received.push({ url: incoming.url, host: incoming.headers.host, protocol: incoming.headers["sec-websocket-protocol"] });
		socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: vite-hmr\r\n\r\n");
		socket.write("connected");
		socket.on("data", (chunk) => socket.write("update:" + chunk));
		socket.on("end", () => socket.destroy());
		socket.on("error", () => {});
	});
	const upstream = await listen(native, t);
	const relay = await listen(createViteRelay({ upstream, prefixes: ["/prototypes/roadmap"] }), t);

	// A host such as Next redirects the mount's trailing slash, which a socket
	// handshake cannot follow, so the client is pointed at a slash-free path.
	const client = await fetch(relay + "/prototypes/roadmap/@vite/client", { headers: { "if-none-match": "W/\"client\"" } });
	const served = await client.text();
	assert.equal(client.status, 200);
	assert.ok(served.includes("${\"/prototypes/roadmap/__vite-relay-hmr\"}`;"), served);
	assert.ok(served.includes("const directSocketHost = \"127.0.0.1:5173/prototypes/roadmap/\";"));
	assert.equal(client.headers.get("etag"), null);
	assert.equal(Number(client.headers.get("content-length")), Buffer.byteLength(served));
	assert.deepEqual(clientRequests, [{ url: "/prototypes/roadmap/@vite/client", revalidates: false }]);

	const live = await upgrade(relay + "/prototypes/roadmap/__vite-relay-hmr?t=abc");
	try {
		assert.equal(live.status, 101);
		assert.equal(live.headers["sec-websocket-protocol"], "vite-hmr");
		const [greeting] = await once(live.socket, "data");
		assert.equal(String(greeting), "connected");
		live.socket.write("save");
		const [reply] = await once(live.socket, "data");
		assert.equal(String(reply), "update:save");
		assert.deepEqual(received, [{ url: "/prototypes/roadmap/?t=abc", host: new URL(upstream).host, protocol: "vite-hmr" }]);
	} finally {
		// An open socket would keep both servers from closing.
		live.socket?.destroy();
	}

	const outsideMount = await upgrade(relay + "/prototypes/roadmap-other/__vite-relay-hmr?t=abc");
	assert.equal(outsideMount.status, 404);
	assert.equal(received.length, 1);
});

test("disables the gallery feedback layer on App.tsx without affecting other modules", async (t) => {
	const requests = [];
	const galleryApp = "function GalleryShell() {\n\tconst showFeedbackLayer = isFullScreenPrototype && feedbackCapabilities.inspect;\n\treturn showFeedbackLayer;\n}\n";
	const upstream = await listen(createServer((incoming, response) => {
		requests.push({
			url: incoming.url,
			revalidates: "if-none-match" in incoming.headers || "if-modified-since" in incoming.headers,
		});
		const body = incoming.url?.startsWith("/prototypes/butter/src/app/App.tsx") ? galleryApp : "export const ok = true;\n";
		response.writeHead(200, {
			"content-type": "text/javascript",
			etag: 'W/"app"',
			"last-modified": "Tue, 08 Dec 2026 13:05:41 GMT",
		}).end(body);
	}), t);
	const relay = await listen(createViteRelay({ upstream, prefixes: ["/prototypes/butter"] }), t);

	const app = await fetch(relay + "/prototypes/butter/src/app/App.tsx?t=123", {
		headers: { "if-none-match": 'W/"app"', "if-modified-since": "Tue, 08 Dec 2026 13:05:41 GMT" },
	});
	const appBody = await app.text();
	assert.equal(app.status, 200);
	assert.ok(appBody.includes("const showFeedbackLayer = false && isFullScreenPrototype && feedbackCapabilities.inspect;"), appBody);
	assert.equal(app.headers.get("etag"), null);
	assert.equal(app.headers.get("last-modified"), null);
	assert.equal(Number(app.headers.get("content-length")), Buffer.byteLength(appBody));

	const other = await fetch(relay + "/prototypes/butter/src/app/other.ts", {
		headers: { "if-none-match": 'W/"app"' },
	});
	assert.equal(await other.text(), "export const ok = true;\n");
	assert.equal(other.headers.get("etag"), 'W/"app"');
	assert.deepEqual(requests, [
		{ url: "/prototypes/butter/src/app/App.tsx?t=123", revalidates: false },
		{ url: "/prototypes/butter/src/app/other.ts", revalidates: true },
	]);
});

test("rejects upstreams outside loopback", () => {
	assert.throws(() => createViteRelay({
		upstream: "http://example.org",
		prefixes: ["/prototypes/roadmap"],
	}), /loopback HTTP origin/u);
});
