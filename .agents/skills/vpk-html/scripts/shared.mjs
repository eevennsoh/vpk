import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildChartCssBlock } from "./chart-css.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT = path.resolve(__dirname, "..");
export const DIAGRAMS = path.join(ROOT, "assets", "diagrams");
export const ILLUSTRATIONS = path.join(ROOT, "assets", "illustrations");
export const DEMOS = path.join(ROOT, "assets", "demos");
export const FONTS_DIR = path.join(ROOT, "assets", "fonts");
export const TOKENS_FILE = path.join(ROOT, "references", "tokens.json");
export const STYLES_FILE = path.join(ROOT, "styles.css");
export const SHARED_CSS_START = "/* vpk-shared:start */";
export const SHARED_CSS_END = "/* vpk-shared:end */";

export const FONT_STACKS = {
	display: '"Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
	body: '"Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
	mono: '"Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace',
	numeric: '"Geist Mono Numeric", "Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace',
};

FONT_STACKS.sans = FONT_STACKS.body;

const FONT_METADATA = {
	otf: { format: "opentype", mime: "font/otf" },
	ttf: { format: "truetype", mime: "font/ttf" },
	woff2: { format: "woff2", mime: "font/woff2" },
};

export const FONT_FILES = [
	{ family: "Geist", file: "Geist[wght].woff2", weight: "100 900" },
	{ family: "Geist Mono", file: "GeistMono[wght].woff2", weight: "100 900" },
	{ family: "Geist Mono Numeric", file: "GeistMono[wght].woff2", weight: "100 900", unicodeRange: "U+0030-0039" },
].map(font => {
	const extension = path.extname(font.file).slice(1).toLowerCase();
	const metadata = FONT_METADATA[extension];
	if (!metadata) throw new Error(`Unsupported font type: ${font.file}`);
	return {
		style: "normal",
		...metadata,
		...font,
	};
});

const VPK_FAVICON_SVGS = {
	fallback: '<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="32" height="32" rx="8" fill="#121212"/><circle cx="11" cy="21" r="5" fill="white"/><circle cx="21" cy="21" r="5" fill="white"/><circle cx="11" cy="11" r="5" fill="white"/><circle cx="21" cy="11" r="5" fill="white"/></svg>',
	dark: '<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="9" cy="23" r="5" fill="#121212"/><circle cx="23" cy="23" r="5" fill="#121212"/><circle cx="9" cy="9" r="5" fill="#121212"/><circle cx="23" cy="9" r="5" fill="#121212"/></svg>',
	light: '<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="9" cy="23" r="5" fill="white" stroke="#121212" stroke-width="1.25"/><circle cx="23" cy="23" r="5" fill="white" stroke="#121212" stroke-width="1.25"/><circle cx="9" cy="9" r="5" fill="white" stroke="#121212" stroke-width="1.25"/><circle cx="23" cy="9" r="5" fill="white" stroke="#121212" stroke-width="1.25"/></svg>',
};

