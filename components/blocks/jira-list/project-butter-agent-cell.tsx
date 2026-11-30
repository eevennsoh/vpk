"use client";

import { use, useEffect } from "react";
import { renderSessionIdentity } from "@/components/blocks/agent-assignment/components/teammate-session-avatar-cycle";
import { ProjectButterAddAgent } from "@/components/blocks/jira-issue/project-butter-add-agent";
import { PROJECT_BUTTER_AGENTS } from "@/components/blocks/jira-issue/project-butter-agents";
import { ProjectButterInvocationChin } from "@/components/blocks/jira-issue/project-butter-invocation-chin";
import { ProjectButterInvocationProvider, useProjectButterInvocationPhase, useProjectButterInvocationPreview } from "@/components/blocks/jira-issue/project-butter-invocation";
import { matchesInvocationAgent } from "@/components/blocks/jira-issue/project-butter-invocation-model";
import { ProjectButterCrew } from "@/components/blocks/jira-work-item/project-butter/project-butter-crew";
import { sessionStatusPresentation } from "@/components/blocks/jira-work-item/project-butter/session-status-presentation";
import type { AgentSessionItem } from "@/components/blocks/agent-session";
import type { JiraListProps, JiraListRowData } from "./jira-list-types";
import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import { JiraListAgentPickerContext } from "./use-jira-list-row-hover";

export function ButterListAgentCell({ agentCatalog = PROJECT_BUTTER_AGENTS, ...props }: Readonly<{
	agentCatalog?: JiraListProps["agentCatalog"];
	onAgentAssigned?: (issueKey: string, agent: AgentSelectorAgent) => void;
	onAssignedAgentIdsChange?: JiraListProps["onAssignedAgentIdsChange"];
	onAssignedAgentSelect?: JiraListProps["onAssignedAgentSelect"];
	onBrowseAgents?: () => void;
	onCreateAgent?: () => void;
	row: Pick<JiraListRowData, "issueKey" | "summary" | "agentSessions">;
}>) {
	return (
		<ProjectButterInvocationProvider agents={agentCatalog} enabled>
			<ButterListAgentCellContent agentCatalog={agentCatalog} {...props} />
		</ProjectButterInvocationProvider>
	);
}

function ButterListAgentCellContent({ agentCatalog, onAgentAssigned, onAssignedAgentIdsChange, onAssignedAgentSelect, onBrowseAgents, onCreateAgent, row }: Parameters<typeof ButterListAgentCell>[0] & { agentCatalog: readonly AgentSelectorAgent[] }) {
	const assignedSessions = row.agentSessions ?? [];
	const sessions = assignedSessions.filter((session) => session.statusKind !== "finished");
	const canAssign = Boolean(onAssignedAgentIdsChange || onAgentAssigned);
	const phase = useProjectButterInvocationPhase();
	const setOpenPicker = use(JiraListAgentPickerContext);
	useEffect(() => {
		if (phase !== "choosing" || !setOpenPicker) return;
		setOpenPicker(row.issueKey, true);
		return () => setOpenPicker(row.issueKey, false);
	}, [phase, row.issueKey, setOpenPicker]);
	const { agent: selectedAgent } = useProjectButterInvocationPreview();
	const crewSessions: AgentSessionItem[] = sessions.map((session) => ({
		id: session.id,
		title: session.sessionTitle ?? row.summary,
		state: session.statusKind === "needs-input" ? "needs-input" : session.statusKind === "finished" ? "complete" : "running",
		agent: { id: agentCatalog.find((agent) => agent.name === session.name)?.id ?? session.id, kind: "agent", name: session.name, avatarSrc: session.avatarSrc, brandName: session.brandName },
		host: session.host,
		invokedBy: session.invokedBy,
		privateTo: session.privateTo,
		role: session.role,
		timeLabel: session.timeLabel,
	}));
	const { cohort, shouldCycle } = sessionStatusPresentation(crewSessions);
	const allowPuzzle = shouldCycle && Boolean(selectedAgent && cohort.some(({ id, agent }) => matchesInvocationAgent({ id, name: agent.name }, selectedAgent)));
	return (
			<div className="group/jira-issue flex min-w-0 items-center gap-2" data-butter-agent-surface>
				{canAssign ? <ProjectButterAddAgent reveal={sessions.length > 0 ? "always" : "row"} side="left" issueKey={row.issueKey} assignment={{
					agents: agentCatalog,
					assignedAgents: assignedSessions.map((agent) => ({ ...agent, byline: agent.byline ?? "" })),
					onAgentAssign: (agent) => onAgentAssigned?.(row.issueKey, agent),
					onAssignedAgentIdsChange: (ids) => onAssignedAgentIdsChange?.(row.issueKey, ids),
					onBrowseAgents,
					onCreateAgent,
				}} /> : null}
				{canAssign && sessions.length === 0 && phase !== "choosing" && phase !== "handoff" ? <span className="pointer-events-none shrink-0 text-sm text-text-subtlest [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:group-focus-within/row:opacity-100">Add</span> : null}
				<div className="min-w-0 flex-1 pt-1">
					<ProjectButterInvocationChin activities={sessions} hasChin={sessions.length > 0} allowPuzzle={allowPuzzle} flushPreview renderIdentity={(session, sizePx, badgeEntrance, onBadgeReadyChange) => {
						const catalogAgent = agentCatalog.find((agent) => agent.name.toLowerCase() === session.name.toLowerCase());
						return renderSessionIdentity({ id: session.id, name: session.name, invokedBy: session.invokedBy, status: "working", avatar: { appearance: "coding", avatarSrc: catalogAgent?.avatarSrc ?? session.avatarSrc, brandName: catalogAgent?.brandName ?? session.brandName, vpkLogo: catalogAgent?.vpkLogo, logoName: catalogAgent?.logoName, fallbackText: session.name.slice(0, 2).toUpperCase() } }, sizePx, false, badgeEntrance, onBadgeReadyChange);
					}}>
						{sessions.length > 0 ? <ProjectButterCrew
							field
							fieldSessionMenu
							showFieldLabel={false}
							showSessionStatus
							sessions={crewSessions}
							onOpenSession={(session) => { const selected = sessions.find((candidate) => candidate.id === session.id); if (selected) onAssignedAgentSelect?.(row.issueKey, selected); }}
						/> : null}
					</ProjectButterInvocationChin>
				</div>
			</div>
	);
}
