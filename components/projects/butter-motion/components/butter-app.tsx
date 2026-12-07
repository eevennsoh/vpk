"use client";

import BacklogIcon from "@atlaskit/icon/core/backlog";
import { useInstantLayoutTransition, useInstantTransition } from "motion/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";

import { RovoChatProvider } from "@/app/contexts/context-rovo-chat";
import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import type { AgentSessionItem } from "@/components/blocks/agent-session";
import { AGENT_BRAND_TINT_FALLBACK, resolveAgentBrandTintColor, resolveAgentTintSeed } from "@/components/blocks/agent-session/agent-brand-tint";
import { mapSkillToMentionItem } from "@/components/blocks/editor-palette/data/mention-sources";
import { JiraInlineCreate } from "@/components/blocks/jira-inline-create";
import type {
	JiraIssueAgentActivity,
	JiraIssueCompletedAgentRun,
} from "@/components/blocks/jira-issue";
import { toJiraIssueDemoAttachedActivity } from "@/components/blocks/jira-issue/agent-session-demo-attach";
import type { JiraIssueAgentSessionRef } from "@/components/blocks/jira-issue/agent-session-transfer";
import { ButterInlineAgentPickerContext } from "@/components/blocks/jira-issue/project-butter-inline-picker-context";
import type { JiraKanbanCardData } from "@/components/blocks/jira-kanban";
import { countNeedsInputAgents } from "@/components/blocks/jira-kanban/experimental/lib/board-agent-filter";
import ExperimentalJiraKanbanPage from "@/components/blocks/jira-kanban/experimental/page";
import {
	isPulseAgentSession,
	type PulseLooseWork,
} from "@/components/blocks/jira-kanban/experimental/pulse/types";
import { mergeJiraKanbanAgentCatalog } from "@/components/blocks/jira-kanban/lib/agent-catalog";
import { linkJiraKanbanAgentSession, moveJiraKanbanAgentSession, unlinkJiraKanbanAgentSession } from "@/components/blocks/jira-kanban/state";
import {
	useJiraListRowFlashSource,
	type JiraListAssignedAgent,
	type JiraListInsertion,
} from "@/components/blocks/jira-list";
import { WORK_ITEM_SKILLS } from "@/components/blocks/jira-work-item/lib/work-item-picker-options";
import { PROJECT_BUTTER_ASSIGNEES } from "@/components/blocks/jira-work-item/project-butter/assignee-people";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { PROJECT_BUTTER_JOURNEY_PULL_REQUEST } from "@/components/blocks/jira-work-item/project-butter/development-journey-model";
import type { RelatedItemOpener } from "@/components/blocks/jira-work-item/project-butter/related-model";
import { useDesignVariants } from "@/components/hooks/use-design-variants";
import { butterRelatedCatalog } from "@/components/projects/butter-motion/data/related-scope";
import { MountOnFirstUse } from "@/components/projects/shared/components/mount-on-first-use";
import { getMentionChildItems } from "@/components/ui-custom/rich-text-editor/menus";

import { statusVariant } from "@/components/blocks/jira-work-item/team-eu26/components/detail-field-editor-data";
import { renderEu26HeaderAssignee } from "@/components/projects/shared/components/eu26-header-assignee";
import { useButterScriptedCreation } from "./butter-scripted-creation";
import { ButterSessionPromptObserver } from "./butter-session-prompt-observer";
import { ButterWorkItemSurface, type ButterWorkItemHandle } from "./butter-work-item-surface";
import { HeaderLanyards } from "./header-lanyards";

import { BUTTER_CHAT_AGENT_PROFILES, BUTTER_DIRECTORY_AGENT_PROFILES, resolveButterChatAgentId } from "@/components/projects/butter-motion/data/chat-agent-profiles";
import { BUTTER_BOARD_AGENTS, BUTTER_PAY_112_THINKING_MESSAGE_ID, BUTTER_SUGGESTION_DEMO_KEY, butterPay112WorkingParts, getButterPay112ClarificationReply, toButterAgentActivityFromSession } from "@/components/projects/butter-motion/data/presentation-board";
import { useButterAssignmentMove } from "@/components/projects/butter-motion/hooks/use-butter-assignment-move";
import { useButterJourneyReplay } from "@/components/projects/butter-motion/hooks/use-butter-journey-replay";
import { applyAssignedAgentIdsToCard, assignedAgentsFromCard, resumeButterPay112 } from "@/components/projects/butter-motion/lib/list-rows";
import { useJgpAgentChatDemo } from "@/components/projects/jira-golden-journey-v1/hooks/use-jira-golden-journey-v1-agent-chat-demo";
import { JiraViewTabs } from "@/components/projects/jira/components/jira-header";
import {
	DEFAULT_JIRA_WORK_ITEM_VIEW,
	getJiraTabs,
	type JiraWorkItemView,
} from "@/components/projects/jira/data/tabs";
import {
	getJiraWorkItemsTabLabel,
	resolveJiraTab,
} from "@/components/projects/jira/lib/jira-tab-model";
import AppLayout from "@/components/projects/page";
import { cn } from "@/lib/utils";
import { renderButterAgentActivityIndicator } from "../data/agent-activity-indicators";
import { BUTTER_SEEDED_AGENT_SESSION_OVERRIDES } from "../data/agent-session-sync";
import { BUTTER_DEFAULT_REPORTER, BUTTER_PAY_CURRENT_USER } from "../data/current-user";
import { applyMerchantJourneyToBoard, merchantJourneyAuthoredCard, merchantJourneyChatSnapshot, merchantJourneyJumpColumns, workItemChatSnapshot, type MerchantJourneyPhase } from "../data/merchant-journey";
import {
	BUTTER_PAY_BOARD_AGENTS,
	BUTTER_PAY_HEADER_ASSIGNEES,
	BUTTER_PAY_SESSION_MEMBER_ID_BY_ASSIGNEE_ID,
	BUTTER_PAY_SESSION_MEMBERS,
	toButterDetachedAgentSession,
} from "../data/presentation-story";
import { BUTTER_SAVED_FILTERS } from "../data/saved-filters";
import {
	WAC_AGENT_SESSION_SYNC_SOURCE,
	WAC_BOARD_TITLE,
	WAC_CURRENT_USER,
	WAC_HEADER_ASSIGNEES,
	WAC_SEEDED_AGENT_SESSION_OVERRIDES,
	WAC_SESSION_MEMBERS,
} from "../data/wac-content";
import { useButterAgentSessionSync } from "../hooks/use-butter-agent-session-sync";
import { useButterContent } from "../hooks/use-butter-content";
import { useButterGenerativeActions } from "../hooks/use-butter-generative-actions";
import { useButterList } from "../hooks/use-butter-list";
import { agentAddedSuggestion } from "../lib/agent-added-suggestion";
import { ButterList } from "./butter-list";

