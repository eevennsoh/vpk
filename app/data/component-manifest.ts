import { compareByNameNatural, slugToTitleCase } from "@/lib/utils";

export type ComponentCategory =
	| "ui-charts"
	| "ui-custom"
	| "ui"
	| "blocks"
	| "projects"
	| "arts"
	| "utility"
	| "visual";

/**
 * Which copy of a forked surface is the one to change. Omitted means "live".
 * - "live": actively developed or demoed; edit it as usual.
 * - "frozen": a finished demo kept as-is; change it only when the user names this variant.
 * - "superseded": replaced by a newer fork (named in `note`) and kept only to compare
 *   against; change it only when the user names this variant.
 */
export const COMPONENT_LIFECYCLE_STATUSES = ["live", "frozen", "superseded"] as const;

export type ComponentLifecycleStatus = (typeof COMPONENT_LIFECYCLE_STATUSES)[number];

export interface ComponentLifecycle {
	status?: ComponentLifecycleStatus;
	/** Slug in the same category that this entry was forked from. */
	basedOn?: string;
	/** One line to read before editing: what it is, its successor, or who shares its code. */
	note?: string;
}

export interface ComponentManifestEntry extends ComponentLifecycle {
	name: string;
	slug: string;
	importPath: string;
	category: ComponentCategory;
}

type CatalogKey = `${ComponentCategory}/${string}`;

/**
 * Lifecycle metadata keyed by `category/slug`, merged into the matching entry below. A table,
 * not helper arguments, so `projectComponent(slug, name)` calls keep the shape tests match.
 * `node scripts/verify-component-catalog.js` rejects unknown keys, statuses and `basedOn` slugs.
 */
export const CATALOG_LIFECYCLE: Readonly<Partial<Record<CatalogKey, ComponentLifecycle>>> = {
	"blocks/jira-work-item": {
		note: "Variant dirs are independent forks with separate consumers, except experimental-v4 and experimental-v5: they render the experimental-v3 implementation and are reachable only from this block's own demos.",
	},
	"projects/jira-golden-journey-v0": {
		status: "frozen",
		note: "Formerly asx. Its Rovo overlay and agent-chat hook are also imported by every jira-work-item variant and the jira-issue demo.",
	},
	"projects/jira-golden-journey-v1": {
		status: "frozen",
		note: "Its Rovo overlay, terminal stage and agent-chat hook are imported by v3, v4 and both Jira Team EU26 boards, so edits there reach live boards.",
	},
	"projects/jira-golden-journey-v2": {
		status: "frozen",
		note: "Formerly jira-agents; the only project that renders jira-work-item/experimental-v2.",
	},
	"projects/jira-golden-journey-v3": {
		status: "frozen",
		basedOn: "jira-golden-journey-v2",
	},
	"projects/jira-golden-journey-v4": {
		status: "superseded",
		basedOn: "jira-golden-journey-v3",
		note: "Superseded by jira-team-eu26, its 2026-09-09 copy; the jira-kanban block demo still reads its board data.",
	},
	"projects/butter-v0": {
		status: "frozen",
		basedOn: "jira-team-eu26",
		note: "Project Butter v0; its v1 fork has its own project and work-item code.",
	},
	"projects/butter-v1": {
		status: "live",
		basedOn: "butter-v0",
		note: "Project Butter v1, forked from v0 with its own project and work-item code.",
	},
	"projects/butter-motion": {
		status: "live",
		basedOn: "butter-v1",
		note: "Project Butter Motion, forked from v1 with its own project code and shared Jira components.",
	},
	"projects/jira-team-eu26": {
		status: "live",
		basedOn: "jira-golden-journey-v4",
		note: "Team ’26 EU Payments SDK board; jira-team-eu26-end imports its header and agent data.",
	},
	"projects/jira-team-eu26-end": {
		status: "live",
		basedOn: "jira-team-eu26",
		note: "Team ’26 EU keynote closing board (TEU-1 to TEU-13 and the recap finale), not the Payments SDK board.",
	},
};

function withLifecycle(entry: ComponentManifestEntry): ComponentManifestEntry {
	const lifecycle = CATALOG_LIFECYCLE[`${entry.category}/${entry.slug}`];
	return lifecycle ? { ...entry, ...lifecycle } : entry;
}

function catalogEntries(entries: readonly ComponentManifestEntry[]): ComponentManifestEntry[] {
	return entries.map(withLifecycle).sort(compareByNameNatural);
}

function customComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/ui-custom/${slug}`,
		category: "ui-custom",
	};
}

function uiChartComponent(slug: string, name?: string, importPath?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: importPath ?? `@/components/ui-charts/${slug}`,
		category: "ui-charts",
	};
}

function uiComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/ui/${slug}`,
		category: "ui",
	};
}

function blockComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/blocks/${slug}`,
		category: "blocks",
	};
}

function projectComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/projects/${slug}`,
		category: "projects",
	};
}

function artComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/arts/${slug}`,
		category: "arts",
	};
}

function utilityComponent(slug: string, name?: string): ComponentManifestEntry {
	return {
		name: name ?? slugToTitleCase(slug),
		slug,
		importPath: `@/components/website/demos/utils/${slug}-demo`,
		category: "utility",
	};
}

function visualComponent(
	slug: string,
	name: string,
	importPath: string,
): ComponentManifestEntry {
	return {
		name,
		slug,
		importPath,
		category: "visual",
	};
}

const PAPER_SHADER_DEMO_IMPORT_PATH = "@/components/website/demos/visual/shaders-paper-demo";

const PAPER_SHADER_COMPONENTS = [
	["paper-color-panels", "Color Panels"],
	["paper-dithering", "Dithering"],
	["paper-dot-grid", "Dot Grid"],
	["paper-dot-orbit", "Dot Orbit"],
	["paper-fluted-glass", "Fluted Glass"],
	["paper-gem-smoke", "Gem Smoke"],
	["paper-god-rays", "God Rays"],
	["paper-grain-gradient", "Grain Gradient"],
	["paper-halftone-cmyk", "Halftone CMYK"],
	["paper-halftone-dots", "Halftone Dots"],
	["paper-heatmap", "Heatmap"],
	["paper-image-dithering", "Image Dithering"],
	["paper-lens-distortion", "Lens Distortion"],
	["paper-liquid-metal", "Liquid Metal"],
	["paper-mesh-gradient", "Mesh Gradient"],
	["paper-metaballs", "Metaballs"],
	["paper-neuro-noise", "Neuro Noise"],
	["paper-paper-texture", "Paper Texture"],
	["paper-perlin-noise", "Perlin Noise"],
	["paper-pulsing-border", "Pulsing Border"],
	["paper-simplex-noise", "Simplex Noise"],
	["paper-smoke-ring", "Smoke Ring"],
	["paper-spiral", "Spiral"],
	["paper-static-mesh-gradient", "Static Mesh Gradient"],
	["paper-static-radial-gradient", "Static Radial Gradient"],
	["paper-swirl", "Swirl"],
	["paper-voronoi", "Voronoi"],
	["paper-warp", "Warp"],
	["paper-water", "Water"],
	["paper-waves", "Waves"],
] as const;

export const CUSTOM_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	customComponent("agent-add", "Agent Add"),
	customComponent("agent-loading", "Agent Loading"),
	customComponent("animated-dot", "Animated Dot"),
	customComponent("animated-icon", "Animated Icon"),
	customComponent("animated-rovo", "Animated Rovo"),
	customComponent("artifact-list", "Artifact List"),
	customComponent("audio-player", "Audio Player"),
	customComponent("canvas"),
	customComponent("entity-card", "Entity Card"),
	customComponent("live-waveform", "Live Waveform"),
	customComponent("knowledge"),
	customComponent("footer", "Footer"),
	customComponent("hover-reveal-row", "Hover Reveal Row"),
	customComponent("human-agent-avatar", "Human Agent Avatar"),
	customComponent("object-tile", "Object Tile"),
	customComponent("progress-circle", "Progress Circle"),
	customComponent("progress-rovo", "Progress Rovo"),
	customComponent("sidebar-nav-item", "Sidebar Nav Item"),
	customComponent("skill-tag", "Skill Tag"),
	customComponent("code-list", "Code List"),
	customComponent("connection"),
	customComponent("context"),
	customComponent("context-bar", "Context Bar"),
	customComponent("context-chip", "Context Chip"),
	customComponent("filter-chip", "Filter Chip"),
	customComponent("control", "Control"),
	customComponent("edge"),
	customComponent("environment-variable", "Environment Variable"),
	customComponent("file-tree", "File Tree"),
	customComponent("file-explorer", "File Explorer"),
	customComponent("image"),
	customComponent("jsx-preview", "JSX Preview"),
	customComponent("list"),
	customComponent("mic-selector", "Mic Selector"),
	customComponent("model-selector", "Model Selector"),
	customComponent("node"),
	customComponent("open-in", "Open in"),
	customComponent("open-in-chat", "Open in Chat"),
	customComponent("package-info", "Package Info"),
	customComponent("flow-panel", "Flow Panel"),
	customComponent("persona"),
	customComponent("pixel-loader", "Pixel Loader"),
	customComponent("prompt-input", "Prompt Input"),
	customComponent("rovo-cursor", "Rovo Cursor"),
	customComponent("rovo-generation", "Rovo Generation"),
	customComponent("rovo-illustration", "Rovo Illustration"),
	customComponent("rovo-sparkle", "Rovo Sparkle"),
	customComponent("sandbox"),
	customComponent("schema-display", "Schema Display"),
	customComponent("shimmer-wave", "Shimmer Wave"),
	customComponent("snippet"),
	customComponent("sources-menu", "Sources Menu"),
	customComponent("terminal-window", "Terminal Window"),
	customComponent("speech-input", "Speech Input"),
	customComponent("twg-appstack", "TWG Appstack"),
	customComponent("twg-tool", "TWG Tool"),
	customComponent("twg-loader", "TWG Loader"),
	customComponent("toolbar"),
	customComponent("transcription"),
	customComponent("voice-selector", "Voice Selector"),
	customComponent("web-preview", "Web Preview"),
]);

export const UI_CHART_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	uiChartComponent("area-chart", "Area Chart"),
	uiChartComponent("bar-chart", "Bar Chart"),
	uiChartComponent("candlestick-chart", "Candlestick Chart"),
	uiChartComponent("chart-utility", "Chart Utility", "@/components/ui-charts"),
	uiChartComponent("choropleth-chart", "Choropleth Chart", "@/components/ui-charts/choropleth"),
	uiChartComponent("composed-chart", "Composed Chart"),
	uiChartComponent("funnel-chart", "Funnel Chart"),
	uiChartComponent("gauge-chart", "Gauge Chart", "@/components/ui-charts/gauge"),
	uiChartComponent("heatmap-chart", "Heatmap Chart", "@/components/ui-charts/heatmap"),
	uiChartComponent("legend", "Legend", "@/components/ui-charts/legend"),
	uiChartComponent("line-chart", "Line Chart"),
	uiChartComponent("live-line-chart", "Live Line Chart"),
	uiChartComponent("pie-chart", "Pie Chart"),
	uiChartComponent("profit-loss-line", "Profit Loss Line", "@/components/ui-charts/profit-loss-line"),
	uiChartComponent("radar-chart", "Radar Chart"),
	uiChartComponent("radial-chart", "Radial Chart"),
	uiChartComponent("ring-chart", "Ring Chart"),
	uiChartComponent("sankey-chart", "Sankey Chart", "@/components/ui-charts/sankey"),
	uiChartComponent("scatter-chart", "Scatter Chart"),
	uiChartComponent("sparkline", "Sparkline"),
	uiChartComponent("stat-card-area-01", "Stat Card Area 01"),
	uiChartComponent("stat-card-choropleth-01", "Stat Card Choropleth 01"),
	uiChartComponent("stat-card-line-01", "Stat Card Line 01"),
	uiChartComponent("sunburst-chart", "Sunburst Chart"),
]);

export const UI_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	uiComponent("accordion"),
	uiComponent("alert"),
	uiComponent("alert-dialog", "Alert Dialog"),
	uiComponent("aspect-ratio", "Aspect Ratio"),
	uiComponent("avatar"),
	uiComponent("attachment"),
	uiComponent("badge"),
	uiComponent("banner"),
	uiComponent("blanket"),
	uiComponent("breadcrumb"),
	uiComponent("bubble"),
	uiComponent("button"),
	uiComponent("button-group", "Button Group"),
	uiComponent("calendar"),
	uiComponent("card"),
	uiComponent("carousel"),
	uiComponent("chain-of-thought", "Chain of Thought"),
	uiComponent("chart"),
	uiComponent("checkbox"),
	uiComponent("checkpoint"),
	uiComponent("code-block", "Code Block"),
	uiComponent("collapsible"),
	uiComponent("combobox"),
	uiComponent("comment"),
	uiComponent("command"),
	uiComponent("confirmation"),
	uiComponent("context-menu", "Context Menu"),
	uiComponent("date-label", "Date Label"),
	uiComponent("date-picker", "Date Picker"),
	uiComponent("date-time-picker", "Date Time Picker"),
	uiComponent("dialog"),
	uiComponent("direction"),
	uiComponent("drawer"),
	uiComponent("dropdown-menu", "Dropdown Menu"),
	uiComponent("empty"),
	uiComponent("field"),
	uiComponent("heading", "Heading"),
	{
		name: "Forms",
		slug: "forms",
		importPath: "@/components/ui/form",
		category: "ui",
	},
	uiComponent("hover-card", "Hover Card"),
	uiComponent("icon"),
	uiComponent("icon-tile", "Icon Tile"),
	uiComponent("inline-citation", "Inline Citation"),
	uiComponent("inline-edit", "Inline Edit"),
	uiComponent("input-group", "Input Group"),
	uiComponent("input-otp", "Input OTP"),
	uiComponent("item"),
	uiComponent("kbd", "Kbd"),
	uiComponent("label"),
	uiComponent("logo", "Logo"),
	uiComponent("logo-third-party", "Logo Third Party"),
	uiComponent("lozenge"),
	uiComponent("marker"),
	uiComponent("menubar"),
	uiComponent("message"),
	uiComponent("message-scroller", "Message Scroller"),
	uiComponent("morphing-rovo", "Morphing Rovo"),
	uiComponent("native-select", "Native Select"),
	uiComponent("navigation-menu", "Navigation Menu"),
	uiComponent("page-header", "Page Header"),
	uiComponent("panel"),
	uiComponent("pagination"),
	uiComponent("plan"),
	uiComponent("popover"),
	uiComponent("progress"),
	uiComponent("progress-indicator", "Progress Indicator"),
	uiComponent("progress-tracker", "Progress Tracker"),
	uiComponent("questionnaire"),
	uiComponent("queue"),
	uiComponent("radio-group", "Radio Group"),
	uiComponent("reasoning"),
	uiComponent("resizable"),
	uiComponent("scroll-area", "Scroll Area"),
	uiComponent("scroll-fade", "Scroll Fade"),
	uiComponent("select"),
	uiComponent("separator"),
	uiComponent("sheet"),
	uiComponent("shimmer"),
	uiComponent("sidebar"),
	uiComponent("skeleton"),
	uiComponent("slider"),
	uiComponent("sonner"),
	uiComponent("sources"),
	uiComponent("spinner"),
	uiComponent("stack-trace", "Stack Trace"),
	uiComponent("subagent"),
	uiComponent("suggestion"),
	uiComponent("switch"),
	uiComponent("tag"),
	uiComponent("table"),
	uiComponent("task"),
	uiComponent("tabs"),
	uiComponent("terminal"),
	uiComponent("test-results", "Test Results"),
	uiComponent("time-picker", "Time Picker"),
	uiComponent("tile"),
	uiComponent("toggle"),
	uiComponent("toggle-group", "Toggle Group"),
	uiComponent("tool"),
	uiComponent("tooltip"),
	uiComponent("trace"),
]);

export const BLOCK_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	blockComponent("agent"),
	blockComponent("skill-config", "Skill Config"),
	blockComponent("trigger-config", "Trigger Config"),
	blockComponent("agent-bento", "Agent Bento"),
	blockComponent("agent-card", "Agent Card"),
	blockComponent("twg-agent-card", "TWG Agent Card"),
	blockComponent("agent-profile-card", "Agent Profile Card"),
	blockComponent("agent-state", "Agent State"),
	blockComponent("agent-directory", "Agent Directory"),
	blockComponent("agent-progress", "Agent Progress"),
	blockComponent("agent-assignment", "Agent Assignment"),
	blockComponent("agent-selector", "Agent Selector"),
	blockComponent("jira-local-agent", "Jira Local Agent"),
	blockComponent("skill-selector", "Skill Selector"),
	blockComponent("jira-work-item", "Jira Work Item"),
	blockComponent("jira-work-item-timeline", "Jira Work Item Timeline"),
	blockComponent("agent-session-flyout", "Agent Session Flyout"),
	blockComponent("omnibar", "Omnibar"),
	blockComponent("rovo-button", "Rovo Button"),
	blockComponent("scrubber", "Scrubber"),
	blockComponent("agent-session", "Agent Session"),
	blockComponent("agent-session-column", "Agent Session Column"),
	blockComponent("agent-template", "Agent Template"),
	blockComponent("knowledge-directory", "Knowledge Directory"),
	blockComponent("conversation-starter", "Conversation Starter"),
	blockComponent("agent-user", "Agent User"),
	blockComponent("agent-access", "Agent Access"),
	blockComponent("agent-evaluation", "Agent Evaluation"),
	blockComponent("agent-insight", "Agent Insight"),
	blockComponent("agent-lanyard", "Agent Lanyard"),
	blockComponent("3d-lanyard", "3D Lanyard"),
	blockComponent("agent-test", "Agent Test"),
	blockComponent("agent-surface", "Agent Surface"),
	blockComponent("skill-directory", "Skill Directory"),
	blockComponent("smart-link", "Smart Link"),
	blockComponent("pull-request", "Pull Request"),
	blockComponent("development-panel", "Development Panel"),
	blockComponent("pull-request-header", "Pull Request Header"),
	blockComponent("pull-request-review", "Pull Request Review"),
	blockComponent("pull-request-fix", "Pull Request Fix"),
	blockComponent("emoji-picker", "Emoji Picker"),
	blockComponent("task-progress", "Task Progress"),
	blockComponent("trigger", "Trigger"),
	blockComponent("answer-card", "Answer Card"),
	blockComponent("spotlight", "Spotlight"),
	blockComponent("approval-card", "Approval Card"),
	blockComponent("chat-timeline", "Chat Timeline"),
	blockComponent("subagent", "Subagent"),
	blockComponent("tool-approval", "Tool Approval"),
	{ name: "Chat Configuration", slug: "chat-configuration", importPath: "@/components/projects/shared/components/chat-configuration/customize-menu", category: "blocks" },
	blockComponent("chat-gallery", "Chat Gallery"),
	blockComponent("chatgpt", "ChatGPT"),
	blockComponent("code-review", "Code Review"),
	blockComponent("cursor", "Cursor"),
	blockComponent("dashboard", "Dashboard"),
	blockComponent("editor-palette", "Editor Palette"),
	blockComponent("editor-toolbar", "Editor Toolbar"),
	blockComponent("data-table", "Data Table"),
	blockComponent("generative-card", "Generative Card"),
	blockComponent("generative", "Generative UI"),
	blockComponent("gallery", "Gallery"),
	blockComponent("jira-epic", "Jira Epic"),
	blockComponent("agent-list", "Agent List"),
	blockComponent("jira-activity", "Jira Activity"),
	blockComponent("jira-at-mention", "Jira At-mention"),
	blockComponent("jira-backlog", "Jira Backlog"),
	blockComponent("jira-inline-create", "Jira Inline Create"),
	blockComponent("jira-insight", "Jira Insight"),
	blockComponent("jira-issue", "Jira Issue"),
	blockComponent("jira-linking", "Jira Linking"),
	blockComponent("jira-list", "Jira List"),
	blockComponent("jira-kanban", "Jira Kanban"),
	blockComponent("jira-creating", "Jira Creating"),
	blockComponent("jira-dragging", "Jira Dragging"),
	blockComponent("jira-dropzone", "Jira Dropzone"),
	blockComponent("jira-toolbar", "Jira Toolbar"),
	blockComponent("jira-filter", "Jira Filter"),
	blockComponent("jira-view-configuration", "Jira View Configuration"),
	blockComponent("jira-suggestion", "Jira Suggestion"),
	blockComponent("app-directory", "App Directory"),
	blockComponent("artifact"),
	blockComponent("artifact-pane", "Artifact Pane"),
	blockComponent("next-best-action", "Next Best Action"),
	blockComponent("tool-directory", "Tool Directory"),
	blockComponent("mermaid-diagram", "Mermaid Diagram"),
	blockComponent("video", "Video"),
	blockComponent("memory", "Memory"),
	{
		name: "Login 01",
		slug: "login-01",
		importPath: "@/components/blocks/login/login-01",
		category: "blocks",
	},
	{
		name: "Login 02",
		slug: "login-02",
		importPath: "@/components/blocks/login/login-02",
		category: "blocks",
	},
	{
		name: "Login 03",
		slug: "login-03",
		importPath: "@/components/blocks/login/login-03",
		category: "blocks",
	},
	{
		name: "Login 04",
		slug: "login-04",
		importPath: "@/components/blocks/login/login-04",
		category: "blocks",
	},
	{
		name: "Login 05",
		slug: "login-05",
		importPath: "@/components/blocks/login/login-05",
		category: "blocks",
	},
	blockComponent("product-sidebar", "Product Sidebar"),
	blockComponent("prompt-gallery", "Prompt Gallery"),
	blockComponent("question-card", "Question Card"),
	blockComponent("rovo-canvas", "Rovo Canvas"),
	blockComponent("setting-dialog", "Setting Dialog"),
	blockComponent("visual-waveform", "Visual Waveform"),
	{
		name: "App Sidebar",
		slug: "app-sidebar",
		importPath: "@/components/blocks/sidebar/app-sidebar",
		category: "blocks",
	},
	{
		name: "Sidebar 01",
		slug: "sidebar-01",
		importPath: "@/components/blocks/sidebar/sidebar-01",
		category: "blocks",
	},
	{
		name: "Sidebar 02",
		slug: "sidebar-02",
		importPath: "@/components/blocks/sidebar/sidebar-02",
		category: "blocks",
	},
	{
		name: "Sidebar 03",
		slug: "sidebar-03",
		importPath: "@/components/blocks/sidebar/sidebar-03",
		category: "blocks",
	},
	{
		name: "Sidebar 04",
		slug: "sidebar-04",
		importPath: "@/components/blocks/sidebar/sidebar-04",
		category: "blocks",
	},
	{
		name: "Sidebar 05",
		slug: "sidebar-05",
		importPath: "@/components/blocks/sidebar/sidebar-05",
		category: "blocks",
	},
	{
		name: "Sidebar 06",
		slug: "sidebar-06",
		importPath: "@/components/blocks/sidebar/sidebar-06",
		category: "blocks",
	},
	{
		name: "Sidebar 07",
		slug: "sidebar-07",
		importPath: "@/components/blocks/sidebar/sidebar-07",
		category: "blocks",
	},
	{
		name: "Sidebar 08",
		slug: "sidebar-08",
		importPath: "@/components/blocks/sidebar/sidebar-08",
		category: "blocks",
	},
	{
		name: "Sidebar 09",
		slug: "sidebar-09",
		importPath: "@/components/blocks/sidebar/sidebar-09",
		category: "blocks",
	},
	{
		name: "Sidebar 10",
		slug: "sidebar-10",
		importPath: "@/components/blocks/sidebar/sidebar-10",
		category: "blocks",
	},
	{
		name: "Sidebar 11",
		slug: "sidebar-11",
		importPath: "@/components/blocks/sidebar/sidebar-11",
		category: "blocks",
	},
	{
		name: "Sidebar 12",
		slug: "sidebar-12",
		importPath: "@/components/blocks/sidebar/sidebar-12",
		category: "blocks",
	},
	{
		name: "Sidebar 13",
		slug: "sidebar-13",
		importPath: "@/components/blocks/sidebar/sidebar-13",
		category: "blocks",
	},
	{
		name: "Sidebar 14",
		slug: "sidebar-14",
		importPath: "@/components/blocks/sidebar/sidebar-14",
		category: "blocks",
	},
	{
		name: "Sidebar 15",
		slug: "sidebar-15",
		importPath: "@/components/blocks/sidebar/sidebar-15",
		category: "blocks",
	},
	{
		name: "Sidebar 16",
		slug: "sidebar-16",
		importPath: "@/components/blocks/sidebar/sidebar-16",
		category: "blocks",
	},
	blockComponent("sidebar-rail", "Sidebar Rail"),
	{
		name: "Signup 01",
		slug: "signup-01",
		importPath: "@/components/blocks/signup/signup-01",
		category: "blocks",
	},
	{
		name: "Signup 02",
		slug: "signup-02",
		importPath: "@/components/blocks/signup/signup-02",
		category: "blocks",
	},
	{
		name: "Signup 03",
		slug: "signup-03",
		importPath: "@/components/blocks/signup/signup-03",
		category: "blocks",
	},
	{
		name: "Signup 04",
		slug: "signup-04",
		importPath: "@/components/blocks/signup/signup-04",
		category: "blocks",
	},
	{
		name: "Signup 05",
		slug: "signup-05",
		importPath: "@/components/blocks/signup/signup-05",
		category: "blocks",
	},
	blockComponent("top-navigation", "Top Navigation"),
	blockComponent("terminal-switch", "Terminal Switch"),
]);

export const PROJECT_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	projectComponent("admin", "Admin"),
	projectComponent("confluence", "Confluence"),
	projectComponent("html", "HTML"),
	projectComponent("jira", "Jira"),
	projectComponent("jira-for-you", "Jira For You"),
	projectComponent("jira-golden-journey-v0", "Jira Golden Journey v0"),
	projectComponent("jira-golden-journey-v1", "Jira Golden Journey v1"),
	projectComponent("jira-golden-journey-v2", "Jira Golden Journey v2"),
	projectComponent("jira-golden-journey-v3", "Jira Golden Journey v3"),
	projectComponent("jira-golden-journey-v4", "Jira Golden Journey v4"),
	projectComponent("jira-queue", "Jira Queue"),
	projectComponent("butter-v0", "Project Butter v0"),
	projectComponent("butter-v1", "Project Butter v1"),
	projectComponent("butter-v2", "Project Butter v2"),
	projectComponent("butter-motion", "Project Butter Motion"),
	projectComponent("jira-team-eu26", "Jira Team EU26"),
	projectComponent("jira-team-eu26-end", "Jira Team EU26 End"),
	projectComponent("rovo", "Rovo"),
	projectComponent("search", "Search"),
	projectComponent("sidebar-chat", "Sidebar Chat"),
	projectComponent("skills", "Skills"),
	projectComponent("studio", "Studio"),
]);

export const ART_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	artComponent("awake", "Awake"),
	artComponent("cursors", "Cursors"),
	artComponent("personal-graph", "Personal Graph"),
	artComponent("rovo-fable", "Rovo Fable"),
	artComponent("rovo-p5", "Rovo p5"),
]);

export const UTILITY_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	{
		name: "Agent Browser",
		slug: "agent-browser",
		importPath: "@/components/website/demos/utils/agent-browser",
		category: "utility",
	},
	{ name: "Cone safezone", slug: "cone-safezone", importPath: "@/components/utils/cone-safezone", category: "utility" },
	utilityComponent("dialkit-timeline", "DialKit Timeline"),
	utilityComponent("gui", "GUI"),
	utilityComponent("image-generation", "Image Generation"),
	utilityComponent("multiport", "Multiport"),
	utilityComponent("sound-generation", "Sound Generation"),
	utilityComponent("streamdown", "Streamdown"),
	utilityComponent("tool-invocation", "Tool Invocation"),
	utilityComponent("ui-generation", "UI Generation"),
	utilityComponent("visual-json", "Visual JSON"),
]);

export const VISUAL_COMPONENTS: ComponentManifestEntry[] = catalogEntries([
	visualComponent("gooey", "Gooey", "@/components/visual/gooey"),
	visualComponent("typography", "Typography", "@/lib/tokens"),
	visualComponent("color", "Color", "@/app/tailwind-theme.css\n@/app/shadcn-theme.css"),
	visualComponent("shadow", "Shadow", "@/lib/tokens"),
	visualComponent("shadow-overlay", "Shadow Overlay", "@/components/website/demos/visual/shadow-overlay"),
	visualComponent("card-glow", "Card Glow", "@/components/website/demos/visual/card-glow-demo"),
	visualComponent("border-beam", "Border Beam", "@/components/visual/border-beam"),
	visualComponent("voice-glow", "Voice Glow", "@/components/visual/voice-glow"),
	visualComponent("dropzone-effect", "Dropzone Effect", "@/components/visual/dropzone-effect"),
	visualComponent("heatmap", "Heatmap", "@/components/visual/heatmap"),
	visualComponent("scribbles", "Scribbles", "@/components/website/demos/visual/scribbles"),
	visualComponent("melt", "Melt", "@/components/website/demos/visual/melt"),
	visualComponent("squircle", "Squircle", "@/components/website/demos/visual/shaders/squircle"),
	visualComponent("svg-tracing", "SVG Tracing", "@/components/visual/svg-tracing"),
	visualComponent("visual-tracing", "Visual Tracing", "@/components/visual/visual-tracing"),
	visualComponent("thinking-orbs", "Thinking Orbs", "@/components/visual/thinking-orbs"),
	visualComponent("ui-generation", "UI Generation", "@/components/visual/ui-generation"),
	visualComponent("scroll-mask", "Scroll Mask", "@/components/visual/scroll-mask"),
	visualComponent("scrolling", "Scrolling", "@/components/visual/scrolling"),
	visualComponent("motion", "Motion", "@/components/visual/motion"),
	visualComponent("text-effects", "Text Effects", "@/components/visual/text-effects"),
	visualComponent("text-morphing", "Text Morphing", "@/components/visual/text-morphing"),
	visualComponent("text-continuity", "Text Continuity", "@/components/visual/text-continuity"),
	visualComponent("ascii", "ASCII", "@/components/website/demos/visual/shaders/ascii"),
	visualComponent("bloom", "Bloom", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("blob-tracking", "Blob Tracking", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("circuit-bent", "Circuit Bent", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("custom-shader", "Custom Shader", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("directional-blur", "Directional Blur", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("crt", "CRT", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("displacement-map", "Displacement Map", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("dithering", "Dithering", "@/components/website/demos/visual/shaders/dithering"),
	visualComponent("edge-detect", "Edge Detect", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("fluid", "Fluid", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("halftone", "Halftone", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("ink", "Ink", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("ink-wash", "Ink Wash", "@/components/visual/ink-wash"),
	visualComponent("glimm", "Glimm", "@/components/visual/glimm"),
	visualComponent("liquid-metal", "Liquid Metal", "@/components/visual/liquid-metal"),
	visualComponent("distortion-waves", "Distortion Waves", "@/components/visual/distortion-waves"),
	visualComponent("peel", "Peel", "@/components/visual/peel"),
	visualComponent("magnify-lens", "Magnify Lens", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("mesh-gradient", "Mesh Gradient", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("particle-grid", "Particle Grid", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("pixelation", "Pixelation", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("pixel-sorting", "Pixel Sorting", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("pixel-trail", "Pixel Trail", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("plotter", "Plotter", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("posterize", "Posterize", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("scramble-text", "Scramble Text", "motion-plus/react"),
	visualComponent("slice", "Slice", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("smear", "Smear", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("threshold", "Threshold", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("voxel", "Voxel", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent(
		"particles",
		"Particles",
		"@/components/website/demos/visual/shaders/particles",
	),
	visualComponent("pattern-tile", "Pattern Tile", "@/components/website/demos/visual/pattern-tile"),
	visualComponent("pattern", "Pattern", "@/components/website/demos/visual/shader-lab-effect-demo"),
	visualComponent("noise", "Noise", "@/components/website/demos/visual/shaders/noise"),
	visualComponent(
		"wave-gradient",
		"Wave Gradient",
		"@/components/website/demos/visual/shaders/wave-gradient",
	),
	visualComponent(
		"liquid-gradient",
		"Liquid Gradient",
		"@/components/visual/liquid-gradient",
	),
	visualComponent(
		"logo-gradient",
		"Logo Gradient",
		"@/components/website/demos/visual/shaders/logo-gradient",
	),
	visualComponent(
		"logo-spectrum",
		"Logo Spectrum",
		"@/components/website/demos/visual/shaders/logo-spectrum",
	),
	visualComponent(
		"logo-crystal",
		"Logo Crystal",
		"@/components/website/demos/visual/shaders/logo-crystal",
	),
	visualComponent("bands", "Bands", "@/components/website/demos/visual/shaders/bands"),
	visualComponent("rings", "Rings", "@/components/website/demos/visual/shaders/rings"),
	visualComponent("ripple", "Ripple", "@/components/website/demos/visual/shaders/ripple"),
	visualComponent(
		"blockify",
		"Blockify",
		"@/components/website/demos/visual/shaders/blockify",
	),
	visualComponent("pixels", "Pixels", "@/components/website/demos/visual/shaders/pixels"),
	visualComponent("truchet", "Truchet", "@/components/website/demos/visual/shaders/truchet"),
	visualComponent(
		"fluted-glass",
		"Fluted Glass",
		"@/components/website/demos/visual/shaders/fluted-glass",
	),
	visualComponent(
		"fluted-glass-v2",
		"Fluted Glass v2",
		"@/components/website/demos/visual/shader-lab-effect-demo",
	),
	visualComponent("liquid-glass", "Liquid Glass", "@/components/website/demos/visual/shaders/liquid-glass"),
	visualComponent("glassen", "Glassen", "@/components/visual/glassen"),
	visualComponent("logo-glass", "Logo Glass", "@/components/website/demos/visual/shaders/logo-glass"),
	visualComponent(
		"glass-tabs",
		"Glass Tabs",
		"@/components/visual/glass-tabs",
	),
	visualComponent(
		"glass-slider",
		"Glass Slider",
		"@/components/arts/awake/glass-slider",
	),
	visualComponent("graph", "Graph", "@/components/website/demos/visual/graph"),
	visualComponent("holo", "Holo", "@/components/website/demos/visual/shaders/holo"),
	visualComponent("mesh", "Mesh", "@/components/website/demos/visual/shaders/mesh"),
	visualComponent("mesh-v2", "Mesh v2", "@/components/website/demos/visual/shaders/mesh-v2"),
	visualComponent(
		"chromatic-aberration",
		"Chromatic Aberration",
		"@/components/website/demos/visual/shaders/chromatic-aberration",
	),
	visualComponent(
		"chromatic-aberration-v2",
		"Chromatic Aberration v2",
		"@/components/website/demos/visual/shader-lab-effect-demo",
	),
	...PAPER_SHADER_COMPONENTS.map(([slug, name]) => visualComponent(slug, name, PAPER_SHADER_DEMO_IMPORT_PATH)),
	]);

const ALL_COMPONENTS = [
	...UI_CHART_COMPONENTS,
	...CUSTOM_COMPONENTS,
	...UI_COMPONENTS,
	...BLOCK_COMPONENTS,
	...PROJECT_COMPONENTS,
	...ART_COMPONENTS,
	...UTILITY_COMPONENTS,
	...VISUAL_COMPONENTS,
];

export function findComponent(
	category: string,
	slug: string,
): ComponentManifestEntry | undefined {
	return ALL_COMPONENTS.find((component) => {
		return component.category === category && component.slug === slug;
	});
}

export function getAllComponents(): ComponentManifestEntry[] {
	return ALL_COMPONENTS;
}
