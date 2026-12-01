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
				className="w-[720px] max-w-full"
				density="jira-for-you"
				items={AGENT_SESSION_CLOUD_ITEMS}
				localSessionAction="view"
				onView={() => {}}
				showWorkingSpinner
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
			<AgentSessionShowcase active={chatActive} className="w-full" onSessionOpen={() => setChatActive(true)} permission={permission} profiles={JGP_CHAT_AGENT_PROFILES} />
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
			<Page answeredSessionIds={answeredSessionIds} density="long" host="cloud" onOpenCloudSession={(session) => {
				setViewerOwner(session.role === "viewer" ? session.invokedBy ?? { name: "" } : null);
				void openAgentChat(agentSessionDemoScenario(session, TEAM_CHAT_PROFILES, AGENT_SESSION_CLOUD_ITEMS.find((item) => item.id === session.id)?.state === "needs-input"));
			}} team />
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
	return <DemoPage density="short" host="local" />;
}

export function AgentSessionDemoLocalLong() {
	return <DemoPage density="long" host="local" />;
}

export function AgentSessionDemoCloudShort() {
	return <DemoPage density="short" host="cloud" />;
}

export function AgentSessionDemoCloudLong() {
	return <DemoPage density="long" host="cloud" />;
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
function StateChangeSessionRow({ density, items, stateChangeVersions }: Readonly<{
	density: "short" | "long";
	items: readonly AgentSessionItem[];
	stateChangeVersions: ReadonlyMap<string, number>;
}>) {
	const shouldReduceMotion = useReducedMotion();
	const { arrivingItemIds, onArrivalComplete, onStateChangeComplete, stateChangedItemIds } = useAgentSessionArrivals({
		items,
		presentation: `expanded:large:${density}`,
		reduceMotion: shouldReduceMotion === true,
		stateChangeVersions,
	});
	return (
		<AgentSession
			arrivingItemIds={arrivingItemIds}
			density={density}
			items={items}
			onArrivalComplete={onArrivalComplete}
			onStateChangeComplete={onStateChangeComplete}
			showWorkingSpinner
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
		<div className="flex w-full min-w-0 flex-col items-center gap-6 bg-surface p-4">
			<ToggleGroup aria-label="Session state" onValueChange={(values) => { const next = STATE_CHANGE_OPTIONS.find((candidate) => candidate.value === values[0]); if (next) setSelection((current) => ({ option: next, version: current.version + 1 })); }} size="sm" value={[option.value]} variant="outline">
				{STATE_CHANGE_OPTIONS.map((candidate) => <ToggleGroupItem key={candidate.value} value={candidate.value}>{candidate.label}</ToggleGroupItem>)}
			</ToggleGroup>
			<div className="flex w-full flex-wrap items-start justify-center gap-6">
				<div className="flex w-[480px] max-w-full flex-col gap-3">
					<StateChangeSessionRow density="short" items={items} stateChangeVersions={stateChangeVersions} />
					<StateChangeSessionRow density="long" items={items} stateChangeVersions={stateChangeVersions} />
				</div>
				<div className="w-[276px]">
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
		</div>
	);
}
