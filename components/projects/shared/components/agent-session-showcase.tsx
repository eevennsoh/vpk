"use client";

import { useState } from "react";
import type { RovoAgentProfile } from "@/app/data/directory/agents";
import { RovoChatProvider } from "@/app/contexts/context-rovo-chat";
import { AGENT_SESSION_CLOUD_ITEMS, AGENT_SESSION_ITEMS, AgentSession, type AgentSessionItem, type AgentSessionSize } from "@/components/blocks/agent-session";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { JgpRovoOverlay } from "@/components/projects/jira-golden-journey-v1/components/jira-golden-journey-v1-rovo-overlay";
import { useJgpAgentChatDemo } from "@/components/projects/jira-golden-journey-v1/hooks/use-jira-golden-journey-v1-agent-chat-demo";
import { agentSessionDemoProfiles, agentSessionDemoScenario } from "@/components/projects/shared/lib/agent-session-demo-chat";
import { renderAgentSessionDemoArtifacts } from "@/components/projects/shared/components/agent-session-demo-artifacts";
import { HeaderLanyards } from "@/components/projects/shared/components/eu26-header-lanyards";

export type ButterSessionPermission = "mine" | "private" | "team";

const SESSION_PERMISSIONS: readonly Readonly<{ value: ButterSessionPermission; label: string }>[] = [
	{ value: "mine", label: "My session" },
	{ value: "private", label: "Private session" },
	{ value: "team", label: "Team session" },
];

export function ButterSessionPermissionControls({ permission, onPermissionChange, availablePermissions, workingState }: Readonly<{
	permission: ButterSessionPermission;
	onPermissionChange?: (permission: ButterSessionPermission) => void;
	availablePermissions?: readonly ButterSessionPermission[];
	workingState?: Readonly<{ selected: boolean; onSelect: () => void }>;
}>) {
	return (
		<ToggleGroup
			aria-label={workingState ? "Agent sessions view" : "Session permission"}
			onValueChange={onPermissionChange || workingState ? ([value]) => {
				if (value === "working-state") {
					workingState?.onSelect();
					return;
				}
				const next = SESSION_PERMISSIONS.find((option) => option.value === value);
				if (next) onPermissionChange?.(next.value);
			} : undefined}
			size="sm"
			value={[workingState?.selected ? "working-state" : permission]}
			variant="outline"
		>
			{SESSION_PERMISSIONS.filter((option) => !availablePermissions || availablePermissions.includes(option.value)).map((option) => <ToggleGroupItem key={option.value} value={option.value}>{option.label}</ToggleGroupItem>)}
			{workingState ? <ToggleGroupItem value="working-state">Working state</ToggleGroupItem> : null}
		</ToggleGroup>
	);
}

function withPermission(item: AgentSessionItem, permission: ButterSessionPermission): AgentSessionItem {
	switch (permission) {
		case "mine":
			return { ...item, role: "owner" };
		case "private":
			return { ...item, role: "viewer", privateTo: item.invokedBy?.name ?? "its owner" };
		case "team":
			return { ...item, role: "viewer" };
		default: {
			const exhaustive: never = permission;
			return exhaustive;
		}
	}
}

/** Working, Needs input, Ready for review, Complete — the lifecycle states every row shows. */
const SESSION_STATES = ["running", "needs-input", "ready-for-review", "complete"] as const satisfies readonly AgentSessionItem["state"][];
// A short source list repeats its rows, so a reused row gets its own id for chat and answers.
const withLifecycleStates = (items: readonly AgentSessionItem[]) => SESSION_STATES.map((state, index) => {
	const item = items[index % items.length];
	return { ...item, id: index < items.length ? item.id : `${item.id}:${state}`, state };
});

const CLOUD_SESSIONS = withLifecycleStates(AGENT_SESSION_CLOUD_ITEMS);

function sessionShowcaseRows(permission: ButterSessionPermission, localItems: readonly AgentSessionItem[], dismissedLocalSessions: ReadonlySet<string>) {
	if (permission === "team") return [
		{ title: "Cloud (Owner)", items: CLOUD_SESSIONS, role: "owner" },
		{ title: "Cloud (Viewer)", items: CLOUD_SESSIONS, role: "viewer" },
	] as const;

	const role = permission === "mine" ? "owner" : "viewer";
	return [
		{ title: "Local", items: withLifecycleStates(localItems).filter((item) => !dismissedLocalSessions.has(item.id)), role },
		{ title: "Cloud", items: CLOUD_SESSIONS, role },
	] as const;
}

const SESSION_SIZES = [
	{ value: "large", label: "Large" },
	{ value: "medium", label: "Medium" },
	{ value: "small", label: "Small" },
] as const satisfies readonly Readonly<{ value: AgentSessionSize; label: string }>[];
export type SessionShowcaseSize = AgentSessionSize;

export function AgentSessionSizeControls({ value, onChange, className }: Readonly<{
	value: SessionShowcaseSize;
	onChange: (value: SessionShowcaseSize) => void;
	className?: string;
}>) {
	return (
		<ToggleGroup aria-label="Session card size" className={className} onValueChange={(values) => { const next = SESSION_SIZES.find((option) => option.value === values[0]); if (next) onChange(next.value); }} size="sm" value={[value]} variant="outline">
			{SESSION_SIZES.map((option) => <ToggleGroupItem key={option.value} value={option.value}>{option.label}</ToggleGroupItem>)}
		</ToggleGroup>
	);
}

