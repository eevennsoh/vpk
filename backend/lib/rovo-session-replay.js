"use strict";

const { getNonEmptyString } = require("./shared-utils");

/**
 * A thread's Rovo session keeps its own history, so a turn only has to carry what
 * came after the last user message that session was sent: the reply the user saw,
 * turns the AI Gateway answered, and anything said since. The thread records that
 * message as a cursor bound to the session.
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
 * The messages to send the session: everything after the cursor's user message. That
 * starts with the reply to it as the user saw it, which is not always what the session
 * holds: a classifier-leak repair, a tool-first fallback or a direct output replaces
 * the session's own text through the AI Gateway. Replaying that one reply costs little
 * and keeps a follow-up about it answerable. When the cursor is the latest user message
 * (a regenerate, or an answered card) the slice starts at that message. Returns null
 * when the cursor is missing from the messages, which means replay everything.
 */
function selectMessagesAfterSessionCursor(messages, seenMessageId) {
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

	const hasLaterUserMessage = messages.some(
		(message, index) => index > cursorIndex && isUserMessage(message),
	);
	return messages.slice(hasLaterUserMessage ? cursorIndex + 1 : cursorIndex);
}

module.exports = {
	getLatestUserMessageId,
	normalizeSessionReplayCursor,
	selectMessagesAfterSessionCursor,
};
