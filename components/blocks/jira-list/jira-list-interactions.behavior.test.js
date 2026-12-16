const assert = require("node:assert/strict");
const { test } = require("node:test");
const { accessibleName, renderComponent } = require("../../../scripts/lib/render-component.js");

const rows = [
	{ issueKey: "PAY-1", summary: "First item", issueType: "task", status: "To do", priority: "medium" },
	{ issueKey: "PAY-2", summary: "Second item", issueType: "task", status: "To do", priority: "medium" },
];

test("Epic grouping shows the epic tag and keeps its disclosure control", async () => {
	const view = await renderComponent({ source: `
		import { JiraListGroupHeader } from "@/components/blocks/jira-list/jira-list-table";
		export default function Probe() {
			return <table><tbody><JiraListGroupHeader columnCount={2} group={{ id: "PAY-1", label: "PAY-1 Payments", issueKeys: ["PAY-2", "PAY-3"], count: 2, collapsed: false, onToggle() {}, visual: { kind: "epic", key: "PAY-1", name: "Payments" } }} /></tbody></table>;
		}
	` });
	const header = view.getByRole("button", { name: "Collapse PAY-1 Payments" });
	const tag = header.closest("tr").querySelector('[data-slot="tag"]');
	assert.equal(tag?.textContent, "Payments");
	assert.ok(tag.querySelector("svg"));
	assert.equal(header.getAttribute("aria-expanded"), "true");
	await view.unmount();
});

test("Butter list PR titles reveal their card on activation, not focus", async () => {
	const view = await renderComponent({ source: `
		import { JiraList } from "@/components/blocks/jira-list";
		import { createListRows } from "@/components/projects/butter-v1/lib/list-rows";
		const columns = [{ title: "In progress", cards: [
			{ code: "PAY-105", title: "Port 3DS", priority: "major", tags: [],
				pullRequestNumber: 1851, pullRequestStatus: "failed",
				pullRequestPreview: { title: "Port 3DS flow", href: "https://github.com/payments-platform/payments/pull/1851",
					repository: "payments-platform/payments", branch: "pay-105-confirm-3ds-challenge", targetBranch: "main",
					additions: 274, deletions: 52, filesChanged: 13 } },
			{ code: "PAY-118", title: "No PR yet", priority: "medium", tags: [] },
		] }];
		export default function Probe() {
			return <JiraList rows={createListRows(columns, [])} showPullRequests />;
		}
	` });
	assert.equal(Boolean(view.getByRole("columnheader", { name: "Pull requests" })), true);
	const trigger = view.container.querySelector('[aria-label="Pull request #1851: Port 3DS flow"]');
	assert.equal(trigger.textContent, "#1851 Port 3DS flow");
	assert.equal(trigger.tagName, "BUTTON");
	assert.equal(trigger.hasAttribute("href"), false);
	assert.equal(trigger.querySelectorAll("a, button").length, 0);
	assert.equal(trigger.contains(view.getByRole("img", { name: "Pull request failed" })), true);
	assert.equal(view.container.querySelectorAll("tbody a").length, 0);
	assert.equal(view.container.querySelectorAll("tbody tr")[1].querySelectorAll("a").length, 0);
	await view.focus(trigger);
	assert.equal(document.querySelector('[aria-label="Pull request #1851 details"]') === null, true);
	await view.press(trigger, "Enter");
	assert.equal(window.location.href, "http://localhost/");
	const preview = document.querySelector('[aria-label="Pull request #1851 details"]');
	assert.equal(Boolean(preview), true);
	assert.equal(preview.textContent.includes("Failed"), true);
	assert.equal(preview.textContent.includes("payments-platform/payments"), true);
	assert.equal(preview.textContent.includes("pay-105-confirm-3ds-challenge"), true);
	assert.equal(preview.textContent.includes("274"), true);
	assert.equal(preview.textContent.includes("52"), true);
	assert.equal(preview.querySelectorAll("a").length, 0);
	await view.press(null, "Escape");
	assert.equal(document.querySelector('[aria-label="Pull request #1851 details"]')?.hasAttribute("data-open") ?? false, false);
	await view.unmount();
});

