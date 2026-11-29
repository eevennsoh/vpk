import type { JiraIssueAgentActivity } from "@/components/blocks/jira-issue";
import type { JiraKanbanCardData, JiraKanbanColumnData } from "@/components/blocks/jira-kanban";
import type { JgpAgentChatScenario } from "@/components/projects/jira-golden-journey-v1/data/agent-chat-data";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { PROJECT_BUTTER_JOURNEY_PULL_REQUEST, projectButterDevelopmentChecks } from "../../../blocks/jira-work-item/project-butter/development-journey-model.ts";
import { BUTTER_PAY_CURRENT_USER } from "./current-user.ts";

export type MerchantJourneyPhase = "invoke" | "starting" | "working" | "pr" | "failed" | "fixing" | "passed" | "merged";

export function workItemChatSnapshot(session: ProjectButterSessionItem, summary: string): JgpAgentChatScenario["recordedSession"] {
	if (session.state !== "running" || session.message !== `Ready to work on ${summary}.`) return undefined;
	const id = session.id;
	const thinkingMessageId = `${id}-thinking`;
	const timestamp = "2026-11-12T00:00:00.000Z";
	const prompt = session.prompt?.trim();
	return {
		thinkingMessageId,
		messages: [
			...(prompt && prompt.toLowerCase() !== `@${session.agent.name}`.toLowerCase() ? [{ id: `${id}-user`, role: "user" as const, parts: [{ type: "text" as const, text: prompt, state: "done" as const }] }] : []),
			{ id: `${id}-update`, role: "assistant", parts: [{ type: "text", text: `I’m reviewing the context for ${summary}. I’ll check the requirements and related work before getting started.`, state: "done" }] },
			{ id: thinkingMessageId, role: "assistant", parts: [
				{ type: "data-thinking-status", data: { label: "Working", content: "Checking the requirements and related work.", toolCallId: `${id}-check`, activity: "data", source: "fallback", timestamp } },
				{ type: "data-thinking-event", id: `${id}-read-start`, data: { eventId: `${id}-read-start`, phase: "start", toolName: "jira.read_work_item_context", label: "Reading the work item and linked context", toolCallId: `${id}-read`, timestamp } },
				{ type: "data-thinking-event", id: `${id}-read-result`, data: { eventId: `${id}-read-result`, phase: "result", toolName: "jira.read_work_item_context", label: "Reading the work item and linked context", toolCallId: `${id}-read`, outputPreview: "Reviewed the work item and linked context.", timestamp } },
				{ type: "data-thinking-event", id: `${id}-check-start`, data: { eventId: `${id}-check-start`, phase: "start", toolName: "workspace.review_files", label: "Checking the requirements and related work", toolCallId: `${id}-check`, timestamp } },
			] },
		],
	};
}

export function merchantJourneyChatSnapshot(activity: JiraIssueAgentActivity): NonNullable<JgpAgentChatScenario["recordedSession"]> {
	const thinkingMessageId = `${activity.id}-thinking`;
	const request = activity.prompt?.trim();
	const prompt = request && request.toLowerCase() !== `@${activity.name}`.toLowerCase()
		? request
		: "Improve the Payments SDK v2 merchant onboarding journey, from setup to a first sandbox payment.";
	const timestamp = "2026-11-12T00:00:00.000Z";
	return {
		thinkingMessageId,
		messages: [
			{ id: `${activity.id}-user`, role: "user", parts: [{ type: "text", text: prompt, state: "done" }] },
			{ id: `${activity.id}-update`, role: "assistant", parts: [{ type: "text", text: "I’m mapping the onboarding path against the v2 sandbox. I’ll cover credentials, the first test payment, and the steps merchants need before moving to production.", state: "done" }] },
			{ id: thinkingMessageId, role: "assistant", parts: [
				{ type: "data-thinking-status", data: { label: "Working", content: "Checking the sandbox quickstart and payment flow for gaps.", toolCallId: `${activity.id}-check`, activity: "data", source: "fallback", timestamp } },
				{ type: "data-thinking-event", id: `${activity.id}-read-start`, data: { eventId: `${activity.id}-read-start`, phase: "start", toolName: "jira.read_work_item_context", label: "Reading the work item and linked context", toolCallId: `${activity.id}-read`, timestamp } },
				{ type: "data-thinking-event", id: `${activity.id}-read-result`, data: { eventId: `${activity.id}-read-result`, phase: "result", toolName: "jira.read_work_item_context", label: "Reading the work item and linked context", toolCallId: `${activity.id}-read`, outputPreview: "Reviewed the onboarding requirements and sandbox acceptance criteria.", timestamp } },
				{ type: "data-thinking-event", id: `${activity.id}-check-start`, data: { eventId: `${activity.id}-check-start`, phase: "start", toolName: "workspace.review_files", label: "Checking the sandbox quickstart", toolCallId: `${activity.id}-check`, timestamp } },
			] },
		],
	};
}

