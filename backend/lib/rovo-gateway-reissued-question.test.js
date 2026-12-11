const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { replayViaRovo } = require("./rovo-gateway");

const QUESTION_CALL_ID = "call-question-1";

/**
 * Serve's replay after an answered question it ran anyway: the paused call, then
 * the same call as a deferred request, then the end of the turn.
 */
function createReissuedQuestionServer() {
	return http.createServer((req, res) => {
		req.resume();
		req.on("end", () => {
			if (req.url.startsWith("/v3/replay") && req.method === "POST") {
				res.writeHead(200, { "Content-Type": "text/event-stream" });
				res.write(
					`event: on_call_tools_start\ndata: ${JSON.stringify({
						parts: [{ tool_name: "ask_user_questions", args: {}, tool_call_id: QUESTION_CALL_ID }],
						part_kind: "on_call_tools_start",
					})}\n\n`,
				);
				res.write(
					`event: deferred-request\ndata: ${JSON.stringify({
						calls: [{
							tool_name: "ask_user_questions",
							args: JSON.stringify({ questions: [{ question: "Which file?" }] }),
							tool_call_id: QUESTION_CALL_ID,
						}],
					})}\n\n`,
				);
				res.end();
				return;
			}
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ ok: true }));
		});
	});
}

async function replayReissuedQuestion(replayDecisions) {
	const server = createReissuedQuestionServer();
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const deferredRequests = [];
	try {
		const result = await replayViaRovo({
			port: server.address().port,
			onTextDelta: () => {},
			onDeferredToolRequest: (toolCall) => {
				deferredRequests.push(toolCall.toolCallId);
			},
			skipReplayUntilToolCallId: QUESTION_CALL_ID,
			replayDecisions,
		});
		return { deferredRequests, result };
	} finally {
		await new Promise((resolve) => server.close(resolve));
	}
}

test("replayViaRovo reports an answered question Serve re-issued instead of raising it again", async () => {
	const { deferredRequests, result } = await replayReissuedQuestion({
		boundaryIds: [QUESTION_CALL_ID],
		deferredResultIds: [QUESTION_CALL_ID],
	});

	assert.deepEqual(result, { reissuedToolCallIds: [QUESTION_CALL_ID] });
	assert.deepEqual(deferredRequests, []);
});

test("replayViaRovo still raises a re-issued question the caller cannot answer", async () => {
	const { deferredRequests, result } = await replayReissuedQuestion({
		boundaryIds: [QUESTION_CALL_ID],
	});

	assert.deepEqual(result, { reissuedToolCallIds: [] });
	assert.deepEqual(deferredRequests, [QUESTION_CALL_ID]);
});
