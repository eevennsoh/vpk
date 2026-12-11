"use strict";

const BROWSER_CLEANUP_TIMEOUT_MS = 5_000;

function createRovoAppThreadCleanup({
	browserCleanupTimeoutMs = BROWSER_CLEANUP_TIMEOUT_MS,
	cancelChat,
	clearPausedRovoToolCallsForThread,
	deleteThreadBrowserWorkspace,
	destroyMirrorBrowser,
	rovoAppRunManager,
	settleRun,
}) {
	async function cancelRun(run) {
		if (!run) return false;
		if (typeof run.rovoPort === "number" && run.rovoPort > 0) {
			try {
				await cancelChat(run.rovoPort);
			} catch {}
		}
		return settleRun(run, "cancelled");
	}

	// A turn that stopped at an approval, question or plan card has no run left to cancel,
	// but its card still holds a Rovo port. Once the thread is deleted nothing can answer
	// the card, so every other Rovo turn would wait on that port until the card expires.
	function releaseThreadCards(threadIds) {
		for (const threadId of threadIds) {
			try {
				clearPausedRovoToolCallsForThread(threadId);
			} catch {}
		}
	}

	// For a thread that is being deleted: its run, then its unanswered cards.
	async function cancelThread(threadId) {
		const cancelled = await cancelRun(rovoAppRunManager.getRun(threadId));
		releaseThreadCards([threadId]);
		return cancelled;
	}

	// For threads that are being deleted: their runs, then their unanswered cards.
	async function cancelThreadRuns(threadIds) {
		// Capture the actual runs before awaiting any cancel,
		// so settlement names those runs even if another run starts during the wait.
		const runs = threadIds.map((threadId) => rovoAppRunManager.getRun(threadId));
		await Promise.all(runs.map(cancelRun));
		releaseThreadCards(threadIds);
	}

	// Every run, then the unanswered cards of `deletedThreadIds`.
	async function cancelAllRuns(deletedThreadIds = []) {
		// listRuns returns summaries, not the run objects settlement needs.
		const runs = rovoAppRunManager.listRuns().map(({ threadId }) => rovoAppRunManager.getRun(threadId));
		await Promise.all(runs.map(cancelRun));
		releaseThreadCards(deletedThreadIds);
	}

	async function deleteThreadBrowsers(threadId, isExpired = () => false) {
		try {
			await deleteThreadBrowserWorkspace(threadId);
		} catch {}
		if (isExpired()) return;
		try {
			await destroyMirrorBrowser(`mirror-${threadId}`);
		} catch {}
	}

	async function deleteAllThreadBrowsers(threadIds) {
		if (threadIds.length === 0) return;
		let expired = false;
		let timeout;
		const deadline = new Promise((resolve) => {
			timeout = setTimeout(() => {
				expired = true;
				resolve();
			}, browserCleanupTimeoutMs);
		});
		// One thread at a time, under one overall deadline. A pending workspace close has
		// no cancellation handle; after expiry it may finish, but starts no more cleanup.
		const cleanup = async () => {
			for (const threadId of threadIds) {
				if (expired) return;
				await deleteThreadBrowsers(threadId, () => expired);
			}
		};
		try {
			await Promise.race([deadline, cleanup()]);
		} finally {
			clearTimeout(timeout);
		}
	}

	return { cancelAllRuns, cancelRun, cancelThread, cancelThreadRuns, deleteAllThreadBrowsers, deleteThreadBrowsers };
}

module.exports = { createRovoAppThreadCleanup };
