#!/usr/bin/env node
/*
 * The library refresh builds index.html and foundations.html through the same runtime pipeline.
 * Running this script directly is an alias of that refresh.
 */

import fs from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { story as pageReadPath } from "../assets/examples/page-read-path/content.mjs";
import { story as supportAutomationReview } from "../assets/examples/support-automation-review/content.mjs";
import { mountStates, paletteStyles } from "./state-specimens.mjs";
import { buildFaviconLinkBlock, buildQuotationCssBlock, buildSharedCssBlock } from "./shared.mjs";
import { retrofitThemeRuntime } from "./theme.mjs";
import { FOUNDATION_TABS, renderFoundations } from "./foundation-gallery.mjs";
import { mountGallery, mountFoundations } from "./foundation-interactions.mjs";
import { mountTemplateGallery } from "./foundation-specimens.mjs";
import { CODE_BLOCK_CSS } from "./code/highlight.mjs";
import { buildChartInteractionScriptBlock } from "./chart-runtime.mjs";
import { ISO_CSS } from "./iso/runtime-css.mjs";
import { TILE_FOR, indexGroup, renderGalleryCover } from "./gallery-cover.mjs";
import { frameLoopSource } from "./anatomy/runtime.mjs";
import { inlineIcon } from "./icons.mjs";
import { createTimelineMotion } from "./story/timeline-motion.mjs";

