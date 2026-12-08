import type { CSSProperties } from "react";

import type { AgentListAgent, AgentListItem } from "@/components/blocks/agent-list";
import type { JiraIssueAgentAssignment } from "@/components/blocks/jira-issue/agent-activity-row-presentation";
import type { JiraIssueAgentSessionDragBinding } from "@/components/blocks/jira-issue/agent-session-drag";
import type { JiraIssuePullRequestItem } from "@/components/blocks/jira-issue/types";
import type { PullRequestCheck } from "@/components/blocks/pull-request/components/pull-request-checks-list";
import type { JiraListIssueType } from "@/components/blocks/jira-list/jira-list-types";

import type { ApproveTarget } from "./agent-session-approve";
import type { SessionCohort } from "./session-cohort";

/**
 * Who this session card is for.
 *
 * `owner` is the person who started the session and can act on it. `viewer` is
 * a teammate who can see the session and its state but cannot act on it.
 * `expired` is a cloud session past the 28-day history window: it can no
 * longer be resumed, so the row offers only a Delete menu and an expiry tooltip.
 */
export type AgentSessionRole = "owner" | "viewer" | "expired";

/**
 * An agent session rendered either detached from or attached to a work item.
 *
 * Starts from the Agent List row rendered by the shared `AgentListRow`
 * presenter instead of forking a parallel model. Consumers that already build
 * `AgentListItem` values (Pulse maps loose-work fixtures into them) need no
 * conversion step. `role` adds the session card's owner/viewer split.
 */
export type AgentSessionItem = AgentListItem & {
	role?: AgentSessionRole;
	pullRequests?: readonly JiraIssuePullRequestItem[];
	pullRequestChecks?: readonly PullRequestCheck[];
	/** Person with exclusive access to this session, when explicitly private. */
	privateTo?: string;
	/** Scripted activity labels for the owner's Working cloud-session byline. */
	workingLabels?: readonly string[];
};

/** Defaults to `owner` so existing payloads keep the more menu. */
export function getAgentSessionRole(item: AgentSessionItem): AgentSessionRole {
	return item.role ?? "owner";
}

export function getAgentSessionAttribution(item: Pick<AgentSessionItem, "invokedBy">) {
	return item.invokedBy;
}

/**
 * A work item a session can be linked to, as the menu needs to render it.
 *
 * Deliberately not `JiraKanbanCardData`: the picker shows a glyph, a key and a
 * summary, and the block should not learn the board's card model to do that.
 * Hosts project their own rows onto this shape.
 */
export interface AgentSessionWorkItemOption {
	readonly key: string;
	readonly summary: string;
	readonly issueType?: JiraListIssueType;
}

/**
 * What the viewer typed into the menu's Create new tab.
 *
 * Passed alongside the session so the host titles the new work item with the
 * viewer's words rather than the session's own title.
 */
export interface AgentSessionWorkItemDraft {
	readonly summary: string;
	readonly issueType: JiraListIssueType;
}

/**
 * Visible identity for an agent session.
 *
 * Session behavior still belongs to `item.agent`; the leading face belongs to
 * the invoker when one is recorded.
 */
export function toAgentSessionVisibleIdentity(item: AgentSessionItem): AgentListAgent {
	const invoker = getAgentSessionAttribution(item);
	if (invoker === undefined) {
		return item.agent;
	}

	return {
		avatarSrc: invoker.avatarSrc,
		kind: "person",
		name: invoker.name,
	};
}

/** Visual footprint and work-item relationship of each session. */
export type AgentSessionVariant = "large" | "medium-detached" | "medium-attached" | "small";

/**
 * Row shape for the large footprint.
 *
 * `unlinked` (the default) is the uncaptured-work row: a local session leads
 * with a 32px agent+human identity and an agent · PR · host · time byline (PR
 * omitted when none is linked); a cloud session stays title-led. `short` is
 * title-led for every host — the title on its own line over the same compact
 * byline without a pull request, with the agent and invoker as a horizontal avatar stack. `long`
 * drops the leading avatar, gives the title the full width, and spends the
 * reclaimed room on a fuller metadata line (agent mark, cycling tool call,
 * artifact, host, time) plus a trailing lifecycle label and icon. Progression
 * stays at the far right, not in the byline. Long rows have no hover flyout — highlight and trailing
 * controls only. Same data either way; the difference is how much of it the
 * surface has room to state.
 */
