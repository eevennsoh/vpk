const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const tileFrame = async (agentId) => {
	const view = await renderComponent({ entry: "components/blocks/jira-local-agent/inline-local-agent-picker.tsx", exportName: "LocalAppTile", props: { agentId } });
	const frame = document.body.firstElementChild?.firstElementChild?.className ?? "";
	await view.unmount();
	return frame;
};

test("VS Code sits in the same square app tile as the other local apps", async () => {
	const rovo = await tileFrame("rovo-cli");
	assert.notEqual(rovo, "", "Rovo CLI renders an app tile");
	assert.equal(await tileFrame("vscode"), rovo, "VS Code is framed like Rovo CLI, not a bare logo");
});
