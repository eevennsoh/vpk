import type { JiraActivityActor, JiraActivityCommentEntry, JiraActivityEntry, JiraActivityEventEntry, JiraActivityReply } from "@/components/blocks/jira-activity";
import { getAgentSessionRole } from "@/components/blocks/agent-session/agent-session-types";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { PROJECT_BUTTER_SESSION_EPOCH } from "@/components/blocks/jira-work-item/project-butter/data";
import { projectButterPersonAvatar } from "@/components/blocks/jira-work-item/project-butter/people";
import { PROJECT_BUTTER_VIEWER } from "@/components/blocks/jira-work-item/project-butter/people";

export type ProjectButterActivityView = "Activity" | "Audit";
export type ProjectButterActivitySort = "newest" | "oldest";
/** Explore WIP filter menu: which kinds of activity the feed shows. */
export type ProjectButterActivityFilters = Readonly<{ updates: boolean; agents: boolean; comments: boolean }>;
export const PROJECT_BUTTER_ACTIVITY_FILTERS_ALL: ProjectButterActivityFilters = { updates: true, agents: true, comments: true };

const replySentences = new Intl.Segmenter("en", { granularity: "sentence" });
const MAX_REPLY_EXCERPT_LENGTH = 72;

export function projectButterReplyParticipants(replies: readonly JiraActivityReply[]): JiraActivityActor[] {
	return [...new Map(replies.map(({ actor }) => [actor.id, actor])).values()].reverse();
}

export function getProjectButterReplyExcerpt(body: string): string {
	const firstSentence = replySentences.segment(body.trim()).containing(0)?.segment.replace(/\s+/gu, " ").trim() ?? "";
	const characters = Array.from(firstSentence);
	return characters.length > MAX_REPLY_EXCERPT_LENGTH
		? `${characters.slice(0, MAX_REPLY_EXCERPT_LENGTH).join("").trimEnd()}…`
		: firstSentence;
}

const INVOCATION_PREFIX = "invocation-";
const UPDATE_GROUP_PREFIX = "updates-";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export function latestVisibleActivityReply(entry: JiraActivityCommentEntry, showAgentReplyProgress: boolean) {
	return entry.replies?.findLast((reply) => showAgentReplyProgress || reply.generationStartedAtMs === undefined);
}

export function projectButterSessionIdFromEntry(id: string): string | null {
	return id.startsWith(INVOCATION_PREFIX) ? id.slice(INVOCATION_PREFIX.length) : null;
}

function relativeLabel(atMs: number, fallback: string): string {
	const age = Math.max(0, PROJECT_BUTTER_SESSION_EPOCH - atMs);
	if (age < MINUTE) return "just now";
	if (age < HOUR) return `${Math.floor(age / MINUTE)} ${Math.floor(age / MINUTE) === 1 ? "min" : "mins"} ago`;
	if (age < 24 * HOUR) return `${Math.floor(age / HOUR)} ${Math.floor(age / HOUR) === 1 ? "hour" : "hours"} ago`;
	return fallback;
}

function agentActor(session: ProjectButterSessionItem): JiraActivityActor {
	return { id: session.agent.id ?? session.id, name: session.agent.name, kind: "agent", appearance: "coding", avatarSrc: session.agent.avatarSrc, brandName: session.agent.brandName, vpkLogo: session.agent.vpkLogo };
}

function personActor(name: string, avatarSrc?: string): JiraActivityActor {
	return { id: `butter-person-${name}`, name, kind: "person", avatarSrc: avatarSrc ?? projectButterPersonAvatar(name) };
}

function invoker(session: ProjectButterSessionItem): JiraActivityActor {
	const name = session.invokedBy?.name ?? PROJECT_BUTTER_VIEWER.name;
	return personActor(name, session.invokedBy?.avatarSrc);
}

/**
 * Session starts produce one thread with the session card.
 * Seeded dialogue replies follow; a session without dialogue ends on its latest message.
 */
export function projectButterSessionInvocation(session: ProjectButterSessionItem): JiraActivityCommentEntry {
	const createdAtMs = session.invokedAtMs ?? PROJECT_BUTTER_SESSION_EPOCH;
	const timestamp = relativeLabel(createdAtMs, session.timeLabel ?? "Just now");
	const person = invoker(session);
	const agent = agentActor(session);
	const privateVisibility = getAgentSessionRole(session) === "owner" ? { visibility: "private" as const } : {};
	const reply = (id: string, actor: JiraActivityActor, body: string, atMs: number): JiraActivityReply => ({ id, actor, body, timestamp: relativeLabel(atMs, session.timeLabel ?? ""), createdAtMs: atMs, ...privateVisibility });
	const prompt = session.prompt ? [reply(`prompt-${session.id}`, person, session.prompt, createdAtMs)] : [];
	const dialogue = (session.activityReplies ?? []).map((item) => ({ ...reply(item.id, item.author === session.agent.name ? agent : personActor(item.author), item.body, createdAtMs + item.minutesAfter * MINUTE), ...(item.visibility ? { visibility: item.visibility } : {}) }));
	const latest = dialogue.length === 0 && session.state !== "running" ? [reply(`response-${session.id}`, agent, session.message, createdAtMs + MINUTE)] : [];
	const thread: JiraActivityCommentEntry = {
		id: `${INVOCATION_PREFIX}${session.id}`, kind: "comment", actor: agent, attributedBy: { name: person.name, avatarSrc: person.avatarSrc }, headerLabel: `${person.name} added ${agent.name}`, timestamp, createdAtMs,
		body: [{ type: "text", text: session.title }],
		replies: [...prompt, ...dialogue, ...latest],
		allowReply: true, defaultRepliesExpanded: false, replyPreviewCount: 1,
	};
	return thread;
}