test("Project Butter is the default list and Classic remains an explicit variant", async () => {
	const view = await renderComponent({ entry: "components/blocks/jira-list/index.tsx", exportName: "JiraList", props: { rows } });
	assert.equal(document.querySelector('[data-testid="jira-list"]').getAttribute("data-variant"), "project-butter");
	assert.equal(document.querySelector("table").getAttribute("data-jira-list-variant"), "project-butter");
	await view.rerender({ rows, variant: "classic" });
	assert.equal(document.querySelector('[data-testid="jira-list"]').getAttribute("data-variant"), "classic");
	assert.equal(document.querySelector("table").getAttribute("data-jira-list-variant"), "classic");
	assert.equal([...document.querySelectorAll("th[scope=col]")].some((header) => header.textContent.includes("Work")), true);
	assert.equal(document.querySelectorAll("tbody tr").length, 2);
});

test("copying a work item link shows and clears feedback for that row", async () => {
	const copied = [];
	const props = { rows, onCopyLink: (row) => copied.push(row.issueKey) };
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props,
	});
	await view.click(view.getByRole("button", { name: "Copy link for PAY-1" }));
	assert.deepEqual(copied, ["PAY-1"]);
	await view.rerender({ ...props, copiedIssueKey: "PAY-1" });
	assert.equal(Boolean(view.getByRole("button", { name: "Copied link for PAY-1" })), true);
	assert.equal(Boolean(view.getByRole("button", { name: "Copy link for PAY-2" })), true);
	await view.rerender({ ...props, copiedIssueKey: null });
	assert.equal(Boolean(view.getByRole("button", { name: "Copy link for PAY-1" })), true);
	await view.unmount();
});

test("an active work item does not select its checkbox", async () => {
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props: { activeIssueKey: "PAY-1", rows, selectedIssueKeys: new Set(["PAY-2"]) },
	});
	const first = view.getByRole("checkbox", { name: "Select PAY-1" });
	const second = view.getByRole("checkbox", { name: "Select PAY-2" });
	assert.equal(first.getAttribute("aria-checked"), "false");
	assert.equal(second.getAttribute("aria-checked"), "true");
	assert.equal(first.closest("tr").getAttribute("aria-selected"), "true");
	await view.unmount();
});

test("selection controls precede hierarchy controls and leave the issue type visible", async () => {
	const changes = [];
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props: {
			rows: [{ ...rows[0], hasChildren: true }],
			hierarchyExpansion: { allExpanded: false, disabled: false, onToggleAll() {} },
			onSelectRow: (key, checked) => changes.push([key, checked]),
			onToggleExpand() {},
		},
	});
	const checkbox = view.getByRole("checkbox", { name: "Select PAY-1" });
	const expand = view.getByRole("button", { name: "Expand PAY-1" });
	const headerCheckbox = view.getByRole("checkbox", { name: "Select all work items" });
	const expandAll = view.getByRole("button", { name: "Expand all subtasks" });
	assert.equal(Boolean(checkbox.compareDocumentPosition(expand) & Node.DOCUMENT_POSITION_FOLLOWING), true);
	assert.equal(Boolean(headerCheckbox.compareDocumentPosition(expandAll) & Node.DOCUMENT_POSITION_FOLLOWING), true);
	assert.equal(Boolean(view.getByRole("img", { name: "task" })), true);
	await view.click(checkbox);
	assert.deepEqual(changes, [["PAY-1", true]]);
	assert.equal(Boolean(view.getByRole("img", { name: "task" })), true);
	await view.unmount();
});

test("Classic keeps hierarchy controls inside Work while checkboxes stay in the selection column", async () => {
	const toggled = [];
	let toggledAll = 0;
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx", exportName: "JiraList",
		props: { rows: [{ ...rows[0], hasChildren: true }, rows[1]], variant: "classic", onToggleExpand: (key) => toggled.push(key), hierarchyExpansion: { allExpanded: false, disabled: false, onToggleAll: () => { toggledAll++; } } },
	});
	const checkboxCell = view.getByRole("checkbox", { name: "Select PAY-1" }).closest("td");
	const expand = view.getByRole("button", { name: "Expand PAY-1" });
	assert.equal(expand.closest("td") === checkboxCell.nextElementSibling, true);
	assert.equal(expand.closest("td").textContent.includes("First item"), true);
	assert.equal(view.getByRole("button", { name: "Expand all subtasks" }).closest("th").textContent.includes("Work"), true);
	assert.equal(view.getByRole("checkbox", { name: "Select all work items" }).closest("th").textContent.includes("Work"), false);
	await view.click(expand);
	await view.click(view.getByRole("button", { name: "Expand all subtasks" }));
	assert.deepEqual(toggled, ["PAY-1"]);
	assert.equal(toggledAll, 1);
});

