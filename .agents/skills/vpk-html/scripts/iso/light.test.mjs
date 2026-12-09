// A turned part's highlight (light.mjs, kinds.mjs latheSolid, hollow.mjs outerBeside): a lying cylinder takes the top tone only on a
// stripe round its brightest meridian, with the light side's tone on either flank, so it turns from light to shade wherever it shows;
// a face that hardly turns keeps the top tone. And every turned part's cast shadow is sampled finely enough to draw as a curve.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { cameraOf, iso } from "../anatomy/vendor/kit/iso-kit.mjs";
import { lightOf, pointOf } from "../anatomy/vendor/kit/lathe.mjs";
import { pointInPolygon } from "./core.mjs";
import { bodiesOf, frameFor, SHADOW_SAG, shadowSteps } from "./geometry.mjs";
import { HIGHLIGHT_SPREAD, isHighlight, rowLight } from "./light.mjs";
import { newKindPieces } from "./kinds.mjs";
import { buildScene } from "./scene.mjs";
import { castShadows, shadowStep } from "./solids.mjs";
import { presetFor } from "./palette.mjs";
import { ACCENT } from "./accent.mjs";
import { loadBrief, renderIsoFigure } from "./build-figure.mjs";
import { ISO_CSS } from "./runtime-css.mjs";

const P = { origin: [0, 0], scale: 4, azimuth: 45, elevation: 30 };
const RAD = Math.PI / 180;
const polygonsOf = d => (d ?? "").split("M").filter(Boolean).map(chunk => chunk.replace(/Z/g, "").trim().split("L").map(pair => pair.trim().split(/[\s,]+/).map(Number)));
const inPath = (point, d) => polygonsOf(d).some(poly => pointInPolygon(point, poly));
const toneAt = (solid, point) => (inPath(point, solid.top) || inPath(point, solid.shine) ? "top" : inPath(point, solid.shade) ? "shade" : inPath(point, solid.fill) ? "light" : null);

// The tones met crossing a lying core's silhouette at mid-length, from its upper edge to its lower edge on screen, in `n` steps. The
// frame's angle 0 is world up; at the dimetric camera the silhouette of a core along x lies at 39.2° and 219.2°.
function across(solid, F, r, s, n = 200) {
	const ends = [0, 180].map(deg => iso(pointOf(F, s, r, (deg + 39.2) * RAD), P));
	const out = [];
	for (let k = 1; k < n; k++) {
		const t = k / n;
		const tone = toneAt(solid, [ends[0][0] + (ends[1][0] - ends[0][0]) * t, ends[0][1] + (ends[1][1] - ends[0][1]) * t]);
		if (out.at(-1)?.tone === tone) out.at(-1).n++;
		else out.push({ tone, n: 1 });
	}
	return out;
}

const core = (id, y) => ({ id, kind: "cylinder", axis: "x", up: [0, 0, 1], at: [0, y, 20], size: [5, 5, 120] });

test("light: a row's brightest score, and the top tone only within HIGHLIGHT_SPREAD of it and in band 4", () => {
	const L = lightOf(P);
	const F = frameFor([0, 0, 0], "x", [0, 0, 1]);
	const side = rowLight(F, [0, 5], [10, 5], L);
	assert.ok(Math.abs(side.max - Math.hypot(L[1], L[2])) < 1e-9, "a lying cylinder's brightest meridian faces the light across its axis");
	assert.ok(side.along && isHighlight(side.max, side) && !isHighlight(side.max - HIGHLIGHT_SPREAD - 1e-6, side));
	const cap = rowLight(frameFor([0, 0, 0], "z"), [10, 5], [10, 0], L);
	assert.equal(cap.amp, 0, "a flat cap does not turn");
	assert.ok(isHighlight(cap.max, cap), "an upward cap is lit as a top all over");
	// A shallow conical roof (rising 3 over a radius of 10) runs across its axis: all of its band 4 stays a top.
	const roof = rowLight(frameFor([0, 0, 0], "z"), [0, 10], [3, 0], L);
	assert.ok(!roof.along && roof.amp > HIGHLIGHT_SPREAD);
	assert.ok(isHighlight(roof.max - 0.2, roof) === (roof.max - 0.2 >= 0.62), "band 4 alone decides");
});

