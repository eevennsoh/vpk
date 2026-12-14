import { foundationTokens } from '../foundation-tokens.mjs';
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { ALLOWED_FIGURE_TOKENS, collectSvgGrammarIssues, isAllowedFigureColorValue } from "../check-html.mjs";
import { ACCENT, ACCENT_FACES } from "./accent.mjs";
import { ACCENT_ISO_TOKENS, ALLOWED_ISO_TOKENS, DARK_MANUAL_OVERRIDES, DARK_TONE_OVERRIDES, isAccentPaint, isAllowedIsoPaint, ISO_PRESET, KIT_STYLE, presetFor, rolesFor, STROKE_SET, tokensOf } from "./palette.mjs";
import { ISO_CSS } from "./runtime-css.mjs";

const STYLES = fs.readFileSync(new URL("../../styles.css", import.meta.url), "utf8");

function tokenBlock(selector) {
	const start = STYLES.indexOf(`${selector} {`);
	assert.ok(start >= 0, `styles.css has ${selector}`);
	const body = STYLES.slice(start, STYLES.indexOf("}", start));
	return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(match => [match[1], match[2]]));
}

// WCAG relative luminance of a #rrggbb value.
function luminance(hex) {
	const channel = index => {
		const c = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

const resolve = (value, tokens) => {
	const name = tokensOf(value)[0];
	assert.ok(tokens[name], `${name} resolves in styles.css`);
	return tokens[name];
};

// `var(--x)` or `color-mix(in srgb, var(--a) p%, var(--b))` to #rrggbb. For opaque colours a
// color-mix in srgb is a per-channel lerp of the encoded values.
function cssColor(value, tokens) {
	value = foundationTokens[tokensOf(value)[0]] ?? value;
	const mix = value.match(/^color-mix\(in srgb, var\((--[\w-]+)\) (\d+(?:\.\d+)?)%, var\((--[\w-]+)\)\)$/);
	if (!mix) return resolve(value, tokens);
	const [a, b, p] = [resolve(`var(${mix[1]})`, tokens), resolve(`var(${mix[3]})`, tokens), Number(mix[2]) / 100];
	const channel = (hex, index) => Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
	return `#${[0, 1, 2].map(index => Math.round(channel(a, index) * p + channel(b, index) * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
}

const contrast = (a, b) => {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
};

function allPaints() {
	const preset = ISO_PRESET;
	const values = [];
	for (const focal of [false, true]) for (const active of [false, true]) {
		// A role is one paint, or (the cavity steps, the turned faces) a map of faces, each one paint.
		for (const role of Object.values(rolesFor({ focal, active }))) values.push(...(typeof (role.fill ?? role.stroke) === "string" ? [role.fill ?? role.stroke] : Object.values(role).map(step => step.fill)));
	}
	values.push(preset.edge, preset.crease, preset.mark, preset.guide.stroke, preset.leader, preset.label.fill, ACCENT_FACES.edge, preset.ink, preset.paper);
	return values;
}

test("every paint value passes check-html's figure grammar and the stricter iso allowlist", () => {
	for (const value of allPaints()) {
		assert.ok(isAllowedFigureColorValue(value), `${value} passes isAllowedFigureColorValue`);
		assert.ok(isAllowedIsoPaint(value), `${value} passes isAllowedIsoPaint`);
		assert.deepEqual(collectSvgGrammarIssues(`<svg aria-label="x"><style>path { fill: ${value}; }</style><path d="M0 0L1 1" stroke="${value}"/></svg>`), [], `${value} inside <svg><style>`);
	}
});

test("the kit has one style, manual: presetFor() and presetFor(\"manual\") are it, any other style throws naming it", () => {
	assert.equal(KIT_STYLE, "manual");
	assert.equal(presetFor(), ISO_PRESET);
	assert.equal(presetFor("manual"), ISO_PRESET);
	for (const style of ["hairline", "makingsoftware", "current", null, ""]) {
		assert.throws(() => presetFor(style), /the iso kit has one style: "manual"/, JSON.stringify(style));
	}
});

test("ALLOWED_ISO_TOKENS ⊂ ALLOWED_FIGURE_TOKENS, grayscale only (no status, heat, selected or code tokens)", () => {
	for (const token of ALLOWED_ISO_TOKENS) assert.ok(ALLOWED_FIGURE_TOKENS.has(token), token);
	for (const token of ALLOWED_ISO_TOKENS) assert.doesNotMatch(token, /success|warning|danger|info|heat|selected|code|math|accent|link/, token);
	assert.equal(isAllowedIsoPaint("var(--heat2)"), false);
	assert.equal(isAllowedIsoPaint("var(--danger)"), false);
	assert.equal(isAllowedIsoPaint("color-mix(in srgb, var(--ill-line) 45%, var(--selected))"), false);
	assert.equal(isAllowedIsoPaint("url(#vpk-iso-x-dots)", { localIds: new Set(["vpk-iso-x-dots"]) }), true);
	assert.equal(isAllowedIsoPaint("url(#elsewhere)", { localIds: new Set() }), false);
});

test("the accent pair is allowed apart from the grey tokens: alone, or leading a srgb mix towards a grey token", () => {
	assert.deepEqual([...ACCENT_ISO_TOKENS], ["--ill-accent", "--ill-accent-ink"]);
	for (const token of ACCENT_ISO_TOKENS) assert.ok(ALLOWED_FIGURE_TOKENS.has(token), `check-html allows ${token}`);
	for (const value of Object.values(ACCENT_FACES)) assert.ok(isAllowedIsoPaint(value) && isAllowedFigureColorValue(value), value);
	assert.equal(isAllowedIsoPaint("color-mix(in srgb, var(--ill-line) 50%, var(--ill-accent))"), false, "the accent leads the mix");
	assert.equal(isAllowedIsoPaint("color-mix(in srgb, var(--ill-accent) 50%, var(--heat2))"), false);
	assert.equal(isAccentPaint(ACCENT_FACES.dark), true);
	assert.equal(isAccentPaint(ISO_PRESET.tones.pale), false);
});

test("tone order: tops lightest and away sides darkest in both themes (K13)", () => {
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const tones = ISO_PRESET.tones;
	for (const [theme, tokens, overrides] of [["light", light, {}], ["dark", dark, DARK_TONE_OVERRIDES]]) {
		const L = Object.fromEntries(["top", "light", "dark"].map(tone => [tone, luminance(cssColor(overrides[tone] ?? tones[tone], tokens))]));
		assert.ok(L.top > L.light, `${theme}: top > light`);
		assert.ok(L.light > L.dark, `${theme}: light > dark`);
	}
});

// The plate's HTML text (chrome corners, the Gap label, the readout) is real 10.5-12px text on
// --paper, and so are the SVG part labels. --muted-text alone is 4.44:1 there in light, so it fails.
test("plate text and SVG labels clear WCAG 1.4.3's 4.5:1 on --paper in both themes", () => {
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const text = [...ISO_CSS.matchAll(/(?<![-\w])color:\s*([^;]+);/g)].map(match => match[1].trim());
	assert.ok(text.length >= 2, "the iso CSS colours the plate text and the readout");
	const labels = [ISO_PRESET.label.fill];
	for (const [theme, tokens] of [["light", light], ["dark", dark]]) {
		for (const value of [...text, ...labels]) {
			const ratio = contrast(cssColor(value, tokens), tokens["--paper"]);
			assert.ok(ratio >= 4.5, `${theme}: ${value} is ${ratio.toFixed(2)}:1 on --paper`);
		}
	}
});

test("DARK_TONE_OVERRIDES are the CSS dark rules, keyed by data-vpk-iso-tone", () => {
	for (const [tone, value] of Object.entries(DARK_TONE_OVERRIDES)) {
		// Also on a bare svg[data-vpk-iso] (the lightbox shows the SVG outside its plate).
		assert.ok(ISO_CSS.includes(`[data-theme="dark"] :where([data-vpk-engine="iso-kit"], svg[data-vpk-iso]) :where([data-vpk-iso-tone="${tone}"]) { fill: ${value}; }`), tone);
	}
	assert.deepEqual(DARK_TONE_OVERRIDES, { top: "var(--ill-tone2)", dark: "color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-raised))" });
});

test("stroke set and roles (R3, rule 4): 1 px edges, a 1.5 px paper ring; the accent focal keeps the neutral line work at rest", () => {
	assert.deepEqual([...STROKE_SET], [1, 1.5, 2]);
	assert.equal(rolesFor().edge.width, 1);
	assert.equal(rolesFor().guide.dash, "3 3");
	const focal = rolesFor({ focal: true });
	assert.deepEqual([focal.top.fill, focal.fill.fill, focal.shade.fill], [ACCENT_FACES.top, ACCENT_FACES.light, ACCENT_FACES.dark], "the focal part takes the three accent faces");
	assert.equal(focal.top.tone, "accent");
	assert.deepEqual(focal.edge, rolesFor().edge, "at rest the focal edge is every part's neutral 1 px edge (the accent outline is hover only)");
	assert.deepEqual([focal.crease, focal.mark, focal.dot], [rolesFor().crease, rolesFor().mark, rolesFor().dot], "its creases, marks and dots are neutral too");
	assert.equal("focalEdge" in ISO_PRESET, false, "no rest accent stroke in the preset");
	assert.deepEqual(rolesFor({ focal: true, emphasis: "ink" }).edge, { stroke: ISO_PRESET.ink, width: 2 }, "the ink focal keeps its 2 px ink outline");
	const active = rolesFor({ active: true });
	assert.equal(active.top.fill, ISO_PRESET.tones.pale, "a new or active part takes the pale fill");
	assert.equal(active.top.tone, "pale");
	assert.equal(active.edge.width, 1, "without the outline");
});

// P5 (ws3-manual, rule 1): the tops are the lightest face in both themes, and the pale step (a part in state new or active)
// is one light step off them.
test("tones: tops lightest, then the light side, then the dark side, in both themes; the pale step leads the tops (rule 1)", () => {
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const { tones } = ISO_PRESET;
	// The pale fill is one light step off the tops (the 2 px ink outline carries the emphasis, rule 4), in both themes: in dark
	// the CSS takes tone 3 itself (DARK_MANUAL_OVERRIDES, keyed on data-vpk-iso-tone="pale").
	for (const [theme, tokens, overrides] of [["light", light, {}], ["dark", dark, { ...DARK_TONE_OVERRIDES, ...DARK_MANUAL_OVERRIDES }]]) {
		const face = tone => cssColor(overrides[tone] ?? tones[tone], tokens);
		const L = Object.fromEntries(["top", "light", "dark"].map(tone => [tone, luminance(face(tone))]));
		const paper = luminance(tokens["--paper"]);
		assert.ok(L.top > L.light && L.light > L.dark, `${theme}: top > light > dark (${JSON.stringify(L)})`);
		const focal = cssColor(overrides.pale ?? tones.pale, tokens);
		const lead = contrast(focal, face("top"));
		assert.ok(lead >= 1.15 && lead <= 1.5, `${theme}: the pale focal is one light step from the tops (${lead.toFixed(2)}:1), not a grey fill`);
		assert.ok(luminance(focal) < L.top && theme === "light" || luminance(focal) > L.top && theme === "dark", `${theme}: the pale fill steps away from the tops, towards the ink side (paper ${paper.toFixed(2)})`);
	}
});

test("the focal label keeps AA: --ill-accent-ink on --ill-accent is at least 4.5:1 in both themes", () => {
	for (const theme of ["light", "dark"]) {
		const [hi, lo] = [luminance(ACCENT[theme].accent), luminance(ACCENT[theme].ink)].sort((x, y) => y - x);
		const ratio = (hi + 0.05) / (lo + 0.05);
		assert.ok(ratio >= 4.5, `${theme}: ${ratio.toFixed(2)}:1`);
	}
});

// Cast shadows and the receded line work (iso/accent.mjs SHADOW, NEUTRAL_LINES): the shadow tone passes both paint grammars,
// carries no accent, and is paler than every line the kit draws, in both themes; edges recede but stay darker than the faces.
test("shadow tone: allowed by both grammars, never the accent, paler than every line, darker than the paper, both themes", async () => {
	const { SHADOW, NEUTRAL_LINES } = await import("./accent.mjs");
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	for (const value of [SHADOW.TONE, SHADOW.DARK_TONE, ISO_PRESET.shadow]) {
		assert.ok(isAllowedIsoPaint(value) && isAllowedFigureColorValue(value), value);
		assert.equal(isAccentPaint(value), false, `${value} is not the accent`);
	}
	assert.equal(ISO_PRESET.shadow, SHADOW.TONE);
	assert.equal(ISO_PRESET.edge, NEUTRAL_LINES.edge);
	assert.equal(ISO_PRESET.crease, NEUTRAL_LINES.crease);
	assert.ok(ISO_CSS.includes(`[data-theme="dark"] [data-vpk-iso-shadows] { fill: ${SHADOW.DARK_TONE}; }`), "the dark theme takes DARK_TONE");
	const lines = [ISO_PRESET.edge, ISO_PRESET.crease, ISO_PRESET.guide.stroke, ISO_PRESET.leader];
	for (const [theme, tokens, shadow] of [["light", light, SHADOW.TONE], ["dark", dark, SHADOW.DARK_TONE]]) {
		const paper = tokens["--paper"];
		const s = cssColor(shadow, tokens);
		assert.ok(contrast(s, paper) > 1.05, `${theme}: the shadow shows on the paper (${contrast(s, paper).toFixed(2)}:1)`);
		for (const line of lines) assert.ok(contrast(cssColor(line, tokens), paper) > contrast(s, paper), `${theme}: ${line} reads stronger than the shadow`);
		const faces = [ISO_PRESET.tones.top, ISO_PRESET.tones.light, ISO_PRESET.tones.dark].map(face => cssColor(theme === "dark" ? DARK_TONE_OVERRIDES[Object.keys(ISO_PRESET.tones).find(k => ISO_PRESET.tones[k] === face)] ?? face : face, tokens));
		for (const face of faces) assert.ok(contrast(cssColor(ISO_PRESET.edge, tokens), face) >= 1.5, `${theme}: the receded edge still separates from the face ${face}`);
	}
});

// The entry hand-off (iso/accent.mjs ENTRY; the user's redline: no arrow, no ghost): the CSS hides waiting layers, accents the
// dropping one with the shared accent faces, fades the hand-off over ENTRY.HANDOFF_MS, and the rest class paints nothing.
test("entry hand-off CSS: hide, accent and hand-off rules from the shared constants; no ghost, cue or arrow rule", async () => {
	const { ISO_CSS } = await import("./runtime-css.mjs");
	const { ENTRY } = await import("./accent.mjs");
	// Layer-agnostic: one hide rule for every layer group and its shadows, no per-layer class names, so any layer count works.
	assert.ok(ISO_CSS.includes(":is([data-vpk-iso-enter], [data-vpk-iso-shadow-enter]).vpk-iso-wait { visibility: hidden; }"));
	assert.doesNotMatch(ISO_CSS, /vpk-iso-[ah]\d/, "no per-layer rules");
	for (const fill of [ACCENT_FACES.top, ACCENT_FACES.light, ACCENT_FACES.dark]) assert.ok(ISO_CSS.includes(`{ fill: ${fill}; }`), fill);
	assert.doesNotMatch(ISO_CSS, /\.vpk-iso-drop\[data-vpk-iso-enter\] > \* > :is\(\[data-vpk-iso-role="edge"\]/, "the dropping layer's line work stays neutral (the accent outline is hover only)");
	assert.match(ISO_CSS, new RegExp(`transition: fill ${ENTRY.HANDOFF_MS}ms var\\(--ease-out\\); \\}`));
	assert.doesNotMatch(ISO_CSS, /vpk-iso-set|ghost|cue/, "the rest class paints nothing; no ghost or entry-arrow rule");
	assert.deepEqual(Object.keys(ENTRY).sort(), ["ACCENT_HOLD_MS", "DROP_Z", "HANDOFF_MS", "PART_MS", "STAGGER_MS", "STEP_CAMERA_MS", "TITLE_FADE_MS"]);
});

// Hover-only accent outline (user decision 2026-10-27): no accented part draws an accent outline at rest (the focal part, the
// dropping entry layer and a tour step keep neutral line work on their accent faces); the hovered or selected part takes the
// 2 px accent outline, and a hovered focal part's creases, marks and dots the darker accent (ACCENT_FACES.edge).
test("accent outline is hover only: the .is-active rules carry it; the entry layer and the tour step do not; darker than the far face", () => {
	assert.ok(isAccentPaint(ACCENT_FACES.edge) && isAllowedIsoPaint(ACCENT_FACES.edge) && isAllowedFigureColorValue(ACCENT_FACES.edge), ACCENT_FACES.edge);
	assert.ok(ISO_CSS.includes('.is-active > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); stroke-width: var(--stroke-focus); }'), "hovered or selected part: a 2 px accent outline");
	assert.doesNotMatch(ISO_CSS, /\.is-active > \[data-vpk-iso-role="(?:top|fill|shade)"\]/, "hover never fills the faces (large parts flooded orange)");
	assert.ok(ISO_CSS.includes(`[data-vpk-iso-focal].is-active:has(> [data-vpk-iso-role="top"], > [data-vpk-iso-role="fill"]) > :is([data-vpk-iso-role="crease"], [data-vpk-iso-role="mark"]) { stroke: ${ACCENT_FACES.edge}; }`), "a hovered focal's creases and marks take the darker accent");
	assert.ok(ISO_CSS.includes(':not(:has(> [data-vpk-iso-role="top"], > [data-vpk-iso-role="fill"])) > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); }'), "a faceless part keeps the accent itself");
	// Every rule that paints ACCENT_FACES.edge or a 2 px stroke is gated on .is-active, or on a faceless part.
	for (const rule of ISO_CSS.split("\n").filter(line => line.includes(`stroke: ${ACCENT_FACES.edge}`) || line.includes("stroke: var(--ill-accent)"))) {
		assert.ok(/\.is-active|:not\(:has\(|arrow-for/.test(rule), `accent stroke only on hover, a faceless part or an arrow: ${rule}`);
	}
	// The stroke is a darker shade of the same hue: below the far face's luminance (so it still draws the silhouette there).
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const mixL = (theme, tokens, value) => {
		const [, p, other] = /var\(--ill-accent\) (\d+)%, var\((--[\w-]+)\)/.exec(value);
		const accent = luminance(ACCENT[theme].accent);
		return { accent, p: Number(p) / 100, other: luminance(tokens[other]) };
	};
	for (const [theme, tokens] of [["light", light], ["dark", dark]]) {
		const e = mixL(theme, tokens, ACCENT_FACES.edge);
		const f = mixL(theme, tokens, ACCENT_FACES.dark);
		assert.ok(e.p < f.p, `${theme}: the stroke mixes in more line colour (${e.p}) than the far face (${f.p})`);
		if (theme === "light") assert.ok(e.other < e.accent, "light: the line colour is darker than the accent, so the stroke is a darker accent");
	}
});

// Phase 0 (capability K): the ink part tone and the ink emphasis, in both themes.
test("ink tone: three ink faces, top lightest in both themes (dark swaps through CSS), allowed paints, no accent", async () => {
	const { INK_TONES, DARK_INK_OVERRIDES, isInkFace } = await import("./palette.mjs");
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	for (const value of Object.values(INK_TONES)) {
		assert.ok(isAllowedIsoPaint(value) && isAllowedFigureColorValue(value), value);
		assert.equal(isAccentPaint(value), false);
		assert.ok(isInkFace(value));
	}
	const roles = rolesFor({ tone: "ink" });
	assert.deepEqual([roles.top.tone, roles.fill.tone, roles.shade.tone], ["ink-top", "ink-light", "ink-dark"]);
	for (const [tone, fill] of Object.entries(DARK_INK_OVERRIDES)) assert.ok(ISO_CSS.includes(`:where([data-vpk-iso-tone="${tone}"]) { fill: ${fill}; }`), tone);
	const byTone = { "ink-top": INK_TONES.top, "ink-light": INK_TONES.light, "ink-dark": INK_TONES.dark };
	for (const [theme, tokens, overrides] of [["light", light, {}], ["dark", dark, DARK_INK_OVERRIDES]]) {
		const L = Object.fromEntries(Object.entries(byTone).map(([tone, value]) => [tone, luminance(cssColor(overrides[tone] ?? value, tokens))]));
		assert.ok(L["ink-top"] > L["ink-light"] && L["ink-light"] > L["ink-dark"], `${theme}: ink top > light > dark ${JSON.stringify(L)}`);
		assert.ok(contrast(cssColor(overrides["ink-top"] ?? INK_TONES.top, tokens), tokens["--paper"]) >= 3, `${theme}: an ink part stands off the paper`);
	}
});

test("ink emphasis: a focal part keeps its faces with a 2 px ink outline; no accent in its roles", () => {
	const ink = rolesFor({ focal: true, emphasis: "ink" });
	assert.equal(ink.top.fill, ISO_PRESET.tones.top);
	assert.deepEqual(ink.edge, { stroke: ISO_PRESET.ink, width: 2 });
	for (const role of Object.values(ink)) assert.equal(isAccentPaint(role.fill ?? role.stroke), false);
	assert.deepEqual(rolesFor({ focal: true, emphasis: "accent" }), rolesFor({ focal: true }), "accent is the default");
	assert.match(ISO_CSS, /svg\[data-vpk-iso-emphasis\] \.is-active > \[data-vpk-iso-role="edge"\] \{ stroke: var\(--ill-line\); \}/);
});

// The fill a face with `fill` and `tone` resolves to in a theme: in dark, the CSS override keyed on its tone name when there is one.
function themedFill({ fill, tone }, tokens, dark) {
	const rule = dark ? ISO_CSS.match(new RegExp(`\\[data-theme="dark"\\] :where\\(\\[data-vpk-engine="iso-kit"\\], svg\\[data-vpk-iso\\]\\) :where\\(\\[data-vpk-iso-tone="${tone}"\\]\\) \\{ fill: ([^;]+); \\}`)) : null;
	return cssColor(rule ? rule[1] : fill, tokens);
}

test("cutaway inner wall: three steps in each theme, each a visible step from its neighbour, the lit one off the outside's faces, the deepest off the page", async () => {
	const { CAVITY_STEPS } = await import("./palette.mjs");
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const outside = rolesFor({});
	for (const [theme, tokens, isDark] of [["light", light, false], ["dark", dark, true]]) {
		const [lit, mid, deep] = ["lit", "mid", "deep"].map(step => themedFill(CAVITY_STEPS[step], tokens, isDark));
		assert.ok(luminance(lit) > luminance(mid) && luminance(mid) > luminance(deep), `${theme}: lit > mid > deep (${lit} ${mid} ${deep})`);
		assert.ok(contrast(lit, mid) >= 1.1 && contrast(mid, deep) >= 1.1, `${theme}: each step is visible (${lit} ${mid} ${deep})`);
		for (const face of [outside.top, outside.fill]) assert.ok(contrast(lit, themedFill(face, tokens, isDark)) >= 1.1, `${theme}: lit ${lit} is off the outside's ${face.tone} face`);
		assert.ok(contrast(deep, tokens["--paper"]) > 1.05, `${theme}: the deep step ${deep} stands off the page`);
	}
});

