import type { ComponentProps, ReactNode, RefObject } from "react";

import type {
	AgentAssignmentAgent,
	AgentAssignmentStatusKind,
} from "@/components/blocks/agent-assignment";
import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import type { JiraIssuePriority, JiraIssueTag } from "@/components/blocks/jira-issue";
import type { JiraIssuePullRequestItem } from "@/components/blocks/jira-issue/types";
import type { AvatarProps, AvatarUnassignedKind } from "@/components/ui/avatar";
import type { ThirdPartyLogoName } from "@/components/ui/data/logo-third-party-data";
import type { Lozenge } from "@/components/ui/lozenge";
import type { JiraListVariant } from "@/components/blocks/jira-list/jira-list-appearance";

export type JiraListPriority = JiraIssuePriority;
export type JiraListTag = JiraIssueTag;
export type JiraListIssueType = "epic" | "task" | "story" | "subtask" | "bug";
export const JIRA_CREATABLE_ISSUE_TYPES = ["story", "epic", "bug", "task"] as const satisfies readonly JiraListIssueType[];
export type JiraListBaseColumnId =
	| "work"
	| "status"
	| "assignee"
	| "agentSessions"
	| "pullRequest"
	| "goals"
	| "priority"
	| "storyPoints"
	| "labels"
	| "dueDate"
	| "contributors";
export type JiraListColumnAnchorId = JiraListBaseColumnId | string;
export type JiraListInsertionPosition = "before" | "after";

export interface JiraListInsertion {
	insertAtIndex: number;
	position: JiraListInsertionPosition;
	relativeToIssueKey: string;
}

export interface JiraListPerson {
	id: string;
	name: string;
	avatarSrc?: string;
	avatarShape?: NonNullable<AvatarProps["shape"]>;
	avatarUnassignedKind?: AvatarUnassignedKind;
}

export interface JiraListGoal {
	text: string;
	emphasis?: "default" | "warning";
}

export interface JiraListAssignedAgent extends Pick<AgentAssignmentAgent, "host" | "invokedBy" | "privateTo" | "role"> {
	id: string;
	sessionTitle?: string;
	timeLabel?: string;
	name: string;
	byline?: string;
	avatarSrc?: string;
	brandName?: ThirdPartyLogoName;
	statusKind?: AgentAssignmentStatusKind;
	statusLabel: string;
}

export interface JiraListRowData {
	issueKey: string;
	summary: string;
	issueType: JiraListIssueType;
	priority: JiraListPriority;
	status: string;
	statusVariant?: ComponentProps<typeof Lozenge>["variant"];
	parentIssueKey?: string;
	storyPoints?: number;
	indentLevel?: number;
	hasChildren?: boolean;
	isExpanded?: boolean;
	assignee?: JiraListPerson;
	agentSessions?: readonly JiraListAssignedAgent[];
	pullRequests?: readonly JiraIssuePullRequestItem[];
	goals?: readonly JiraListGoal[];
	labels?: readonly JiraListTag[];
	dueDate?: string;
	contributors?: readonly JiraListPerson[];
}

export interface JiraListStatusOption {
	status: string;
	statusVariant?: ComponentProps<typeof Lozenge>["variant"];
}

export interface JiraListExtraColumn {
	id: string;
	label: string;
	afterColumnId: JiraListColumnAnchorId;
	valuesByIssueKey?: Readonly<Record<string, string>>;
	widthClassName?: string;
}

export interface JiraListDraftWorkItem {
	afterIssueKey?: string;
	createdIssueKeys?: readonly string[];
	assignee?: JiraListPerson;
	dueDate?: string;
	insertAtIndex: number | null;
	issueKeyLabel?: string;
	issueType?: JiraListIssueType;
	parentIssueKey?: string;
	summary: string;
}

export type JiraListAgentSessionDropIntent =
	| { kind: "none" }
	| { kind: "attach"; issueKey: string }
	| { kind: "create"; insertion: JiraListInsertion };

/**
 * Rows to acknowledge with a one-shot background flash, plus the drop that
 * asked for it. Sessions dropped into the list create or join rows without
 * selecting them, so the flash is the only thing that points at the result.
 */