test("light: a lying white cylinder turns from light to shade — a highlight stripe with the light tone on both flanks, the shade below", () => {
	const part = core("c", 0);
	const [piece] = newKindPieces(part, P, presetFor());
	const [solid] = piece.solids;
	const F = bodiesOf(part)[0].F;
	const runs = across(solid, F, 5, 60);
	const tones = runs.map(run => run.tone);
	const top = tones.indexOf("top");
	assert.ok(top > 0, `light above the highlight (${JSON.stringify(runs)})`);
	assert.equal(tones[top - 1], "light");
	assert.equal(tones[top + 1], "light", "light below the highlight");
	assert.equal(tones.at(-1), "shade", "shade at the lower edge, turned from the light");
	const width = runs.find(run => run.tone === "top").n / runs.reduce((sum, run) => sum + run.n, 0);
	assert.ok(width < 0.4, `the highlight is a stripe, ${(width * 100).toFixed(0)}% of the girth`);
});

test("light: the cable's neutral core, half hidden behind the live core, still shows the turn (light, highlight, light)", () => {
	const brief = { schema: "vpk-iso-brief/1", id: "hw", figId: "FIG_403", title: "Cable", label: "Cores.", focal: "live", parts: [core("live", 0), core("neutral", -11), core("earth", 11)] };
	const scene = buildScene(brief);
	const neutral = scene.pieces.find(piece => piece.id === "neutral").solids[0];
	const live = scene.pieces.find(piece => piece.id === "live").solids[0];
	const F = frameFor([0, -11, 20], "x", [0, 0, 1]);
	const Ps = scene.P;
	const visible = [];
	for (let k = 1; k < 200; k++) {
		const [a, b] = [0, 180].map(deg => iso(pointOf(F, 60, 5, (deg + 39.2) * RAD), Ps));
		const point = [a[0] + (b[0] - a[0]) * (k / 200), a[1] + (b[1] - a[1]) * (k / 200)];
		if (inPath(point, live.fill)) break;
		const tone = inPath(point, neutral.top) || inPath(point, neutral.shine) ? "top" : inPath(point, neutral.shade) ? "shade" : "light";
		if (visible.at(-1) !== tone) visible.push(tone);
	}
	assert.deepEqual(visible, ["light", "top", "light"]);
});

// How far each vertex of a closed polygon stands off the chord between its neighbours (screen units): a facet's corner is a vertex far
// off it, a sampled curve keeps every vertex close.
const offChord = poly => poly.map((p, i) => {
	const a = poly[(i + poly.length - 1) % poly.length];
	const b = poly[(i + 1) % poly.length];
	const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
	return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / (Math.hypot(dx, dy) || 1);
});

test("shadows: a turned part's ground shadow is sampled to SHADOW_SAG, so its round ends draw as curves with no visible corner", () => {
	const k = cameraOf(P).k;
	for (const r of [0.5, 5, 20, 80]) {
		const n = shadowSteps(r, P);
		assert.ok(n >= 24 && r * k * (1 - Math.cos(Math.PI / n)) <= SHADOW_SAG + 1e-9, `r ${r}: ${n} samples keep each chord within ${SHADOW_SAG} of its arc`);
	}
	const step = shadowStep();
	const parts = [
		{ id: "sheath", kind: "lathe", axis: "x", up: [0, 0, 1], at: [0, 0, 20], profile: [[0, 20], [120, 20]], closed: false },
		{ id: "ball", kind: "sphere", at: [0, 0, 30], r: 20 },
		{ id: "pipe", kind: "tube", points: [[0, 0, 20], [60, 0, 20]], radius: 12 },
		{ id: "drum", kind: "cylinder", at: [0, 0, 0], size: [30, 30, 20] },
	];
	for (const part of parts) {
		for (const poly of castShadows(part, P, { step })) {
			// A vertex of a curve sampled to SHADOW_SAG stands at most about four sags off the chord spanning its two segments (an ellipse's
			// tip a little more); 16 samples a ring left vertices a unit or more off it at this scale: visible corners.
			const worst = Math.max(...offChord(poly));
			assert.ok(worst <= 5 * SHADOW_SAG, `${part.id}: a vertex stands ${worst.toFixed(2)} off its chord (${poly.length} points)`);
		}
	}
});

