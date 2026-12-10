"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
	createRovoStreamLifecycleHandlers,
	handleRovoStreamPortAcquired,
	handleRovoStreamTimingStage,
} = require("./rovo-stream-lifecycle-events");

function createStageTraceHarness() {
	const marks = [];
	return {
		marks,
		stageTrace: {
			mark(stage, details) {
				marks.push({ stage, details });
			},
		},
	};
}

test("handleRovoStreamPortAcquired records port state, syncs the thread, and marks trace", async () => {
	const activeRequests = new Map();
	const abortController = new AbortController();
	const syncCalls = [];
	const { marks, stageTrace } = createStageTraceHarness();
	let resolvedPort = null;

	const handled = await handleRovoStreamPortAcquired(43123, {
		abortController,
		activeRequests,
		onResolvedRovoPort: (port) => {
			resolvedPort = port;
		},
		sessionMode: "persistent",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: async (...args) => {
			syncCalls.push(args);
		},
		threadId: "thread-1",
	});

	assert.equal(handled, true);
	assert.equal(resolvedPort, 43123);
	assert.deepEqual(activeRequests.get("thread-1"), {
		port: 43123,
		abortController,
	});
	assert.deepEqual(syncCalls, [
		["thread-1", 43123, { beforeTurn: true, sessionMode: "persistent" }],
	]);
	assert.deepEqual(marks, [
		{ stage: "stream_port_acquired", details: { port: 43123 } },
	]);
});

test("handleRovoStreamPortAcquired ignores invalid ports", async () => {
	const activeRequests = new Map();
	const { marks, stageTrace } = createStageTraceHarness();
	let resolvedPort = null;

	const handled = await handleRovoStreamPortAcquired(0, {
		activeRequests,
		onResolvedRovoPort: (port) => {
			resolvedPort = port;
		},
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: async () => {
			throw new Error("should not sync");
		},
		threadId: "thread-1",
	});

	assert.equal(handled, false);
	assert.equal(resolvedPort, null);
	assert.deepEqual([...activeRequests.entries()], []);
	assert.deepEqual(marks, []);
});

test("handleRovoStreamPortAcquired marks trace without syncing when no thread is active", async () => {
	const activeRequests = new Map();
	const syncCalls = [];
	const { marks, stageTrace } = createStageTraceHarness();
	let resolvedPort = null;

	const handled = await handleRovoStreamPortAcquired(43124, {
		activeRequests,
		onResolvedRovoPort: (port) => {
			resolvedPort = port;
		},
		sessionMode: "ephemeral",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: async (...args) => {
			syncCalls.push(args);
		},
		threadId: null,
	});

	assert.equal(handled, true);
	assert.equal(resolvedPort, 43124);
	assert.deepEqual([...activeRequests.entries()], []);
	assert.deepEqual(syncCalls, []);
	assert.deepEqual(marks, [
		{ stage: "stream_port_acquired", details: { port: 43124 } },
	]);
});

test("handleRovoStreamPortAcquired logs thread sync failures without throwing", async () => {
	const warnCalls = [];
	const { stageTrace } = createStageTraceHarness();

	const handled = await handleRovoStreamPortAcquired(43125, {
		abortController: new AbortController(),
		activeRequests: new Map(),
		logger: {
			warn: (...args) => warnCalls.push(args),
		},
		onResolvedRovoPort: () => {},
		sessionMode: "persistent",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: async () => {
			throw new Error("sync failed");
		},
		threadId: "thread-1",
	});

	assert.equal(handled, true);
	assert.deepEqual(warnCalls, [
		[
			"[FUTURE-CHAT] Failed to sync thread session on port acquisition:",
			{
				threadId: "thread-1",
				port: 43125,
				error: "sync failed",
			},
		],
	]);
});

test("a new turn waits for the thread's session before the message is queued", async () => {
	// Regression: the sync was fire-and-forget, so the message was queued into whichever
	// session the port still had, the previous thread's.
	const { stageTrace } = createStageTraceHarness();
	const order = [];
	let finishSync;

	const acquired = handleRovoStreamPortAcquired(43127, {
		abortController: new AbortController(),
		activeRequests: new Map(),
		onResolvedRovoPort: () => {},
		sessionMode: "persistent",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: () =>
			new Promise((resolve) => {
				finishSync = () => {
					order.push("session ready");
					resolve();
				};
			}),
		threadId: "thread-1",
	}).then(() => order.push("port handed to the turn"));

	await new Promise((resolve) => setImmediate(resolve));
	assert.deepEqual(order, []);
	finishSync();
	await acquired;
	assert.deepEqual(order, ["session ready", "port handed to the turn"]);
});

test("a turn continuing a paused tool call keeps the port's session and does not wait", async () => {
	const { stageTrace } = createStageTraceHarness();
	const syncCalls = [];

	const handled = await handleRovoStreamPortAcquired(43128, {
		abortController: new AbortController(),
		activeRequests: new Map(),
		continuesPausedTurn: true,
		onResolvedRovoPort: () => {},
		sessionMode: "persistent",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: (...args) => {
			syncCalls.push(args);
			return new Promise(() => {});
		},
		threadId: "thread-1",
	});

	assert.equal(handled, true);
	assert.deepEqual(syncCalls, [
		["thread-1", 43128, { beforeTurn: false, sessionMode: "persistent" }],
	]);
});

test("handleRovoStreamTimingStage forwards timing marks", () => {
	const { marks, stageTrace } = createStageTraceHarness();

	const handled = handleRovoStreamTimingStage(
		"rovo_stream_started",
		{ attempt: 1 },
		{ stageTrace },
	);

	assert.equal(handled, true);
	assert.deepEqual(marks, [
		{ stage: "rovo_stream_started", details: { attempt: 1 } },
	]);
});

test("createRovoStreamLifecycleHandlers returns stream callback handlers", () => {
	const activeRequests = new Map();
	const { marks, stageTrace } = createStageTraceHarness();
	let resolvedPort = null;
	const handlers = createRovoStreamLifecycleHandlers({
		abortController: new AbortController(),
		activeRequests,
		onResolvedRovoPort: (port) => {
			resolvedPort = port;
		},
		sessionMode: "persistent",
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort: async () => {},
		threadId: "thread-1",
	});

	handlers.onPortAcquired(43126);
	handlers.onTimingStage("rovo_stream_finished", { ok: true });

	assert.equal(resolvedPort, 43126);
	assert.equal(activeRequests.get("thread-1").port, 43126);
	assert.deepEqual(marks, [
		{ stage: "stream_port_acquired", details: { port: 43126 } },
		{ stage: "rovo_stream_finished", details: { ok: true } },
	]);
});
