#!/usr/bin/env node
/*
 * build-index — the vpk-html gallery (index.html): finished example documents built with the story layout, then the
 * asset library they draw from (charts, diagrams, illustrations and the iso kit's generated illustrations).
 * index.html is regenerated only by the library refresh (`build.mjs --refresh-library`), which passes
 * buildIndexHtml() through the runtime pipeline (docnav, fonts, theme, runtimes, enhancements). Running this script
 * directly is an alias of that refresh. Edit EXAMPLES and ASSET_GROUPS, not index.html.
 */

import fs from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { story as pageReadPath } from "../assets/examples/page-read-path/content.mjs";
import { story as supportAutomationReview } from "../assets/examples/support-automation-review/content.mjs";
import { buildFaviconLinkBlock, buildSharedCssBlock } from "./shared.mjs";
import { retrofitThemeRuntime } from "./theme.mjs";

// Asset groups as the catalog grouped them. Paths are relative to assets/; diagrams/ and illustrations/ files are the
// ones a story step can name as its figure ({ asset: "<path>" }). The iso kit's collection pages live in demos/.
export const ASSET_GROUPS = [
	{
		id: "illustrations",
		title: "Illustrations",
		items: [
			["illustrations/isometric-device.html", "Isometric device"],
			["illustrations/exploded-assembly.html", "Exploded assembly"],
			["illustrations/annotated-mechanism.html", "Annotated mechanism"],
			["illustrations/hatched-cross-section.html", "Hatched cross section"],
			["illustrations/isometric-pipeline.html", "Isometric pipeline"],
		],
	},
	{
		id: "generated-illustrations",
		title: "Generated illustrations (iso kit)",
		items: [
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

const ASSET_NAMES = new Map(ASSET_GROUPS.flatMap(group => group.items));
const KIND_OF_GROUP = new Map(ASSET_GROUPS.flatMap(group => group.items.map(([asset]) => [asset, group.id.startsWith("charts") ? "Charts" : group.id === "diagrams" ? "Diagrams" : "Illustrations"])));

// "a, b and c"
const listOf = words => (words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

// The line under an example: the library assets its steps name, read from the example's own content and grouped by
// kind, e.g. "Diagrams: architecture and swimlane. Illustrations: isometric pipeline."
export function assetsLine(steps) {
	const byKind = new Map();
	for (const asset of new Set(steps.map(step => step.figure?.asset).filter(Boolean))) {
		if (!ASSET_NAMES.has(asset)) throw new Error(`build-index: ${asset} is not in ASSET_GROUPS`);
		const kind = KIND_OF_GROUP.get(asset);
		byKind.set(kind, [...(byKind.get(kind) ?? []), ASSET_NAMES.get(asset).toLowerCase()]);
	}
	return ["Charts", "Diagrams", "Illustrations"].filter(kind => byKind.has(kind)).map(kind => `${kind}: ${listOf(byKind.get(kind))}.`).join(" ");
}

const example = (slug, story) => ({
	href: `assets/examples/${slug}/${slug}.html`,
	title: story.title,
	line: assetsLine(story.steps),
	meta: `${story.steps.length} steps`,
});

// Finished documents built with the story kit. EU26 lives under artifacts/, which only a development host serves
// (backend/routes/vpk-html.js local/ pages), so its row stays hidden until the host answers for it.
export const EXAMPLES = [
	example("support-automation-review", supportAutomationReview),
	example("page-read-path", pageReadPath),
	{
		href: "local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html",
		title: "From Done to an endless wall.",
		line: "Figure: one anatomy-hero drawing that the story player scrubs through twelve states. Shown when a VPK development host serves local artifacts.",
		meta: "12 steps",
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

const SECTIONS = [{ id: "examples", title: "Examples" }, ...ASSET_GROUPS];

function renderSidebar() {
	const nav = SECTIONS.map((section, index) => `<a href="#${section.id}"><span>${index + 1}.</span>${escapeHtml(section.title)}</a>`).join("\n\t\t\t\t");
	return `<aside id="site-sidebar-right" aria-label="Gallery navigation">
	<div class="sidebar">
		<div class="sidebar__brand">
			<div>
				<div class="sidebar__title">vpk-html</div>
				<p>One story layout and the assets it draws.</p>
			</div>
		</div>
		<nav class="sidebar__section" aria-label="Gallery sections">
			<div class="sidebar-list">
				${nav}
			</div>
		</nav>
		<div class="sidebar__bottom-links" aria-label="Reference links">
			<a href="SKILL.md">Skill</a>
			<a href="README.md">Readme</a>
			<a href="CHEATSHEET.md">Cheatsheet</a>
		</div>
	</div>
</aside>`;
}

function renderRow({ number, href, title, line = "", meta, local = false }) {
	return `<div class="module-index-post"${local ? " data-gallery-local hidden" : ""}>
					<span class="module-index-number module-index-post__number">${number}</span>
					<div class="module-index-post__title"><a class="gallery-row" href="${escapeHtml(href)}">${escapeHtml(title)}</a>${line ? `<p class="gallery-row__uses">${escapeHtml(line)}</p>` : ""}</div>
					<div class="in-review-item__count"><span class="gallery-row__meta">${escapeHtml(meta)}</span></div>
				</div>`;
}

function renderSection(section, sectionIndex, rows) {
	return `<section class="module-index-section gallery-section" id="${section.id}" aria-labelledby="${section.id}-title">
			<div class="module-index-section-header">
				<div class="module-index-heading">
					<span class="module-index-number">${sectionIndex + 1}.</span>
					<h2 class="module-index-heading__title" id="${section.id}-title">${escapeHtml(section.title)}</h2>
				</div>
			</div>
			<div class="module-index-posts">
				${rows.join("\n")}
			</div>
		</section>`;
}

function renderSections() {
	const examples = renderSection(SECTIONS[0], 0, EXAMPLES.map((item, index) => renderRow({ ...item, number: `1.${index + 1}` })));
	const assets = ASSET_GROUPS.map((group, groupIndex) => renderSection(group, groupIndex + 1, group.items.map(([asset, title], index) => renderRow({
		number: `${groupIndex + 2}.${index + 1}`,
		href: `assets/${asset}`,
		title,
		meta: asset.startsWith("demos/") ? "collection" : asset,
	}))));
	return `${examples}
				<p class="gallery-part">Assets</p>
				${assets.join("\n")}`;
}

// A local example row appears only when the host serves its file (a VPK development host); file:// and production
// hosts never answer, so the row stays hidden there.
const LOCAL_ROWS_SCRIPT = `<script data-gallery-local-rows>
(() => {
	if (!/^https?:$/.test(location.protocol)) return;
	for (const row of document.querySelectorAll("[data-gallery-local]")) {
		const link = row.querySelector("a[href]");
		fetch(link.href, { method: "HEAD", cache: "no-store" }).then(response => { if (response.ok) row.hidden = false; }).catch(() => {});
	}
})();
</script>`;

export function buildIndexHtml() {
	return retrofitThemeRuntime(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>vpk-html · Gallery</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="vpk-html gallery: example documents built with the story layout, then the charts, diagrams and illustrations they draw from.">
<meta name="generator" content="vpk-html">
${buildFaviconLinkBlock()}
<style>
${buildSharedCssBlock()}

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
	font-family: "Geist Mono Numeric", var(--font-body);
	font-size: 15px;
	line-height: 1.4;
	margin: 0;
	min-height: 100vh;
}

a {
	color: inherit;
	text-decoration-line: none;
}

a:hover {
	color: var(--ink);
}

.container {
	margin: 0 auto;
	max-width: 1130px;
	width: 1130px;
}

.site-container {
	display: flex;
	margin-bottom: 20px;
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
	border-right: 1px solid var(--rule);
	display: flex;
	flex-direction: column;
	height: 100vh;
	max-height: 100vh;
	overflow-y: auto;
	padding: 40px;
}

.sidebar__brand {
	align-items: center;
	display: flex;
	gap: 14px;
	margin-bottom: 40px;
}

.sidebar__title {
	color: var(--ink);
	font-size: 15px;
	font-weight: 600;
	margin-bottom: 2px;
}

.sidebar__brand p {
	color: var(--muted-text);
	font-size: 13px;
	line-height: 1.35;
	margin: 0;
}

.sidebar__section {
	border-bottom: 1px solid var(--rule);
	margin-bottom: 18px;
	padding-bottom: 20px;
}

.sidebar-list {
	font-size: 15px;
}

.sidebar-list a {
	align-items: center;
	color: var(--ink);
	display: flex;
	font-weight: 600;
	padding: 7px 0;
	text-decoration-line: none;
}

.sidebar-list a:hover {
	color: var(--meta-text);
}

.sidebar-list span {
	color: var(--muted-text);
	display: inline-block;
	font-family: var(--font-mono);
	font-size: 13px;
	margin-right: 10px;
	min-width: 32px;
}

.sidebar__bottom-links {
	color: var(--subtlest-text);
	font-size: 14px;
	margin-top: auto;
}

.sidebar__bottom-links a {
	color: var(--subtlest-text);
	display: block;
	margin-bottom: 10px;
	text-decoration-line: none;
}

.sidebar__bottom-links a:hover {
	color: var(--meta-text);
}

.site-column-main {
	flex-basis: 800px;
	margin-left: auto;
	margin-right: 0;
	position: relative;
}

main {
	padding: 54px 0 70px;
}

.hero-intro {
	color: var(--muted-text);
	font-size: 15px;
	line-height: 1.5;
	margin: 0 0 50px;
	max-width: 540px;
}

.gallery-part {
	color: var(--muted-text);
	font-family: var(--font-mono);
	font-size: 11px;
	font-weight: 500;
	letter-spacing: .12em;
	line-height: 32px;
	margin: 48px 0 0;
	text-transform: uppercase;
}

.module-index__title {
	border-top: 0;
	color: var(--headline);
	font-family: var(--font-display);
	font-size: 36px;
	font-weight: 500;
	line-height: 1.2;
	margin: 0 0 30px;
	padding-top: 0;
}

.module-index-heading__title {
	color: var(--ink);
	font-size: 15px;
	font-weight: 600;
	line-height: 32px;
	margin: 0;
}

.module-index-post {
	border-top: 1px solid var(--rule);
}

.module-index-post:first-child {
	border-top: 0;
}

.module-index-post[hidden] {
	display: none;
}

.module-index-post:has(.gallery-row__uses) {
	align-items: baseline;
	padding-top: 6px;
}

.module-index-post__title {
	min-width: 0;
}

.gallery-row__uses {
	color: var(--muted-text);
	font-size: 13px;
	line-height: 1.45;
	margin: 2px 0 10px;
	max-width: 56ch;
}

.gallery-row__meta {
	color: var(--subtlest-text);
	font-family: var(--font-mono);
	font-size: 12px;
	white-space: nowrap;
}

.gallery-row {
	color: var(--ink);
	display: inline;
	text-decoration-line: underline;
	text-decoration-color: transparent;
	text-decoration-thickness: 1px;
	text-underline-offset: 4px;
}

.gallery-row:hover,
.gallery-row:focus-visible {
	text-decoration-color: currentColor;
}

.gallery-row:focus-visible {
	border-radius: 2px;
	box-shadow: 0 0 0 2px var(--focus-ring);
	outline: 0;
}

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
		border-bottom: 1px solid var(--rule);
		border-right: 0;
		height: auto;
		padding: 24px;
	}

	.sidebar-list {
		display: grid;
		gap: 2px 18px;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.site-column-main {
		margin: 10px;
		max-width: calc(100% - 20px);
		width: calc(100% - 20px);
	}

	main {
		padding-top: 20px;
	}

	.hero-intro {
		margin-left: 0;
	}
}

@media (max-width: 640px) {
	.sidebar-list {
		grid-template-columns: 1fr;
	}

	.module-index-post {
		align-items: flex-start;
	}
}
</style>
</head>
<body data-vpk-motion="document" data-vpk-chrome="catalog">
<div class="container">
	<div class="site-container">
		${renderSidebar()}
		<main class="site-column-main" aria-labelledby="gallery-title">
			<div class="module-index">
				<h1 class="module-index__title" id="gallery-title">Gallery</h1>
				<p class="hero-intro">Finished documents built with the vpk-html story layout, then the charts, diagrams and illustrations they draw from. Open an example to read it as Page, Slides, X Threads or Video. Open an asset to see a drawing that a story step can name as its figure.</p>
				<div class="gallery-contents" aria-label="Gallery groups">
				${renderSections()}
				</div>
			</div>
		</main>
	</div>
</div>
${LOCAL_ROWS_SCRIPT}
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
