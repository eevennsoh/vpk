"use client";

import dynamic from "next/dynamic";

export const ArtifactPanel = dynamic(
	() => import("@/components/blocks/artifact").then((module) => module.ArtifactPanel),
	{ ssr: false },
);

export const RovoAppBrowserArtifact = dynamic(
	() => import("@/components/projects/rovo-core/components/rovo-app-browser-artifact").then((module) => module.RovoAppBrowserArtifact),
	{ ssr: false },
);

export const PromptGallery = dynamic(
	() => import("@/components/blocks/prompt-gallery/page"),
	{ ssr: false },
);

export const SearchSuggestionsPanel = dynamic(
	() => import("@/components/blocks/top-navigation/components/search-suggestions-panel"),
	{ ssr: false },
);

export const ClickyOverlay = dynamic(
	() => import("@/components/projects/rovo-core/components/clicky/clicky-overlay").then((module) => module.ClickyOverlay),
	{ ssr: false },
);

export const ScreenAssistantRegionOverlay = dynamic(
	() => import("@/components/screen-assistant/screen-assistant-region-overlay").then((module) => module.ScreenAssistantRegionOverlay),
	{ ssr: false },
);
