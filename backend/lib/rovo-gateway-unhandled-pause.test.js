const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { streamViaRovo, replayViaRovo } = require("./rovo-gateway");
const {
	UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE: UNHANDLED_PAUSE_DENY_MESSAGE,
} = require("./rovo-paused-tool-calls");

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
	return new Promise((resolve, reject) => {
		server.close((error) => {
			if (error) {
				reject(error);
				return;
			}
			resolve();
		});
	});
}

function createPausedToolCallServer({ streamPath, streamMethod, pauseEvents }) {
	const resumeBodies = [];
	const server = http.createServer((req, res) => {
		const chunks = [];
		req.on("data", (chunk) => chunks.push(chunk));
		req.on("end", () => {
			if (req.url === "/v3/set_chat_message" && req.method === "POST") {
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ response: "Chat message set" }));
				return;
			}

			if (req.url.startsWith(streamPath) && req.method === streamMethod) {
				res.writeHead(200, {
					"Content-Type": "text/event-stream",
					"Cache-Control": "no-cache",
					Connection: "keep-alive",
				});
				for (const pauseEvent of pauseEvents) {
					res.write(
						`event: on_call_tools_start\ndata: ${JSON.stringify({
							...pauseEvent,
							timestamp: "2026-03-23T00:00:00.000Z",
							part_kind: "on_call_tools_start",
						})}\n\n`
					);
				}
				res.end();
				return;
			}

			if (req.url === "/v3/resume_tool_calls" && req.method === "POST") {
				resumeBodies.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ resumed: true }));
				return;
			}

			if (req.url === "/v3/cancel" && req.method === "POST") {
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ cancelled: true }));
				return;
			}

			res.writeHead(404, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ detail: "Not Found" }));
		});
	});

	return { resumeBodies, server };
}

test("streamViaRovo denies paused tool calls when no onPausedToolCalls handler is passed", async (t) => {
	const warn = t.mock.method(console, "warn", () => {});
	const { resumeBodies, server } = createPausedToolCallServer({
		streamPath: "/v3/stream_chat",
		streamMethod: "GET",
		pauseEvents: [
			{
				parts: [
					{
						tool_name: "bash",
						args: JSON.stringify({ command: "cat secret-file" }),
						tool_call_id: "tool-call-1",
					},
					{ tool_name: "create_file", args: {}, tool_call_id: "tool-call-2" },
				],
				permissions: { "tool-call-1": "prompt" },
			},
		],
	});

	const port = await listen(server);
	const previousPort = process.env.ROVO_PORT;
	process.env.ROVO_PORT = String(port);

	try {
		await streamViaRovo({
			message: "hello",
			onTextDelta: () => {},
			pauseOnCallToolsStart: true,
		});

		assert.deepEqual(resumeBodies, [
			{
				decisions: [
					{ tool_call_id: "tool-call-1", deny_message: UNHANDLED_PAUSE_DENY_MESSAGE },
					{ tool_call_id: "tool-call-2", deny_message: UNHANDLED_PAUSE_DENY_MESSAGE },
				],
			},
		]);
		assert.deepEqual(
			warn.mock.calls.map((call) => call.arguments),
			[
				[
					"[streamViaRovo] Denying paused tool calls: no onPausedToolCalls handler is configured",
					{
						port,
						toolCalls: [
							{ toolName: "bash", toolCallId: "tool-call-1" },
							{ toolName: "create_file", toolCallId: "tool-call-2" },
						],
					},
				],
			],
		);
		assert.equal(JSON.stringify(warn.mock.calls).includes("secret-file"), false);
	} finally {
		if (previousPort === undefined) {
			delete process.env.ROVO_PORT;
		} else {
			process.env.ROVO_PORT = previousPort;
		}
		await close(server);
	}
});

test("replayViaRovo denies new paused tool calls when no onPausedToolCalls handler is passed", async (t) => {
	const warn = t.mock.method(console, "warn", () => {});
	const { resumeBodies, server } = createPausedToolCallServer({
		streamPath: "/v3/replay",
		streamMethod: "POST",
		pauseEvents: [
			{
				parts: [{ tool_name: "bash", args: {}, tool_call_id: "tool-call-before-boundary" }],
			},
			{
				parts: [
					{ tool_name: "ask_user_questions", args: {}, tool_call_id: "tool-call-123" },
					{ tool_name: "bash", args: {}, tool_call_id: "tool-call-456" },
				],
			},
		],
	});

	const port = await listen(server);

	try {
		await replayViaRovo({
			port,
			onTextDelta: () => {},
			skipReplayUntilToolCallId: "tool-call-123",
		});

		assert.deepEqual(resumeBodies, [
			// Catch-up before the replay boundary: already decided, re-approved.
			{
				decisions: [{ tool_call_id: "tool-call-before-boundary", deny_message: null }],
			},
			// New paused call after the boundary with no handler: denied.
			{
				decisions: [
					{ tool_call_id: "tool-call-456", deny_message: UNHANDLED_PAUSE_DENY_MESSAGE },
				],
			},
		]);
		assert.deepEqual(
			warn.mock.calls.map((call) => call.arguments),
			[
				[
					"[replayViaRovo] Denying paused tool calls: no onPausedToolCalls handler is configured",
					{
						port,
						toolCalls: [{ toolName: "bash", toolCallId: "tool-call-456" }],
					},
				],
			],
		);
	} finally {
		await close(server);
	}
});
