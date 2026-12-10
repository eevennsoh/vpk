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

// A turn whose pauses include questions: the real orchestrator, store, replay and SSE parser.
function createQuestionTurn(t, fresh, replays) {
	const resumes = serveReplays(t, replays);
	const state = createDeferredToolCallState();
	const cards = [];
	const handle = { settleLease: t.mock.fn() };
	const control = { port: 4321, reservePort: () => handle, resume: assert.fail };
	async function run(continuation = {}) {
		let handled = false;
		const attempt = createRovoStreamAttemptRunner({
			threadId: "thread", ...continuation,
			takePausedRovoToolCall: state.takePausedRovoToolCall,
			registerPausedToolCall: state.registerPausedRovoToolCall,
			onPausedToolCallHandled: () => { handled = true; },
			getPausedToolCallHandled: () => handled,
			handleReplayDeferredToolRequest,
			isRequestUserInputTool: (toolName) => toolName === "ask_user_questions",
			isExitPlanModeTool: () => false,
			emitRequestUserInputQuestionCard: (card) => cards.push(["question", card.toolCallId]),
			handleRovoToolCallStartEventFn() {},
			handleRovoThinkingEventFn() {},
			handleRovoThinkingStatusFn() {},
			logger: { info() {}, warn() {} },
			writer: { write: (part) => cards.push([part.type, part.data.approvalId]) },
			stageTrace: { mark() {} }, onTextDelta: assert.fail,
			runFreshRovoStreamTurnFn: async ({ streamCommonOptions }) => {
				await streamCommonOptions.onPausedToolCalls({ rawEvent: fresh, control });
			},
			buildClarificationResumeDecision: ({ clarificationToolCallId }) => (
				{ tool_call_id: clarificationToolCallId, deny_message: "answers" }
			),
			buildClarificationResumeDenyMessage: () => "answers",
			rovoResumeToolCalls: resumeToolCalls,
			rovoCancelChat: assert.fail,
			replayViaRovo,
		});
		await attempt({ currentToolFirstAttempt: 1 });
	}
	const answer = (toolCallId) => run({
		pausedContinuationToolCallId: toolCallId, hasPausedClarificationToolCall: true,
		clarificationSubmission: { answers: {} },
	});
	return { answer, cards, resumes, run, state };
}

function question(id) {
	return { tool_call_id: id, tool_name: "ask_user_questions", input: { questions: [{ id: "q" }] } };
}

test("a question and its gated sibling are each asked once across the batch's replays", async (t) => {
	const mixed = { parts: [question("ask"), { tool_call_id: "write", tool_name: "create_file" }], permissions: { write: "prompt" } };
	const turn = createQuestionTurn(t, mixed, [[mixed], [mixed, pause(["later"])]]);
	await turn.run();
	await turn.answer("ask");
	await turn.run({
		pausedContinuationToolCallId: "write",
		toolApprovalSubmission: { approvalId: "write", decisions: [{ toolCallId: "write", approved: true }] },
	});

	assert.deepEqual(turn.cards, [["question", "ask"], ["data-tool-approval", "write"]]);
	assert.deepEqual(turn.resumes, [
		[{ tool_call_id: "ask", deny_message: "answers" }],
		[{ tool_call_id: "write", deny_message: null }],
		[{ tool_call_id: "later", deny_message: null }],
	]);
	assert.equal(turn.state.takePausedRovoToolCall("ask", { threadId: "thread" }), null);
});

test("catch-up still approves an earlier question instead of resending its answer", async (t) => {
	const first = { parts: [question("first")] };
	const second = { parts: [question("second")] };
	const turn = createQuestionTurn(t, first, [[first, second], [first, second]]);
	await turn.run();
	await turn.answer("first");
	await turn.answer("second");

	assert.deepEqual(turn.cards, [["question", "first"], ["question", "second"]]);
	assert.deepEqual(turn.resumes, [
		[{ tool_call_id: "first", deny_message: "answers" }],
		[{ tool_call_id: "second", deny_message: "answers" }],
		[{ tool_call_id: "first", deny_message: null }],
	]);
});
