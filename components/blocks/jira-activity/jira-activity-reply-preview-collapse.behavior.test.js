const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const actor = { id: "claude", kind: "agent", name: "Claude" };

function renderThread(replies, collapsibleReplyPreview = true) {
	return renderComponent({
		entry: "components/blocks/jira-activity/index.tsx",
		exportName: "JiraActivity",
		props: {
			composer: null,
			connectorStyle: "thread",
			collapsibleReplyPreview,
			currentUser: actor,
			hideHeader: true,
			entries: [{
				id: "invocation",
				kind: "comment",
				actor,
				timestamp: "Just now",
				body: [{ type: "text", text: "Improve merchant onboarding" }],
				defaultRepliesExpanded: false,
				replyPreviewCount: 1,
				replies,
			}],
			renderReplyBody(reply) {
				return React.createElement("a", { href: `#${reply.id}` }, reply.body);
			},
			renderCommentReplies(_entry, repliesNode, _expand, disclosure, _expanded, threadVisible) {
				return React.createElement(React.Fragment, null, disclosure, repliesNode, threadVisible ? React.createElement("a", { href: "#status" }, "Changed status") : null);
			},
		},
	});
}

test("a thread whose preview shows every reply still offers Hide replies that folds replies and trailing events", async () => {
	const view = await renderThread([{ id: "only", actor, timestamp: "Just now", body: "Looking into this now" }]);
	const toggle = view.getByRole("button", { name: "Hide replies" });
	assert.equal(toggle.getAttribute("aria-expanded"), "true");
	assert.equal(view.queryByRole("link", { name: "Looking into this now" }) !== null, true);
	assert.equal(view.queryByRole("link", { name: "Changed status" }) !== null, true);
	await view.click(toggle);
	assert.equal(view.getByRole("button", { name: "Show replies" }).getAttribute("aria-expanded"), "false");
	assert.equal(view.queryByRole("link", { name: "Looking into this now" }) === null, true);
	assert.equal(view.queryByRole("link", { name: "Changed status" }) === null, true);
	assert.equal(view.tabOrder().includes("Looking into this now"), false);
	await view.click(view.getByRole("button", { name: "Show replies" }));
	assert.equal(view.queryByRole("link", { name: "Looking into this now" }) !== null, true);
	assert.equal(view.queryByRole("link", { name: "Changed status" }) !== null, true);
});

test("without the capability, or with hidden earlier replies, the disclosure keeps its earlier-replies behavior", async () => {
	const plain = await renderThread([{ id: "only", actor, timestamp: "Just now", body: "Looking into this now" }], false);
	assert.equal(plain.queryByRole("button", { name: "Hide replies" }) === null, true);
	assert.equal(plain.queryByRole("button", { name: "Show replies" }) === null, true);
	await plain.unmount();
	const longer = await renderThread([
		{ id: "first", actor, timestamp: "5m", body: "Earlier reply" },
		{ id: "last", actor, timestamp: "Just now", body: "Latest reply" },
	]);
	const toggle = longer.getByRole("button", { name: "Show more replies" });
	assert.equal(toggle.getAttribute("aria-expanded"), "false");
	assert.equal(longer.queryByRole("link", { name: "Latest reply" }) !== null, true);
	assert.equal(longer.queryByRole("link", { name: "Changed status" }) !== null, true);
});
