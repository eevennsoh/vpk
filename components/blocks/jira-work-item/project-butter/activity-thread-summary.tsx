"use client";

import { useCallback, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import AiGenerativeTextSummaryIcon from "@atlaskit/icon/core/ai-generative-text-summary";
import { JiraActivityEntryGlyph, type JiraActivityActor, type JiraActivityCommentEntry, type JiraActivityReply } from "@/components/blocks/jira-activity";
import { activityActorVpkLogo } from "@/components/blocks/jira-activity/jira-activity-actor-mention";
import { JiraActivityTimestamp } from "@/components/blocks/jira-activity/jira-activity-timestamp";
import { ThreadConnector } from "@/components/blocks/jira-activity/jira-activity-comment";
import { DescriptionRainbowText } from "@/components/blocks/jira-work-item/project-butter/description-rainbow-text";
import { HumanAgentAvatar } from "@/components/ui-custom/human-agent-avatar";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/ui/elapsed-time";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { motionDuration } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { projectButterReplyParticipants } from "./activity-feed-model";

export type ThreadSummary = Readonly<{ text: string; fixtureReplyCount: number }>;
export function summarizeReplies(replies: readonly JiraActivityReply[]): ThreadSummary {
	if (["onboarding-cursor-reply-1", "onboarding-cursor-reply-2", "onboarding-cursor-reply-3", "onboarding-cursor-reply-4", "onboarding-cursor-reply-5"].every((id, index) => replies[index]?.id === id)) {
		return {
			text: "Annie asked Marcus to check account setup and keyboard navigation. Marcus found that the validation messages need recovery instructions and the error summary needs focus. Annie agreed to include both fixes in the next pass.",
			fixtureReplyCount: 5,
		};
	}
	return { text: replies.slice(0, 1).map((reply) => `${reply.actor.name}: ${reply.body}`).join(""), fixtureReplyCount: 1 };
}

export function draftThreadInstruction(sources: readonly JiraActivityReply[]) {
	const recap = summarizeReplies(sources);
	const context = [recap.text, ...sources.slice(recap.fixtureReplyCount).map((reply) => `${reply.actor.name}: ${reply.body}`)].join("\n\n");
	return `Follow up on the work-item discussion:\n\n${context}\n\nAddress the agreed changes and report what you verified. Flag any open questions before proceeding.`;
}
// A status change leading the shown replies brings its own top padding, so the disclosure drops its bottom padding
// and the gap above the status matches the gap below it.
export const THREAD_DISCLOSURE_SPACING = "[&_[data-jira-activity-replies-disclosure]]:pt-0 [&_[data-jira-activity-replies-disclosure]]:pb-6 [&_[data-jira-activity-entry-id]:has([aria-label=Replies]>:not([hidden],[aria-hidden]):not(:not([hidden],[aria-hidden])~*)>*>:first-child>[data-jira-activity-entry-id])_[data-jira-activity-replies-disclosure]]:pb-0 [&_[data-jira-activity-card-body]:has(>[data-jira-activity-thread-stem])]:pb-3 [&_[aria-label=Replies]>:not([hidden],[aria-hidden]):not(:not([hidden],[aria-hidden])~*)]:pt-0 [&_[aria-label=Replies]>:not([hidden],[aria-hidden]):not(:not([hidden],[aria-hidden])~*)>*]:pt-0 [&_[aria-label=Replies]>[aria-hidden]>*]:pt-0 [&_[aria-label=Replies]>:last-child:not([data-jira-activity-entry-id])>*]:pb-0 [&_:has(>div>div[data-jira-activity-entry-id])_[aria-label=Replies]>:last-child:not([data-jira-activity-entry-id])>*]:pb-3!";
const VISIBLE_REPLIES_THREAD_RAIL = [
	"[&_[data-jira-activity-entry-id]:has([aria-label=Replies]:not([hidden])>div:not([hidden])):not(:has([aria-hidden=true]_[aria-label=Replies]))_[data-jira-activity-thread-stem]]:bg-bg-accent-gray-subtler",
	"[&_[data-jira-activity-entry-id]:has([aria-label=Replies]:not([hidden])>div:not([hidden])):not(:has([aria-hidden=true]_[aria-label=Replies]))_[data-jira-activity-thread-stem]]:[background-image:none]",
	"[&_[data-jira-activity-entry-id]:has([aria-label=Replies]:not([hidden])>div:not([hidden])):not(:has([aria-hidden=true]_[aria-label=Replies]))_[data-jira-activity-replies-disclosure]>[data-jira-activity-thread-continuation]]:bg-bg-accent-gray-subtler",
	"[&_[data-jira-activity-entry-id]:has([aria-label=Replies]:not([hidden])>div:not([hidden])):not(:has([aria-hidden=true]_[aria-label=Replies]))_[data-jira-activity-replies-disclosure]>[data-jira-activity-thread-continuation]]:[background-image:none]",
	"[&_[data-jira-activity-entry-id]:has([aria-label=Replies]:not([hidden])>div:not([hidden])):not(:has([aria-hidden=true]_[aria-label=Replies]))_[data-jira-activity-replies-disclosure]>[data-jira-activity-thread-continuation]]:[mask-image:none]",
].join(" ");
const HIDDEN_REPLIES_THREAD_RAIL = [
	"[&_[data-jira-activity-entry-id]:has([aria-hidden=true]_[aria-label=Replies]):not(:has([data-summary-active])):not(:has(button[aria-label^=Unpin]))_[data-jira-activity-thread-stem]]:hidden",
	"[&_[data-jira-activity-entry-id]:has([aria-hidden=true]_[aria-label=Replies]):not(:has([data-summary-active])):not(:has(button[aria-label^=Unpin]))_[data-jira-activity-replies-disclosure]>[data-jira-activity-thread-continuation]]:hidden",
].join(" ");
const PINNED_COLLAPSED_THREAD_RAIL = [
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-card]:has(>[data-jira-activity-card-body]>[data-jira-activity-thread-stem])]:relative!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-card-body]:has(>[data-jira-activity-thread-stem])]:static!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:bottom-8!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:bg-transparent!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:border-l!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:border-dashed!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:border-border!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-stem]]:[mask-image:linear-gradient(to_bottom,black_60%,transparent)]!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-continuation]]:hidden!",
	"[&_[data-jira-activity-entry-id]:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-replies-disclosure]>div>button[aria-expanded=true]))_[data-jira-activity-thread-branch]]:hidden!",
].join(" ");
export const SESSION_THREAD_RAIL = [
	"[&_[data-jira-activity-replies-disclosure]:not(:has(>div>button[aria-expanded=true]))]:pb-0",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-card]:has(>[data-jira-activity-card-body]>[data-jira-activity-thread-stem])]:relative",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-card-body]:has(>[data-jira-activity-thread-stem])]:static",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-thread-stem]]:bottom-8",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-thread-stem]]:[mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-thread-continuation]]:hidden",
	"[&_[data-jira-activity-entry-id]:not(:has([data-summary-active]))_[data-jira-activity-thread-branch]]:[clip-path:inset(0_0_0_1px)]",
	"[&_[data-summary-thread-branch]]:[clip-path:none]",
	"[&_[data-jira-activity-card]:has([data-summary-active])>[data-jira-activity-card-body]]:relative!",
	"[&_[data-jira-activity-card]:has([data-summary-active])_[data-jira-activity-thread-stem]]:bottom-0!",
	"[&_[data-jira-activity-card]:has([data-summary-active])_[data-jira-activity-thread-stem]]:[mask-image:none]!",
	"[&_[data-jira-activity-card]:has([data-summary-active])_[data-jira-activity-thread-continuation]]:block!",
	"[&_[data-jira-activity-card]:has([data-summary-active])_[data-jira-activity-thread-continuation]]:[mask-image:none]!",
	"[&_[data-jira-activity-replies-disclosure]:not(:has(>div>button[aria-expanded=true]))>[data-jira-activity-thread-continuation]]:[mask-image:linear-gradient(to_bottom,black,transparent)]",
	THREAD_DISCLOSURE_SPACING,
	"[&_[data-jira-activity-replies-disclosure]:has(>div>button[aria-expanded=true])>[data-jira-activity-thread-continuation]]:[mask-image:none]",
	VISIBLE_REPLIES_THREAD_RAIL,
	HIDDEN_REPLIES_THREAD_RAIL,
	PINNED_COLLAPSED_THREAD_RAIL,
].join(" ");
export const PINNED_THREAD_RAIL = [
	"[&>div>ol>li:has(button[aria-label^=Unpin]):not(:has([data-jira-activity-group-separator]))]:mb-3",
	"[&>div>ol>li:has([data-jira-activity-group-separator])]:mb-10",
	"[&>div>ol>li:has(button[aria-label^=Unpin]):not([data-jira-activity-has-more])_[data-jira-activity-timeline-stem]]:hidden",
	VISIBLE_REPLIES_THREAD_RAIL,
	HIDDEN_REPLIES_THREAD_RAIL,
	PINNED_COLLAPSED_THREAD_RAIL,
].join(" ");
export const SUMMARY_TRANSITION = "[&_[data-jira-activity-entry-id]:has([data-summary-avatar-stack])_[data-slot=jira-activity-comment-header]:not([data-jira-activity-reply-header])]:transition-[padding] [&_[data-jira-activity-entry-id]:has([data-summary-avatar-stack])_[data-slot=jira-activity-comment-header]:not([data-jira-activity-reply-header])]:duration-slow [&_[data-jira-activity-entry-id]:has([data-summary-avatar-stack])_[data-slot=jira-activity-comment-header]:not([data-jira-activity-reply-header])]:ease-out-practical [&_[data-jira-activity-entry-id]:has([data-summary-avatar-stack])_[data-slot=jira-activity-comment-header]:not([data-jira-activity-reply-header])]:motion-reduce:transition-none";
export const SUMMARIZED_THREAD = "[&_[data-slot=jira-activity-comment-header]:not([data-jira-activity-reply-header])]:ps-(--summary-header-inset)";
const FOLD_TRANSITION = "transition-[grid-template-rows,opacity] duration-slow ease-out-practical motion-reduce:transition-none";
const AVATAR_SIZE = 24;
const AVATAR_STEP = 16;
// The pair's morph also carries its wrapper's 4px nudge (applied instantly), so the two can never drift apart.
const IDENTITY_MOTION = { durationMs: motionDuration.medium * 1000, pauseWhenOffscreen: false } as const;

