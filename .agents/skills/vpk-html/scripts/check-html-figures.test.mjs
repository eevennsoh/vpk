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
