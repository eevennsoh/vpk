"use strict";

/**
 * Runs once the turn has its port. Resolves after the thread's session is settled for a
 * new turn, so the caller can wait before queuing the message: a thread without a session
 * must get its own first, or the turn runs in the previous thread's session. A turn that
 * continues a paused tool call is already in its session, so its sync is not waited for.
 */
async function handleRovoStreamPortAcquired(acquiredPort, {
	abortController,
	activeRequests,
	continuesPausedTurn = false,
	logger = console,
	onResolvedRovoPort,
	sessionMode,
	stageTrace,
	syncRovoAppThreadSessionFromCurrentPort,
	threadId,
} = {}) {
	if (typeof acquiredPort !== "number" || acquiredPort <= 0) {
		return false;
	}

	onResolvedRovoPort?.(acquiredPort);
	let threadSessionSync = null;
	if (threadId) {
		activeRequests.set(threadId, { port: acquiredPort, abortController });
		threadSessionSync = syncRovoAppThreadSessionFromCurrentPort(
			threadId,
			acquiredPort,
			{ beforeTurn: !continuesPausedTurn, sessionMode },
		).catch((error) => {
			logger.warn("[FUTURE-CHAT] Failed to sync thread session on port acquisition:", {
				threadId,
				port: acquiredPort,
				error: error instanceof Error ? error.message : String(error),
			});
		});
	}

	stageTrace.mark("stream_port_acquired", {
		port: acquiredPort,
	});
	if (threadSessionSync && !continuesPausedTurn) {
		await threadSessionSync;
	}
	return true;
}

function handleRovoStreamTimingStage(stage, details, {
	stageTrace,
} = {}) {
	stageTrace.mark(stage, details);
	return true;
}

function createRovoStreamLifecycleHandlers(deps = {}) {
	return {
		onPortAcquired: (acquiredPort) =>
			handleRovoStreamPortAcquired(acquiredPort, deps),
		onTimingStage: (stage, details) =>
			handleRovoStreamTimingStage(stage, details, deps),
	};
}

module.exports = {
	createRovoStreamLifecycleHandlers,
	handleRovoStreamPortAcquired,
	handleRovoStreamTimingStage,
};