test("row selection is reachable and operable by keyboard without hovering", async () => {
	const changes = [];
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props: { rows, onSelectRow: (key, checked) => changes.push([key, checked]) },
	});
	const checkbox = view.getByRole("checkbox", { name: "Select PAY-1" });
	const order = view.tabOrder();
	assert.equal(order.includes("Select PAY-1"), true);
	await view.focus(view.getByRole("checkbox", { name: "Select all work items" }));
	for (let index = 0; index < order.length && !view.isFocused(checkbox); index++) {
		await view.press(null, "Tab");
	}
	assert.equal(view.isFocused(checkbox), true);
	await view.press(null, " ");
	assert.deepEqual(changes, [["PAY-1", true]]);
	await view.unmount();
});

test("summary editing isolates other rows and saves or cancels the draft", async () => {
	const changes = [];
	const opened = [];
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props: { rows, onIssueClick: (row) => opened.push(row.issueKey), onSummaryChange: (key, value) => changes.push([key, value]) },
	});
	const tableRows = Array.from(view.container.querySelectorAll("tbody tr"));
	const cells = Array.from(tableRows[0].cells);
	await view.click(view.getByRole("button", { name: "Edit work item name for PAY-1" }));
	assert.deepEqual(opened, []);
	assert.equal(tableRows[0].cells.length, cells.length);
	assert.equal(cells.every((cell) => cell.isConnected), true);
	assert.equal(Array.from(tableRows[0].cells).slice(2).every((cell) => cell.inert), true);
	assert.equal(view.container.querySelectorAll("tbody tr[inert]").length, 1);
	const input = view.getByRole("textbox", { name: "Summary for PAY-1" });
	await view.fill(input, "Updated item");
	await view.press(input, "Enter");
	assert.deepEqual(changes, [["PAY-1", "Updated item"]]);
	assert.equal(view.container.querySelectorAll("tbody tr[inert]").length, 0);
	await view.click(view.getByRole("button", { name: "Edit summary for PAY-1: First item" }));
	const cancelled = view.getByRole("textbox", { name: "Summary for PAY-1" });
	await view.fill(cancelled, "Discard this");
	await view.press(cancelled, "Escape");
	assert.deepEqual(changes, [["PAY-1", "Updated item"]]);
	const outside = document.createElement("button");
	let outsideClicks = 0;
	outside.addEventListener("click", () => outsideClicks++);
	document.body.appendChild(outside);
	await view.click(view.getByRole("button", { name: "Edit summary for PAY-1: First item" }));
	await view.click(outside);
	assert.equal(outsideClicks, 0);
	assert.equal(view.container.querySelector('[aria-label="Summary for PAY-1"]') === null, true);
	outside.remove();
});

test("the edit action is omitted when summaries cannot be changed", async () => {
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props: { rows, onIssueClick() {} },
	});
	assert.equal(view.queryByRole("button", { name: "Edit work item name for PAY-1" }), null);
	await view.unmount();
});

test("point controls accept estimates and never step below zero", async () => {
	const changes = [];
	const view = await renderComponent({
		entry: "components/blocks/jira-list/jira-list-points-cell.tsx",
		exportName: "JiraListPointsCell",
		props: { issueKey: "PAY-1", onChange: (value) => changes.push(value) },
	});
	await view.click(view.getByRole("button", { name: "Edit story points for PAY-1, no estimate" }));
	const input = view.container.querySelector('input[type="number"]');
	await view.fill(input, "3");
	await view.press(input, "Enter");
	assert.deepEqual(changes, [3]);
	await view.rerender({ issueKey: "PAY-1", points: 3, onChange: (value) => changes.push(value) });
	await view.click(view.getByRole("button", { name: "Edit story points for PAY-1, 3" }));
	await view.fill(view.container.querySelector('input[type="number"]'), "");
	await view.press(null, "Enter");
	assert.deepEqual(changes, [3, undefined]);
	await view.click(view.getByRole("button", { name: "Increase story points for PAY-1" }));
	assert.deepEqual(changes, [3, undefined, 4]);
	await view.rerender({ issueKey: "PAY-1", points: 0, onChange: (value) => changes.push(value) });
	assert.equal(view.getByRole("button", { name: "Decrease story points for PAY-1" }).disabled, true);
});

