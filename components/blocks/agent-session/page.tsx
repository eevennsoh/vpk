"use client";

import { useCallback, useMemo, useReducer, useState } from "react";

import { type AgentAssignmentAgent } from "@/components/blocks/agent-assignment";
import {
	DEMO_USED_AGENT_IDS,
	getAgentAssignmentDemoAssignedAgents,
} from "@/components/blocks/agent-assignment/demo-assigned-agents";
import {
	NO_SELECTION_MARKS,
	reduceSelectionMarks,
	resolveVisibleLeadId,
} from "@/components/blocks/agent-session-column/untracked-selection";
import type { JiraIssueAgentSessionDragState } from "@/components/blocks/jira-issue/agent-session-drag";
import {
	DEFAULT_PINNED_SPACE_AGENT_IDS,
	WORK_ITEM_PINNED_ITEMS_LABEL,
} from "@/components/blocks/jira-work-item/lib/work-item-picker-options";
import { cn } from "@/lib/utils";

import {
	AGENT_SESSION_ATTACHED_FINISHED_ITEMS,
	AGENT_SESSION_ATTACHED_ITEMS,
	AGENT_SESSION_CLOUD_ITEMS,
	AGENT_SESSION_ITEMS,
	AGENT_SESSION_ATTACHED_MULTI_WORKING_ITEMS,
	AGENT_SESSION_ATTACHED_NEEDS_INPUT_ITEMS,
	AGENT_SESSION_ATTACHED_READY_FOR_REVIEW_ITEMS,
	AGENT_SESSION_ATTACHED_WORKING_ITEMS,
	AgentSession,
	type AgentSessionDensity,
	type AgentSessionItem,
	type AgentSessionRole,
	type AgentSessionSelectionGesture,
	type AgentSessionSize,
	type AgentSessionTriageRow,
	type AgentSessionVariant,
} from "./index";
import { AGENT_SESSION_SIZE_PRESETS } from "./agent-session-types";
import { selectDragCohort } from "./session-cohort";

// One card is the whole story for the short local row — a second only repeats
// the same states. The cloud list keeps three so the lifecycle indicators
// (working, needs input, complete) can be compared side by side.
const AGENT_SESSION_DEMO_ITEMS = AGENT_SESSION_ITEMS.slice(0, 1);
const AGENT_SESSION_ATTACHED_STATES = [
	{ items: AGENT_SESSION_ATTACHED_WORKING_ITEMS, label: "1 agent working" },
	{ items: AGENT_SESSION_ATTACHED_MULTI_WORKING_ITEMS, label: "1–n agents working" },
	{ items: AGENT_SESSION_ATTACHED_NEEDS_INPUT_ITEMS, label: "Needs input" },
	{ items: AGENT_SESSION_ATTACHED_READY_FOR_REVIEW_ITEMS, label: "Ready for review" },
	{ items: AGENT_SESSION_ATTACHED_FINISHED_ITEMS, label: "Complete" },
] as const;

const AGENT_SESSION_ROLES = ["owner", "viewer"] as const satisfies readonly AgentSessionRole[];

function sessionRoleLabel(role: AgentSessionRole): string {
	switch (role) {
		case "owner":
			return "Owner";
		case "viewer":
			return "Viewer";
		case "expired":
			return "Expired";
		default: {
			const exhaustiveRole: never = role;
			return exhaustiveRole;
		}
	}
}

function withSessionRole(
	items: readonly AgentSessionItem[],
	role: AgentSessionRole,
	answeredSessionIds?: ReadonlySet<string>,
): readonly AgentSessionItem[] {
	return items.map((item) => ({ ...item, role, ...(answeredSessionIds?.has(item.id) ? { state: "running" as const } : {}) }));
}

const NO_DRAGGING_IDS: ReadonlySet<string> = new Set<string>();
/** Every non-drag example passes no rows, so the hook builds nothing. */
const NO_TRIAGE_ITEMS: readonly AgentSessionItem[] = [];
const NO_TRIAGE_ROWS: ReadonlyMap<string, AgentSessionTriageRow> = new Map();

