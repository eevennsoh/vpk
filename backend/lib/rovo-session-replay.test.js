"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
	getLatestUserMessageId,
	normalizeSessionReplayCursor,
	selectMessagesAfterSessionCursor,
} = require("./rovo-session-replay");

const user = (id) => ({ id, role: "user", parts: [{ type: "text", text: id }] });
const assistant = (id) => ({ id, role: "assistant", parts: [{ type: "text", text: id }] });
const ids = (messages) => messages.map((message) => message.id);

test("the latest user message id ignores later assistant messages", () => {
	assert.equal(getLatestUserMessageId([user("u1"), assistant("a1"), user("u2"), assistant("a2")]), "u2");
	assert.equal(getLatestUserMessageId([assistant("a1")]), null);
	assert.equal(getLatestUserMessageId(null), null);
});

test("a turn right after a Rovo turn carries the last reply and the new message, not older turns", () => {
	const messages = [user("u0"), assistant("a0"), user("u1"), assistant("a1"), user("u2")];

	assert.deepEqual(ids(selectMessagesAfterSessionCursor(messages, "u1")), ["a1", "u2"]);
});

test("a reply the AI Gateway wrote in place of the session's own text is replayed", () => {
	// Classifier-leak repair: the session holds router JSON, the user saw the repaired reply.
	const messages = [user("u1"), assistant("a1-repaired-by-gateway"), user("u2")];

	assert.deepEqual(
		ids(selectMessagesAfterSessionCursor(messages, "u1")),
		["a1-repaired-by-gateway", "u2"],
	);
});

test("turns the AI Gateway answered since the last Rovo turn are replayed", () => {
	const messages = [
		user("u1"),
		assistant("a1"),
		user("u2"),
		assistant("a2-gateway"),
		user("u3"),
		assistant("a3-gateway"),
		user("u4"),
	];

	assert.deepEqual(
		ids(selectMessagesAfterSessionCursor(messages, "u1")),
		["a1", "u2", "a2-gateway", "u3", "a3-gateway", "u4"],
	);
});

test("a cursor on the latest user message keeps that message and drops the history", () => {
	const messages = [user("u1"), assistant("a1"), user("u2"), assistant("a2")];

	assert.deepEqual(ids(selectMessagesAfterSessionCursor(messages, "u2")), ["u2", "a2"]);
});

test("a cursor that is missing from the messages means replay everything", () => {
	const messages = [user("u1"), assistant("a1"), user("u2")];

	assert.equal(selectMessagesAfterSessionCursor(messages, "deleted"), null);
	assert.equal(selectMessagesAfterSessionCursor(messages, null), null);
	assert.equal(selectMessagesAfterSessionCursor(messages, "a1"), null);
	assert.equal(selectMessagesAfterSessionCursor(undefined, "u1"), null);
});

test("a cursor counts only for the session it was recorded against", () => {
	assert.deepEqual(
		normalizeSessionReplayCursor({ sessionId: "s1", messageId: "u1" }, "s1"),
		{ sessionId: "s1", messageId: "u1" },
	);
	assert.equal(normalizeSessionReplayCursor({ sessionId: "s1", messageId: "u1" }, "s2"), null);
	assert.equal(normalizeSessionReplayCursor({ sessionId: "s1", messageId: "u1" }, null), null);
	assert.equal(normalizeSessionReplayCursor({ sessionId: "s1" }, "s1"), null);
	assert.equal(normalizeSessionReplayCursor("u1", "s1"), null);
});