test("due dates can be added and cleared with the calendar", async () => {
	const changes = [];
	const props = { rows, onDueDateChange: (key, date) => changes.push([key, date]) };
	const view = await renderComponent({
		entry: "components/blocks/jira-list/index.tsx",
		exportName: "JiraList",
		props,
	});
	await view.click(view.getByRole("button", { name: "Add due date for PAY-1" }));
	await view.click(view.getByRole("button", { name: /^Today,/u }));
	const today = new Date();
	const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
	assert.deepEqual(changes, [["PAY-1", date]]);
	await view.rerender({ ...props, rows: [{ ...rows[0], dueDate: date }, rows[1]] });
	await view.click(view.getByRole("button", { name: `Edit due date for PAY-1: ${date}` }));
	await view.click(view.getByRole("button", { name: /^Today,/u }));
	assert.deepEqual(changes, [["PAY-1", date], ["PAY-1", undefined]]);
	await view.unmount();
});


for (const project of ["butter-v0", "butter-v1"]) test(`${project} list uses the card agent picker to start a session by keyboard`, async () => {
	const assigned = [];
	const view = await renderComponent({
		entry: project === "butter-v1"
			? "components/blocks/jira-list/project-butter-agent-cell.tsx"
			: "components/projects/butter-v0/components/butter-list-agent-cell.tsx",
		exportName: "ButterListAgentCell",
		props: {
			agentCatalog: [{ id: "claude", name: "Claude", byline: "Coding agent" }],
			onAssignedAgentIdsChange: (key, ids) => assigned.push([key, ids]),
			row: rows[0],
		},
	});
	await view.focus(view.getByRole("button", { name: "Add agent to PAY-1" }));
	await view.press(null, " ");
	await view.click(view.getByRole("option", { name: /Claude/u }));
	assert.deepEqual(assigned, [["PAY-1", ["claude"]]]);
});

test("Butter v1 list hides finished sessions while showing active sessions", async () => {
	const finished = { id: "claude", name: "Claude", statusKind: "finished", statusLabel: "Complete" };
	const working = { id: "figma", name: "Figma", statusKind: "working", statusLabel: "Working" };
	const props = {
		agentCatalog: [{ id: "claude", name: "Claude", byline: "" }, { id: "figma", name: "Figma", byline: "" }],
		onAssignedAgentIdsChange() {},
		row: { ...rows[0], agentSessions: [finished] },
	};
	const view = await renderComponent({ entry: "components/blocks/jira-list/project-butter-agent-cell.tsx", exportName: "ButterListAgentCell", props });
	assert.equal(view.queryByRole("button", { name: "Claude: Complete" }), null);
	assert.equal(view.getByRole("button", { name: "Add agent to PAY-1" }) !== null, true);
	await view.rerender({ ...props, row: { ...rows[0], agentSessions: [finished, working] } });
	assert.equal(view.getByRole("button", { name: "Figma: Working" }) !== null, true);
	assert.equal(view.queryByRole("button", { name: "Claude: Complete" }), null);
	await view.unmount();
});

test("Butter list forwards agent directory actions to the picker", async () => {
	const actions = [];
	const view = await renderComponent({
		entry: "components/projects/butter-v0/components/butter-list-agent-cell.tsx",
		exportName: "ButterListAgentCell",
		props: {
			agentCatalog: [{ id: "claude", name: "Claude", byline: "Coding agent" }],
			onAssignedAgentIdsChange() {},
			onBrowseAgents: () => actions.push("browse"),
			onCreateAgent: () => actions.push("create"),
			row: rows[0],
		},
	});
	await view.click(view.getByRole("button", { name: "Add agent to PAY-1" }));
	await view.click(view.getByRole("button", { name: "Browse agents" }));
	assert.deepEqual(actions, ["browse"]);
	await view.click(view.getByRole("button", { name: "Add agent to PAY-1" }));
	await view.click(view.getByRole("button", { name: "Create agent" }));
	assert.deepEqual(actions, ["browse", "create"]);
});