type JourneyActivity = JiraIssueAgentActivity & {
	merchantJourneyCreated?: true;
};

type JourneyCard = JiraKanbanCardData & {
	merchantJourneyBaseline?: Pick<JiraKanbanCardData, "assignee" | "avatarSrc" | "status" | "pullRequestNumber" | "pullRequestPreview" | "pullRequestStatus"> & {
		generatedAssignee?: JiraKanbanCardData["assignee"];
	};
};

const PR_PREVIEW = {
	title: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.title,
	href: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.href,
	author: { name: BUTTER_PAY_CURRENT_USER.name, avatarUrl: BUTTER_PAY_CURRENT_USER.avatarSrc, assistedBy: { name: "Claude", brandName: "claude" } },
	repository: "payments-platform/payments",
	branch: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.branch,
	targetBranch: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.targetBranch,
	additions: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.additions,
	deletions: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.deletions,
	filesChanged: PROJECT_BUTTER_JOURNEY_PULL_REQUEST.filesChanged,
	relativeTime: "Just now",
} as const;

export function createMerchantJourneyAgentActivity(sessionId: string): JourneyActivity {
	return {
		id: sessionId,
		name: "Claude",
		avatarSrc: "/illustration/agent-lanyard/claude.svg",
		agentBrandName: "claude",
		label: "Working",
		sessionTitle: "Improve merchant onboarding",
		state: "working",
		host: "cloud",
		timeLabel: "Just now",
		invokedBy: { name: BUTTER_PAY_CURRENT_USER.name, avatarSrc: BUTTER_PAY_CURRENT_USER.avatarSrc },
		merchantJourneyCreated: true,
	};
}

export function projectMerchantJourneyActivities(activities: readonly JourneyActivity[] | undefined, phase: MerchantJourneyPhase, session?: string | JiraIssueAgentActivity): readonly JourneyActivity[] | undefined {
	const beforeWork = phase === "invoke";
	const sessionId = typeof session === "string" ? session : session?.id;
	if (beforeWork) return activities?.filter((activity) => !activity.merchantJourneyCreated && activity.id !== sessionId);
	if (!sessionId) return activities;
	const existing = activities?.find((activity) => activity.id === sessionId);
	const source: JourneyActivity | undefined = existing ?? (typeof session === "string" ? createMerchantJourneyAgentActivity(sessionId) : session);
	if (!source) return activities;
	const projected: JourneyActivity = {
		...source,
		stateTransition: "agent-session",
		state: phase === "merged" ? "completed" : "working",
		...(source.merchantJourneyCreated ? { label: phase === "merged" ? "Complete" : "Working" } : {}),
	};
	return existing
		? activities?.map((activity) => activity.id === sessionId ? projected : activity)
		: [...(activities ?? []), projected];
}

export function merchantJourneyAuthoredCard(card: JiraKanbanCardData): JiraKanbanCardData {
	const journeyCard: JourneyCard = card;
	const baseline = journeyCard.merchantJourneyBaseline;
	if (!baseline) return card;
	const generatedAssignee = baseline.generatedAssignee && card.assignee === baseline.generatedAssignee;
	return {
		...card,
		status: baseline.status,
		assignee: generatedAssignee ? baseline.assignee : card.assignee,
		avatarSrc: generatedAssignee && card.avatarSrc === baseline.generatedAssignee?.avatarSrc ? baseline.avatarSrc : card.avatarSrc,
	};
}