// Theme resolution for the rendered faces: a face's own paint in light; in dark, the CSS rule keyed on its tone name when there is
// one (runtime-css), against styles.css's dark block and the accent pair.
const STYLES = fs.readFileSync(new URL("../../styles.css", import.meta.url), "utf8");
const tokenBlock = selector => {
	const start = STYLES.indexOf(`${selector} {`);
	return Object.fromEntries([...STYLES.slice(start, STYLES.indexOf("}", start)).matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(match => [match[1], match[2]]));
};
const THEMES = (() => {
	const light = { ...tokenBlock(":root"), "--ill-accent": ACCENT.light.accent };
	return { light, dark: { ...light, ...tokenBlock('[data-theme="dark"]'), "--ill-accent": ACCENT.dark.accent } };
})();
const hexOf = (value, tokens) => {
	const mix = /^color-mix\(in srgb, var\((--[\w-]+)\) ([\d.]+)%, var\((--[\w-]+)\)\)$/.exec(value);
	const token = name => (assert.ok(tokens[name], `${name} resolves`), tokens[name]);
	if (!mix) return token(/^var\((--[\w-]+)\)$/.exec(value)[1]);
	const [a, b, p] = [token(mix[1]), token(mix[3]), Number(mix[2]) / 100];
	const channel = (hex, k) => Number.parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16);
	return `#${[0, 1, 2].map(k => Math.round(channel(a, k) * p + channel(b, k) * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
};
const luminance = hex => [0, 1, 2].reduce((sum, k) => {
	const c = Number.parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16) / 255;
	return sum + [0.2126, 0.7152, 0.0722][k] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}, 0);
function themed({ fill, tone }, theme) {
	const rule = theme === "dark" ? new RegExp(`\\[data-theme="dark"\\] :where\\(\\[data-vpk-engine="iso-kit"\\], svg\\[data-vpk-iso\\]\\) :where\\(\\[data-vpk-iso-tone="${tone}"\\]\\) \\{ fill: ([^;]+); \\}`).exec(ISO_CSS) : null;
	const hex = hexOf(rule ? rule[1] : fill, THEMES[theme]);
	return { hex, y: luminance(hex) };
}
// The face paths of one part (every piece of it) in painter order: { role, tone, fill, d }.
function facesOf(region, id) {
	const out = [];
	for (const group of region.matchAll(new RegExp(`<g data-vpk-iso-part="${id}(?::[\\w-]+)?"[^>]*>([\\s\\S]*?)</g>`, "g"))) {
		for (const [path] of group[1].matchAll(/<path [^>]*>/g)) {
			const role = /data-vpk-iso-role="(\w+)"/.exec(path)?.[1];
			if (!["fill", "shade", "top"].includes(role)) continue;
			out.push({ role, tone: /data-vpk-iso-tone="([\w-]+)"/.exec(path)[1], fill: /fill="([^"]+)"/.exec(path)[1], d: / d="([^"]+)"/.exec(path)[1] });
		}
	}
	return out;
}
const CABLE = loadBrief(new URL("./briefs/cutaway-section.json", import.meta.url).pathname);

test("light: on an accent turned part the highlight stripe is its lightest tone, then the flank, then the shade, in both themes", () => {
	// The cable's live core (a lying axis cylinder), and a focal tube and ball, which carry a shine the same way.
	const extra = { schema: "vpk-iso-brief/1", id: "turned-accent", figId: "FIG_404", title: "Turned", label: "Turned accent parts.", parts: [
		{ id: "pipe", kind: "tube", points: [[0, 0, 10], [60, 0, 10]], radius: 8 },
		{ id: "ball", kind: "sphere", at: [0, 40, 12], r: 12 },
		{ id: "base", kind: "slab", at: [-20, -20, 0], size: [100, 90, 2] },
	], focal: ["pipe", "ball"] };
	const cases = [[CABLE, "live"], [extra, "pipe"], [extra, "ball"]];
	for (const [brief, id] of cases) {
		const faces = facesOf(renderIsoFigure(brief).region, id);
		const stripe = faces.filter(face => face.role === "top");
		const flank = faces.find(face => face.role === "fill");
		const shade = faces.find(face => face.role === "shade");
		assert.ok(stripe.length && flank && shade, `${id}: a stripe, a flank and a shade`);
		for (const theme of ["light", "dark"]) {
			const [s, f, d] = [stripe[0], flank, shade].map(face => themed(face, theme));
			assert.ok(s.y > f.y && f.y > d.y, `${id} (${theme}): stripe ${s.hex} > flank ${f.hex} > shade ${d.hex}`);
		}
	}
});

test("light: a solid core's end face is a face of the solid — lighter than the page in dark, one step below its flank in both themes, all three cores alike", () => {
	const { region, scene } = renderIsoFigure(CABLE);
	for (const core of CABLE.parts.filter(part => part.kind === "cylinder")) {
		// The centre of the end face at +x, which the dimetric camera sees.
		const centre = iso([core.at[0] + core.size[2], core.at[1], core.at[2]], scene.P);
		const faces = facesOf(region, core.id);
		const end = faces.findLast(face => inPath(centre, face.d));
		const flank = faces.find(face => face.role === "fill");
		assert.ok(end, `${core.id}: a face covers the end's centre`);
		for (const theme of ["light", "dark"]) {
			const [e, f] = [themed(end, theme), themed(flank, theme)];
			assert.ok(e.y < f.y, `${core.id} (${theme}): the end ${e.hex} is a step below the flank ${f.hex}`);
			if (theme === "dark") assert.ok(e.y > luminance(THEMES.dark["--paper"]), `${core.id} (dark): the end ${e.hex} is lighter than the page ${THEMES.dark["--paper"]}`);
		}
	}
});

