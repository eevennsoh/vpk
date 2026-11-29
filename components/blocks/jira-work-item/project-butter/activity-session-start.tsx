"use client";

import { useReducedMotion } from "motion/react";

import { AgentSession } from "@/components/blocks/agent-session";
import { JiraActivityEntryGlyph, type JiraActivityEventEntry, type JiraActivityReply } from "@/components/blocks/jira-activity";
import { ThreadConnector, ThreadContinuation } from "@/components/blocks/jira-activity/jira-activity-comment";
import { JiraActivityEvent } from "@/components/blocks/jira-activity/jira-activity-event";
import { ThreadReplyReveal } from "@/components/blocks/jira-activity/thread-reply-reveal";
import { useEntryArrivals } from "@/components/blocks/jira-activity/use-entry-arrivals";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";

export function ProjectButterSessionStart({ session, onOpen }: Readonly<{ session: ProjectButterSessionItem; onOpen: (id: string) => void }>) {
	return (
		<div className="relative rounded-lg border border-border bg-surface" data-project-butter-session-start={session.id}>
			<AgentSession animateLayout={false} density="long" items={[{ ...session, updatedAtMs: session.updatedAtMs ?? session.invokedAtMs }]} onView={(item) => onOpen(item.id)} selectedItemId={null} showLinkWorkItemMenuItem={false} showWorkingSpinner={session.state === "running"} variant="large" />
		</div>
	);
}

type ThreadEventsEntry = Readonly<{ replies?: readonly JiraActivityReply[]; activityEvents?: readonly JiraActivityEventEntry[] }>;

/** The reply each event precedes, by time; events newer than every reply trail the thread. */
function threadEventAnchors({ replies = [], activityEvents = [] }: ThreadEventsEntry) {
	return activityEvents.map((event) => ({ event, replyId: replies.find((reply) => event.createdAtMs !== undefined && reply.createdAtMs !== undefined && reply.createdAtMs > event.createdAtMs)?.id }));
}

function threadEventsBeforeReply(entry: ThreadEventsEntry, replyId: string) {
	return threadEventAnchors(entry).filter((anchor) => anchor.replyId === replyId).map((anchor) => anchor.event);
}

export function trailingThreadEvents(entry: ThreadEventsEntry) {
	return threadEventAnchors(entry).filter((anchor) => anchor.replyId === undefined).map((anchor) => anchor.event);
}

/** Thread events folded away with `hiddenReplies`: those anchored before a hidden reply, plus trailing ones once the whole thread folds. */
export function threadEventsHiddenWith(entry: ThreadEventsEntry, hiddenReplies: readonly Readonly<{ id: string }>[]) {
	const hidden = new Set(hiddenReplies.map((reply) => reply.id));
	const wholeThread = (entry.replies ?? []).every((reply) => hidden.has(reply.id));
	return threadEventAnchors(entry).filter((anchor) => anchor.replyId === undefined ? wholeThread : hidden.has(anchor.replyId)).map((anchor) => anchor.event);
}

/** Thread events that happened before `reply`, or null so the thread keeps no empty slot. */
export function renderThreadEventsBeforeReply(entry: ThreadEventsEntry, reply: Readonly<{ id: string }>) {
	const events = threadEventsBeforeReply(entry, reply.id);
	return events.length ? <ProjectButterThreadEvents continued events={events} /> : null;
}

/**
 * A status change that joins an open thread opens from the top like a new reply, instead of popping in.
 * Before a reply it takes 4px more below (pb-4) than above: the text above it carries line-height slack
 * the reply header below doesn't, so equal padding read as a tighter bottom gap.
 */
export function ProjectButterThreadEvents({ events = [], continued = false }: Readonly<{ events?: readonly JiraActivityEventEntry[]; continued?: boolean }>) {
	const [arrivals] = useEntryArrivals(events, { untimed: true });
	const reduceMotion = useReducedMotion() === true;
	return events.map((event, index) => <ThreadReplyReveal arriving={arrivals.has(event.id)} earlier={false} key={event.id} reduceMotion={reduceMotion} shown><div className={continued && index === events.length - 1 ? "relative pt-3 pb-4" : "relative pt-3"} data-jira-activity-entry-id={event.id}>{continued || index < events.length - 1 ? <ThreadContinuation className="top-3" /> : null}<div className="relative flex items-center gap-2"><ThreadConnector centered continued={false} /><span className="flex size-6 shrink-0 items-center justify-center"><JiraActivityEntryGlyph actor={event.actor} icon={event.icon} /></span><JiraActivityEvent entry={event} /></div></div></ThreadReplyReveal>);
}
