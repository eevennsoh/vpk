import type { JiraActivityEntry, JiraActivityEventEntry, JiraActivityReply } from "@/components/blocks/jira-activity";
import { getAgentSessionRole } from "@/components/blocks/agent-session/agent-session-types";
import type { WorkItemPerson } from "@/app/contexts/context-work-item-modal";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { PROJECT_BUTTER_SESSION_EPOCH } from "@/components/blocks/jira-work-item/project-butter/data";
import { projectButterSessionInvocation } from "@/components/blocks/jira-work-item/project-butter/activity-feed-model";
import { applyProjectButterSuggestion, listProjectButterSuggestions, projectButterSuggestionSnapshot, type ProjectButterSuggestion, type ProjectButterSuggestionField } from "@/components/blocks/jira-work-item/project-butter/suggestion-model";
import type { ProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
import type { ProjectButterDevelopmentPhase } from "@/components/blocks/jira-work-item/project-butter/development-journey-model";
import { appendProjectButterAudit, PROJECT_BUTTER_SUGGESTION_AUDIT_ID, updateProjectButterSuggestionAudit } from "@/components/blocks/jira-work-item/project-butter/content-audit";

export type ProjectButterJourneyPhase = "invoke" | "starting" | "working" | ProjectButterDevelopmentPhase;
/** `pin` records that the reader pinned or unpinned the journey thread themselves, so the projection stops pinning it. */
export type ProjectButterJourneyAuthoredField = ProjectButterSuggestionField | "assignee" | "status" | "pin";
export const MERCHANT_ACKNOWLEDGMENT_DELAY_MS = 3_000;
export const MERCHANT_PROGRESS_DELAY_MS = 5_000;
/** The Done status change follows the merged update by the same beat the start status follows the acknowledgment. */
export const MERCHANT_DONE_STATUS_DELAY_MS = MERCHANT_PROGRESS_DELAY_MS - MERCHANT_ACKNOWLEDGMENT_DELAY_MS;
const STAGES: readonly ProjectButterDevelopmentPhase[] = ["pr", "failed", "fixing", "passed", "merged"];
const MESSAGES = [
	{ id: "merchant-pr", at: 0, text: "I added the guided SDK v2 quickstart and opened PR #284. CI checks are running." },
	{ id: "merchant-fix", at: 2, text: "The accessibility check found that inline errors were not associated with their fields. I corrected the associations and pushed a fix to PR #284." },
	{ id: "merchant-passed", at: 3, text: "The checks passed after the fix." },
	{ id: "merchant-merged", at: 4, text: "PR #284 merged. PAY-999 is done." },
];
const GENERATED_IDS = new Set([...MESSAGES.map((message) => message.id), "merchant-assignment"]);

/** When each journey stage was first shown, so generated updates sort among replies people post in real time. */
export type MerchantJourneyStageTimes = Readonly<Partial<Record<ProjectButterDevelopmentPhase, number>>>;

/** Record the first time a stage (and any stage it skipped past) is shown; returns the same object when nothing changes. */
export function recordMerchantJourneyStage(times: MerchantJourneyStageTimes, phase: ProjectButterJourneyPhase | undefined, nowMs: number): MerchantJourneyStageTimes {
	const step = STAGES.indexOf(phase as ProjectButterDevelopmentPhase);
	const missing = STAGES.slice(0, step + 1).filter((stage) => times[stage] === undefined);
	if (missing.length === 0) return times;
	// Skipped stages share the arrival time; a 1ms step per stage keeps their messages in journey order.
	return { ...times, ...Object.fromEntries(missing.map((stage) => [stage, nowMs + STAGES.indexOf(stage)])) };
}

export function merchantJourneyActivity(phase: ProjectButterDevelopmentPhase, invokedAtMs = PROJECT_BUTTER_SESSION_EPOCH, stageTimes: MerchantJourneyStageTimes = {}): JiraActivityReply[] {
	const step = STAGES.indexOf(phase);
	// Once the journey is being watched, a newly reached stage waits the one tick it takes to record its arrival time,
	// so its update joins as new activity (and opens like a reply) instead of rendering first with a stale fallback time.
	const watching = Object.keys(stageTimes).length > 0;
	return MESSAGES.filter((message) => step >= message.at && (!watching || stageTimes[STAGES[message.at]] !== undefined)).map((message) => ({
		id: message.id,
		actor: { id: "merchant-claude", name: "Claude", kind: "agent" as const, appearance: "coding" as const, brandName: "claude" as const },
		timestamp: "Just now",
		// A stage reached at once (a direct jump) still follows the acknowledgment and status change, which are timed from invocation.
		createdAtMs: Math.max(stageTimes[STAGES[message.at]] ?? invokedAtMs + (message.at + 1) * 60_000, invokedAtMs + MERCHANT_PROGRESS_DELAY_MS + 1 + message.at),
		body: message.text,
	}));
}

/** Apply only user changes relative to the displayed projection. */
export function merchantJourneyAuthoredUpdate<T extends object>(stored: T, shown: T, next: T): T {
	const result = { ...stored };
	for (const key in next) {
		if (JSON.stringify(shown[key]) !== JSON.stringify(next[key])) result[key] = next[key];
	}
	return result;
}

function isGeneratedEntry(id: string, session?: ProjectButterSessionItem) {
	return GENERATED_IDS.has(id) || Boolean(session && (id === `invocation-${session.id}` || id === `agent-added-${session.id}` || id === `merchant-agent-added-${session.id}` || id === `merchant-status-${session.id}` || id === `merchant-started-${session.id}`));
}

/** Keep edits to visible records and preserve records hidden by the selected step. */
export function merchantJourneyAuthoredActivity(stored: readonly JiraActivityEntry[], shown: readonly JiraActivityEntry[], next: readonly JiraActivityEntry[], session?: ProjectButterSessionItem): JiraActivityEntry[] {
	const visibleIds = new Set(shown.map((entry) => entry.id));
	const saved = new Map(stored.map((entry) => [entry.id, entry]));
	const displayed = new Map(shown.map((entry) => [entry.id, entry]));
	return [
		...stored.filter((entry) => !visibleIds.has(entry.id)),
		...next.flatMap((entry) => {
			if (!isGeneratedEntry(entry.id, session) && entry.id !== PROJECT_BUTTER_SUGGESTION_AUDIT_ID) return [entry];
			const before = displayed.get(entry.id);
			const original = saved.get(entry.id);
			if (JSON.stringify(before) === JSON.stringify(entry)) return original ? [original] : [];
			if (entry.id === PROJECT_BUTTER_SUGGESTION_AUDIT_ID && !original) return [];
			return [original && before ? merchantJourneyAuthoredUpdate(original, before, entry) : entry];
		}),
	];
}

function prepareContent(content: ProjectButterContent, authoredFields: ReadonlySet<ProjectButterJourneyAuthoredField>): ProjectButterContent {
	const prepared = { ...content, detailFields: { ...content.detailFields } };
	for (const suggestion of listProjectButterSuggestions(projectButterSuggestionSnapshot(content), "payments")) {
		if (authoredFields.has(suggestion.field)) continue;
		applyProjectButterSuggestion<ProjectButterContent["detailFields"]>(suggestion, {
			setDescription: (value) => { prepared.description = value; },
			setDescriptionDraft: (value) => { prepared.descriptionDraft = value; },
			setAssignee: (value) => { prepared.assignee = value; },
			setDueDate: (value) => { prepared.dueDate = value; },
			setReporter: (value) => { prepared.reporter = value; },
			setDetailFields: (update) => { prepared.detailFields = update(prepared.detailFields); },
		});
	}
	return prepared;
}

function suggestedAuditValue(suggestion: ProjectButterSuggestion): string {
	switch (suggestion.field) {
		case "dueDate": return suggestion.date.toISOString().slice(0, 10);
		case "reporter":
		case "assignee": return suggestion.person.name;
		case "labels":
		case "acceptanceCriteria":
		case "components": return suggestion.values.join(", ");
		default: return suggestion.text;
	}
}

export function projectMerchantJourney({ content, sessions, phase, session, autoAssignTo, authoredFields = new Set(), showAcknowledgment = true, showDoneStatus = true, stageTimes = {} }: Readonly<{
	content: ProjectButterContent;
	sessions: readonly ProjectButterSessionItem[];
	phase?: ProjectButterJourneyPhase;
	session?: ProjectButterSessionItem;
	autoAssignTo?: WorkItemPerson;
	authoredFields?: ReadonlySet<ProjectButterJourneyAuthoredField>;
	showAcknowledgment?: boolean;
	/** Whether the In progress → Done status change has arrived; it lands a beat after the merged update. */
	showDoneStatus?: boolean;
	stageTimes?: MerchantJourneyStageTimes;
}>) {
	if (!phase && !session) return { content, sessions };
	const prepared = phase ? prepareContent(content, authoredFields) : content;
	const active = Boolean(phase && phase !== "invoke");
	const actualSession = sessions.find((candidate) => candidate.id === session?.id) ?? session;
	const acceptedAtMs = content.activityEntries.find((entry) => entry.id === PROJECT_BUTTER_SUGGESTION_AUDIT_ID)?.createdAtMs;
	const invokedAtMs = actualSession?.invokedAtMs ?? (acceptedAtMs ?? PROJECT_BUTTER_SESSION_EPOCH - 1) + 1;
	const projectedSession: ProjectButterSessionItem | undefined = active && actualSession ? {
		...actualSession,
		invokedAtMs,
		state: phase === "merged" ? "complete" : "running",
		message: phase === "merged" ? "PR #284 merged and checks passed." : actualSession.message,
	} : undefined;
	const projectedSessions = sessions.flatMap((candidate) => candidate.id === session?.id ? projectedSession ? [projectedSession] : [] : [candidate]);
	if (projectedSession && !sessions.some((candidate) => candidate.id === projectedSession.id)) projectedSessions.push(projectedSession);
	const entries = content.activityEntries.filter((entry) => !isGeneratedEntry(entry.id, session));
	const shouldAssign = projectedSession?.agent.name === "Claude" && autoAssignTo && !authoredFields.has("assignee") && (content.assignee.name === "Unassigned" || content.assignee.name === "Automatic");
	if (projectedSession) {
		const original = content.activityEntries.find((entry) => entry.id === `invocation-${projectedSession.id}`);
		const initialThread = projectButterSessionInvocation(projectedSession);
		const thread = original?.kind === "comment" ? original : initialThread;
		const statusEvent: JiraActivityEntry | undefined = projectedSession.agent.name === "Claude" && phase !== "starting" ? {
				id: `merchant-status-${projectedSession.id}`,
				kind: "event",
				actor: { id: "merchant-claude", name: "Claude", kind: "agent", appearance: "coding", avatarSrc: projectedSession.agent.avatarSrc, brandName: projectedSession.agent.brandName },
				timestamp: "Just now",
				createdAtMs: invokedAtMs + MERCHANT_PROGRESS_DELAY_MS,
				icon: "status",
				segments: [{ type: "text", text: "changed status from To do → In progress" }],
			} : undefined;
		if (projectedSession.agent.name === "Claude") {
			const id = `merchant-started-${projectedSession.id}`;
			const previous = content.activityEntries.find((entry) => entry.id === id);
			// The owner's agent replies stay private until published, like its acknowledgment.
			const privateVisibility = getAgentSessionRole(projectedSession) === "owner" ? { visibility: "private" as const } : {};
			const updates = phase && phase !== "invoke" && phase !== "starting" && phase !== "working" ? merchantJourneyActivity(phase, invokedAtMs, stageTimes).map((update) => ({ ...update, actor: thread.actor, ...privateVisibility })) : [];
			const visibleUpdates = new Set(updates.map((reply) => reply.id));
			const acknowledgment = thread.replies?.find((reply) => reply.id === id);
			const replies = [...(thread.replies ?? []), ...(previous?.kind === "comment" ? previous.replies ?? [] : [])].filter((reply) => reply.id !== id && reply.id !== `response-${projectedSession.id}` && (!GENERATED_IDS.has(reply.id) || visibleUpdates.has(reply.id))).map((reply) => visibleUpdates.has(reply.id) ? { ...reply, actor: thread.actor } : reply);
			const existingReplies = new Set(replies.map((reply) => reply.id));
			if (showAcknowledgment) replies.unshift(acknowledgment ?? { id, actor: thread.actor, timestamp: "Just now", createdAtMs: invokedAtMs + MERCHANT_ACKNOWLEDGMENT_DELAY_MS, body: "I'm looking into this issue now. I'll report back here with updates as I make progress.", ...privateVisibility });
			for (const update of updates) {
				if (!existingReplies.has(update.id)) { replies.push(update); existingReplies.add(update.id); }
				const original = content.activityEntries.find((entry) => entry.id === update.id);
				for (const reply of original?.kind === "comment" ? original.replies ?? [] : []) {
					if (!existingReplies.has(reply.id)) { replies.push(reply); existingReplies.add(reply.id); }
				}
			}
			// Oldest first, so the newest reply or update always lands at the bottom; an untimed reply counts as newest.
			replies.sort((a, b) => (a.createdAtMs ?? Number.MAX_SAFE_INTEGER) - (b.createdAtMs ?? Number.MAX_SAFE_INTEGER));
			// The merge moves the item from In progress to Done, so the thread records that status change after the merged update.
			const mergedAtMs = updates.find((update) => update.id === "merchant-merged")?.createdAtMs;
			const doneEvent: JiraActivityEntry | undefined = statusEvent?.kind === "event" && showDoneStatus && mergedAtMs !== undefined && !authoredFields.has("status") ? {
				...statusEvent,
				id: `merchant-done-${projectedSession.id}`,
				createdAtMs: mergedAtMs + MERCHANT_DONE_STATUS_DELAY_MS,
				segments: [{ type: "text", text: "changed status from In progress → Done" }],
			} : undefined;
			entries.push({ ...thread, headerLabel: !projectedSession.prompt && (session?.selfAssignedOnStart ?? Boolean(shouldAssign)) ? `${thread.headerLabel} and self-assigned the issue` : thread.headerLabel, replies, activityEvents: [statusEvent, doneEvent].filter((event): event is JiraActivityEventEntry => event?.kind === "event") });
		} else entries.push(thread);
	}
	// Every later step is the same story as Invoke, so the agent's thread stays pinned first, as it was when invoked.
	const journeyThreadId = projectedSession ? `invocation-${projectedSession.id}` : undefined;
	const pinnedCommentIds = journeyThreadId && !authoredFields.has("pin") ? [journeyThreadId, ...content.pinnedCommentIds.filter((id) => id !== journeyThreadId)] : content.pinnedCommentIds;
	let presented = { ...prepared, status: active && phase !== "starting" && !authoredFields.has("status") ? phase === "merged" ? "Done" : "In progress" : prepared.status, activityEntries: entries, pinnedCommentIds };
	if (phase) {
		const suggestions = listProjectButterSuggestions(projectButterSuggestionSnapshot(content), "payments").filter(({ field }) => !authoredFields.has(field) && (field === "description" || (field !== "acceptanceCriteria" && content.detailFields.order.includes(field) && !content.detailFields.hidden.includes(field))));
		for (const suggestion of suggestions) {
			presented = updateProjectButterSuggestionAudit(presented, { id: PROJECT_BUTTER_SUGGESTION_AUDIT_ID, createdAtMs: acceptedAtMs ?? invokedAtMs - 1, label: suggestion.label, before: "", after: suggestedAuditValue(suggestion) }, content.currentUser, "accept");
		}
	}
	return {
		content: shouldAssign && projectedSession.prompt
			? appendProjectButterAudit({ ...presented, assignee: autoAssignTo }, { id: "merchant-assignment", createdAtMs: projectedSession.invokedAtMs ?? PROJECT_BUTTER_SESSION_EPOCH, label: "Assignee", before: "Unassigned", after: autoAssignTo.name, action: `automatically assigned this work item to ${autoAssignTo.name}` }, content.currentUser)
			: shouldAssign ? { ...presented, assignee: autoAssignTo } : presented,
		sessions: projectedSessions,
	};
}