function threadParticipants(entry: JiraActivityCommentEntry) {
	const author = entry.attributedBy;
	const participants: JiraActivityActor[] = [entry.actor];
	if (author) participants.push({ id: author.name, name: author.name, avatarSrc: author.avatarSrc, kind: "person" });
	for (const actor of projectButterReplyParticipants(entry.replies ?? [])) {
		if (!participants.some((participant) => participant.id === actor.id || participant.name === actor.name)) participants.push(actor);
	}
	return participants;
}

function ThreadHeaderAvatars({ entry, participants, width, avatar, summarized }: Readonly<{
	entry: JiraActivityCommentEntry | undefined;
	participants: readonly JiraActivityActor[];
	width: number;
	avatar: ReactNode;
	summarized: boolean;
}>) {
	const shown = participants.slice(0, 4);
	const pair = entry?.actor.kind === "agent" && entry.attributedBy ? { agent: entry.actor, human: entry.attributedBy } : null;
	const [pairSettled, setPairSettled] = useState(false);
	if (!summarized && pairSettled) setPairSettled(false);
	const onPairSettled = useCallback(() => setPairSettled(true), []);
	const showParticipants = summarized && (!pair || pairSettled);
	return (
		<div className="relative flex size-8 items-center justify-center">
			{pair ? <>
				<span className="sr-only" role="img" aria-label={summarized ? undefined : `${pair.agent.name}, used by ${pair.human.name}`} aria-hidden={summarized} />
				<div aria-hidden className="pointer-events-none absolute left-1 top-1 z-10 has-[[data-composition=group]]:translate-x-1" data-summary-avatar-pair>
					<HumanAgentAvatar agent={{ name: pair.agent.name, appearance: pair.agent.appearance, avatarSrc: pair.agent.avatarSrc, brandName: pair.agent.brandName, vpkLogo: activityActorVpkLogo(pair.agent) }} human={pair.human} sizePx={24} groupSizePx={24} animate composition={summarized ? "horizontal-group" : "compact"} motion={IDENTITY_MOTION} onAnimationComplete={summarized ? onPairSettled : undefined} />
				</div>
			</> : <div aria-hidden={summarized} className={cn("transition-[opacity,scale] duration-slow ease-out-practical motion-reduce:transition-none", summarized ? "scale-75 opacity-0" : null)}>{avatar}</div>}
			<div
				aria-hidden={!summarized}
				aria-label={summarized ? `Thread participants: ${participants.map(({ name }) => name).join(", ")}` : undefined}
				role="img"
				data-summary-avatar-stack
				data-summary-inset={summarized ? Math.max(0, width - 32) : undefined}
				className="pointer-events-none absolute inset-y-0 left-0 flex items-center"
				style={{ width }}
			>
				{shown.map((actor, index) => pair && index < 2 ? null : (
					<span
						key={actor.id}
						style={{ "--summary-avatar-offset": `${index * AVATAR_STEP}px`, transitionDelay: showParticipants ? `${(index - (pair ? 2 : 0)) * motionDuration.xxshort}s` : undefined, zIndex: shown.length - index } as CSSProperties}
						className={cn(
							"absolute flex size-6 translate-x-(--summary-avatar-offset) items-center justify-center rounded-full bg-surface ring-1 ring-surface",
							"transition-opacity motion-reduce:transition-none",
							showParticipants ? "duration-fast ease-linear opacity-100" : "duration-normal ease-in opacity-0",
						)}
					>
						<JiraActivityEntryGlyph actor={actor} animate={false} sizePx={AVATAR_SIZE} />
					</span>
				))}
			</div>
		</div>
	);
}

