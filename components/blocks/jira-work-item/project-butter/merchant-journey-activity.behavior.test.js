const assert = require("node:assert/strict");
const test = require("node:test");
const { act } = require("react");
const { renderComponent } = require("../../../../scripts/lib/render-component.js");

const journeySession = { id: "journey-session", agent: { id: "claude", name: "Claude", brandName: "claude" }, title: "Merchant onboarding", host: "cloud", state: "running", message: "Authored session message", invokedBy: { name: "Venn" }, invokedAtMs: 1793836800000, timeLabel: "Just now" };
const otherSession = { ...journeySession, id: "other-session", agent: { id: "codex", name: "Codex", brandName: "openai" }, title: "Unrelated review", state: "needs-input" };
const props = { open: true, onClose() {}, initialPreset: "filled", currentUser: { name: "Venn" }, autoAssignClaudeToCurrentUser: true, workItem: { code: "PAY-999", title: "Authored summary", status: "To do", assignee: { name: "Venn" } }, journeySession };
const mocks = {
	"@/components/blocks/jira-work-item/project-butter/project-butter-shell": `export function ProjectButterShell({ children }) { return <div>{children}</div>; }`,
	"@/components/blocks/jira-work-item/project-butter/attachment-drop-overlay": `export function AttachmentDropZone() { return null; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-header": `export function ProjectButterHeader({ content }) { return <><p data-field="status">{content.status}</p><p data-field="assignee">{content.assignee.name}</p><button onClick={() => content.setAssignee({ name: "Diego Santos" })}>Assign Diego</button><button onClick={() => content.setAssignee({ name: "Unassigned" })}>Unassign</button><button onClick={() => content.setStatus("Blocked")}>Set blocked</button></>; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-crew": `export function ProjectButterCrew({ onStartAgent }) { return <button onClick={() => onStartAgent({ id: "claude", name: "Claude", brandName: "claude" })}>Launch Claude</button>; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-body": `export function ProjectButterBody({ content, detailsSlotRef, onOpenSession, sessions }) { return <div>
		<p data-field="description">{content.description}</p><p data-field="summary">{content.summary}</p><p data-field="sessions">{sessions.map((session) => session.id + ":" + session.title + ":" + session.state + ":" + session.message).join("|")}</p>
		<input aria-label="Comment draft" value={content.commentDraft} onChange={(event) => content.setCommentDraft(event.target.value)} />
		<button onClick={() => content.setSummary("Edited summary")}>Edit summary</button>
		<button onClick={() => content.setDescription("My authored description")}>Edit description</button>
		<button onClick={() => content.setDescription("")}>Clear description</button>
		<button onClick={() => { content.beginSuggestionAudit("Description", "accept"); content.setDescription("My accepted description"); content.endSuggestionAudit(); }}>Accept real description</button>
		<button onClick={() => content.setActivityEntries((entries) => [...entries, { id: "authored-comment", kind: "comment", actor: { id: "venn", name: "Venn", kind: "person" }, timestamp: "Just now", body: [{ type: "text", text: "Keep my comment" }] }])}>Add comment</button>
		<button onClick={() => content.setActivityEntries((entries) => entries.map((entry) => entry.id === "authored-comment" ? { ...entry, replies: [...(entry.replies ?? []), { id: "authored-reply", actor: { id: "venn", name: "Venn", kind: "person" }, timestamp: "Just now", body: "Keep my reply" }] } : entry))}>Reply to journey</button>
		<button onClick={() => content.setActivityEntries((entries) => entries.map((entry) => entry.id === "invocation-journey-session" ? { ...entry, replies: [...(entry.replies ?? []), { id: "claude-thread-reply", actor: { id: "venn", name: "Venn", kind: "person" }, timestamp: "Just now", body: "Keep my thread reply" }] } : entry))}>Reply to Claude</button>
		<button onClick={() => content.setActivityEntries((entries) => entries.map((entry) => entry.id === "invocation-journey-session" ? { ...entry, replies: [...(entry.replies ?? []), { id: "claude-timed-reply", actor: { id: "venn", name: "Venn", kind: "person" }, timestamp: "Just now", createdAtMs: Date.now(), body: "My timed thread reply" }] } : entry))}>Reply to Claude now</button>
		<button onClick={() => content.setActivityEntries((entries) => [...entries, { id: "merchant-pr", kind: "comment", actor: { id: "claude", name: "Claude", kind: "agent" }, timestamp: "Just now", body: [{ type: "text", text: "Earlier PR update" }], replies: [{ id: "legacy-reply", actor: { id: "venn", name: "Venn", kind: "person" }, timestamp: "Just now", body: "Keep my old PR reply" }] }])}>Add old PR reply</button>
		<p data-field="activity">{content.activityEntries.map((entry) => entry.id + ":" + (entry.kind === "comment" ? (entry.headerLabel ?? "") + entry.body.map((part) => part.text).join("") + (entry.replies ?? []).map((reply) => reply.body).join("") + (entry.activityEvents ?? []).map((event) => event.id + " " + event.actor.name + " " + event.segments.map((part) => part.text).join("")).join("") : "audit " + entry.actor.name + " " + entry.segments.map((part) => part.text).join(""))).join("|")}</p>
		<p data-field="suggestion-details">{(content.auditChanges["butter-accepted-suggestions"]?.changes ?? []).map((change) => change.label + ":" + change.after).join("|")}</p>
		{sessions.map((session) => <button key={session.id} onClick={() => onOpenSession(session.id)}>Open {session.id}</button>)}
		<div ref={detailsSlotRef} />
	</div>; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-details": `export function ProjectButterDetails({ agentField, content }) { return <>{agentField}<p data-field="labels">{content.detailFields.labels.join(",")}</p><p data-field="parent">{content.detailFields.parent}</p><p data-field="points">{content.detailFields.storyPoints}</p><button onClick={() => content.setDetailFields((fields) => ({ ...fields, labels: ["authored-label"] }))}>Edit labels</button><button onClick={() => content.setDetailFields((fields) => ({ ...fields, storyPoints: "8" }))}>Edit story points</button></>; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-session-chat": `export function ProjectButterSessionChat({ children, open }) { return open ? <div>{children}</div> : null; }`,
	"@/components/blocks/jira-work-item/project-butter/project-butter-session": `export function ProjectButterSession({ draft, onDraftChange, session }) { return <><p data-field="active-session">{session.id}:{session.state}</p><input aria-label="Session draft" value={draft} onChange={(event) => onDraftChange(event.target.value)} /></>; }`,
};

function field(name) {
	return document.querySelector(`[data-field="${name}"]`)?.textContent ?? "";
}

function renderJourney(extra = {}) {
	return renderComponent({ entry: "components/blocks/jira-work-item/project-butter/project-butter-jira-work-item.tsx", exportName: "ProjectButterJiraWorkItem", props: { ...props, ...extra }, mocks });
}

test("making the generated acknowledgment visible keeps it published", async () => {
	const view = await renderComponent({
		entry: "components/blocks/jira-work-item/project-butter/project-butter-jira-work-item.tsx",
		exportName: "ProjectButterJiraWorkItem",
		props: { ...props, journeyPhase: "working" },
		mocks: { ...mocks, "@/components/blocks/jira-work-item/project-butter/project-butter-body": `import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
			export function ProjectButterBody({ content, sessions, detailsSlotRef }) { return <><ProjectButterActivity content={content} sessions={sessions} onOpenSession={() => {}} sidePanel={false} /><div ref={detailsSlotRef} /></>; }` },
	});
	const reply = () => document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"] [aria-label="Replies"]');
	assert.match(reply().textContent, /Only visible to you/u);
	await view.click(view.getByRole("button", { name: "Make visible" }));
	assert.equal(reply().querySelector('[data-visibility-metadata] [role="status"]')?.textContent, "Visible to everyone");
	assert.equal(view.queryByRole("button", { name: "Make visible" }) === null, true);
	await view.rerender({ ...props, journeyPhase: "pr" });
	const acknowledgment = [...reply().children].find((item) => item.textContent.includes("I'm looking into this issue now"));
	assert.ok(acknowledgment, "the published acknowledgment stays in the thread");
	assert.equal(acknowledgment.querySelector('[data-visibility-metadata] [role="status"]')?.textContent, "Visible to everyone");
	const update = [...reply().children].find((item) => item.textContent.includes("I added the guided SDK v2 quickstart"));
	assert.match(update?.textContent ?? "", /Only visible to you/u, "the next agent update starts private until it is added");
	await view.unmount();
});

test("Claude's generated progress reply shows the invoking human", async () => {
	const view = await renderComponent({
		entry: "components/blocks/jira-work-item/project-butter/project-butter-jira-work-item.tsx",
		exportName: "ProjectButterJiraWorkItem",
		props: { ...props, journeyPhase: "pr" },
		mocks: { ...mocks, "@/components/blocks/jira-work-item/project-butter/project-butter-body": `import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
			export function ProjectButterBody({ content, sessions, detailsSlotRef }) { return <><ProjectButterActivity content={content} sessions={sessions} onOpenSession={() => {}} sidePanel={false} /><div ref={detailsSlotRef} /></>; }` },
	});
	const replies = document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"] [aria-label="Replies"]');
	assert.match(replies.textContent, /opened #284/u);
	const progress = [...replies.querySelectorAll('[data-slot="jira-activity-comment-header"]')].at(-1);
	assert.equal(progress?.querySelector('[data-slot="human-agent-avatar"]')?.getAttribute("aria-label"), "Claude, used by Venn");
	await view.unmount();
});

test("Claude's journey uses the embedded session card and shows its acknowledgment as a reply", async () => {
	const view = await renderComponent({ source: `import React from "react";
		import { ThemeWrapper } from "@/components/utils/theme-wrapper";
		import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
		import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
		import { projectMerchantJourney } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
		const venn = { name: "Venn", avatarUrl: "/avatar-user/venn/venn.png" };
		const session = { id: "journey-session", title: "Merchant onboarding", state: "running", host: "cloud", message: "Working", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: { name: "Venn" }, timeLabel: "Just now" };
		export default function Harness() {
			const content = useProjectButterContent("empty", { code: "PAY-999", title: "Merchant onboarding" }, [session], undefined, venn, { currentUser: venn, showAuditInActivity: true });
			const projected = projectMerchantJourney({ content, sessions: [session], phase: "working", session, autoAssignTo: venn });
			return <ThemeWrapper><ProjectButterActivity content={{ ...projected.content, activitySort: "oldest" }} sessions={projected.sessions} sidePanel={false} singleView onOpenSession={() => undefined} /></ThemeWrapper>;
		}` });
	const entries = document.querySelectorAll('[data-jira-activity-entry-id="invocation-journey-session"]');
	assert.equal(entries.length, 1);
	assert.equal(entries[0].textContent.includes("Venn added Claude and self-assigned the issue"), true);
	assert.equal(entries[0].querySelector('[data-project-butter-session-start="journey-session"]') !== null, true);
	assert.equal(entries[0].textContent.includes("Merchant onboarding"), true);
	assert.equal(document.querySelector('[data-jira-activity-entry-id="merchant-assignment"]') === null, true);
	assert.equal(entries[0].querySelector('[aria-label="Replies"]')?.textContent.includes("I'm looking into this issue now. I'll report back here with updates as I make progress."), true);
	assert.equal(entries[0].querySelector('[data-slot="jira-activity-comment-header"]').textContent.includes("Only visible to you"), false);
	assert.equal(entries[0].querySelector('[aria-label="Replies"]').textContent.includes("Only visible to you"), true);
	const statusChange = document.querySelectorAll('[data-jira-activity-entry-id="merchant-status-journey-session"]');
	assert.equal(statusChange.length, 1);
	assert.match(statusChange[0].textContent, /Claude\s+changed status from To do → In progress/u);
	assert.equal(entries[0].contains(statusChange[0]), true);
	assert.deepEqual([...document.querySelectorAll("[data-jira-activity-entry-id]")].map((entry) => entry.getAttribute("data-jira-activity-entry-id")).filter((id) => id !== "butter-empty-created"), ["invocation-journey-session", "merchant-status-journey-session", "butter-accepted-suggestions"]);
	await view.unmount();
});

test("Claude's status change sits between the acknowledgment and the later PR reply", async () => {
	const view = await renderComponent({ source: `import React from "react";
		import { ThemeWrapper } from "@/components/utils/theme-wrapper";
		import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
		import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
		import { projectMerchantJourney } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
		const venn = { name: "Venn", avatarUrl: "/avatar-user/venn/venn.png" };
		const session = { id: "journey-session", title: "Merchant onboarding", state: "running", host: "cloud", message: "Working", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: { name: "Venn" }, timeLabel: "Just now" };
		export default function Harness() {
			const content = useProjectButterContent("empty", { code: "PAY-999", title: "Merchant onboarding" }, [session], undefined, venn, { currentUser: venn, showAuditInActivity: true });
			const projected = projectMerchantJourney({ content, sessions: [session], phase: "pr", session, autoAssignTo: venn });
			return <ThemeWrapper><ProjectButterActivity content={{ ...projected.content, activitySort: "oldest" }} sessions={projected.sessions} sidePanel={false} singleView onOpenSession={() => undefined} /></ThemeWrapper>;
		}` });
	const thread = document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"]');
	const text = thread?.textContent ?? "";
	const acknowledgment = text.indexOf("I'm looking into this issue now.");
	const status = text.indexOf("changed status from To do → In progress");
	const pr = text.indexOf("I added the guided SDK v2 quickstart");
	assert.equal(acknowledgment >= 0 && status > acknowledgment && pr > status, true, `order: ack ${acknowledgment}, status ${status}, pr ${pr}`);
	assert.equal(document.querySelectorAll('[data-jira-activity-entry-id="merchant-status-journey-session"]').length, 1);
	const disclosure = thread?.querySelector("[data-jira-activity-replies-disclosure] button");
	assert.equal(disclosure?.textContent.trim(), "Show less", "the thread opens with every reply");
	await view.click(disclosure);
	// The journey thread is pinned, so Show less folds the whole story: both replies and the status change between them.
	assert.equal(disclosure?.textContent.trim().startsWith("Show 3 more"), true, `the fold counts every nested item, got "${disclosure?.textContent}"`);
	await view.unmount();
});

test("a status change trailing the last reply keeps the thread line running down to it", async () => {
	const view = await renderComponent({ source: `import React from "react";
		import { ThemeWrapper } from "@/components/utils/theme-wrapper";
		import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
		import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
		import { projectMerchantJourney } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
		const venn = { name: "Venn", avatarUrl: "/avatar-user/venn/venn.png" };
		const session = { id: "journey-session", title: "Merchant onboarding", state: "running", host: "cloud", message: "Working", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: { name: "Venn" }, timeLabel: "Just now" };
		export default function Harness() {
			const content = useProjectButterContent("empty", { code: "PAY-999", title: "Merchant onboarding" }, [session], undefined, venn, { currentUser: venn, showAuditInActivity: true });
			const projected = projectMerchantJourney({ content, sessions: [session], phase: "working", session, autoAssignTo: venn });
			return <ThemeWrapper><ProjectButterActivity content={{ ...projected.content, activitySort: "oldest" }} sessions={projected.sessions} sidePanel={false} singleView onOpenSession={() => undefined} /></ThemeWrapper>;
		}` });
	const thread = document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"]');
	const disclosure = thread?.querySelector('[data-jira-activity-replies-disclosure] button[aria-expanded="false"]');
	if (disclosure) await view.click(disclosure);
	const replies = [...(thread?.querySelectorAll('[aria-label="Replies"] > :not([hidden])') ?? [])];
	const last = replies.at(-1);
	assert.ok(last?.textContent.includes("I'm looking into this issue now."), "the acknowledgment is the last reply");
	assert.ok((thread?.textContent ?? "").indexOf("changed status from To do") > (thread?.textContent ?? "").indexOf("I'm looking into this issue now."), "the status change trails the reply");
	assert.ok(last?.querySelector("[data-jira-activity-thread-continuation]"), "the last reply continues the line down to the trailing status change");
	await view.unmount();
});

test("an auto-pinned invocation thread opens with its replies and status change in view", async () => {
	const view = await renderComponent({ source: `import React from "react";
		import { ThemeWrapper } from "@/components/utils/theme-wrapper";
		import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
		import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
		import { projectMerchantJourney } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
		const venn = { name: "Venn", avatarUrl: "/avatar-user/venn/venn.png" };
		const session = { id: "journey-session", title: "Merchant onboarding", state: "running", host: "cloud", message: "Working", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: { name: "Venn" }, timeLabel: "Just now" };
		export default function Harness() {
			const content = useProjectButterContent("empty", { code: "PAY-999", title: "Merchant onboarding" }, [session], undefined, venn, { currentUser: venn, showAuditInActivity: true });
			const projected = projectMerchantJourney({ content, sessions: [session], phase: "working", session, autoAssignTo: venn });
			return <ThemeWrapper><ProjectButterActivity content={{ ...projected.content, pinnedCommentIds: ["invocation-journey-session"] }} sessions={projected.sessions} sidePanel={false} singleView onOpenSession={() => undefined} /></ThemeWrapper>;
		}` });
	const thread = document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"]');
	assert.ok(thread?.querySelector('button[aria-label="Unpin comment"]'), "the invocation thread is pinned");
	const disclosure = thread.querySelector("[data-jira-activity-replies-disclosure] button");
	assert.equal(disclosure?.textContent.trim(), "Show less", "the pinned thread opens expanded");
	const shown = [...thread.querySelectorAll('[aria-label="Replies"] > :not([hidden])')];
	assert.ok(shown.some((reply) => reply.textContent.includes("I'm looking into this issue now.")), "the acknowledgment is visible");
	const status = thread.querySelector('[data-jira-activity-entry-id="merchant-status-journey-session"]');
	assert.ok(status && !status.closest("[hidden]"), "the trailing status change is visible");
	await view.unmount();
});

test("direct jumps synthesize a session and rewind removes future progress without storing it", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
	const view = await renderJourney({ journeyPhase: "merged" });
	await act(async () => t.mock.timers.tick(1));
	assert.equal(field("sessions").includes("journey-session:Merchant onboarding:complete"), true);
	assert.equal(field("activity").includes("invocation-journey-session"), true);
	assert.equal(field("activity").includes("I'm looking into this issue now"), true);
	assert.equal(field("activity").includes("PR #284 merged"), true);
	assert.equal(field("activity").includes("merchant-merged:"), false, "the merged update is a reply in the Claude thread, not its own comment");
	assert.equal(field("status"), "Done");
	assert.equal(field("activity").includes("PAY-999 is done."), true);
	assert.equal(field("activity").includes("merchant-done-journey-session"), false, "the Done status change waits for a beat after the merged update");
	await act(async () => t.mock.timers.tick(2100));
	assert.equal(field("activity").includes("merchant-done-journey-session Claude changed status from In progress → Done"), true, "the merge then records Claude moving the item to Done");
	await view.rerender({ ...props, journeyPhase: "pr" });
	assert.equal(field("sessions").includes("journey-session:Merchant onboarding:running"), true);
	assert.equal(field("activity").includes("opened PR #284"), true);
	assert.equal(field("activity").includes("PR #284 merged"), false);
	assert.equal(field("activity").includes("checks passed after"), false);
	assert.equal(field("activity").includes("merchant-done-journey-session"), false, "rewinding before the merge removes the Done status change");
	await view.rerender({ ...props, journeyPhase: "invoke" });
	assert.equal(field("sessions"), "");
	assert.equal(field("activity").includes("merchant-"), false);
	assert.equal(field("activity").includes("invocation-journey-session"), false);
	await view.rerender(props);
	assert.equal(field("status"), "To do");
	assert.doesNotMatch(field("activity"), /merchant-|butter-accepted-suggestions/u);
	await view.unmount();
});

test("Claude's status snapshot is shown once from working onward and disappears when rewound", async () => {
	const view = await renderJourney({ journeyPhase: "working" });
	assert.equal(field("activity").split("merchant-status-journey-session").length - 1, 1);
	assert.match(field("activity"), /Claude changed status from To do → In progress/u);
	await view.rerender({ ...props, journeyPhase: "pr" });
	assert.equal(field("activity").split("merchant-status-journey-session").length - 1, 1);
	await view.rerender({ ...props, journeyPhase: "merged" });
	assert.equal(field("activity").split("merchant-status-journey-session").length - 1, 1);
	await view.rerender({ ...props, journeyPhase: "invoke" });
	assert.equal(field("activity").includes("merchant-status-journey-session"), false);
	await view.rerender({ ...props, journeyPhase: "working" });
	assert.equal(field("activity").split("merchant-status-journey-session").length - 1, 1);
	await view.unmount();
});

test("a started session appears before the status changes to in progress", async () => {
	const workItem = { ...props.workItem, status: "To do", assignee: undefined };
	const view = await renderJourney({ workItem, journeyPhase: "starting" });
	assert.equal(field("sessions").includes("journey-session:Merchant onboarding:running"), true);
	assert.equal(field("activity").includes("invocation-journey-session"), true);
	assert.equal(field("activity").includes("merchant-status-journey-session"), false);
	assert.equal(field("status"), "To do");
	assert.equal(field("assignee"), "Venn");
	await view.rerender({ ...props, workItem, journeyPhase: "working" });
	assert.equal(field("status"), "In progress");
	assert.equal(field("activity").includes("merchant-status-journey-session"), true);
	await view.unmount();
});

test("Claude's updates share the first comment and preserve human replies across journey steps", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
	const journeyProps = { ...props, journeySession: { ...journeySession, invokedAtMs: Date.now() - 10_000 } };
	const view = await renderJourney({ ...journeyProps, journeyPhase: "pr" });
	await act(async () => t.mock.timers.tick(1));
	assert.equal(field("activity").includes("invocation-journey-session"), true);
	assert.equal(field("activity").includes("opened PR #284"), true);
	assert.equal(field("activity").includes("merchant-pr:"), false);
	await view.click(view.getByRole("button", { name: "Add old PR reply" }));
	assert.equal(field("activity").includes("Keep my old PR reply"), true);
	await view.click(view.getByRole("button", { name: "Reply to Claude" }));
	await view.rerender({ ...journeyProps, journeyPhase: "merged" });
	assert.equal(field("activity").includes("pushed a fix"), false, "a stage reached while watching waits a tick for its arrival time");
	await act(async () => t.mock.timers.tick(1));
	assert.equal(field("activity").includes("Keep my thread reply"), true);
	assert.equal(field("activity").includes("Keep my old PR reply"), true);
	assert.equal(field("activity").includes("pushed a fix"), true);
	assert.equal(field("activity").includes("checks passed after"), true);
	assert.equal(field("activity").includes("PR #284 merged"), true);
	await view.rerender({ ...journeyProps, journeyPhase: "working" });
	assert.equal(field("activity").includes("Keep my thread reply"), true);
	assert.equal(field("activity").includes("opened PR #284"), false);
	assert.equal(field("activity").includes("PR #284 merged"), false);
	await view.rerender({ ...journeyProps, journeyPhase: "merged" });
	assert.equal(field("activity").split("Keep my thread reply").length - 1, 1);
	assert.equal(field("activity").split("PR #284 merged").length - 1, 1);
	await view.unmount();
});

test("thread replies run oldest to newest, with the merged update inside the Claude thread", async (t) => {
	// Each stage records its arrival time on a zero-delay timer and the reply is stamped with Date.now(), so the test
	// drives the clock: a real sleep can end before a slow machine has run that timer and rendered the result.
	t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
	const view = await renderJourney({ journeyPhase: "pr" });
	await act(async () => t.mock.timers.tick(1));
	// The reply is posted a second after the PR update arrived, and the merge lands a second after the reply.
	await act(async () => t.mock.timers.tick(1000));
	await view.click(view.getByRole("button", { name: "Reply to Claude now" }));
	await act(async () => t.mock.timers.tick(1000));
	await view.rerender({ ...props, journeyPhase: "merged" });
	assert.equal(field("activity").includes("PR #284 merged"), false, "the merged update waits for its arrival time");
	await act(async () => t.mock.timers.tick(1));
	const activity = field("activity");
	const thread = activity.slice(activity.indexOf("invocation-journey-session:"));
	const order = ["I'm looking into this issue now", "opened PR #284", "My timed thread reply", "pushed a fix", "PR #284 merged"].map((text) => thread.indexOf(text));
	assert.equal(order.every((index, position) => index >= 0 && (position === 0 || index > order[position - 1])), true, `order: ${order.join(",")}`);
	assert.equal(activity.includes("merchant-merged:"), false);
	await view.unmount();
});

test("direct Invoke prepares empty ticket fields only in the presentation", async () => {
	const view = await renderJourney({ journeyPhase: "invoke" });
	assert.equal(field("description").includes("Payments SDK v2"), true);
	assert.equal(field("labels"), "onboarding,sdk-v2");
	assert.equal(field("parent"), "PAY-100 Payments SDK v2 migration");
	assert.equal(field("points"), "5");
	assert.equal(field("activity").includes("Venn updated description, due date, parent, labels, and story points"), true);
	assert.match(field("suggestion-details"), /Description:Help merchants adopt Payments SDK v2/u);
	assert.match(field("suggestion-details"), /Due Date:2026-12-15/u);
	assert.match(field("suggestion-details"), /Parent:PAY-100 Payments SDK v2 migration/u);
	assert.match(field("suggestion-details"), /Labels:onboarding, sdk-v2/u);
	assert.match(field("suggestion-details"), /Story points:5/u);
	await view.rerender(props);
	assert.equal(field("description"), "");
	assert.equal(field("labels"), "");
	assert.equal(field("parent"), "");
	assert.equal(field("points"), "");
	assert.doesNotMatch(field("activity"), /merchant-|butter-accepted-suggestions/u);
});

test("syncing board story points does not create an activity entry, while a user edit does", async () => {
	const galleryProps = { ...props, showAuditInActivity: true, journeyPhase: "invoke" };
	const view = await renderJourney(galleryProps);
	await view.rerender({ ...galleryProps, workItem: { ...props.workItem, storyPoints: 3 } });
	assert.equal(field("points"), "3");
	assert.equal(field("activity").includes("Venn updated story points"), false);
	await view.click(view.getByRole("button", { name: "Edit story points" }));
	assert.equal(field("points"), "8");
	assert.equal(field("activity").includes("Venn updated story points"), true);
	await view.unmount();
});

test("projected preparation merges with a real acceptance without persisting or duplicating it", async () => {
	const galleryProps = { ...props, showAuditInActivity: true };
	const view = await renderJourney({ ...galleryProps, journeyPhase: "invoke" });
	await view.click(view.getByRole("button", { name: "Accept real description" }));
	assert.equal(field("activity").split("butter-accepted-suggestions").length - 1, 1);
	assert.match(field("suggestion-details"), /Description:My accepted description/u);
	assert.match(field("suggestion-details"), /Due Date:2026-12-15/u);
	await view.click(view.getByRole("button", { name: "Add comment" }));
	await view.rerender(galleryProps);
	assert.equal(field("activity").includes("Keep my comment"), true);
	assert.equal(field("activity").split("butter-accepted-suggestions").length - 1, 1);
	assert.match(field("suggestion-details"), /Description:My accepted description/u);
	assert.doesNotMatch(field("suggestion-details"), /Due Date:2026-12-15/u);
	await view.rerender({ ...galleryProps, journeyPhase: "invoke" });
	assert.equal(field("activity").split("butter-accepted-suggestions").length - 1, 1);
	assert.match(field("suggestion-details"), /Due Date:2026-12-15/u);
	await view.unmount();
});

test("authored content, audit, and drafts survive rewinding while generated suggestions stay temporary", async () => {
	const view = await renderJourney({ journeyPhase: "merged" });
	await view.click(view.getByRole("button", { name: "Edit summary" }));
	await view.click(view.getByRole("button", { name: "Edit description" }));
	await view.click(view.getByRole("button", { name: "Edit labels" }));
	await view.click(view.getByRole("button", { name: "Add comment" }));
	await view.click(view.getByRole("button", { name: "Reply to journey" }));
	await view.fill(view.getByRole("textbox", { name: "Comment draft" }), "Keep my draft");
	await view.click(view.getByRole("button", { name: "Open journey-session" }));
	await view.fill(view.getByRole("textbox", { name: "Session draft" }), "Keep session draft");
	await view.rerender(props);
	assert.equal(field("summary"), "Edited summary");
	assert.equal(field("description"), "My authored description");
	assert.equal(field("labels"), "authored-label");
	assert.equal(field("parent"), "");
	assert.equal(field("points"), "");
	assert.equal(field("activity").includes("Keep my comment"), true);
	assert.equal(field("activity").includes("audit"), true);
	assert.equal(view.getByRole("textbox", { name: "Comment draft" }).value, "Keep my draft");
	assert.equal(view.queryByRole("textbox", { name: "Session draft" }) === null, true);
	await view.rerender({ ...props, journeyPhase: "working" });
	assert.equal(field("activity").includes("Keep my reply"), true);
	await view.click(view.getByRole("button", { name: "Open journey-session" }));
	assert.equal(view.getByRole("textbox", { name: "Session draft" }).value, "Keep session draft");
	assert.equal(field("description"), "My authored description");
	assert.equal(field("labels"), "authored-label");
});

test("projection reuses the actual journey session and preserves unrelated sessions", async () => {
	const initialSessions = [{ ...journeySession, title: "Actual session title", message: "Actual user session message" }, otherSession];
	const view = await renderJourney({ journeyPhase: "merged", initialSessions });
	assert.equal(field("sessions").includes("journey-session:Actual session title:complete"), true);
	assert.equal(field("sessions").includes("other-session:Unrelated review:needs-input"), true);
	await view.rerender({ ...props, initialSessions, journeyPhase: "working" });
	assert.equal(field("sessions").includes("journey-session:Actual session title:running:Actual user session message"), true);
	await view.rerender({ ...props, initialSessions });
	assert.equal(field("sessions").includes("journey-session"), false);
	assert.equal(field("sessions").includes("other-session:Unrelated review:needs-input"), true);
	assert.equal(field("activity").includes("invocation-journey-session"), false);
});

test("clearing a projected value remains an authored edit across gallery steps", async () => {
	const view = await renderJourney({ journeyPhase: "invoke" });
	await view.click(view.getByRole("button", { name: "Clear description" }));
	assert.equal(field("description"), "");
	await view.rerender({ ...props, journeyPhase: "merged" });
	assert.equal(field("description"), "");
	await view.rerender(props);
	assert.equal(field("description"), "");
});

test("journey controls stay outside the work item", async () => {
	const view = await renderJourney();
	assert.equal(document.querySelector("[data-project-butter-journey-controls]") !== null, false);
	await view.rerender({ ...props, journeyControls: "Gallery steps" });
	assert.equal(document.querySelector("[data-project-butter-journey-controls]") !== null, false);
});

test("direct working assigns Venn visibly and rewind restores unassigned without an authored assignment", async () => {
	const workItem = { ...props.workItem, assignee: undefined };
	const view = await renderJourney({ workItem, journeyPhase: "working" });
	assert.equal(field("assignee"), "Venn");
	assert.equal(field("activity").includes("Venn added Claude and self-assigned the issue"), true);
	assert.equal(field("activity").includes("invocation-journey-session"), true);
	await view.rerender({ ...props, workItem, journeyPhase: "invoke" });
	assert.equal(field("assignee"), "Unassigned");
	assert.equal(field("activity").includes("merchant-assignment"), false);
	await view.rerender({ ...props, workItem });
	assert.equal(field("assignee"), "Unassigned");
	assert.equal(field("activity").includes("merchant-assignment"), false);
});

test("manual assignment and status changes take precedence over every later projection", async () => {
	const workItem = { ...props.workItem, assignee: undefined };
	const view = await renderJourney({ workItem, journeyPhase: "working" });
	await view.click(view.getByRole("button", { name: "Assign Diego" }));
	await view.click(view.getByRole("button", { name: "Set blocked" }));
	await view.rerender({ ...props, workItem, journeyPhase: "merged" });
	assert.equal(field("assignee"), "Diego Santos");
	assert.equal(field("status"), "Blocked");
	assert.equal(field("activity").includes("merchant-assignment"), false);
	assert.equal(field("activity").includes("Venn added Claude and self-assigned the issue"), false);
	assert.equal(field("activity").includes("Venn added Claude"), true);
	await view.rerender({ ...props, workItem });
	assert.equal(field("assignee"), "Diego Santos");
	assert.equal(field("status"), "Blocked");
	await view.rerender({ ...props, workItem, journeyPhase: "working" });
	await view.click(view.getByRole("button", { name: "Unassign" }));
	assert.equal(field("assignee"), "Unassigned");
	assert.equal(field("activity").includes("merchant-assignment"), false);
});

test("an authored Claude mention remains a comment", async () => {
	const session = { ...journeySession, prompt: "@Claude please review the onboarding flow" };
	const view = await renderJourney({ journeySession: session, journeyPhase: "working" });
	assert.equal(field("activity").includes("invocation-journey-session"), true);
	assert.equal(field("activity").includes("please review the onboarding flow"), true);
	assert.equal(field("activity").includes("merchant-agent-added-journey-session"), false);
	await view.unmount();
});

test("a real gallery invocation keeps automatic assignment in the reversible projection", async () => {
	const started = [];
	const workItem = { ...props.workItem, assignee: undefined };
	const galleryProps = { ...props, workItem, journeyControls: "Gallery steps" };
	const view = await renderJourney({ ...galleryProps, journeySession: undefined, onAgentSessionStart: (session) => started.push(session) });
	await view.click(view.getByRole("button", { name: "Launch Claude" }));
	assert.equal(started.length, 1);
	await view.rerender({ ...galleryProps, journeySession: started[0], journeyPhase: "working" });
	assert.equal(field("assignee"), "Venn");
	assert.equal(field("activity").includes("Venn added Claude and self-assigned the issue"), true);
	assert.equal(field("activity").includes("invocation-"), true);
	await view.rerender({ ...galleryProps, journeySession: started[0], journeyPhase: "invoke" });
	assert.equal(field("assignee"), "Unassigned");
	assert.equal(field("activity").includes("merchant-assignment"), false);
	assert.equal(field("activity").includes("automatically assigned"), false);
});

test("the Claude activity snapshot keeps the original assignment action after reassignment", async () => {
	const started = [];
	const workItem = { ...props.workItem, assignee: undefined };
	const galleryProps = { ...props, workItem, journeyControls: "Gallery steps" };
	const view = await renderJourney({ ...galleryProps, journeySession: undefined, onAgentSessionStart: (session) => started.push(session) });
	await view.click(view.getByRole("button", { name: "Launch Claude" }));
	await view.rerender({ ...galleryProps, journeySession: started[0], journeyPhase: "working" });
	await view.click(view.getByRole("button", { name: "Assign Diego" }));
	assert.equal(field("assignee"), "Diego Santos");
	assert.equal(field("activity").includes("Venn added Claude and self-assigned the issue"), true);
	await view.unmount();
});

test("every reply from the owner's agent is marked only visible to you, not just the acknowledgment", async () => {
	const view = await renderComponent({ source: `import React from "react";
		import { ThemeWrapper } from "@/components/utils/theme-wrapper";
		import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
		import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
		import { projectMerchantJourney } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
		const venn = { name: "Venn", avatarUrl: "/avatar-user/venn/venn.png" };
		const session = { id: "journey-session", title: "Merchant onboarding", state: "running", host: "cloud", message: "Working", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: { name: "Venn" }, timeLabel: "Just now" };
		export default function Harness() {
			const content = useProjectButterContent("empty", { code: "PAY-999", title: "Merchant onboarding" }, [session], undefined, venn, { currentUser: venn, showAuditInActivity: true });
			const projected = projectMerchantJourney({ content, sessions: [session], phase: "merged", session, autoAssignTo: venn, showAcknowledgment: true });
			return <ThemeWrapper><ProjectButterActivity content={{ ...projected.content, activitySort: "oldest" }} sessions={projected.sessions} sidePanel={false} singleView onOpenSession={() => undefined} /></ThemeWrapper>;
		}` });
	const thread = document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"]');
	const disclosure = thread?.querySelector('[data-jira-activity-replies-disclosure] button[aria-expanded="false"]');
	if (disclosure) await view.click(disclosure);
	const replies = [...(thread?.querySelectorAll('[aria-label="Replies"] > :not([hidden])') ?? [])];
	assert.ok(replies.length > 1, `expected the acknowledgment and later updates, got ${replies.length}`);
	for (const reply of replies) assert.match(reply.querySelector("[data-visibility-metadata]")?.textContent ?? "", /Only visible to you/u, `missing private label on "${reply.textContent.slice(0, 60)}"`);
	await view.unmount();
});

for (const journeyPhase of ["working", "pr", "failed", "merged"]) {
	test(`the ${journeyPhase} step pins Claude's thread first, like Invoke, and the reader can unpin it`, async () => {
		const view = await renderComponent({
			entry: "components/blocks/jira-work-item/project-butter/project-butter-jira-work-item.tsx",
			exportName: "ProjectButterJiraWorkItem",
			props: { ...props, journeyPhase },
			mocks: { ...mocks, "@/components/blocks/jira-work-item/project-butter/project-butter-body": `import { ProjectButterActivity } from "@/components/blocks/jira-work-item/project-butter/project-butter-activity";
				export function ProjectButterBody({ content, sessions, detailsSlotRef }) { return <><ProjectButterActivity content={content} sessions={sessions} onOpenSession={() => {}} sidePanel={false} /><div ref={detailsSlotRef} /></>; }` },
		});
		const thread = () => document.querySelector('[data-jira-activity-entry-id="invocation-journey-session"]');
		assert.equal(document.querySelector("li[data-jira-activity-entry-id]")?.dataset.jiraActivityEntryId, "invocation-journey-session", "the agent thread leads the feed");
		assert.ok(thread().querySelector('button[aria-label="Unpin comment"]'), "the agent thread is pinned");
		await view.click(thread().querySelector('button[aria-label="Unpin comment"]'));
		assert.ok(thread().querySelector('button[aria-label="Pin comment"]'), "unpinning sticks instead of the projection re-pinning it");
		await view.click(thread().querySelector('button[aria-label="Pin comment"]'));
		assert.ok(thread().querySelector('button[aria-label="Unpin comment"]'), "pinning it again works");
		await view.unmount();
	});
}
