import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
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

test("rejects upstreams outside loopback", () => {
	assert.throws(() => createViteRelay({
		upstream: "http://example.org",
		prefixes: ["/prototypes/roadmap"],
	}), /loopback HTTP origin/u);
});