export type AgentSessionDensity = "unlinked" | "short" | "long" | "jira-for-you";

export const AGENT_SESSION_SIZE_PRESETS = {
	large: { className: "w-[720px] max-w-full", density: "long", lifecycleLabelPlacement: "trailing" },
	medium: { className: "w-[420px] max-w-full", density: "long", lifecycleLabelPlacement: "metadata" },
	small: { className: "w-[280px] max-w-full", density: "short", lifecycleLabelPlacement: "trailing" },
} as const;

export type AgentSessionSize = keyof typeof AGENT_SESSION_SIZE_PRESETS;

/**
 * Finder-style modifiers for a selection gesture.
 *
 * `additive` is Command on macOS and Control elsewhere. `range` is Shift.
 * Together they match file browsing: click replaces, Shift selects the
 * span from the anchor, Command toggles, Shift+Command unions the span.
 */
export interface AgentSessionSelectionGesture {
	readonly additive: boolean;
	readonly range: boolean;
}

/**
 * Per-row triage affordances, or `null` on a surface that has none.
 *
 * Mark and Approve fail independently: a captured row can still be marked
 * for archive, and Approve can exist without multi-select.
 */
export interface AgentSessionTriageRow {
	readonly approve: {
		readonly onApprove: () => void;
		readonly target: ApproveTarget;
	} | null;
	readonly drag: {
		readonly cohort: () => SessionCohort<AgentSessionItem>;
	} | null;
	readonly mark: {
		readonly isLead: boolean;
		readonly isMarked: boolean;
		readonly onActivate: (gesture: AgentSessionSelectionGesture) => void;
	} | null;
}

