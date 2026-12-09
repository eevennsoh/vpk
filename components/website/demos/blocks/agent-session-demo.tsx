"use client";

import { useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import { RovoChatProvider } from "@/app/contexts/context-rovo-chat";
import { AGENT_SESSION_CLOUD_ITEMS, AGENT_SESSION_ITEMS, AgentSession, type AgentSessionItem } from "@/components/blocks/agent-session";
import Page from "@/components/blocks/agent-session/page";
import { useAgentSessionArrivals } from "@/components/blocks/agent-session-column/use-agent-session-arrivals";
import { JiraIssue } from "@/components/blocks/jira-issue";
import type { JiraIssueAgentActivity } from "@/components/blocks/jira-issue/agent-activity";
import { BOARD_CARD_FINISHED_RUN } from "@/components/blocks/jira-issue/project-butter-finished-demo";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { JgpRovoOverlay } from "@/components/projects/jira-golden-journey-v1/components/jira-golden-journey-v1-rovo-overlay";
import { JGP_CHAT_AGENT_PROFILES } from "@/components/projects/jira-golden-journey-v1/data/agent-chat-data";
import { useJgpAgentChatDemo } from "@/components/projects/jira-golden-journey-v1/hooks/use-jira-golden-journey-v1-agent-chat-demo";
import { agentSessionDemoProfiles, agentSessionDemoScenario } from "@/components/projects/shared/lib/agent-session-demo-chat";
import { renderAgentSessionDemoArtifacts } from "@/components/projects/shared/components/agent-session-demo-artifacts";
import { AgentSessionShowcase, ButterSessionPermissionControls, type ButterSessionPermission } from "@/components/projects/shared/components/agent-session-showcase";
import { HeaderLanyards } from "@/components/projects/shared/components/eu26-header-lanyards";

const TEAM_CHAT_PROFILES = agentSessionDemoProfiles(JGP_CHAT_AGENT_PROFILES, AGENT_SESSION_CLOUD_ITEMS);

export function AgentSessionDemoJiraForYou() {
	return (
		<div className="w-full bg-surface p-4">
			<AgentSession
				density="jira-for-you"
				items={AGENT_SESSION_CLOUD_ITEMS}
				localSessionAction="view"
				onView={() => {}}
				showWorkingSpinner
				size="large"
			/>
		</div>
	);
}

export function AgentSessionDemoComparison() {
	const [permission, setPermission] = useState<ButterSessionPermission>("mine");
	const [chatActive, setChatActive] = useState(false);
	return (
		<div className="flex w-full min-w-0 flex-col items-center gap-4 bg-surface p-4">
			<ButterSessionPermissionControls onPermissionChange={setPermission} permission={permission} />
			<AgentSessionShowcase active={chatActive} className="w-full" headingPlacement="above" onSessionOpen={() => setChatActive(true)} permission={permission} profiles={JGP_CHAT_AGENT_PROFILES} />
		</div>
	);
}

function TeamSessionDemoContent() {
	const [viewerOwner, setViewerOwner] = useState<NonNullable<AgentSessionItem["invokedBy"]> | null>(null);
	const [answeredSessionIds, setAnsweredSessionIds] = useState<ReadonlySet<string>>(new Set());
	const { activeSessionId, chatContextBar, externalThinkingMessageId, isSwitchingSession, openAgentChat } = useJgpAgentChatDemo();
	const activeSession = AGENT_SESSION_CLOUD_ITEMS.find((item) => item.id === activeSessionId);
	const awaitingAnswer = activeSession?.state === "needs-input" && !answeredSessionIds.has(activeSession.id);
	return (
		<>
			<Page answeredSessionIds={answeredSessionIds} host="cloud" onOpenCloudSession={(session) => {
				setViewerOwner(session.role === "viewer" ? session.invokedBy ?? { name: "" } : null);
				void openAgentChat(agentSessionDemoScenario(session, TEAM_CHAT_PROFILES, AGENT_SESSION_CLOUD_ITEMS.find((item) => item.id === session.id)?.state === "needs-input"));
			}} size="large" team />
			<JgpRovoOverlay chatContextBar={chatContextBar} externalThinkingMessageId={externalThinkingMessageId} isSwitchingSession={isSwitchingSession} onQuestionAnswer={awaitingAnswer ? () => { if (activeSessionId) setAnsweredSessionIds((current) => new Set(current).add(activeSessionId)); } : undefined} readOnly={viewerOwner !== null} readOnlyOwner={viewerOwner ?? undefined} renderWidget={renderAgentSessionDemoArtifacts} />
		</>
	);
}

export function AgentSessionDemoTeam() {
	return <RovoChatProvider agentProfiles={TEAM_CHAT_PROFILES}><HeaderLanyards><TeamSessionDemoContent /></HeaderLanyards></RovoChatProvider>;
}

function DemoPage(props: React.ComponentProps<typeof Page>) {
	return <RovoChatProvider agentProfiles={TEAM_CHAT_PROFILES}><HeaderLanyards><Page {...props} /></HeaderLanyards></RovoChatProvider>;
}

export default function AgentSessionDemo() {
	return <DemoPage />;
}

export function AgentSessionDemoMediumDetached() {
	return <DemoPage variant="medium-detached" />;
}

export function AgentSessionDemoMediumAttached() {
	return <DemoPage variant="medium-attached" />;
}

export function AgentSessionDemoSmall() {
	return <DemoPage variant="small" />;
}

export function AgentSessionDemoDrag() {
	return <DemoPage drag />;
}

export function AgentSessionDemoUnlinked() {
	return <DemoPage density="unlinked" host="local" />;
}

export function AgentSessionDemoLocalShort() {
	return <DemoPage host="local" size="small" />;
}

export function AgentSessionDemoLocalLong() {
	return <DemoPage host="local" size="large" />;
}

export function AgentSessionDemoCloudShort() {
	return <DemoPage host="cloud" size="small" />;
}

export function AgentSessionDemoCloudLong() {
	return <DemoPage host="cloud" size="large" />;
}

const CLOUD_ANIMATION_STATES = [
	{ value: "idle", label: "Idle" },
	{ value: "needs-input", label: "Needs input" },
	{ value: "running", label: "Working" },
	{ value: "complete", label: "Complete" },
] as const;

const CLOUD_ANIMATION_STATES_WORKING_FIRST = [
	CLOUD_ANIMATION_STATES[0],
	CLOUD_ANIMATION_STATES[2],
	CLOUD_ANIMATION_STATES[1],
	CLOUD_ANIMATION_STATES[3],
] as const;

const CLOUD_ANIMATION_SESSION: AgentSessionItem = { ...AGENT_SESSION_CLOUD_ITEMS[0], id: "cloud-session-animation", role: "owner" };

function CloudSessionAnimationRow({ label, showPullRequest = true, state }: Readonly<{ label: string; showPullRequest?: boolean; state?: AgentSessionItem["state"] }>) {
	// Idle hides the status while the same session finishes its name return.
	const lifecycleState = state ?? "needs-input";
	const items = useMemo(() => [{
		...CLOUD_ANIMATION_SESSION,
		state: lifecycleState,
		...(showPullRequest ? {} : {
			prStatus: undefined,
			pullRequests: undefined,
			sessionDetails: { ...CLOUD_ANIMATION_SESSION.sessionDetails, pullRequestNumber: undefined },
		}),
	}], [lifecycleState, showPullRequest]);
	return (
		<section aria-label={label} className="max-w-full">
			<AgentSession animateLifecycleVisibility className="rounded-lg border border-border bg-surface" items={items} showLifecycle={state !== undefined} size="large" />
		</section>
	);
}

export function AgentSessionDemoCloudAnimation({ stateOrder = "default" }: Readonly<{ stateOrder?: "default" | "working-before-needs-input" }> = {}) {
	const stateOptions = stateOrder === "working-before-needs-input" ? CLOUD_ANIMATION_STATES_WORKING_FIRST : CLOUD_ANIMATION_STATES;
	const [state, setState] = useState<(typeof CLOUD_ANIMATION_STATES)[number]["value"]>("idle");
	return (
		<div className="flex w-full min-w-0 flex-col items-center gap-6 bg-surface p-6">
			<ToggleGroup
				aria-label="Cloud session state"
				className="max-w-full flex-wrap justify-center"
				onValueChange={([value]) => {
					const option = stateOptions.find((candidate) => candidate.value === value);
					if (option) setState(option.value);
				}}
				size="sm"
				value={[state]}
				variant="outline"
			>
				{stateOptions.map((option) => (
					<ToggleGroupItem key={option.value} value={option.value}>
						{option.label}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<CloudSessionAnimationRow label="Manual cloud session" showPullRequest={state === "complete"} state={state === "idle" ? undefined : state} />
		</div>
	);
}

const STATE_CHANGE_OPTIONS = [
	{ value: "running", label: "Working", chinState: "working" },
	{ value: "needs-input", label: "Needs input", chinState: "awaiting-input" },
	{ value: "ready-for-review", label: "Ready for review", chinState: "ready-for-review" },
	{ value: "complete", label: "Complete", chinState: "completed" },
] as const satisfies readonly Readonly<{ value: AgentSessionItem["state"]; label: string; chinState: JiraIssueAgentActivity["state"] }>[];

type StateChangeOption = (typeof STATE_CHANGE_OPTIONS)[number];

const STATE_CHANGE_RUN = BOARD_CARD_FINISHED_RUN[0];
const STATE_CHANGE_SESSION = AGENT_SESSION_ITEMS[0];

function stateChangeChinActivities(option: StateChangeOption): readonly JiraIssueAgentActivity[] {
	return option.chinState === "completed" ? [] : [{
		id: STATE_CHANGE_RUN.id,
		stateTransition: STATE_CHANGE_RUN.stateTransition,
		name: STATE_CHANGE_RUN.agentName,
		agentBrandName: STATE_CHANGE_RUN.agentBrandName,
		invokedBy: STATE_CHANGE_RUN.invokedBy,
		label: STATE_CHANGE_RUN.summary,
		sessionTitle: STATE_CHANGE_RUN.summary,
		host: "cloud",
		role: "owner",
		timeLabel: "12m",
		state: option.chinState,
	}];
}

/** Feeds the row the same revision props the Agent Session Column does, so its status swap plays. */
function StateChangeSessionRow({ items, stateChangeVersions }: Readonly<{
	items: readonly AgentSessionItem[];
	stateChangeVersions: ReadonlyMap<string, number>;
}>) {
	const shouldReduceMotion = useReducedMotion();
	const { arrivingItemIds, onArrivalComplete, onStateChangeComplete, stateChangedItemIds } = useAgentSessionArrivals({
		items,
		presentation: "expanded:large:short",
		reduceMotion: shouldReduceMotion === true,
		stateChangeVersions,
	});
	return (
		<AgentSession
			arrivingItemIds={arrivingItemIds}
			items={items}
			onArrivalComplete={onArrivalComplete}
			onStateChangeComplete={onStateChangeComplete}
			showLifecycleLabel={items[0]?.state === "complete"}
			showWorkingSpinner
			size="small"
			stateChangedItemIds={stateChangedItemIds}
			stateChangeVersions={stateChangeVersions}
		/>
	);
}

/** One session driven through its lifecycle, so the shared status swap can be inspected live. */
export function AgentSessionDemoStateChange() {
	const [selection, setSelection] = useState<Readonly<{ option: StateChangeOption; version: number }>>({ option: STATE_CHANGE_OPTIONS[0], version: 0 });
	const { option, version } = selection;
	const items = useMemo(() => [{ ...STATE_CHANGE_SESSION, state: option.value }], [option]);
	const stateChangeVersions = useMemo(() => new Map([[STATE_CHANGE_SESSION.id, version]]), [version]);
	return (
		<div className="flex w-full min-w-0 flex-col items-center gap-6 bg-surface px-6 py-4">
			<ToggleGroup aria-label="Session state" onValueChange={(values) => { const next = STATE_CHANGE_OPTIONS.find((candidate) => candidate.value === values[0]); if (next) setSelection((current) => ({ option: next, version: current.version + 1 })); }} size="sm" value={[option.value]} variant="outline">
				{STATE_CHANGE_OPTIONS.map((candidate) => <ToggleGroupItem key={candidate.value} value={candidate.value}>{candidate.label}</ToggleGroupItem>)}
			</ToggleGroup>
			<section aria-label="Local card in State change" className="max-w-full">
				<StateChangeSessionRow items={items} stateChangeVersions={stateChangeVersions} />
			</section>
			<CloudSessionAnimationRow label="Cloud card in State change" state={option.value} />
			<div className="w-[276px] max-w-full">
				<JiraIssue
					agentActivities={stateChangeChinActivities(option)}
					agentDoneRuns={option.chinState === "completed" ? BOARD_CARD_FINISHED_RUN : undefined}
					className="w-full"
					iconScale="comfortable"
					issueKey={STATE_CHANGE_RUN.issueKey}
					priority="major"
					summary={STATE_CHANGE_RUN.issueSummary}
				/>
			</div>
		</div>
	);
}