/**
 * Finder-style marks for the drag example, driven by the same reducer the
 * Agent Session Column and the Jira Linking demo use. A plain click marks a
 * row, Command-click adds another, Shift-click takes the span — and a drag
 * that starts on a marked row carries the whole cohort as one stacked chip.
 */
function useDemoSessionMarks(
	items: readonly AgentSessionItem[],
): ReadonlyMap<string, AgentSessionTriageRow> {
	const [marks, dispatch] = useReducer(reduceSelectionMarks, NO_SELECTION_MARKS);
	const orderedIds = useMemo(() => items.map((item: AgentSessionItem) => item.id), [items]);
	const leadId = resolveVisibleLeadId(orderedIds, marks.leadId);

	return useMemo(() => {
		if (items.length === 0) {
			return NO_TRIAGE_ROWS;
		}
		const rows = new Map<string, AgentSessionTriageRow>();
		for (const item of items) {
			rows.set(item.id, {
				approve: null,
				drag: { cohort: () => selectDragCohort(item.id, marks, items) },
				mark: {
					isLead: item.id === leadId,
					isMarked: marks.markedIds.has(item.id),
					onActivate: (gesture: AgentSessionSelectionGesture) => {
						dispatch({ gesture, id: item.id, orderedIds, type: "activate" });
					},
				},
			});
		}
		return rows;
	}, [items, leadId, marks, orderedIds]);
}

function sessionAssignmentId(item: AgentSessionItem): string {
	return item.agent.id ?? item.id;
}

function toDemoAssignedAgentFromSession(item: AgentSessionItem): AgentAssignmentAgent {
	const statusKind = item.state === "needs-input" || item.state === "attention"
		? "needs-input"
		: item.state === "ready-for-review"
			? "ready-for-review"
			: item.state === "complete"
			? "finished"
			: "working";

	return {
		id: sessionAssignmentId(item),
		name: item.agent.name,
		byline: "",
		...(item.agent.avatarSrc ? { avatarSrc: item.agent.avatarSrc } : {}),
		...(item.agent.brandName ? { brandName: item.agent.brandName } : {}),
		...(item.agent.vpkLogo ? { vpkLogo: item.agent.vpkLogo } : {}),
		status: item.title,
		statusKind,
		statusLabel: item.title,
		...(item.invokedBy ? { invokedBy: item.invokedBy } : {}),
		...(item.host !== undefined ? { host: item.host } : {}),
		...(item.role !== undefined ? { role: item.role } : {}),
		...(item.timeLabel ? { timeLabel: item.timeLabel } : {}),
	};
}

function getMediumAttachedDemoAssignedAgents(
	assignedAgentIds: readonly string[],
	items: readonly AgentSessionItem[],
): AgentAssignmentAgent[] {
	const sessionByAgentId = new Map(items.map((item) => [sessionAssignmentId(item), item] as const));
	const sessionById = new Map(items.map((item) => [item.id, item] as const));

	return assignedAgentIds.flatMap((agentId) => {
		const item = sessionByAgentId.get(agentId) ?? sessionById.get(agentId);
		if (item) {
			return [toDemoAssignedAgentFromSession(item)];
		}
		return getAgentAssignmentDemoAssignedAgents([agentId]);
	});
}

