"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import AddIcon from "@atlaskit/icon/core/add";
import AiChatIcon from "@atlaskit/icon/core/ai-chat";
import ReplyLeftIcon from "@atlaskit/icon-lab/core/reply-left";
import { mapAgentToMentionItem } from "@/components/blocks/editor-palette/data/mention-sources";
import type { JiraActivityActor } from "@/components/blocks/jira-activity/jira-activity-types";
import { ContextChip } from "@/components/ui-custom/context-chip";
import type { AgentSessionItem } from "@/components/blocks/agent-session";
import { AgentSessionCard } from "@/components/blocks/agent-session/agent-session-card";
import { matchingAgentSessions, sessionChoiceTitle } from "@/components/blocks/agent-assignment/components/session-choice-items";
import { createCommentEntry } from "@/components/blocks/jira-activity/lib/jira-activity-reducer";
import { getProjectButterReplyExcerpt } from "@/components/blocks/jira-work-item/project-butter/activity-feed-model";
import { ProjectButterCommentEditor, type ProjectButterCommentEditorHandle } from "@/components/blocks/jira-work-item/project-butter/project-butter-comment-editor";
import { useProjectButterMentionAgents } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-mention-agents";
import { useCommentBarVisibility } from "@/components/blocks/jira-work-item/project-butter/use-comment-bar-visibility";
import type { ProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { RichTextSuggestionMenu, type RichTextSuggestionMenuItem } from "@/components/ui-custom/rich-text-editor/menus";
import { MenuBackButton } from "@/components/ui-custom/menu-back-button";
import { motionDuration, referenceEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

const SESSION_TARGET_MENU_ITEMS = [
	{ id: "continue", label: "Continue in existing session", icon: <AiChatIcon label="" size="small" /> },
	{ id: "new", label: "Start a new session", icon: <AddIcon label="" size="small" /> },
] satisfies readonly RichTextSuggestionMenuItem[];

function createTimedComment(args: Parameters<typeof createCommentEntry>[0]) {
	return { ...createCommentEntry(args), createdAtMs: Date.now() };
}

export type ProjectButterReplyTarget = Readonly<{ entryId: string; targetId: string; actor: JiraActivityActor; mentionAgent?: boolean }>;

function ReplyContextChip({ entries, target, session, onRemove }: Readonly<{
	entries: ProjectButterContent["activityEntries"];
	target: ProjectButterReplyTarget;
	session?: ProjectButterSessionItem;
	onRemove: () => void;
}>) {
	const thread = target.targetId === target.entryId ? undefined : entries.find(({ id }) => id === target.entryId);
	const reply = thread?.kind === "comment" ? thread.replies?.find(({ id }) => id === target.targetId) : undefined;
	const title = reply?.actor.name ?? session?.title ?? target.actor.name;
	const excerpt = reply ? getProjectButterReplyExcerpt(reply.body) : "";

	return (
		<ContextChip
			countLabel={`Replying to ${excerpt || title}`}
			icon={<ReplyLeftIcon color="currentColor" label="" />}
			iconSize="compact"
			items={[{ id: target.targetId, title, subtitle: reply ? session?.title : session?.agent.name, body: reply?.body || "Replying in this activity thread" }]}
			onRemoveAll={onRemove}
			removeAllLabel="Remove reply target"
			testId="reply-target-chip"
		/>
	);
}

export function ProjectButterCommentBar({ active, activityRows, content, keepVisible = false, empty, onOpenSession, onReplyToSession, onPreviewSession, onStartAgent, replyFocusRequest = 0, replySession, replyTarget, onClearReply, onActivityReplySubmitted, sessions, sidePanel }: Readonly<{ active: boolean; activityRows: "none" | "origin" | "feed"; content: ProjectButterContent; keepVisible?: boolean; empty: boolean; onOpenSession?: (id: string, draft?: string) => boolean | void | Promise<boolean | void>; onReplyToSession?: (session: ProjectButterSessionItem, draft: string) => boolean; onPreviewSession: (id: string | null) => void; onStartAgent: (agent: AgentSessionItem["agent"], prompt: string) => void; replyFocusRequest?: number; replySession?: ProjectButterSessionItem; replyTarget?: ProjectButterReplyTarget | null; onClearReply?: () => void; onActivityReplySubmitted?: (entryId: string) => void; sessions: readonly ProjectButterSessionItem[]; sidePanel: boolean }>) {
	const [expanded, setExpanded] = useState(false);
	const [mentions, setMentions] = useState<string[]>([]);
	const [hasMentions, setHasMentions] = useState(false);
	const [focusRequest, setFocusRequest] = useState(0);
	const [newSessionAgentName, setNewSessionAgentName] = useState<string | null>(null);
	const [selectedTargetIndex, setSelectedTargetIndex] = useState(0);
	const [choosingSession, setChoosingSession] = useState(false);
	const editorRef = useRef<ProjectButterCommentEditorHandle>(null);
	const backRef = useRef<HTMLButtonElement>(null);
	const sessionListRef = useRef<HTMLUListElement>(null);
	const openingSession = useRef(false);
	const currentDraft = useRef(content.commentDraft);
	const agents = useProjectButterMentionAgents(sessions);
	const replyAgent = replyTarget?.mentionAgent && replySession
		? agents.find((agent) => agent.id === replySession.agent.id || agent.name === replySession.agent.name)
		: undefined;
	const mentionedAgent = mentions.length === 1 ? agents.find((agent) => agent.name === mentions[0]) : undefined;
	const matchingSessions = mentionedAgent ? matchingAgentSessions(mentionedAgent, sessions, { includeCompleted: true }) : [];
	const existingSession = matchingSessions[0];
	// With only one session to continue, the menu names it and goes straight there instead of asking which.
	const singleSession = matchingSessions.length === 1 ? existingSession : undefined;
	const singleSessionTitle = singleSession ? sessionChoiceTitle(singleSession) : undefined;
	// Stable items: the menu scrolls its selected row into view whenever they change, which would cut off the feed's smooth scroll to the preview.
	const targetMenuItems = useMemo(() => singleSessionTitle ? SESSION_TARGET_MENU_ITEMS.map((item) => item.id === "continue" ? { ...item, label: `Continue in “${singleSessionTitle}”` } : item) : SESSION_TARGET_MENU_ITEMS, [singleSessionTitle]);
	const showTargetMenu = Boolean(!replyTarget && existingSession && newSessionAgentName !== mentionedAgent?.name);
	const menuLength = choosingSession ? matchingSessions.length : SESSION_TARGET_MENU_ITEMS.length;
	const selectedIndex = Math.max(choosingSession ? -1 : 0, Math.min(selectedTargetIndex, menuLength - 1));
	// The only session stands in for the session list: while its row is highlighted, the feed highlights and scrolls to it.
	const singlePreviewId = showTargetMenu && singleSession && selectedIndex === 0 ? singleSession.id : null;
	const previewRef = useRef(onPreviewSession);
	useEffect(() => { previewRef.current = onPreviewSession; }, [onPreviewSession]);
	useEffect(() => {
		if (!singlePreviewId) return;
		previewRef.current(singlePreviewId);
		return () => previewRef.current(null);
	}, [singlePreviewId]);
	const reducedMotion = useReducedMotion();
	const { barRef, elevated, inActivity, revealActivity } = useCommentBarVisibility(active, empty, sidePanel);
	const visible = active && (keepVisible || Boolean(replyTarget) || empty || expanded || inActivity);
	// The composer stays mounted, so tucking it away must also release focus; otherwise the next M would type into it.
	function releaseFocus() { if (document.activeElement instanceof HTMLElement && barRef.current?.contains(document.activeElement)) document.activeElement.blur(); }
	function cancel() { releaseFocus(); currentDraft.current = ""; setExpanded(false); content.setCommentDraft(""); setMentions([]); setHasMentions(false); setNewSessionAgentName(null); setSelectedTargetIndex(0); setChoosingSession(false); onPreviewSession(null); onClearReply?.(); }
	useEffect(() => {
		if (!active) return;
		function onKeyDown(event: KeyboardEvent) {
			if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== "m") return;
			if (event.target instanceof Element && (
				event.target.closest<HTMLElement>("[contenteditable]")?.isContentEditable ||
				event.target.closest("input, textarea, select, [role=combobox], [role=menuitem], [role=option], [role=slider]")
			)) return;
			event.preventDefault(); revealActivity(); setExpanded(true); setFocusRequest((value) => value + 1);
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [active, revealActivity]);
	useEffect(() => {
		if (!expanded) return;
		function onOutside(event: PointerEvent) {
			if (!(event.target instanceof Element) || barRef.current?.contains(event.target) || event.target.closest("[data-suggestion-option], [role=listbox], [role=menu], [data-slot=popover-content]")) return;
			setExpanded(false); setMentions([]); setHasMentions(false); setNewSessionAgentName(null); setChoosingSession(false); onPreviewSession(null);
		}
		document.addEventListener("pointerdown", onOutside);
		return () => document.removeEventListener("pointerdown", onOutside);
	}, [barRef, expanded, onPreviewSession]);
	function submit(body: string, plainText: string, mentionedAgentIds: readonly string[]) {
		if (showTargetMenu) return;
		if (replyTarget) {
			const actorIds = mentionedAgentIds.flatMap((id) => agents
				.filter((agent) => agent.name !== replySession?.agent.name && mapAgentToMentionItem(agent).id === id)
				.map((agent) => agent.id));
			if (replySession) actorIds.push(replySession.agent.id ?? replySession.id);
			else if (replyTarget.actor.kind === "agent") actorIds.push(replyTarget.actor.id);
			content.submitActivityReply(replyTarget.entryId, body, [...new Set(actorIds)], { session: replySession, replyToId: replyTarget.targetId });
			onActivityReplySubmitted?.(replyTarget.entryId);
			cancel();
			return;
		}
		if (mentionedAgent) {
			onStartAgent(mentionedAgent, plainText);
			cancel();
			return;
		}
		const entry = createTimedComment({ id: crypto.randomUUID(), actor: content.currentUser, body: hasMentions ? plainText : body, timestamp: "Just now" });
		content.setActivityEntries((entries) => [...entries, entry]); content.setActivityView("Activity"); content.setActivityFocusId(entry.id); cancel();
	}
	function chooseTarget(choice: "continue" | "new") {
		if (!existingSession) return;
		if (choice === "continue" && singleSession) openSelectedSession(singleSession);
		else if (choice === "continue") {
			setChoosingSession(true); setSelectedTargetIndex(0);
			onPreviewSession(existingSession.id);
		} else {
			setNewSessionAgentName(mentionedAgent?.name ?? null);
			setFocusRequest((value) => value + 1);
		}
	}
	async function openSelectedSession(session: ProjectButterSessionItem) {
		if (onReplyToSession) {
			if (onReplyToSession(session, currentDraft.current)) { setNewSessionAgentName(null); setChoosingSession(false); setSelectedTargetIndex(0); onPreviewSession(null); }
			return;
		}
		if (!onOpenSession || openingSession.current) return;
		const draft = mentionedAgent ? editorRef.current?.getDraftWithoutAgentMention(mentionedAgent.name) ?? "" : "";
		openingSession.current = true;
		const previousDraft = currentDraft.current;
		try {
			const opened = await onOpenSession(session.id, draft || undefined);
			if (opened === false) toast.error("Could not open the session. Your comment is still here.");
			else if (currentDraft.current === previousDraft) cancel();
		} catch {
			toast.error("Could not open the session. Your comment is still here.");
		} finally {
			openingSession.current = false;
		}
	}
	function backToTargets() {
		setChoosingSession(false); setNewSessionAgentName(null); setSelectedTargetIndex(0); onPreviewSession(null); setFocusRequest((value) => value + 1);
	}
	function handleTargetKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
		if (event.key === "Backspace" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.nativeEvent.isComposing && mentionedAgent && (choosingSession || newSessionAgentName === mentionedAgent.name) && (event.target === backRef.current || (event.target instanceof HTMLElement && event.target.isContentEditable && editorRef.current?.isAtAgentMentionBoundary(mentionedAgent.name)))) {
			event.preventDefault(); event.stopPropagation(); backToTargets(); return;
		}
		if (!showTargetMenu || event.nativeEvent.isComposing) return;
		if ((event.key === "Enter" || event.key === "Tab") && event.target instanceof HTMLButtonElement && !event.target.hasAttribute("data-suggestion-option")) return;
		switch (event.key) {
			case "ArrowDown":
			case "ArrowUp":
				event.preventDefault(); event.stopPropagation();
				{
					const direction = event.key === "ArrowDown" ? 1 : -1;
					const next = choosingSession
						? (selectedIndex + 1 + direction + menuLength + 1) % (menuLength + 1) - 1
						: (selectedIndex + direction + menuLength) % menuLength;
					setSelectedTargetIndex(next);
					if (choosingSession) {
						onPreviewSession(matchingSessions[next]?.id ?? null);
						if (next === -1) backRef.current?.focus({ preventScroll: true });
						else {
							sessionListRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
							if (event.target === backRef.current) setFocusRequest((value) => value + 1);
						}
					}
				}
				break;
			case "Enter":
			case "Tab":
				if (event.key === "Tab" && event.shiftKey) return;
				event.preventDefault(); event.stopPropagation();
				if (choosingSession) {
					if (selectedIndex === -1) { backToTargets(); break; }
					const session = matchingSessions[selectedIndex];
					if (session) openSelectedSession(session);
				} else chooseTarget(SESSION_TARGET_MENU_ITEMS[selectedIndex]?.id === "new" ? "new" : "continue");
				break;
			case "ArrowLeft":
				if (!choosingSession) return;
				event.preventDefault(); event.stopPropagation(); backToTargets();
				break;
			case "Escape":
				event.preventDefault(); event.stopPropagation();
				if (choosingSession) { backToTargets(); break; }
				if (mentionedAgent) editorRef.current?.revertAgentMention(mentionedAgent.name);
				setNewSessionAgentName(null); setSelectedTargetIndex(0); setChoosingSession(false); onPreviewSession(null);
				break;
			default:
				break;
		}
	}
	return (
		<motion.div animate={{ opacity: visible ? 1 : 0, transform: visible || sidePanel || empty ? "translateY(0%)" : "translateY(100%)" }} aria-hidden={!visible} aria-label="Comment editor" className={cn("sticky bottom-6 z-30 rounded-xl bg-surface [&_[data-project-butter-comment-editor]]:relative [&_[data-project-butter-comment-editor]]:z-10 [&_[data-project-butter-comment-editor]]:shadow-none", !sidePanel && "@[860px]/butter:bottom-0", activityRows === "none" ? "-mt-4" : activityRows === "origin" ? "mt-0" : "mt-4")} data-elevated={elevated} data-project-butter-comment-bar data-visible={visible} inert={!visible} initial={false} onKeyDownCapture={handleTargetKeyDown} ref={barRef} role="group" style={{ pointerEvents: visible ? "auto" : "none" }} transition={{ duration: reducedMotion ? 0 : motionDuration.fast, ease: referenceEase.workItemCommentReveal }}>
			{visible && elevated ? <span aria-hidden="true" className="pointer-events-none absolute -inset-x-6 -bottom-6 -top-20 -z-10 bg-linear-to-b from-transparent via-surface to-surface" data-project-butter-comment-backdrop /> : null}
			<span aria-hidden="true" className="pointer-events-none absolute inset-x-6 inset-y-0 rounded-xl shadow-[0px_-2px_50px_8px_rgba(30,31,33,0.08)]" data-project-butter-comment-shadow />
			{showTargetMenu && existingSession ? <div className="absolute inset-x-0 bottom-full z-20 mb-2" data-project-butter-session-target-menu>
				{choosingSession ? <div className="rich-text-command-menu rich-text-command-menu-borderless w-full!" data-nested="true">
					<MenuBackButton className={cn("h-9 pl-4 focus-visible:outline-hidden focus-visible:ring-0", selectedIndex === -1 && "bg-bg-neutral-subtle-hovered")} iconSize="compact" onClick={backToTargets} onFocus={() => { setSelectedTargetIndex(-1); onPreviewSession(null); }} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => { setSelectedTargetIndex(-1); onPreviewSession(null); }} ref={backRef} />
					<ul aria-label="Choose a session" className="rich-text-command-menu-list p-1 pt-0!" ref={sessionListRef}>
						{matchingSessions.map((session, index) => <AgentSessionCard animateLayout={false} density="long" hoverTone="menu" isSelected={index === selectedIndex} item={{ ...session, title: sessionChoiceTitle(session) }} key={session.id} onItemHover={(item) => { if (item) setSelectedTargetIndex(index); onPreviewSession(item?.id ?? null); }} onView={() => openSelectedSession(session)} padding="compact" showMoreMenu={false} />)}
					</ul>
				</div> : <RichTextSuggestionMenu className="rich-text-command-menu-borderless w-full!" emptyLabel="" items={targetMenuItems} onHover={setSelectedTargetIndex} onSelect={(item) => chooseTarget(item.id === "new" ? "new" : "continue")} selectedIndex={selectedIndex} title="Choose agent session" />}
			</div> : null}
			<div onFocusCapture={() => setExpanded(true)}>
				<ProjectButterCommentEditor agents={agents} focusRequest={focusRequest + replyFocusRequest} inputContext={replyTarget ? <ReplyContextChip entries={content.activityEntries} target={replyTarget} session={replySession} onRemove={() => { onClearReply?.(); setFocusRequest((value) => value + 1); }} /> : undefined} instructionPlaceholderForAgent={mentionedAgent && (showTargetMenu || newSessionAgentName === mentionedAgent.name) ? mentionedAgent.name : undefined} onCancel={cancel} onMentionChange={(names, hasAny) => { setMentions(names); setHasMentions(hasAny); if (!names.includes(mentionedAgent?.name ?? "")) { setNewSessionAgentName(null); setSelectedTargetIndex(0); setChoosingSession(false); onPreviewSession(null); } }} onReplyMentionRemove={onClearReply} onSave={submit} onValueChange={(value) => { currentDraft.current = value; content.setCommentDraft(value); }} ref={editorRef} replyMention={replyAgent ? { agent: replyAgent, requestKey: replyFocusRequest } : undefined} value={content.commentDraft} />
			</div>
		</motion.div>
	);
}
