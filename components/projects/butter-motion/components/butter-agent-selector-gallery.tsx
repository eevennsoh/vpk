"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BUTTER_PICKER_AGENTS } from "@/components/blocks/jira-issue/project-butter-agent-catalog";
import { ProjectButterAgentPickerContent } from "@/components/blocks/jira-issue/project-butter-agent-picker";
import { ProjectButterCloudAgentPicker } from "@/components/blocks/jira-issue/project-butter-inline-agent-picker";
import { ProjectButterInvocationProvider } from "@/components/blocks/jira-issue/project-butter-invocation";
import { BUTTER_DIRECTORY_AGENT_PROFILES } from "@/components/projects/butter-motion/data/chat-agent-profiles";
import { InlineAgentSelectorDemo } from "@/components/website/demos/blocks/inline-agent-selector-demo";
import { token } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useButterScriptedCreation } from "./butter-scripted-creation";

const AgentsDirectoryDialog = dynamic(() => import("@/components/blocks/agent-directory").then((module) => module.AgentsDirectoryDialog));

export type ButterAgentPresentation = "submenu" | "inline";

export function ButterAgentSelectorControls({ presentation, onPresentationChange }: Readonly<{
	presentation: ButterAgentPresentation;
	onPresentationChange: (presentation: ButterAgentPresentation) => void;
}>) {
	return <ToggleGroup aria-label="Agent actions presentation" onValueChange={(values) => { if (values[0] === "submenu" || values[0] === "inline") onPresentationChange(values[0]); }} size="sm" value={[presentation]} variant="outline">
		<ToggleGroupItem value="inline">Inline expand</ToggleGroupItem>
		<ToggleGroupItem value="submenu">Submenu</ToggleGroupItem>
	</ToggleGroup>;
}

export function ButterAgentSelectorGallery({ presentation = "inline", label, cloudOnly = false, cardTilt = true, recommendAfterMs, recentAgentId }: Readonly<{ presentation?: ButterAgentPresentation; label?: string; cloudOnly?: boolean; cardTilt?: boolean; recommendAfterMs?: number; recentAgentId?: string }>) {
	const router = useRouter();
	const scriptedCreation = useButterScriptedCreation();
	const [selectedAgentIds, setSelectedAgentIds] = useState<readonly string[]>([]);
	const [favoriteAgentIds, setFavoriteAgentIds] = useState<readonly string[]>([]);
	const [cloudStatus, setCloudStatus] = useState("");
	const [directoryOpen, setDirectoryOpen] = useState(false);
	const [pickerKey, setPickerKey] = useState(0);
	const createAgent = () => { if (process.env.NEXT_PUBLIC_BUTTER_SCRIPTED_DEMO === "true" && scriptedCreation) { setDirectoryOpen(false); scriptedCreation.open("agent"); } else router.push("/studio"); };
	const startSession = (agent: (typeof BUTTER_PICKER_AGENTS)[number]) => {
		setSelectedAgentIds([agent.id]);
		setPickerKey((current) => current + 1);
	};
	const useSubmenu = presentation === "submenu";

	return (
		<>
			<div className="pointer-events-auto my-auto flex w-80 max-w-full shrink-0 flex-col items-center gap-4">
				<section aria-label={label ?? "Project Butter agent selector"} className={cn("w-full", useSubmenu && "overflow-hidden rounded-lg bg-popover text-popover-foreground")} style={useSubmenu ? { boxShadow: token("elevation.shadow.overlay") } : undefined}>
					{!useSubmenu ? cloudOnly ? <ProjectButterCloudAgentPicker cardTilt={cardTilt} recentAgentId={recentAgentId} recommendAfterMs={recommendAfterMs} extraAgents={scriptedCreation?.agents} key={pickerKey} onAssign={(agent) => setCloudStatus(`Start on Cloud · ${agent.name} (preview)`)} onBrowseAgents={() => { if (process.env.NEXT_PUBLIC_BUTTER_SCRIPTED_DEMO === "true") setDirectoryOpen(true); else setCloudStatus("Browse agents (preview)"); }} onCreateAgent={createAgent} status={cloudStatus} /> : <InlineAgentSelectorDemo key={pickerKey} onCreateAgent={createAgent} /> : <ProjectButterInvocationProvider agents={scriptedCreation?.agents.length ? [...BUTTER_PICKER_AGENTS, ...scriptedCreation.agents] : BUTTER_PICKER_AGENTS} enabled>
						<ProjectButterAgentPickerContent
							key={pickerKey}
							favoriteAgentIds={favoriteAgentIds}
							onFavoriteAgentIdsChange={setFavoriteAgentIds}
							onAssign={startSession}
							onBrowseAgents={() => setDirectoryOpen(true)}
							onCreateAgent={createAgent}
							selectedAgentIds={selectedAgentIds}
							showSubmenuChevron
						/>
					</ProjectButterInvocationProvider>}
				</section>
			</div>
			{directoryOpen ? <AgentsDirectoryDialog agents={scriptedCreation?.agents.length ? [...BUTTER_DIRECTORY_AGENT_PROFILES, ...scriptedCreation.agents] : BUTTER_DIRECTORY_AGENT_PROFILES} onCreateAgent={createAgent} onOpenChange={setDirectoryOpen} onSelectAgent={() => setDirectoryOpen(false)} open={directoryOpen} variant="standard-v2" /> : null}
		</>
	);
}
