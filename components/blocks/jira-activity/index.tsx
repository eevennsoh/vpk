"use client";

import { useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

import type { AgentListItem } from "@/components/blocks/agent-list";
import { StickyRowScrollFade } from "@/components/visual/scroll-mask";
import { cn } from "@/lib/utils";
import { motionDuration, motionEase } from "@/lib/motion";

import { JIRA_ACTIVITY_CURRENT_USER, JIRA_ACTIVITY_ENTRIES } from "./data";
import { JiraActivityChangedFiles } from "./jira-activity-changed-files";
import { JiraActivityComment, type JiraActivityReplyComposerProps } from "./jira-activity-comment";
import type { JiraActivityCardProps } from "./jira-activity-card";
import { JiraActivityComposer } from "./jira-activity-composer";
import { JiraActivityEvent } from "./jira-activity-event";
import { JiraActivityHeader } from "./jira-activity-header";
import { JiraActivityNode } from "./jira-activity-node";
import { ENTRY_ARRIVAL, useEntryArrivals } from "./use-entry-arrivals";
import type {
	JiraActivityActor,
	JiraActivityCommentEntry,
	JiraActivityEntry,
	JiraActivityEventEntry,
	JiraActivityFilter,
	JiraActivityReply,
	JiraActivitySortOrder,
} from "./jira-activity-types";
import { filterJiraActivityEntries } from "./lib/jira-activity-filter";
import {
	createCommentEntry,
	createReply,
	jiraActivityReducer,
} from "./lib/jira-activity-reducer";

export interface JiraActivityProps {
	/** Timeline entries, oldest first. Defaults to built-in sample data. */
	entries?: readonly JiraActivityEntry[];
	/** Initial entries when the timeline is uncontrolled. */
	defaultEntries?: readonly JiraActivityEntry[];
	/** Receives the complete next timeline after a comment or reply is submitted. */
	onEntriesChange?: (entries: readonly JiraActivityEntry[]) => void;
	/** The signed-in viewer; authors new comments and replies. */
	currentUser?: JiraActivityActor;
	/** Known actors used to resolve reaction hover details before they appear in the timeline. */
	actors?: readonly JiraActivityActor[];
	/** Override the bottom composer. Pass `null` to suppress it. */
	composer?: ReactNode | null;
	/** Connect every timeline entry, or draw branches only within comment threads. */
	connectorStyle?: "timeline" | "thread";
	/** Connect every top-level entry, adjacent event entries, or none. */
	connectEntries?: boolean | "adjacent-events";
	/** Continue the last timeline stem into a decorative fade. */
	fadeAfterLast?: boolean;
	/** Plain comment and reply header layout. */
	commentHeaderLayout?: JiraActivityCardProps["headerLayout"];
	/** Person and agent identities in the activity feed; the avatar rail remains 32px wide. */
	actorAvatarSize?: 24 | 32;
	/** Optional trailing action for each comment card. */
	renderCommentAction?: (entry: JiraActivityCommentEntry) => ReactNode;
	/** Additional footer tools for comments and their nested replies. */
	renderCommentTools?: (entry: JiraActivityCommentEntry, reply?: JiraActivityReply, collapseReplies?: () => void) => ReactNode;
	/** Wrap a comment's reply disclosure and replies with a host-owned presentation. */
	renderCommentReplies?: (entry: JiraActivityCommentEntry, replies: ReactNode, expandReplies: () => void, disclosure: ReactNode, expanded: boolean, threadVisible: boolean) => ReactNode;
	/** Offer a disclosure that folds the whole thread when the reply preview already shows every reply. */
	collapsibleReplyPreview?: boolean;
	/** Notify the host when a comment's reply disclosure changes. */
	onRepliesExpandedChange?: (entry: JiraActivityCommentEntry, expanded: boolean) => void;
	/** Keep the thread stem for host-rendered content following collapsed replies. */
	forceThreadConnector?: (entry: JiraActivityCommentEntry) => boolean;
	/** Continue the reply rail when host-rendered content follows the replies. */
	continueThreadAfterReplies?: (entry: JiraActivityCommentEntry) => boolean;
	/** Wrap a root comment's avatar while keeping its position on the activity rail. */
	renderCommentAvatar?: (entry: JiraActivityCommentEntry, avatar: ReactNode) => ReactNode;
	/** Optional replacement for a plain comment or reply header's timestamp. */
	renderTimestamp?: (item: JiraActivityEntry | JiraActivityReply) => ReactNode;
	/** Rich reply content. Return undefined to use the plain-text body. */
	renderReplyBody?: (reply: JiraActivityReply) => ReactNode;
	/** Optional persistent action beside a reply's reactions. */
	renderReplyFooter?: (reply: JiraActivityReply) => ReactNode;
	/** Replace a reply card while retaining its thread position and visibility. */
	renderReply?: (reply: JiraActivityReply) => ReactNode | undefined;
	/** Host content placed in the thread directly before a reply, sharing its visibility. */
	renderBeforeReply?: (entry: JiraActivityCommentEntry, reply: JiraActivityReply) => ReactNode;
	/** Optional persisted reply drafts keyed by the parent comment entry id. */
	replyDrafts?: Readonly<Record<string, string>>;
	onReplyDraftChange?: (entryId: string, value: string) => void;
	/** Routes reply selection to a host-owned composer. */
	onSelectReply?: (entry: JiraActivityCommentEntry, targetId: string, actor: JiraActivityActor) => void;
	selectedReply?: Readonly<{ entryId: string; targetId: string }> | null;
	showReplySelection?: boolean;
	/** Opens a comment's reply composer in response to an external user action. */
	replyRequest?: Readonly<{ entryId: string; id: number }> | null;
	/** Rich domain-owned comment content, retaining the shared card and reply/reaction controls. */
	renderCommentBody?: (entry: JiraActivityCommentEntry) => ReactNode | undefined;
	/** Optional replacement for an entry's built-in body. Return undefined to use the default renderer. */
	renderEntry?: (entry: JiraActivityEntry) => ReactNode | undefined;
	/** Reorder rows when this host-owned key changes. */
	positionLayoutKey?: string;
	/** Draw a divider between adjacent entries when the host groups them. */
	separatorAfter?: (entry: JiraActivityEntry, next: JiraActivityEntry) => string | undefined;
	/** Marks one timeline row as the current step without changing ordering or filtering. */
	activeEntryId?: string;
	/**
	 * Adds a comment to the sticky work-item activity composer as a pill (Code
	 * Review `CommentsComposerChip` / multi-comment path). Renders the "Add to
	 * chat" control left of expand/collapse.
	 */
	onAddCommentToChat?: (entry: JiraActivityCommentEntry) => void;
	/** Same as `onAddCommentToChat` for nested reply cards. */
	onAddReplyToChat?: (reply: JiraActivityReply, entry: JiraActivityCommentEntry) => void;
	/** Opens the rich agent-session summary shown by an agent comment. */
	onViewSession?: (item: AgentListItem) => void;
	/** Opens in-app pull-request detail for compact Activity PR rows. */
	onOpenPullRequest?: (entry: JiraActivityEventEntry) => void;
	/** Handles an inline reply externally instead of appending it to local timeline state. */
	onSubmitReply?: (entry: JiraActivityCommentEntry, body: string, mentionedAgentIds?: readonly string[]) => void;
	/**
	 * Handles Resolve / Unresolve for review discussion threads. When omitted,
	 * toggles are applied through the local reducer when `allowResolve` is set.
	 */
	onResolveComment?: (entry: JiraActivityCommentEntry) => void;
	/**
	 * Per-comment action row and composer disclosure.
	 * - "none": no action row; the composer stays mounted (legacy behavior).
	 * - "reactions": pills + Add reaction; the composer stays mounted.
	 * - "reply-and-reactions": Reply plus reactions; the composer is hidden until Reply.
	 */
	commentActions?: "none" | "reactions" | "reply-and-reactions";
	/**
	 * Where Reply / Add reaction / comment tools sit. `footer` keeps the
	 * always-visible row under the body; `hover` moves them into the header's
	 * hover- and focus-revealed action slot and leaves only existing reaction
	 * pills under the body.
	 */
	commentActionsPlacement?: "footer" | "hover";
	/** Replaces the threaded "Show more replies" label, e.g. with a count and participant faces. */
	renderEarlierRepliesLabel?: (hiddenReplies: readonly JiraActivityReply[], expanded: boolean, entry: JiraActivityCommentEntry) => ReactNode;
	/** Changing a comment's key to a defined value collapses its replies. */
	replyCollapseKey?: (entry: JiraActivityCommentEntry) => string | undefined;
	/** A comment with a defined key opens with every reply shown, and changing it to a new defined value reveals them again. */
	replyRevealKey?: (entry: JiraActivityCommentEntry) => string | undefined;
	earlierRepliesSelectedAppearance?: "default" | "icon-only";
	earlierRepliesAppearance?: "button" | "link";
	showEarlierRepliesIcon?: boolean;
	/** Replaces every thread's default reply composer, e.g. with the surface's own comment box. */
	renderReplyComposer?: (composer: JiraActivityReplyComposerProps) => ReactNode;
	/** Handles a reaction toggle externally instead of applying it to local state. */
	onToggleReaction?: (entry: JiraActivityCommentEntry, emoji: string) => void;
	className?: string;
	/** Optional classes for the header wrapper, including consumer-owned sticky positioning. */
	headerClassName?: string;
	/** Adds a fade below the header while its wrapper is stuck to the top. */
	headerScrollFade?: boolean;
	/**
	 * When true, omit the built-in header entirely so a parent can host the
	 * activity count and view/sort control (e.g. MetadataRail toggle row).
	 */
	hideHeader?: boolean;
	/** Controlled timeline ordering. */
	sortOrder?: JiraActivitySortOrder;
	/** Initial ordering when uncontrolled. Defaults to `ascending` (oldest first). */
	defaultSortOrder?: JiraActivitySortOrder;
	/** Receives the next ordering when the header sort control changes. */
	onSortOrderChange?: (next: JiraActivitySortOrder) => void;
	/** Controlled timeline filter. */
	filter?: JiraActivityFilter;
	/** Initial filter when uncontrolled. Defaults to `all`. */
	defaultFilter?: JiraActivityFilter;
	/** Receives the next filter when the header view control changes. */
	onFilterChange?: (next: JiraActivityFilter) => void;
	/** Controlled collapsed state for the timeline body. */
	collapsed?: boolean;
}

/**
 * A chronological activity timeline documenting work done by humans and AI
 * agents on a Jira work item. Renders event rows, comment cards, and
 * changed-files cards on a shared connector spine, with a header and a bottom
 * comment composer. Comments and replies append to the feed via a pure reducer.
 */
export function JiraActivityGroupSeparator({ label, className }: Readonly<{ label: string; className?: string }>) {
	return <span className={cn("pointer-events-none block border-t border-dashed border-border", className)} data-jira-activity-group-separator><span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-surface px-2 text-xs font-normal text-text-subtlest">{label}</span></span>;
}

export function JiraActivity({
	entries: controlledEntries,
	defaultEntries = JIRA_ACTIVITY_ENTRIES,
	onEntriesChange,
	currentUser = JIRA_ACTIVITY_CURRENT_USER,
	actors = [],
	composer,
	connectorStyle = "timeline",
	connectEntries = true,
	fadeAfterLast = false,
	commentHeaderLayout,
	actorAvatarSize,
	renderCommentAction,
	renderCommentTools,
	renderCommentReplies,
	collapsibleReplyPreview,
	onRepliesExpandedChange,
	forceThreadConnector,
	continueThreadAfterReplies,
	renderCommentAvatar,
	renderTimestamp,
	renderReplyBody,
	renderReplyFooter,
	renderReply,
	renderBeforeReply,
	replyDrafts,
	onReplyDraftChange,
	onSelectReply,
	selectedReply,
	showReplySelection = true,
	replyRequest,
	renderCommentBody,
	renderEntry,
	positionLayoutKey,
	separatorAfter,
	activeEntryId,
	onAddCommentToChat,
	onAddReplyToChat,
	onViewSession,
	onOpenPullRequest,
	onSubmitReply,
	onResolveComment,
	commentActions = "reply-and-reactions",
	commentActionsPlacement = "footer",
	renderEarlierRepliesLabel,
	replyCollapseKey,
	replyRevealKey,
	earlierRepliesSelectedAppearance,
	earlierRepliesAppearance,
	showEarlierRepliesIcon,
	renderReplyComposer,
	onToggleReaction,
	className,
	headerClassName,
	headerScrollFade = false,
	hideHeader = false,
	sortOrder: controlledSortOrder,
	defaultSortOrder = "ascending",
	onSortOrderChange,
	filter: controlledFilter,
	defaultFilter = "all",
	onFilterChange,
	collapsed: controlledCollapsed,
}: Readonly<JiraActivityProps>) {
	const reduceMotion = useReducedMotion();
	const [uncontrolledEntries, setUncontrolledEntries] = useState(defaultEntries);
	const entries = controlledEntries ?? uncontrolledEntries;
	const [arrivals, settleArrival] = useEntryArrivals(entries);
	const [uncontrolledSortOrder, setUncontrolledSortOrder] = useState(defaultSortOrder);
	const sortOrder = controlledSortOrder ?? uncontrolledSortOrder;
	const [uncontrolledFilter, setUncontrolledFilter] = useState(defaultFilter);
	const filter = controlledFilter ?? uncontrolledFilter;
	const collapsed = controlledCollapsed ?? false;
	const actorsById = useMemo(() => {
		const actorDirectory = new Map<string, JiraActivityActor>();
		actorDirectory.set(currentUser.id, currentUser);
		for (const entry of entries) {
			actorDirectory.set(entry.actor.id, entry.actor);
			if (entry.kind === "comment") {
				for (const reply of entry.replies ?? []) {
					actorDirectory.set(reply.actor.id, reply.actor);
				}
			}
		}
		for (const actor of actors) actorDirectory.set(actor.id, actor);
		return actorDirectory;
	}, [actors, currentUser, entries]);

	function handleSortOrderChange(next: JiraActivitySortOrder) {
		if (controlledSortOrder === undefined) {
			setUncontrolledSortOrder(next);
		}
		onSortOrderChange?.(next);
	}

	function handleFilterChange(next: JiraActivityFilter) {
		if (controlledFilter === undefined) {
			setUncontrolledFilter(next);
		}
		onFilterChange?.(next);
	}

	function applyAction(action: Parameters<typeof jiraActivityReducer>[1]) {
		const nextState = jiraActivityReducer({ entries }, action);
		if (nextState.entries === entries) return;
		if (controlledEntries === undefined) {
			setUncontrolledEntries(nextState.entries);
		}
		onEntriesChange?.(nextState.entries);
	}

	// Entries are stored oldest-first; `descending` shows newest first without
	// mutating the canonical order the reducer appends to.
	const visibleEntries = useMemo(
		() => filterJiraActivityEntries(entries, filter),
		[entries, filter],
	);
	const orderedEntries = useMemo(
		() => (sortOrder === "descending" ? [...visibleEntries].reverse() : visibleEntries),
		[sortOrder, visibleEntries],
	);

	function handleAddComment(body: string) {
		applyAction({
			type: "add-comment",
			entry: createCommentEntry({
				id: crypto.randomUUID(),
				actor: currentUser,
				timestamp: "Just now",
				body,
			}),
		});
	}

	function handleAddReply(entry: JiraActivityCommentEntry, body: string, mentionedAgentIds?: readonly string[]) {
		if (onSubmitReply) {
			onSubmitReply(entry, body, mentionedAgentIds);
			return;
		}
		applyAction({
			type: "add-reply",
			entryId: entry.id,
			reply: createReply({
				id: crypto.randomUUID(),
				actor: currentUser,
				timestamp: "Just now",
				body,
			}),
		});
	}

	function handleToggleReaction(entry: JiraActivityCommentEntry, emoji: string) {
		if (onToggleReaction) {
			onToggleReaction(entry, emoji);
			return;
		}
		applyAction({
			type: "toggle-reaction",
			entryId: entry.id,
			emoji,
			actorId: currentUser.id,
		});
	}

	function handleResolveComment(entry: JiraActivityCommentEntry) {
		if (onResolveComment) {
			onResolveComment(entry);
			return;
		}
		applyAction({
			type: "toggle-resolved",
			entryId: entry.id,
		});
	}

	return (
		<div className={cn("group/activity flex w-full min-w-0 flex-col gap-4", className)}>
			{hideHeader ? null : (
				<div className={headerClassName} data-slot="jira-activity-header">
					<JiraActivityHeader
						count={visibleEntries.length}
						filter={filter}
						onFilterChange={handleFilterChange}
						onSortOrderChange={handleSortOrderChange}
						sortOrder={sortOrder}
					/>
					{headerScrollFade ? (
						<StickyRowScrollFade
							data-slot="jira-activity-header-scroll-fade"
						/>
					) : null}
				</div>
			)}

			{collapsed ? null : (
				<ol
					aria-label="Activity timeline"
					// Rail mode omits the sticky header; a little top pad keeps the
					// first mention chip clear of the metadata scrollport clip edge.
					className={cn("flex flex-col", hideHeader ? "pt-1" : null, fadeAfterLast && orderedEntries.length > 0 ? "pb-4" : null)}
				>
					{orderedEntries.map((entry, index) => {
						const customEntry = renderEntry?.(entry);
						const isLast = index === orderedEntries.length - 1;
						const isCardEntry = entry.kind !== "event";
						const isNestedComment = entry.kind === "comment" && Boolean(entry.parentId);
						const nextEntry = orderedEntries[index + 1];
						const separator = nextEntry ? separatorAfter?.(entry, nextEntry) : undefined;
						const isNextEntryCard = nextEntry?.kind !== "event" && !isLast;
						const isNextEntryThreadContinuation = nextEntry?.kind === "comment"
							&& (
								nextEntry.parentId === entry.id
								|| (
									entry.kind === "comment"
									&& entry.parentId != null
									&& nextEntry.parentId === entry.parentId
								)
							);
						// A nested review comment belongs to its parent card, and adjacent
						// nested siblings belong to the same thread group. Keep both seams
						// flush; each child owns the shared pt-3/pl-6 treatment.
						const spacingClassName = isNextEntryThreadContinuation
							? null
							: isLast
							? entry.kind === "comment" ? "pb-4" : "pb-3"
							: isCardEntry || isNextEntryCard
								? "pb-6"
								: "pb-2";
						const defaultEntry = entry.kind === "event" ? (
							<JiraActivityEvent
								entry={entry}
								onOpenPullRequest={onOpenPullRequest}
							/>
						) : entry.kind === "comment" ? (
							<JiraActivityComment
								actorAvatarSize={actorAvatarSize}
								onSelectReply={onSelectReply ? (targetId, actor) => onSelectReply(entry, targetId, actor) : undefined}
								selectedReplyId={selectedReply?.entryId === entry.id ? selectedReply.targetId : undefined}
								showReplySelection={showReplySelection}
									replyRequestId={replyRequest?.entryId === entry.id ? replyRequest.id : undefined}
								headerLayout={commentHeaderLayout}
								threaded={connectorStyle === "thread"}
								bodyContent={renderCommentBody?.(entry)}
								renderCommentTools={renderCommentTools}
								renderCommentReplies={renderCommentReplies}
								collapsibleReplyPreview={collapsibleReplyPreview}
								onRepliesExpandedChange={onRepliesExpandedChange ? (expanded) => onRepliesExpandedChange(entry, expanded) : undefined}
								forceThreadConnector={forceThreadConnector?.(entry)}
								continueThreadAfterReplies={continueThreadAfterReplies?.(entry)}
								renderTimestamp={renderTimestamp}
								renderReplyBody={renderReplyBody}
								renderReplyFooter={renderReplyFooter}
								renderReply={renderReply}
								renderBeforeReply={renderBeforeReply ? (reply) => renderBeforeReply(entry, reply) : undefined}
								replyDraft={replyDrafts === undefined ? undefined : replyDrafts[entry.id] ?? ""}
								onReplyDraftChange={onReplyDraftChange ? (value) => onReplyDraftChange(entry.id, value) : undefined}
								actorsById={actorsById}
								commentActions={commentActions}
								commentActionsPlacement={commentActionsPlacement}
								renderEarlierRepliesLabel={renderEarlierRepliesLabel}
								replyCollapseKey={replyCollapseKey?.(entry)}
								replyRevealKey={replyRevealKey?.(entry)}
								earlierRepliesSelectedAppearance={earlierRepliesSelectedAppearance}
								earlierRepliesAppearance={earlierRepliesAppearance}
								showEarlierRepliesIcon={showEarlierRepliesIcon}
								renderReplyComposer={renderReplyComposer}
								currentUser={currentUser}
								entry={entry}
								onAddReplyToChat={
									onAddReplyToChat
										? (reply) => onAddReplyToChat(reply, entry)
										: undefined
								}
								onAddToChat={
									onAddCommentToChat
										? () => onAddCommentToChat(entry)
										: undefined
								}
								onViewSession={onViewSession}
								onResolve={
									entry.allowResolve
										? () => handleResolveComment(entry)
										: undefined
								}
								onSubmitReply={(body, mentionedAgentIds) => handleAddReply(entry, body, mentionedAgentIds)}
								onToggleReaction={(emoji) => handleToggleReaction(entry, emoji)}
								action={renderCommentAction?.(entry)}
							/>
						) : (
							<JiraActivityChangedFiles
								entry={entry}
								hideLeadAvatar
								onView={onViewSession}
							/>
						);

						const arriving = arrivals.has(entry.id) && !reduceMotion;
						return (
							<motion.li
								animate={arriving ? ENTRY_ARRIVAL.animate : undefined}
								aria-current={entry.id === activeEntryId ? "step" : undefined}
								className="relative flex min-w-0 gap-2"
								data-active={entry.id === activeEntryId ? "" : undefined}
								data-jira-activity-entry-id={entry.id}
								data-jira-activity-entry-kind={entry.kind}
								data-jira-activity-has-more={isLast && fadeAfterLast ? "" : undefined}
								data-jira-activity-parent-id={
									entry.kind === "comment" ? entry.parentId : undefined
								}
								initial={arriving ? ENTRY_ARRIVAL.initial : undefined}
								key={entry.id}
								layout={positionLayoutKey !== undefined && !reduceMotion ? "position" : false}
								layoutDependency={positionLayoutKey}
								onAnimationComplete={arriving ? () => settleArrival(entry.id) : undefined}
								style={arriving ? { overflow: "hidden" } : undefined}
								transition={{ layout: { duration: motionDuration.slow, ease: motionEase.inOut }, ...(arriving ? ENTRY_ARRIVAL.transition : {}) }}
							>
								{/*
								 * The node gives its connector a 4px break below each icon.
								 */}
								{isNestedComment ? (
									<div
										aria-hidden
										className="flex w-8 shrink-0 justify-center"
										data-jira-activity-spine-continuation
									>
										<div className="w-px self-stretch bg-border" />
									</div>
								) : (
									<JiraActivityNode
										actorAvatarSize={actorAvatarSize}
										compactConnector={connectEntries === "adjacent-events"}
										renderAvatar={entry.kind === "comment" && renderCommentAvatar ? (avatar) => renderCommentAvatar(entry, avatar) : undefined}
										actor={entry.actor}
										attributedBy={entry.kind === "comment" ? entry.attributedBy : undefined}
										icon={
											entry.kind === "event"
												? (entry.pullRequest ? "pull-request" : entry.icon)
												: undefined
										}
										// A connected timeline extends each stem to the next row.
										isLast={isLast && fadeAfterLast ? false : connectEntries === "adjacent-events" ? !(entry.kind === "event" && nextEntry?.kind === "event") : !connectEntries || isLast}
										size={isCardEntry ? "card" : "event"}
										tone={connectorStyle === "thread" ? "thread" : "timeline"}
									/>
								)}
								<div
									className={cn(
										"min-w-0 flex-1",
										spacingClassName,
										isNestedComment ? "pt-3 pl-6" : null,
										isLast && fadeAfterLast ? "relative" : null,
									)}
								>
									{customEntry !== undefined ? customEntry : defaultEntry}
									{isLast && fadeAfterLast ? (
										<span aria-hidden className={cn("absolute -left-6 top-full h-4 w-px -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black,transparent)]", connectorStyle === "thread" ? "bg-bg-accent-gray-subtler" : "bg-border")} data-jira-activity-end-fade />
									) : null}
								</div>
								{separator ? <JiraActivityGroupSeparator className="absolute inset-x-0 -bottom-2" label={separator} /> : null}
							</motion.li>
						);
					})}
				</ol>
			)}

			{collapsed || composer === null ? null : composer === undefined ? (
				<JiraActivityComposer
					author={currentUser}
					onSubmit={handleAddComment}
					placeholder="Leave a comment..."
					variant="comment"
				/>
			) : (
				composer
			)}
		</div>
	);
}

export { JIRA_ACTIVITY_CURRENT_USER, JIRA_ACTIVITY_ENTRIES } from "./data";
export { JiraActivityCard, type JiraActivityCardProps } from "./jira-activity-card";
export { JiraActivityComposer, type JiraActivityComposerProps } from "./jira-activity-composer";
export { JiraActivityEntryGlyph } from "./jira-activity-node";
export {
	JiraActivityHeader,
	JiraActivityViewControl,
} from "./jira-activity-header";
export type {
	JiraActivityActor,
	JiraActivityActorKind,
	JiraActivityChangedFilesEntry,
	JiraActivityCommentEntry,
	JiraActivityEntry,
	JiraActivityEventEntry,
	JiraActivityEventIcon,
	JiraActivityFilter,
	JiraActivityPriority,
	JiraActivityReaction,
	JiraActivityReply,
	JiraActivitySegment,
	JiraActivitySortOrder,
} from "./jira-activity-types";
export type { JiraActivityViewFilterMode } from "./jira-activity-header";
export {
	jiraActivitySegmentsToPlainText,
	serializeActivityCommentsContext,
	type ActivityChatCommentContext,
} from "./lib/jira-activity-comment-text";
export type { JiraActivityReplyComposerProps } from "./jira-activity-comment";