export interface AgentSessionProps {
	className?: string;
	style?: CSSProperties;
	/** Animate sibling position changes; the in-flow session column keeps filter changes instant. */
	animateLayout?: boolean;
	arrivalRowGapPx?: number;
	/** Card footprint. Defaults to the full large uncaptured-work card. */
	variant?: AgentSessionVariant;
	/** Standard card width and metadata layout for the default row variant. */
	size?: AgentSessionSize;
	/**
	 * Override the row layout for the default card variant. Use size for
	 * standard card dimensions.
	 */
	density?: AgentSessionDensity;
	/** Include the feature branch in long-density metadata. Hidden by default. */
	showBranch?: boolean;
	/** Owner activation for large local cards: continue in the agent, or invoke onView. */
	localSessionAction?: "continue" | "view";
	/** Sessions to render; defaults to relationship-appropriate built-in sample data. */
	items?: readonly AgentSessionItem[];
	/** Show the experimental Working indicator in short rows. In-flow columns opt in. */
	showWorkingSpinner?: boolean;
	/** Show the trailing lifecycle label beside its glyph. Large cards show both by default. */
	showLifecycleLabel?: boolean;
	/** Show the trailing lifecycle at all. Off leaves the slot to the hover more-actions button, e.g. for the viewer's own local sessions. */
	showLifecycle?: boolean;
	/** Animate the trailing status into or out of view on a card with a lifecycle label. */
	animateLifecycleVisibility?: boolean;
	/** Title-led rows can show lifecycle text beside the avatar stack. */
	lifecycleLabelPlacement?: "trailing" | "metadata";
	/**
	 * Wash each agent's accent behind its row on hover. `variant="large"` only.
	 * Opt-in per host, and independent of {@link glowStroke}.
	 */
	glowBloom?: boolean;
	/**
	 * Trace each agent's accent along its card edge on hover. `variant="large"`
	 * only. Opt-in per host, and independent of {@link glowBloom} — the two are
	 * separate layers so either can be judged on its own.
	 */
	glowStroke?: boolean;
	/** Ids whose card should read as captured (solid border, still hoverable). */
	capturedItemIds?: ReadonlySet<string>;
	/**
	 * Ids that arrived in the last sync and the viewer has not reviewed yet.
	 *
	 * Two things follow from membership, and they are deliberately separate. The
	 * card plays a one-shot arrival beat, which only lands if someone is looking;
	 * and it carries a persistent unreviewed mark, which is what survives a
	 * backgrounded tab, a collapsed column, and `prefers-reduced-motion`. The mark
	 * is the load-bearing half — the beat is garnish on top of it.
	 *
	 * Same shape as {@link capturedItemIds} on purpose: the host owns the
	 * watermark that decides when an id leaves the set, and the block just renders
	 * a boolean.
	 */
	newItemIds?: ReadonlySet<string>;
	/**
	 * Subset of {@link newItemIds} whose arrival beat has not played yet.
	 *
	 * Separate from the mark because the two have different lifetimes: the mark
	 * lasts until the watermark clears it, while the beat is one-shot per
	 * arrival. Anything that remounts a card — a host collapsing the surface and
	 * reopening it — would otherwise re-arm `initial` and replay a beat the
	 * viewer already saw. Defaults to `newItemIds`, which is correct for a host
	 * that never unmounts the list.
	 */
	arrivingItemIds?: ReadonlySet<string>;
	/** Column-owned subset whose lifecycle change is animating its status icon. */
	stateChangedItemIds?: ReadonlySet<string>;
	/** Revision keys keep a rapid second lifecycle change distinct from the first. */
	stateChangeVersions?: ReadonlyMap<string, number>;
	/** Called when a card's one-shot arrival beat reaches its visible resting state. */
	onArrivalComplete?: (itemId: string) => void;
	/** Called after the revised card's one-shot accent glow has finished. */
	onStateChangeComplete?: (itemId: string) => void;
	/** Called after the owner card plays its scripted Working labels once. */
	onWorkingActivityComplete?: (itemId: string) => void;
	/** Suggested Jira key for the untracked-work flyout. Defaults to `sessionDetails.issueKey`. */
	getSuggestedWorkItemKey?: (item: AgentSessionItem) => string | undefined;
	/**
	 * Several candidate keys for a session. The untracked-work flyout offers the
	 * first key; takes precedence over `getSuggestedWorkItemKey` when returned.
	 */
	getSuggestedWorkItemKeys?: (item: AgentSessionItem) => readonly string[] | undefined;
	/** Shows the untracked-work flyout rationale and actions below the card body. Defaults to true. */
	showUntrackedWorkFooter?: boolean;
	/** Links a session to a suggested work item. Receives the flyout's offered key. */
	onLinkWorkItem?: (item: AgentSessionItem, workItemKey?: string) => void;
	/** Creates a work item from a session. Omit to expose an unavailable Create action. */
	onCreateWorkItem?: (item: AgentSessionItem) => void;
	/**
	 * Creates a work item the viewer named in the menu's Create new tab.
	 *
	 * Deliberately separate from {@link AgentSessionProps.onCreateWorkItem}: the
	 * board's drag-to-create path already spends that callback's second argument
	 * on a column title, and one field carrying two different second arguments is
	 * how a type stops describing anything. Omit to disable the Create new tab.
	 */
	onCreateWorkItemFromDraft?: (item: AgentSessionItem, draft: AgentSessionWorkItemDraft) => void;
	/**
	 * Work items the menu's Link work item submenu offers. Supplied by the host so
	 * the list is the board the viewer is looking at, not a fixture. An empty or
	 * omitted list leaves the Link to existing tab in its empty state.
	 */
	workItemOptions?: readonly AgentSessionWorkItemOption[];
	/**
	 * Shows the Link work item row in the session's more menu. Defaults to true.
	 * This affects only that manual menu path; other linking capabilities remain wired.
	 */
	showLinkWorkItemMenuItem?: boolean;
	/** Owner controls for the My session prototype, using the shared more menu. */
	moreMenuVariant?: "default" | "owner" | "session-picker";
	/**
	 * Add-as-subtask action behind the untracked-work flyout menu. Omit to expose
	 * the menu option as unavailable.
	 */
	onSubtasks?: (item: AgentSessionItem) => void;
	/** Archives a session from the untracked-work flyout. Omit to expose the action as unavailable. */
	onArchiveSession?: (item: AgentSessionItem) => void;
	/** Overrides the shell command the menu's Terminal row copies. */
	getResumeCommand?: (item: AgentSessionItem) => string | undefined;
	/**
	 * Whether a session can be resumed. Rows that answer `false` disable the
	 * menu's Terminal row instead of copying a command the host cannot honour.
	 * Defaults to resumable.
	 */
	isResumable?: (item: AgentSessionItem) => boolean;
	/** Called after the menu's Terminal row copies the resume command. */
	onCopyResume?: (item: AgentSessionItem) => void;
	/**
	 * Reopens a local session in its own agent, behind the menu's "Continue in"
	 * group. Omit to render that row disabled.
	 */
	onContinueInAgent?: (item: AgentSessionItem) => void;
	/**
	 * Reserved. The more menu does not offer Unlink; this callback is unused.
	 */
	onUnlinkSession?: (item: AgentSessionItem) => void;
	/** Renames a cloud session. Omit to render the menu's Rename row disabled. */
	onRenameSession?: (item: AgentSessionItem) => void;
	/** Deletes a cloud session record. Omit to render the menu's Delete row disabled. */
	onDeleteSession?: (item: AgentSessionItem) => void;
	/**
	 * Archive / Unarchive capability behind the menu's dismiss row. Omit to render
	 * that row disabled. The column supplies it so Dismiss removes the card and
	 * Unarchive restores it.
	 */
	onToggleVisibility?: (item: AgentSessionItem) => void;
	/**
	 * Copy for the menu's dismiss row. Defaults to Dismiss. The column passes
	 * Unarchive when the list is the hidden-work view, where the same capability
	 * restores rather than hides.
	 */
	visibilityLabel?: string;
	/** Called when a card body is activated. */
	onView?: (item: AgentSessionItem) => void;
	/** Allow a team viewer to open the session in a read-only surface. */
	allowViewerView?: boolean;
	/**
	 * Id of the session whose card is selected. Omit to let the list own a
	 * single-select toggle; pass `null` to control an empty selection.
	 *
	 * Distinct from {@link AgentSessionProps.rowTriage} marks. Clear must
	 * not touch this field.
	 */
	selectedItemId?: string | null;
	/**
	 * Column-built triage bindings per session id.
	 *
	 * Not merged into {@link selectedItemId}. That field plus `onView` is
	 * the board spotlight. Marks are a different relation.
	 */
	rowTriage?: ReadonlyMap<string, AgentSessionTriageRow>;
	/** Called when the viewer selects or deselects a card. */
	onSelectedItemIdChange?: (itemId: string | null) => void;
	/**
	 * Assignment menu for `medium-attached` rows. The Assign agent footer
	 * renders only when `onAssignedAgentIdsChange` is supplied.
	 */
	assignment?: JiraIssueAgentAssignment;
	/** Opt-in: makes large untracked and medium-detached sessions draggable onto work items. */
	sessionDrag?: JiraIssueAgentSessionDragBinding;
	draggingIds?: ReadonlySet<string>;
	/** Work item key for the detached link tooltip (`Link to KEY`). */
	issueKey?: string;
	/**
	 * Pointer hover on a session row. `null` when the pointer leaves.
	 */
	onItemHover?: (item: AgentSessionItem | null) => void;
	/**
	 * Id of the session row to light while the pointer sits somewhere else.
	 *
	 * The board pairs this with {@link onItemHover}: the Untracked work column
	 * reports the session under the pointer, and every proximity row carrying the
	 * same id lights up beside its work item. Distinct from
	 * {@link selectedItemId}, which is a committed choice; this is a transient
	 * preview of a relationship the viewer has not acted on yet. The same
	 * relationship can be previewed in either direction.
	 */
	highlightedItemId?: string | null;
	/**
	 * When `onView` is set, non-coding rows for which this returns false omit the
	 * body action. Coding agent rows ignore this permission check but still require
	 * `onView` before their body becomes interactive. Defaults to every row.
	 */
	canViewItem?: (item: AgentSessionItem) => boolean;
}