import { DEFAULT_SKILLS } from "@/app/data/directory";
import type { ComponentProps } from "react";

const AgentsDirectoryDialog = dynamic(() => import("@/components/blocks/agent-directory").then((module) => module.AgentsDirectoryDialog));
const SkillDirectoryDialog = dynamic(() => import("@/components/blocks/skill-directory").then((module) => module.SkillDirectoryDialog));
const ButterBacklog = dynamic(() => import("./butter-backlog"));

const WAC_DEFAULT_REPORTER = { name: WAC_CURRENT_USER.name, avatarUrl: WAC_CURRENT_USER.avatarSrc };
const BUTTER_FILTER_ASSIGNEES = PROJECT_BUTTER_ASSIGNEES;
const BUTTER_FILTER_STATUSES = ["To do", "In progress", "In review", "Done"] as const;
const WAC_FILTER_ASSIGNEES = [...PROJECT_BUTTER_ASSIGNEES, WAC_DEFAULT_REPORTER];
const BUTTER_WORK_ITEM_TABS = getJiraTabs(false).filter((tab) => tab.view === "board" || tab.view === "list");
const BUTTER_BACKLOG_TAB = "Backlog";
const BUTTER_TABS = [
	{ label: BUTTER_BACKLOG_TAB, icon: BacklogIcon, hasContent: true },
	...BUTTER_WORK_ITEM_TABS,
];
const BUTTER_DEFAULT_TAB_LABEL = getJiraWorkItemsTabLabel(BUTTER_WORK_ITEM_TABS);
const BUTTER_ADD_AGENT_LABEL = "Add agent";
const BUTTER_PINNED_CODING_AGENT_IDS = BUTTER_PAY_BOARD_AGENTS.map((agent) => agent.id);
const BUTTER_SETTINGS_DESIGN_VARIANT_IDS = [
	"kanbanBackground",
	"advancedTimeline",
	"agentSessionColumnResizing",
	"manualLink",
	"autoArrange",
	"sessionStroke",
	"sessionBloom",
	"sessionProximity",
	"sessionPeel",
	"moveVisual",
] as const;
const isButterLooseWorkResumable = () => true;

export default function ButterApp(props: ComponentProps<typeof ButterAppContent>) {
	const scriptedCreation = useButterScriptedCreation();
	return <RovoChatProvider agentProfiles={scriptedCreation?.agents.length ? [...BUTTER_CHAT_AGENT_PROFILES, ...scriptedCreation.agents] : BUTTER_CHAT_AGENT_PROFILES}><ButterAppContent {...props} /></RovoChatProvider>;
}

