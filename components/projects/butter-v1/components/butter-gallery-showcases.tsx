"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { AGENT_SESSION_ITEMS } from "@/components/blocks/agent-session";
import { AgentSessionShowcase, ButterSessionPermissionControls, type ButterSessionPermission } from "@/components/projects/shared/components/agent-session-showcase";
import { RetainedView } from "@/components/projects/shared/components/mount-on-first-use";
import { BUTTER_CHAT_AGENT_PROFILES, resolveButterChatAgentId } from "@/components/projects/butter-v1/data/chat-agent-profiles";
import { BUTTER_PAY_113_RELATED_PULL_REQUESTS } from "@/components/projects/butter-v1/data/presentation-pull-requests";
import { cn } from "@/lib/utils";
import type { ButterBoardCardState } from "./butter-board-card-controls";
import { ButterSessionCountControls, type ButterSessionCount } from "./butter-session-count-controls";

const JiraIssuePage = dynamic(() => import("@/components/blocks/jira-issue/page"));
const ProjectButterV2WorkItem = dynamic(() => import("@/components/blocks/jira-work-item/project-butter-v2/project-butter-v2-work-item").then((module) => module.ProjectButterV2WorkItem));
const AgentSessionDemoCloudAnimation = dynamic(() =>
	import("@/components/website/demos/blocks/agent-session-demo").then((module) => module.AgentSessionDemoCloudAnimation),
);
const BOARD_CARD_CHAT_AGENTS = { profiles: BUTTER_CHAT_AGENT_PROFILES, resolveId: resolveButterChatAgentId };

function ButterGalleryWorkingState({ galleryOpen }: Readonly<{ galleryOpen: boolean }>) {
	return (
		<div className={cn("pointer-events-none absolute inset-x-0 top-12 flex justify-center overflow-y-auto px-4", galleryOpen ? "bottom-56" : "bottom-0")}>
			<div className="pointer-events-auto my-auto w-full max-w-3xl">
				<AgentSessionDemoCloudAnimation stateOrder="working-before-needs-input" />
			</div>
		</div>
	);
}

const LOCAL_SESSIONS = AGENT_SESSION_ITEMS.map((item) => item.id === "lw-night-suite-session" ? { ...item, pullRequests: BUTTER_PAY_113_RELATED_PULL_REQUESTS } : item);

export function useButterSessionGallery(selectedId: string, galleryOpen: boolean) {
	const [sessionCount, setSessionCount] = useState<ButterSessionCount>("multiple");
	const [permission, setPermission] = useState<ButterSessionPermission>("mine");
	const [workingStateSelected, setWorkingStateSelected] = useState(false);
	const [resetKey, setResetKey] = useState(0);
	const agentSessionsActive = selectedId === "agent-sessions";
	const comparisonActive = agentSessionsActive && !workingStateSelected;
	const controls = selectedId === "duplicative-sessions" ? <ButterSessionCountControls value={sessionCount} onChange={setSessionCount} /> : agentSessionsActive ? (
		<ButterSessionPermissionControls
			onPermissionChange={(nextPermission) => {
				setPermission(nextPermission);
				setWorkingStateSelected(false);
			}}
			permission={permission}
			workingState={{ selected: workingStateSelected, onSelect: () => setWorkingStateSelected(true) }}
		/>
	) : null;
	const stage = (
		<>
			<RetainedView active={comparisonActive} retain>
				<AgentSessionShowcase active={comparisonActive} className="pointer-events-none absolute inset-x-0 top-12 bottom-56 [&>div]:pointer-events-auto" key={resetKey} localItems={LOCAL_SESSIONS} permission={permission} profiles={BUTTER_CHAT_AGENT_PROFILES} />
			</RetainedView>
			{agentSessionsActive && workingStateSelected ? <ButterGalleryWorkingState galleryOpen={galleryOpen} key={resetKey} /> : null}
		</>
	);
	return { agentSessionsActive, controls, stage, sessionCount, reset: () => setResetKey((current) => current + 1) };
}

export function ButterGalleryBoardCard({ galleryOpen, state }: Readonly<{ galleryOpen: boolean; state: ButterBoardCardState }>) {
	return (
		<div className={cn("pointer-events-none absolute inset-x-0 top-12 flex justify-center overflow-y-auto px-4", galleryOpen ? "bottom-56" : "bottom-0")}>
			<div className="pointer-events-auto my-auto flex w-full max-w-3xl justify-center">
				<h1 className="sr-only">Board card</h1>
				<JiraIssuePage boardCardState={state} chatAgents={BOARD_CARD_CHAT_AGENTS} variant="project-butter" />
			</div>
		</div>
	);
}

export function ButterGalleryAgentActivity({
	active,
	galleryOpen,
	preview,
	resetKey,
}: Readonly<{ active: boolean; galleryOpen: boolean; preview?: ReactNode; resetKey: number }>) {
	return (
		<RetainedView active={active} retain>
			<div key={resetKey} className={cn("absolute inset-x-0 top-12 overflow-hidden", galleryOpen ? "bottom-56" : "bottom-0")}>
				{preview ?? <ProjectButterV2WorkItem />}
			</div>
		</RetainedView>
	);
}
