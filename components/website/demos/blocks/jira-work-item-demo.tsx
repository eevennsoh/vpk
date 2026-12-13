"use client";

import { useState } from "react";

import JiraWorkItem, {
	type JiraWorkItemExperimentalPreset,
	type JiraWorkItemVariant,
} from "@/components/blocks/jira-work-item";
import JiraWorkItemPage from "@/components/blocks/jira-work-item/page";
import { Button } from "@/components/ui/button";
import { ProjectButterDemo } from "@/components/website/demos/blocks/jira-work-item-project-butter-demo";
import { ProjectButterChatWorkItem } from "@/components/website/demos/blocks/project-butter-chat-work-item";
import { EnsureRovoChatProvider } from "@/components/website/demos/with-rovo-chat-provider";

const PRESET_OPTIONS: ReadonlyArray<{
	value: JiraWorkItemExperimentalPreset;
	label: string;
}> = [
	{ value: "filled", label: "With content" },
	{ value: "empty", label: "Empty state" },
	{ value: "running", label: "Agents running" },
];

const ALL_PRESETS = PRESET_OPTIONS.map((option) => option.value);
const TEAM_EU26_PRESETS: readonly JiraWorkItemExperimentalPreset[] = ["filled", "empty"];

function JiraWorkItemPresetDemo({
	presets = ALL_PRESETS,
	variant,
}: Readonly<{
	presets?: readonly JiraWorkItemExperimentalPreset[];
	variant: Exclude<JiraWorkItemVariant, "default">;
}>) {
	const [activePreset, setActivePreset] = useState<JiraWorkItemExperimentalPreset | null>(null);

	return activePreset ? (
		<EnsureRovoChatProvider>
			<JiraWorkItem
				key={`${variant}-${activePreset}`}
				initialExperimentalPreset={activePreset}
				initialIssueOpen
				onIssueClose={() => setActivePreset(null)}
				variant={variant}
			/>
		</EnsureRovoChatProvider>
	) : (
		<div className="flex h-full min-h-[400px] flex-wrap content-center items-center justify-center gap-3 p-4">
			{PRESET_OPTIONS.filter((option) => presets.includes(option.value)).map((option) => (
				<Button
					key={option.value}
					onClick={() => setActivePreset(option.value)}
					type="button"
					variant="outline"
				>
					{option.label}
				</Button>
			))}
		</div>
	);
}

export default function JiraWorkItemDemo() {
	return (
		<EnsureRovoChatProvider>
			<div className="h-dvh [#preview_&]:h-[calc(100dvh-7rem)] [#preview_&]:max-h-[1000px]">
				<JiraWorkItem variant="project-butter-v2" />
			</div>
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoStandard() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="default" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimental() {
	return <JiraWorkItemPresetDemo variant="experimental" />;
}

export function JiraWorkItemDemoExperimentalEmpty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimentalRunning() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental" initialExperimentalPreset="running" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimentalV2() {
	return <JiraWorkItemPresetDemo variant="experimental-v2" />;
}

export function JiraWorkItemDemoExperimentalV2Empty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v2" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimentalV2Running() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v2" initialExperimentalPreset="running" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimentalV3() {
	return <JiraWorkItemPresetDemo variant="experimental-v3" />;
}
export function JiraWorkItemDemoExperimentalV4() {
	return <JiraWorkItemPresetDemo variant="experimental-v4" />;
}
export function JiraWorkItemDemoExperimentalV5() {
	return <JiraWorkItemPresetDemo variant="experimental-v5" />;
}
export function JiraWorkItemDemoTeamEu26() {
	return <JiraWorkItemPresetDemo presets={TEAM_EU26_PRESETS} variant="team-eu26" />;
}

export function JiraWorkItemDemoTeamEu26Empty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="team-eu26" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoProjectButter() {
	return <ProjectButterDemo />;
}

export function JiraWorkItemDemoSessionPicker() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItemPage projectButterWorkItem={ProjectButterChatWorkItem} />
		</EnsureRovoChatProvider>
	);
}

export function JiraWorkItemDemoExperimentalV3Empty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v3" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}
export function JiraWorkItemDemoExperimentalV4Empty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v4" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}
export function JiraWorkItemDemoExperimentalV5Empty() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v5" initialExperimentalPreset="empty" />
		</EnsureRovoChatProvider>
	);
}
export function JiraWorkItemDemoExperimentalV3Running() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v3" initialExperimentalPreset="running" />
		</EnsureRovoChatProvider>
	);
}
export function JiraWorkItemDemoExperimentalV4Running() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v4" initialExperimentalPreset="running" />
		</EnsureRovoChatProvider>
	);
}
export function JiraWorkItemDemoExperimentalV5Running() {
	return (
		<EnsureRovoChatProvider>
			<JiraWorkItem variant="experimental-v5" initialExperimentalPreset="running" />
		</EnsureRovoChatProvider>
	);
}
