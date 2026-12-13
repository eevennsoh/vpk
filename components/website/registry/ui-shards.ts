import type { ComponentType } from "react";

type DemoTable = Readonly<Record<string, ComponentType>>;

export type UiVariantShard =
	| "actions"
	| "ai-elements"
	| "atlassian"
	| "charts"
	| "forms"
	| "foundation"
	| "menus"
	| "navigation"
	| "overlays"
	| "progress";

export function loadUiPrimaryDemos(): Promise<DemoTable> {
	return import("./ui/primary").then((module) => module.UI_PRIMARY_DEMOS);
}

export const UI_VARIANT_SHARD_LOADERS: Readonly<Record<UiVariantShard, () => Promise<DemoTable>>> = {
	actions: () => import("./ui/variants-actions").then((module) => module.UI_ACTION_VARIANT_DEMOS),
	"ai-elements": () => import("./ui/variants-ai-elements").then((module) => module.UI_AI_ELEMENTS_VARIANT_DEMOS),
	atlassian: () => import("./ui/variants-atlassian").then((module) => module.UI_ATLASSIAN_VARIANT_DEMOS),
	charts: () => import("./ui/variants-charts").then((module) => module.UI_CHART_VARIANT_DEMOS),
	forms: () => import("./ui/variants-forms").then((module) => module.UI_FORM_VARIANT_DEMOS),
	foundation: () => import("./ui/variants-foundation").then((module) => module.UI_FOUNDATION_VARIANT_DEMOS),
	menus: () => import("./ui/variants-menus").then((module) => module.UI_MENU_VARIANT_DEMOS),
	navigation: () => import("./ui/variants-navigation").then((module) => module.UI_NAVIGATION_VARIANT_DEMOS),
	overlays: () => import("./ui/variants-overlays").then((module) => module.UI_OVERLAY_VARIANT_DEMOS),
	progress: () => import("./ui/variants-progress").then((module) => module.UI_PROGRESS_VARIANT_DEMOS),
};

const UI_VARIANT_SHARD_PREFIXES: Readonly<Record<UiVariantShard, readonly string[]>> = {
	actions: ["alert", "button-group", "calendar", "carousel", "sidebar", "slider", "sonner"],
	"ai-elements": [
		"chain-of-thought",
		"code-block",
		"confirmation",
		"inline-citation",
		"plan",
		"queue",
		"reasoning",
		"shimmer",
		"stack-trace",
		"subagent",
		"suggestion",
		"terminal",
		"test-results",
		"tool",
		"trace",
	],
	atlassian: [
		"banner",
		"blanket",
		"comment",
		"date-picker",
		"forms",
		"icon",
		"icon-tile",
		"inline-edit",
		"logo",
		"logo-third-party",
		"lozenge",
		"page-header",
		"progress-indicator",
	],
	charts: ["chart"],
	forms: [
		"accordion",
		"alert-dialog",
		"breadcrumb",
		"collapsible",
		"drawer",
		"field",
		"hover-card",
		"input-otp",
		"native-select",
		"pagination",
		"popover",
		"separator",
		"sheet",
		"tooltip",
	],
	foundation: [
		"attachment",
		"badge",
		"bubble",
		"button",
		"date-label",
		"heading",
		"marker",
		"message",
		"message-scroller",
		"questionnaire",
	],
	menus: [
		"aspect-ratio",
		"combobox",
		"command",
		"context-menu",
		"direction",
		"dropdown-menu",
		"input-group",
		"menubar",
		"resizable",
		"scroll-area",
		"scroll-fade",
	],
	navigation: [
		"avatar",
		"card",
		"empty",
		"item",
		"kbd",
		"navigation-menu",
		"panel",
		"progress",
		"skeleton",
		"spinner",
		"table",
	],
	overlays: [
		"checkbox",
		"dialog",
		"label",
		"radio-group",
		"select",
		"switch",
		"tabs",
		"toggle",
		"toggle-group",
	],
	progress: ["date-time-picker", "progress-tracker", "tag", "tile", "time-picker"],
};

const UI_VARIANT_PREFIX_TO_SHARD = new Map<string, UiVariantShard>();
for (const [shard, prefixes] of Object.entries(UI_VARIANT_SHARD_PREFIXES) as Array<[UiVariantShard, readonly string[]]>) {
	for (const prefix of prefixes) {
		UI_VARIANT_PREFIX_TO_SHARD.set(prefix, shard);
	}
}

export function getUiVariantPrefix(slug: string): string | null {
	const demoIndex = slug.indexOf("-demo");
	if (demoIndex !== -1) {
		return slug.slice(0, demoIndex);
	}
	if (slug.startsWith("chart-")) {
		return "chart";
	}
	if (slug.startsWith("message-scroller-")) {
		return "message-scroller";
	}
	return null;
}

export function resolveUiVariantShard(slug: string): UiVariantShard | null {
	const prefix = getUiVariantPrefix(slug);
	return prefix ? (UI_VARIANT_PREFIX_TO_SHARD.get(prefix) ?? null) : null;
}