export interface JiraListRowFlash {
	readonly issueKeys: readonly string[];
	readonly color?: string;
	readonly variant?: "sweep";
	/** Bumped once per drop, so a repeat drop replays the acknowledgement. */
	readonly token: number;
}

export interface JiraListProps {
	rows: readonly JiraListRowData[];
	groupHeaders?: ReadonlyMap<string, readonly import("./jira-list-grouping").JiraListGroupHeading[]>;
	trailingGroupHeaders?: readonly import("./jira-list-grouping").JiraListGroupHeading[];
	showPullRequests?: boolean;
	showColumnInsertion?: boolean;
	addAgentLabel?: string;
	activeIssueKey?: string;
	ariaLabel?: string;
	variant?: JiraListVariant;
	className?: string;
	createLabel?: string;
	footerCountAlignment?: "center" | "end";
	hideStickyFooter?: boolean;
	totalCountLabel?: string;
	visibleCount?: number;
	selectedIssueKeys?: ReadonlySet<string>;
	copiedIssueKey?: string | null;
	draftWorkItem?: JiraListDraftWorkItem | null;
	extraColumns?: readonly JiraListExtraColumn[];
	agentCatalog?: readonly AgentSelectorAgent[];
	statusOptions?: readonly JiraListStatusOption[];
	onAssignedAgentIdsChange?: (issueKey: string, agentIds: readonly string[]) => void;
	onAssignedAgentSelect?: (issueKey: string, agent: JiraListAssignedAgent) => void;
	onAgentAssign?: (issueKey: string, agent: AgentSelectorAgent) => void;
	/** Creates a work item. Omit to remove Create controls from the list. */
	onCreate?: (insertion?: JiraListInsertion) => void;
	onCopyLink?: (row: JiraListRowData) => void;
	/** Updates a work item's due date as a local calendar date (YYYY-MM-DD). */
	onDueDateChange?: (issueKey: string, dueDate: string | undefined) => void;
	onDraftWorkItemCancel?: () => void;
	onDraftWorkItemAssigneeChange?: (assignee: JiraListPerson | undefined) => void;
	onDraftWorkItemDueDateChange?: (dueDate: string | undefined) => void;
	onDraftWorkItemIssueTypeChange?: (issueType: JiraListIssueType) => void;
	onDraftWorkItemParentChange?: (parentIssueKey: string | undefined) => void;
	onDraftWorkItemSubmit?: () => void;
	onDraftWorkItemSummaryChange?: (summary: string) => void;
	onIssueClick?: (row: JiraListRowData) => void;
	/** Activates an issue key. Omit to render issue keys as plain text. */
	onIssueKeyClick?: (row: JiraListRowData) => void;
	onMoveRow?: (issueKey: string, targetIndex: number) => void;
	/** Refreshes the list. Omit to remove the footer refresh action. */
	onRefresh?: () => void;
	onSelectAllRows?: (checked: boolean) => void;
	onSelectRow?: (issueKey: string, checked: boolean) => void;
	onStatusChange?: (issueKey: string, status: JiraListStatusOption) => void;
	onSummaryChange?: (issueKey: string, summary: string) => void;
	summaryActionLayout?: "reserved" | "on-demand";
	onStoryPointsChange?: (issueKey: string, points: number | undefined) => void;
	renderAgentSessions?: (row: JiraListRowData) => ReactNode;
	onToggleExpand?: (issueKey: string) => void;
	hierarchyExpansion?: {
		allExpanded: boolean;
		disabled: boolean;
		onToggleAll: () => void;
	};
	agentSessionDropIntent?: JiraListAgentSessionDropIntent;
	/** One-shot acknowledgement for rows a dropped session created or joined. */
	rowFlash?: JiraListRowFlash;
	/**
	 * Scroll room after the table, used when a docked trailing surface overlaps
	 * the list viewport.
	 */
	scrollEndInset?: number;
	trailingOverlayRef?: RefObject<HTMLElement | null>;
	onTrailingContentUnderlapChange?: (hasUnderlap: boolean) => void;
}
