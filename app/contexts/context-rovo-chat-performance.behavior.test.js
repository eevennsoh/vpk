const assert = require("node:assert/strict");
const test = require("node:test");
const {
	chatState,
	describeMessages,
	mountChat,
	send,
	settle,
	waitFor,
} = require("./rovo-chat-turn-test-harness.js");

test("editMessage stays referentially stable while assistant tokens stream", async (t) => {
	const { server, chat } = await mountChat(t);
	await send(chat, "Stream a reply");
	await waitFor("the request", () => server.turns.length === 1);
	const [turn] = server.turns;
	turn.send({ type: "start" });
	turn.send({ type: "text-start", id: "t1" });
	turn.send({ type: "text-delta", id: "t1", delta: "Token 1" });
	await waitFor("first token", () => chatState().messages.at(-1) === "assistant:Token 1");
	const editMessageDuringStream = chat().editMessage;

	turn.send({ type: "text-delta", id: "t1", delta: " Token 2" });
	await waitFor("second token", () => chatState().messages.at(-1) === "assistant:Token 1 Token 2");
	assert.equal(chat().editMessage, editMessageDuringStream, "editMessage reference must not churn per token");

	turn.send({ type: "text-delta", id: "t1", delta: " Token 3" });
	await waitFor("third token", () => chatState().messages.at(-1) === "assistant:Token 1 Token 2 Token 3");
	assert.equal(chat().editMessage, editMessageDuringStream, "editMessage reference stays stable across tokens");

	turn.send({ type: "text-end", id: "t1" });
	turn.turnComplete();
	turn.end();
	await waitFor("turn completion", () => chat().activePrompt === null && !chat().isStreaming);
	assert.equal(chat().editMessage, editMessageDuringStream, "editMessage reference stays stable after stream completes");
});

test("compact thread persistence waits until streaming finishes instead of serializing mid-stream", async (t) => {
	const { server, chat } = await mountChat(t);
	await send(chat, "Persist after stream");
	await waitFor("the request", () => server.turns.length === 1);
	const threadId = chat().activeThreadId;
	const [turn] = server.turns;
	turn.send({ type: "start" });
	turn.send({ type: "text-start", id: "t1" });
	turn.send({ type: "text-delta", id: "t1", delta: "Streaming..." });
	await waitFor("streamed text", () => chatState().messages.at(-1) === "assistant:Streaming...");

	// Wait longer than the 450ms compact persistence debounce while still streaming.
	await settle(550);
	assert.deepEqual(
		describeMessages(window.testApi.threads.get(threadId)?.messages ?? []),
		[],
		"thread messages are not persisted mid-stream",
	);

	turn.send({ type: "text-delta", id: "t1", delta: " done." });
	turn.send({ type: "text-end", id: "t1" });
	turn.turnComplete();
	turn.end();
	await waitFor("turn completion", () => chat().activePrompt === null && !chat().isStreaming);
	await waitFor(
		"thread persistence after stream finishes",
		() => (window.testApi.threads.get(threadId)?.messages ?? []).length === 2,
		2000,
	);
	assert.deepEqual(
		describeMessages(window.testApi.threads.get(threadId).messages),
		["user:Persist after stream", "assistant:Streaming... done.+data-turn-complete"],
	);
});
