import path from "node:path";
import { anatomyGlStyleTag } from "./anatomy-gl/inline.mjs";
import { hairlineStyleTag } from "./hairline/inline.mjs";
import {
	SHARED_CSS_END,
	SHARED_CSS_START,
	addLabeledMainLandmark,
	ensureFaviconLinks,
	wrapSharedCss,
} from "./shared.mjs";
import { buildChartInteractionScriptBlock } from "./chart-runtime.mjs";
import { retrofitDocumentNav } from "./docnav.mjs";
import { escapeRegExp } from "./runtime/blocks.mjs";

function replaceRange(source, start, end, replacement) {
	return `${source.slice(0, start)}${replacement}${source.slice(end)}`;
}

function findBlockEnd(source, openBraceIndex) {
	let depth = 0;
	for (let index = openBraceIndex; index < source.length; index++) {
		const char = source[index];
		if (char === "{") depth += 1;
		else if (char === "}") {
			depth -= 1;
			if (depth === 0) return index + 1;
		}
	}
	return -1;
}

function findSharedRange(html) {
	const marked = new RegExp(`${escapeRegExp(SHARED_CSS_START)}[\\s\\S]*?${escapeRegExp(SHARED_CSS_END)}`).exec(html);
	if (marked) {
		return { start: marked.index, end: marked.index + marked[0].length };
	}

	const rootMatches = [...html.matchAll(/\n[\t ]*:root\s*\{/g)];
	const root = rootMatches.find(match => html.slice(match.index, match.index + 180).includes("color-scheme: light dark"));
	if (!root) return null;

	const start = root.index + 1;
	const localRoot = rootMatches.find(match => match.index > start + 20 && !html.slice(match.index, match.index + 220).includes("color-scheme: light dark"));
	if (localRoot) {
		return { start, end: localRoot.index + 1 };
	}

	const reducedMotion = html.indexOf("@media (prefers-reduced-motion: reduce)", start);
	if (reducedMotion < 0) return null;
	const mediaOpen = html.indexOf("{", reducedMotion);
	if (mediaOpen < 0) return null;
	const mediaEnd = findBlockEnd(html, mediaOpen);
	if (mediaEnd < 0) return null;
	return { start, end: mediaEnd };
}

export function refreshSharedCss(html) {
	const range = findSharedRange(html);
	if (!range) return html;
	const shared = wrapSharedCss();
	return replaceRange(html, range.start, range.end, shared);
}

const MARKUP_ONLY = /<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi;
const CHART_ROOT = /<[a-z][\w-]*\b[^>]*\sdata-vpk-chart(?=[\s>=/])[^>]*>/i;

// True when the page's markup (not its CSS, scripts or comments) has a data-vpk-chart root.
export function hasChartRoot(html) {
	return CHART_ROOT.test(html.replace(MARKUP_ONLY, match => " ".repeat(match.length)));
}

// Where a missing runtime goes: after the figure that holds the first chart root, else before </main>, else before the
// last </body>. Offsets come from the masked copy, so a chart root or </figure> inside a script or comment is skipped.
function runtimeInsertionPoint(html) {
	const masked = html.replace(MARKUP_ONLY, match => " ".repeat(match.length));
	const root = CHART_ROOT.exec(masked);
	const figureEnd = masked.indexOf("</figure>", root.index);
	if (figureEnd >= 0) return { at: figureEnd + "</figure>".length, lead: "\n" };
	const mainEnd = masked.lastIndexOf("</main>");
	if (mainEnd >= 0) return { at: mainEnd, lead: "" };
	const bodyEnd = masked.lastIndexOf("</body>");
	return bodyEnd >= 0 ? { at: bodyEnd, lead: "" } : { at: html.length, lead: "\n" };
}

// Every page with a chart root carries the current runtime: an existing block is replaced in place, a missing one added.
export function refreshChartRuntime(html) {
	if (/<script\b[^>]*\bdata-vpk-chart-runtime\b/i.test(html)) {
		return html.replace(/<script\b[^>]*\bdata-vpk-chart-runtime\b[^>]*>[\s\S]*?<\/script>/gi, () => buildChartInteractionScriptBlock());
	}
	if (!hasChartRoot(html)) return html;
	const { at, lead } = runtimeInsertionPoint(html);
	const indent = lead ? (/\n([ \t]*)[^\n]*$/.exec(html.slice(0, at))?.[1] ?? "") : "";
	return `${html.slice(0, at)}${lead}${indent}${buildChartInteractionScriptBlock()}\n${html.slice(at)}`;
}

// data-vpk-motion goes on the page's own <body> tag only; a "<body>" written in a script or comment is not a tag.
function ensureBodyMotion(html) {
	const body = /<body\b[^>]*>/i.exec(html.replace(MARKUP_ONLY, match => " ".repeat(match.length)));
	if (!body || /\bdata-vpk-motion=/.test(html.slice(body.index, body.index + body[0].length))) return html;
	const tag = html.slice(body.index, body.index + body[0].length);
	return `${html.slice(0, body.index)}${tag.slice(0, -1)} data-vpk-motion="document">${html.slice(body.index + tag.length)}`;
}

function markLiteralDoubleBraces(html) {
	if (/data-vpk-literal-double-braces=["']true["']/.test(html)) return html;
	return html.replace(/<html\b([^>]*)>/i, '<html$1 data-vpk-literal-double-braces="true">');
}

function ensureFirstSvgLabel(html, label) {
	return html.replace(/<svg\b(?![^>]*\baria-(?:label|hidden|labelledby)=)([^>]*)>/i, `<svg aria-label="${label}"$1>`);
}

function normalizeDiagramPage(html, filePath) {
	if (!filePath.includes(`${path.sep}assets${path.sep}diagrams${path.sep}`)) return html;
	const name = path.basename(filePath, ".html").replace(/-/g, " ");
	let output = markLiteralDoubleBraces(html);
	output = addLabeledMainLandmark(output, "vpk-html diagram primitive");
	output = ensureFirstSvgLabel(output, `${name} diagram primitive`);
	return output;
}

// Pure: the shared-CSS, chart-runtime, favicon, docnav, and diagram-page refresh for one
// committed file. runtime/pipeline.mjs runs this as its `retrofit` step for demos, index,
// diagrams, and illustrations.
export function retrofitHtml(html, filePath) {
	let after = refreshSharedCss(html)
		.replace(/<style data-vpk-hairline-css>[\s\S]*?<\/style>/g, () => hairlineStyleTag())
		.replace(/<style data-vpk-anatomy-gl-css>[\s\S]*?<\/style>/g, () => anatomyGlStyleTag());
	after = refreshChartRuntime(after);
	after = ensureFaviconLinks(after);

	if (!filePath.includes(`${path.sep}assets${path.sep}diagrams${path.sep}`) && !filePath.includes(`${path.sep}assets${path.sep}illustrations${path.sep}`)) {
		after = retrofitDocumentNav(after);
	} else {
		after = ensureBodyMotion(after);
	}
	return normalizeDiagramPage(after, filePath);
}