// Asset groups as the catalog grouped them. Paths are relative to assets/; diagrams/ and illustrations/ files are the
// ones a story step can name as its figure ({ asset: "<path>" }). The iso kit's collection pages live in demos/.
export const ASSET_GROUPS = [
	{
		id: "illustrations",
		title: "Illustrations",
		items: [
			["illustrations/isometric-device.html", "Handheld device"],
			["illustrations/exploded-assembly.html", "Keyboard key anatomy"],
			["illustrations/annotated-mechanism.html", "Belt drive"],
			["illustrations/cutaway-section.html", "Power cable cutaway"],
			["illustrations/isometric-pipeline.html", "Content pipeline"],
			["illustrations/iso-exploded-stack.html", "Exploded stack"],
			["illustrations/iso-flatpack-shelf.html", "Flat-pack shelf"],
			["illustrations/iso-phone-anatomy.html", "Phone anatomy"],
			["illustrations/iso-cache-shelves.html", "Cache tiers"],
			["illustrations/iso-parcel-tray.html", "Parcel tray"],
			["illustrations/iso-turntable-anatomy.html", "Turntable anatomy"],
			["illustrations/iso-card-stack-ui.html", "Card anatomy"],
			["demos/demo-illustration-gallery.html", "Illustration gallery"],
			["demos/demo-illustration-gallery-hairline-interfaces.html", "Hairline: interfaces"],
			["demos/demo-illustration-gallery-hairline-data.html", "Hairline: data"],
			["demos/demo-illustration-gallery-hairline-machines.html", "Hairline: machines"],
			["demos/demo-illustration-gallery-hairline-devices.html", "Hairline: devices"],
			["demos/demo-illustration-gallery-hairline-coding.html", "Hairline: coding"],
			["demos/demo-illustration-gallery-hairline-security.html", "Hairline: security"],
			["demos/demo-illustration-gallery-hairline-connectivity.html", "Hairline: connectivity"],
			["demos/demo-illustration-gallery-hairline-empty.html", "Hairline: empty states"],
			["demos/demo-illustration-gallery-hairline-marks.html", "Hairline: marks"],
			["demos/demo-illustration-gallery-anatomy-1.html", "Anatomy collection, part 1"],
			["demos/demo-illustration-gallery-anatomy-2.html", "Anatomy collection, part 2"],
			["demos/demo-illustration-gallery-anatomy-3.html", "Anatomy collection, part 3"],
			["demos/demo-illustration-gallery-anatomy-4.html", "Anatomy collection, part 4"],
			["demos/demo-illustration-gallery-anatomy-webgl.html", "Anatomy collection, WebGL"],
			["demos/demo-illustration-gallery-teardown.html", "Teardowns"],
		],
	},
	{
		id: "diagrams",
		title: "Diagrams",
		items: [
			["diagrams/architecture.html", "Architecture"],
			["diagrams/flowchart.html", "Flowchart"],
			["diagrams/swimlane.html", "Swimlane"],
			["diagrams/state-machine.html", "State machine"],
			["diagrams/timeline.html", "Timeline"],
			["diagrams/tree.html", "Tree"],
			["diagrams/layer-stack.html", "Layer stack"],
			["diagrams/quadrant.html", "Quadrant"],
			["diagrams/venn.html", "Venn"],
		],
	},
	{
		id: "charts-distribution",
		title: "Charts: distributions",
		items: [
			["diagrams/box-plot.html", "Box plot"],
			["diagrams/histogram.html", "Histogram"],
			["diagrams/ridgeline.html", "Ridgeline"],
			["diagrams/beeswarm.html", "Beeswarm"],
			["diagrams/dot-strip.html", "Dot strip"],
			["diagrams/violin-plot.html", "Violin plot"],
		],
	},
	{
		id: "charts-comparison",
		title: "Charts: comparison",
		items: [
			["diagrams/bar-chart.html", "Bar chart"],
			["diagrams/slope-chart.html", "Slope chart"],
			["diagrams/dumbbell.html", "Dumbbell"],
			["diagrams/lollipop.html", "Lollipop"],
			["diagrams/bullet.html", "Bullet"],
			["diagrams/population-pyramid.html", "Population pyramid"],
			["diagrams/bump-chart.html", "Bump chart"],
			["diagrams/isotype.html", "Isotype"],
		],
	},
	{
		id: "charts-time-series",
		title: "Charts: time series",
		items: [
			["diagrams/line-chart.html", "Line chart"],
			["diagrams/annotated-line.html", "Annotated line"],
			["diagrams/index-chart.html", "Index chart"],
			["diagrams/small-multiples.html", "Small multiples"],
			["diagrams/band-chart.html", "Band chart"],
			["diagrams/stacked-area.html", "Stacked area"],
			["diagrams/candlestick.html", "Candlestick"],
			["diagrams/waterfall.html", "Waterfall"],
			["diagrams/streamgraph.html", "Streamgraph"],
			["diagrams/horizon-chart.html", "Horizon chart"],
			["diagrams/fan-chart.html", "Fan chart"],
			["diagrams/priestley-timeline.html", "Priestley timeline"],
			["diagrams/seismogram.html", "Seismogram"],
			["diagrams/gantt.html", "Gantt"],
		],
	},
	{
		id: "charts-parts-intensity",
		title: "Charts: parts and intensity",
		items: [
			["diagrams/donut-chart.html", "Donut chart"],
			["diagrams/calendar-heatmap.html", "Calendar heatmap"],
			["diagrams/matrix-heatmap.html", "Matrix heatmap"],
			["diagrams/waffle.html", "Waffle"],
			["diagrams/grid-choropleth.html", "Grid choropleth"],
			["diagrams/treemap.html", "Treemap"],
			["diagrams/marimekko.html", "Marimekko"],
			["diagrams/polar-area.html", "Polar area"],
			["diagrams/sunburst.html", "Sunburst"],
			["diagrams/circle-packing.html", "Circle packing"],
			["diagrams/hexbin.html", "Hexbin"],
			["diagrams/voronoi-treemap.html", "Voronoi treemap"],
			["diagrams/contour-density.html", "Contour density"],
			["diagrams/grid-cartogram.html", "Grid cartogram"],
		],
	},
	{
		id: "charts-relationships",
		title: "Charts: relationships",
		items: [
			["diagrams/sankey.html", "Sankey"],
			["diagrams/arc-diagram.html", "Arc diagram"],
			["diagrams/scatter.html", "Scatter"],
			["diagrams/connected-scatter.html", "Connected scatter"],
			["diagrams/icicle.html", "Icicle"],
			["diagrams/parallel-coordinates.html", "Parallel coordinates"],
			["diagrams/chord-diagram.html", "Chord diagram"],
			["diagrams/upset-plot.html", "UpSet plot"],
			["diagrams/edge-bundling.html", "Edge bundling"],
			["diagrams/force-network.html", "Force network"],
		],
	},
];

const example = (slug, story) => ({ href: `assets/examples/${slug}/${slug}.html`, title: story.title });

// Finished documents built with the story kit. EU26 and the Butter List comparison live under artifacts/, which only a
// development host serves (backend/routes/vpk-html.js local/ pages), so their rows stay hidden until the host answers.
export const EXAMPLES = [
	example("support-automation-review", supportAutomationReview),
	example("page-read-path", pageReadPath),
	{
		href: "local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html",
		title: "From Done to an endless wall.",
		local: true,
	},
	{
		href: "local/artifacts/vpk-html/butter-list-drag/butter-list-drag.html",
		title: "Dragging rows, before and after",
		local: true,
	},
];

