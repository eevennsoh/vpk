"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
	createAIGatewayDeferredToolCallId,
	createClarificationSessionId,
	createDeferredToolCallState,
	isAIGatewayDeferredToolCallId,
} = require("./deferred-tool-state");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createSilentLogger() {
	return {
		info() {},
		warn() {},
	};
}

test("creates clarification session and AI Gateway deferred tool IDs", () => {
	assert.match(
		createClarificationSessionId(),
		/^clarification-\d+-[a-z0-9]+$/u,
	);

	const toolCallId = createAIGatewayDeferredToolCallId("Ask User Questions!");
	assert.match(toolCallId, /^ai-gateway-ask_user_questions_-\d+-[a-z0-9]+$/u);
	assert.equal(isAIGatewayDeferredToolCallId(toolCallId), true);
	assert.equal(isAIGatewayDeferredToolCallId(" request-user-input-123 "), false);
});

test("registers and clears active deferred tool calls", () => {
	const state = createDeferredToolCallState({
		logger: createSilentLogger(),
		ttlMs: 1_000,
	});

	const record = state.registerActiveDeferredToolCall({
		toolCallId: " tool-1 ",
		port: 8123,
		threadId: " thread-1 ",
		kind: "plan-approval",
	});

	assert.equal(record.toolCallId, "tool-1");
	assert.equal(record.port, 8123);
	assert.equal(record.threadId, "thread-1");
	assert.equal(record.kind, "plan-approval");
	assert.equal(state.activeDeferredToolCallStore.has("tool-1"), true);

	const cleared = state.clearActiveDeferredToolCall("tool-1");
	assert.equal(cleared, record);
	assert.equal(cleared.expiryTimer, null);
	assert.equal(state.activeDeferredToolCallStore.size, 0);
});

test("expires active deferred tool calls after the configured TTL", async () => {
	const state = createDeferredToolCallState({
		logger: createSilentLogger(),
		ttlMs: 10,
	});

	state.registerActiveDeferredToolCall({
		toolCallId: "tool-ttl",
		port: 8123,
	});

	assert.equal(state.activeDeferredToolCallStore.has("tool-ttl"), true);
	await wait(30);
	assert.equal(state.activeDeferredToolCallStore.has("tool-ttl"), false);
});

test("registers and takes paused Rovo tool calls", () => {
	const state = createDeferredToolCallState({
		logger: createSilentLogger(),
		ttlMs: 1_000,
	});
	const handle = {
		settleLease: () => true,
	};

	const record = state.registerPausedRovoToolCall({
		toolCallId: " paused-1 ",
		port: 8124,
		handle,
		threadId: " thread-1 ",
		sessionId: " session-1 ",
		sessionMode: "ephemeral",
	});

	assert.equal(record.toolCallId, "paused-1");
	assert.equal(record.kind, "clarification");
	assert.equal(record.sessionMode, "ephemeral");
	assert.equal(record.handle, handle);
	assert.equal(state.pausedRovoToolCallStore.has("paused-1"), true);

	const taken = state.takePausedRovoToolCall("paused-1");
	assert.equal(taken, record);
	assert.equal(taken.expiryTimer, null);
	assert.equal(state.pausedRovoToolCallStore.size, 0);
});

test("releases a paused Rovo tool handle when clearing without cancel", () => {
	const releases = [];
	const state = createDeferredToolCallState({
		logger: createSilentLogger(),
		ttlMs: 1_000,
	});

	state.registerPausedRovoToolCall({
		toolCallId: "paused-release",
		port: 8125,
		handle: {
			settleLease(disposition) {
				releases.push(disposition);
				return true;
			},
		},
	});

	const cleared = state.clearPausedRovoToolCall("paused-release");
	assert.equal(cleared.toolCallId, "paused-release");
	assert.deepEqual(releases, ["release"]);
	assert.equal(state.pausedRovoToolCallStore.size, 0);
});

