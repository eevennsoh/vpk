const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../../scripts/lib/render-component.js");

const actor = { id: "claude", name: "Claude", kind: "agent" };
const event = (id) => ({ id, kind: "event", actor, timestamp: "now", segments: [{ type: "text", text: `changed status ${id}` }] });
const arriving = (id) => document.querySelector(`[data-jira-activity-entry-id="${id}"]`)?.parentElement?.hasAttribute("data-jira-activity-reply-arrival") === true;

test("a status change joining an open thread opens like a new reply; existing ones do not replay", async () => {
	const view = await renderComponent({ entry: "components/blocks/jira-work-item/project-butter/activity-session-start.tsx", exportName: "ProjectButterThreadEvents", props: { events: [event("existing")] } });
	assert.equal(arriving("existing"), false, "events present when the thread opens stay still");
	await view.rerender({ events: [event("existing"), event("status")] });
	assert.equal(arriving("status"), true, "a newly added status change enters with the reply reveal");
	assert.equal(arriving("existing"), false);
	await view.unmount();
});

test("a status change before a reply runs the rail through its own padding, so the thread has no gap", async () => {
	const view = await renderComponent({ entry: "components/blocks/jira-work-item/project-butter/activity-session-start.tsx", exportName: "ProjectButterThreadEvents", props: { continued: true, events: [event("status")] } });
	const row = document.querySelector('[data-jira-activity-entry-id="status"]');
	const rail = row?.querySelector(":scope > [data-jira-activity-thread-continuation]");
	assert.ok(rail, "the continuation spans the whole padded row, not just the centered line");
	assert.equal(row?.className.includes("pb-4"), true, "the gap before the next reply matches the optical gap above");
	await view.unmount();
});