test("Butter list adds an agent through its dedicated picker beside existing sessions", async () => {
	const assigned = [];
	const view = await renderComponent({
		entry: "components/projects/butter-v0/components/butter-list-agent-cell.tsx",
		exportName: "ButterListAgentCell",
		props: {
			agentCatalog: [{ id: "claude", name: "Claude", byline: "" }, { id: "figma", name: "Figma", byline: "" }],
			onAssignedAgentIdsChange: (key, ids) => assigned.push([key, ids]),
			row: { ...rows[0], agentSessions: [{ id: "claude", name: "Claude", statusKind: "working", statusLabel: "Working" }] },
		},
	});
	await view.click(view.getByRole("button", { name: "Edit agents" }));
	assert.equal(view.queryByRole("button", { name: "Assign agent" }), null);
	await view.click(view.getByRole("button", { name: "Edit agents" }));
	await view.click(view.getByRole("button", { name: "Add agent to PAY-1" }));
	assert.equal(view.getByRole("dialog", { name: "Agents" }) !== null, true);
	await view.click(view.getByRole("option", { name: /Figma/u }));
	assert.deepEqual(assigned, [["PAY-1", ["claude", "figma"]]]);
});

test("assigned list sessions show the session without an assignment footer", async () => {
	const view = await renderComponent({
		entry: "components/blocks/jira-list/jira-list-cells.tsx",
		exportName: "JiraListAgentSessionsCell",
		props: {
			agentCatalog: [{ id: "claude", name: "Claude", byline: "Coding agent" }],
			agentSessions: [{ id: "claude", name: "Claude", statusKind: "working", statusLabel: "Working" }],
			onAssignedAgentIdsChange() {},
		},
	});
	await view.click(view.getByRole("button", { name: "Edit agents" }));
	assert.equal(view.queryByRole("button", { name: "Assign agent" }), null);
	// A working session names its agent only in the title; the byline shows the mark alone.
	const sessionNames = view.getAllByRole("button", { name: /^Claude/u }).map(accessibleName);
	assert.ok(sessionNames.some((name) => name !== "Claude: Working"), sessionNames.join(" | "));
});

test("starting a list session moves focus to its activity", async () => {
	const view = await renderComponent({ source: `
		import { useState } from "react";
		import { ButterListAgentCell } from "@/components/projects/butter-v0/components/butter-list-agent-cell";
		export default function Probe() {
			const [sessions, setSessions] = useState([]);
			return <ButterListAgentCell
				agentCatalog={[{ id: "claude", name: "Claude", byline: "Coding agent" }]}
				onAssignedAgentIdsChange={() => setSessions([{ id: "claude", name: "Claude", byline: "Coding agent", statusKind: "working", statusLabel: "Working" }])}
				row={{ issueKey: "PAY-1", summary: "First item", issueType: "task", status: "To do", priority: "medium", agentSessions: sessions }}
			/>;
		}
	` });
	await view.click(view.getByRole("button", { name: "Add agent to PAY-1" }));
	await view.click(view.getByRole("option", { name: /Claude/u }));
	await new Promise((resolve) => setTimeout(resolve, 40));
	assert.equal(view.isFocused(view.getByRole("button", { name: "Claude: Working" })), true);
});

test("Jira List preview uses Butter data and restores edits on refresh", async () => {
	const view = await renderComponent({ entry: "components/website/demos/blocks/jira-list-demo.tsx" });
	assert.equal(Boolean(view.getByRole("button", { name: "Add agent to PAY-118" })), true);
	assert.equal(Boolean(view.getByRole("button", { name: "Edit story points for PAY-118, 3" })), true);
	await view.click(view.getByRole("button", { name: /Edit summary for PAY-118:/u }));
	const summary = view.getByRole("textbox", { name: "Summary for PAY-118" });
	await view.fill(summary, "Updated preview item");
	await view.press(summary, "Enter");
	assert.equal(view.container.textContent.includes("Updated preview item"), true);
	await view.click(view.getByRole("button", { name: "Refresh work items" }));
	assert.equal(view.container.textContent.includes("Updated preview item"), false);
	assert.equal(view.container.textContent.includes("Carry card-artwork metadata"), true);
});