// A solid standing on the page reads as a solid in dark: its far side (a box's, a prism's, a turned part's shade, and a turned part's
// end turned the same way) is a tone at or above the page, not a hole below it, and its three faces keep the light order.
test("dark: a solid's far side stands at or above the page, its three faces run top > near > far, and a turned part's shade and end agree with it", () => {
	const light = tokenBlock(":root");
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]") };
	const plain = rolesFor({});
	const [top, near, far] = [plain.top, plain.fill, plain.shade].map(face => themedFill(face, dark, true));
	const page = dark["--paper"];
	assert.ok(luminance(far) >= luminance(page), `the far side ${far} is at or above the page ${page}`);
	assert.ok(luminance(top) > luminance(near) && luminance(near) > luminance(far), `top ${top} > near ${near} > far ${far}`);
	assert.ok(contrast(near, far) >= 1.05, `the far side is a visible step below the near side (${contrast(near, far).toFixed(2)}:1)`);
	for (const face of [plain.end, plain.turned.shade, plain.turned.end]) assert.equal(themedFill(face, dark, true), far, `a turned ${face.tone} face agrees with the box's far side`);
	// The tour hands a focal part that is not the step back to the same far side.
	assert.ok(ISO_CSS.includes(`[data-vpk-iso-role="shade"] { fill: ${DARK_TONE_OVERRIDES.dark}; }`), "the tour's neutral far side");
	// A hollow's deep inner wall is below the surface and stays below the page.
	assert.ok(luminance(themedFill({ fill: "var(--ill-tone3)", tone: "deep" }, dark, true)) < luminance(page), "a hollow's deep wall is below the page");
});

