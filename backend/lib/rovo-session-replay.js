"use strict";

const { getNonEmptyString } = require("./shared-utils");

/**
 * A thread's Rovo session keeps its own history, so a turn only has to carry what
 * that session has not seen: turns the AI Gateway answered, and anything said since
 * the last Rovo turn finished. The thread records the last user message a completed
 * Rovo turn covered as a cursor bound to that session.
 */

function isUserMessage(message) {
	return Boolean(message) && typeof message === "object" && message.role === "user";
}

function getLatestUserMessageId(messages) {
	if (!Array.isArray(messages)) {
		return null;
	}

	for (let index = messages.length - 1; index >= 0; index--) {
		if (isUserMessage(messages[index])) {
			return getNonEmptyString(messages[index].id);
		}
	}

	return null;
}

/**
 * A cursor counts only for the session it was recorded against, so a thread that
 * moves to another session replays its whole history again.
 */
function normalizeSessionReplayCursor(rawCursor, sessionId) {
	if (!rawCursor || typeof rawCursor !== "object") {
		return null;
	}

	const cursorSessionId = getNonEmptyString(rawCursor.sessionId);
	const messageId = getNonEmptyString(rawCursor.messageId);
	if (!cursorSessionId || !messageId || cursorSessionId !== getNonEmptyString(sessionId)) {
		return null;
	}

	return { sessionId: cursorSessionId, messageId };
}

/**
 * The messages the session has not seen: everything from the first user message
 * after the cursor. When the cursor is the latest user message (a regenerate, or an
 * answered card) that message alone is returned with what follows it. Returns null
 * when the cursor is missing from the messages, which means replay everything.
 */
function selectMessagesUnseenByRovoSession(messages, seenMessageId) {
	const cursorId = getNonEmptyString(seenMessageId);
	if (!cursorId || !Array.isArray(messages)) {
		return null;
	}

	const cursorIndex = messages.findLastIndex(
		(message) => isUserMessage(message) && message.id === cursorId,
	);
	if (cursorIndex === -1) {
		return null;
	}

	const nextUserIndex = messages.findIndex(
		(message, index) => index > cursorIndex && isUserMessage(message),
	);
	return messages.slice(nextUserIndex === -1 ? cursorIndex : nextUserIndex);
}

module.exports = {
	getLatestUserMessageId,
	normalizeSessionReplayCursor,
	selectMessagesUnseenByRovoSession,
};
