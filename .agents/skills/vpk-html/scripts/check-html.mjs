#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { collectFaviconIssues, cssVarName, loadTokens } from "./shared.mjs";
import { collectFigureEngineIssues } from "./figures/check-figures.mjs";
import { collectFontFaceIssues } from "./font-faces.mjs";
import { collectStoryExplainerIssues } from "./check-html-story.mjs";
import { collectSmilMotionIssues, listSmilElements, readSmilAttribute } from "./runtime/smil-starter.mjs";

// Timing and gating rules live with the starter; build.mjs and callers import them from here.
export { collectSmilMotionIssues };

const __filename = fileURLToPath(import.meta.url);

function collectMatches(regex, source) {
	const matches = [];
	let match;
	while ((match = regex.exec(source)) !== null) {
		matches.push(match[0]);
	}
	return matches;
}

export function collectColorTokenIssues(source) {
	if (/data-vpk-raw-colors-allowed=["']true["']/.test(source)) return [];

	const stripped = source
		// The vendored hairline engine's fade() mask (core/stage.ts) writes white gradient stops: mask luminance sets
		// the reflection's opacity, it is never paint, so the theme has nothing to map. Exempt that literal only, and
		// only inside the hairline runtime script (figure-engines.md § 10).
		.replace(/<script data-vpk-hairline-runtime>[\s\S]*?<\/script>/g, block => block.replaceAll('"stop-color":"#fff"', '"stop-color":"mask-white"'))
		// The vendored anatomy-figures bundle (anatomy-gl engine, figure-engines.md § 11) carries upstream's five built-in
		// theme tables as hex; the page never uses them, because the boot hands every figure the vpk token map. Exempt the
		// one runtime script, nothing else.
		.replace(/<script data-vpk-anatomy-gl-runtime>[\s\S]*?<\/script>/g, "<script data-vpk-anatomy-gl-runtime></script>")
		.replace(/<svg\b(?=[^>]*\bdata-vpk-external-asset\b)[\s\S]*?<\/svg>/gi, "<svg data-vpk-external-asset></svg>")
		.replace(/url\(["']?data:font\/(?:woff2|otf|ttf);base64,[^)]+?\)/g, "url(data:font/...,...)")
		.replace(/url\(["']?data:image\/[^)]+?\)/g, "url(data:image/...)")
		.replace(/\[[^\]]*(?:fill|stroke)=["']#[0-9A-Fa-f]{3,8}["'][^\]]*\]/g, "[svg-color-selector]")
		.replace(/\b(?:href|id|for|aria-controls|aria-labelledby)=["']#[^"']+["']/gi, "fragment-ref")
		.replace(/\b(?:PR|Pull Request)\s+#[0-9A-Fa-f]{3,8}\b/g, "issue-ref")
		.replace(/&#[0-9A-Fa-f]+;/g, "numeric-entity");

	const issues = [];
	const colorPattern = /#[0-9A-Fa-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\([^)]*\)/gi;
	const lines = stripped.split("\n");
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index];
		const matches = [...line.matchAll(colorPattern)]
			.map(match => match[0])
			.filter(match => !(line.includes("<") && /^#[0-9]{3,8}$/.test(match)));
		if (matches.length === 0) continue;

		const isTokenDeclaration = isAllowedTokenColorDeclaration(line);
		const isBrandOverrideFallback = /var\(--ds-brand-override,\s*#[0-9A-Fa-f]{3,8}\)/.test(line);
		const isAllowedGeneratedNoise = /sourceMappingURL=/.test(line);

		if (!isTokenDeclaration && !isBrandOverrideFallback && !isAllowedGeneratedNoise) {
			issues.push(`line ${index + 1}: ${[...new Set(matches)].join(", ")}`);
			if (issues.length >= 12) break;
		}
	}

	if (issues.length > 0) {
		return [`contains raw color literals outside the vpk semantic alias layer (${issues.join("; ")})`];
	}
	return [];
}

function normalizeColorDeclarationValue(value) {
	return value.trim().replace(/\s+/g, " ").toLowerCase();
}

// Token values that earlier releases shipped and later changed. Documents built before the change keep an
// inline copy of the shared token block, so they stay valid here; new builds always use references/tokens.json.
// B2 decision 16: light --muted-text moved from #706e6e (4.44:1 on --paper) to a value that clears AA.
// 2026-12-08: the heat ramp left the mid band so every label on it reaches 7:1 (references/quality-gates.md § Flat chart AAA).
const LEGACY_TOKEN_DECLARATIONS = {
	"--muted-text": ["#706e6e"],
	"--heat0": ["#303134"],
	"--heat1": ["#dddee1", "#4b4d51"],
	"--heat2": ["#8c8f97", "#63666b"],
	"--heat3": ["#6b6e76", "#96999e"],
	"--heat4": ["#505258", "#a9abaf"],
};

function buildAllowedTokenDeclarations() {
	const tokens = loadTokens();
	const declarations = new Map();
	for (const mode of ["semantic", "light", "dark"]) {
		for (const [key, value] of Object.entries(tokens[mode] ?? {})) {
			const cssName = key === "shadow" ? "--shadow" : cssVarName(key);
			if (!declarations.has(cssName)) declarations.set(cssName, new Set());
			declarations.get(cssName).add(normalizeColorDeclarationValue(value));
		}
	}
	for (const [cssName, values] of Object.entries(LEGACY_TOKEN_DECLARATIONS)) {
		if (!declarations.has(cssName)) declarations.set(cssName, new Set());
		for (const value of values) declarations.get(cssName).add(normalizeColorDeclarationValue(value));
	}
	return declarations;
}

let allowedTokenDeclarations;

function isAllowedTokenColorDeclaration(line) {
	const match = line.match(/^\s*(--[\w-]+)\s*:\s*([^;]+);/);
	if (!match) return false;
	allowedTokenDeclarations ??= buildAllowedTokenDeclarations();
	const allowedValues = allowedTokenDeclarations.get(match[1]);
	return allowedValues?.has(normalizeColorDeclarationValue(match[2])) ?? false;
}

// Exported read-only for iso/palette.test.mjs (ws3 S1c): the iso kit's tokens must be a subset.
export const ALLOWED_FIGURE_TOKENS = new Set([
	"--paper",
	"--paper-background",
	"--surface-raised",
	"--surface-overlay",
	"--surface-sunken",
	"--headline",
	"--body-text",
	"--ink",
	"--muted-text",
	"--subtlest-text",
	"--inverse-text",
	"--focal",
	"--ill-line",
	"--ill-tone1",
	"--ill-tone2",
	"--ill-tone3",
	"--ill-hatch",
	"--ill-ink50",
	"--ill-guide",
	"--ill-guide-dashed",
	"--ill-frame",
	"--ill-fill",
	"--ill-fill-alt",
	"--ill-accent",
	"--ill-accent-ink",
	"--rule",
	"--rule-strong",
	"--selected",
	"--heat0",
	"--heat1",
	"--heat2",
	"--heat3",
	"--heat4",
	"--code-surface",
	"--code-ink",
	"--code-inverse",
	"--math-highlight",
	"--success",
	"--success-tint",
	"--warning",
	"--warning-tint",
	"--danger",
	"--danger-tint",
	"--info",
	"--info-tint",
]);

export function isAllowedFigureColorValue(value) {
	const normalized = value.trim().replace(/\s+/g, " ");
	if (/^(none|transparent|currentColor|inherit)$/i.test(normalized)) return true;
	const token = normalized.match(/^var\((--[\w-]+)\)$/);
	if (token) return ALLOWED_FIGURE_TOKENS.has(token[1]);
	const mix = normalized.match(/^color-mix\(\s*in\s+srgb\s*,\s*var\((--[\w-]+)\)\s+[\d.]+%\s*,\s*(?:transparent|var\((--[\w-]+)\))\s*\)$/i);
	if (mix) {
		return ALLOWED_FIGURE_TOKENS.has(mix[1]) && (!mix[2] || ALLOWED_FIGURE_TOKENS.has(mix[2]));
	}
	return false;
}

function findLineNumber(source, index) {
	return source.slice(0, index).split("\n").length;
}

// ws3 S1b: `url(#id)` paint is legal for fill/stroke only when it names a <pattern> in the same
// SVG (hatching). Returns null when the value is not a url() paint, "" when it is legal, else the
// issue text.
const svgRoot = svg => svg.match(/^<svg\b[^>]*>/i)?.[0] ?? "";
const isIsoRoot = svg => /\sdata-vpk-iso[\s>=]/.test(svgRoot(svg));
// Spectrum rays (illustrations.md § rays): an iso root marked data-vpk-iso-spectrum may stroke these three tokens.
export const ISO_RAY_TOKENS = Object.freeze(["--ill-ray-r", "--ill-ray-g", "--ill-ray-b"]);
const RAY_PAINT = new RegExp(`^var\\((?:${ISO_RAY_TOKENS.join("|")})\\)$`);

function localPatternIds(svg) {
	const ids = new Set([...svg.matchAll(/<pattern\b[^>]*\bid=["']([^"']+)["']/gi)].map(match => match[1]));
	// Iso glow gradients (vpk-iso-<id>-glow-*) are local paint servers too; their stops are checked below.
	if (isIsoRoot(svg)) for (const match of svg.matchAll(/<(?:linearGradient|radialGradient)\b[^>]*\bid=["'](vpk-iso-[\w-]+-glow-[^"']*)["']/gi)) ids.add(match[1]);
	return ids;
}

function localPaintUrlIssue(property, value, patternIds) {
	const url = /^url\(\s*["']?#([^"')\s]+)["']?\s*\)$/i.exec(value.trim());
	if (!url || !/^(?:fill|stroke)$/i.test(property)) return null;
	return patternIds.has(url[1]) ? "" : `${property} references url(#${url[1]}) that is not a local <pattern>`;
}

function collectSvgColorIssues(svg, baseLine) {
	const issues = [];
	const patternIds = localPatternIds(svg);
	const spectrum = isIsoRoot(svg) && /\sdata-vpk-iso-spectrum[\s>=]/.test(svgRoot(svg));
	const check = (property, value, index, render) => {
		if (spectrum && RAY_PAINT.test(value.trim())) return;
		const urlIssue = localPaintUrlIssue(property, value, patternIds);
		if (urlIssue === "") return;
		if (urlIssue) issues.push(`line ${baseLine + findLineNumber(svg, index) - 1}: ${urlIssue}`);
		else if (!isAllowedFigureColorValue(value)) issues.push(`line ${baseLine + findLineNumber(svg, index) - 1}: ${render} must use grayscale figure tokens`);
	};
	const attrPattern = /\b(fill|stroke|stop-color|color)=["']([^"']+)["']/gi;
	let match;
	while ((match = attrPattern.exec(svg)) !== null) {
		if (match[1].toLowerCase() === "fill") {
			const tagStart = svg.lastIndexOf("<", match.index);
			const tag = tagStart >= 0 ? svg.slice(tagStart, match.index) : "";
			if (/^<\s*(?:animate|animateTransform|animateMotion|set)\b/i.test(tag)) continue;
		}
		check(match[1], match[2], match.index, `${match[1]}="${match[2]}"`);
	}

	const styleAttrPattern = /\bstyle=["']([^"']+)["']/gi;
	while ((match = styleAttrPattern.exec(svg)) !== null) {
		const style = match[1];
		for (const property of style.matchAll(/\b(fill|stroke|stop-color|color)\s*:\s*([^;]+)/gi)) {
			check(property[1], property[2], match.index, `${property[1]}:${property[2].trim()}`);
		}
	}

	const styleBlockPattern = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
	while ((match = styleBlockPattern.exec(svg)) !== null) {
		for (const property of match[1].matchAll(/\b(fill|stroke|stop-color|color)\s*:\s*([^;}]+)/gi)) {
			check(property[1], property[2], match.index, `${property[1]}:${property[2].trim()}`);
		}
	}
	return issues;
}

// Flat-look charts (references/charts.md § the chart look). In a chart (a data-vpk-chart root) the accent pair paints only the
// focal mark, and only when the chart is marked data-vpk-chart-look="flat": every accent-painted element (fill or stroke)
// carries data-vpk-focal, all with one value (one resting accent role; the hover highlight comes from the shared stylesheet,
// not the markup). A flat chart's faces are white or the lightest tones; a leader dot (a circle of r ≤ 2.5) is line work, not
// a face. A line (data-vpk-line) is never filled and never painted in a dark ink. A ramp chart (data-vpk-chart-ramp="heat")
// may also paint faces --heat0 to --heat4, outlines each ramp cell (data-vpk-cell), and never fills a face with the accent:
// its focal is an accent outline or label. A line is never dashed in a data chart. A flat diagram (data-vpk-diagram on a flat
// root, references/diagrams.md) has three allowances a data chart never gets: arrowheads (a <polygon data-vpk-arrowhead> of
// three points within 12 units), the filled dot of a start or end marker (a <circle data-vpk-terminal> of r ≤ 7), both filled
// with the part edge or, on the focal path, the accent; and one dash pattern shared by every dashed line (one second
// connector meaning). Other SVG is out of scope: an iso root has its own audit, and a story stage is a
// plain <svg> wrapping nested figures that keep their accent.
const ACCENT_PAINT = /var\(--ill-accent(?:-ink)?\)/;
export const FLAT_CHART_FACES = Object.freeze(["none", "transparent", "var(--paper)", "var(--surface-raised)", "var(--ill-tone1)", "var(--ill-tone2)", "var(--ill-fill-alt)", "var(--ill-accent)"]);
export const FLAT_CHART_RAMP = Object.freeze(["var(--heat0)", "var(--heat1)", "var(--heat2)", "var(--heat3)", "var(--heat4)"]);
// The ink a label printed on a ramp cell takes, by the cell's step, the same in both themes: the two quiet steps take the
// dark-on-light ink, the three strong steps --inverse-text; each pair clears 7:1 (references/charts.md § The chart look).
export const RAMP_LABEL_INK = Object.freeze({
	"var(--heat0)": Object.freeze(["var(--ill-line)", "var(--focal)"]),
	"var(--heat1)": Object.freeze(["var(--focal)"]),
	"var(--heat2)": Object.freeze(["var(--inverse-text)"]),
	"var(--heat3)": Object.freeze(["var(--inverse-text)"]),
	"var(--heat4)": Object.freeze(["var(--inverse-text)"]),
});
const PART_EDGE ="color-mix(in srgb, var(--ill-line) 60%, var(--paper))";
const DARK_LINE_INKS = new Set(["var(--focal)", "var(--ink)", "var(--ill-line)"]);
const FACE_TAGS = new Set(["rect", "circle", "ellipse", "polygon", "path"]);
const ARROWHEAD_SIZE = 12;
const TERMINAL_RADIUS = 7;
const hasHook = (attrs, hook) => new RegExp(`\\s${hook}(?=[\\s=/]|$)`).test(attrs);

// Why an arrowhead is not the one a flat diagram may draw, or null when it is.
function arrowheadIssue(name, attrs, fill, stroke) {
	if (name.toLowerCase() !== "polygon") return `<${name} data-vpk-arrowhead> is not a <polygon>; an arrowhead is a small filled triangle`;
	if (fill !== PART_EDGE && fill !== "var(--ill-accent)") return `<polygon data-vpk-arrowhead> fill="${fill}"; an arrowhead takes its connector's colour, the part edge (${PART_EDGE}) or, on the focal path, var(--ill-accent)`;
	if (stroke !== undefined && stroke !== "none") return `<polygon data-vpk-arrowhead> has a stroke; an arrowhead is a fill only`;
	const numbers = (/\spoints=["']([^"']*)["']/.exec(attrs)?.[1] ?? "").trim().split(/[\s,]+/).filter(Boolean).map(Number);
	const xs = numbers.filter((_, index) => index % 2 === 0);
	const ys = numbers.filter((_, index) => index % 2 === 1);
	if (numbers.length !== 6 || numbers.some(Number.isNaN)) return `<polygon data-vpk-arrowhead> has ${numbers.length / 2} points; an arrowhead is a triangle`;
	if (Math.max(...xs) - Math.min(...xs) > ARROWHEAD_SIZE || Math.max(...ys) - Math.min(...ys) > ARROWHEAD_SIZE) return `<polygon data-vpk-arrowhead> is larger than ${ARROWHEAD_SIZE} units; an arrowhead is a small head, not a face`;
	return null;
}

// Why a start or end marker's filled dot is not the one a flat diagram may draw, or null when it is.
function terminalIssue(name, attrs, fill) {
	if (name.toLowerCase() !== "circle") return `<${name} data-vpk-terminal> is not a <circle>; a start or end marker is a filled dot`;
	if (fill !== PART_EDGE && fill !== "var(--ill-accent)") return `<circle data-vpk-terminal> fill="${fill}"; a marker dot takes the connector colour, the part edge (${PART_EDGE}) or, on the focal path, var(--ill-accent)`;
	const r = Number(/\sr=["']([\d.]+)["']/.exec(attrs)?.[1]);
	if (!(r <= TERMINAL_RADIUS)) return `<circle data-vpk-terminal> r="${r}"; a marker dot is at most r ${TERMINAL_RADIUS}, not a face`;
	return null;
}

function collectChartLookIssues(svg, baseLine) {
	const root = svgRoot(svg);
	if (isIsoRoot(svg) || !/\sdata-vpk-chart[\s>=]/.test(root)) return [];
	const flat = /\sdata-vpk-chart-look=["']flat["']/.test(root);
	const ramp = flat && /\sdata-vpk-chart-ramp=["']heat["']/.test(root);
	const diagram = flat && /\sdata-vpk-diagram[\s>=]/.test(root);
	const issues = [];
	const roles = new Set();
	const dashes = new Set();
	const number = (attrs, key) => Number(new RegExp(`\\s${key}=["']([-\\d.]+)["']`).exec(attrs)?.[1]);
	const cells = ramp ? [...svg.matchAll(/<rect\b([^>]*)>/g)].filter(([, attrs]) => hasHook(attrs, "data-vpk-cell")).map(([, attrs]) => ({ box: ["x", "y", "width", "height"].map(key => number(attrs, key)), fill: /\sfill=["']([^"']+)["']/.exec(attrs)?.[1].trim() })).filter(cell => cell.box.every(Number.isFinite)) : [];
	for (const match of svg.matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
		const [, name, attrs] = match;
		if (/^(?:animate|animateTransform|animateMotion|set)$/i.test(name)) continue;
		const at = `line ${baseLine + findLineNumber(svg, match.index) - 1}`;
		const paints = [...attrs.matchAll(/\b(fill|stroke)=["']([^"']+)["']/gi), ...[...attrs.matchAll(/\bstyle=["']([^"']+)["']/gi)].flatMap(style => [...style[1].matchAll(/\b(fill|stroke)\s*:\s*([^;]+)/gi)])].map(([, property, value]) => [property.toLowerCase(), value.trim().replace(/\s+/g, " ")]);
		const fill = paints.filter(([property]) => property === "fill").at(-1)?.[1];
		const stroke = paints.filter(([property]) => property === "stroke").at(-1)?.[1];
		if (paints.some(([, value]) => ACCENT_PAINT.test(value))) {
			const role = /\sdata-vpk-focal=["']([^"']*)["']/.exec(attrs);
			if (!flat) issues.push(`${at}: --ill-accent in a chart paints only a flat chart's focal mark (data-vpk-chart-look="flat", data-vpk-focal)`);
			else if (!role) issues.push(`${at}: <${name}> paints the accent without data-vpk-focal; a flat chart's accent is its one focal role`);
			else roles.add(role[1]);
		}
		if (!flat) continue;
		if (hasHook(attrs, "data-vpk-arrowhead")) {
			const problem = diagram ? arrowheadIssue(name, attrs, fill, stroke) : `<${name} data-vpk-arrowhead> in a data chart; arrowheads are a diagram's (root data-vpk-diagram), a directed link in a chart ends in a leader dot`;
			if (problem) issues.push(`${at}: ${problem}`);
			continue;
		}
		if (hasHook(attrs, "data-vpk-terminal")) {
			const problem = diagram ? terminalIssue(name, attrs, fill) : `<${name} data-vpk-terminal> in a data chart; start and end markers are a diagram's (root data-vpk-diagram)`;
			if (problem) issues.push(`${at}: ${problem}`);
			continue;
		}
		if (hasHook(attrs, "data-vpk-line")) {
			if (fill !== undefined && fill !== "none" && fill !== "transparent") issues.push(`${at}: <${name} data-vpk-line> fill="${fill}"; a line is a stroke and is never filled (fill="none")`);
			if (DARK_LINE_INKS.has(stroke)) issues.push(`${at}: <${name} data-vpk-line> stroke="${stroke}" is a dark ink; a non-focal line is a grey hairline (${PART_EDGE})`);
			const dash = /\sstroke-dasharray=["']([^"']+)["']/.exec(attrs)?.[1].trim().replace(/[\s,]+/g, " ");
			if (dash && dash !== "none") {
				if (diagram) dashes.add(dash);
				else issues.push(`${at}: <${name} data-vpk-line> is dashed; a data chart tells lines apart by direct labels, never a dash code`);
			}
		}
		if (ramp && /\sdata-vpk-cell(?=[\s=/]|$)/.test(attrs) && (stroke === undefined || stroke === "none")) issues.push(`${at}: <${name} data-vpk-cell> has no outline; a ramp cell carries the hairline stroke`);
		if (ramp && name.toLowerCase() === "text") {
			// A label is on a cell when its anchor, lifted to the middle of an 11 px line, falls inside the cell's box.
			const [x, y] = [number(attrs, "x"), number(attrs, "y") - 4];
			const cell = cells.findLast(({ box: [left, top, width, height] }) => x >= left && x <= left + width && y >= top && y <= top + height);
			const inks = cell && RAMP_LABEL_INK[cell.fill];
			if (inks && !inks.includes(fill)) issues.push(`${at}: <text> on a ${cell.fill} cell has fill="${fill}"; a label on that step takes ${inks.join(" or ")}, the ink that reads at 7:1 on it in both themes`);
		}
		if (!FACE_TAGS.has(name.toLowerCase())) continue;
		if (fill === undefined) continue;
		if (ramp && ACCENT_PAINT.test(fill)) {
			issues.push(`${at}: <${name}> fill="${fill}" repaints a face in a ramp chart; there the tone is the data, so mark the focal with an accent outline or label`);
			continue;
		}
		if (FLAT_CHART_FACES.includes(fill) || (ramp && FLAT_CHART_RAMP.includes(fill))) continue;
		const r = Number(/\sr=["']([\d.]+)["']/.exec(attrs)?.[1]);
		if (name.toLowerCase() === "circle" && r <= 2.5) continue;
		if (FLAT_CHART_RAMP.includes(fill)) issues.push(`${at}: <${name}> fill="${fill}" is a ramp tone; a flat chart paints ramp faces only when its root says data-vpk-chart-ramp="heat"`);
		else issues.push(`${at}: <${name}> fill="${fill}" is a mid or dark face; a flat chart paints marks white or the lightest tones (${FLAT_CHART_FACES.slice(2, 6).join(", ")})`);
	}
	if (roles.size > 1) issues.push(`line ${baseLine}: flat chart has ${roles.size} resting accent roles (${[...roles].join(", ")}); keep one focal role`);
	if (dashes.size > 1) issues.push(`line ${baseLine}: flat diagram has ${dashes.size} dash patterns (${[...dashes].join("; ")}); one dashed connector meaning per diagram`);
	return issues;
}

const SMIL_PAINT_ATTRIBUTES = new Set(["fill", "stroke", "stop-color", "color", "flood-color", "lighting-color"]);

// SMIL paint animations (locked decision 2): every values item and from/to/by use grayscale figure tokens.
function collectSmilPaintIssues(svg, baseLine) {
	const issues = [];
	for (const element of listSmilElements(svg)) {
		const attributeName = readSmilAttribute(element.attrs, "attributeName")?.trim();
		if (!attributeName || !SMIL_PAINT_ATTRIBUTES.has(attributeName)) continue;
		const values = (readSmilAttribute(element.attrs, "values") ?? "").split(";").map(value => value.trim()).filter(Boolean);
		for (const name of ["from", "to", "by"]) {
			const value = readSmilAttribute(element.attrs, name);
			if (value !== null) values.push(value.trim());
		}
		for (const value of values) {
			if (!isAllowedFigureColorValue(value)) {
				issues.push(`line ${baseLine + findLineNumber(svg, element.index) - 1}: SMIL ${element.name} attributeName="${attributeName}" value "${value}" must use grayscale figure tokens`);
			}
		}
	}
	return issues;
}

function collectSvgFontIssues(svg, baseLine) {
	const issues = [];
	const pattern = /\bfont-family=["']([^"']+)["']|\bfont-family\s*:\s*([^;}"']+)/gi;
	let match;
	while ((match = pattern.exec(svg)) !== null) {
		const family = (match[1] ?? match[2] ?? "").trim();
		if (!/(Geist Mono|var\(--font-mono\)|var\(--font-numeric\)|Geist Mono Numeric)/i.test(family)) {
			issues.push(`line ${baseLine + findLineNumber(svg, match.index) - 1}: SVG font-family must resolve to Geist Mono, got "${family}"`);
		}
	}
	return issues;
}

function collectSvgStrokeWidthIssues(svg, baseLine) {
	const issues = [];
	const pattern = /\bstroke-width=["']?([^"'\s>]+)["']?|\bstroke-width\s*:\s*([^;}"']+)/gi;
	let match;
	while ((match = pattern.exec(svg)) !== null) {
		const raw = (match[1] ?? match[2] ?? "").trim();
		if (/^(?:var|calc)\(/i.test(raw)) continue;
		const value = Number(raw);
		if (!Number.isFinite(value) || value < 0.5 || value > 2.5) {
			issues.push(`line ${baseLine + findLineNumber(svg, match.index) - 1}: stroke-width "${raw}" must be numeric within 0.5-2.5`);
		}
	}
	return issues;
}

export function collectSvgGrammarIssues(source) {
	const issues = [];
	// SVG built at run time inside the vendored anatomy-gl runtime (shader-lit plates, soot gradients) is upstream's own
	// drawing, not authored markup; the grammar applies to the document's SVG, so that one script is skipped.
	source = source.replace(/<script data-vpk-anatomy-gl-runtime>[\s\S]*?<\/script>/g, "<script data-vpk-anatomy-gl-runtime></script>");
	const svgPattern = /<svg\b[\s\S]*?<\/svg>/gi;
	let match;
	while ((match = svgPattern.exec(source)) !== null) {
		const svg = match[0];
		const root = svg.match(/^<svg\b[^>]*>/i)?.[0] ?? "";
		if (/\bdata-vpk-external-asset\b/i.test(root)) continue;
		const baseLine = findLineNumber(source, match.index);

		// Iso glow (illustrations.md § glow): an iso root may carry gradients whose ids are all vpk-iso-<id>-glow-*; their stop
		// colours are still checked by collectSvgColorIssues. Filters and drop shadows stay banned everywhere.
		const gradientIds = [...svg.matchAll(/<(?:linearGradient|radialGradient)\b[^>]*\sid="([^"]*)"/gi)].map(m => m[1]);
		const gradientCount = (svg.match(/<(?:linearGradient|radialGradient)\b/gi) ?? []).length;
		const isoGlow = /\sdata-vpk-iso[\s>=]/.test(root) && gradientCount > 0 && gradientIds.length === gradientCount && gradientIds.every(id => /^vpk-iso-[\w-]+-glow-/.test(id));
		if (/<(?:filter|feDropShadow)\b|filter\s*=|drop-shadow\(/i.test(svg) || (!isoGlow && /<(?:linearGradient|radialGradient)\b/i.test(svg))) {
			issues.push(`line ${baseLine}: SVG must not use gradients, filters, or drop shadows`);
		}
		if (/var\(--(?:accent|link)[\w-]*\)/i.test(svg)) {
			issues.push(`line ${baseLine}: SVG must not use accent or link tokens`);
		}
		issues.push(...collectSvgColorIssues(svg, baseLine));
		issues.push(...collectSmilPaintIssues(svg, baseLine));
		issues.push(...collectChartLookIssues(svg, baseLine));
		issues.push(...collectSvgFontIssues(svg, baseLine));
		issues.push(...collectSvgStrokeWidthIssues(svg, baseLine));
		if (issues.length >= 12) return [`SVG grammar violations (${issues.slice(0, 12).join("; ")})`];
	}
	return issues.length > 0 ? [`SVG grammar violations (${issues.slice(0, 12).join("; ")})`] : [];
}

export function collectSelfReferentialCustomPropertyIssues(source) {
	const issues = [];
	const lines = source.split("\n");
	for (let index = 0; index < lines.length; index++) {
		const match = lines[index].match(/^\s*(--[\w-]+)\s*:\s*var\(\1\);\s*$/);
		if (!match) continue;
		issues.push(`line ${index + 1}: ${match[1]}`);
		if (issues.length >= 12) break;
	}

	if (issues.length > 0) {
		return [`contains self-referential custom properties that invalidate theme tokens (${issues.join("; ")})`];
	}
	return [];
}

function cssLengthToPx(value) {
	const normalized = value.trim().toLowerCase();
	if (normalized === "thin") return 1;
	if (normalized === "medium") return 3;
	if (normalized === "thick") return 5;
	const match = normalized.match(/^(-?\d*\.?\d+)(px|pt|rem|em|mm|cm|in)?$/);
	if (!match) return null;
	const numeric = Number(match[1]);
	if (!Number.isFinite(numeric)) return null;
	const unit = match[2] || "px";
	const multipliers = {
		px: 1,
		pt: 96 / 72,
		rem: 16,
		em: 16,
		mm: 96 / 25.4,
		cm: 96 / 2.54,
		in: 96,
	};
	return numeric * multipliers[unit];
}

function firstBorderWidthPx(value) {
	for (const part of value.trim().split(/\s+/)) {
		const px = cssLengthToPx(part);
		if (px !== null) return px;
	}
	return null;
}

function borderWidthSides(value) {
	const parts = value.trim().split(/\s+/).map(cssLengthToPx);
	if (parts.some(part => part === null)) return [];
	if (parts.length === 1) return [["left", parts[0]], ["right", parts[0]]];
	if (parts.length === 2) return [["left", parts[1]], ["right", parts[1]]];
	if (parts.length === 3) return [["left", parts[1]], ["right", parts[1]]];
	return [["left", parts[3]], ["right", parts[1]]];
}

function collectBorderStripeDeclarations(css, baseLine, label) {
	const issues = [];
	const pattern = /\b(border-(left|right)(?:-width)?|border-width)\s*:\s*([^;{}]+);/gi;
	let match;
	while ((match = pattern.exec(css)) !== null) {
		const property = match[1].toLowerCase();
		const line = baseLine + findLineNumber(css, match.index) - 1;
		const sides = property === "border-width"
			? borderWidthSides(match[3])
			: [[match[2].toLowerCase(), firstBorderWidthPx(match[3])]];
		for (const [side, width] of sides) {
			if (width === null || width <= 1.6) continue;
			issues.push(`${label} line ${line}: ${property} sets ${side} border to ${Number(width.toFixed(2))}px`);
			if (issues.length >= 12) return issues;
		}
	}
	return issues;
}

export function collectBorderStripeIssues(source) {
	const issues = [];
	const styleBlockPattern = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
	let match;
	while ((match = styleBlockPattern.exec(source)) !== null) {
		issues.push(...collectBorderStripeDeclarations(match[1], findLineNumber(source, match.index), "style block"));
		if (issues.length >= 12) break;
	}

	if (issues.length < 12) {
		const styleAttrPattern = /\bstyle=["']([^"']+)["']/gi;
		while ((match = styleAttrPattern.exec(source)) !== null) {
			issues.push(...collectBorderStripeDeclarations(match[1], findLineNumber(source, match.index), "style attribute"));
			if (issues.length >= 12) break;
		}
	}

	if (issues.length > 0) {
		return [`contains decorative side-border stripes over 1.6px (${issues.slice(0, 12).join("; ")})`];
	}
	return [];
}

function hasAttribute(tag, attribute) {
	return new RegExp(`\\s${attribute}(?:\\s*=|\\s|>)`, "i").test(tag);
}

export function validateHtmlString(html, label = "document") {
	const failures = [];

	if (/{{[^}]+}}/.test(html) && !/data-vpk-literal-double-braces="true"/.test(html)) {
		failures.push("contains unresolved {{...}} placeholder tokens");
	}

	const remotePatterns = [
		/<script\b[^>]*\bsrc=["']https?:\/\//gi,
		/<link\b[^>]*\bhref=["']https?:\/\//gi,
		/<(?:img|source|iframe|audio|video|object|embed)\b[^>]*(?:src|data|poster)=["']https?:\/\//gi,
		/url\(\s*["']?https?:\/\//gi,
		/@import\s+(?:url\()?["']?https?:\/\//gi,
	];
	for (const pattern of remotePatterns) {
		const matches = collectMatches(pattern, html);
		if (matches.length > 0) {
			failures.push(`contains remote runtime asset reference: ${matches[0]}`);
		}
	}

	if (!/@font-face[\s\S]+data:font\/(?:woff2|otf|ttf);base64,/.test(html)) {
		failures.push("does not embed local fonts as data URIs");
	}
	failures.push(...collectFontFaceIssues(html));

	if (/<link\b[^>]*rel=["'][^"']*stylesheet/i.test(html)) {
		failures.push("contains an external stylesheet link instead of inline CSS");
	}

	if (/<script\b[^>]*\bsrc=/i.test(html)) {
		failures.push("contains a non-inline script");
	}

	if (!/<style>[\s\S]*<\/style>/i.test(html)) {
		failures.push("does not contain inline CSS");
	}

	failures.push(...collectColorTokenIssues(html));
	failures.push(...collectSelfReferentialCustomPropertyIssues(html));
	failures.push(...collectBorderStripeIssues(html));
	failures.push(...collectFaviconIssues(html));
	failures.push(...collectSmilMotionIssues(html));
	failures.push(...collectSvgGrammarIssues(html));
	// Story explainers only (body data-vpk-layout="story"): rail-title, duplicate-id, straight-apostrophe, inline-script-syntax.
	failures.push(...collectStoryExplainerIssues(html));
	// Figure engines (ws4b, K6 row 5): engine record E1–E3 and anatomy hero H1–H8; inert without their markup.
	const figureIssues = collectFigureEngineIssues(html);
	failures.push(...figureIssues.failures);

	if (!/\[data-theme="dark"\]/.test(html) || !/color-scheme:\s*light dark/.test(html)) {
		failures.push("does not contain the dark-mode token block");
	}

	if (/data-vpk-toggle-allowed="true"/.test(html) && !/data-vpk-theme-toggle/.test(html)) {
		failures.push("allows theme toggle but does not render the toggle control");
	}

	const metadataComments = collectMatches(/<!--[\s\S]*?-->/g, html);
	for (const comment of metadataComments) {
		if (/\/Users\/|[A-Za-z]:\\/.test(comment)) {
			failures.push("metadata comment contains an absolute source path");
			break;
		}
	}

	const imageTags = collectMatches(/<img\b[^>]*>/gi, html);
	for (const tag of imageTags) {
		if (!hasAttribute(tag, "alt")) {
			failures.push(`image tag lacks alt text: ${tag}`);
			break;
		}
	}

	const svgTags = collectMatches(/<svg\b[^>]*>/gi, html);
	for (const tag of svgTags) {
		if (!hasAttribute(tag, "aria-label") && !hasAttribute(tag, "aria-hidden") && !hasAttribute(tag, "aria-labelledby")) {
			failures.push(`svg lacks accessible name or decorative marker: ${tag}`);
			break;
		}
	}

	const controlTags = collectMatches(/<(?:button|textarea|input)\b[^>]*>/gi, html);
	for (const tag of controlTags) {
		if (/<input\b/i.test(tag) && /type=["']hidden["']/i.test(tag)) continue;
		if (/<button\b/i.test(tag)) {
			const tagEnd = html.indexOf("</button>", html.indexOf(tag));
			const text = tagEnd >= 0 ? html.slice(html.indexOf(tag) + tag.length, tagEnd).trim() : "";
			if (!text && !hasAttribute(tag, "aria-label") && !hasAttribute(tag, "aria-labelledby")) {
				failures.push(`button lacks accessible name: ${tag}`);
				break;
			}
		}
	}

	if (!/<main\b/i.test(html)) {
		failures.push("does not contain a main landmark");
	}

	// Advisory only: warnings never change `ok` or the exit code.
	const warnings = [...figureIssues.warnings];

	return {
		ok: failures.length === 0,
		label,
		failures,
		warnings,
	};
}

export function validateHtmlFile(filePath) {
	const html = fs.readFileSync(filePath, "utf8");
	return validateHtmlString(html, filePath);
}

export function auditColorTokensFile(filePath) {
	const html = fs.readFileSync(filePath, "utf8");
	return {
		ok: collectColorTokenIssues(html).length === 0,
		label: filePath,
		failures: collectColorTokenIssues(html),
	};
}

async function main() {
	const files = process.argv.slice(2);
	if (files.length === 0) {
		console.error("Usage: check-html.mjs <file.html> [more.html]");
		process.exitCode = 1;
		return;
	}

	const results = files.map(file => validateHtmlFile(path.resolve(process.cwd(), file)));
	for (const result of results) {
		if (result.ok) {
			console.log(`ok ${result.label}`);
		} else {
			console.error(`not ok ${result.label}`);
			for (const failure of result.failures) {
				console.error(`- ${failure}`);
			}
		}
		for (const warning of result.warnings) console.warn(`warn ${warning}`);
	}

	if (results.some(result => !result.ok)) {
		process.exitCode = 1;
	}
}

if (process.argv[1] === __filename) {
	await main();
}