// The accent box turns the same way as its neighbours in dark: the top the saturated accent, the near side a step below it and the far
// side its darkest face, at rest and while it drops or is the tour's step.
test("dark: an accent box's top is the saturated accent and its far side its darkest face, at rest and in the drop and tour", () => {
	const light = { ...tokenBlock(":root"), "--ill-accent": ACCENT.light.accent };
	const dark = { ...light, ...tokenBlock("[data-theme=\"dark\"]"), "--ill-accent": ACCENT.dark.accent };
	const focal = rolesFor({ focal: true });
	for (const [theme, tokens, isDark] of [["light", light, false], ["dark", dark, true]]) {
		const [top, near, far] = [focal.top, focal.fill, focal.shade].map(face => themedFill(face, tokens, isDark));
		assert.equal(top, tokens["--ill-accent"], `${theme}: the top is the saturated accent`);
		assert.ok(luminance(far) < luminance(top) && luminance(far) < luminance(near), `${theme}: the far side ${far} is the darkest face (top ${top}, near ${near})`);
		if (isDark) assert.ok(luminance(top) > luminance(near) && luminance(near) > luminance(far), `dark: top ${top} > near ${near} > far ${far}`);
		// An accent recess, cut face or inner wall is the far side's tone, below the faces it is cut into.
		for (const face of [focal.recess, focal.cut, focal.cavity.deep]) assert.equal(themedFill(face, tokens, isDark), far, `${theme}: an accent ${face.tone} is the far side`);
	}
	// The drop and the tour paint the same dark near and far sides by role.
	for (const [role, face] of [["fill", focal.fill], ["shade", focal.shade]]) {
		const rule = ISO_CSS.split("\n").find(line => line.startsWith('[data-theme="dark"] :is(.vpk-iso-drop') && line.includes(`> [data-vpk-iso-role="${role}"] { fill:`) && !line.includes("turned"));
		assert.ok(rule, `a dark drop and tour rule for ${role}`);
		assert.equal(cssColor(/fill: ([^;]+);/.exec(rule)[1], dark), themedFill(face, dark, true), `the dropping ${role} matches the rest art`);
	}
});
