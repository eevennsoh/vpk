"use strict";

const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable, Writable } = require("node:stream");
const test = require("node:test");
const { handleReplayDeferredToolRequest } = require("../lib/replay-deferred-tool");
const { resumeToolCalls } = require("../lib/rovo-client");
const { replayViaRovo } = require("../lib/rovo-gateway");
const { createDeferredToolCallState } = require("./deferred-tool-state");
const { createRovoStreamAttemptRunner } = require("./rovo-stream-attempt-orchestrator");

function pause(ids, permissions = {}) {
	return { parts: ids.map((id) => ({ tool_call_id: id, tool_name: "lookup" })), permissions };
}

// Exercise the real SSE parser, disconnect and resume POST encoder without a socket.
function serveReplays(t, replays) {
	const resumes = [];
	t.mock.method(http, "request", ({ path }, respond) => {
		let body = "";
		const request = new Writable({
			write(chunk, _, next) { body += chunk; next(); },
			final(next) {
				let data = "{}";
				if (path === "/v3/replay") {
					data = replays.shift().map((event) => `event: on_call_tools_start\ndata: ${JSON.stringify(event)}\n\n`).join("");
				} else {
					assert.equal(path, "/v3/resume_tool_calls");
					resumes.push(JSON.parse(body).decisions);
				}
				const response = Readable.from([data]);
				response.statusCode = 200;
				respond(response);
				next();
			},
		});
		request.setTimeout = () => {};
		return request;
	});
	return resumes;
}

test("successive approvals replay each batch once and preserve the earlier denial during catch-up", async (t) => {
	const first = pause(["a", "b"], { a: "prompt" });
	const second = pause(["c", "d"], { d: "new" });
	const past = pause(["unrecorded", "plain"], { unrecorded: [] });
	const resumes = serveReplays(t, [[first, second], [past, first, second]]);
	const state = createDeferredToolCallState();
	const cards = [];
	const handle = { settleLease: t.mock.fn() };
	const control = { port: 4321, reservePort: () => handle, resume: assert.fail };
	const logger = { info() {} };
	async function run(toolApprovalSubmission) {
		let handled = false;
		const attempt = createRovoStreamAttemptRunner({
			threadId: "thread", toolApprovalSubmission,
			pausedContinuationToolCallId: toolApprovalSubmission?.approvalId,
			takePausedRovoToolCall: state.takePausedRovoToolCall,
			registerPausedToolCall: state.registerPausedRovoToolCall,
			onPausedToolCallHandled: () => { handled = true; },
			getPausedToolCallHandled: () => handled,
			handleReplayDeferredToolRequest,
			isRequestUserInputTool: () => false,
			isExitPlanModeTool: () => false,
			handleRovoToolCallStartEventFn() {},
			handleRovoThinkingEventFn() {},
			handleRovoThinkingStatusFn() {},
			logger, writer: { write: (part) => cards.push(part) },
			stageTrace: { mark() {} }, onTextDelta: assert.fail,
			runFreshRovoStreamTurnFn: async ({ streamCommonOptions }) => {
				assert.equal(toolApprovalSubmission, undefined);
				assert.deepEqual(await streamCommonOptions.onPausedToolCalls({ rawEvent: first, control }), { disconnect: true });
			},
			rovoResumeToolCalls: resumeToolCalls,
			rovoCancelChat: assert.fail,
			replayViaRovo,
		});
		await attempt({ currentToolFirstAttempt: 1 });
	}
	await run();
	await run({ approvalId: "a", decisions: [{ toolCallId: "a", approved: false, denyMessage: "Skip it." }] });
	assert.equal(handle.settleLease.mock.callCount(), 0);
	await run({ approvalId: "d", decisions: [{ toolCallId: "d", approved: true }] });
	assert.equal(handle.settleLease.mock.callCount(), 1);
	assert.deepEqual(cards.map(({ type, data }) => [type, data.approvalId]), [["data-tool-approval", "a"], ["data-tool-approval", "d"]]);
	const firstDecisions = [{ tool_call_id: "a", deny_message: "Skip it." }, { tool_call_id: "b", deny_message: null }];
	assert.deepEqual(resumes, [
		firstDecisions,
		[{ tool_call_id: "c", deny_message: null }, { tool_call_id: "d", deny_message: null }],
		[{ tool_call_id: "unrecorded", deny_message: "Tool call denied because no approval decision was provided." }, { tool_call_id: "plain", deny_message: null }],
		firstDecisions,
	]);
});

test("generic replay without history approves catch-up and filters just the named boundary", async (t) => {
	const resumes = serveReplays(t, [[pause(["past"], { past: "prompt" }), pause(["boundary", "sibling"])]]);
	const seen = [];
	await replayViaRovo({
		port: 4321, skipReplayUntilToolCallId: "boundary",
		onPausedToolCalls: ({ rawEvent }) => { seen.push(...rawEvent.parts); },
	});
	assert.deepEqual(resumes, [[{ tool_call_id: "past", deny_message: null }]]);
	assert.deepEqual(seen, pause(["sibling"]).parts);
});

test("an unanswered batch expires and cancels its original reserved turn", (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const cancels = [];
	const state = createDeferredToolCallState({
		ttlMs: 100, logger: {}, cancelPausedToolCallRecord: async (record) => { cancels.push(record); },
	});
	const record = state.registerPausedRovoToolCall({
		toolCallId: "a", kind: "tool-approval", port: 4321, handle: {},
		batch: [{ toolCallId: "a", needsApproval: true }],
	});
	t.mock.timers.tick(100);
	assert.deepEqual(cancels, [record]);
	assert.equal(state.takePausedRovoToolCall("a"), null);
});

test("a card delivery failure drops the registration and quarantines the port", async () => {
	const state = createDeferredToolCallState();
	const settled = [];
	await assert.rejects(handleReplayDeferredToolRequest({
		control: { port: 4321, reservePort: () => ({ settleLease: (how) => settled.push(how) }) },
		pause: { kind: "tool-approval", toolCallId: "a", batch: [{ toolCallId: "a", needsApproval: true }],
			emit() { throw new Error("writer closed"); } },
		registerPausedToolCall: state.registerPausedRovoToolCall,
	}), /writer closed/u);
	assert.deepEqual(settled, ["unhealthy"]);
	assert.equal(state.takePausedRovoToolCall("a"), null);
});
