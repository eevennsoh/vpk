"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { SonnerToast, Toaster } from "@/components/ui/sonner";
import { AgentAvatarVisual } from "@/components/ui-custom/agent-avatar-visual";
import type { AgentSessionItem } from "@/components/blocks/agent-session";
import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import { isLocalAgentListItem } from "@/components/blocks/agent-list";
import type { WorkItemData, WorkItemPerson } from "@/app/contexts/context-work-item-modal";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";

import type { JiraWorkItemPreset } from "@/components/blocks/jira-work-item/data/session-state";

import { AttachmentDropZone } from "@/components/blocks/jira-work-item/project-butter/attachment-drop-overlay";
import { MERCHANT_ACKNOWLEDGMENT_DELAY_MS, MERCHANT_DONE_STATUS_DELAY_MS, merchantJourneyAuthoredActivity, merchantJourneyAuthoredUpdate, projectMerchantJourney, recordMerchantJourneyStage, type MerchantJourneyStageTimes, type ProjectButterJourneyPhase, type ProjectButterJourneyAuthoredField } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
import { PROJECT_BUTTER_SUGGESTION_FIELDS, type ProjectButterSuggestionProfile } from "@/components/blocks/jira-work-item/project-butter/suggestion-model";
import { ProjectButterSessionChat } from "@/components/blocks/jira-work-item/project-butter/project-butter-session-chat";
import { ProjectButterShell } from "@/components/blocks/jira-work-item/project-butter/project-butter-shell";
import type { ProjectButterPresentation, ProjectButterShellContext } from "@/components/blocks/jira-work-item/project-butter/presentation";
import { useProjectButterSessions } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-sessions";
import { cn } from "@/lib/utils";
import { ProjectButterBody } from "@/components/blocks/jira-work-item/project-butter/project-butter-body";
import { activityScrollport } from "@/components/blocks/jira-activity/activity-scrollport";
import { ProjectButterDetails } from "@/components/blocks/jira-work-item/project-butter/project-butter-details";
import { ProjectButterSuggestionTargets } from "./suggestion-targets";
import { ProjectButterDetailsRail } from "@/components/blocks/jira-work-item/project-butter/project-butter-details-rail";
import { ProjectButterHeader } from "@/components/blocks/jira-work-item/project-butter/project-butter-header";
import { useHasVerticalOverflow } from "@/components/hooks/use-has-vertical-overflow";
import { ProjectButterCrew } from "@/components/blocks/jira-work-item/project-butter/project-butter-crew";
import { ProjectButterSession } from "@/components/blocks/jira-work-item/project-butter/project-butter-session";
import type { ProjectButterPlaceholderMap } from "@/components/blocks/jira-work-item/project-butter/placeholder-fill";
import type { ProjectButterRelatedScope, RelatedItemOpener } from "@/components/blocks/jira-work-item/project-butter/related-model";
import { useProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
import { PROJECT_BUTTER_PANEL_ORDER } from "@/components/blocks/jira-work-item/project-butter/panel-order";
import type { ProjectButterDevelopmentJourneyProps } from "@/components/blocks/jira-work-item/project-butter/project-butter-development-journey";

export interface ProjectButterJiraWorkItemProps {
	open: boolean;
	onClose: () => void;
	initialPreset: JiraWorkItemPreset;
	compact?: boolean;
	initialSuggestion?: boolean;
	defaultReporter?: WorkItemPerson;
	defaultAssignee?: WorkItemPerson;
	currentUser?: WorkItemPerson;
	cloudAgentSelector?: boolean;
	extraAgents?: readonly AgentSelectorAgent[];
	showAuditInActivity?: boolean;
	autoAssignClaudeToCurrentUser?: boolean;
	journeyPhase?: ProjectButterJourneyPhase;
	journeySession?: ProjectButterSessionItem;
	journeyControls?: ReactNode;
	developmentJourney?: ProjectButterDevelopmentJourneyProps;
	suggestionProfile?: ProjectButterSuggestionProfile;
	renderSuggestions?: React.ComponentProps<typeof ProjectButterDetails>["renderSuggestions"];
	initialPresentation?: ProjectButterPresentation;
	layout?: "default" | "v2";
	shell?: ProjectButterShellContext;
	workItem?: WorkItemData;
	initialSessions?: readonly ProjectButterSessionItem[];
	placeholders?: ProjectButterPlaceholderMap;
	onBrowseAgents?: () => void;
	onCreateAgent?: () => void;
	onAgentSessionStart?: (session: ProjectButterSessionItem) => void;
	onAgentAdded?: (session: ProjectButterSessionItem, workItem: { code: string; summary: string }) => void;
	onOpenCloudSession?: (session: ProjectButterSessionItem, draft: string | undefined, workItem: { code: string; summary: string }) => boolean | void | Promise<boolean | void>;
	inlineSessionReplies?: boolean;
	sessionActivityView?: boolean;
	showAgentReplyProgress?: boolean;
	/** Standalone only: the host's sidebar chat, mounted beside the work item. Pair with `onOpenCloudSession`. */
	chatPanel?: ReactNode;
	overlayContainerRef?: (element: HTMLDivElement | null) => void;
	onStoryPointsChange?: (storyPoints: number | undefined) => void;
	onAssigneeChange?: (assignee: WorkItemPerson) => void;
	/** Resolves a related work key to an opener when the host has that work item (Butter board). */
	openRelatedItem?: RelatedItemOpener;
	/** Host project scope for related work: composer match pool and this work item's type. */
	relatedScope?: ProjectButterRelatedScope;
}

export function ProjectButterJiraWorkItem({
	open,
	onClose,
	initialPreset,
	compact,
	initialSuggestion = false,
	defaultReporter,
	defaultAssignee,
	currentUser,
	cloudAgentSelector = false,
	extraAgents,
	showAuditInActivity,
	autoAssignClaudeToCurrentUser,
	journeyPhase,
	journeySession,
	journeyControls,
	developmentJourney,
	suggestionProfile = "default",
	renderSuggestions,
	initialPresentation = "full-screen",
	layout = "default",
	shell = "standalone",
	workItem,
	initialSessions,
	placeholders,
	onBrowseAgents,
	onCreateAgent,
	onAgentSessionStart,
	onAgentAdded,
	onOpenCloudSession,
	inlineSessionReplies = false,
	sessionActivityView = false,
	showAgentReplyProgress = false,
	chatPanel,
	overlayContainerRef,
	onStoryPointsChange,
	onAssigneeChange,
	openRelatedItem,
	relatedScope,
}: Readonly<ProjectButterJiraWorkItemProps>) {
	const toasterId = useId();
	const [presentation, setPresentation] = useState(initialPresentation);
	/** The scrolling left column: the whole of it (gutters included) accepts file drops. */
	const columnRef = useRef<HTMLDivElement>(null);
	const [layoutElement, setLayoutElement] = useState<HTMLDivElement | null>(null);
	const { ref: layoutScrollRef, showTopScrollMask: showLayoutFade } = useHasVerticalOverflow<HTMLDivElement>();
	const { ref: columnScrollRef, showTopScrollMask: showColumnFade } = useHasVerticalOverflow<HTMLDivElement>();
	const setLayoutRef = useCallback((element: HTMLDivElement | null) => {
		setLayoutElement(element);
		layoutScrollRef(element);
	}, [layoutScrollRef]);
	const setColumnRef = useCallback((element: HTMLDivElement | null) => {
		columnRef.current = element;
		columnScrollRef(element);
	}, [columnScrollRef]);
	const inlineDetailsRef = useRef<HTMLDivElement>(null);
	const railDetailsRef = useRef<HTMLDivElement>(null);
	const detailsHostRef = useRef<HTMLDivElement | null>(null);
	const [detailsHost, setDetailsHost] = useState<HTMLDivElement | null>(null);
	const setInlineDetailsSlot = useCallback((slot: HTMLDivElement | null) => {
		inlineDetailsRef.current = slot;
		if (slot && !detailsHostRef.current) {
			const host = document.createElement("div");
			detailsHostRef.current = host;
			setDetailsHost(host);
		}
	}, []);
	const [suggestion, setSuggestion] = useState(initialSuggestion);
	const [descriptionReveal, setDescriptionReveal] = useState<{ id: number; text: string; delay?: number } | null>(null);
	const [revealOpen, setRevealOpen] = useState(open);
	if (revealOpen !== open) {
		setRevealOpen(open);
		if (!open) setDescriptionReveal(null);
	}
	const [suggestionItemKey, setSuggestionItemKey] = useState(workItem?.code);
	if (suggestionItemKey !== workItem?.code) {
		setSuggestionItemKey(workItem?.code);
		setSuggestion(initialSuggestion);
		setDescriptionReveal(null);
	}
	const finishDescriptionReveal = useCallback(() => setDescriptionReveal(null), []);
	const [empty, setEmpty] = useState(!initialSuggestion && (initialPreset === "empty" || initialPreset === "blank"));
	const [panelOrder, setPanelOrder] = useState(PROJECT_BUTTER_PANEL_ORDER);
	const filledContent = useProjectButterContent(
		initialPreset === "running" ? "running" : "filled",
		workItem,
		initialSessions,
		placeholders,
		defaultReporter,
		{ currentUser, showAuditInActivity, defaultAssignee, layout },
	);
	const emptyContent = useProjectButterContent("empty", workItem, undefined, placeholders, defaultReporter, { currentUser, showAuditInActivity });
	const suggestionContent = useProjectButterContent("empty", workItem, undefined, placeholders, defaultReporter, { currentUser, showAuditInActivity });
	const filledSessions = useProjectButterSessions(
		initialPreset === "running" ? "running" : "filled",
		workItem?.code,
		initialSessions,
		currentUser,
	);
	const emptySessions = useProjectButterSessions("empty", workItem?.code, undefined, currentUser);
	const sparse = empty || suggestion;
	const currentContent = suggestion ? suggestionContent : empty ? emptyContent : filledContent;
	const model = sparse ? emptySessions : filledSessions;
	const [journeyEdits, setJourneyEdits] = useState<ReadonlyMap<string, ReadonlySet<ProjectButterJourneyAuthoredField>>>(() => new Map());
	const itemKey = workItem?.code ?? "reference";
	const authoredFields = journeyEdits.get(itemKey) ?? new Set<ProjectButterJourneyAuthoredField>();
	const autoAssignTo = autoAssignClaudeToCurrentUser ? currentUser : undefined;
	const [acknowledgmentTime, setAcknowledgmentTime] = useState(() => Date.now());
	const invokedAtMs = journeySession?.invokedAtMs;
	const showAcknowledgment = (journeyPhase !== "working" && journeyPhase !== "starting") || invokedAtMs == null || acknowledgmentTime >= invokedAtMs + MERCHANT_ACKNOWLEDGMENT_DELAY_MS;
	useEffect(() => {
		if ((journeyPhase !== "working" && journeyPhase !== "starting") || invokedAtMs == null) return;
		const remaining = Math.max(0, invokedAtMs + MERCHANT_ACKNOWLEDGMENT_DELAY_MS - Date.now());
		const timer = window.setTimeout(() => setAcknowledgmentTime(Date.now()), remaining);
		return () => window.clearTimeout(timer);
	}, [invokedAtMs, journeyPhase]);
	// Stage arrival times are keyed by session, so a fresh journey times its updates from the moment each stage appears.
	const [stageClock, setStageClock] = useState<{ sessionId?: string; times: MerchantJourneyStageTimes }>({ times: {} });
	const journeySessionId = journeySession?.id;
	useEffect(() => {
		const timer = window.setTimeout(() => {
			const nowMs = Date.now();
			setStageClock((clock) => {
				const base = clock.sessionId === journeySessionId ? clock.times : {};
				const times = recordMerchantJourneyStage(base, journeyPhase, nowMs);
				return times === clock.times ? clock : { sessionId: journeySessionId, times };
			});
		}, 0);
		return () => window.clearTimeout(timer);
	}, [journeyPhase, journeySessionId]);
	const stageTimes = stageClock.sessionId === journeySessionId ? stageClock.times : undefined;
	// The Done status change arrives after Claude says the PR merged, not with it.
	const mergedAtMs = journeyPhase === "merged" ? stageTimes?.merged : undefined;
	const [doneStatusTime, setDoneStatusTime] = useState(() => Date.now());
	const showDoneStatus = mergedAtMs !== undefined && doneStatusTime >= mergedAtMs + MERCHANT_DONE_STATUS_DELAY_MS;
	useEffect(() => {
		if (mergedAtMs === undefined) return;
		const timer = window.setTimeout(() => setDoneStatusTime(Date.now()), Math.max(0, mergedAtMs + MERCHANT_DONE_STATUS_DELAY_MS - Date.now()));
		return () => window.clearTimeout(timer);
	}, [mergedAtMs]);
	const projection = projectMerchantJourney({ content: currentContent, sessions: model.sessions, phase: journeyPhase, session: journeySession, autoAssignTo, authoredFields, showAcknowledgment, showDoneStatus, stageTimes });
	// TEMP(butter-debug): remove once the vanishing status row is found. Logs every render where the journey thread lacks its status change.
	useEffect(() => {
		if (!journeyPhase || journeyPhase === "invoke" || journeyPhase === "starting") return;
		const thread = projection.content.activityEntries.find((entry) => entry.id.startsWith("invocation-") && entry.kind === "comment" && entry.actor.name === "Claude");
		const events = thread?.kind === "comment" ? thread.activityEvents ?? [] : [];
		if (thread && events.some((event) => event.id.startsWith("merchant-status-"))) return;
		console.warn("[butter-debug] status row missing", {
			journeyPhase,
			journeySession: journeySession ? { id: journeySession.id, agent: journeySession.agent.name, state: journeySession.state, invokedAtMs: journeySession.invokedAtMs } : null,
			modelSessions: model.sessions.map((session) => ({ id: session.id, agent: session.agent.name, state: session.state })),
			projectedSessions: projection.sessions.map((session) => ({ id: session.id, agent: session.agent.name, state: session.state })),
			thread: thread?.kind === "comment" ? { id: thread.id, replies: thread.replies?.map((reply) => ({ id: reply.id, createdAtMs: reply.createdAtMs })), events: events.map((event) => ({ id: event.id, createdAtMs: event.createdAtMs })) } : null,
			storedThreadIds: currentContent.activityEntries.filter((entry) => entry.id.startsWith("invocation-")).map((entry) => entry.id),
			stageTimes,
			stageClockSession: stageClock.sessionId,
			authoredFields: [...authoredFields],
			pinned: projection.content.pinnedCommentIds,
		});
	});
	function markJourneyAuthored(field: ProjectButterJourneyAuthoredField) {
		if (!journeyPhase && !journeySession) return;
		setJourneyEdits((items) => new Map(items).set(itemKey, new Set([...(items.get(itemKey) ?? []), field])));
	}
	const [previewSessionId, setPreviewSessionId] = useState<string | null>(null);
	const [startedSessionId, setStartedSessionId] = useState<string | null>(null);
	const clearStartedSession = useCallback(() => setStartedSessionId(null), []);
	const { setActivityView } = currentContent;
	const previewSession = useCallback((id: string | null) => {
		setPreviewSessionId(id);
		if (id) setActivityView("Activity");
	}, [setActivityView]);
	const { syncStoryPoints } = currentContent;
	useEffect(() => {
		if (!open || !workItem) return;
		syncStoryPoints(workItem.storyPoints?.toString() ?? "");
	}, [open, syncStoryPoints, workItem]);
	function setPresentedActivityEntries(update: React.SetStateAction<typeof currentContent.activityEntries>) {
		currentContent.setActivityEntries((stored) => {
			const shown = projectMerchantJourney({ content: { ...currentContent, activityEntries: stored }, sessions: model.sessions, phase: journeyPhase, session: journeySession, autoAssignTo, authoredFields, showAcknowledgment, showDoneStatus, stageTimes }).content.activityEntries;
			const next = typeof update === "function" ? update(shown) : update;
			return merchantJourneyAuthoredActivity(stored, shown, next, journeySession);
		});
	}
	const content = {
		...projection.content,
		publishActivityReply: (replyId: string) => setPresentedActivityEntries((entries) => entries.map((entry) => entry.kind === "comment" ? { ...entry, replies: entry.replies?.map((reply) => reply.id === replyId && reply.visibility === "private" && reply.generationStartedAtMs === undefined ? { ...reply, visibility: "public" } : reply) } : entry)),
		setDescription: (update: React.SetStateAction<string>) => {
			markJourneyAuthored("description");
			currentContent.setDescription(update);
		},
		setDueDate: (update: React.SetStateAction<Date | undefined>) => {
			markJourneyAuthored("dueDate");
			currentContent.setDueDate(update);
		},
		setReporter: (update: React.SetStateAction<WorkItemPerson | null>) => {
			markJourneyAuthored("reporter");
			currentContent.setReporter(update);
		},
		setStatus: (update: React.SetStateAction<string>) => {
			markJourneyAuthored("status");
			currentContent.setStatus(update);
		},
		setActivityEntries: setPresentedActivityEntries,
		toggleCommentPin: (id: string) => {
			// The journey pins its agent thread; the first toggle hands the pin back to the reader, keeping stored state as it was shown.
			const journeyThreadId = journeySession ? `invocation-${journeySession.id}` : undefined;
			if (id === journeyThreadId && projection.content.pinnedCommentIds.includes(id) !== currentContent.pinnedCommentIds.includes(id)) {
				markJourneyAuthored("pin");
				return;
			}
			if (id === journeyThreadId) markJourneyAuthored("pin");
			currentContent.toggleCommentPin(id);
		},
		setAssignee: (update: React.SetStateAction<WorkItemPerson>) => {
			const next = typeof update === "function" ? update(projection.content.assignee) : update;
			markJourneyAuthored("assignee");
			currentContent.setAssignee(next);
			onAssigneeChange?.(next);
		},
		setDetailFields: (update: React.SetStateAction<typeof currentContent.detailFields>) => {
			const shown = projection.content.detailFields;
			const next = typeof update === "function" ? update(shown) : update;
			for (const field of PROJECT_BUTTER_SUGGESTION_FIELDS) {
				if (field === "description" || field === "dueDate" || field === "reporter") continue;
				if (JSON.stringify(shown[field]) !== JSON.stringify(next[field])) markJourneyAuthored(field);
			}
			currentContent.setDetailFields((stored) => merchantJourneyAuthoredUpdate(stored, shown, next));
			if (next.storyPoints !== shown.storyPoints) {
				onStoryPointsChange?.(next.storyPoints === "" ? undefined : Number(next.storyPoints));
			}
		},
	};
	const {
		drafts,
		replies,
		replyToSession,
		setActiveSessionId,
		setDrafts,
	} = model;
	const sessions = projection.sessions.map((session) => currentContent.resumedSessionIds.includes(session.id) ? {
		...session,
		state: "running" as const,
		workingLabels: session.workingLabels ?? ["Reading the work item", "Reviewing linked work", "Drafting the follow-up"],
	} : session);
	const activeSession = sessions.find((session) => session.id === model.activeSessionId);
	function changeEmpty(next: boolean) {
		setDescriptionReveal(null);
		setEmpty(next);
		if (next) setSuggestion(false);
	}
	function changeSuggestion(next: boolean) {
		setDescriptionReveal(null);
		setSuggestion(next);
		if (next) setEmpty(false);
	}
	function addInvocation(session: ProjectButterSessionItem) {
		content.recordSessionInvocation(session, !journeyControls && session.agent.name === "Claude" ? autoAssignTo : undefined);
	}
	function startAgent(agent: AgentSessionItem["agent"]) {
		const started = model.startAgent(agent, content.summary);
		const session = agent.name === "Claude" && autoAssignTo ? { ...started, selfAssignedOnStart: currentContent.assignee.name === "Unassigned" || currentContent.assignee.name === "Automatic" } : started;
		addInvocation(session);
		content.setActivityFilters((filters) => ({ ...filters, agents: true }));
		setStartedSessionId(session.id);
		if (onAgentAdded) onAgentAdded(session, { code: workItem?.code ?? "VITA-1", summary: content.summary });
		else toast.custom((id) => (
			<SonnerToast
				icon={<span aria-hidden="true"><AgentAvatarVisual animate={false} appearance="coding" avatarSrc={agent.avatarSrc} brandName={agent.brandName} vpkLogo={agent.vpkLogo} fallbackText={agent.name.slice(0, 2).toUpperCase()} label="" sizePx={20} /></span>}
				dismissible
				onDismiss={() => toast.dismiss(id)}
				title={`${agent.name} started`}
				description="A new session was added to activity."
				action={{
					label: "View session",
					onClick: () => {
						const target = [...(columnRef.current?.querySelectorAll<HTMLElement>("[data-project-butter-session-start]") ?? [])].find((element) => element.dataset.projectButterSessionStart === session.id)
							?? columnRef.current?.querySelector<HTMLElement>("[data-project-butter-activity]");
						const scrollport = activityScrollport(target ?? null);
						if (target && scrollport) {
							scrollport.scrollTo({
								top: scrollport.scrollTop + target.getBoundingClientRect().top - scrollport.getBoundingClientRect().top,
								behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
							});
						}
						toast.dismiss(id);
					},
				}}
				secondaryAction={{
					label: "Open in chat",
					onClick: async () => {
						try {
							if (await openSessionItem(session) === false) throw new Error("Could not open the session");
							toast.dismiss(id);
						} catch {
							toast.error("Could not open the session.", { toasterId });
						}
					},
				}}
			/>
		), { toasterId });
		onAgentSessionStart?.(session);
		setActiveSessionId(null);
	}
	function startAgentFromComment(agent: AgentSessionItem["agent"], prompt: string) {
		const session = model.startAgent(agent, content.summary, prompt);
		addInvocation(session);
		onAgentAdded?.(session, { code: workItem?.code ?? "VITA-1", summary: content.summary });
		onAgentSessionStart?.(session);
		setActiveSessionId(null);
	}
	function openSession(id: string, draft?: string): boolean | void | Promise<boolean | void> {
		const session = sessions.find((item) => item.id === id);
		return session ? openSessionItem(session, draft) : false;
	}
	function openSessionItem(session: ProjectButterSessionItem, draft?: string): boolean | void | Promise<boolean | void> {
		if (isLocalAgentListItem(session)) return false;
		if (onOpenCloudSession) {
			setActiveSessionId(null);
			return onOpenCloudSession(session, draft, { code: workItem?.code ?? "VITA-1", summary: content.summary });
		} else {
			if (draft) setDrafts((current) => ({ ...current, [session.id]: current[session.id]?.trim() ? `${current[session.id].trimEnd()}\n\n${draft}` : draft }));
			setActiveSessionId(session.id);
			return true;
		}
	}
	function reply() {
		if (!activeSession || !drafts[activeSession.id]?.trim()) return;
		replyToSession(activeSession);
		addInvocation({ ...activeSession, state: "running" });
	}
	const sidePanel = presentation === "side-panel";
	useLayoutEffect(() => {
		const layout = layoutElement;
		if (!layout || !detailsHost) return;
		const placeDetails = () => {
			const slot = sidePanel || layout.getBoundingClientRect().width < 860 ? inlineDetailsRef.current : railDetailsRef.current;
			if (!slot || detailsHost.parentElement === slot) return;
			const focused = document.activeElement instanceof HTMLElement && detailsHost.contains(document.activeElement) ? document.activeElement : null;
			slot.appendChild(detailsHost);
			focused?.focus({ preventScroll: true });
		};
		placeDetails();
		const observer = new ResizeObserver(placeDetails);
		observer.observe(layout);
		return () => observer.disconnect();
	}, [detailsHost, layoutElement, sidePanel, workItem?.code]);
	const details = (
		<ProjectButterDetails
			agentField={<ProjectButterCrew field showFieldLabel={false} cloudAgentSelector={cloudAgentSelector} extraAgents={extraAgents} onBrowseAgents={onBrowseAgents} onCreateAgent={onCreateAgent} onOpenSession={(session) => openSession(session.id)} onPreviewSession={previewSession} onStartAgent={startAgent} sessions={sessions} />}
			agentFieldHasSessions={sessions.length > 0}
			collapsedFieldCount={layout === "v2" ? 3 : undefined}
			key={workItem?.code ?? "reference"}
			code={workItem?.code ?? "VITA-1"}
			content={content}
			developmentJourney={developmentJourney}
			empty={sparse}
			onDescriptionSuggested={(text, delay) => setDescriptionReveal((current) => ({ id: (current?.id ?? 0) + 1, text, delay }))}
			onPanelOrderChange={setPanelOrder}
			panelOrder={panelOrder}
			renderSuggestions={renderSuggestions}
			sidePanel={sidePanel}
			suggestion={suggestion}
			suggestionProfile={suggestionProfile}
		/>
	);
	return (
		<ProjectButterShell
			toastSlot={onAgentAdded ? undefined : <Toaster id={toasterId} position="bottom-left" />}
			overlayContainerRef={overlayContainerRef}
			empty={empty}
			onClose={onClose}
			onEmptyChange={changeEmpty}
			onPresentationChange={setPresentation}
			onSuggestionChange={changeSuggestion}
			suggestion={suggestion}
			open={open}
			presentation={presentation}
			chatPanel={chatPanel}
			shell={shell}
		>
			<ProjectButterSuggestionTargets key={workItem?.code ?? "reference"}>
			<ProjectButterHeader
				key={workItem?.code ?? "reference"}
				content={content}
				layout={layout}
				openParent={workItem?.parent ? openRelatedItem?.(workItem.parent.code) : undefined}
				onClose={onClose}
				onPresentationChange={setPresentation}
				showFullScreenClose={shell === "project"}
				presentation={presentation}
				workItem={workItem}
			/>
			<div
				className={cn(
					"grid min-h-0 flex-1",
					sidePanel
						? "grid-cols-1 overflow-y-auto"
						: "grid-cols-1 overflow-y-auto @[860px]/butter:grid-cols-[minmax(0,1fr)_auto] @[860px]/butter:overflow-clip",
					showLayoutFade && "scroll-mask-top [--scroll-mask-fade-size:3rem] has-[[data-project-butter-activity-header][data-stuck]]:mask-none",
				)}
				data-project-butter-state={suggestion ? "suggestion" : empty ? "empty" : "filled"}
				data-project-butter-work-item
				ref={setLayoutRef}
			>
				<div
					className={cn(
						"min-w-0 px-6 pb-6",
						!sidePanel && "@[860px]/butter:overflow-y-auto",
						showColumnFade && "scroll-mask-top [--scroll-mask-fade-size:3rem] has-[[data-project-butter-activity-header][data-stuck]]:mask-none",
					)}
					ref={setColumnRef}
				>
					<AttachmentDropZone content={content} targetRef={columnRef} />
					<ProjectButterBody
						showAgentReplyProgress={showAgentReplyProgress}
						v2Layout={layout === "v2"}
						inlineSessionReplies={inlineSessionReplies}
						sessionActivityView={sessionActivityView}
						compact={compact}
						key={workItem?.code ?? "reference"}
						active={open}
						singleActivityView={shell !== "standalone"}
						sidePanel={sidePanel}
						content={content}
						descriptionReveal={suggestion ? descriptionReveal : null}
						onDescriptionRevealComplete={finishDescriptionReveal}
						detailsSlotRef={setInlineDetailsSlot}
						empty={sparse}
						onOpenSession={openSession}
						onPreviewSession={previewSession}
						onStartAgent={startAgentFromComment}
						onStartedSessionRevealed={clearStartedSession}
						openRelatedItem={openRelatedItem}
						previewSessionId={previewSessionId}
						startedSessionId={startedSessionId}
						relatedScope={relatedScope}
						sessions={sessions}
						workItemKey={workItem?.code}
					/>
				</div>
				{sidePanel ? null : (
					<ProjectButterDetailsRail ref={railDetailsRef} />
				)}
			</div>
			{detailsHost ? createPortal(details, detailsHost) : null}
			</ProjectButterSuggestionTargets>
			<ProjectButterSessionChat
				onClose={() => setActiveSessionId(null)}
				open={open && Boolean(activeSession && !isLocalAgentListItem(activeSession))}
				title={activeSession?.title}
			>
				{activeSession ? (
					<ProjectButterSession
						draft={drafts[activeSession.id] ?? ""}
						onClose={() => setActiveSessionId(null)}
						onDraftChange={(value) =>
							setDrafts((current) => ({ ...current, [activeSession.id]: value }))
						}
						onReply={reply}
						replies={replies[activeSession.id] ?? []}
						session={activeSession}
					/>
				) : null}
			</ProjectButterSessionChat>
		</ProjectButterShell>
	);
}
