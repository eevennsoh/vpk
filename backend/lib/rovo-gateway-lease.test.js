const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

// The gateway's side of a pool lease: every path that acquires a port ends its lease.
const {
	generateTextViaRovo,
	initPool,
	replayViaRovo,
	streamViaRovo,
} = require("./rovo-gateway");

function listen(server) {
	return new Promise((resolve, reject) => {
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			if (!address || typeof address !== "object") {
				reject(new Error("Failed to read test server address"));
				return;
			}
			resolve(address.port);
		});
	});
}

function close(server) {
	return new Promise((resolve) => server.close(() => resolve()));
}

test("a paused tool call's continuation replay uses its reserved pool port as busy", async () => {
	const { createRovoPool } = require("./rovo-pool");
	const server = http.createServer((req, res) => {
		req.resume();
		req.on("end", () => {
			if (req.url === "/v3/replay" && req.method === "POST") {
				res.writeHead(200, { "Content-Type": "text/event-stream" });
				res.write('event: part_start\ndata: {"index":0,"part":{"content":"Resumed","part_kind":"text"},"event_kind":"part_start"}\n\n');
				res.end();
				return;
			}
			res.writeHead(404, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ detail: "Not Found" }));
		});
	});
	const port = await listen(server);
	const pool = createRovoPool([port], { healthCheckIntervalMs: 0, healthCheck: async () => {} });
	try {
		const handle = await pool.acquire();
		handle.reserve("paused tool call");
		const statusDuringReplay = [];

		await replayViaRovo({
			port,
			portHandle: handle,
			onTextDelta: () => {
				statusDuringReplay.push(pool.getStatus().ports[0].status);
			},
		});

		assert.deepEqual(statusDuringReplay, ["busy"]);
		assert.equal(handle.settleLease("release"), true);
		assert.equal(pool.getStatus().ports[0].status, "available");
	} finally {
		pool.shutdown();
		await close(server);
	}
});

test("streamViaRovo ends the lease when a callback throws before the stream starts", async () => {
	const settles = [];
	initPool({
		acquire: async () => ({
			port: 9,
			settleLease: (disposition) => {
				settles.push(disposition);
				return true;
			},
		}),
	});
	try {
		await assert.rejects(
			streamViaRovo({
				message: "hello",
				onTextDelta: () => {},
				onPortAcquired: () => {
					throw new Error("listener failed");
				},
			}),
			/listener failed/u,
		);
		assert.deepEqual(settles, ["release"]);
	} finally {
		initPool(null);
	}
});

test("streamViaRovo waits for the port-acquired callback before queuing the message", async () => {
	// Regression: the callback was not awaited, so a thread's session was still being
	// prepared when its message was queued into the port's previous session.
	const order = [];
	const server = http.createServer((req, res) => {
		req.resume();
		req.on("end", () => {
			if (req.url === "/v3/set_chat_message" && req.method === "POST") {
				order.push("message queued");
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ response: "Chat message set" }));
				return;
			}
			if (req.url.startsWith("/v3/stream_chat") && req.method === "GET") {
				res.writeHead(200, { "Content-Type": "text/event-stream" });
				res.write('event: part_start\ndata: {"index":0,"part":{"content":"Hi","part_kind":"text"},"event_kind":"part_start"}\n\n');
				res.end();
				return;
			}
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end("{}");
		});
	});
	const port = await listen(server);
	const previousPort = process.env.ROVO_PORT;
	process.env.ROVO_PORT = String(port);
	try {
		await streamViaRovo({
			message: "hello",
			onTextDelta: () => {},
			onPortAcquired: async () => {
				await new Promise((resolve) => setTimeout(resolve, 20));
				order.push("session ready");
			},
		});
		assert.deepEqual(order, ["session ready", "message queued"]);
	} finally {
		if (previousPort === undefined) {
			delete process.env.ROVO_PORT;
		} else {
			process.env.ROVO_PORT = previousPort;
		}
		await close(server);
	}
});

// A fake Serve that records the order of the requests a text generation makes.
function createTextGenerationServer(requests) {
	return http.createServer((req, res) => {
		req.resume();
		req.on("end", () => {
			requests.push(`${req.method} ${req.url.split("?")[0]}`);
			if (req.url.startsWith("/v3/stream_chat")) {
				res.writeHead(200, { "Content-Type": "text/event-stream" });
				res.write('event: part_start\ndata: {"index":0,"part":{"content":"Done","part_kind":"text"},"event_kind":"part_start"}\n\n');
				res.end();
				return;
			}
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ session_id: "scratch-1" }));
		});
	});
}

async function withRovoPort(server, run) {
	const port = await listen(server);
	const previousPort = process.env.ROVO_PORT;
	process.env.ROVO_PORT = String(port);
	try {
		await run();
	} finally {
		if (previousPort === undefined) {
			delete process.env.ROVO_PORT;
		} else {
			process.env.ROVO_PORT = previousPort;
		}
		await close(server);
	}
}

// Regression: text generation was queued into the port's current session, so an artifact
// requested in a new thread repeated the previous thread's content.
test("generateTextViaRovo starts its own session before queuing the prompt", async () => {
	const requests = [];
	await withRovoPort(createTextGenerationServer(requests), async () => {
		const text = await generateTextViaRovo({ prompt: "Write a status update", conflictPolicy: "wait-for-turn" });

		assert.equal(text, "Done");
		assert.deepEqual(requests.slice(0, 2), ["POST /v3/sessions/create", "POST /v3/set_chat_message"]);
	});
});

test("streamViaRovo starts its own session for text generation and not for a chat turn", async () => {
	const generation = [];
	await withRovoPort(createTextGenerationServer(generation), async () => {
		await streamViaRovo({ message: "Write a status update", freshSession: true, onTextDelta: () => {} });
	});
	assert.deepEqual(generation.slice(0, 2), ["POST /v3/sessions/create", "POST /v3/set_chat_message"]);

	const chatTurn = [];
	await withRovoPort(createTextGenerationServer(chatTurn), async () => {
		await streamViaRovo({ message: "hello", onTextDelta: () => {} });
	});
	assert.equal(chatTurn.includes("POST /v3/sessions/create"), false);
});

test("unpooled generations each start their session right before their own prompt", async () => {
	// Regression: both sessions were created before either prompt was queued, so the two
	// generations ran in the second session and shared its history.
	const requests = [];
	await withRovoPort(createTextGenerationServer(requests), async () => {
		await Promise.all([
			generateTextViaRovo({ prompt: "First", conflictPolicy: "wait-for-turn" }),
			generateTextViaRovo({ prompt: "Second", conflictPolicy: "wait-for-turn" }),
		]);
	});

	assert.deepEqual(
		requests.filter((request) => request === "POST /v3/sessions/create" || request === "POST /v3/set_chat_message"),
		[
			"POST /v3/sessions/create",
			"POST /v3/set_chat_message",
			"POST /v3/sessions/create",
			"POST /v3/set_chat_message",
		],
	);
});
