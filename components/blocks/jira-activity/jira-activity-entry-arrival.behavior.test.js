const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const actor = { id: "maya", kind: "person", name: "Maya" };
const comment = (id, createdAtMs) => ({ id, kind: "comment", actor, timestamp: "now", createdAtMs, body: [{ type: "text", text: id }] });
const props = (entries) => ({ entries, composer: null, currentUser: actor, hideHeader: true });
const arriving = (id) => document.querySelector(`li[data-jira-activity-entry-id="${id}"]`)?.style.overflow === "hidden";

test("only entries created after the feed mounted open with the entrance", async () => {
	const existing = comment("existing", Date.now() - 60_000);
	const view = await renderComponent({ entry: "components/blocks/jira-activity/index.tsx", exportName: "JiraActivity", props: props([existing]) });
	assert.equal(arriving("existing"), false, "entries present at mount do not enter");
	await view.rerender(props([existing, comment("revealed", Date.now() - 30_000)]));
	assert.equal(arriving("revealed"), false, "an older entry revealed by a filter or page is not new activity");
	await view.rerender(props([existing, comment("revealed", Date.now() - 30_000), comment("posted", Date.now())]));
	assert.equal(arriving("posted"), true, "a newly posted entry opens from the top");
	await view.unmount();
});
