"use client";

import { ROVO_AGENT_SELECTOR_AGENTS } from "@/app/data/directory/agents";

import dynamic from "next/dynamic";
import { usePageIssueSelection } from "@/components/blocks/jira-kanban/experimental/hooks/use-page-issue-selection";
import { useAgentSessionReview } from "@/components/blocks/jira-kanban/experimental/hooks/use-agent-session-review";
import { RetainedView } from "@/components/projects/shared/components/mount-on-first-use";
import { token } from "@/lib/tokens";
import {
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type CSSProperties,
} from "react";
import { useOptionalRovoChatControls } from "@/app/contexts/context-rovo-chat-controls";
import {
	resolveAgentSessionWorkItemKey,
	type AgentSessionItem,
} from "@/components/blocks/agent-session";
import {
	JiraDropzoneField,
	useJiraDropzoneReceive,
	type FlightProfile,
	type SessionDropReceipt,
} from "@/components/blocks/jira-dropzone";
import type { JiraListInsertion } from "@/components/blocks/jira-list";
import {
	AGENT_SESSION_COLUMN_COLLAPSED_WIDTH_PX,
	type AgentSessionColumnProps,
} from "@/components/blocks/agent-session-column";
import { JiraSessionFlyoutSuspensionProvider } from "@/components/blocks/product-sidebar/variants/jira-session-flyout";
import type {
	JiraKanbanColumnData,
} from "../index";
import { KANBAN_WORK_ITEM_BOTTOM_PADDING, resolveKanbanColumnChrome, withKanbanDropContentGutter } from "../column-chrome";
import { createJiraKanbanColumns } from "../jira-kanban-data";
import { withAutoArrangeDestinations } from "./lib/board-auto-arrange";
import { useBoardAutoArrangeCommit } from "./hooks/use-board-auto-arrange-commit";
import {
	AGENT_SESSION_PANEL_WIDTH_PX,
	AgentSessionPanel,
} from "./components/agent-session-panel";
import { InFlowAgentSessionColumn } from "./components/in-flow-agent-session-column";
import { BoardFilterPopover, useBoardFilterFields } from "./components/board-filter-popover";
import { BoardFilterPills } from "./components/board-filter-pills";
import type { BoardSwimlaneOptionId } from "./data/board-group-options";
import { groupBoardColumns, toJiraWorkItemGroups } from "./lib/board-swimlanes";
import {
	ALL_BOARD_AGENT_SESSION_STATE_IDS,
	type BoardAgentFilterId,
	type BoardAgentSessionStateId,
} from "./data/board-view-options";
import {
	ExperimentalJiraKanban,
	type ExperimentalJiraKanbanProps,
} from "./experimental-jira-kanban";
import {
	EMPTY_COLLAPSED_BOARD_COLUMNS,
	type CollapsedBoardColumns,
} from "./lib/board-column-collapse";
import { useBoardAgentSessionDrag } from "./use-board-agent-session-drag";
import { SessionColumnPlacementProvider } from "./components/session-column-placement";
import {
	collectBoardIssueKeys,
	groupBoardUntrackedSessions,
} from "./lib/board-untracked-sessions";
import {
	locateBoardUntrackedTarget,
	useBoardUntrackedTriage,
} from "./lib/board-untracked-triage";
import {
	BOARD_HEADER_TAB_STRIP_BOTTOM_PX,
	ExperimentalJiraKanbanBoardHeader,
} from "./experimental-board-header";
import type { DraggedCardState, ExperimentalJiraKanbanPageProps } from "./experimental-page-types";
import { useBoardCreatedCardArrival } from "./hooks/use-created-card-arrival";
import { useBoardMenuWorkItem } from "./hooks/use-board-menu-work-item";
import { useAgentFilterDisplay } from "./hooks/use-agent-filter-display";
import { useAgentFilterSessions } from "./hooks/use-agent-filter-sessions";
import { useBoardFilter } from "./hooks/use-board-filter";
import { searchBoardWorkItems, type BoardFilterScopeEntryPolicy } from "./lib/board-jira-filter";
import {
	isExperimentalJiraListContent,
	useAgentSessionLooseWork,
	useAgentSessionItems,
	usePageFilterActions,
} from "./hooks/use-page-content-model";
import {
	BOARD_FILTER_DEMO_NOW_ISO,
	filterPulseTimelineByDays,
} from "./lib/board-filter";
import {
	fillBoardFacepileAssignees,
	mergeBoardFilterAssignees,
	toInsightsAssigneeIds,
	toPulseMemberAssigneeIds,
	toPulseMemberId,
} from "./lib/pulse-roster-filter";
import {
	countUnviewedTimelineSnapshots,
	EXPERIMENTAL_BOARD_LAST_VIEWED_AT,
	markTimelineViewed,
} from "./lib/timeline-activity";
import {
	PulseModeToggle,
	PulseRosterFacepile,
	type ExperimentalJiraKanbanMode,
} from "./pulse/components/pulse-mode-controls";
import { PULSE_TIMELINE } from "./pulse/data/pulse-timeline";
import {
	appendPulseAnswer,
	resolvePulseScopeFromSelections,
	toPulseAnswer,
	toPulseScopeKey,
	toPulseSuggestedQuestions,
} from "./pulse/data/pulse-scopes";
import { scopeTimelineToWorkItemKeys } from "./pulse/hooks/use-pulse-timeline";
import {
	isPulseLooseWorkOnViewerMachine,
	toPulseSessionHandlers,
} from "./pulse/lib/pulse-sessions";
import type { PulseAnswer } from "./pulse/types";
import {
	createJiraKanbanSelectionState,
	getCommonJiraKanbanAgentIds,
	getJiraKanbanAssignees,
	updateJiraKanbanCardAgentAssignment,
} from "../state";
import { BOARD_AGENTS } from "@/components/projects/jira/data/board-agents";
import { BOARD_COLUMNS } from "@/components/projects/jira/data/board-data";

export type {
	ExperimentalJiraKanbanListRenderContext,
	ExperimentalJiraKanbanPageHandle,
	ExperimentalJiraKanbanPageProps,
} from "./experimental-page-types";

const ExperimentalPulse = dynamic(() => import("./pulse/experimental-pulse").then((module) => module.ExperimentalPulse));

const DEFAULT_CREATED_COLUMN_AGENT_ID = "readiness-checker";
const CREATE_WELL_BOUNCE_OFF_PROFILE: Partial<FlightProfile> = { impact: null };
const PULSE_MEMBER_IDS = new Set(PULSE_TIMELINE.members.map((member) => member.id));
const EMPTY_PROXIMITY_SESSIONS: Readonly<Record<string, readonly AgentSessionItem[]>> = {};

/**
 * Extra trailing inset for the viewport FAB. `0` while the rail is
 * collapsed (original corner); the expanded panel width when it is not.
 * The launcher is portalled to `document.body`, so `:root` is the common
 * ancestor. The same name is set on the board root.
 */
