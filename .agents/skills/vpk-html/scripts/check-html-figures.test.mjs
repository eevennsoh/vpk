// check-html figure-paint rules owned by ws3 (S1, integration §3 check-html item 2; R15 keeps the
// SMIL paint collector ws0's): url(#id) paint is legal only for a <pattern> in the same SVG, and SMIL
// paint values are token-checked. Kept out of the shared build.test.js.
import assert from "node:assert/strict";
import test from "node:test";
import { ALLOWED_FIGURE_TOKENS, collectColorTokenIssues, collectSvgGrammarIssues, isAllowedFigureColorValue, validateHtmlString } from "./check-html.mjs";

const svg = body => `<svg viewBox="0 0 10 10" aria-label="x" fill="none">${body}</svg>`;
const PATTERN = '<defs><pattern id="vpk-x" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="var(--ill-tone1)"/><path d="M0 6L6 0" stroke="var(--ill-hatch)" stroke-width="1"/></pattern></defs>';
const grammar = html => collectSvgGrammarIssues(html).join("\n");

test("url(#id) paint passes only for a local <pattern>", () => {
	assert.equal(grammar(svg(`${PATTERN}<path d="M0 0L5 5Z" fill="url(#vpk-x)"/>`)), "");
	assert.equal(grammar(svg(`${PATTERN}<path d="M0 0L5 5" stroke="url(#vpk-x)"/>`)), "");
	assert.equal(grammar(svg(`${PATTERN}<path d="M0 0L5 5Z" style="fill: url(#vpk-x)"/>`)), "", "style attribute");
	assert.equal(grammar(svg(`${PATTERN}<style>.cut { fill: url(#vpk-x); }</style><path class="cut" d="M0 0L5 5Z"/>`)), "", "style block");
	assert.match(grammar(svg('<path d="M0 0L5 5Z" fill="url(#vpk-x)"/>')), /fill references url\(#vpk-x\) that is not a local <pattern>/);
	assert.match(grammar(svg('<path d="M0 0L5 5" stroke="url(#vpk-y)"/>')), /stroke references url\(#vpk-y\) that is not a local <pattern>/);
	assert.match(grammar(`${svg(PATTERN)}${svg('<path d="M0 0L5 5Z" fill="url(#vpk-x)"/>')}`), /not a local <pattern>/, "a pattern in another SVG does not count");
	const gradient = grammar(svg('<defs><linearGradient id="g"><stop offset="0" stop-color="var(--ink)"/></linearGradient></defs><path d="M0 0L5 5Z" fill="url(#g)"/>'));
	assert.match(gradient, /must not use gradients/);
	assert.match(gradient, /fill references url\(#g\) that is not a local <pattern>/);
	assert.match(grammar(svg(`${PATTERN}<path d="M0 0L5 5Z" stop-color="url(#vpk-x)"/>`)), /stop-color="url\(#vpk-x\)" must use grayscale figure tokens/, "only fill/stroke may reference a pattern");
});

test("SMIL paint values are token-checked (ws0 collectSmilPaintIssues, R15)", () => {
	assert.match(grammar(svg('<rect width="5" height="5" fill="var(--ill-tone1)"><animate attributeName="fill" values="var(--ill-tone1);red" dur="1s" begin="indefinite" data-vpk-begin="0s" fill="freeze"/></rect>')), /value "red" must use grayscale figure tokens/);
	const black = svg('<rect width="5" height="5" fill="var(--ill-tone1)"><set attributeName="fill" to="#000000" begin="indefinite" data-vpk-begin="0s"/></rect>');
	assert.match(grammar(black), /value "#000000" must use grayscale figure tokens/);
	assert.deepEqual(collectColorTokenIssues(black), [], "V19: the whole-file scan skips digit-only hex on markup lines, so the SMIL rule is the guard");
	assert.equal(grammar(svg('<rect width="5" height="5" fill="var(--ill-tone1)"><animate attributeName="fill" values="var(--ill-tone1);var(--ill-tone2)" dur="1s" begin="indefinite" data-vpk-begin="0s" fill="freeze"/></rect>')), "");
});

test("data-vpk-external-asset SVGs stay outside the grammar (unchanged behaviour)", () => {
	assert.equal(grammar('<svg data-vpk-external-asset aria-label="logo"><path d="M0 0L1 1Z" fill="url(#elsewhere)"/></svg>'), "");
});

test("exports for the iso palette tests (S1c)", () => {
	assert.ok(ALLOWED_FIGURE_TOKENS instanceof Set && ALLOWED_FIGURE_TOKENS.has("--ill-tone1"));
	assert.equal(isAllowedFigureColorValue("var(--ill-tone3)"), true);
	assert.equal(isAllowedFigureColorValue("url(#vpk-x)"), false, "url() is decided by the SVG context, not the value");
	assert.equal(isAllowedFigureColorValue("color-mix(in srgb, var(--ill-line) 45%, var(--paper))"), true);
});

test("validateHtmlString reports the url rule through its SVG grammar failure", () => {
	const page = `<!doctype html><html><head><style>x{}</style></head><body><main>${svg('<path d="M0 0L5 5Z" fill="url(#vpk-x)"/>')}</main></body></html>`;
	assert.ok(validateHtmlString(page).failures.some(failure => /that is not a local <pattern>/.test(failure)));
});

// Flat-look charts (references/charts.md § the chart look): in a chart the accent is one focal role, and only in a flat chart.
const flat = body => `<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" viewBox="0 0 10 10" aria-label="x" fill="none">${body}</svg>`;
const BAR = 'width="2" height="5" rx="1" stroke="color-mix(in srgb, var(--ill-line) 60%, var(--paper))" stroke-width="1"';

test("a flat chart may paint its one focal role in the accent", () => {
	assert.equal(grammar(flat(`<rect x="0" ${BAR} fill="var(--ill-tone1)"/><rect x="3" ${BAR} fill="var(--ill-accent)" data-vpk-focal="mode"/><line x1="3" x2="5" y1="2" y2="2" stroke="var(--ill-accent-ink)" stroke-width="1.5" data-vpk-focal="mode"/>`)), "");
	assert.equal(grammar(flat(`<circle cx="2" cy="2" r="4" fill="var(--surface-raised)" stroke="var(--ill-line)" stroke-width="1"/><circle cx="6" cy="2" r="2" fill="var(--ill-line)"/>`)), "", "white dots and a leader dot pass");
});

test("a second resting accent role, an unmarked accent or accent outside a flat chart fails", () => {
	assert.match(grammar(flat(`<rect ${BAR} fill="var(--ill-accent)" data-vpk-focal="a"/><circle cx="2" cy="2" r="4" fill="var(--ill-accent)" data-vpk-focal="b"/>`)), /2 resting accent roles \(a, b\)/);
	assert.match(grammar(flat(`<rect ${BAR} fill="var(--ill-accent)"/>`)), /paints the accent without data-vpk-focal/);
	assert.match(grammar(`<svg data-vpk-chart viewBox="0 0 10 10" aria-label="x"><rect width="2" height="2" style="fill: var(--ill-accent)" data-vpk-focal="a"/></svg>`), /--ill-accent in a chart paints only a flat chart's focal mark/, "a chart without the flat look");
	assert.match(grammar(`<svg class="vpk-chart" data-vpk-chart viewBox="0 0 10 10" aria-label="x"><rect width="2" height="2" fill="var(--ill-accent)"/></svg>`), /in a chart paints only/, "an unmarked accent in a non-flat chart");
	assert.equal(grammar('<svg data-vpk-iso viewBox="0 0 10 10" aria-label="x"><rect width="2" height="2" fill="var(--ill-accent)"/></svg>'), "", "iso roots keep their own audit (A3)");
	assert.equal(grammar('<svg class="story-figures-svg" viewBox="0 0 10 10" aria-label="x"><svg viewBox="0 0 10 10" aria-hidden="true" data-vpk-chart-look="flat"><rect width="2" height="2" fill="var(--ill-accent)" data-vpk-focal="a"/></svg></svg>'), "", "a story stage wrapping a still chart keeps its focal accent");
});

test("a flat chart fails on a mid or dark grey face, a hex colour, a gradient or a filter", () => {
	for (const face of ["var(--ill-tone3)", "var(--focal)", "var(--ill-line)", "var(--ill-ink50)", "var(--muted-text)", "var(--ill-guide)"]) {
		assert.match(grammar(flat(`<rect ${BAR} fill="${face}"/>`)), /is a mid or dark face/, face);
	}
	assert.match(grammar(flat('<circle cx="2" cy="2" r="4" style="fill: var(--ill-tone3)"/>')), /is a mid or dark face/, "style attribute");
	assert.match(grammar(flat('<path d="M0 0L5 5Z" fill="var(--ink)"/>')), /is a mid or dark face/);
	assert.equal(grammar(flat('<text x="1" y="1" fill="var(--ill-line)" font-family="Geist Mono, monospace">1</text>')), "", "text is not a face");
	assert.match(grammar(flat('<rect width="2" height="2" fill="#fca700"/>')), /must use grayscale figure tokens/);
	assert.match(grammar(flat('<defs><linearGradient id="g"/></defs><rect width="2" height="2" fill="var(--ill-tone1)"/>')), /must not use gradients, filters, or drop shadows/);
	assert.match(grammar(flat('<rect width="2" height="2" fill="var(--ill-tone1)" filter="url(#f)"/>')), /must not use gradients, filters, or drop shadows/);
});

// Lines and links: a stroke mark (data-vpk-line) is a grey hairline at rest, the one focal series takes the accent stroke.
const EDGE = "color-mix(in srgb, var(--ill-line) 60%, var(--paper))";

test("a flat chart's lines: grey hairlines, one focal stroke in the accent, never filled", () => {
	assert.equal(grammar(flat(`<g data-vpk-point><polyline data-vpk-line points="0,0 5,5" fill="none" stroke="${EDGE}" stroke-width="1.5"/></g><g data-vpk-point><polyline data-vpk-line points="0,5 5,0" fill="none" stroke="var(--ill-accent)" stroke-width="2" data-vpk-focal="search"/></g>`)), "");
	assert.match(grammar(flat('<polyline data-vpk-line points="0,0 5,5" fill="none" stroke="var(--ill-accent)" stroke-width="2"/>')), /paints the accent without data-vpk-focal/, "an accent stroke needs data-vpk-focal");
	assert.match(grammar(flat('<path data-vpk-line d="M0 0L5 5" stroke="var(--ill-accent)" stroke-width="2" data-vpk-focal="a"/><path data-vpk-line d="M0 5L5 0" stroke="var(--ill-accent)" stroke-width="2" data-vpk-focal="b"/>')), /2 resting accent roles/, "one focal role across strokes");
	assert.match(grammar(flat(`<path data-vpk-line d="M0 0L5 5" fill="var(--ill-tone1)" stroke="${EDGE}" stroke-width="1.5"/>`)), /is never filled/);
	for (const ink of ["var(--focal)", "var(--ink)", "var(--ill-line)"]) {
		assert.match(grammar(flat(`<polyline data-vpk-line points="0,0 5,5" fill="none" stroke="${ink}" stroke-width="1.5"/>`)), /is a dark ink; a non-focal line is a grey hairline/, ink);
	}
	assert.equal(grammar(`<svg class="vpk-chart" data-vpk-chart viewBox="0 0 10 10" aria-label="x" fill="none"><polyline data-vpk-line points="0,0 5,5" stroke="var(--focal)" stroke-width="2"/></svg>`), "", "an unmigrated chart keeps its look");
});

// Intensity: the heat ramp is a flat chart's faces only when the root opts in; there the focal is an outline, never a repaint.
const ramp = body => `<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" data-vpk-chart-ramp="heat" viewBox="0 0 10 10" aria-label="x" fill="none">${body}</svg>`;
const CELL = `width="2" height="2" rx="1" stroke="${EDGE}" stroke-width="0.5"`;

test("a ramp chart paints cells --heat0 to --heat4 and marks its focal by an accent outline", () => {
	assert.equal(grammar(ramp(`<rect data-vpk-point data-vpk-cell ${CELL} fill="var(--heat0)"/><rect data-vpk-point data-vpk-cell ${CELL} fill="var(--heat4)"/><rect width="3" height="3" rx="1" fill="none" stroke="var(--ill-accent)" stroke-width="1.5" data-vpk-focal="peak"/><rect width="4" height="4" fill="var(--heat2)"/>`)), "", "cells, a legend swatch and a focal outline pass");
	assert.match(grammar(flat(`<rect data-vpk-cell ${CELL} fill="var(--heat2)"/>`)), /is a ramp tone; a flat chart paints ramp faces only when its root says data-vpk-chart-ramp="heat"/, "no ramp without the attribute");
	assert.match(grammar(flat(`<rect ${CELL} fill="var(--heat0)"/>`)), /is a ramp tone/, "even the lightest ramp tone");
	assert.match(grammar(ramp(`<rect data-vpk-cell ${CELL} fill="var(--ill-accent)" data-vpk-focal="peak"/>`)), /repaints a face in a ramp chart/);
	assert.match(grammar(ramp('<rect data-vpk-point data-vpk-cell width="2" height="2" fill="var(--heat1)"/>')), /has no outline; a ramp cell carries the hairline stroke/);
	assert.match(grammar(ramp(`<rect ${CELL} fill="var(--ill-tone3)"/>`)), /is a mid or dark face/, "the ramp opt-in admits only the ramp");
	assert.match(grammar(`<svg class="vpk-chart" data-vpk-chart data-vpk-chart-ramp="heat" viewBox="0 0 10 10" aria-label="x"><rect width="2" height="2" fill="var(--heat2)"/><rect width="2" height="2" fill="none" stroke="var(--ill-accent)" stroke-width="1" data-vpk-focal="a"/></svg>`), /in a chart paints only a flat chart's focal mark/, "the ramp attribute alone is not the flat look");
});

// A label printed on a ramp cell takes its step's ink: the two quiet steps the dark-on-light ink, the three strong steps
// --inverse-text, so it reads at 7:1 in both themes without a per-chart choice.
test("a label on a ramp cell takes the ink its step needs", () => {
	const cell = (step, x) => `<rect data-vpk-point data-vpk-cell x="${x}" y="10" width="56" height="32" rx="2" fill="var(--heat${step})" stroke="${EDGE}" stroke-width="0.5"/>`;
	const label = (ink, x) => `<text x="${x + 28}" y="30" fill="var(${ink})" font-size="11">42</text>`;
	const row = pairs => ramp(pairs.map(([step], index) => cell(step, index * 62)).join("") + pairs.map(([, ink], index) => label(ink, index * 62)).join(""));
	assert.equal(grammar(row([[0, "--ill-line"], [0, "--focal"], [1, "--focal"], [2, "--inverse-text"], [3, "--inverse-text"], [4, "--inverse-text"]])), "", "every step with its ink");
	assert.match(grammar(row([[2, "--focal"]])), /<text> on a var\(--heat2\) cell has fill="var\(--focal\)"; a label on that step takes var\(--inverse-text\)/, "a dark ink on a strong step");
	assert.match(grammar(row([[1, "--inverse-text"]])), /on a var\(--heat1\) cell has fill="var\(--inverse-text\)"; a label on that step takes var\(--focal\)/, "the light ink on a quiet step");
	assert.match(grammar(row([[1, "--ill-line"]])), /a label on that step takes var\(--focal\)/, "--ill-line is under 7:1 on heat1 in dark");
	assert.equal(grammar(ramp(`${cell(2, 0)}<text x="200" y="30" fill="var(--ill-line)" font-size="11">Deploy · Launch 92</text>`)), "", "a label beside the grid is not on a cell");
});

test("stacked parts alternate white and the two lightest tones; the focal part takes the accent", () => {
	assert.equal(grammar(flat(`<path d="M0 0H5V2H0Z" fill="var(--ill-tone1)" stroke="${EDGE}" stroke-width="1"/><path d="M0 2H5V4H0Z" fill="var(--ill-accent)" stroke="${EDGE}" stroke-width="1" data-vpk-focal="automations"/><path d="M0 4H5V6H0Z" fill="var(--paper)" stroke="${EDGE}" stroke-width="1"/><path d="M0 6H5V8H0Z" fill="var(--ill-tone2)" stroke="${EDGE}" stroke-width="1"/>`)), "");
	assert.match(grammar(flat(`<path d="M0 0H5V2H0Z" fill="var(--ill-tone3)" stroke="${EDGE}" stroke-width="1"/>`)), /is a mid or dark face/, "no third grey for a fourth part");
});

// Flat diagrams (references/diagrams.md § The diagram look): data-vpk-diagram on a flat root adds three allowances, arrowheads,
// start and end marker dots and one dash pattern, that a data chart never gets.
const diagram = body => `<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" data-vpk-diagram viewBox="0 0 100 100" aria-label="x" fill="none">${body}</svg>`;
const HEAD = `<polygon data-vpk-arrowhead points="40,10 48,14 40,18" fill="${EDGE}"/>`;
const NODE = `<rect width="20" height="10" rx="3" fill="var(--paper)" stroke="${EDGE}" stroke-width="1"/>`;

test("a flat diagram may draw part-edge arrowheads and an accent head on its focal path", () => {
	assert.equal(grammar(diagram(`${NODE}<line data-vpk-line x1="0" y1="14" x2="40" y2="14" stroke="${EDGE}" stroke-width="1.5"/>${HEAD}`)), "");
	assert.equal(grammar(diagram(`<g data-vpk-point aria-label="a" data-tooltip="a"><rect data-vpk-face width="20" height="10" rx="3" fill="var(--ill-accent)" stroke="${EDGE}" stroke-width="1" data-vpk-focal="check"/><text data-vpk-label x="2" y="8" fill="var(--ill-accent-ink)" data-vpk-focal="check" font-family="Geist Mono, monospace">a</text></g><path data-vpk-line d="M20 5H40" stroke="var(--ill-accent)" stroke-width="2" data-vpk-focal="check"/><polygon data-vpk-arrowhead points="40,1 48,5 40,9" fill="var(--ill-accent)" data-vpk-focal="check"/>`)), "", "one focal role across node, connector and head");
});

test("an arrowhead fails in a data chart, unhooked, oversized, stroked or in another colour", () => {
	assert.match(grammar(flat(HEAD)), /data-vpk-arrowhead> in a data chart/, "a data chart has no arrowheads");
	assert.match(grammar(diagram(`<polygon points="40,10 48,14 40,18" fill="${EDGE}"/>`)), /is a mid or dark face/, "a head without the hook is a dark face");
	assert.match(grammar(diagram(`<polygon data-vpk-arrowhead points="0,0 40,20 0,40" fill="${EDGE}"/>`)), /larger than 12 units/);
	assert.match(grammar(diagram(`<polygon data-vpk-arrowhead points="0,0 8,4 0,8 -2,4" fill="${EDGE}"/>`)), /has 4 points; an arrowhead is a triangle/);
	assert.match(grammar(diagram('<polygon data-vpk-arrowhead points="0,0 8,4 0,8" fill="var(--ill-line)"/>')), /an arrowhead takes its connector's colour/);
	assert.match(grammar(diagram(`<polygon data-vpk-arrowhead points="0,0 8,4 0,8" fill="${EDGE}" stroke="${EDGE}" stroke-width="1"/>`)), /has a stroke/);
	assert.match(grammar(diagram(`<path data-vpk-arrowhead d="M0 0L8 4L0 8Z" fill="${EDGE}"/>`)), /is not a <polygon>/);
	assert.match(grammar(diagram('<polygon data-vpk-arrowhead points="0,0 8,4 0,8" fill="var(--ill-accent)"/>')), /paints the accent without data-vpk-focal/);
	assert.equal(grammar(`<svg class="vpk-chart" data-vpk-chart data-vpk-diagram viewBox="0 0 10 10" aria-label="x">${HEAD}</svg>`), "", "without the flat look the hook is not read (the earlier look is unchecked)");
});

test("a dashed line: never in a data chart, one pattern per diagram", () => {
	const dashed = pattern => `<path data-vpk-line d="M0 0H40" stroke="${EDGE}" stroke-width="1.5" stroke-dasharray="${pattern}"/>`;
	assert.match(grammar(flat(dashed("4 3"))), /is dashed; a data chart tells lines apart by direct labels/);
	assert.equal(grammar(flat('<line x1="0" x2="5" y1="1" y2="1" stroke="var(--ill-line)" stroke-width="1" stroke-dasharray="4 3"/>')), "", "a dashed rule that is not a line mark stays allowed");
	assert.equal(grammar(diagram(`${dashed("4 3")}${dashed("4,3")}`)), "", "one pattern, written either way");
	assert.match(grammar(diagram(`${dashed("4 3")}${dashed("2 2")}`)), /2 dash patterns \(4 3; 2 2\); one dashed connector meaning per diagram/);
});

test("a start or end marker's filled dot: part edge or focal accent, small, and only in a diagram", () => {
	const start = `<circle data-vpk-terminal cx="10" cy="10" r="6" fill="${EDGE}"/>`;
	const end = `<circle cx="30" cy="10" r="8" fill="var(--paper)" stroke="${EDGE}" stroke-width="1.5"/><circle data-vpk-terminal cx="30" cy="10" r="4" fill="${EDGE}"/>`;
	assert.equal(grammar(diagram(`${start}${end}`)), "", "a filled start dot and a ring around a filled end dot");
	assert.match(grammar(flat(start)), /data-vpk-terminal> in a data chart/);
	assert.match(grammar(diagram(`<circle cx="10" cy="10" r="6" fill="${EDGE}"/>`)), /is a mid or dark face/, "a dot without the hook is a dark face");
	assert.match(grammar(diagram(`<circle data-vpk-terminal cx="10" cy="10" r="12" fill="${EDGE}"/>`)), /a marker dot is at most r 7/);
	assert.match(grammar(diagram('<circle data-vpk-terminal cx="10" cy="10" r="6" fill="var(--ink)"/>')), /a marker dot takes the connector colour/);
	assert.match(grammar(diagram(`<rect data-vpk-terminal width="6" height="6" fill="${EDGE}"/>`)), /is not a <circle>/);
});