interface AgentSessionShowcaseProps {
	active: boolean;
	advanceWorkingPreview?: boolean;
	className?: string;
	headingPlacement?: "above" | "beside";
	localItems?: readonly AgentSessionItem[];
	onSessionOpen?: () => void;
	permission: ButterSessionPermission;
	profiles: readonly RovoAgentProfile[];
	size?: SessionShowcaseSize;
}

export function AgentSessionShowcase({ profiles, ...props }: Readonly<AgentSessionShowcaseProps>) {
	const chatProfiles = agentSessionDemoProfiles(profiles, AGENT_SESSION_CLOUD_ITEMS);
	return <RovoChatProvider agentProfiles={chatProfiles}><HeaderLanyards positionerClassName="z-[600]" menuPositionerClassName="z-[700]"><AgentSessionShowcaseContent {...props} profiles={chatProfiles} /></HeaderLanyards></RovoChatProvider>;
}

function AgentSessionShowcaseContent({ active, advanceWorkingPreview = false, className, headingPlacement = "beside", localItems = AGENT_SESSION_ITEMS, onSessionOpen, permission, profiles, size: controlledSize }: Readonly<AgentSessionShowcaseProps>) {
	const [internalSize, setInternalSize] = useState<SessionShowcaseSize>("large");
	const size = controlledSize ?? internalSize;
	const [answeredSessions, setAnsweredSessions] = useState<ReadonlySet<string>>(new Set());
	const [finishedWorkingSessions, setFinishedWorkingSessions] = useState<ReadonlySet<string>>(new Set());
	const [dismissedLocalSessions, setDismissedLocalSessions] = useState<ReadonlySet<string>>(new Set());
	const [viewerChatOwner, setViewerChatOwner] = useState<NonNullable<AgentSessionItem["invokedBy"]> | null>(null);
	const { activeSessionId, chatContextBar, externalThinkingMessageId, isSwitchingSession, openAgentChat } = useJgpAgentChatDemo();
	const needsInputFor = (item: AgentSessionItem) => item.state === "needs-input" || finishedWorkingSessions.has(item.id);
	const awaitingAnswer = activeSessionId !== null && !answeredSessions.has(activeSessionId)
		&& CLOUD_SESSIONS.some((item) => item.id === activeSessionId && needsInputFor(item));
	const finishWorkingActivity = (itemId: string) => {
		setFinishedWorkingSessions((current) => current.has(itemId) ? current : new Set(current).add(itemId));
	};
	const rows = sessionShowcaseRows(permission, localItems, dismissedLocalSessions);
	const headingsAbove = headingPlacement === "above";
	return (
		<>
		<div className={cn("flex flex-col overflow-auto px-6", className)}>
				<div className={cn(
					"m-auto min-w-0 max-w-full gap-y-6 py-6",
					headingsAbove ? "flex w-full flex-col" : "grid gap-x-4",
					!headingsAbove && (permission === "team" ? "grid-cols-[6rem_minmax(0,auto)]" : "grid-cols-[3rem_minmax(0,auto)]"),
				)}>
				<h1 className="sr-only">Agent sessions</h1>
					{controlledSize === undefined ? <AgentSessionSizeControls className={headingsAbove ? "self-center" : "col-start-2 justify-self-center"} value={internalSize} onChange={setInternalSize} /> : null}
				{rows.map((row) => (
						<section
							aria-label={`${row.title} sessions`}
							className={headingsAbove ? "flex flex-col items-center gap-1.5" : "col-span-2 grid grid-cols-subgrid items-start"}
							key={row.title}
						>
							<h2 className={cn("text-xs text-text-subtle", headingsAbove ? "font-medium" : "pt-3 font-semibold")}>{row.title}</h2>
							<div className={cn("flex flex-col gap-1.5", headingsAbove && "w-full items-center")}>
							{row.items.map((item) => {
								const needsInput = needsInputFor(item);
								const state = answeredSessions.has(item.id) ? "running" : needsInput ? "needs-input" : item.state;
								const session = { ...item, state };
								return (
									// Width, not scale: the row's truncation is what this toggle demonstrates,
									// so the frame resizes in place and the content reflows with it.
									<AgentSession
										allowViewerView={permission === "team" && row.role === "viewer"}
										className="relative rounded-lg border border-border bg-surface transition-[width] duration-medium ease-in-out"
										items={[permission === "team" ? { ...session, role: row.role } : withPermission(session, permission)]}
										key={item.id}
										moreMenuVariant={row.role === "owner" ? "owner" : "default"}
										onToggleVisibility={row.title === "Local" ? (session) => setDismissedLocalSessions((current) => new Set(current).add(session.id)) : undefined}
										onView={row.title.startsWith("Cloud") ? (session) => {
											onSessionOpen?.();
											setViewerChatOwner(permission === "team" && row.role === "viewer" ? session.invokedBy ?? { name: "" } : null);
											void openAgentChat(agentSessionDemoScenario(session, profiles, needsInput));
										} : undefined}
										onWorkingActivityComplete={advanceWorkingPreview && !needsInput ? finishWorkingActivity : undefined}
										selectedItemId={null}
										showWorkingSpinner
										size={size}
										variant="large"
									/>
								);
							})}
						</div>
					</section>
				))}
			</div>
		</div>
		{active ? <JgpRovoOverlay chatContextBar={chatContextBar} externalThinkingMessageId={externalThinkingMessageId} isSwitchingSession={isSwitchingSession} onQuestionAnswer={awaitingAnswer ? () => { if (activeSessionId) setAnsweredSessions((current) => new Set(current).add(activeSessionId)); } : undefined} readOnly={viewerChatOwner !== null} readOnlyOwner={viewerChatOwner ?? undefined} renderWidget={renderAgentSessionDemoArtifacts} /> : null}
		</>
	);
}