function svgDataUrl(svg) {
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function escapeRegExp(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const FAVICON_LINKS = [
	{ variant: "fallback", href: svgDataUrl(VPK_FAVICON_SVGS.fallback) },
	{ variant: "dark", href: svgDataUrl(VPK_FAVICON_SVGS.dark), media: "(prefers-color-scheme: light)" },
	{ variant: "light", href: svgDataUrl(VPK_FAVICON_SVGS.light), media: "(prefers-color-scheme: dark)" },
];

export function buildFaviconLinkBlock() {
	return FAVICON_LINKS.map(({ href, media }) => {
		const mediaAttribute = media ? ` media="${media}"` : "";
		return `<link rel="icon" type="image/svg+xml" sizes="any"${mediaAttribute} href="${href}">`;
	}).join("\n");
}

export function hasVpkFaviconLinks(html) {
	return FAVICON_LINKS.every(({ href, media }) => {
		const hrefPattern = escapeRegExp(href);
		const mediaPattern = media ? `(?=[^>]*\\bmedia=["']${escapeRegExp(media)}["'])` : "";
		const pattern = new RegExp(`<link\\b(?=[^>]*\\brel=["'][^"']*\\bicon\\b[^"']*["'])(?=[^>]*\\bhref=["']${hrefPattern}["'])${mediaPattern}[^>]*>`, "i");
		return pattern.test(html);
	});
}

export function collectFaviconIssues(html) {
	if (!/<meta\s+name=["']generator["']\s+content=["']vpk-html["']/i.test(html)) {
		return [];
	}
	if (hasVpkFaviconLinks(html)) {
		return [];
	}
	return ["missing vpk favicon link set"];
}

export function ensureFaviconLinks(html) {
	if (hasVpkFaviconLinks(html)) {
		return html;
	}

	const faviconBlock = buildFaviconLinkBlock();
	const generatorMeta = /(<meta\s+name=["']generator["']\s+content=["']vpk-html["']\s*\/?>\s*)/i;
	if (generatorMeta.test(html)) {
		return html.replace(generatorMeta, `$1\n${faviconBlock}\n`);
	}

	const viewportMeta = /(<meta\s+name=["']viewport["'][^>]*>\s*)/i;
	if (viewportMeta.test(html)) {
		return html.replace(viewportMeta, `$1\n${faviconBlock}\n`);
	}

	return html.replace(/(<style\b)/i, `${faviconBlock}\n$1`);
}

const TOKEN_ORDER = [
	"paper",
	"paperBackground",
	"surfaceRaised",
	"surfaceOverlay",
	"surfaceSunken",
	"headline",
	"bodyText",
	"ink",
	"mutedText",
	"subtlestText",
	"inverseText",
	"accent",
	"accentSoft",
	"accentSoftStrong",
	"focal",
	"illLine",
	"illTone1",
	"illTone2",
	"illTone3",
	"illHatch",
	"illInk50",
	"illGuide",
	"illGuideDashed",
	"illFrame",
	"illFill",
	"illFillAlt",
	"rule",
	"ruleStrong",
	"tableHeader",
	"chipBorder",
	"chipText",
	"chipSelected",
	"pillBorder",
	"pillFill",
	"pillFillHover",
	"searchBorder",
	"searchFocus",
	"metaText",
	"reviewMeta",
	"heat0",
	"heat1",
	"heat2",
	"heat3",
	"heat4",
	"link",
	"linkPressed",
	"selected",
	"accentLime",
	"accentPurple",
	"accentSaffron",
	"accentOrange",
	"accentNavy",
	"accentGreen",
	"accentRed",
	"collectionSoftware",
	"collectionProduct",
	"collectionService",
	"focusRing",
	"codeSurface",
	"codeInk",
	"codeInverse",
	"syntaxKeyword",
	"syntaxIdentifier",
	"syntaxString",
	"syntaxComment",
	"syntaxLiteral",
	"mathHighlight",
	"success",
	"successTint",
	"warning",
	"warningTint",
	"danger",
	"dangerTint",
	"info",
	"infoTint",
	"diffAddText",
	"diffDelText",
	"diffAddTint",
	"diffDelTint",
];

const ROOT_BLOCK = /:root\s*\{([^}]*)\}/s;
const DARK_BLOCK = /\[data-theme=["']dark["']\]\s*\{([^}]*)\}/s;
const CSS_VAR = /(--[\w-]+)\s*:\s*([^;]+);/g;

export function cssVarName(key) {
	return `--${key.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`)}`;
}

function readJson(filePath) {
	return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeCss(css) {
	return css.trim().replace(/\r\n/g, "\n");
}

function pushThemeAliases(lines) {
	lines.push(`\t--font-display: ${FONT_STACKS.display};`);
	lines.push(`\t--font-body: ${FONT_STACKS.body};`);
	lines.push(`\t--font-mono: ${FONT_STACKS.mono};`);
	lines.push(`\t--font-numeric: ${FONT_STACKS.numeric};`);
	lines.push("\t--font-sans: var(--font-body);");
	lines.push("\t--brand: var(--accent);");
	lines.push("\t--primary: var(--accent);");
	lines.push("\t--accent-primary: var(--accent);");
	lines.push("\t--ease-out: cubic-bezier(0.16,1,0.3,1);");
	lines.push("\t--ease-in-out: cubic-bezier(0.65,0,0.35,1);");
	lines.push("\t--vpk-dur-fast: 140ms;");
	lines.push("\t--vpk-dur-enter: 140ms;");
	lines.push("\t--vpk-dur-slide-out: 120ms;");
	lines.push("\t--vpk-stagger: 20ms;");
	lines.push("\t--vpk-chart-draw-duration: 640ms;");
	lines.push("\t--vpk-chart-grow-duration: 520ms;");
	lines.push("\t--vpk-chart-pulse-duration: 900ms;");
	lines.push("\t--vpk-enter-y: 8px;");
	lines.push("\t--vpk-enter-blur: 2px;");
	lines.push("\t--collection-accent-software: var(--collection-software);");
	lines.push("\t--collection-accent-product: var(--collection-product);");
	lines.push("\t--collection-accent-service: var(--collection-service);");
	lines.push("\t--paper-rule: var(--rule);");
	lines.push("\t--page-max-width: 210mm;");
	lines.push("\t--page-pad-x: 22mm;");
	lines.push("\t--page-pad-y: 20mm;");
	lines.push("\t--page-pad-x-compact: clamp(18px, 5vw, 32px);");
	lines.push("\t--page-pad-y-compact: clamp(24px, 6vw, 40px);");
}

export function buildMotionCssBlock() {
	return `/* vpk motion system */
@keyframes vpk-enter {
\tfrom {
\t\topacity: 0;
\t\ttransform: translateY(var(--vpk-enter-y));
\t}
\tto {
\t\topacity: 1;
\t\ttransform: translateY(0);
\t}
}

/* Page text blurs into focus as it enters (the house-catalogue reference video), 2px (--vpk-enter-blur) over the enter
   duration. A separate animation with backwards fill, on text blocks only (never a figure or its SVG): once it ends no filter
   remains, so nothing stays a composited layer. Only under prefers-reduced-motion: no-preference; print sets animation: none. */
@keyframes vpk-focus {
\tfrom {
\t\tfilter: blur(var(--vpk-enter-blur));
\t}
}

@keyframes vpk-chart-draw {
\tfrom { stroke-dashoffset: var(--vpk-draw-length, 1); }
\tto { stroke-dashoffset: 0; }
}

@keyframes vpk-chart-grow {
\tfrom {
\t\topacity: 0;
\t\ttransform: scaleY(0);
\t}
\tto {
\t\topacity: 1;
\t\ttransform: scaleY(1);
\t}
}

@keyframes vpk-chart-reveal {
\tfrom {
\t\topacity: 0;
\t\ttransform: translateY(4px);
\t}
\tto {
\t\topacity: 1;
\t\ttransform: translateY(0);
\t}
}

@keyframes vpk-chart-focal-pulse {
\t0%, 100% {
\t\topacity: 1;
\t\ttransform: scale(1);
\t}
\t50% {
\t\topacity: .72;
\t\ttransform: scale(1.08);
\t}
}

body[data-vpk-motion] main > * {
\tanimation: vpk-enter var(--vpk-dur-enter) var(--ease-out) both;
}

@media (prefers-reduced-motion: no-preference) {
\tbody[data-vpk-motion] main > :is(h1, h2, h3, p, header, hgroup) {
\t\tanimation: vpk-enter var(--vpk-dur-enter) var(--ease-out) both, vpk-focus var(--vpk-dur-enter) var(--ease-out) backwards;
\t}
}

body[data-vpk-motion] main > *:nth-child(1) { animation-delay: 0ms; }
body[data-vpk-motion] main > *:nth-child(2) { animation-delay: calc(var(--vpk-stagger) * 1); }
body[data-vpk-motion] main > *:nth-child(3) { animation-delay: calc(var(--vpk-stagger) * 2); }
body[data-vpk-motion] main > *:nth-child(4) { animation-delay: calc(var(--vpk-stagger) * 3); }
body[data-vpk-motion] main > *:nth-child(5) { animation-delay: calc(var(--vpk-stagger) * 4); }
body[data-vpk-motion] main > *:nth-child(n + 6) { animation-delay: calc(var(--vpk-stagger) * 5); }

/* Scroll-driven section reveal. Not under prefers-reduced-motion: reduce, where a section would stay
   faint until it scrolled into view (B2 decision 14); there the time-based vpk-enter above still lands. */
@media (prefers-reduced-motion: no-preference) {
\t@supports (animation-timeline: view()) {
\t\tbody[data-vpk-motion="document"] main section {
\t\t\tanimation-name: vpk-enter;
\t\t\tanimation-duration: var(--vpk-dur-enter);
\t\t\tanimation-fill-mode: both;
\t\t\tanimation-timing-function: var(--ease-out);
\t\t\tanimation-timeline: view();
\t\t\tanimation-range: entry 0% entry 40%;
\t\t}
\t}
}

${buildChartCssBlock()}

a,
button,
summary,
[role="button"] {
\ttransition:
\t\tbackground-color var(--vpk-dur-fast) var(--ease-out),
\t\tborder-color var(--vpk-dur-fast) var(--ease-out),
\t\tbox-shadow var(--vpk-dur-fast) var(--ease-out),
\t\tcolor var(--vpk-dur-fast) var(--ease-out),
\t\topacity var(--vpk-dur-fast) var(--ease-out),
\t\ttext-decoration-color var(--vpk-dur-fast) var(--ease-out),
\t\ttransform var(--vpk-dur-fast) var(--ease-out);
}

button:active,
[role="button"]:active {
\ttransform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
\t:root {
\t\t--vpk-enter-y: 0px;
\t\t--vpk-enter-blur: 0px;
\t\t--vpk-stagger: 0ms;
\t}

\tbody[data-vpk-motion] *,
\tbody[data-vpk-motion] *::before,
\tbody[data-vpk-motion] *::after {
\t\tanimation-duration: 200ms !important;
\t\ttransition-duration: 200ms !important;
\t}

\t.vpk-chart-draw {
\t\tstroke-dashoffset: 0 !important;
\t}

\t.vpk-chart-grow {
\t\topacity: 1 !important;
\t\ttransform: scaleY(1) !important;
\t}

\t.vpk-chart-reveal {
\t\topacity: 1 !important;
\t\ttransform: translateY(0) !important;
\t}

\t.vpk-chart-focal-pulse {
\t\topacity: 1 !important;
\t\ttransform: scale(1) !important;
\t}
}

@media print {
\t*,
\t*::before,
\t*::after {
\t\tanimation: none !important;
\t\ttransition: none !important;
\t\ttransform: none !important;
\t\topacity: 1 !important;
\t}

\t.vpk-chart-draw {
\t\tstroke-dashoffset: 0 !important;
\t}
}`;
}

export function buildAlgebricaComponentCssBlock() {
	return `/* algebrica component vocabulary */
.eyebrow {
\tcolor: var(--muted-text);
\tfont-family: var(--font-mono);
\tfont-size: 12px;
\tfont-weight: 600;
\tletter-spacing: 2px;
\tline-height: 1.4;
\tmargin-bottom: 40px;
\ttext-transform: uppercase;
}

a,
a:visited {
\tcolor: var(--link);
\ttext-decoration-line: none;
\ttext-decoration-color: transparent;
\ttext-decoration-thickness: 1px;
\ttext-underline-offset: 4px;
}

a:hover {
\tcolor: var(--ink);
}

article a,
.module-index-post__title a {
\tcolor: var(--link);
\ttext-decoration-line: underline;
\ttext-decoration-color: transparent;
\ttext-decoration-thickness: 1px;
\ttext-underline-offset: 4px;
}

article a:hover,
.module-index-post__title a:hover {
\tcolor: var(--ink);
\ttext-decoration-color: currentColor;
}

article a:focus-visible,
.module-index-post__title a:focus-visible {
\ttext-decoration-color: currentColor;
}

.eyebrow a,
.sidebar-list a,
.sidebar__bottom-links a,
.docnav-controls a,
.docnav-controls button,
footer a {
\ttext-decoration-line: none;
}

.eyebrow a:hover,
.sidebar-list a:hover,
.sidebar__bottom-links a:hover,
.docnav-controls a:hover,
.docnav-controls button:hover,
footer a:hover {
\tcolor: var(--muted-text);
}

a:focus-visible,
button:focus-visible,
[role="button"]:focus-visible {
\tborder-radius: 2px;
\tbox-shadow: 0 0 0 2px var(--focus-ring);
\toutline: 0;
}

table {
\tborder: 1px solid var(--rule);
\tborder-collapse: collapse;
\tborder-radius: 0;
\tbox-shadow: none;
\tfont-family: var(--font-body);
\tfont-size: 12px;
\tmargin: 0 auto 30px;
\twidth: auto;
}

th,
td {
\tborder: 1px solid var(--rule);
\tpadding: 8px 12px;
\ttext-align: center;
\tvertical-align: middle;
\twhite-space: nowrap;
}

th {
\tbackground: var(--table-header);
\tfont-weight: 500;
}

figure {
\talign-items: center;
\tdisplay: flex;
\tflex-direction: column;
\tjustify-content: center;
\tmargin: 0 0 30px;
\ttext-align: center;
}

figure > svg {
\tdisplay: block;
\theight: auto;
\tmax-width: 100%;
}

figcaption {
\tcolor: var(--muted-text);
\tfont-size: 13px;
\tline-height: 1.4;
\tmargin-top: 12px;
\tmax-width: 62ch;
\ttext-align: center;
}

.module-index__title {
\tborder-top: 1px solid var(--rule-strong);
\tcolor: var(--headline);
\tfont-family: var(--font-display);
\tfont-size: 36px;
\tfont-weight: 500;
\tline-height: 1.2;
\tmargin-bottom: 30px;
\tpadding-top: 40px;
}

.module-index-section {
\tmargin-bottom: 50px;
}

.module-index-section:last-child {
\tmargin-bottom: 0;
}

.module-index-section-header {
\theight: 32px;
\tline-height: 32px;
}

.module-index-heading {
\talign-items: baseline;
\tdisplay: flex;
\tfont-size: 15px;
\tfont-weight: 600;
\tgap: 5px;
\tpadding-bottom: 6px;
}

.module-index-number {
\tcolor: var(--muted-text);
\tflex: 0 0 52px;
\tfont-variant-numeric: tabular-nums;
\twidth: 52px;
}

.module-index-posts {
\tdisplay: flex;
\tflex-direction: column;
\tgap: 5px;
}

.module-index-post {
\talign-items: center;
\tdisplay: flex;
\tfont-size: 15px;
\tgap: 5px;
\tmin-height: 32px;
}

.module-index-post__number {
\tfont-size: 13px;
}

.module-index-post__title {
\tflex: 1 1 auto;
\tmin-width: 0;
}

.in-review-item__count {
\talign-items: center;
\tcolor: var(--meta-text);
\tdisplay: flex;
\tflex: 0 0 auto;
\tfont-size: 13px;
\tgap: 20px;
\tline-height: 1.35;
\twhite-space: nowrap;
}

button {
\talign-items: center;
\tbackground: transparent;
\tborder: 2px solid var(--pill-border);
\tborder-radius: 24px;
\tcolor: var(--muted-text);
\tdisplay: inline-flex;
\tfont-family: var(--font-body);
\tfont-size: 13px;
\tfont-weight: 500;
\theight: 34px;
\tjustify-content: center;
\tpadding: 0 14px;
\ttransition:
\t\tbackground-color var(--vpk-dur-fast) var(--ease-out),
\t\topacity var(--vpk-dur-fast) var(--ease-out);
}`;
}

export function buildResponsiveCssBlock() {
	return `/* vpk compact page tier */
@media screen and (max-width: 840px) {
\thtml {
\t\tbackground: var(--paper-background);
\t}

\t/* The html prefix keeps these above a page's own body[attr] rules (the story's overflow-x: clip). */
\thtml body:not([data-vpk-chrome]) {
\t\tmax-width: 100% !important;
\t\tmin-width: 0 !important;
\t\toverflow-x: hidden;
\t\tpadding: var(--page-pad-y-compact) var(--page-pad-x-compact) !important;
\t\twidth: 100% !important;
\t}

\tmain,
\t.page,
\t.sheet,
\t.doc-page,
\t.document-page {
\t\tmax-width: 100% !important;
\t\tmin-width: 0 !important;
\t}

\thtml body:not([data-vpk-chrome]) .page,
\thtml body:not([data-vpk-chrome]) .sheet,
\thtml body:not([data-vpk-chrome]) .doc-page,
\thtml body:not([data-vpk-chrome]) .document-page {
\t\tpadding-left: var(--page-pad-x-compact) !important;
\t\tpadding-right: var(--page-pad-x-compact) !important;
\t}

\timg,
\tsvg,
\tcanvas,
\tvideo,
\tpre,
\ttable {
\t\tmax-width: 100%;
\t}

\tpre,
\tcode {
\t\toverflow-wrap: anywhere;
\t}
}`;
}

export function buildThemeToggleCssBlock() {
	return `/* vpk theme toggle */
.vpk-theme-toggle {
\talign-items: center;
\tbackdrop-filter: blur(10px);
\tbackground: color-mix(in srgb, var(--paper) 88%, transparent);
\tborder: 1px solid var(--rule);
\tborder-radius: 999px;
\tbottom: 18px;
\tbox-shadow: var(--shadow);
\tcolor: var(--ink);
\tcursor: pointer;
\tdisplay: inline-flex;
\tfont-family: var(--font-mono);
\tfont-size: 12px;
\tfont-weight: 500;
\tgap: 6px;
\theight: 34px;
\tleft: 18px;
\tletter-spacing: 0;
\tline-height: 1;
\tpadding: 0 10px;
\tposition: fixed;
\tz-index: 60;
}

.vpk-theme-toggle:hover,
.vpk-theme-toggle:focus-visible {
\tborder-color: var(--focus-ring);
\tcolor: var(--ink);
}

.vpk-theme-toggle__state {
\tcolor: var(--muted-text);
\tfont-variant-numeric: tabular-nums;
}

@media print {
\t.vpk-theme-toggle {
\t\tdisplay: none !important;
\t}
}`;
}

function listHtmlFiles(directory) {
	if (!fs.existsSync(directory)) return [];
	return fs.readdirSync(directory)
		.filter(name => name.endsWith(".html"))
		.map(name => path.join(directory, name));
}

function collectBlockVars(source, blockPattern) {
	const block = blockPattern.exec(source)?.[1];
	if (!block) return null;

	const vars = new Map();
	for (const match of block.matchAll(CSS_VAR)) {
		if (!vars.has(match[1])) vars.set(match[1], match[2].trim());
	}
	return vars;
}

function collectStyleVars(source) {
	return {
		root: collectBlockVars(source, ROOT_BLOCK),
		dark: collectBlockVars(source, DARK_BLOCK),
	};
}

function compareStyleVars(filePath, expected, actual) {
	const issues = [];
	for (const mode of ["root", "dark"]) {
		const expectedVars = expected[mode];
		const actualVars = actual[mode];
		if (!expectedVars || !actualVars) {
			issues.push(`${path.relative(ROOT, filePath)} missing ${mode === "root" ? ":root" : "[data-theme=\"dark\"]"} token block`);
			continue;
		}
		for (const [name, expectedValue] of expectedVars) {
			const actualValue = actualVars.get(name);
			if (actualValue !== undefined && actualValue.toLowerCase() !== expectedValue.toLowerCase()) {
				issues.push(`${path.relative(ROOT, filePath)}: ${name} expected ${expectedValue}, got ${actualValue}`);
			}
		}
	}
	return issues;
}

export function loadTokens() {
	return readJson(TOKENS_FILE);
}

export function buildStylesCssFromTokens(tokens = loadTokens()) {
	const lines = [":root {", "\tcolor-scheme: light dark;"];
	for (const key of TOKEN_ORDER) {
		if (!tokens.semantic[key]) throw new Error(`Missing semantic token: ${key}`);
		lines.push(`\t${cssVarName(key)}: ${tokens.semantic[key]};`);
	}
	pushThemeAliases(lines);
	lines.push(`\t--shadow: ${tokens.semantic.shadow};`);
	lines.push("}", "");
	lines.push('[data-theme="dark"] {');
	for (const key of TOKEN_ORDER) {
		if (!tokens.dark[key]) throw new Error(`Missing dark token: ${key}`);
		lines.push(`\t${cssVarName(key)}: ${tokens.dark[key]};`);
	}
	pushThemeAliases(lines);
	lines.push(`\t--shadow: ${tokens.dark.shadow};`);
	lines.push("}", "");
	lines.push("@media (prefers-reduced-motion: reduce) {");
	lines.push("\t*,");
	lines.push("\t*::before,");
	lines.push("\t*::after {");
	lines.push("\t\tanimation-duration: 0.001ms !important;");
	lines.push("\t\tscroll-behavior: auto !important;");
	lines.push("\t\ttransition-duration: 0.001ms !important;");
	lines.push("\t}");
	lines.push("}");
	lines.push("");
	lines.push(buildMotionCssBlock());
	lines.push("");
	lines.push(buildAlgebricaComponentCssBlock());
	lines.push("");
	lines.push(buildResponsiveCssBlock());
	lines.push("");
	lines.push(buildThemeToggleCssBlock());
	return `${lines.join("\n")}\n`;
}

export function readStylesCss() {
	if (!fs.existsSync(STYLES_FILE)) {
		throw new Error(`Styles file not found: ${STYLES_FILE}`);
	}
	return fs.readFileSync(STYLES_FILE, "utf8").trim();
}

export function wrapSharedCss(css = readStylesCss()) {
	if (css.includes(SHARED_CSS_START) && css.includes(SHARED_CSS_END)) return css;
	return `${SHARED_CSS_START}\n${css.trim()}\n${SHARED_CSS_END}`;
}

export function checkStyleSource() {
	const expected = normalizeCss(buildStylesCssFromTokens());
	const actual = normalizeCss(readStylesCss());
	if (actual === expected) return [];
	return [
		"styles.css does not match references/tokens.json",
		"run: node .agents/skills/vpk-html/scripts/build.mjs --write-styles",
	];
}

export function writeStylesCssFromTokens() {
	fs.writeFileSync(STYLES_FILE, buildStylesCssFromTokens(), "utf8");
}

export function checkStyleConsumers() {
	const sharedCss = readStylesCss();
	const expected = collectStyleVars(sharedCss);
	const files = [
		...listHtmlFiles(DIAGRAMS),
		...listHtmlFiles(ILLUSTRATIONS),
		...listHtmlFiles(DEMOS),
	];
	const drift = [];
	for (const filePath of files) {
		const content = fs.readFileSync(filePath, "utf8");
		drift.push(...compareStyleVars(filePath, expected, collectStyleVars(content)));
	}
	return drift;
}

export function inlineFont(fileName, mime = "font/woff2") {
	const filePath = path.join(FONTS_DIR, fileName);
	if (!fs.existsSync(filePath)) {
		throw new Error(`Font file not found: ${filePath}`);
	}
	return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

export function buildFontFaceBlock() {
	return FONT_FILES.map(({ family, file, format, mime, weight, style, unicodeRange }) => {
		const unicodeRangeRule = unicodeRange ? `\n\tunicode-range: ${unicodeRange};` : "";
		return `@font-face {
\tfont-family: "${family}";
\tsrc: url("${inlineFont(file, mime)}") format("${format}");
\tfont-weight: ${weight};
\tfont-style: ${style};
\tfont-display: swap;
${unicodeRangeRule}}`;
	}).join("\n");
}

export function buildSharedCssBlock() {
	return `${buildFontFaceBlock()}\n${wrapSharedCss()}`;
}

// Wrap the body's visible content in a <main> landmark, closing before any
// trailing <script> (or </body> when there is none). Idempotent. Slice-based
// placement (see scripts/build.test.js).
export function addMainLandmark(text) {
	if (/<main\b/i.test(text)) return text;
	const bodyOpenMatch = /<body([^>]*)>/i.exec(text);
	if (!bodyOpenMatch) return text;
	const bodyOpenEnd = bodyOpenMatch.index + bodyOpenMatch[0].length;
	const bodyTail = text.slice(bodyOpenEnd);
	const bodyCloseMatch = /<\/body>/i.exec(bodyTail);
	if (!bodyCloseMatch) return text;
	const bodyContent = bodyTail.slice(0, bodyCloseMatch.index);
	const bodyScriptMatch = /<script\b/i.exec(bodyContent);
	const mainCloseOffset = bodyOpenEnd + (bodyScriptMatch ? bodyScriptMatch.index : bodyCloseMatch.index);
	return `${text.slice(0, bodyOpenEnd)}\n<main>${text.slice(bodyOpenEnd, mainCloseOffset)}\n</main>${text.slice(mainCloseOffset)}`;
}

// Regex two-step landmark with an aria-label, used by the curated + upstream demo
// families. Distinct whitespace handling from addMainLandmark — kept separate so
// each family's output stays byte-for-byte stable. Idempotent.
export function addLabeledMainLandmark(html, label) {
	if (/<main\b/i.test(html)) return html;
	return html
		.replace(/<body([^>]*)>/i, `<body$1>\n<main aria-label="${label}">`)
		.replace(/(\s*)(<script\b|<\/body>)/i, `\n</main>$1$2`);
}