export default function AgentSessionPage({
	answeredSessionIds,
	density,
	drag = false,
	host = "local",
	onOpenCloudSession,
	size,
	team = false,
	variant = "large",
}: Readonly<{
	answeredSessionIds?: ReadonlySet<string>;
	density?: AgentSessionDensity;
	/** Marks plus drag handles, so a cohort can be picked up as one stacked chip. */
	drag?: boolean;
	/** Which fixture list to render. Host is a property of the data, not the layout. */
	host?: "local" | "cloud";
	onOpenCloudSession?: (item: AgentSessionItem) => void;
	size?: AgentSessionSize;
	team?: boolean;
	variant?: AgentSessionVariant;
}>) {
	const [capturedIds, setCapturedIds] = useState<ReadonlySet<string>>(() => new Set());
	const [draggingIds, setDraggingIds] = useState<ReadonlySet<string>>(() => NO_DRAGGING_IDS);
	const sizePreset = size === undefined ? undefined : AGENT_SESSION_SIZE_PRESETS[size];
	const isLong = variant === "large" && (density ?? sizePreset?.density) === "long";
	const fallbackWidth = sizePreset ? undefined : isLong ? "w-[520px]" : "w-[320px]";
	const rowClassName = team
		? cn(sizePreset === undefined && "w-[720px] max-w-full", "gap-1.5 [&>[data-menu-row]]:rounded-lg [&>[data-menu-row]]:border [&>[data-menu-row]]:border-border [&>[data-menu-row]]:bg-surface")
		: fallbackWidth;
	const [items, setItems] = useState<readonly AgentSessionItem[]>(() => {
		// Drag needs several rows to mark, so it takes the whole sample list.
		if (drag) {
			return AGENT_SESSION_ITEMS;
		}
		if (variant === "medium-attached") {
			return AGENT_SESSION_ATTACHED_WORKING_ITEMS;
		}
		if (host === "cloud") {
			return isLong ? AGENT_SESSION_CLOUD_ITEMS : AGENT_SESSION_CLOUD_ITEMS.slice(0, 1);
		}
		return isLong ? AGENT_SESSION_ITEMS.slice(0, 3) : AGENT_SESSION_DEMO_ITEMS;
	});
	// Marks follow the live list, so a row the menu removed stops being markable
	// and cannot be dragged along as part of a cohort.
	const rowTriage = useDemoSessionMarks(drag ? items : NO_TRIAGE_ITEMS);
	const [assignedAgentIds, setAssignedAgentIds] = useState<readonly string[]>(() => (
		AGENT_SESSION_ATTACHED_ITEMS.map(sessionAssignmentId)
	));
	const attachedAssignedAgents = useMemo(
		() => getMediumAttachedDemoAssignedAgents(assignedAgentIds, items),
		[assignedAgentIds, items],
	);

	const handleCapture = useCallback((item: AgentSessionItem) => {
		setCapturedIds((current) => new Set(current).add(item.id));
	}, []);
	const handleLink = useCallback((item: AgentSessionItem) => {
		setCapturedIds((current) => new Set(current).add(item.id));
	}, []);
	// The menu's destructive and dismissive rows really remove the row, so the
	// demo shows the outcome rather than an enabled control that does nothing.
	const handleRemove = useCallback((item: AgentSessionItem) => {
		setItems((current) => current.filter((candidate) => candidate.id !== item.id));
	}, []);
	const handleRename = useCallback((item: AgentSessionItem) => {
		setItems((current) => current.map((candidate) => (
			candidate.id === item.id
				? { ...candidate, shortTitle: `${candidate.shortTitle ?? candidate.title} (renamed)`, title: `${candidate.title} (renamed)` }
				: candidate
		)));
	}, []);
	const handleUnlink = useCallback((item: AgentSessionItem) => {
		setItems((current) => current.map((candidate) => (
			candidate.id === item.id
				? { ...candidate, prStatus: undefined, sessionDetails: { ...candidate.sessionDetails, pullRequestNumber: undefined, pullRequestTitle: undefined } }
				: candidate
		)));
	}, []);
	// Drag-only: there is no drop target here, so release simply clears the set
	// and the wrapper snaps the card back on its own.
	const handleDragStateChange = useCallback((state: JiraIssueAgentSessionDragState) => {
		setDraggingIds(state.dragging
			? new Set(state.transfer.members.map((member) => member.id))
			: NO_DRAGGING_IDS);
	}, []);
	const sessionDrag = useMemo(() => ({
		onDragStateChange: handleDragStateChange,
		onFocusedActivitiesChange: () => {},
	}), [handleDragStateChange]);
	const mediumAttachedAssignment = {
		assignedAgents: attachedAssignedAgents,
		defaultPinnedAgentIds: DEFAULT_PINNED_SPACE_AGENT_IDS,
		onAssignedAgentIdsChange: setAssignedAgentIds,
		onBrowseAgents: () => undefined,
		onContinueExistingSession: () => undefined,
		onCreateAgent: () => undefined,
		onStartNewSession: () => undefined,
		pinnedItemsLabel: WORK_ITEM_PINNED_ITEMS_LABEL,
		usedAgentIds: [...DEMO_USED_AGENT_IDS, ...items.map(sessionAssignmentId)],
	};

	return (
		<div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center gap-2 bg-surface p-6">
			{drag ? (
				<p className="text-xs text-text-subtlest">
					Drag a session, or mark several first, then drag them together.
				</p>
			) : null}
			{variant === "medium-attached" && !drag ? (
				<div className="flex flex-col gap-4">
					{AGENT_SESSION_ATTACHED_STATES.map((state) => (
						<section className="flex flex-col gap-1.5" key={state.label}>
							<span className="text-xs font-medium text-text-subtle">{state.label}</span>
							<AgentSession
								assignment={{
									...mediumAttachedAssignment,
									assignedAgents: getMediumAttachedDemoAssignedAgents(
										state.items.map(sessionAssignmentId),
										state.items,
									),
									usedAgentIds: [...DEMO_USED_AGENT_IDS, ...state.items.map(sessionAssignmentId)],
								}}
								className="w-fit"
								items={state.items}
								variant="medium-attached"
							/>
						</section>
					))}
				</div>
			) : variant === "large" && !drag ? (
				<div className="flex w-full flex-col items-center gap-6">
					{AGENT_SESSION_ROLES.map((role) => (
						<section className="flex w-full flex-col items-center gap-1.5" key={role}>
							<span className="text-xs font-medium text-text-subtle">
								{sessionRoleLabel(role)}
							</span>
							<AgentSession
								allowViewerView={team && role === "viewer"}
								capturedItemIds={capturedIds}
								className={rowClassName}
								density={density}
								items={withSessionRole(items, role, answeredSessionIds)}
								onContinueInAgent={handleCapture}
								onCreateWorkItem={handleCapture}
								onDeleteSession={handleRemove}
								onLinkWorkItem={handleLink}
								onRenameSession={handleRename}
								onSubtasks={handleCapture}
								onToggleVisibility={handleRemove}
								onUnlinkSession={handleUnlink}
								onView={host === "cloud" ? onOpenCloudSession : undefined}
								selectedItemId={onOpenCloudSession ? null : undefined}
								showWorkingSpinner={team}
								size={size}
								variant={variant}
							/>
						</section>
					))}
					{host === "cloud" && isLong && !team ? (
						<section className="flex w-full flex-col items-center gap-1.5">
							<span className="text-xs font-medium text-text-subtle">
								{sessionRoleLabel("expired")}
							</span>
							<AgentSession
								className={fallbackWidth}
								density={density}
								items={withSessionRole(items.slice(-1), "expired")}
								onDeleteSession={handleRemove}
								size={size}
								variant={variant}
							/>
						</section>
					) : null}
				</div>
			) : (
				<AgentSession
					assignment={variant === "medium-attached" ? mediumAttachedAssignment : undefined}
					capturedItemIds={capturedIds}
					className={variant === "large"
						// `gap-1 p-1` is what lets adjacent marked rows fuse, exactly as the
						// column and the linking surfaces set it up.
						? drag ? cn(fallbackWidth, "gap-1 p-1") : fallbackWidth
						: "w-fit"}
					density={density}
					draggingIds={drag ? draggingIds : undefined}
					items={items}
					onContinueInAgent={handleCapture}
					onCreateWorkItem={handleCapture}
					onDeleteSession={handleRemove}
					onLinkWorkItem={handleLink}
					onRenameSession={handleRename}
					onSubtasks={handleCapture}
					onToggleVisibility={handleRemove}
					onUnlinkSession={handleUnlink}
					rowTriage={drag ? rowTriage : undefined}
					sessionDrag={drag ? sessionDrag : undefined}
					size={size}
					variant={variant}
				/>
			)}
		</div>
	);
}
