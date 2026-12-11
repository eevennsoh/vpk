"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
	abandonPausedRovoToolCall,
	buildPausedRovoResumeDecisions,
	runPausedRovoToolContinuation,
} = require("./rovo-paused-continuation");

function createPausedRecord(overrides = {}) {
	return {
		handle: {
			settleLease: () => true,
		},
		kind: "clarification",
		port: 43124,
		toolCallId: "paused-tool-1",
		...overrides,
	};
}

test("buildPausedRovoResumeDecisions builds clarification decisions", () => {
	const decisions = buildPausedRovoResumeDecisions({
		adaptClarificationAnswersForToolContract: () => "adapted",
		buildClarificationResumeDecision: ({
			buildDenyMessageFn,
			clarificationSubmission,
			clarificationToolCallId,
			setChatAccepted,
		}) => ({
			tool_call_id: clarificationToolCallId,
			deny_message: buildDenyMessageFn(clarificationSubmission),
			setChatAccepted,
		}),
		buildClarificationResumeDenyMessage: (_submission, adapt) => adapt(),
		clarificationSubmission: { answers: { choice: "A" } },
		hasPausedClarificationToolCall: true,
		pausedToolCallRecord: createPausedRecord(),
	});

	assert.deepEqual(decisions, [{
		tool_call_id: "paused-tool-1",
		deny_message: "adapted",
		setChatAccepted: false,
	}]);
});

test("runPausedRovoToolContinuation resumes, replays, and releases on success", async () => {
	const replayCalls = [];
	const resumeCalls = [];
	let releaseCount = 0;
	const pausedToolCallRecord = createPausedRecord({
		handle: {
			settleLease(disposition) {
				if (disposition === "release") releaseCount += 1;
				return true;
			},
		},
	});

	await runPausedRovoToolContinuation({
		approvalSubmission: { decision: "approved" },
		buildApprovalResumeDecision: (approvalSubmission) => approvalSubmission.decision,
		getPausedToolCallHandled: () => false,
		hasPausedApprovalToolCall: true,
		logger: { info() {} },
		pausedToolCallRecord,
		replayViaRovo: async (options) => {
			replayCalls.push({
				port: options.port,
				skipReplayUntilToolCallId: options.skipReplayUntilToolCallId,
			});
		},
		rovoCancelChat: async () => {
			throw new Error("cancel should not run");
		},
		rovoResumeToolCalls: async (...args) => {
			resumeCalls.push(args);
		},
		streamCommonOptions: {
			onTextDelta() {},
		},
	});

	assert.deepEqual(resumeCalls, [[
		43124,
		{
			decisions: [{
				tool_call_id: "paused-tool-1",
				deny_message: "approved",
			}],
		},
	]]);
	assert.deepEqual(replayCalls, [{
		port: 43124,
		skipReplayUntilToolCallId: "paused-tool-1",
	}]);
	assert.equal(releaseCount, 1);
});

test("buildPausedRovoResumeDecisions lets an accepted plan through and keeps a revision's feedback", () => {
	const pausedToolCallRecord = createPausedRecord({ kind: "plan-approval", toolCallId: "plan-call-1" });

	// The plan card's Accept has no approval object, only the call's deferred result.
	assert.deepEqual(
		buildPausedRovoResumeDecisions({
			deferredToolResult: { tool_call_id: "plan-call-1", result: "Accept." },
			hasPausedApprovalToolCall: true,
			pausedToolCallRecord,
		}),
		[{ tool_call_id: "plan-call-1", deny_message: null }],
	);
	assert.deepEqual(
		buildPausedRovoResumeDecisions({
			approvalSubmission: { decision: "custom" },
			buildApprovalResumeDecision: () => "Add a final check.",
			deferredToolResult: { tool_call_id: "plan-call-1", result: "Add a final check." },
			hasPausedApprovalToolCall: true,
			pausedToolCallRecord,
		}),
		[{ tool_call_id: "plan-call-1", deny_message: "Add a final check." }],
	);
	// Nothing answers the plan: no decision, so the caller abandons the paused turn.
	assert.deepEqual(
		buildPausedRovoResumeDecisions({ hasPausedApprovalToolCall: true, pausedToolCallRecord }),
		[],
	);
});