test("cancels an existing paused Rovo tool call before replacing it", async () => {
	const cancelled = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record, options) => {
			cancelled.push({ record, options });
		},
		logger: createSilentLogger(),
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	const firstHandle = { settleLease: () => true };
	const secondHandle = { settleLease: () => true };

	const first = state.registerPausedRovoToolCall({
		toolCallId: "paused-replace",
		port: 8126,
		handle: firstHandle,
		kind: "plan-approval",
	});
	const second = state.registerPausedRovoToolCall({
		toolCallId: "paused-replace",
		port: 8127,
		handle: secondHandle,
	});

	await wait(0);

	assert.equal(cancelled.length, 1);
	assert.equal(cancelled[0].record, first);
	assert.equal(typeof cancelled[0].options.cancelChat, "function");
	assert.equal(typeof cancelled[0].options.waitForReady, "function");
	assert.equal(state.pausedRovoToolCallStore.get("paused-replace"), second);

	state.clearPausedRovoToolCall("paused-replace");
});

test("cancels every paused card of a deleted thread and leaves other threads' cards", async () => {
	const cancelled = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record) => {
			cancelled.push(record.toolCallId);
		},
		logger: createSilentLogger(),
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	const handle = { settleLease: () => true };
	state.registerPausedRovoToolCall({ toolCallId: "approval-a", port: 8131, handle, threadId: "thread-a", kind: "tool-approval" });
	state.registerPausedRovoToolCall({ toolCallId: "question-a", port: 8132, handle, threadId: "thread-a" });
	state.registerPausedRovoToolCall({ toolCallId: "plan-b", port: 8133, handle, threadId: "thread-b", kind: "plan-approval" });

	// Without a decision per card nothing is cancelled, and a refused card stays.
	assert.equal(await state.clearPausedRovoToolCallsForThread("thread-a"), 0);
	assert.equal(await state.clearPausedRovoToolCallsForThread("thread-a", (record) => record.toolCallId === "question-a"), 1);
	assert.deepEqual([...state.pausedRovoToolCallStore.keys()], ["approval-a", "plan-b"]);
	assert.equal(await state.clearPausedRovoToolCallsForThread("thread-a", async () => true), 1);
	await wait(0);

	assert.deepEqual(cancelled.sort(), ["approval-a", "question-a"]);
	assert.deepEqual([...state.pausedRovoToolCallStore.keys()], ["plan-b"]);
	assert.equal(await state.clearPausedRovoToolCallsForThread("thread-a", () => true), 0);
	assert.equal(await state.clearPausedRovoToolCallsForThread("", () => true), 0);

	state.clearPausedRovoToolCall("plan-b");
});

test("ends an answered paused clarification and waits for its port to be freed", async () => {
	const events = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record) => {
			events.push(`cancel-start:${record.toolCallId}`);
			await wait(5);
			events.push("cancel-done");
		},
		logger: createSilentLogger(),
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	state.registerPausedRovoToolCall({
		toolCallId: "answered-card",
		port: 8126,
		handle: { settleLease: () => true },
		threadId: "thread-1",
	});

	const released = await state.releaseAnsweredPausedCard("answered-card", { threadId: "thread-1" });
	events.push("released");

	assert.equal(released, true);
	assert.deepEqual(events, ["cancel-start:answered-card", "cancel-done", "released"]);
	assert.equal(state.pausedRovoToolCallStore.size, 0);
});

test("ends an accepted paused plan so the turn that builds from it gets the port", async () => {
	const cancelled = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record) => {
			cancelled.push(record.toolCallId);
		},
		logger: createSilentLogger(),
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	state.registerPausedRovoToolCall({
		toolCallId: "plan-1",
		port: 8126,
		handle: { settleLease: () => true },
		kind: "plan-approval",
		threadId: "thread-1",
	});

	assert.equal(await state.releaseAnsweredPausedCard("plan-1", { threadId: "thread-1" }), true);
	assert.deepEqual(cancelled, ["plan-1"]);
	assert.equal(state.pausedRovoToolCallStore.size, 0);
});