test("light: an upright turned part shows three tones, top > lit side > shade, accent and neutral alike, in both themes", () => {
	// An upright lathe (the dns capsule, a pan weight, a knob, a pulley): its flat top and the lit side under it meet at the rim, so
	// the edge between them has to be carried by tone as well as by the hairline. A neutral one is lightest on top (the raised
	// surface over tone 1 over the away side); the accent one keeps that order.
	const profile = [[0, 0], [0, 9], [8, 9], [10, 6], [10, 0]];
	const brief = { schema: "vpk-iso-brief/1", id: "upright-turned", figId: "FIG_405", title: "Upright", label: "Upright turned parts.", parts: [
		{ id: "base", kind: "slab", at: [-10, -10, 0], size: [90, 50, 2] },
		{ id: "weight", kind: "lathe", axis: "z", at: [15, 15, 2], profile },
		{ id: "plain", kind: "lathe", axis: "z", at: [55, 15, 2], profile },
	], focal: "weight" };
	const region = renderIsoFigure(brief).region;
	for (const id of ["weight", "plain"]) {
		const faces = facesOf(region, id);
		const top = faces.find(face => face.role === "top" && !/shine/.test(face.tone));
		const side = faces.find(face => face.role === "fill" && !/face/.test(face.tone));
		const shade = faces.find(face => face.role === "shade" && !/end/.test(face.tone));
		assert.ok(top && side && shade, `${id}: a flat top, a lit side and a shade`);
		for (const theme of ["light", "dark"]) {
			const [t, s, d] = [top, side, shade].map(face => themed(face, theme));
			assert.ok(t.y > s.y && s.y > d.y, `${id} (${theme}): top ${t.hex} > lit side ${s.hex} > shade ${d.hex}`);
		}
	}
});
