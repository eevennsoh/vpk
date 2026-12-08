"use client";

import CloudIcon from "@atlaskit/icon-lab/core/cloud";
import BranchIcon from "@atlaskit/icon/core/branch";
import LockLockedIcon from "@atlaskit/icon/core/lock-locked";
import ScreenIcon from "@atlaskit/icon/core/screen";
import { motion, useInView, useIsPresent } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

import {
	AgentListPrStatusIcon,
	AgentListTime,
} from "@/components/blocks/agent-list/agent-list-card";
import { AgentListAttributionAvatarGroup } from "@/components/blocks/agent-list/agent-list-identity";
import { PullRequest } from "@/components/blocks/pull-request/components/pull-request";
import { PullRequestList } from "@/components/blocks/jira-issue/pull-request-cluster";
import { CyclingByline } from "@/components/ui/cycling-byline";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AgentAvatarVisual } from "@/components/ui-custom/agent-avatar-visual";
import { RelativeTimestampTooltip } from "@/components/ui-custom/relative-timestamp-tooltip";
import { motionDuration, motionEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

import {
	AGENT_SESSION_STATUS_LABEL,
	isActiveAgentSessionState,
	toAgentSessionMetadataSegments,
	type AgentSessionMetadataSegment,
} from "./agent-session-long-metadata";
import { getAgentSessionRole, type AgentSessionItem, type AgentSessionProps } from "./agent-session-types";
import type { AgentSessionAvatarPreview } from "./agent-session-avatar-preview";
import { AgentSessionLifecycleLabel } from "./agent-session-lifecycle";
import type { ToolCallHandoff } from "./use-agent-session-tool-call-handoff";

const WORKING_LABEL_DWELL_MS = 2_200;
const METADATA_ROW_CLASS = "@container/session-metadata flex w-full min-w-0 items-center gap-1 text-xs text-text-subtle";
const METADATA_FIELDS_CLASS = "flex min-w-0 items-center gap-1";
const METADATA_TIMING = {
	enter: { duration: motionDuration.slower, ease: motionEase.inOut },
	exit: { duration: motionDuration.slow, ease: motionEase.inOut },
} as const;
const METADATA_VISIBILITY = {
	visible: { opacity: 1, transition: METADATA_TIMING.enter },
	hidden: { opacity: 0, transition: METADATA_TIMING.exit },
} as const;
const FLEXIBLE_METADATA_CLAUSE = "min-w-0 max-w-28 flex-initial @[32rem]/session-metadata:max-w-72";
const METADATA_CLAUSE_WIDTH = {
	agent: "min-w-0 shrink",
	branch: FLEXIBLE_METADATA_CLAUSE,
	artifact: FLEXIBLE_METADATA_CLAUSE,
	time: "shrink-0",
};

/** The `·` between metadata chunks. Decorative — the chunks read fine without it. */
function MetadataDot() {
	return (
		<span aria-hidden="true" className="shrink-0 text-text-subtlest">
			·
		</span>
	);
}

/**
 * Who a session is private to, or `null` for the viewer's own session. A
 * session is either yours (no mark) or private to its owner — there is no
 * team-shared state, so someone else's session always shows the padlock.
 */
function sessionAccessOwner(item: AgentSessionItem): string | null {
	if (item.privateTo) return item.privateTo;
	return getAgentSessionRole(item) === "viewer" ? item.invokedBy?.name ?? "" : null;
}

/** Trailing padlock for a session the viewer does not own. */
function AccessMark({ interactive = true, person }: Readonly<{ interactive?: boolean; person: string }>) {
	const mark = (
		<span aria-label={`Private session${person ? ` by ${person}` : ""}`} className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-icon-subtlest outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3!" data-access-mark="private" role="img" tabIndex={person ? 0 : undefined}>
			<LockLockedIcon color="currentColor" label="" size="small" />
		</span>
	);
	return interactive && person ? <Tooltip><TooltipTrigger render={mark} /><TooltipContent positionerClassName="z-[650]" role="tooltip">Session by {person}</TooltipContent></Tooltip> : mark;
}

/**
 * Where the session runs — icon only, with an accessible host label. The
 * timestamp sits beside this mark so the byline never prints "Cloud" or
 * "Local".
 *
 * `cloud` comes from icon-lab because `@atlaskit/icon/core` only ships
 * `cloud-arrow-up` (an upload action, not a location); `screen` is core. Same
 * pairing the Jira session flyout's Session row uses, so the glyph means the
 * same thing wherever it appears.
 */
// react-doctor-disable-next-line react-doctor/no-multi-component-file -- These are the sub-parts of one metadata line, colocated so short and long densities cannot drift apart; splitting six presentational fragments across six files would cost more than it explains.
export function AgentSessionHostSegment({ compact = false, isLocal }: Readonly<{ compact?: boolean; isLocal: boolean }>) {
	const label = isLocal ? "Local session" : "Cloud session";
	const HostIcon = isLocal ? ScreenIcon : CloudIcon;

	return (
		<span
			aria-label={label}
			className={cn("grid shrink-0 place-items-center text-icon-subtlest", compact ? "size-3 [&_span]:size-3! [&_svg]:size-3!" : "size-4 [&_span]:size-4! [&_svg]:size-4!")}
			role="img"
		>
			<HostIcon color="currentColor" label="" size="small" />
		</span>
	);
}

/** `#1306: Add guest checkout`, the identifier convention shared with Smart Links. */
function toArtifactLabel(item: AgentSessionItem): string | undefined {
	if ((item.pullRequests?.length ?? 0) > 1) return `${item.pullRequests?.length} pull requests`;
	const number = item.sessionDetails?.pullRequestNumber;
	if (number === undefined) {
		return undefined;
	}

	const title = item.sessionDetails?.pullRequestTitle;
	return title === undefined ? `#${number}` : `#${number}: ${title}`;
}

/** `#1306` — the compact short-byline form, without the pull-request title. */
function toPullRequestNumberLabel(item: AgentSessionItem): string | undefined {
	if ((item.pullRequests?.length ?? 0) > 1) return `${item.pullRequests?.length} pull requests`;
	const number = item.sessionDetails?.pullRequestNumber;
	return number === undefined ? undefined : `#${number}`;
}

function SessionTimestamp({ interactive = true, item }: Readonly<{ interactive?: boolean; item: AgentSessionItem }>) {
	const isPresent = useIsPresent();
	const timestamp = item.updatedAtMs ?? item.completedAtMs ?? item.startedAtMs;
	const hasExactTime = typeof timestamp === "number" && Number.isFinite(timestamp);
	const text = item.timeLabel === undefined ? <AgentListTime item={item} /> : <time dateTime={hasExactTime ? new Date(timestamp).toISOString() : undefined}><AgentListTime item={item} /></time>;
	if (!interactive || !isPresent || (!item.timeLabel && !hasExactTime)) return <span data-last-update="">{text}</span>;
	return (
		<RelativeTimestampTooltip className="rounded-sm text-text-subtle underline-offset-2 outline-none hover:text-text hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring" data-last-update="" data-session-drag-ignore="" label={item.timeLabel} timestampMs={hasExactTime ? timestamp : undefined}>
			{text}
		</RelativeTimestampTooltip>
	);
}

function SingleSessionPullRequest({ item, label }: Readonly<{ item: AgentSessionItem; label: string }>) {
	const details = item.sessionDetails;
	const number = details?.pullRequestNumber;
	if (!details || number === undefined) return null;
	const status = item.prStatus ?? "created";
	return <PullRequest additions={details.additions ?? 0} author={details.pullRequestAuthor ? { name: details.pullRequestAuthor.name, avatarUrl: details.pullRequestAuthor.src } : undefined} branch={details.branch} checks={item.pullRequestChecks} checksExpandable={false} className="border-none bg-transparent shadow-none" deletions={details.deletions ?? 0} filesChanged={details.files} number={number} repository={details.repository} showFix={false} status={status === "merged" ? "Merged" : status === "failed" ? "Failed" : "Open"} targetBranch={details.targetBranch} title={details.pullRequestTitle ?? label} variant="flyout" />;
}

const PULL_REQUEST_HOVER_COLORS = {
	created: "group-hover/agent-row:text-icon-success group-focus-within/agent-row:text-icon-success",
	failed: "group-hover/agent-row:text-icon-danger group-focus-within/agent-row:text-icon-danger",
	merged: "group-hover/agent-row:text-icon-accent-purple group-focus-within/agent-row:text-icon-accent-purple",
} as const satisfies Record<NonNullable<AgentSessionItem["prStatus"]>, string>;

function SessionPullRequest({ interactive = true, item, label }: Readonly<{ interactive?: boolean; item: AgentSessionItem; label: string }>) {
	const [open, setOpen] = useState(false);
	const isPresent = useIsPresent();
	const canInteract = interactive && isPresent;
	const number = item.sessionDetails?.pullRequestNumber;
	const multiple = (item.pullRequests?.length ?? 0) > 1;
	if (!multiple && number === undefined) return null;
	const status = item.prStatus ?? "created";
	const preview = multiple ? {
		triggerLabel: label,
		detailsLabel: "Pull requests",
		iconStatus: "created" as const,
		hoverColor: undefined,
		body: <PullRequestList pullRequests={item.pullRequests ?? []} />,
	} : {
		triggerLabel: `Pull request ${label}`,
		detailsLabel: `Pull request #${number} details`,
		iconStatus: status,
		hoverColor: PULL_REQUEST_HOVER_COLORS[status],
		body: <SingleSessionPullRequest item={item} label={label} />,
	};
	return (
		<HoverCard open={canInteract && open} onOpenChange={setOpen}>
			<HoverCardTrigger aria-hidden={canInteract ? undefined : true} aria-label={preview.triggerLabel} onFocus={() => setOpen(true)} render={<span className="group/session-pr flex min-w-0 shrink items-center gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" data-session-drag-ignore="" inert={!canInteract} role="group" tabIndex={0} />}>
				<AgentListPrStatusIcon className={cn("size-3 text-icon-subtlest [&_span]:size-3! [&_svg]:size-3!", preview.hoverColor)} status={preview.iconStatus} />
				<span className="min-w-0 truncate text-text-subtle underline-offset-2 group-hover/session-pr:underline group-focus-visible/session-pr:underline" data-session-pr-title="">{label}</span>
			</HoverCardTrigger>
			<HoverCardContent align="start" aria-label={preview.detailsLabel} className="w-[320px] max-w-[calc(100vw-48px)] overflow-hidden p-0" positionerClassName="z-[650]" role="region" sideOffset={8}>
				{preview.body}
			</HoverCardContent>
		</HoverCard>
	);
}

/**
 * The agent mark inside the metadata line.
 *
 * A bare session shows its agent at 16px, flush with the text. A session with a
 * known invoker overlaps the agent hexagon and person photo in the shared
 * AvatarGroup facepile at 16px.
 */
// react-doctor-disable-next-line react-doctor/no-multi-component-file -- These are the sub-parts of one metadata line, colocated so short and long densities cannot drift apart; splitting six presentational fragments across six files would cost more than it explains.
function LongMetadataIdentity({ item, renderAgentAvatar }: Readonly<{ item: AgentSessionItem; renderAgentAvatar?: AgentSessionAvatarPreview }>) {
	const attributedBy = item.invokedBy;
	if (attributedBy) {
		return (
			<AgentListAttributionAvatarGroup
				agent={item.agent}
				attributedBy={attributedBy}
				attributionOrder="agent-first"
				sizePx={16}
				appearance="coding"
				renderAgentAvatar={renderAgentAvatar}
			/>
		);
	}

	const avatar = (
		<AgentAvatarVisual
			appearance="coding"
			avatarClassName="after:border-0"
			avatarSrc={item.agent.avatarSrc}
			brandName={item.agent.brandName}
			label=""
			sizePx={16}
			vpkLogo={item.agent.vpkLogo}
		/>
	);
	return <span className="flex size-4 shrink-0 items-center justify-center">{renderAgentAvatar?.(item.agent, avatar) ?? avatar}</span>;
}

type MetadataFieldPhase = "visible" | "exiting" | "measuring";

function AgentSessionToolCallByline({ handoff, labels, phase }: Readonly<{ handoff: ToolCallHandoff; labels: readonly string[]; phase: MetadataFieldPhase }>) {
	const [index, setIndex] = useState(0);
	const bylineRef = useRef<HTMLSpanElement>(null);
	const isInView = useInView(bylineRef);
	const isPresent = useIsPresent();
	const { onWorkingActivityComplete, reducedMotion } = handoff;
	const labelIndex = reducedMotion ? 0 : index % labels.length;
	const label = labels[labelIndex];
	const shouldAdvance = phase === "visible" && isPresent && isInView && (onWorkingActivityComplete !== undefined || (!reducedMotion && labels.length > 1));
	const advanceActivity = useEffectEvent(() => {
		if (!shouldAdvance) return false;
		if (onWorkingActivityComplete && (reducedMotion || labelIndex === labels.length - 1)) {
			onWorkingActivityComplete();
			return false;
		}
		setIndex((current) => current + 1);
		return true;
	});

	useEffect(() => {
		if (!shouldAdvance) return;

		const interval = window.setInterval(() => {
			if (!advanceActivity()) window.clearInterval(interval);
		}, WORKING_LABEL_DWELL_MS);
		return () => window.clearInterval(interval);
	}, [shouldAdvance]);

	return (
		<>
			<MetadataDot />
			<span className="min-w-0" data-agent-session-tool-call="" ref={phase === "measuring" ? undefined : bylineRef} title={label}>
				{reducedMotion || phase === "measuring" ? (
					<span className="block truncate">{label}</span>
				) : (
					<CyclingByline animateOnMount exiting={phase === "exiting"} propagateExit textTransition={METADATA_TIMING}>{label}</CyclingByline>
				)}
			</span>
		</>
	);
}

type MetadataField = Readonly<{ key: string; className: string; render: (phase: MetadataFieldPhase) => ReactNode }>;
type MetadataLayout = Readonly<{ key: string; fields: readonly MetadataField[] }>;
type MetadataChange = Readonly<{ layout: MetadataLayout; exiting: ReadonlySet<string>; entering: ReadonlySet<string> }>;
type MetadataTransition = Readonly<{
	layout: MetadataLayout;
	targetKey: string;
	entering?: ReadonlySet<string>;
	exit?: { change: MetadataChange; remaining: ReadonlySet<string> };
}>;

function metadataPositions(row: HTMLSpanElement) {
	const positions = new Map<string, DOMRect>();
	for (const field of row.children) {
		const key = field.getAttribute("data-agent-session-metadata-field");
		if (key !== null) positions.set(key, (field.lastElementChild ?? field).getBoundingClientRect());
	}
	return positions;
}

function AnimatedSessionMetadata({ layout }: Readonly<{ layout: MetadataLayout }>) {
	const currentRow = useRef<HTMLSpanElement>(null);
	const nextRow = useRef<HTMLSpanElement>(null);
	const [transition, setTransition] = useState<MetadataTransition>({ layout, targetKey: layout.key });
	if (transition.targetKey !== layout.key) {
		setTransition({ ...transition, targetKey: layout.key, exit: undefined });
	}

	const displayed = transition.layout.key === layout.key ? layout : transition.layout;
	const change = transition.exit?.change;
	const measuring = displayed.key !== layout.key && change === undefined;
	const measurePositions = useEffectEvent(() => {
		if (!measuring || !currentRow.current || !nextRow.current) return;
		const before = metadataPositions(currentRow.current);
		const after = metadataPositions(nextRow.current);
		const staysPut = (key: string) => {
			const current = before.get(key);
			const next = after.get(key);
			return current && next && Math.abs(current.x - next.x) < 1 && Math.abs(current.y - next.y) < 1;
		};
		const exiting = new Set([...before.keys()].filter((key) => !staysPut(key)));
		const entering = new Set([...after.keys()].filter((key) => !staysPut(key)));
		const change = { layout, exiting, entering };
		setTransition((state) => state.targetKey !== layout.key ? state : exiting.size > 0
			? { ...state, exit: { change, remaining: exiting } }
			: { layout, targetKey: layout.key, entering });
	});

	useEffect(() => {
		if (!measuring) return;
		const frame = window.requestAnimationFrame(() => measurePositions());
		return () => window.cancelAnimationFrame(frame);
	}, [layout.key, measuring]);

	function finishExit(key: string, change: MetadataChange) {
		setTransition((state) => {
			if (state.exit?.change !== change || !state.exit.remaining.has(key)) return state;
			const remaining = new Set(state.exit.remaining);
			remaining.delete(key);
			return remaining.size > 0
				? { ...state, exit: { change, remaining } }
				: { layout: change.layout, targetKey: change.layout.key, entering: change.entering };
		});
	}

	return (
		<span className="relative min-w-0 flex-1">
			<span className={METADATA_FIELDS_CLASS} data-agent-session-metadata="" ref={currentRow}>
				{displayed.fields.map((field) => {
					const exiting = change?.exiting.has(field.key) ?? false;
					const entering = transition.entering?.has(field.key) ?? false;
					return (
						<motion.span
							animate={exiting ? "hidden" : "visible"}
							aria-hidden={exiting ? true : undefined}
							className={field.className}
							data-agent-session-metadata-field={field.key}
							inert={exiting}
							initial={entering ? "hidden" : false}
							key={field.key}
							onAnimationComplete={exiting && change ? (target) => { if (target === "hidden") finishExit(field.key, change); } : undefined}
							style={exiting || entering ? { willChange: "opacity" } : undefined}
							variants={METADATA_VISIBILITY}
						>
							{field.render(exiting ? "exiting" : "visible")}
						</motion.span>
					);
				})}
			</span>
			{measuring ? (
				<span aria-hidden="true" className={cn(METADATA_FIELDS_CLASS, "invisible absolute inset-0")} inert ref={nextRow}>
					{layout.fields.map((field) => <span className={field.className} data-agent-session-metadata-field={field.key} key={field.key}>{field.render("measuring")}</span>)}
				</span>
			) : null}
		</span>
	);
}

// react-doctor-disable-next-line react-doctor/no-multi-component-file -- The sub-parts share one metadata line across sizes.
function LongMetadataSegment({ agentIdentity, interactive, item, lifecycleLabelPlacement, segment }: Readonly<{
	agentIdentity: ReactNode;
	interactive: boolean;
	item: AgentSessionItem;
	lifecycleLabelPlacement: AgentSessionProps["lifecycleLabelPlacement"];
	segment: AgentSessionMetadataSegment;
}>) {
	switch (segment.kind) {
		case "agent":
			return (
				<span className="flex min-w-0 items-center gap-1" data-agent-session-agent="">
					{agentIdentity}
					{segment.label === undefined ? null : (
						<span className="min-w-0 truncate text-text-subtle" title={segment.label}>
							{lifecycleLabelPlacement === "metadata" ? <AgentSessionLifecycleLabel state={item.state} /> : segment.label}
						</span>
					)}
				</span>
			);
		case "branch":
			return <span className="flex min-w-0 items-center gap-1"><span className="grid size-3 shrink-0 place-items-center [&_span]:size-3! [&_svg]:size-3!"><BranchIcon label="" size="small" /></span><span className="min-w-0 truncate" title={segment.label}>{segment.label}</span></span>;
		case "artifact":
			return segment.label ? <SessionPullRequest interactive={interactive} item={item} label={segment.label} /> : null;
		case "time":
			return (
				<span className="flex shrink-0 items-center gap-1 text-nowrap">
					{segment.host === undefined ? null : (
						<AgentSessionHostSegment compact isLocal={segment.host === "local"} />
					)}
					<SessionTimestamp interactive={interactive} item={item} />
				</span>
			);
		default: {
			const _exhaustive: never = segment.kind;
			return _exhaustive;
		}
	}
}

/**
 * Long-form metadata: `<mark> Claude · #1306: … · ☁ 2m`.
 *
 * Working activity takes over from the agent name and follows the timestamp.
 */
// react-doctor-disable-next-line react-doctor/no-multi-component-file -- These are the sub-parts of one metadata line, colocated so short and long densities cannot drift apart; splitting six presentational fragments across six files would cost more than it explains.
export function AgentSessionLongMetadata({ animateMetadataChanges = false, compact = false, hideAgentAvatar = false, item, lifecycleLabelPlacement = "trailing", renderAgentAvatar, showArtifact = true, showBranch = false, toolCallHandoff: handoff }: Readonly<{ animateMetadataChanges?: boolean; compact?: boolean; hideAgentAvatar?: boolean; item: AgentSessionItem; lifecycleLabelPlacement?: AgentSessionProps["lifecycleLabelPlacement"]; renderAgentAvatar?: AgentSessionAvatarPreview; showArtifact?: boolean; showBranch?: boolean; toolCallHandoff?: ToolCallHandoff }>) {
	// Deliberately not `getAgentListHost`, which answers "cloud" for a payload
	// that simply never said. Undefined here means the row stays quiet about
	// where it ran rather than asserting a default onto the card.
	const declaredHost = item.host ?? item.sessionDetails?.host;
	const accessOwner = sessionAccessOwner(item);
	const showLifecycleInMetadata = lifecycleLabelPlacement === "metadata";
	const toolCalls = handoff?.showToolCalls && item.workingLabels ? { handoff, labels: item.workingLabels } : undefined;
	const identity = hideAgentAvatar ? null : (
		<>
			<LongMetadataIdentity item={item} renderAgentAvatar={renderAgentAvatar} />
			{toolCalls && !item.invokedBy ? <span className="sr-only">{item.agent.name}</span> : null}
		</>
	);
	const inlineIdentity = animateMetadataChanges ? null : identity;
	const segments = toAgentSessionMetadataSegments({
		agentName: showLifecycleInMetadata ? AGENT_SESSION_STATUS_LABEL[item.state] : item.agent.name,
		branch: showBranch ? item.branch : undefined,
		artifactLabel: toArtifactLabel(item),
		showArtifact,
		compact: toolCalls !== undefined || (compact && !showLifecycleInMetadata),
		host: declaredHost,
		prStatus: item.prStatus,
	}).filter((segment) => segment.kind !== "agent" || segment.label !== undefined || inlineIdentity !== null);
	const fields = segments.map((segment, index): MetadataField => {
		const previous = segments[index - 1];
		const hasDivider = previous && (previous.kind !== "agent" || previous.label !== undefined);
		return {
			key: segment.kind,
			className: cn("flex items-center gap-1", segment.kind === "agent" && segment.label === undefined ? "shrink-0" : METADATA_CLAUSE_WIDTH[segment.kind]),
			render: (phase) => (
				<>
					{hasDivider ? <MetadataDot /> : null}
					<LongMetadataSegment agentIdentity={inlineIdentity} interactive={phase === "visible"} item={item} lifecycleLabelPlacement={lifecycleLabelPlacement} segment={segment} />
				</>
			),
		};
	});
	if (toolCalls) fields.push({
		key: "tool-call",
		className: "flex min-w-0 max-w-max flex-1 items-center gap-1 overflow-hidden",
		render: (phase) => <AgentSessionToolCallByline handoff={toolCalls.handoff} labels={toolCalls.labels} phase={phase} />,
	});
	if (accessOwner !== null) fields.push({
		key: "access",
		className: "flex shrink-0 items-center gap-1",
		render: (phase) => <><MetadataDot /><AccessMark interactive={phase === "visible"} person={accessOwner} /></>,
	});
	if (!animateMetadataChanges) return (
		<span className={METADATA_ROW_CLASS} data-agent-session-metadata="">
			{fields.map((field) => <span className={field.className} key={field.key}>{field.render("visible")}</span>)}
		</span>
	);

	const key = JSON.stringify([segments, accessOwner, toolCalls !== undefined, item.timeLabel]);
	return (
		<span className={METADATA_ROW_CLASS}>
			{identity}
			<AnimatedSessionMetadata layout={{ key, fields }} />
		</span>
	);
}

/**
 * Owner short byline: `Claude · ☁ Last week` or `#1306 Add guest checkout · ☁ Last week`.
 *
 * The leading 32px identity already shows the agent (and invoker). This line
 * names who ran it until a pull request exists, then leads with the PR. It pairs
 * the host icon with when. Lifecycle stays outside the byline in the trailing control
 * slot shared with the more-actions button.
 */
// react-doctor-disable-next-line react-doctor/no-multi-component-file -- Short and long metadata stay together so the two densities cannot drift apart.
export function AgentSessionShortMetadata({ item }: Readonly<{ item: AgentSessionItem }>) {
	const declaredHost = item.host ?? item.sessionDetails?.host;
	const pullRequestLabel = toPullRequestNumberLabel(item);
	const pullRequestTitle = item.sessionDetails?.pullRequestTitle;
	const accessOwner = sessionAccessOwner(item);

	return (
		<span className="flex w-full min-w-0 items-center gap-1 text-xs text-text-subtle">
			{pullRequestLabel === undefined ? (
				isActiveAgentSessionState(item.state) ? null : (
					<span className="min-w-0 truncate text-text-subtle" title={item.agent.name}>
						{item.agent.name}
					</span>
				)
			) : (
				<SessionPullRequest item={item} label={(item.pullRequests?.length ?? 0) > 1 || pullRequestTitle === undefined ? pullRequestLabel : `${pullRequestLabel} ${pullRequestTitle}`} />
			)}
			{pullRequestLabel === undefined && isActiveAgentSessionState(item.state) ? null : <MetadataDot />}
			<span className="flex shrink-0 items-center gap-1 text-nowrap">
				{declaredHost === undefined ? null : (
					<AgentSessionHostSegment compact isLocal={declaredHost === "local"} />
				)}
				<SessionTimestamp item={item} />
			</span>
			{accessOwner === null ? null : <><MetadataDot /><AccessMark person={accessOwner} /></>}
		</span>
	);
}