function ButterAppContent({ ref, onBoardCreateActiveChange, standaloneView, collapsedColumns, onCollapsedColumnsChange, phase, pullRequestVisible, setPhase, onStartChecks, journeySession, setJourneySession, journeyControls, autoFixEnabled, setAutoFixEnabled, autoMergeEnabled, setAutoMergeEnabled }: Readonly<{
	onBoardCreateActiveChange: (active: boolean) => void;
	ref: Ref<{ selectStep: (step: number) => void; cancelReplay: () => void }>;
	standaloneView?: "list" | "drag-drop";
	collapsedColumns: ReadonlySet<string>;
	onCollapsedColumnsChange: (columns: ReadonlySet<string>) => void;
	phase: MerchantJourneyPhase;
	pullRequestVisible: boolean;
	setPhase: React.Dispatch<React.SetStateAction<MerchantJourneyPhase>>;
	onStartChecks: () => void;
	journeySession?: ProjectButterSessionItem;
	setJourneySession: React.Dispatch<React.SetStateAction<ProjectButterSessionItem | undefined>>;
	journeyControls: React.ReactNode;
	autoFixEnabled: boolean;
	setAutoFixEnabled: React.Dispatch<React.SetStateAction<boolean>>;
	autoMergeEnabled: boolean;
	setAutoMergeEnabled: React.Dispatch<React.SetStateAction<boolean>>;
}>): React.ReactElement {
	const dragDropScene = standaloneView === "drag-drop";
	const boardOnly = standaloneView === "list";
	const router = useRouter();
	const scriptedCreation = useButterScriptedCreation();
	const { designVariants } = useDesignVariants();
	const { activeSessionId, chatContextBar, externalThinkingMessageId, isSwitchingSession, openAgentChat, setSessionThinking } = useJgpAgentChatDemo();
	const [agentsDirectoryOpen, setAgentsDirectoryOpen] = useState(false);
	const [skillDirectoryOpen, setSkillDirectoryOpen] = useState(false);
	const browseAgents = useCallback(() => setAgentsDirectoryOpen(true), []);
	const createAgent = useCallback(() => { if (process.env.NEXT_PUBLIC_BUTTER_SCRIPTED_DEMO === "true" && scriptedCreation) { setAgentsDirectoryOpen(false); scriptedCreation.open("agent"); } else router.push("/studio"); }, [router, scriptedCreation]);
	const createSkill = useCallback(() => { if (process.env.NEXT_PUBLIC_BUTTER_SCRIPTED_DEMO === "true" && scriptedCreation) { setSkillDirectoryOpen(false); scriptedCreation.open("skill"); } else router.push("/skills"); }, [router, scriptedCreation]);
	const workItemRef = useRef<ButterWorkItemHandle>(null);
	const startInstantLayoutTransition = useInstantLayoutTransition();
	const pendingWorkItemAssignment = useRef<Readonly<{ issueKey: string; session: AgentSessionItem; journey: boolean }> | null>(null);
	const [agentAssignmentRequest, setAgentAssignmentRequest] = useState<Readonly<{ issueKey: string; session: AgentSessionItem }>>();
	const [addedBoardAgent, setAddedBoardAgent] = useState<Readonly<{ agent: AgentSessionItem["agent"]; activity: JiraIssueAgentActivity; card: JiraKanbanCardData }> | null>(null);
	const boardAgents = useMemo(() => scriptedCreation?.agents.length ? [...BUTTER_BOARD_AGENTS, ...scriptedCreation.agents] : BUTTER_BOARD_AGENTS, [scriptedCreation?.agents]);
	const agentCatalog = useMemo(() => mergeJiraKanbanAgentCatalog(boardAgents), [boardAgents]);
	const openButterWorkItem = useCallback((card: JiraKanbanCardData, columnTitle: string) => {
		pendingWorkItemAssignment.current = null;
		setAgentAssignmentRequest(undefined);
		setAddedBoardAgent(null);
		workItemRef.current?.open(card.code === BUTTER_SUGGESTION_DEMO_KEY ? merchantJourneyAuthoredCard(card) : card, columnTitle);
	}, []);
	const {
		backlogOrder,
		boardColumns,
		contentMode,
		detachedActivitiesByIdRef,
		detachedAgentSessionsByCard,
		moveBacklogItems,
		updateBacklogOrder,
		setBoardColumns,
		setDetachedAgentSessionsByCard,
		toggleWacContent,
		wacContent,
	} = useButterContent();
	const { issueMoveRequest, onBoardAssignedAgentIdsChange, onBoardColumnsChange, onSelectedCardsAgentAssign, queueUpdate, startAgentSession } = useButterAssignmentMove({
		agents: boardAgents,
		boardColumns,
		setBoardColumns,
	});
	const { active: replayActive, boardPhase, cancel: cancelReplay, start: startReplay } = useButterJourneyReplay({ boardColumns, journeySession, phase, queueUpdate, setBoardColumns, wacContent });
	useEffect(() => {
		if (!replayActive && !wacContent && (boardPhase !== "invoke" || journeySession)) {
			const shownPhase = boardPhase === "pr" && !pullRequestVisible ? "working" : boardPhase;
			setBoardColumns((columns) => applyMerchantJourneyToBoard(columns, shownPhase, journeySession ? toButterAgentActivityFromSession(journeySession) : undefined));
		}
	}, [boardPhase, journeySession, pullRequestVisible, replayActive, setBoardColumns, wacContent]);
	const revealedBoardPhase = useRef<MerchantJourneyPhase | null>(null);
	useEffect(() => {
		if (replayActive || wacContent || !["working", "pr", "merged"].includes(boardPhase)) { revealedBoardPhase.current = null; return; }
		const column = boardPhase === "merged" ? "Done" : "In progress";
		if (revealedBoardPhase.current === boardPhase || !boardColumns.some((item) => item.title === column && item.cards.some((card) => card.code === BUTTER_SUGGESTION_DEMO_KEY))) return;
		const frame = window.requestAnimationFrame(() => {
			revealedBoardPhase.current = boardPhase;
			document.querySelector<HTMLElement>(`[data-butter-board-surface] [data-issue-key="${BUTTER_SUGGESTION_DEMO_KEY}"][data-board-column-title="${column}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
		});
		return () => window.cancelAnimationFrame(frame);
	}, [boardColumns, boardPhase, replayActive, wacContent]);
	// Same selector the Needs input focus uses, so the count names the rows it shows.
	const needsInputCount = countNeedsInputAgents(boardColumns);
	const {
		composerPrefillRequest,
		prefillComposerText,
		handleCardGenerativeActionSubmit,
		handleComposerPrefillConsumed,
	} =
		useButterGenerativeActions({
			openAgentChat,
			setBoardColumns,
			onStartAgentSession: startAgentSession,
		});
	const cardGenerativeActionFooterActions = {
		onBrowseAgents: browseAgents,
		onBrowseSkills: () => setSkillDirectoryOpen(true),
		onCreateAgent: createAgent,
		onCreateSkill: createSkill,
		...(scriptedCreation?.skills.length ? { skills: getMentionChildItems({ skill: [...WORK_ITEM_SKILLS, ...scriptedCreation.skills].map(mapSkillToMentionItem) }, "skill") } : {}),
	};
	// Team EU 26 keeps its page structure fixed: Board and List remain sibling
	// tabs, untracked work remains an in-flow column, and standard kanban chrome
	// stays on. Only the timeline interaction model is user-configurable.
	const tabs = BUTTER_TABS;
	const createWorkItemDropZoneLabel = "Drop to create work item";
	const [workItemView, setWorkItemView] = useState<JiraWorkItemView>(DEFAULT_JIRA_WORK_ITEM_VIEW);
	const [selectedTabLabel, setSelectedTabLabel] = useState(BUTTER_DEFAULT_TAB_LABEL);
	const backlogPanelId = useId();
	const startInstantTransition = useInstantTransition();
	const activeTab = resolveJiraTab(tabs, selectedTabLabel, workItemView);
	const tabOwnsView = activeTab?.view !== undefined;
	const activeView = dragDropScene ? "board" : standaloneView ?? activeTab?.view ?? workItemView;
	const showBacklog = !dragDropScene && !boardOnly && activeTab?.label === BUTTER_BACKLOG_TAB;
	const showBoardContent = dragDropScene || boardOnly || (!showBacklog && activeTab?.hasContent === true);
	const [agentSessionColumnInteracting, setAgentSessionColumnInteracting] = useState(false);
	const defaultSessionSync = useButterAgentSessionSync({
		active: showBoardContent && !wacContent,
		paused: agentSessionColumnInteracting,
	});
	const wacSessionSync = useButterAgentSessionSync({
		active: showBoardContent && wacContent,
		paused: agentSessionColumnInteracting,
		source: WAC_AGENT_SESSION_SYNC_SOURCE,
	});
	const { settled: agentSessionsSettled, reviewAgentSessions, newAgentSessionIds, stateChangeVersions, syncedAgentSessions } = wacContent ? wacSessionSync : defaultSessionSync;
	const handleTabChange = useCallback((tabLabel: string) => {
		const tabView = tabs.find((tab) => tab.label === tabLabel)?.view;
		if (!tabView) {
			setSelectedTabLabel(tabLabel);
			return;
		}

		// Board and List keep their DOM through React Activity. Block Motion's
		// cross-view projection so a hidden chin cannot become the next FLIP origin.
		startInstantTransition(() => {
			setSelectedTabLabel(tabLabel);
			setWorkItemView(tabView);
		});
	}, [startInstantTransition, tabs]);
	const [resumeAnnouncement, setResumeAnnouncement] = useState("");
	// Team EU presents every unlinked session as locally resumable, even when the
	// fixture names a teammate's machine. The card owns the clipboard copy and
	// its own "Copied" label, so the announcement here is the only thing a screen
	// reader hears.
	const handleResumeLooseWork = useCallback((item: PulseLooseWork) => {
		if (!isPulseAgentSession(item)) return;
		setResumeAnnouncement(
			`Resume command copied for ${item.title}. Paste it in a terminal on ${item.machineName} to continue the session.`,
		);
	}, []);
	const handleViewChat = useCallback((activity: JiraIssueAgentActivity, card: JiraKanbanCardData) => {
		if (activity.host === "local") return;
		openAgentChat({
			sessionId: activity.id,
			agentId: resolveButterChatAgentId({ name: activity.name }, activity.id),
			agentName: activity.name,
			issueKey: card.code,
			issueSummary: card.title,
			intro: activity.message,
			request: activity.prompt,
			question: activity.question,
			...(card.code === "PAY-999" && activity.id === journeySession?.id && activity.state === "working" && !activity.waitingForPrompt && (phase === "starting" || phase === "working") ? { recordedSession: merchantJourneyChatSnapshot(activity) } : {}),
		});
	}, [journeySession?.id, openAgentChat, phase]);
	const handleClarificationIntercept = useCallback((prompt: string) => {
		const reply = activeSessionId === "PAY-112:review-agent" ? getButterPay112ClarificationReply(prompt) : undefined;
		return reply ? {
			handled: true,
			assistantReply: reply,
			assistantPartStages: [
				{ delayMs: 0, getAssistantParts: () => [{ type: "text" as const, text: reply, state: "done" as const }] },
				{ delayMs: 700, startsNewAssistantMessage: true, assistantMessageId: BUTTER_PAY_112_THINKING_MESSAGE_ID, getAssistantParts: ({ startedAt }: { startedAt: Date }) => butterPay112WorkingParts(startedAt) },
			],
			onApply: () => {
				setSessionThinking("PAY-112:review-agent", BUTTER_PAY_112_THINKING_MESSAGE_ID);
				if (activeView === "board" && showBoardContent && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
					queueUpdate("PAY-112", resumeButterPay112, undefined, "fade", "trace");
				} else {
					setBoardColumns(resumeButterPay112);
				}
			},
		} : { handled: false };
	}, [activeSessionId, activeView, queueUpdate, setBoardColumns, setSessionThinking, showBoardContent]);
	const handleCardCreateCloudSession = useCallback((agent: AgentSelectorAgent, card: JiraKanbanCardData) => {
		const session: AgentSessionItem = {
			id: `${card.code}:${crypto.randomUUID()}`,
			agent: { id: agent.id, kind: "agent", name: agent.name, avatarSrc: agent.avatarSrc, brandName: agent.brandName, vpkLogo: agent.vpkLogo },
			title: card.title,
			state: "running",
			host: "cloud",
			startedAtMs: Date.now(),
			timeLabel: "Just now",
			invokedBy: { name: BUTTER_PAY_CURRENT_USER.name, avatarSrc: BUTTER_PAY_CURRENT_USER.avatarSrc },
		};
		const activity = { ...toButterAgentActivityFromSession(session), waitingForPrompt: true };
		startAgentSession(card.code, activity);
		setAddedBoardAgent({ agent: session.agent, activity, card });
	}, [startAgentSession]);
	const handleSessionPrompt = useCallback((sessionId: string, prompt: string) => {
		if (!prompt.trim()) return;
		setBoardColumns((columns) => {
			if (!columns.some((column) => column.cards.some((card) => card.agentActivities?.some((activity) => activity.id === sessionId && activity.waitingForPrompt)))) return columns;
			return columns.map((column) => {
				if (!column.cards.some((card) => card.agentActivities?.some((activity) => activity.id === sessionId && activity.waitingForPrompt))) return column;
				return { ...column, cards: column.cards.map((card) => {
					if (!card.agentActivities?.some((activity) => activity.id === sessionId && activity.waitingForPrompt)) return card;
					return { ...card, agentActivities: card.agentActivities.map((activity) => activity.id === sessionId && activity.waitingForPrompt ? { ...activity, state: "working", waitingForPrompt: false, prompt } : activity) };
				}) };
			});
		});
	}, [setBoardColumns]);
	const handleViewCompletedRun = useCallback((run: JiraIssueCompletedAgentRun) => {
		openAgentChat({
			agentId: run.agentName.toLowerCase().replace(/\s+/g, "-"),
			agentName: run.agentName,
			issueKey: run.issueKey,
			issueSummary: run.issueSummary,
			intro: run.description,
		});
	}, [openAgentChat]);
	const handleListAssignedAgentSelect = useCallback((
		issueKey: string,
		agent: JiraListAssignedAgent,
	) => {
		if (agent.host === "local") return;
		const card = boardColumns
			.flatMap((column) => column.cards)
			.find((candidate) => candidate.code === issueKey);
		if (!card) {
			openAgentChat({
				agentId: agent.id,
				agentName: agent.name,
				issueKey,
				issueSummary: "",
			});
			return;
		}

		const activity = card.agentActivities?.find((candidate) => (
			candidate.id === agent.id
			|| candidate.id.endsWith(`:${agent.id}`)
			|| candidate.name === agent.name
		));
		if (activity) {
			handleViewChat(activity, card);
			return;
		}

		const run = card.agentDoneRuns?.find((candidate) => (
			candidate.id === agent.id
			|| candidate.agentName === agent.name
		));
		if (run) {
			handleViewCompletedRun(run);
			return;
		}

		openAgentChat({
			agentId: agent.id,
			agentName: agent.name,
			issueKey: card.code,
			issueSummary: card.title,
		});
	}, [boardColumns, handleViewChat, handleViewCompletedRun, openAgentChat]);
	const handleListIssueOpen = useCallback((issueKey: string) => {
		for (const column of boardColumns) {
			const card = column.cards.find((candidate) => candidate.code === issueKey);
			if (card) { openButterWorkItem(card, column.title); return; }
		}
	}, [boardColumns, openButterWorkItem]);
	const { flash: listRowFlash, flashRow: flashListRow } = useJiraListRowFlashSource();
	const handleListAgentAssigned = useCallback((issueKey: string, agent: AgentSelectorAgent) => {
		const card = boardColumns.flatMap((column) => column.cards).find((candidate) => candidate.code === issueKey);
		if (card) {
			const ids = assignedAgentsFromCard(card, agentCatalog).map((assigned) => assigned.id);
			const next = applyAssignedAgentIdsToCard(card, [...ids, agent.id], agentCatalog);
			const previousIds = new Set(card.agentActivities?.map((activity) => activity.id));
			const activity = next.agentActivities?.find((candidate) => !previousIds.has(candidate.id));
			if (activity) setAddedBoardAgent({ agent: { id: agent.id, kind: "agent", name: agent.name, avatarSrc: agent.avatarSrc, brandName: agent.brandName, vpkLogo: agent.vpkLogo }, activity, card });
		}
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const tint = resolveAgentBrandTintColor(resolveAgentTintSeed(agent)) ?? AGENT_BRAND_TINT_FALLBACK;
		flashListRow(issueKey, tint, "sweep");
	}, [agentCatalog, boardColumns, flashListRow]);
	const handleWorkItemSessionStart = useCallback((issueKey: string, session: ProjectButterSessionItem) => {
		const card = boardColumns.flatMap((column) => column.cards).find((candidate) => candidate.code === issueKey);
		if (!card || card.agentActivities?.some((activity) => activity.id === session.id)) return;
		const journey = !dragDropScene && !wacContent && !boardOnly && issueKey === BUTTER_SUGGESTION_DEMO_KEY && session.agent.name === "Claude" && phase === "invoke";
		pendingWorkItemAssignment.current = { issueKey, session, journey };
		if (journey) { setJourneySession(session); setPhase("starting"); }
		else startAgentSession(issueKey, toButterAgentActivityFromSession(session), { animate: !showBacklog });
	}, [boardColumns, boardOnly, dragDropScene, phase, setJourneySession, setPhase, showBacklog, startAgentSession, wacContent]);
	const handleWorkItemClose = useCallback(() => {
		const pending = pendingWorkItemAssignment.current;
		pendingWorkItemAssignment.current = null;
		if (!pending || showBacklog) return;
		if (activeView === "list") {
			const { issueKey, session } = pending;
			const tint = resolveAgentBrandTintColor(resolveAgentTintSeed(session.agent)) ?? AGENT_BRAND_TINT_FALLBACK;
			if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) flashListRow(issueKey, `color-mix(in srgb, ${tint} 28%, transparent)`);
		} else if (!pending.journey) {
			setAgentAssignmentRequest(pending);
		}
	}, [activeView, flashListRow, showBacklog]);
	useImperativeHandle(ref, () => ({ cancelReplay, selectStep: (step) => {
		startReplay(step);
		const jumped = wacContent ? null : merchantJourneyJumpColumns(boardColumns, step, journeySession ? toButterAgentActivityFromSession(journeySession) : undefined);
		if (jumped) startInstantLayoutTransition(() => flushSync(() => setBoardColumns(jumped)));
		const columns = jumped ?? boardColumns;
		const column = columns.find((candidate) => candidate.cards.some((card) => card.code === BUTTER_SUGGESTION_DEMO_KEY));
		const card = column?.cards.find((candidate) => candidate.code === BUTTER_SUGGESTION_DEMO_KEY);
		if (!card || !column) return;
		if (step === 1 || step === 2 || step === 4) {
			workItemRef.current?.close();
			handleTabChange("Board");
		}
		else openButterWorkItem(card, column.title);
	} }), [boardColumns, cancelReplay, handleTabChange, journeySession, openButterWorkItem, setBoardColumns, startInstantLayoutTransition, startReplay, wacContent]);
	const openRelatedItem = useCallback<RelatedItemOpener>((issueKey) => {
		for (const column of boardColumns) {
			const card = column.cards.find((candidate) => candidate.code === issueKey);
			if (card) return () => openButterWorkItem(card, column.title);
		}
		return undefined;
	}, [boardColumns, openButterWorkItem]);
	const relatedCatalog = useMemo(() => butterRelatedCatalog(boardColumns), [boardColumns]);
	const {
		createBoardFromAgentSession,
		createFromAgentSession,
		getProps: getListProps,
		onAssignedAgentIdsChange: onListAssignedAgentIdsChange,
		onVisibleRowsChange,
	} = useButterList({
		agents: boardAgents,
		boardColumns,
		contentMode,
		listAriaLabel: wacContent ? "Checkout roadmap work items list" : undefined,
		onAgentAssigned: handleListAgentAssigned,
		onAssignedAgentSelect: handleListAssignedAgentSelect,
		onBrowseAgents: browseAgents,
		onCreateAgent: createAgent,
		onIssueOpen: handleListIssueOpen,
		setBoardColumns,
	});
	// Sessions dropped into the list neither select the rows they land in nor
	// leave a badge behind, so the flash carries the acknowledgement. One drop of
	// three marked sessions publishes one flash covering all three rows.
	//
	// It only reaches rows the list is rendering. Board-created cards are
	// assigned to Venn (the prototype current user), so the matching assignee
	// filter keeps the new row visible long enough for this acknowledgement.
	// Unlink always lands in `detachedAgentSessionsByCard`. The Untracked list
	// reads that map, so the session reappears there immediately. Proximity
	// stays off, so it never parks beside the card.
	const handleAgentSessionUnlink = useCallback((session: { id: string }, card: JiraKanbanCardData) => {
		const activity = card.agentActivities?.find((candidate) => candidate.id === session.id);
		if (!activity) return;
		const detachedSession = toButterDetachedAgentSession(activity, card);
		detachedActivitiesByIdRef.current = {
			...detachedActivitiesByIdRef.current,
			[activity.id]: activity,
		};
		setDetachedAgentSessionsByCard((current) => {
			const currentSessions = current[card.code] ?? [];
			return currentSessions.some((candidate) => candidate.id === detachedSession.id)
				? current
				: { ...current, [card.code]: [...currentSessions, detachedSession] };
		});
		setBoardColumns((columns) => unlinkJiraKanbanAgentSession(columns, card.code, session.id));
	}, [detachedActivitiesByIdRef, setBoardColumns, setDetachedAgentSessionsByCard]);
	const consumeDetachedAgentSession = useCallback((session: AgentSessionItem) => {
		const activity = detachedActivitiesByIdRef.current[session.id]
			?? toJiraIssueDemoAttachedActivity(session);
		if (session.id in detachedActivitiesByIdRef.current) {
			const rest = { ...detachedActivitiesByIdRef.current };
			delete rest[session.id];
			detachedActivitiesByIdRef.current = rest;
		}
		setDetachedAgentSessionsByCard((current) => {
			let changed = false;
			const next: Record<string, readonly AgentSessionItem[]> = {};
			for (const [cardCode, sessions] of Object.entries(current)) {
				const nextSessions = sessions.filter((candidate) => candidate.id !== session.id);
				if (nextSessions.length !== sessions.length) {
					changed = true;
				}
				if (nextSessions.length > 0) {
					next[cardCode] = nextSessions;
				}
			}
			return changed ? next : current;
		});
		return activity;
	}, [detachedActivitiesByIdRef, setDetachedAgentSessionsByCard]);
	const handleAgentSessionLink = useCallback((session: AgentSessionItem, card: JiraKanbanCardData) => {
		const activity = consumeDetachedAgentSession(session);
		setBoardColumns((columns) => linkJiraKanbanAgentSession(columns, card.code, activity));
		flashListRow(card.code);
	}, [consumeDetachedAgentSession, flashListRow, setBoardColumns]);
	const handleBoardAgentSessionCreate = useCallback((
		session: AgentSessionItem,
		columnTitle: string,
		insertAtIndex?: number,
		issueType?: JiraKanbanCardData["issueType"],
	) => {
		const activity = consumeDetachedAgentSession(session);
		return createBoardFromAgentSession({
			activity,
			columnTitle,
			insertAtIndex,
			issueType,
			session,
		});
	}, [consumeDetachedAgentSession, createBoardFromAgentSession]);
	const handleListAgentSessionCreate = useCallback((
		session: AgentSessionItem,
		insertion: JiraListInsertion,
	) => {
		const activity = consumeDetachedAgentSession(session);
		flashListRow(createFromAgentSession({
			activity,
			insertion,
			session,
		}));
	}, [consumeDetachedAgentSession, createFromAgentSession, flashListRow]);
	const handleAgentSessionMove = useCallback((
		session: JiraIssueAgentSessionRef,
		sourceCard: JiraKanbanCardData,
		targetCard: JiraKanbanCardData,
	) => {
		setBoardColumns((columns) => moveJiraKanbanAgentSession(
			columns,
			sourceCard.code,
			targetCard.code,
			session.id,
		));
	}, [setBoardColumns]);

	return (
		<>
			<HeaderLanyards>
			<AppLayout
				hideShellChrome={boardOnly || dragDropScene}
				chatContextBar={chatContextBar}
				chatPanelFlush
				sidebarChatMount="on-first-open"
				defaultSidebarOpen={false}
				hideFloatingRovo
				product="jira"
				shellHeight="parent"
				currentUser={wacContent ? WAC_CURRENT_USER : undefined}
				settingsDesignVariantIds={BUTTER_SETTINGS_DESIGN_VARIANT_IDS}
				settingsMenuItems={[{
					checked: wacContent,
					id: "butter-wac-content",
					label: "WAC Content",
					onSelect: () => startInstantTransition(toggleWacContent),
				}]}
			>
				<div
					className={cn(
						"h-full min-h-0 min-w-0 overflow-hidden [&>div]:min-h-0",
						designVariants.kanbanBackground ? "bg-bg-accent-gray-subtlest" : "bg-surface",
					)}
					data-butter-board-surface=""
					data-butter-content={wacContent ? "wac" : "default"}
					data-agent-session-sync={agentSessionsSettled ? "settled" : "pending"}
				>
					<ButterInlineAgentPickerContext value>
					<ExperimentalJiraKanbanPage
						inlineCreateComponent={JiraInlineCreate}
						onBoardCreateActiveChange={onBoardCreateActiveChange}
						boardOnly={boardOnly}
						showBoardHeader={!dragDropScene}
						collapsedColumns={collapsedColumns}
						onCollapsedColumnsChange={onCollapsedColumnsChange}
						addAgentLabel={BUTTER_ADD_AGENT_LABEL}
						activeView={activeView}
						retainWorkItemViews
						additionalAgentSessions={syncedAgentSessions}
						agentSessionSeedOverrides={wacContent ? WAC_SEEDED_AGENT_SESSION_OVERRIDES : BUTTER_SEEDED_AGENT_SESSION_OVERRIDES}
						agentActivityLayout="merged"
						agentSessionMembers={wacContent ? WAC_SESSION_MEMBERS : BUTTER_PAY_SESSION_MEMBERS}
						agentSessionMultiSelect={false}
						cardGenerativeActionFooterActions={cardGenerativeActionFooterActions}
						cardGenerativeActionPinnedAgentIds={BUTTER_PINNED_CODING_AGENT_IDS}
						cardGenerativeActionPresentation="more-actions"
						iconScale="comfortable"
						cardAppearance="project-butter"
						issueSelectionAppearance="fused-backdrop"
						getStatusVariant={statusVariant}
						autoArrangeEnabled={designVariants.autoArrange}
						issueDragTransitions
						issueDropMotion="solitaire"
						issueMoveRequest={issueMoveRequest}
						agentAssignmentRequest={agentAssignmentRequest}
						issueMoveVisual={designVariants.moveVisual}
						createWellBounce="off"
						createWorkItemDropZoneLabel={createWorkItemDropZoneLabel}
						agentSessionAssigneeIdAliases={BUTTER_PAY_SESSION_MEMBER_ID_BY_ASSIGNEE_ID}
						agentSessionLinkingVariant="glow"
						agentSessionPreviewEffect={designVariants.sessionPeel ? "peel" : undefined}
						suggestSessionBoardLinkOnHover={false}
						agentSessionPresentation="column"
						advancedAgentSessionTimeline={designVariants.advancedTimeline}
						agentSessionColumnResizable={designVariants.agentSessionColumnResizing}
						agentSessionColumnGlow={{
							glowBloom: designVariants.sessionBloom,
							glowReach: designVariants.sessionProximity,
							glowStroke: designVariants.sessionStroke,
						}}
						columnChrome="default"
						columnSizing="content"
						agents={boardAgents}
						ariaLabel={boardOnly ? "Payments SDK v2 Kanban board" : wacContent ? "Track the Checkout roadmap. Scroll horizontally to review all delivery statuses." : "Track the Payments SDK v2 migration. Scroll horizontally to review all delivery statuses."}
						boardTitle={wacContent ? WAC_BOARD_TITLE : undefined}
						boardColumns={boardColumns}
						boardFilterScopeKey={contentMode}
						defaultAgentSessionColumnCollapsed={!dragDropScene}
						defaultShowUntracked={false}
						detachedAgentSessionsByCard={detachedAgentSessionsByCard}
						headerAssignees={wacContent ? WAC_HEADER_ASSIGNEES : BUTTER_PAY_HEADER_ASSIGNEES}
						filterAssigneePeople={wacContent ? WAC_FILTER_ASSIGNEES : BUTTER_FILTER_ASSIGNEES}
						filterStatusOptions={BUTTER_FILTER_STATUSES} initialSavedFilters={BUTTER_SAVED_FILTERS}
						headerAvatarLimit={wacContent ? WAC_HEADER_ASSIGNEES.length + 1 : undefined}
						renderHeaderAssignee={renderEu26HeaderAssignee}
						insightsEnabled={false}
						isLooseWorkResumable={isButterLooseWorkResumable}
						newAgentSessionIds={newAgentSessionIds}
						stateChangeVersions={stateChangeVersions}
						onAgentSessionColumnInteractionChange={setAgentSessionColumnInteracting}
						onAgentSessionsReviewed={reviewAgentSessions}
						onBoardAgentSessionCreate={handleBoardAgentSessionCreate}
						onBoardColumnsChange={onBoardColumnsChange}
						onCardClick={openButterWorkItem}
						onCardAgentActivityViewChat={handleViewChat}
						onCardAssignedAgentIdsChange={onBoardAssignedAgentIdsChange}
						onCardCreateCloudSession={handleCardCreateCloudSession}
						onSelectedCardsAgentAssign={onSelectedCardsAgentAssign}
						onCardAgentDoneRunView={handleViewCompletedRun}
						onCardGenerativeActionSubmit={handleCardGenerativeActionSubmit}
						onCardAgentSessionLink={handleAgentSessionLink}
						onCardAgentSessionMove={handleAgentSessionMove}
						onCardAgentSessionUnlink={handleAgentSessionUnlink}
						onListAgentSessionCreate={handleListAgentSessionCreate}
						showAgentSessionUnlinkWell={false}
						subtaskChrome="stroke"
						onResumeLooseWork={handleResumeLooseWork}
						onViewChange={tabOwnsView ? undefined : setWorkItemView}
						renderListContent={(columns, layout) => (
							<ButterList
								addAgentLabel={BUTTER_ADD_AGENT_LABEL}
								centered={standaloneView === "list"}
								columns={columns}
								getProps={getListProps}
								onVisibleRowsChange={onVisibleRowsChange}
								rowFlash={listRowFlash}
								{...layout}
							/>
						)}
						renderAgentActivityIndicator={renderButterAgentActivityIndicator}
						showAgentSessionColumn={!boardOnly}
						showAgentSessionFlyoutFooter={false}
						showAgentSessionFilter={false}
						showAgentSessionLinkAction={false}
						showAgentSessionLinkWorkItemMenuItem={designVariants.manualLink}
						showAgentSessionOverflow={false}
						showBoardContent={showBoardContent}
						sharedWorkItemControls
						alternateContent={showBacklog ? {
							label: "backlog",
							render: (filteredColumns, groups) => (
								<ButterBacklog
									agentCatalog={agentCatalog}
									columns={boardColumns}
									filteredColumns={filteredColumns}
									groups={groups}
									onAssignedAgentIdsChange={onListAssignedAgentIdsChange}
									onAssignedAgentSelect={handleListAssignedAgentSelect}
									onIssueOpen={handleListIssueOpen}
									onMove={moveBacklogItems}
									onOrderChange={updateBacklogOrder}
									order={backlogOrder}
									panelId={backlogPanelId}
									setBoardColumns={setBoardColumns}
									wacContent={wacContent}
								/>
							),
						} : undefined}
						moreControlsPlacement="end"
						headerControlsLayout="trailing-icons"
						showMoreControls
						showCustomizeControl={showBoardContent && activeView === "board"}
						simpleViews={false}
						needsInputCount={needsInputCount}
						showNeedsInputButton={false}
						viewTabs={(
							<JiraViewTabs
								animateIndicator
								externalPanelIds={{ [BUTTER_BACKLOG_TAB]: backlogPanelId }}
								selectedTabLabel={selectedTabLabel}
								onTabChange={handleTabChange}
								tabs={tabs}
								workItemView={workItemView}
							/>
						)}
					/>
					</ButterInlineAgentPickerContext>
				</div>
			</AppLayout>
			</HeaderLanyards>
			{/* Resume swaps the button label to "Copied" — colour and text alone,
			    which a screen reader on the row never hears. Announce it instead. */}
			<span aria-live="polite" className="sr-only" role="status">
				{resumeAnnouncement}
			</span>
			<span className="sr-only" role="status">{addedBoardAgent ? `${addedBoardAgent.agent.name} added` : ""}</span>
			<MountOnFirstUse active={agentsDirectoryOpen}>
				<Suspense fallback={null}>
					<AgentsDirectoryDialog
						agents={scriptedCreation?.agents.length ? [...BUTTER_DIRECTORY_AGENT_PROFILES, ...scriptedCreation.agents] : BUTTER_DIRECTORY_AGENT_PROFILES}
						variant="standard-v2"
						onCreateAgent={createAgent}
						onOpenChange={setAgentsDirectoryOpen}
						onSelectAgent={() => setAgentsDirectoryOpen(false)}
						open={agentsDirectoryOpen}
					/>
				</Suspense>
			</MountOnFirstUse>
			<MountOnFirstUse active={skillDirectoryOpen}>
				<SkillDirectoryDialog
					onCreateSkill={createSkill}
					onOpenChange={setSkillDirectoryOpen}
					open={skillDirectoryOpen}
					skills={scriptedCreation?.skills.length ? [...DEFAULT_SKILLS, ...scriptedCreation.skills] : DEFAULT_SKILLS}
				/>
			</MountOnFirstUse>
			<ButterWorkItemSurface
				ref={workItemRef}
				extraAgents={scriptedCreation?.agents}
				suggestion={addedBoardAgent ? agentAddedSuggestion({ id: addedBoardAgent.activity.id, agent: addedBoardAgent.agent }, () => { handleViewChat(addedBoardAgent.activity, addedBoardAgent.card); setAddedBoardAgent(null); }, () => setAddedBoardAgent(null)) : null}
				defaultReporter={wacContent ? WAC_DEFAULT_REPORTER : BUTTER_DEFAULT_REPORTER}
				journeyPhase={!dragDropScene && !wacContent && (!boardOnly || phase !== "invoke") ? phase : undefined}
				journeySession={!wacContent ? journeySession : undefined}
				journeyControls={!dragDropScene && !wacContent ? journeyControls : undefined}
				developmentJourney={!dragDropScene && !wacContent ? {
					phase: phase !== "invoke" && phase !== "starting" && phase !== "working" ? phase : undefined,
					agentName: "Claude",
					author: { ...BUTTER_DEFAULT_REPORTER, assistedBy: { name: "Claude", brandName: "claude" } },
					autoFixEnabled,
					autoMergeEnabled,
					onAutoFixChange: setAutoFixEnabled,
					onAutoMergeChange: setAutoMergeEnabled,
					onPullRequestOpen: (number) => { if (number === PROJECT_BUTTER_JOURNEY_PULL_REQUEST.number) onStartChecks(); },
					onFixCheck: () => setPhase("fixing"),
				} : undefined}
				onBrowseAgents={browseAgents}
				onCreateAgent={createAgent}
				onAgentSessionStart={handleWorkItemSessionStart}
				onOpenCloudSession={async (issueKey, issueSummary, session, draft) => { const opened = await openAgentChat({
					sessionId: session.id,
					agentId: resolveButterChatAgentId(session.agent, session.id),
					agentName: session.agent.name,
					issueKey,
					issueSummary,
					intro: session.message,
					request: session.prompt,
					recordedSession: issueKey === "PAY-999" && session.id === journeySession?.id && (phase === "starting" || phase === "working") ? merchantJourneyChatSnapshot(toButterAgentActivityFromSession(session)) : workItemChatSnapshot(session, issueSummary),
				}); if (opened && draft) prefillComposerText(draft); return opened; }}
				onStoryPointsChange={(issueKey, storyPoints) => setBoardColumns((columns) => columns.map((column) => ({ ...column, cards: column.cards.map((card) => card.code === issueKey ? { ...card, storyPoints } : card) })))}
				onAssigneeChange={(issueKey, assignee) => setBoardColumns((columns) => columns.map((column) => ({ ...column, cards: column.cards.map((card) => card.code === issueKey ? { ...card, assignee: assignee.name === "Unassigned" || assignee.name === "Automatic" ? undefined : { id: assignee.name === "Venn" ? "venn" : assignee.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: assignee.name, avatarSrc: assignee.avatarUrl }, avatarSrc: assignee.avatarUrl } : card) })))}
				onWorkItemClose={handleWorkItemClose}
				launcher={dragDropScene ? "hidden" : "auto"}
				chatContextBar={chatContextBar}
				composerPrefillRequest={composerPrefillRequest}
				externalThinkingMessageId={externalThinkingMessageId}
				isSwitchingSession={isSwitchingSession}
				onComposerPrefillConsumed={handleComposerPrefillConsumed}
				onInterceptSubmit={handleClarificationIntercept}
				openRelatedItem={openRelatedItem}
				relatedCatalog={relatedCatalog}
			/>
			<ButterSessionPromptObserver activeSessionId={activeSessionId} isSwitchingSession={isSwitchingSession} onPrompt={handleSessionPrompt} />
		</>
	);
}