function entryKind(entry: JiraActivityEntry): keyof ProjectButterActivityFilters {
	if (entry.id.startsWith(INVOCATION_PREFIX)) return "agents";
	return entry.kind === "comment" ? "comments" : "updates";
}

export function selectProjectButterActivity(entries: readonly JiraActivityEntry[], filters: ProjectButterActivityFilters, sort: ProjectButterActivitySort) {
	return entries
		.filter((entry) => filters[entryKind(entry)])
		.sort((a, b) => ((a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)) * (sort === "oldest" ? 1 : -1));
}

/** Pinned comments lead the feed in pin order; everything else keeps its order. */
export function pinProjectButterComments(entries: readonly JiraActivityEntry[], pinnedIds: readonly string[]): readonly JiraActivityEntry[] {
	if (pinnedIds.length === 0) return entries;
	const byId = new Map(entries.map((entry) => [entry.id, entry]));
	const pinned = pinnedIds.flatMap((id) => {
		const entry = byId.get(id);
		return entry?.kind === "comment" ? [{ ...entry, replyPreviewCount: 0 }] : [];
	});
	const pinnedSet = new Set(pinned.map((entry) => entry.id));
	return [...pinned, ...entries.filter((entry) => !pinnedSet.has(entry.id))];
}

/** Restore the stored reply preview before persisting a pinned presentation clone. */
export function unpinProjectButterEntries(entries: readonly JiraActivityEntry[], canonical: readonly JiraActivityEntry[], pinnedIds: readonly string[]): JiraActivityEntry[] {
	const byId = new Map(canonical.map((entry) => [entry.id, entry]));
	return entries.map((entry) => {
		if (entry.kind !== "comment" || !pinnedIds.includes(entry.id)) return entry;
		const original = byId.get(entry.id);
		const { replyPreviewCount: _preview, ...rest } = entry;
		return original?.kind === "comment" ? { ...rest, replyPreviewCount: original.replyPreviewCount } : rest;
	});
}

function joinNames(names: readonly string[]): string {
	return names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** "4 updates: changed status, assignee and description." — or "Created this work item and 3 updates: …" when the run holds the creation. */
export function projectButterUpdateSummary(events: readonly JiraActivityEventEntry[], fieldLabels: (entry: JiraActivityEventEntry) => readonly string[]): string {
	const updates = events.filter((entry) => entry.icon !== "created");
	const fields = [...new Set(updates.flatMap((entry) => fieldLabels(entry).map((label) => label.toLowerCase())))];
	const count = `${updates.length} ${updates.length === 1 ? "update" : "updates"}${fields.length ? `: changed ${joinNames(fields)}` : ""}`;
	return updates.length === events.length ? `${count}.` : `Created this work item and ${count}.`;
}

export type ProjectButterUpdateGroups = ReadonlyMap<string, readonly JiraActivityEventEntry[]>;

/**
 * Collapses runs of two or more adjacent events into one summary row.
 * A single event stays on its own line.
 */
export function groupProjectButterUpdates(entries: readonly JiraActivityEntry[], fieldLabels: (entry: JiraActivityEventEntry) => readonly string[]) {
	const groups = new Map<string, readonly JiraActivityEventEntry[]>();
	const grouped: JiraActivityEntry[] = [];
	let run: JiraActivityEventEntry[] = [];
	const flush = () => {
		// The creation counts toward a run only once two other updates already form a group,
		// so a fresh item and its first edit stay readable as their own rows.
		if (run.filter((entry) => entry.icon !== "created").length < 2) grouped.push(...run);
		else {
			const head = run[0];
			const id = `${UPDATE_GROUP_PREFIX}${head.id}`;
			groups.set(id, run);
			grouped.push({ id, kind: "event", actor: head.actor, timestamp: head.timestamp, createdAtMs: head.createdAtMs, icon: "edit", segments: [{ type: "text", text: projectButterUpdateSummary(run, fieldLabels) }] });
		}
		run = [];
	};
	for (const entry of entries) {
		// Every event in an unbroken sequence, including the creation, shares one disclosure.
		if (entry.kind === "event") run.push(entry);
		else {
			flush();
			grouped.push(entry);
		}
	}
	flush();
	return { entries: grouped, groups: groups as ProjectButterUpdateGroups };
}