test("runPausedRovoToolContinuation reports a plan Serve re-issues so its answer can follow", async () => {
	const replayDecisions = [];
	const resumed = [];
	let settleCount = 0;
	const pausedToolCallRecord = createPausedRecord({
		handle: { settleLease: () => { settleCount += 1; return true; } },
		kind: "plan-approval",
		toolCallId: "plan-call-1",
	});

	const result = await runPausedRovoToolContinuation({
		approvalSubmission: { decision: "custom" },
		buildApprovalResumeDecision: () => "Add a final check.",
		deferredToolResult: { tool_call_id: "plan-call-1", result: "Add a final check." },
		getPausedToolCallHandled: () => false,
		hasPausedApprovalToolCall: true,
		logger: { info() {} },
		pausedToolCallRecord,
		replayViaRovo: async (options) => {
			replayDecisions.push(options.replayDecisions.deferredResultIds);
			return { reissuedToolCallIds: ["plan-call-1"] };
		},
		rovoCancelChat: async () => {
			throw new Error("cancel should not run");
		},
		rovoResumeToolCalls: async (_port, body) => resumed.push(body),
		streamCommonOptions: {},
	});

	assert.deepEqual(resumed, [{ decisions: [{ tool_call_id: "plan-call-1", deny_message: "Add a final check." }] }]);
	assert.deepEqual(replayDecisions, [["plan-call-1"]]);
	assert.deepEqual(result, { reissuedAsDeferred: true });
	assert.equal(settleCount, 0);
});

test("runPausedRovoToolContinuation keeps the port when Serve re-issues the answered question", async () => {
	const replayDecisions = [];
	let settleCount = 0;
	const pausedToolCallRecord = createPausedRecord({
		handle: {
			settleLease() {
				settleCount += 1;
				return true;
			},
		},
	});
	const common = {
		adaptClarificationAnswersForToolContract: () => ({}),
		buildClarificationResumeDecision: ({ clarificationToolCallId }) => ({
			tool_call_id: clarificationToolCallId,
			deny_message: "the answers",
		}),
		buildClarificationResumeDenyMessage: () => "the answers",
		clarificationSubmission: { answers: { choice: "A" } },
		deferredToolResult: { tool_call_id: "paused-tool-1", result: { Choice: ["A"] } },
		getPausedToolCallHandled: () => false,
		hasPausedClarificationToolCall: true,
		logger: { info() {} },
		pausedToolCallRecord,
		rovoCancelChat: async () => {
			throw new Error("cancel should not run");
		},
		rovoResumeToolCalls: async () => {},
		streamCommonOptions: { onTextDelta() {} },
	};

	const reissued = await runPausedRovoToolContinuation({
		...common,
		replayViaRovo: async (options) => {
			replayDecisions.push(options.replayDecisions.deferredResultIds);
			return { reissuedToolCallIds: ["paused-tool-1"] };
		},
	});

	// The caller answers on this port, so the lease is not ended here.
	assert.deepEqual(reissued, { reissuedAsDeferred: true });
	assert.deepEqual(replayDecisions, [["paused-tool-1"]]);
	assert.equal(settleCount, 0);

	const finished = await runPausedRovoToolContinuation({
		...common,
		replayViaRovo: async () => ({ reissuedToolCallIds: [] }),
	});

	assert.deepEqual(finished, { reissuedAsDeferred: false });
	assert.equal(settleCount, 1);
});

test("runPausedRovoToolContinuation cancels and releases when replay fails", async () => {
	const cancelCalls = [];
	let releaseCount = 0;
	const pausedToolCallRecord = createPausedRecord({
		handle: {
			settleLease(disposition) {
				if (disposition === "release") releaseCount += 1;
				return true;
			},
		},
	});

	await assert.rejects(
		runPausedRovoToolContinuation({
			approvalSubmission: { decision: "approved" },
			buildApprovalResumeDecision: (approvalSubmission) => approvalSubmission.decision,
			getPausedToolCallHandled: () => false,
			hasPausedApprovalToolCall: true,
			logger: { info() {} },
			pausedToolCallRecord,
			replayViaRovo: async () => {
				throw new Error("replay failed");
			},
			rovoCancelChat: async (...args) => {
				cancelCalls.push(args);
			},
			rovoResumeToolCalls: async () => {},
			streamCommonOptions: {},
		}),
		/replay failed/u,
	);

	assert.deepEqual(cancelCalls, [[43124, { timeoutMs: 3_000 }]]);
	assert.equal(releaseCount, 1);
});

test("a continuation with no resume decision cancels the paused turn and ends its lease", async () => {
	const settles = [];
	const cancels = [];
	const pausedToolCallRecord = createPausedRecord({
		handle: {
			settleLease: (disposition, options) => {
				settles.push([disposition, options]);
				return true;
			},
		},
	});

	await assert.rejects(
		runPausedRovoToolContinuation({
			pausedToolCallRecord,
			rovoCancelChat: async (port, options) => {
				cancels.push([port, options.timeoutMs]);
			},
		}),
		/missing a resume decision/u,
	);

	assert.deepEqual(cancels, [[43124, 3000]]);
	assert.deepEqual(settles, [["release", {}]]);
});

test("an abandoned paused call whose cancel fails is quarantined", async () => {
	const settles = [];
	await abandonPausedRovoToolCall(
		createPausedRecord({
			handle: {
				settleLease: (disposition, options) => {
					settles.push([disposition, options]);
					return true;
				},
			},
		}),
		{
			rovoCancelChat: async () => {
				throw new Error("cancel failed");
			},
		},
	);
	assert.deepEqual(settles, [["unhealthy", { reason: "paused tool call abandoned" }]]);
});