function projectCard(card: JourneyCard, phase: MerchantJourneyPhase, session?: string | JiraIssueAgentActivity, deferCompletion = false): JourneyCard {
	const beforeWork = phase === "invoke";
	const { merchantJourneyBaseline, ...authored } = card;
	const assignCurrentUser = !beforeWork && !merchantJourneyBaseline && !card.assignee;
	const baseline = merchantJourneyBaseline ?? {
		assignee: card.assignee,
		avatarSrc: card.avatarSrc,
		status: card.status ?? "To do",
		generatedAssignee: assignCurrentUser ? BUTTER_PAY_CURRENT_USER : undefined,
		pullRequestNumber: card.pullRequestNumber === PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number ? undefined : card.pullRequestNumber,
		pullRequestPreview: card.pullRequestNumber === PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number ? undefined : card.pullRequestPreview,
		pullRequestStatus: card.pullRequestNumber === PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number ? undefined : card.pullRequestStatus,
	};
	const hasPullRequest = phase === "pr" || phase === "failed" || phase === "fixing" || phase === "passed" || phase === "merged";
	const restorePullRequest = card.pullRequestNumber === PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number;
	const authoredCard = merchantJourneyAuthoredCard(card);
	const journeySession = session ?? card.agentActivities?.find((item) => "merchantJourneyCreated" in item && item.merchantJourneyCreated === true)?.id ?? (phase === "merged" ? "PAY-999:merchant-journey" : undefined);
	const sessionId = typeof journeySession === "string" ? journeySession : journeySession?.id;
	// While the merged card flies to Done the agent keeps working; it completes once the card lands.
	const activities = projectMerchantJourneyActivities(card.agentActivities, phase === "merged" && deferCompletion ? "passed" : phase, journeySession);
	const activity = activities?.find((item) => item.id === sessionId);
	const otherRuns = (card.agentDoneRuns ?? []).filter((run) => run.id !== sessionId);
	const completedRun = phase === "merged" && !deferCompletion && activity ? {
		id: activity.id,
		stateTransition: activity.stateTransition,
		summary: activity.sessionTitle ?? activity.label,
		agentName: activity.name,
		agentAvatarSrc: activity.avatarSrc,
		agentBrandName: activity.agentBrandName,
		host: activity.host,
		invokedBy: activity.invokedBy,
		issueKey: card.code,
		issueSummary: card.title,
		state: "done" as const,
	} : undefined;
	return {
		...authored,
		...(!beforeWork ? { merchantJourneyBaseline: baseline } : {}),
		status: phase === "merged" ? "Done" : beforeWork || phase === "starting" ? "To do" : "In progress",
		assignee: beforeWork ? authoredCard.assignee : assignCurrentUser ? BUTTER_PAY_CURRENT_USER : card.assignee,
		avatarSrc: beforeWork ? authoredCard.avatarSrc : assignCurrentUser ? BUTTER_PAY_CURRENT_USER.avatarSrc : card.avatarSrc,
		animatePullRequestOnMount: phase === "pr",
		pullRequestNumber: hasPullRequest ? PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number : restorePullRequest ? baseline.pullRequestNumber : card.pullRequestNumber,
		pullRequestPreview: hasPullRequest ? { ...PR_PREVIEW, checks: projectButterDevelopmentChecks(phase) } : restorePullRequest ? baseline.pullRequestPreview : card.pullRequestPreview,
		pullRequestStatus: hasPullRequest ? (phase === "merged" ? "merged" : phase === "failed" ? "failed" : "open") : restorePullRequest ? baseline.pullRequestStatus : card.pullRequestStatus,
		agentActivities: activities,
		agentDoneRuns: completedRun ? [...otherRuns, completedRun] : otherRuns.length ? otherRuns : undefined,
	};
}

/**
 * Board columns after jumping to a journey step, or null when the step replays its move.
 * Only In progress (1) and Done (4) replay; Invoke, Open PR and Fix PR land the card in place
 * so its new column and the cards it leaves or joins snap instead of sliding under the opening work item.
 */
export function merchantJourneyJumpColumns(columns: readonly JiraKanbanColumnData[], step: number, session: JiraIssueAgentActivity | undefined): JiraKanbanColumnData[] | null {
	const phase = step === 0 && !session ? undefined : ({ 0: "invoke", 2: "working", 3: "failed" } as const)[step as 0 | 2 | 3];
	return phase ? applyMerchantJourneyToBoard(columns, phase, session ?? "PAY-999:merchant-journey") : null;
}

/** Project journey-owned fields in either direction while retaining authored data. */
export function applyMerchantJourneyToBoard(columns: readonly JiraKanbanColumnData[], phase: MerchantJourneyPhase, session?: string | JiraIssueAgentActivity, deferCompletion = false): JiraKanbanColumnData[] {
	const source = columns.find((column) => column.cards.some((card) => card.code === "PAY-999"));
	const card = source?.cards.find((item) => item.code === "PAY-999");
	if (!source || !card) return [...columns];
	const destination = phase === "merged" ? "Done" : phase === "invoke" || phase === "starting" ? "To do" : "In progress";
	if (!columns.some((column) => column.title === destination)) return [...columns];
	const updated = projectCard(card, phase, session, deferCompletion);
	return columns.map((column) => {
		if (source.title === destination && column === source) return { ...column, cards: column.cards.map((item) => item.code === card.code ? updated : item) };
		if (column === source) { const cards = column.cards.filter((item) => item.code !== card.code); return { ...column, cards, count: cards.length }; }
		if (column.title === destination) { const cards = [updated, ...column.cards]; return { ...column, cards, count: cards.length }; }
		return column;
	});
}