type SummaryRun = Readonly<{ sources: readonly JiraActivityReply[]; runAtMs: number; showing: boolean; animate: boolean }>;
type AutoSummary = Readonly<{ entries: readonly JiraActivityCommentEntry[]; active: boolean; activatedAtMs: number; latestReplyEntryIds?: ReadonlySet<string> }>;

export function useWorkItemThreadSummaries(auto?: AutoSummary) {
	const [state, setState] = useState<Readonly<{ active: boolean; runs: ReadonlyMap<string, SummaryRun> }>>(() => ({ active: false, runs: new Map() }));
	const [expandedReplies, setExpandedReplies] = useState<ReadonlySet<string>>(() => new Set());
	const restoreButtons = useRef(new Map<string, HTMLButtonElement>());
	const disclosureContainers = useRef(new Map<string, HTMLDivElement>());
	const triggers = useRef(new Map<string, HTMLButtonElement>());
	const idPrefix = useId();
	let runs = state.runs;
	if (auto) {
		const entered = auto.active && !state.active;
		let nextRuns: Map<string, SummaryRun> | undefined;
		if (auto.active) {
			for (const entry of auto.entries) {
				const replies = entry.replies ?? [];
				const previous = runs.get(entry.id);
				if (!replies.length) {
					if (previous) { nextRuns ??= new Map(runs); nextRuns.delete(entry.id); }
					continue;
				}
				const known = new Set(previous?.sources.map((reply) => reply.id) ?? []);
				const added = replies.filter((reply) => !known.has(reply.id));
				if (!previous || added.length) {
					const runAtMs = entered || !previous ? auto.activatedAtMs : Math.max(auto.activatedAtMs, ...added.map((reply) => reply.createdAtMs ?? auto.activatedAtMs));
					nextRuns ??= new Map(runs);
					const showSummary = entered || !auto.latestReplyEntryIds?.has(entry.id);
					nextRuns.set(entry.id, { sources: replies, runAtMs, showing: showSummary, animate: true });
				} else if (entered && !previous.showing) {
					nextRuns ??= new Map(runs);
					nextRuns.set(entry.id, { ...previous, showing: true });
				}
			}
			const ids = new Set(auto.entries.map((entry) => entry.id));
			for (const id of runs.keys()) if (!ids.has(id)) { nextRuns ??= new Map(runs); nextRuns.delete(id); }
		}
		if (nextRuns || state.active !== auto.active) {
			runs = nextRuns ?? runs;
			setState({ active: auto.active, runs });
		}
	}

	return function summaryFor(entry: JiraActivityCommentEntry | undefined, visible = true, previewCount = entry?.replyPreviewCount ?? 0) {
		const entryId = entry?.id ?? "";
		const run = runs.get(entryId);
		const sources = run?.showing && (auto || run.sources === entry?.replies) ? run.sources : null;
		const hiddenReplyCount = (entry?.replies?.length ?? 0) - (sources ? 0 : Math.max(0, Math.floor(previewCount)));
		const showAvatarStack = hiddenReplyCount > 0 && !expandedReplies.has(entryId);
		const participants = entry ? threadParticipants(entry) : [];
		const avatarWidth = AVATAR_SIZE + Math.max(0, Math.min(participants.length, 4) - 1) * AVATAR_STEP;
		const summaryId = `${idPrefix}-${encodeURIComponent(entryId)}`;

		return {
			summarized: sources !== null,
			showAvatarStack,
			setRepliesExpanded(expanded: boolean) {
				setExpandedReplies((current) => {
					if (current.has(entryId) === expanded) return current;
					const next = new Set(current);
					if (expanded) next.add(entryId); else next.delete(entryId);
					return next;
				});
			},
			headerInset: Math.max(0, avatarWidth - 32),
			renderAvatar(_entry: JiraActivityCommentEntry, avatar: ReactNode) {
				return <ThreadHeaderAvatars entry={entry} participants={participants} width={avatarWidth} avatar={avatar} summarized={showAvatarStack} />;
			},
			renderAction(replies: readonly JiraActivityReply[], collapseReplies?: () => void) {
				if (!replies.length) return null;
				return (
					<Tooltip>
						<TooltipTrigger render={
							<Button
								ref={(node) => { if (node) triggers.current.set(entryId, node); else triggers.current.delete(entryId); }}
								type="button"
								size="icon-compact"
								variant="ghost"
								selectedAppearance="icon-only"
								aria-label="Summarize thread"
								aria-controls={summaryId}
								aria-expanded={sources !== null}
								onClick={() => {
									collapseReplies?.();
									setState((current) => {
										const next = new Map(current.runs);
										const previous = next.get(entryId);
										next.set(entryId, auto && previous ? { ...previous, showing: true, animate: false } : { sources: replies, runAtMs: Date.now(), showing: true, animate: true });
										return { ...current, runs: next };
									});
									requestAnimationFrame(() => (restoreButtons.current.get(entryId) ?? disclosureContainers.current.get(entryId)?.querySelector("button"))?.focus({ preventScroll: true }));
								}}
							/>
						}>
							<AiGenerativeTextSummaryIcon label="" size="small" />
						</TooltipTrigger>
						<TooltipContent>Summarize thread</TooltipContent>
					</Tooltip>
				);
			},
			renderReplies(replies: ReactNode, expandReplies: () => void, summary: ThreadSummary, onDraft?: (sources: readonly JiraActivityReply[]) => void, sessionDisclosure?: Readonly<{ disclosure: ReactNode; expanded: boolean }>) {
				const result = auto && sources ? summarizeReplies(sources) : summary;
				const replyContent = (
					<div inert={sources !== null && !sessionDisclosure?.expanded} aria-hidden={sources !== null && !sessionDisclosure?.expanded} className={cn("grid", sources && !sessionDisclosure?.expanded ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]")}>
						<div className="min-h-0" style={{ overflow: sources && !sessionDisclosure?.expanded ? "clip" : undefined }}>{replies}</div>
					</div>
				);
				return (
					<div className="grid">
						{sessionDisclosure ? <><div ref={(node) => { if (node) disclosureContainers.current.set(entryId, node); else disclosureContainers.current.delete(entryId); }}>{sessionDisclosure.disclosure}</div>{replyContent}</> : replyContent}
						<div
							id={summaryId}
							data-summary-active={sources ? "" : undefined}
							inert={sources === null}
							aria-hidden={sources === null}
							className={cn("relative grid", sources && FOLD_TRANSITION, sources ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}
						>
							<div className={cn("min-h-0", sources ? "overflow-visible" : "overflow-clip")}>
								<div className="mt-3 grid gap-2 rounded-lg bg-bg-neutral-subtle py-3 pr-3">
									<div className="group/activity-timestamp relative flex flex-wrap items-center gap-2 text-sm font-medium">
										{sources ? <ThreadConnector centered continued={false} summary /> : null}
										<AiGenerativeTextSummaryIcon label="" size="small" />
										<span>Summary</span>
										{sources && run && (!auto || (auto.active && visible)) ? (
											<JiraActivityTimestamp content={
												<Tooltip>
													<TooltipTrigger render={<span className="rounded-sm underline-offset-2 outline-none hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring" tabIndex={0} />}>
														<RelativeTime format="compact" timestampMs={run.runAtMs} />
													</TooltipTrigger>
													<TooltipContent positionerClassName="z-[650]" role="tooltip" side="bottom">
														<RelativeTime format="long" timestampMs={run.runAtMs} />
													</TooltipContent>
												</Tooltip>
											} />
										) : null}
									</div>
									<p className="text-sm text-text">{sources ? run?.animate ? <DescriptionRainbowText key={sources.map((reply) => reply.id).join("|")} text={result.text} onComplete={() => setState((current) => {
										const previous = current.runs.get(entryId);
										if (!previous?.animate || previous.sources !== sources) return current;
										const next = new Map(current.runs);
										next.set(entryId, { ...previous, animate: false });
										return { ...current, runs: next };
									})} /> : result.text : null}</p>
									{sources && sources.length > result.fixtureReplyCount ? (
										<ul className="grid gap-1 text-sm text-text">
											{sources.slice(result.fixtureReplyCount).map((reply) => (
												<li key={reply.id}><strong>{reply.actor.name}</strong> · {reply.body}</li>
											))}
										</ul>
									) : null}
									<div className="mt-2 flex flex-wrap items-center gap-2">
										{sessionDisclosure ? null : <Button ref={(node) => { if (node) restoreButtons.current.set(entryId, node); else restoreButtons.current.delete(entryId); }} variant="outline" onClick={() => {
											expandReplies();
											setState((current) => {
												const next = new Map(current.runs);
												const previous = next.get(entryId);
												if (auto && previous) next.set(entryId, { ...previous, showing: false, animate: false });
												else next.delete(entryId);
												return { ...current, runs: next };
											});
											requestAnimationFrame(() => triggers.current.get(entryId)?.focus({ preventScroll: true }));
										}}>Show replies</Button>}
										{onDraft && sources ? <Button variant="outline" onClick={() => onDraft(sources)}>{entry?.actor.kind === "agent" ? <span aria-hidden><JiraActivityEntryGlyph actor={entry.actor} animate={false} /></span> : null}Draft instruction</Button> : null}
									</div>
								</div>
							</div>
						</div>
					</div>
				);
			},
		};
	};
}

export function useWorkItemThreadSummary(entry: JiraActivityCommentEntry | undefined) {
	return useWorkItemThreadSummaries()(entry);
}