test("leaves tool approvals and unknown ids alone when ending an answered card", async () => {
	const cancelled = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record) => {
			cancelled.push(record.toolCallId);
		},
		logger: createSilentLogger(),
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	state.registerPausedRovoToolCall({
		toolCallId: "approval-1",
		port: 8126,
		handle: { settleLease: () => true },
		kind: "tool-approval",
		batch: [],
	});

	assert.equal(await state.releaseAnsweredPausedCard("approval-1"), false);
	assert.equal(await state.releaseAnsweredPausedCard("missing"), false);
	assert.equal(await state.releaseAnsweredPausedCard(""), false);
	assert.deepEqual(cancelled, []);
	assert.equal(state.pausedRovoToolCallStore.has("approval-1"), true);

	state.clearPausedRovoToolCall("approval-1");
});

test("still frees an answered clarification when cancelling it fails", async () => {
	const warnings = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async () => {
			throw new Error("cancel failed");
		},
		logger: { info() {}, warn: (...args) => warnings.push(args) },
		ttlMs: 1_000,
		waitForReady: async () => {},
	});
	state.registerPausedRovoToolCall({
		toolCallId: "answered-card",
		port: 8126,
		handle: { settleLease: () => true },
	});

	assert.equal(await state.releaseAnsweredPausedCard("answered-card"), true);
	assert.equal(state.pausedRovoToolCallStore.size, 0);
	assert.equal(warnings.length, 1);
});

test("expires paused Rovo tool calls through the cancellation path", async () => {
	const cancelled = [];
	const state = createDeferredToolCallState({
		cancelChat: async () => {},
		cancelPausedToolCallRecord: async (record) => {
			cancelled.push(record);
		},
		logger: createSilentLogger(),
		ttlMs: 10,
		waitForReady: async () => {},
	});

	state.registerPausedRovoToolCall({
		toolCallId: "paused-ttl",
		port: 8128,
		handle: { settleLease: () => true },
	});

	assert.equal(state.pausedRovoToolCallStore.has("paused-ttl"), true);
	await wait(30);
	assert.equal(state.pausedRovoToolCallStore.has("paused-ttl"), false);
	assert.equal(cancelled.length, 1);
	assert.equal(cancelled[0].toolCallId, "paused-ttl");
});

test("rejects invalid deferred tool records", () => {
	const state = createDeferredToolCallState({ logger: createSilentLogger() });

	assert.equal(
		state.registerActiveDeferredToolCall({ toolCallId: "", port: 8123 }),
		null,
	);
	assert.equal(
		state.registerActiveDeferredToolCall({ toolCallId: "tool", port: 0 }),
		null,
	);
	assert.equal(
		state.registerPausedRovoToolCall({
			toolCallId: "tool",
			port: 8123,
			handle: null,
		}),
		null,
	);
});

test("peeks active and paused deferred tool calls without clearing them", () => {
	const state = createDeferredToolCallState({
		logger: createSilentLogger(),
		ttlMs: 1_000,
	});
	try {
		assert.deepEqual(state.peekDeferredToolCall(""), { active: null, paused: null });
		assert.deepEqual(state.peekDeferredToolCall("missing"), { active: null, paused: null });

		const active = state.registerActiveDeferredToolCall({ toolCallId: "tool-1", port: 8123, threadId: "thread-1", kind: "plan-approval" });
		const paused = state.registerPausedRovoToolCall({ toolCallId: "tool-2", port: 8124, handle: { settleLease() {} }, threadId: "thread-2" });

		assert.equal(state.peekDeferredToolCall(" tool-1 ").active, active);
		assert.equal(state.peekDeferredToolCall("tool-2").paused, paused);
		assert.equal(state.activeDeferredToolCallStore.has("tool-1"), true);
		assert.equal(state.pausedRovoToolCallStore.has("tool-2"), true);
	} finally {
		state.clearActiveDeferredToolCall("tool-1");
		state.detachPausedRovoToolCall("tool-2");
	}
});
