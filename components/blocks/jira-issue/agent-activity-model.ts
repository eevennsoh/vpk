export type JiraIssueActiveAgentState = "working" | "awaiting-input" | "ready-for-review";

export const JIRA_ISSUE_ACTIVE_AGENT_STATE_LABEL: Readonly<Record<JiraIssueActiveAgentState, string>> = {
	"awaiting-input": "Needs input",
	"ready-for-review": "Ready for review",
	working: "Working",
};

/**
 * States that wait on a person. They share the Needs input treatment (blue
 * information dot, no shimmer) and differ only in their label.
 */
export function isJiraIssueAgentWaitingOnPerson(state: JiraIssueActiveAgentState | "completed"): boolean {
	return state === "awaiting-input" || state === "ready-for-review";
}

type RelatedAgentActivityMode = "none" | JiraIssueActiveAgentState | "completed";

/**
 * Unlinked-but-related sessions keep the grey agent-activity backdrop.
 * JiraIssue lights that shell from `working` with an empty chin — the same
 * contract the experimental Unlink fixture uses — without inventing a chin row.
 */
export function resolveRelatedJiraIssueAgentActivityMode(
	mode: RelatedAgentActivityMode | undefined,
	hasRelatedSessions: boolean,
): RelatedAgentActivityMode | undefined {
	if (hasRelatedSessions && (mode === "none" || mode === undefined)) {
		return "working";
	}
	return mode;
}

/**
 * `merged` collapses every active agent into one prioritized chin row
 * (`Working`). `split` gives each active agent its own row.
 */
export type JiraIssueAgentActivityLayout = "merged" | "split";

interface JiraIssueAgentActivitySummaryInput {
	state: JiraIssueActiveAgentState | "completed";
	/** Outcome copy for a completed run; `"Failed"` marks a failed run. */
	label?: string;
}

interface JiraIssueAgentActivityRowInput extends JiraIssueAgentActivitySummaryInput {
	id: string;
	role?: string;
}

export function getJiraIssueVisibleActivities<TActivity extends { role?: string }>(activities: readonly TActivity[]): readonly TActivity[] {
	const personal = activities.filter((activity) => activity.role !== "viewer");
	return personal.length > 0 ? personal : activities;
}

export interface JiraIssueAgentActivityRowGroup<TActivity> {
	activities: readonly TActivity[];
	key: string;
}

export interface JiraIssueAgentActivitySummary {
	activityCount: number;
	featuredActivityIndex: number | null;
	label: string;
	priorityCount: number;
	priorityState: JiraIssueActiveAgentState;
}

export function summarizeJiraIssueAgentActivities(
	activities: readonly JiraIssueAgentActivitySummaryInput[],
): JiraIssueAgentActivitySummary {
	const activeActivities = activities
		.map((activity, index) => ({ activity, index }))
		.filter(({ activity }) => activity.state !== "completed");
	if (activeActivities.length === 0) {
		const completedActivities = activities
			.map((activity, index) => ({ activity, index }))
			.filter(({ activity }) => activity.state === "completed");
		// A failure anywhere in the group decides its status, whatever the input order.
		const failed = completedActivities.find(({ activity }) => activity.label === "Failed");
		const featured = failed ?? completedActivities[0];

		return {
			activityCount: completedActivities.length,
			featuredActivityIndex: featured === undefined ? null : featured.index,
			label: failed === undefined ? "Complete" : "Failed",
			priorityCount: completedActivities.length,
			priorityState: "working",
		};
	}
	// A question blocks the agent, so it outranks output waiting on review;
	// both outrank plain work.
	const awaitingInputActivities = activeActivities.filter(({ activity }) => activity.state === "awaiting-input");
	const readyForReviewActivities = activeActivities.filter(({ activity }) => activity.state === "ready-for-review");
	const priorityState: JiraIssueActiveAgentState = awaitingInputActivities.length > 0
		? "awaiting-input"
		: readyForReviewActivities.length > 0
			? "ready-for-review"
			: "working";
	const priorityActivities = priorityState === "awaiting-input"
		? awaitingInputActivities
		: priorityState === "ready-for-review"
			? readyForReviewActivities
			: activeActivities;
	const priorityCount = priorityActivities.length;
	const featuredActivityIndex = activeActivities.length === 1
		? activeActivities[0]?.index ?? null
		: priorityState !== "working" && priorityActivities.length === 1
			? priorityActivities[0]?.index ?? null
			: null;
	const label = JIRA_ISSUE_ACTIVE_AGENT_STATE_LABEL[priorityState];

	return {
		activityCount: activeActivities.length,
		featuredActivityIndex,
		label,
		priorityCount,
		priorityState,
	};
}

/**
 * Resolves the chin rows to render. Completed activities never join an active
 * row. A merged chin keeps its row as the displayed status changes. Board
 * transfers key it by session IDs so a moved row clears at the source.
 */
export function groupJiraIssueAgentActivityRows<TActivity extends JiraIssueAgentActivityRowInput>(
	activities: readonly TActivity[],
	layout: JiraIssueAgentActivityLayout,
	keyMergedBySession = false,
): readonly JiraIssueAgentActivityRowGroup<TActivity>[] {
	const activeActivities = activities.filter((activity) => activity.state !== "completed");
	const rowActivities = activeActivities.length > 0 ? activeActivities : activities;
	if (layout === "split") {
		return rowActivities.map((activity) => ({ activities: [activity], key: activity.id }));
	}
	if (rowActivities.length === 0) return [];

	const key = keyMergedBySession
		? getJiraIssueVisibleActivities(rowActivities).map((activity) => activity.id).join("|")
		: "merged";
	return [{ activities: rowActivities, key }];
}
