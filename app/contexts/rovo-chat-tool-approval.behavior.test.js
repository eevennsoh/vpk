const assert = require("node:assert/strict");
const test = require("node:test");
const { React, mountChat, send, waitFor } = require("./rovo-chat-turn-test-harness");
const { renderComponent } = require("../../scripts/lib/render-component");

async function openApproval(t) {
	const { server, chat } = await mountChat(t);
	await send(chat, "Edit the draft");
	await waitFor("chat request", () => server.turns.length === 1);
	await send(chat, "Next question");
	const [turn] = server.turns;
	const items = ["write", "format"].map((toolName) => ({
		id: toolName, toolCallId: toolName, toolName, title: `Allow ${toolName}?`, description: "Permission requested.",
	}));
	turn.send({ type: "start" });
	turn.send({ type: "data-tool-approval", data: { approvalId: "write", items } });
	turn.turnComplete();
	turn.end();
	await waitFor("pending approval and settled stream", () => chat().pendingToolApproval && !chat().isStreaming && !chat().activePrompt);
	return { server, chat };
}

test("the streamed card sends the whole batch before the next queued prompt", async (t) => {
	const { server, chat } = await openApproval(t);
	const view = await renderComponent({
		entry: "components/projects/shared/components/pending-tool-approval-card.tsx",
		exportName: "PendingToolApprovalCard", props: { approval: chat().pendingToolApproval },
	});
	assert.equal(view.getByRole("heading").textContent, "Allow write?");
	await view.click(view.getByRole("button", { name: "Deny" }));
	assert.equal(view.getByRole("heading").textContent, "Allow format?");
	assert.equal(server.turns.length, 1);
	await view.click(view.getByRole("button", { name: "Approve" }));
	await waitFor("tool approval continuation", () => server.turns.length === 2);
	assert.deepEqual(server.turns[1].body.toolApproval, { approvalId: "write", decisions: [
		{ toolCallId: "write", approved: false }, { toolCallId: "format", approved: true },
	] });
	assert.equal(chat().pendingToolApproval, null);
	server.turns[1].turnComplete();
	server.turns[1].end();
	await waitFor("queued prompt", () => server.turns.length === 3);
	assert.equal(server.turns[2].body.toolApproval, undefined);
});

test("Stop cancels a disconnected batch by its approval id and releases queued prompts", async (t) => {
	const { chat, server } = await openApproval(t);
	const originalFetch = globalThis.fetch;
	const cancels = [];
	t.mock.method(globalThis, "fetch", async (url, options) => {
		if (url !== "/api/rovo/cancel-deferred-tool") return originalFetch(url, options);
		cancels.push(JSON.parse(options.body));
		return { ok: true };
	});
	await React.act(async () => { await chat().stopStreaming(); });
	assert.deepEqual(cancels, [{ toolCallId: "write" }]);
	assert.equal(chat().pendingToolApproval, null);
	await waitFor("queued prompt after Stop", () => server.turns.length === 2);
	assert.equal(server.turns[1].body.toolApproval, undefined);
});