const UNTRACKED_PANEL_WIDTH_CSS_VAR = "--untracked-panel-width";

/** Stable identity, so an unscoped article does not re-render on every tick. */
const EMPTY_ANSWERS: readonly PulseAnswer[] = [];

export default function ExperimentalJiraKanbanPage({
	createWellBounce = "once",
	...props
}: ExperimentalJiraKanbanPageProps) {
	return (
		<JiraDropzoneField
			profile={createWellBounce === "off" ? CREATE_WELL_BOUNCE_OFF_PROFILE : undefined}
		>
			<ExperimentalJiraKanbanPageContent
				{...props}
				createWellBounce={createWellBounce}
			/>
		</JiraDropzoneField>
	);
}

function ExperimentalJiraKanbanPageContent({
	activeView = "board", addAgentLabel,
	boardOnly = false, showBoardHeader = true,
	inlineCreateComponent,
	collapsedColumns: controlledCollapsedColumns,
	onCollapsedColumnsChange,
	onBoardCreateActiveChange,
	autoArrangeEnabled = true,
	activeCardCode,
	additionalAgentSessions,
	agentSessionSeedOverrides,
	agentSessionMembers = PULSE_TIMELINE.members,
	agentActivityLayout,
	cardGenerativeActionFooterActions,
	cardGenerativeActionPinnedAgentIds,
	cardGenerativeActionPresentation, iconScale, cardAppearance,
	showPriorityIndicator,
	showFooterMetadata = true,
	createWellBounce = "once",
	createWorkItemDropZoneLabel,
	issueDragTransitions = false,
	issueMoveVisual = true,
	issueDropMotion,
	issueMoveRequest,
	issueSelectionAppearance = "card",
	getStatusVariant,
	defaultAgentSessionColumnCollapsed = false,
	defaultShowUntracked = true,
	detachedAgentSessionsByCard,
	agentSessionAssigneeIdAliases,
	agentSessionLinkingVariant = "fuse",
	suggestSessionBoardLinkOnHover = true,
	agentSessionPresentation = "column",
	advancedAgentSessionTimeline = true,
	agentSessionColumnGlow,
	agentSessionPreviewEffect,
	agentSessionColumnResizable = true,
	agentSessionMultiSelect = true,
	agents = BOARD_AGENTS,
	ariaLabel = "Experimental RFP board columns. Scroll horizontally to review all statuses.",
	boardColumns: controlledBoardColumns,
	boardFilterScopeKey,
	columnChrome, columnSizing, columnWidth, boardAvatar, boardTitle,
	compactHeader = false,
	headerAssignees, headerAvatarLimit, showUnassignedHeaderAvatar, renderHeaderAssignee, filterAssigneePeople, filterStatusOptions, initialSavedFilters,
	insightsEnabled = true,
	insightsDefaultAssigneeIds,
	isInsightsWorkItemInteractive,
	isLooseWorkResumable = isPulseLooseWorkOnViewerMachine,
	mode: controlledMode,
	newAgentSessionIds,
	stateChangeVersions,
	onAgentSessionColumnInteractionChange,
	onAgentSessionsReviewed,
	onBoardAgentSessionCreate,
	onBoardColumnsChange,
	onCardClick,
	onCardAgentActivityViewChat,
	onCardAssignedAgentIdsChange,
	onCardCreateCloudSession,
	onSelectedCardsAgentAssign,
	agentAssignmentRequest,
	onCardAgentDoneRunView,
	onCardGenerativeActionSubmit,
	onCardAgentSessionLink,
	onCardAgentSessionMove,
	onCardAgentSessionUnlink,
	onListAgentSessionCreate,
	showAgentSessionUnlinkWell = true, subtaskChrome,
	onInsightsWorkItemClick,
	onModeChange,
	onContinueLooseWork,
	onResumeLooseWork,
	onViewChange,
	renderListContent,
	retainWorkItemViews = false,
	renderAgentActivityIndicator,
	onTimelineLastViewedAtChange,
	ref,
	showAgentSessionColumn = false,
	showAgentSessionFlyoutFooter = true,
	showAgentSessionFilter = true,
	showAgentSessionLinkAction = true,
	showAgentSessionLinkWorkItemMenuItem = true,
	showAgentSessionOverflow = true,
	showBoardContent = true,
	sharedWorkItemControls = false,
	alternateContent,
	timelineLastViewedAt: controlledTimelineLastViewedAt,
	viewTabs,
	headerControlsLayout,
	moreControlsPlacement,
	showMoreControls,
	showCustomizeControl,
	needsInputCount,
	showNeedsInputButton,
	simpleViews,
}: Readonly<ExperimentalJiraKanbanPageProps>) {
	const [localBoardColumns, setLocalBoardColumns] = useState<JiraKanbanColumnData[]>(
		() => createJiraKanbanColumns(BOARD_COLUMNS),
	);
	const boardColumns = useMemo(() => withAutoArrangeDestinations(controlledBoardColumns ?? localBoardColumns), [controlledBoardColumns, localBoardColumns]);
	const updateBoardColumns = useCallback((
		updater: (columns: readonly JiraKanbanColumnData[]) => readonly JiraKanbanColumnData[],
	) => {
		const nextColumns = updater(boardColumns);
		if (controlledBoardColumns !== undefined) {
			onBoardColumnsChange?.(nextColumns);
			return;
		}

		setLocalBoardColumns([...nextColumns]);
	}, [boardColumns, controlledBoardColumns, onBoardColumnsChange]);
	const [columnAgentAssignments, setColumnAgentAssignments] = useState<Record<string, string[]>>({});
	const [localMode, setLocalMode] = useState<ExperimentalJiraKanbanMode>("board");
	const mode = controlledMode ?? localMode;
	const isPulse = insightsEnabled && mode === "pulse";
	const updateMode = useCallback((nextMode: ExperimentalJiraKanbanMode) => {
		if (controlledMode === undefined) {
			setLocalMode(nextMode);
		}
		onModeChange?.(nextMode);
	}, [controlledMode, onModeChange]);
	// Which insight the article should open on. Written only by
	// `handleOpenTimeline`, so the toggle's plain open clears it back to the top
	// and a deep link cannot survive into the next visit.
	const [pulseFocusSnapshotId, setPulseFocusSnapshotId] = useState<string | null>(null);
	const rovoChat = useOptionalRovoChatControls();
	// Commitments live above the mode switch: Pulse unmounts when it is toggled
	// off, and a requested action or a captured note is something the reader
	// decided, not view state that may quietly reset with the subtree.
	const [requestedActionIds, setRequestedActionIds] = useState<ReadonlySet<string>>(() => new Set<string>());
	const [capturedLooseWorkIds, setCapturedLooseWorkIds] = useState<ReadonlySet<string>>(() => new Set<string>());
	const [archivedLooseWorkIds, setArchivedLooseWorkIds] = useState<ReadonlySet<string>>(() => new Set<string>());
	// Owned here rather than inside the board: switching to the list or Pulse
	// view unmounts `ExperimentalJiraKanban`, and a viewer's collapse choices are
	// a deliberate setting that must outlive a temporary view switch.
	// Collapsed is the panel's ONLY axis. The docked rail is persistent: it is
	// always on the board's trailing edge, and the viewer expands it to the panel
	// or collapses it back to the 32px notch rail. There is deliberately no
	// closed state — nothing outside the rail could bring it back.
	const {
		agentSessionColumnCollapsed,
		handleAgentSessionColumnCollapsedChange,
		handleUntrackedItemHover,
		untrackedHoveredSession,
	} = useAgentSessionReview(
		defaultAgentSessionColumnCollapsed,
		suggestSessionBoardLinkOnHover,
		onAgentSessionsReviewed,
	);
	const untrackedHoveredSessionId = untrackedHoveredSession?.id ?? null;
	const [agentSessionPanelWidthPx, setAgentSessionPanelWidthPx] = useState(AGENT_SESSION_PANEL_WIDTH_PX);
	const agentSessionPanelRef = useRef<HTMLDivElement | null>(null);
	const [listContentUnderlapsPanel, setListContentUnderlapsPanel] = useState(false);
	const [boardContentUnderlapsSessionColumn, setBoardContentUnderlapsSessionColumn] = useState(false);
	const [boardCreateActive, setBoardCreateActive] = useState(false);
	const handleBoardCreateActiveChange = useCallback((active: boolean) => {
		setBoardCreateActive(active);
		onBoardCreateActiveChange?.(active);
	}, [onBoardCreateActiveChange]);
	const [localCollapsedColumns, setLocalCollapsedColumns] = useState(EMPTY_COLLAPSED_BOARD_COLUMNS);
	const collapsedColumns = controlledCollapsedColumns ?? localCollapsedColumns;
	const [focusedCollapsedColumns, setFocusedCollapsedColumns] = useState<CollapsedBoardColumns | null>(
		null,
	);
	const [agentFilterId, setAgentFilterId] = useState<BoardAgentFilterId | null>(null);
	const [groupBy, setGroupBy] = useState<BoardSwimlaneOptionId | null>(null);
	const [tableGroupBy, setTableGroupBy] = useState<BoardSwimlaneOptionId | null>(null);
	const tableGrouping = sharedWorkItemControls && (activeView === "list" || Boolean(alternateContent));
	const currentGroup = tableGrouping ? tableGroupBy : groupBy;
	const [workItemSearch, setWorkItemSearch] = useState("");
	const [showUntracked, setShowUntracked] = useState(defaultShowUntracked);
	const [appliedShowUntrackedDefault, setAppliedShowUntrackedDefault] = useState(defaultShowUntracked);
	const [shownSessionStateIds, setShownSessionStateIds] = useState(
		() => new Set<BoardAgentSessionStateId>(ALL_BOARD_AGENT_SESSION_STATE_IDS),
	);
	if (defaultShowUntracked !== appliedShowUntrackedDefault) {
		setAppliedShowUntrackedDefault(defaultShowUntracked);
		setShowUntracked(defaultShowUntracked);
	}
	const handleRequestAction = useCallback((action: { id: string }) => {
		setRequestedActionIds((current) => new Set(current).add(action.id));
	}, []);
	const handleCaptureLooseWork = useCallback((item: { id: string }) => {
		setCapturedLooseWorkIds((current) => new Set(current).add(item.id));
	}, []);
	const handleArchiveLooseWork = useCallback((item: { id: string }) => {
		setArchivedLooseWorkIds((current) => new Set(current).add(item.id));
	}, []);
	// Questions are stored per scope rather than cleared when the scope changes.
	// An answer about Sprint 24 read as a reply to a question asked of PAY-90
	// would be a lie the page told by omission, and keying the record is how
	// that is prevented without an effect that resets state behind the reader.
	const [answersByScope, setAnswersByScope] = useState<Readonly<Record<string, readonly PulseAnswer[]>>>({});
	const [draggedCard, setDraggedCard] = useState<DraggedCardState | null>(null);
	const [selection, setSelection] = useState(createJiraKanbanSelectionState);
	const [assignedAgentIdsByCard, setAssignedAgentIdsByCard] = useState<Record<string, string[]>>({});
	const resetAssigneeScopedBoardState = useCallback(() => {
		setSelection(createJiraKanbanSelectionState());
		setDraggedCard(null);
		setFocusedCollapsedColumns(null);
	}, []);
	const boardFilter = useBoardFilter({ onAssigneeChange: resetAssigneeScopedBoardState, scopeKey: boardFilterScopeKey });
	const selectedAssigneeIds = boardFilter.selectedAssigneeIds;
	const [localTimelineLastViewedAt, setLocalTimelineLastViewedAt] = useState<string | null>(() => (
		insightsEnabled && controlledMode === "pulse"
			? markTimelineViewed(PULSE_TIMELINE)
			: EXPERIMENTAL_BOARD_LAST_VIEWED_AT
	));
	// `??` would swallow a controlled `null`, which means "nothing viewed yet"
	// and makes every snapshot unread — a real value here, unlike `boardColumns`,
	// where only `undefined` is ever passed.
	const timelineLastViewedAt = controlledTimelineLastViewedAt !== undefined
		? controlledTimelineLastViewedAt
		: localTimelineLastViewedAt;
	const markTimelineAsViewed = useCallback(() => {
		const nextViewedAt = markTimelineViewed(PULSE_TIMELINE);
		if (controlledTimelineLastViewedAt !== undefined) {
			onTimelineLastViewedAtChange?.(nextViewedAt);
			return;
		}

		setLocalTimelineLastViewedAt(nextViewedAt);
	}, [controlledTimelineLastViewedAt, onTimelineLastViewedAtChange]);
	// The one way into Insights. Every step belongs together: opening the
	// article is what "reading" means here, so the badge must clear in the same
	// gesture, and every caller — the toggle, the board filter's scope pick, and
	// the route's floating nudge through the ref handle below — goes through
	// here.
	const handleOpenTimeline = useCallback((snapshotId: string | null = null, assigneePolicy: BoardFilterScopeEntryPolicy = "default-assignees") => {
		if (!insightsEnabled) return;

		setPulseFocusSnapshotId(snapshotId);
		markTimelineAsViewed();
		if (assigneePolicy === "default-assignees") {
			const nextAssigneeIds = insightsDefaultAssigneeIds === undefined
				? toInsightsAssigneeIds(selectedAssigneeIds, PULSE_MEMBER_IDS)
				: new Set(insightsDefaultAssigneeIds);
			boardFilter.actions.setAssigneeIds(nextAssigneeIds);
		}
		updateMode("pulse");
	}, [boardFilter.actions, insightsDefaultAssigneeIds, insightsEnabled, markTimelineAsViewed, selectedAssigneeIds, updateMode]);
	useImperativeHandle(ref, () => ({
		openTimeline: (snapshotId: string | null = null) => handleOpenTimeline(snapshotId),
	}), [handleOpenTimeline]);
	const filterActions = usePageFilterActions(boardFilter.actions, boardFilter.model.conditions, insightsEnabled ? handleOpenTimeline : undefined);
	// Insights reads Parent and Sprint off the same filter the board reads its
	// own fields off. One control, one selection model — the scope is derived
	// here rather than owned separately, so the popover and the article cannot
	// disagree about what the page is showing.
	const scope = useMemo(
		() => resolvePulseScopeFromSelections(boardFilter.model.selectedValueIdsByField),
		[boardFilter.model.selectedValueIdsByField],
	);
	const scopeKey = toPulseScopeKey(scope);
	const answers = answersByScope[scopeKey] ?? EMPTY_ANSWERS;
	const handleAsk = useCallback((question: string) => {
		setAnswersByScope((current) => {
			const resolved = resolvePulseScopeFromSelections(boardFilter.model.selectedValueIdsByField);
			const key = toPulseScopeKey(resolved);
			return {
				...current,
				[key]: appendPulseAnswer(
					current[key] ?? EMPTY_ANSWERS,
					toPulseAnswer(question, resolved, toPulseSuggestedQuestions(resolved)),
				),
			};
		});
	}, [boardFilter.model.selectedValueIdsByField]);
	const assignees = useMemo(
		() => fillBoardFacepileAssignees(
			getJiraKanbanAssignees(boardColumns),
			headerAssignees ?? [],
		),
		[boardColumns, headerAssignees],
	);
	const filterAssignees = useMemo(
		() => isPulse
			? mergeBoardFilterAssignees(assignees, PULSE_TIMELINE.members)
			: assignees,
		[assignees, isPulse],
	);
	const boardFilterFields = useBoardFilterFields(filterAssignees, boardColumns, filterAssigneePeople, filterStatusOptions);
	// Pulse faces are a shorthand for Filter → assignee. The roster reads the
	// same field the popover writes, so the Filter button is pressed whenever
	// a human or agent face is selected.
	const pulseMemberId = toPulseMemberId(selectedAssigneeIds, PULSE_MEMBER_IDS);
	const agentSessionMemberIds = useMemo(
		() => new Set(agentSessionMembers.map((member) => member.id)),
		[agentSessionMembers],
	);
	const agentSessionMemberId = toPulseMemberId(
		selectedAssigneeIds,
		agentSessionMemberIds,
		agentSessionAssigneeIdAliases,
	);
	// Days first, then scope. Both narrow the same timeline and both come from
	// the same control, so they compose rather than competing: a sprint scope
	// inside a "last 3 days" window is a legitimate thing to ask for.
	const pulseTimeline = useMemo(
		() => scopeTimelineToWorkItemKeys(
			filterPulseTimelineByDays(
				PULSE_TIMELINE,
				boardFilter.model.days,
				new Date(BOARD_FILTER_DEMO_NOW_ISO),
			),
			scope === null ? null : new Set(scope.workItemKeys),
		),
		[boardFilter.model.days, scope],
	);
	const timelineUnreadCount = countUnviewedTimelineSnapshots(
		PULSE_TIMELINE.snapshots,
		timelineLastViewedAt,
	);
	const agentSessionLooseWork = useAgentSessionLooseWork(additionalAgentSessions, pulseTimeline.looseWork, agentSessionSeedOverrides);
	const agentSessionItems = useAgentSessionItems(
		agentSessionLooseWork, agentSessionMemberId, agentSessionMembers, PULSE_TIMELINE.workItems,
	);
	const displayedUntrackedAgentSessionItems = useAgentFilterSessions({
		agentFilterId,
		archivedItemIds: archivedLooseWorkIds,
		capturedItemIds: capturedLooseWorkIds,
		detachedByCard: detachedAgentSessionsByCard,
		members: agentSessionMembers,
		sessions: agentSessionItems,
	});
	const {
		displayedAgentSessionColumnCollapsed,
		displayedCollapsedColumns,
		displayedShowUntracked,
		filteredBoardColumns: scopedBoardColumns,
	} = useAgentFilterDisplay({
		agentFilterId,
		boardColumns,
		filterConditions: boardFilter.model.conditions,
		focusedCollapsedColumns,
		selectedAssigneeIds,
		untrackedSessionCount: displayedUntrackedAgentSessionItems.length,
		viewerAgentSessionColumnCollapsed: agentSessionColumnCollapsed,
		viewerCollapsedColumns: collapsedColumns,
		viewerShowUntracked: showUntracked,
		viewerShownSessionStateIds: shownSessionStateIds,
	});
	const filteredBoardColumns = useMemo(() => searchBoardWorkItems(scopedBoardColumns, sharedWorkItemControls ? workItemSearch : ""), [scopedBoardColumns, sharedWorkItemControls, workItemSearch]);
	const swimlanes = useMemo(() => currentGroup && (!boardOnly || tableGrouping) ? groupBoardColumns(filteredBoardColumns, currentGroup, boardColumns) : undefined, [currentGroup, boardOnly, tableGrouping, filteredBoardColumns, boardColumns]);
	const workItemGroups = useMemo(() => tableGrouping ? toJiraWorkItemGroups(swimlanes, currentGroup) : undefined, [tableGrouping, swimlanes, currentGroup]);
	const agentSessionHandlers = useMemo(
		() => toPulseSessionHandlers({
			isLooseWorkResumable,
			looseWork: agentSessionLooseWork,
			onCapture: handleCaptureLooseWork,
			onContinue: onContinueLooseWork,
			onResume: onResumeLooseWork,
		}),
		[
			handleCaptureLooseWork,
			agentSessionLooseWork,
			isLooseWorkResumable,
			onContinueLooseWork,
			onResumeLooseWork,
		],
	);
	const {
		createdCardArrival,
		handleComplete: handleCreatedCardArrivalComplete,
		handleCreate: handleBoardAgentSessionCreate,
		handleGapCreate: handleBoardGapCreate,
	} = useBoardCreatedCardArrival({
		captureSession: agentSessionHandlers.onCreateWorkItem,
		onCreate: onBoardAgentSessionCreate,
	});
	const proximityActionableSessionIds = useMemo(
		() => new Set(agentSessionItems.map((session) => session.id)),
		[agentSessionItems],
	);
	const handleCardAgentSessionLink: ExperimentalJiraKanbanProps["onCardAgentSessionLink"] = (
		session,
		card,
		columnTitle,
	) => {
		setCapturedLooseWorkIds((current) => {
			if (current.has(session.id)) {
				return current;
			}
			return new Set(current).add(session.id);
		});
		onCardAgentSessionLink?.(session, card, columnTitle);
	};
	const untrackedTriage = useBoardUntrackedTriage({
		boardColumns: filteredBoardColumns,
		onArchive: handleArchiveLooseWork,
		onCreateWorkItem: handleCaptureLooseWork,
		onLink: onCardAgentSessionLink ? handleCardAgentSessionLink : undefined,
	});
	const handleUntrackedLinkWorkItem = (
		item: AgentSessionItem,
		workItemKey?: string,
	) => {
		const key = workItemKey ?? resolveAgentSessionWorkItemKey(item);
		const target = key === undefined
			? undefined
			: locateBoardUntrackedTarget(filteredBoardColumns, key)
				?? untrackedTriage.locateTarget(item, key);
		if (target === undefined) {
			return;
		}
		untrackedTriage.attach(item, target);
		boardSessionDrag.armSessionLink(target.card.code, item);
	};
	const boardMenuWorkItem = useBoardMenuWorkItem({
		boardColumns: filteredBoardColumns,
		hostCreate: onBoardAgentSessionCreate === undefined ? undefined : (item, draft) => {
			const cardCode = handleBoardAgentSessionCreate(
				{ ...item, title: draft.summary },
				filteredBoardColumns[0]?.title ?? "To do",
				undefined, draft.issueType, // no slot: the menu appends, unlike a gap drop
			);
			if (cardCode !== undefined) boardSessionDrag.armSessionLink(cardCode, item);
		},
		hostLink: onCardAgentSessionLink === undefined ? undefined : handleUntrackedLinkWorkItem,
		onCapture: handleCaptureLooseWork,
		updateBoardColumns,
	});
	// One config keeps the in-flow column and floating panel on the same data and handlers.
	const agentSessionColumnConfig: AgentSessionColumnProps | undefined = showAgentSessionColumn ? {
		capturedItemIds: capturedLooseWorkIds,
		// Controlled so View → Agents can expand or collapse Untracked without
		// fighting the column's own post-mount state.
		collapsed: displayedAgentSessionColumnCollapsed,
		...agentSessionColumnGlow,
		hasScrollingEffect: true,
		items: displayedUntrackedAgentSessionItems,
		multiSelect: agentSessionMultiSelect,
		newItemIds: newAgentSessionIds,
		stateChangeVersions,
		onCollapsedChange: handleAgentSessionColumnCollapsedChange,
		onInteractionChange: onAgentSessionColumnInteractionChange,
		onItemHover: handleUntrackedItemHover,
		...agentSessionHandlers,
		onCreateWorkItemFromDraft: boardMenuWorkItem.onCreateWorkItemFromDraft,
		onLinkWorkItem: boardMenuWorkItem.onLinkWorkItem,
		showFilter: showAgentSessionFilter,
		showLinkAction: showAgentSessionLinkAction,
		showLinkWorkItemMenuItem: showAgentSessionLinkWorkItemMenuItem,
		showOverflow: showAgentSessionOverflow,
		showUntrackedWorkFooter: showAgentSessionFlyoutFooter,
		triage: untrackedTriage,
		workItemOptions: boardMenuWorkItem.workItemOptions,
	} : undefined;
	const untrackedHoveredWorkItemKey = untrackedHoveredSession === null
		? null
		: resolveAgentSessionWorkItemKey(
			untrackedHoveredSession,
			agentSessionColumnConfig?.getSuggestedWorkItemKey,
			agentSessionColumnConfig?.getSuggestedWorkItemKeys,
		) ?? null;
	const isListContent = isExperimentalJiraListContent(activeView, renderListContent);
	// Insights replaces the whole content region with an article; a floating
	// untracked-work surface over prose is chrome with nothing to attach to.
	const showPulseContent = isPulse && !isListContent;
	const showAgentSessionPanel = agentSessionPresentation === "panel"
		&& agentSessionColumnConfig !== undefined
		&& showBoardContent
		&& !showPulseContent;
	const showInFlowAgentSessionColumn = agentSessionPresentation === "column"
		&& agentSessionColumnConfig !== undefined;
	const columnChromeStyles = resolveKanbanColumnChrome(columnChrome);
	// The panel is absolute, so board content passes *under* it by design. But at
	// maximum scroll the trailing column would land flush with the scrollport's
	// edge and stay under the panel with no scroll left to free it. Extending the
	// scrollable content by the panel's own width keeps the pass-under behavior
	// and still lets the last column be scrolled fully clear.
	const boardScrollEndInset = showAgentSessionPanel
		? (displayedAgentSessionColumnCollapsed
			? AGENT_SESSION_COLUMN_COLLAPSED_WIDTH_PX
			: agentSessionPanelWidthPx)
		: 0;
	// Scroll inset and FAB inset are different numbers. The last column still
	// needs the 32px rail reserved; the viewport FAB does not — collapsed is
	// the original 24px corner (`0` extra). Only the expanded panel pushes it.
	// First paint follows `defaultAgentSessionColumnCollapsed`.
	const untrackedPanelFabInsetPx = showAgentSessionPanel && !displayedAgentSessionColumnCollapsed
		? agentSessionPanelWidthPx
		: 0;
	// The floating Rovo button is portalled to `document.body`, so it cannot
	// inherit this variable from the board. Publish on `:root` (and the board
	// root below). Always write the current value so a leftover 360px from a
	// previous expand cannot stick through a collapsed first paint.
	useLayoutEffect(() => {
		const root = document.documentElement;
		root.style.setProperty(UNTRACKED_PANEL_WIDTH_CSS_VAR, `${untrackedPanelFabInsetPx}px`);
		return () => {
			root.style.removeProperty(UNTRACKED_PANEL_WIDTH_CSS_VAR);
		};
	}, [untrackedPanelFabInsetPx]);
	const boardIssueKeys = useMemo(
		() => collectBoardIssueKeys(filteredBoardColumns),
		[filteredBoardColumns],
	);
	const proximityAgentSessionsByCard = useMemo(
		() => displayedShowUntracked
			? groupBoardUntrackedSessions({
				archivedItemIds: archivedLooseWorkIds,
				boardIssueKeys,
				capturedItemIds: capturedLooseWorkIds,
				detachedByCard: detachedAgentSessionsByCard,
				sessions: agentSessionItems,
			})
			: EMPTY_PROXIMITY_SESSIONS,
		[
			agentSessionItems,
			archivedLooseWorkIds,
			boardIssueKeys,
			capturedLooseWorkIds,
			detachedAgentSessionsByCard,
			displayedShowUntracked,
		],
	);
	const selectedAgentIds = useMemo(
		() => getCommonJiraKanbanAgentIds(assignedAgentIdsByCard, selection.selectedCardCodes),
		[assignedAgentIdsByCard, selection.selectedCardCodes],
	);

	const handleAutoArrange = useBoardAutoArrangeCommit(updateBoardColumns, setSelection, setDraggedCard);

	const handleListAgentSessionCreate = (
		session: AgentSessionItem,
		insertion: JiraListInsertion,
	) => {
		setCapturedLooseWorkIds((current) => {
			if (current.has(session.id)) {
				return current;
			}
			return new Set(current).add(session.id);
		});
		onListAgentSessionCreate?.(session, insertion);
	};

	const handleCardAgentSessionMove: ExperimentalJiraKanbanProps["onCardAgentSessionMove"] = (
		session,
		sourceCard,
		targetCard,
		sourceColumnTitle,
		targetColumnTitle,
	) => {
		onCardAgentSessionMove?.(
			session,
			sourceCard,
			targetCard,
			sourceColumnTitle,
			targetColumnTitle,
		);
	};

	const handleCardAgentSessionUnlink: ExperimentalJiraKanbanProps["onCardAgentSessionUnlink"] = (
		session,
		card,
		columnTitle,
	) => {
		setCapturedLooseWorkIds((current) => {
			if (!current.has(session.id)) {
				return current;
			}
			const next = new Set(current);
			next.delete(session.id);
			return next;
		});
		onCardAgentSessionUnlink?.(session, card, columnTitle);
	};

	const handleAssigneeFilterChange = (assigneeIds: Set<string>) => {
		boardFilter.actions.setAssigneeIds(assigneeIds);
	};

	// Same contract as the assignee filter: the focus row takes cards off the
	// board, and bulk status, agent assignment, and multi-drag all read the raw
	// selection rather than what is on screen. A selection that outlives the
	// change would silently move or reassign cards the viewer can no longer see.
	const handleAgentFilterChange = (nextAgentFilterId: BoardAgentFilterId | null) => {
		setSelection(createJiraKanbanSelectionState());
		setDraggedCard(null);
		setFocusedCollapsedColumns(null);
		setAgentFilterId(nextAgentFilterId);
	};

	const handleCollapsedColumnsChange = (nextCollapsedColumns: CollapsedBoardColumns) => {
		if (agentFilterId === null && !boardFilter.model.conditions.some((condition) => condition.values.length > 0)) {
			if (controlledCollapsedColumns === undefined) setLocalCollapsedColumns(nextCollapsedColumns);
			onCollapsedColumnsChange?.(nextCollapsedColumns);
			return;
		}
		setFocusedCollapsedColumns(nextCollapsedColumns);
	};

	const handlePulseMemberChange = (memberId: string | null) => {
		handleAssigneeFilterChange(toPulseMemberAssigneeIds(memberId));
	};


	const handleSelectedCardsAgentAssignmentChange = (agentId: string, assigned: boolean) => {
		if (onSelectedCardsAgentAssign && assigned) {
			const agent = agents.find((candidate) => candidate.id === agentId) ?? ROVO_AGENT_SELECTOR_AGENTS.find((candidate) => candidate.id === agentId);
			if (agent) boardSessionDrag.noteBulkAgentAssignment(agent, filteredBoardColumns.flatMap((column) => column.cards).filter((card) => selection.selectedCardCodes.has(card.code)));
			onSelectedCardsAgentAssign([...selection.selectedCardCodes], agentId);
			return;
		}
		setAssignedAgentIdsByCard((currentAssignments) => updateJiraKanbanCardAgentAssignment(
			currentAssignments,
			selection.selectedCardCodes,
			agentId,
			assigned,
		));
	};

	const handleToggleColumnAgent = (columnTitle: string, agentId: string) => {
		setColumnAgentAssignments((prevAssignments) => {
			const assignedAgentIds = prevAssignments[columnTitle] ?? [];
			const hasAgent = assignedAgentIds.includes(agentId);
			const nextAgentIds = hasAgent
				? assignedAgentIds.filter((assignedAgentId) => assignedAgentId !== agentId)
				: [...assignedAgentIds, agentId];

			return {
				...prevAssignments,
				[columnTitle]: nextAgentIds,
			};
		});
	};

	const handleCreateColumnAgent = (columnTitle: string) => {
		setColumnAgentAssignments((prevAssignments) => {
			const assignedAgentIds = prevAssignments[columnTitle] ?? [];

			if (assignedAgentIds.includes(DEFAULT_CREATED_COLUMN_AGENT_ID)) {
				return prevAssignments;
			}

			return {
				...prevAssignments,
				[columnTitle]: [...assignedAgentIds, DEFAULT_CREATED_COLUMN_AGENT_ID],
			};
		});
	};

	const receiveCreateWellRaw = useJiraDropzoneReceive();
	const receiveCreateWell = useCallback((receipt: SessionDropReceipt) => (
		receiveCreateWellRaw({ ...receipt, bounce: createWellBounce })
	), [createWellBounce, receiveCreateWellRaw]);
	const boardSessionDrag = useBoardAgentSessionDrag({
		previewEffect: agentSessionPreviewEffect,
		boardColumns: filteredBoardColumns,
		detachedSessionsByCard: proximityAgentSessionsByCard,
		linkingVariant: agentSessionLinkingVariant,
		onCreate: onBoardAgentSessionCreate ? handleBoardAgentSessionCreate : undefined,
		onBoardGapCreate: onBoardAgentSessionCreate ? handleBoardGapCreate : undefined,
		onCreateWellReceive: receiveCreateWell,
		onListCreate: onListAgentSessionCreate ? handleListAgentSessionCreate : undefined,
		onLink: onCardAgentSessionLink ? handleCardAgentSessionLink : undefined,
		onMove: onCardAgentSessionMove ? handleCardAgentSessionMove : undefined,
		onUnlink: onCardAgentSessionUnlink ? handleCardAgentSessionUnlink : undefined,
		untrackedSessions: agentSessionColumnConfig?.items,
	});
	const acknowledgedAssignmentRef = useRef<string | null>(null);
	const { armSessionLink: acknowledgeAgentAssignment } = boardSessionDrag;
	useEffect(() => {
		if (!agentAssignmentRequest || acknowledgedAssignmentRef.current === agentAssignmentRequest.session.id) return;
		const card = filteredBoardColumns.flatMap((column) => column.cards).find((candidate) => candidate.code === agentAssignmentRequest.issueKey);
		if (!card?.agentActivities?.some((activity) => activity.id === agentAssignmentRequest.session.id)) return;
		acknowledgedAssignmentRef.current = agentAssignmentRequest.session.id;
		acknowledgeAgentAssignment(agentAssignmentRequest.issueKey, agentAssignmentRequest.session);
	}, [acknowledgeAgentAssignment, agentAssignmentRequest, filteredBoardColumns]);
	const { handleCardSelect, handleCardClick, handleCardDragStart, handleCardDrop, handleCardsMove, handleCardDragEnd, handleCardRemove, handleCardsRemove, handleSelectedCardsStatusChange, onSelectAll, onClearSelection } = usePageIssueSelection({
		rootRef: boardSessionDrag.boardRootRef, enabled: showBoardContent && issueSelectionAppearance === "fused-backdrop" && !isListContent,
		filteredBoardColumns, swimlanes: isListContent ? undefined : swimlanes, collapsedColumns: isListContent ? EMPTY_COLLAPSED_BOARD_COLUMNS : displayedCollapsedColumns, boardColumns, selection, setSelection, draggedCard, setDraggedCard, updateBoardColumns, onCardClick,
	});

	const workItemSurfaceLabel = alternateContent?.label ?? activeView;
	return (
		<div
			className="relative flex h-full min-h-[640px] flex-col"
			ref={boardSessionDrag.boardRootRef}
			style={{ [UNTRACKED_PANEL_WIDTH_CSS_VAR]: `${untrackedPanelFabInsetPx}px` } as CSSProperties}
		>
			{boardOnly || !showBoardHeader ? null : <ExperimentalJiraKanbanBoardHeader muted={boardCreateActive} avatar={boardAvatar} title={boardTitle} showUnassignedAvatar={showUnassignedHeaderAvatar}
				activeView={activeView} renderHeaderAssignee={renderHeaderAssignee}
				assignees={assignees}
				avatarLimit={headerAvatarLimit}
				compact={compactHeader}
				controlsInsetEnd={boardScrollEndInset}
				onSelectedAssigneeIdsChange={handleAssigneeFilterChange}
				onShownSessionStateIdsChange={setShownSessionStateIds}
				onShowUntrackedChange={setShowUntracked}
				agentFilterId={agentFilterId}
				onAgentFilterIdChange={handleAgentFilterChange}
				grouping={{ table: tableGrouping, value: currentGroup, onChange: (next) => { if (next !== currentGroup) onClearSelection(); (tableGrouping ? setTableGroupBy : setGroupBy)(next); } }}
				needsInputCount={needsInputCount}
				showNeedsInputButton={showNeedsInputButton}
				headerControlsLayout={headerControlsLayout}
				onViewChange={showBoardContent && renderListContent ? onViewChange : undefined}
				searchPlaceholder={`Search ${workItemSurfaceLabel}`}
				searchControl={sharedWorkItemControls ? { value: workItemSearch, onValueChange: setWorkItemSearch } : undefined}
				allowGroupingInList={sharedWorkItemControls}
				selectedAssigneeIds={selectedAssigneeIds}
				showBoardControls={showBoardContent || Boolean(alternateContent)}
				shownSessionStateIds={shownSessionStateIds}
				showUntracked={showUntracked}
				facepile={isPulse ? (
					<PulseRosterFacepile
						members={PULSE_TIMELINE.members}
						onSelectedMemberIdChange={handlePulseMemberChange}
						selectedMemberId={pulseMemberId}
					/>
				) : undefined}
				filterControl={
					<BoardFilterPopover
						actions={filterActions}
						assignees={filterAssignees}
						assigneePeople={filterAssigneePeople} statusOptions={filterStatusOptions} initialSavedFilters={initialSavedFilters}
						columns={boardColumns}
						compact={compactHeader || headerControlsLayout === "trailing-icons"}
						model={boardFilter.model}
						surfaceLabel={workItemSurfaceLabel}
					/>
				}
				filterSummary={(!isListContent || sharedWorkItemControls) && !isPulse ? <BoardFilterPills conditions={boardFilter.model.conditions} fields={boardFilterFields} onChange={filterActions.setConditions} /> : null}
				modeToggle={insightsEnabled ? (
					<PulseModeToggle
						active={isPulse}
						onToggle={() => {
							if (isPulse) {
								rovoChat?.closeChat();
								updateMode("board");
								return;
							}
							handleOpenTimeline();
						}}
						unreadCount={isPulse ? 0 : timelineUnreadCount}
					/>
				) : undefined}
				surfaceLabel={workItemSurfaceLabel}
				viewTabs={viewTabs}
				moreControlsPlacement={moreControlsPlacement}
				showMoreControls={showMoreControls}
				showCustomizeControl={showCustomizeControl}
				simpleViews={simpleViews}
			/>}
			{showBoardContent ? (showPulseContent ? (
				<ExperimentalPulse
					answers={answers}
					capturedLooseWorkIds={capturedLooseWorkIds}
					initialSnapshotId={pulseFocusSnapshotId}
					isLooseWorkResumable={isLooseWorkResumable}
					isWorkItemInteractive={isInsightsWorkItemInteractive}
					onAsk={handleAsk}
					onCaptureLooseWork={handleCaptureLooseWork}
					onRequestAction={handleRequestAction}
					onResumeLooseWork={onResumeLooseWork}
					onSelectedMemberIdChange={handlePulseMemberChange}
					onWorkItemClick={onInsightsWorkItemClick}
					requestedActionIds={requestedActionIds}
					scope={scope}
					selectedMemberId={pulseMemberId}
					timeline={pulseTimeline}
				/>
			) : (
				<div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
					<SessionColumnPlacementProvider
						enabled={advancedAgentSessionTimeline && !swimlanes && !isListContent && showInFlowAgentSessionColumn && Boolean(agentSessionColumnConfig)}
						titles={filteredBoardColumns.map((column) => column.title)}
					>
						{showInFlowAgentSessionColumn && agentSessionColumnConfig ? (
							<InFlowAgentSessionColumn
								muted={boardCreateActive}
								advancedTimeline={advancedAgentSessionTimeline}
								resizable={agentSessionColumnResizable}
								agentSessionColumn={{
									...agentSessionColumnConfig,
									growUnderlapSurface: isListContent || !swimlanes?.length,
									draggingIds: boardSessionDrag.draggingIds,
									highlightedItemId: suggestSessionBoardLinkOnHover
										? untrackedHoveredSessionId
										: undefined,
									sessionDrag: boardSessionDrag.untrackedBinding,
								}}
								columnFrame={columnChromeStyles.headerFrame}
								paddingBottom={KANBAN_WORK_ITEM_BOTTOM_PADDING}
								paddingTop={withKanbanDropContentGutter(0, columnChromeStyles).paddingTop}
								sessionFlyoutsSuspended={boardSessionDrag.transaction !== null}
								showTrailingShadow={!isListContent && boardContentUnderlapsSessionColumn}
								untrackedDropArmed={boardSessionDrag.transaction?.target?.kind === "untracked"}
							/>
						) : null}
						<RetainedView active={isListContent} retain={retainWorkItemViews}>
							{retainWorkItemViews || isListContent ? (
								renderListContent?.(filteredBoardColumns, {
									groups: workItemGroups,
									agentSessionDropIntent: boardSessionDrag.listDropIntent,
									onTrailingContentUnderlapChange: setListContentUnderlapsPanel,
									scrollEndInset: boardScrollEndInset,
									trailingOverlayRef: agentSessionPanelRef,
								})
							) : null}
						</RetainedView>
						<RetainedView active={!isListContent} retain={retainWorkItemViews}>
							<ExperimentalJiraKanban addAgentLabel={addAgentLabel}
								onCreateActiveChange={handleBoardCreateActiveChange}
								activeCardCode={activeCardCode}
								agentActivityLayout={agentActivityLayout}
								boardAgentSessionDrag={boardSessionDrag}
								untrackedSessions={agentSessionColumnConfig?.items}
								proximityHighlightedSessionId={suggestSessionBoardLinkOnHover
									? untrackedHoveredSessionId
									: null}
								proximityHighlightedWorkItemKey={suggestSessionBoardLinkOnHover
									? untrackedHoveredWorkItemKey
									: null}
								suggestSessionBoardLinkOnHover={suggestSessionBoardLinkOnHover}
								scrollEndInset={boardScrollEndInset}
								proximityAgentSession={{
									actionableSessionIds: proximityActionableSessionIds,
									capturedItemIds: capturedLooseWorkIds,
									onCreateWorkItem: agentSessionHandlers.onCreateWorkItem,
									onLinkWorkItem: agentSessionHandlers.onLinkWorkItem,
									onSubtasks: agentSessionHandlers.onSubtasks,
									showUntrackedWorkFooter: showAgentSessionFlyoutFooter,
								}}
								agents={agents}
								ariaLabel={ariaLabel}
								assignedAgentIdsByColumn={columnAgentAssignments}
								boardColumns={filteredBoardColumns}
								swimlanes={swimlanes}
								onCardSummaryChange={controlledBoardColumns === undefined || onBoardColumnsChange ? (issueKey, summary) => updateBoardColumns((columns) => columns.map((column) => ({ ...column, cards: column.cards.map((card) => card.code === issueKey ? { ...card, title: summary } : card) }))) : undefined}
								createWorkItemColumns={boardColumns}
								createWorkItemAssignees={assignees}
								inlineCreateComponent={inlineCreateComponent}
								cardGenerativeActionFooterActions={cardGenerativeActionFooterActions}
								cardGenerativeActionPinnedAgentIds={cardGenerativeActionPinnedAgentIds}
								cardMoreMenuActions={issueSelectionAppearance === "fused-backdrop" && (controlledBoardColumns === undefined || onBoardColumnsChange)
									? { onArchive: handleCardRemove, onDelete: handleCardRemove }
									: undefined}
								onCardsRemove={controlledBoardColumns === undefined || onBoardColumnsChange ? handleCardsRemove : undefined} onCardsReorder={controlledBoardColumns === undefined || onBoardColumnsChange ? handleCardsMove : undefined}
								cardGenerativeActionPresentation={cardGenerativeActionPresentation} iconScale={iconScale} cardAppearance={cardAppearance}
								showPriorityIndicator={showPriorityIndicator}
								showFooterMetadata={showFooterMetadata}
								collapsedColumns={displayedCollapsedColumns}
								columnChrome={columnChrome} columnSizing={columnSizing} columnWidth={columnWidth}
								contentAlignment={boardOnly ? "center" : "start"}
								createdCardArrival={createdCardArrival ?? undefined}
								createWorkItemDropZoneLabel={onBoardAgentSessionCreate
									? createWorkItemDropZoneLabel
									: undefined}
								detachedAgentSessionsByCard={proximityAgentSessionsByCard}
								onCollapsedColumnsChange={handleCollapsedColumnsChange}
								onCreatedCardArrivalComplete={handleCreatedCardArrivalComplete}
								onCreateWorkItem={boardMenuWorkItem.onCreateColumnWorkItem}
								draggedCardCode={draggedCard?.card.code ?? null}
								issueDragTransitions={issueDragTransitions}
								issueMoveVisual={issueMoveVisual}
								issueDropMotion={issueDropMotion}
								issueMoveRequest={issueMoveRequest}
								onIssueMove={issueMoveRequest && (controlledBoardColumns === undefined || onBoardColumnsChange) ? handleCardsMove : undefined}
								issueSelectionAppearance={issueSelectionAppearance}
								selectedCardCodes={selection.selectedCardCodes}
								onCardClick={handleCardClick}
								onCardAgentActivityViewChat={onCardAgentActivityViewChat}
								onCardAssignedAgentIdsChange={onCardAssignedAgentIdsChange}
								onCardCreateCloudSession={onCardCreateCloudSession}
								onCardAgentDoneRunView={onCardAgentDoneRunView}
								onCardGenerativeActionSubmit={onCardGenerativeActionSubmit}
								onCardAgentSessionLink={onCardAgentSessionLink
									? handleCardAgentSessionLink
									: undefined}
								onCardAgentSessionMove={onCardAgentSessionMove
									? handleCardAgentSessionMove
									: undefined}
								onCardAgentSessionUnlink={onCardAgentSessionUnlink
									? handleCardAgentSessionUnlink
									: undefined}
								showAgentSessionUnlinkWell={showAgentSessionUnlinkWell} subtaskChrome={subtaskChrome}
								onCardSelect={handleCardSelect}
								onCardDragStart={handleCardDragStart}
								onCardDrop={handleCardDrop}
								onCardDragEnd={handleCardDragEnd}
								onAutoArrange={autoArrangeEnabled && (controlledBoardColumns === undefined || onBoardColumnsChange) ? handleAutoArrange : undefined}
								onCreateAgent={handleCreateColumnAgent}
								onScrollUnderlapChange={setBoardContentUnderlapsSessionColumn}
								onToggleColumnAgent={handleToggleColumnAgent}
								renderAgentActivityIndicator={renderAgentActivityIndicator}
								paddingTop={boardOnly ? token("space.300") : 0} paddingBottom={KANBAN_WORK_ITEM_BOTTOM_PADDING}
								selectionToolbar={{
									getStatusVariant,
									onSelectAll,
									dismissOnEscape: issueSelectionAppearance === "fused-backdrop" ? false : undefined,
									onAgentAssignmentChange: handleSelectedCardsAgentAssignmentChange,
									onBrowseAgents: cardGenerativeActionFooterActions?.onBrowseAgents,
									onCreateAgent: cardGenerativeActionFooterActions?.onCreateAgent,
									onClearSelection,
									onStatusChange: handleSelectedCardsStatusChange,
									selectedAgentIds,
								}}
							/>
						</RetainedView>
					</SessionColumnPlacementProvider>
				</div>
			)) : alternateContent?.render(filteredBoardColumns, workItemGroups)}
			{/* Docked rail: last child so it stacks above list column controls at the same z. */}
			{showAgentSessionPanel && agentSessionColumnConfig ? (
				<JiraSessionFlyoutSuspensionProvider
					suspended={boardSessionDrag.transaction !== null}
				>
					<AgentSessionPanel
						agentSessionColumn={{
							...agentSessionColumnConfig,
							draggingIds: boardSessionDrag.draggingIds,
							sessionDrag: boardSessionDrag.untrackedBinding,
						}}
						collapsed={displayedAgentSessionColumnCollapsed}
						onCollapsedChange={handleAgentSessionColumnCollapsedChange}
						onExpandedWidthChange={setAgentSessionPanelWidthPx}
						ref={agentSessionPanelRef}
						sessionDragging={boardSessionDrag.transaction !== null}
						showLeadingScrollFade={isListContent && listContentUnderlapsPanel}
						topInset={BOARD_HEADER_TAB_STRIP_BOTTOM_PX}
						untrackedDropArmed={boardSessionDrag.transaction?.target?.kind === "untracked"}
					/>
				</JiraSessionFlyoutSuspensionProvider>
			) : null}
		</div>
	);
}
