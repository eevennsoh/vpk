"use client";

import dynamic from "next/dynamic";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const ButterAgentSelectorGallery = dynamic(() => import("./butter-agent-selector-gallery").then((module) => module.ButterAgentSelectorGallery));
const ButterGalleryWorkItem = dynamic(() => import("./butter-gallery-work-item").then((module) => module.ButterGalleryWorkItem));

/** Where AI suggestions surface: the global Rovo review panel, a dropdown (the agent selector), or inline beside the details. */
export type ButterAiSuggestionsView = "global" | "dropdown" | "inline";

/** How long the Dropdown tab shows the agent selector working out its recommendation. */
const RECOMMEND_AGENT_MS = 3000;

const VIEWS: readonly { value: ButterAiSuggestionsView; label: string }[] = [
	{ value: "global", label: "Global" },
	{ value: "inline", label: "Inline" },
	{ value: "dropdown", label: "Dropdown" },
];

export function ButterAiSuggestionsControls({ view, onViewChange }: Readonly<{ view: ButterAiSuggestionsView; onViewChange: (view: ButterAiSuggestionsView) => void }>) {
	return (
		<ToggleGroup aria-label="AI suggestions surface" onValueChange={(values) => { const next = VIEWS.find((item) => item.value === values[0]); if (next) onViewChange(next.value); }} size="sm" value={[view]} variant="outline">
			{VIEWS.map((item) => <ToggleGroupItem key={item.value} value={item.value}>{item.label}</ToggleGroupItem>)}
		</ToggleGroup>
	);
}

/** The AI suggestions gallery item, in whichever surface its tabs select. */
export function ButterAiSuggestionsGallery({ view, open, onClose }: Readonly<{ view: ButterAiSuggestionsView; open: boolean; onClose: () => void }>) {
	if (view === "dropdown") {
		return (
			<div className="pointer-events-none absolute inset-x-0 top-12 bottom-0 flex justify-center overflow-y-auto px-4 pt-4 pb-56">
				<h1 className="sr-only">AI suggestions in the agent selector</h1>
				<h2 className="sr-only">Agents</h2>
				<ButterAgentSelectorGallery cloudOnly label="Agent selector with AI suggestions" recommendAfterMs={RECOMMEND_AGENT_MS} />
			</div>
		);
	}
	// Global reviews in the floating panel; Inline shows the first suggestion straight away above the details. Each tab
	// is its own instance, so switching replays it from the start.
	return <ButterGalleryWorkItem aiSuggestionSurface={view === "inline" ? "inline" : "floating"} key={view} open={open} onClose={onClose} showAiSuggestions />;
}