function escapeHtml(value) {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

// The library's one index, numbered like a story cover: each group a number, and each row its group's number and
// position (1. Foundations → 1.1 Color, 1.2 States; 2. Examples → 2.1). Foundations lists its tabs, each a deep link
// into foundations.html. Its group id is not "foundations": index.html#foundations forwards old bookmarks there.
export const INDEX_GROUPS = [
	{ id: "foundation-tabs", title: "Foundations", tile: TILE_FOR.read, items: FOUNDATION_TABS.map(([key, label]) => ({ href: `foundations.html#fd-${key}`, title: label })) },
	{ id: "examples", title: "Examples", tile: TILE_FOR.read, items: EXAMPLES.map(example => ({ ...example, row: true })) },
	...ASSET_GROUPS.map(group => ({
		id: group.id,
		title: group.title,
		tile: TILE_FOR[group.id.startsWith("charts") ? "charts" : group.id],
		items: group.items.map(([asset, title]) => ({ href: `assets/${asset}`, title, row: true })),
	})),
].map((group, index) => ({ ...group, number: index + 1 }));

function renderSidebar(foundations) {
	const gallery = foundations ? "index.html" : "";
	const [foundationTabs, ...rest] = INDEX_GROUPS;
	const link = group => `<a href="${gallery}#${group.id}"><span>${group.number}.</span>${escapeHtml(group.title)}</a>`;
	return `<aside id="site-sidebar-right" aria-label="Gallery navigation">
	<div class="sidebar">
		<div class="sidebar__brand">
			<div>
				<div class="sidebar__title"><a href="index.html" aria-label="vpk-html gallery">vpk-html</a></div>
				<p>Story design library</p>
			</div>
		</div>
		<nav class="sidebar__section" aria-label="Gallery sections">
			<div class="sidebar-list" id="gallery-sections">
				<a href="${foundations ? "#foundations" : "foundations.html"}"${foundations ? ' aria-current="page"' : ""}><span>${foundationTabs.number}.</span>${escapeHtml(foundationTabs.title)}</a>
				${rest.map(link).join("\n\t\t\t\t")}
			</div>
		</nav>
		<nav class="sidebar__bottom-links" id="gallery-references" aria-label="Reference links">
			<a href="SKILL.md">Skill</a>
			<a href="README.md">Readme</a>
			<a href="CHEATSHEET.md">Cheatsheet</a>
		</nav>
	</div>
</aside>`;
}

// Every group is a ruled index group (gallery-cover.mjs); the groups flow in two balanced columns (.gallery-contents).
function renderIndex() {
	return INDEX_GROUPS.map(group => indexGroup({
		id: group.id,
		className: "gallery-section",
		tile: group.tile,
		heading: `${group.number}. ${group.title}`,
		headingId: `${group.id}-title`,
		links: group.items.map((item, row) => ({ ...item, folio: `${group.number}.${row + 1}` })),
	})).join("\n");
}

// The story page's reading rail and tools (story-timeline.js), mounted by gallery-dock.js: one tick per index group,
// the chapter grid at its top and the theme at its foot. The markup mirrors the story shell's (story-shell.mjs).
function renderDock() {
	return `<nav class="story-bar" aria-label="Reading controls">
		<div class="story-tools"><div data-story-theme data-tip="Theme"></div></div>
	</nav>
	<div class="story-chapter-picker" data-vpkh-no-lightbox>
		<button type="button" class="story-chapter-trigger" popovertarget="story-chapters" aria-label="Contents" aria-controls="story-chapters" aria-expanded="false" data-tip="Contents">${inlineIcon("grid")}</button>
		<nav id="story-chapters" popover="auto" aria-label="Gallery index">
			<div class="story-chapter-list" inert>
				<strong>Stories and assets</strong>
				${INDEX_GROUPS.map((group, index) => `<button type="button" data-story-jump="${index}"><span>${group.number}.</span><span>${escapeHtml(group.title)}</span></button>`).join("\n\t\t\t\t")}
			</div>
		</nav>
	</div>
	<div id="story-player-controls"></div>`;
}

// The rail's magnetic response comes from VPK app code (as in build-story.mjs). It is a .ts module, so it loads only when
// the landing is built: importing it eagerly would make every importer of the pipeline print Node's module-type notice.
const MAGNETIC_MODEL = new URL("../../../../components/ui-custom/hooks/magnetic-proximity-model.ts", import.meta.url);
const DOCK_SCRIPTS = ({ resolveMagneticAxisOffset }) => [
	`<script data-story-frame-loop>(() => {\n${frameLoopSource()}\ngetFrameLoop(self);\n})();</script>`,
	`<script data-story-timeline-motion>window.vpkTimelineMotion=(${createTimelineMotion.toString()})(${resolveMagneticAxisOffset.toString()});</script>`,
	`<script data-story-timeline-runtime>${fs.readFileSync(new URL("./story/story-timeline.js", import.meta.url), "utf8")}</script>`,
	`<script data-gallery-dock>${fs.readFileSync(new URL("./gallery-dock.js", import.meta.url), "utf8")}</script>`,
].join("\n");

// A local example row appears only when the host serves its file (a VPK development host); file:// and production
// hosts never answer, so the row stays hidden there.
const LOCAL_ROWS_SCRIPT = `<script data-gallery-local-rows>
(() => {
	function openFoundationsBookmark() {
		if (location.hash === "#foundations" || location.hash.startsWith("#fd-")) {
			location.replace("foundations.html" + location.hash);
			return true;
		}
	}
	window.addEventListener("hashchange", openFoundationsBookmark);
	if (openFoundationsBookmark() || !/^https?:$/.test(location.protocol)) return;
	for (const row of document.querySelectorAll("[data-gallery-local]")) {
		const link = row.matches("a[href]") ? row : row.querySelector("a[href]");
		fetch(link.href, { method: "HEAD", cache: "no-store" }).then(response => { if (response.ok) row.hidden = false; }).catch(() => {});
	}
})();
</script>`;

export async function buildIndexHtml({ foundations = false } = {}) {
	const title = foundations ? "Foundations" : "Stories and assets";
	const description = foundations
		? "Explore the colors, typography, spacing, effects, motion, components and templates used in vpk-html stories."
		: "Read example stories and find illustrations, diagrams and charts for your own work.";
	// The landing opens on a cover whose index replaces the sidebar; Foundations keeps the sidebar layout.
	const body = foundations
		? `${renderSidebar(foundations)}
		<main class="site-column-main" aria-labelledby="gallery-title">
			<div class="module-index" id="foundations">
				<h1 class="module-index__title" id="gallery-title">${title}</h1>
				${renderFoundations()}
			</div>
		</main>`
		: `<main id="content" class="gallery-landing" tabindex="-1" data-vpk-story data-story-mode="page" aria-labelledby="gallery-title">
			${renderDock()}
			<div class="story-layout">
				${renderGalleryCover({ title, description })}
				<nav class="gallery-contents" aria-label="Gallery index">
					${renderIndex()}
				</nav>
			</div>
		</main>`;
	const scripts = foundations
		? `${buildChartInteractionScriptBlock()}
<script data-state-gallery>(${mountStates.toString()})();</script>
<script data-template-gallery>(${mountTemplateGallery.toString()})();</script>`
		: `${LOCAL_ROWS_SCRIPT}\n${DOCK_SCRIPTS(await import(MAGNETIC_MODEL.href))}`;
	return retrofitThemeRuntime(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>vpk-html · ${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${description}">
<meta name="generator" content="vpk-html">
${buildFaviconLinkBlock()}
<style>
${buildSharedCssBlock()}
${fs.readFileSync(new URL("./foundation-gallery.css", import.meta.url), "utf8")}
${foundations ? "" : ["./story/story-timeline.css", "./gallery-cover.css"].map(file => fs.readFileSync(new URL(file, import.meta.url), "utf8")).join("\n")}
${foundations ? [buildQuotationCssBlock(), CODE_BLOCK_CSS, ISO_CSS, paletteStyles(), fs.readFileSync(new URL("./foundation-specimens.css", import.meta.url), "utf8")].join("\n") : ""}

*,
*::before,
*::after {
	box-sizing: border-box;
}

html {
	background: var(--paper-background);
}

body {
	background: var(--paper-background);
	color: var(--ink);
	font-family: var(--font-reading);
	font-size: var(--size-control);
	line-height: var(--leading-meta);
	margin: 0;
	min-height: 100vh;
}

a {
	color: inherit;
	text-decoration-line: none;
}

@media (hover: hover) and (pointer: fine) { a:hover {
	color: var(--ink);
} }

.container {
	margin: 0 auto;
	max-width: 1130px;
	width: 1130px;
}

.site-container {
	display: flex;
	margin-bottom: var(--space-20);
	min-height: 100vh;
}

#site-sidebar-right {
	flex: 0 0 330px;
	left: 0;
	max-width: 330px;
	position: fixed;
	top: 0;
	width: 330px;
	z-index: 10000;
}

.sidebar {
	background: var(--paper-background);
	border-right: var(--stroke-rule) solid var(--rule);
	display: flex;
	flex-direction: column;
	height: 100vh;
	max-height: 100vh;
	overflow-y: auto;
	padding: var(--space-40);
}

.sidebar__brand {
	align-items: center;
	display: flex;
	gap: var(--space-14);
	margin-bottom: var(--space-40);
}

.sidebar__title {
	color: var(--ink);
	font-size: var(--size-control);
	font-weight: var(--weight-semibold);
	margin-bottom: var(--space-2);
}

.sidebar__brand p {
	color: var(--muted-text);
	font-size: var(--size-label);
	line-height: var(--leading-control);
	margin: 0;
}

.sidebar__section {
	border-bottom: var(--stroke-rule) solid var(--rule);
	margin-bottom: var(--space-18);
	padding-bottom: var(--space-20);
}

.sidebar-list {
	font-size: var(--size-control);
}

.sidebar-list a {
	align-items: center;
	color: var(--ink);
	display: flex;
	font-weight: var(--weight-semibold);
	padding: var(--space-8) 0;
	text-decoration-line: none;
}

@media (hover: hover) and (pointer: fine) { .sidebar-list a:hover {
	color: var(--neutral-ink);
	text-decoration: underline;
	text-underline-offset: var(--space-4);
} }

.sidebar-list a[aria-current="page"] {
	color: var(--neutral-ink);
	text-decoration: underline var(--ill-accent);
	text-underline-offset: 4px;
}

.sidebar-list span {
	color: var(--muted-text);
	display: inline-block;
	font-family: var(--font-mono);
	font-size: var(--size-label);
	margin-right: var(--space-10);
	min-width: 32px;
}

.sidebar__bottom-links {
	color: var(--subtlest-text);
	font-size: var(--size-body);
	margin-top: auto;
}

.sidebar__bottom-links a {
	color: var(--subtlest-text);
	display: block;
	margin-bottom: var(--space-10);
	text-decoration-line: none;
}

@media (hover: hover) and (pointer: fine) { .sidebar__bottom-links a:hover {
	color: var(--meta-text);
} }

.site-column-main {
	flex-basis: 800px;
	margin-left: auto;
	margin-right: 0;
	position: relative;
}

main {
	padding: var(--space-54) 0 var(--space-70);
}

main.gallery-landing {
	flex: 1;
	min-width: 0;
	padding: 0 0 var(--space-70);
}

.module-index__title {
	font: var(--type-gallery-title);
	color: var(--headline);
	margin: 0 0 var(--space-30);
}

.sidebar a:focus-visible { outline: var(--stroke-focus) solid var(--neutral-focus); outline-offset: var(--space-4); }

@media (max-width: 1130px) {
	.container {
		max-width: 100%;
		width: 100%;
	}

	.site-container {
		display: block;
	}

	#site-sidebar-right {
		max-width: none;
		position: static;
		width: 100%;
	}

	.sidebar {
		border-bottom: var(--stroke-rule) solid var(--rule);
		border-right: 0;
		height: auto;
		padding: var(--space-24);
	}

	.sidebar-list {
		display: grid;
		gap: var(--space-2) var(--space-18);
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.site-column-main {
		margin: var(--space-10);
		max-width: calc(100% - 20px);
		width: calc(100% - 20px);
	}

	main {
		padding-top: var(--space-20);
	}
}

@media (max-width: 640px) {
	.sidebar-list {
		grid-template-columns: 1fr;
	}
}
</style>
</head>
<body data-vpk-motion="document" data-vpk-chrome="catalog" data-vpk-docnav="off"${foundations ? "" : ' data-vpk-layout="story"'}>
<div class="container">
	<div class="site-container">
		${body}
	</div>
</div>
${foundations ? `<script data-gallery-runtime>(${mountGallery.toString()})(${mountFoundations.toString()});</script>\n` : ""}${scripts}
</body>
</html>
`);
}

// Alias CLI: writing index.html alone would drop its docnav and enhancement chrome.
async function main() {
	const { runLibraryRefreshCli } = await import("./runtime/pipeline.mjs");
	process.exitCode = await runLibraryRefreshCli({ script: "build-index.mjs", argv: process.argv.slice(2) });
}

function isMainModule() {
	try {
		return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
	} catch {
		return false;
	}
}

// Not awaited: pipeline.mjs imports this module, so its evaluation must finish first.
if (isMainModule()) {
	main().catch(error => { console.error(error); process.exitCode = 1; });
}
