const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const row = { issueKey: "PAY-1", summary: "First item" };
const reveal = () => document.querySelector('[data-slot="jira-issue-add-agent"]')?.getAttribute("data-reveal") ?? "missing";

test("the list row's add agent control shows on row hover, and stays while a session runs", async () => {
	const props = { agentCatalog: [{ id: "claude", name: "Claude", byline: "" }], onAssignedAgentIdsChange() {}, row };
	const view = await renderComponent({ entry: "components/blocks/jira-list/project-butter-agent-cell.tsx", exportName: "ButterListAgentCell", props });
	assert.equal(reveal(), "row", "an idle row reveals the control only on hover or focus");
	await view.rerender({ ...props, row: { ...row, agentSessions: [{ id: "claude", name: "Claude", statusKind: "working", statusLabel: "Working" }] } });
	assert.equal(reveal(), "always", "a running session keeps the control in view");
	await view.rerender({ ...props, row: { ...row, agentSessions: [{ id: "claude", name: "Claude", statusKind: "finished", statusLabel: "Complete" }] } });
	assert.equal(reveal(), "row", "a finished session no longer pins it");
	await view.unmount();
});
