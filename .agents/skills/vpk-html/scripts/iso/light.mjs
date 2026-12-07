// iso/light — where a turned surface takes the top tone (illustrations.md § 4 "Turned parts"). The vendored lathe bands each meridian
// row by the kit's one light (vendored lightOf, bands 0–4) and paints band 4 in the top tone; on a lying cylinder band 4 spans about
// half its girth, so a core seen from above, or half hidden by its neighbour, read as a flat white strip. Here a row takes the top
// tone only around its highlight: in band 4 and within HIGHLIGHT_SPREAD of the brightest light score the row reaches. A lying
// cylinder then carries a highlight stripe about 35° wide (the width of a tube's shine), with the light side's tone on either flank
// and the shade beyond, so it turns from light to shade wherever it shows. Only a row that runs more along the axis than across it
// (a cylinder's side, a steep cone) is narrowed so, and its stripe is the solid's `shine`; one that runs more across it (a flat cap,
// a shallow cone or roof) faces up like a top and keeps all of band 4 as its `top`. A flat face is split out of the shade as the
// solid's `end` and out of the light bands as its `face` (splitFlat), so it is lit as a box face is. Built on the vendored anatomy kit (MIT © 2026 Ryan, scripts/anatomy/vendor/LICENSE); the
// kit is imported, never edited.

import { iso, pathOf } from "../anatomy/vendor/kit/iso-kit.mjs";
import { bandOf, dot3, lightOf, pointOf, viewOf } from "../anatomy/vendor/kit/lathe.mjs";

const TAU = Math.PI * 2;
// How far below its row's brightest score a cell may fall and still take the top tone (vendored light score, −1…1).
export const HIGHLIGHT_SPREAD = 0.04;

// The light across one meridian row of a frame F: lit(angle) = amp · cos(angle − the light's angle) + axial; `max` is the brightest
// it gets round the row.
export function rowLight(F, [s0, r0], [s1, r1], L) {
	const length = Math.hypot(s1 - s0, r1 - r0) || 1;
	const amp = ((s1 - s0) / length) * Math.hypot(dot3(F.u, L), dot3(F.v, L));
	const axial = (-(r1 - r0) * dot3(F.a, L)) / length;
	return { amp, axial, max: Math.abs(amp) + axial, along: Math.abs(s1 - s0) > Math.abs(r1 - r0) };
}

// Does a cell lit `lit` take the top tone, in a row whose brightest is `max` and that runs `along` the axis (rowLight)?
export const isHighlight = (lit, { max, along }) => bandOf(lit) >= 4 && (!along || lit >= max - HIGHLIGHT_SPREAD);

// The top-tone cells of a lathe's meridian rows (`n` cells round, on the vendored lathe's grid), one closed path per run of cells:
// `shine`, the highlight stripe of the rows that run along the axis, and `top`, the band 4 of the rows that face up like a top.
export function highlightOf(meridian, F, P, n) {
	const V = viewOf(P);
	const L = lightOf(P);
	const [aV, uV, vV] = [dot3(F.a, V), dot3(F.u, V), dot3(F.v, V)];
	const [aL, uL, vL] = [dot3(F.a, L), dot3(F.u, L), dot3(F.v, L)];
	const out = { top: [], shine: [] };
	for (let i = 0; i + 1 < meridian.length; i++) {
		const [s0, r0] = meridian[i];
		const [s1, r1] = meridian[i + 1];
		const [ds, dr] = [s1 - s0, r1 - r0];
		const length = Math.hypot(ds, dr);
		if (length < 1e-9) continue;
		const row = rowLight(F, meridian[i], meridian[i + 1], L);
		const on = Array.from({ length: n }, (_, j) => {
			const t = ((j + 0.5) / n) * TAU;
			const [c, s] = [Math.cos(t), Math.sin(t)];
			const facing = ds * (c * uV + s * vV) - dr * aV;
			const lit = (ds * (c * uL + s * vL) - dr * aL) / length;
			return facing > 1e-6 * length && isHighlight(lit, row);
		});
		for (const [j0, j1] of runsOf(on)) {
			const a = [];
			const b = [];
			for (let j = j0; j <= j1 + 1; j++) {
				const t = (j / n) * TAU;
				a.push(iso(pointOf(F, s0, r0, t), P));
				b.push(iso(pointOf(F, s1, r1, t), P));
			}
			out[row.along ? "shine" : "top"].push(pathOf([...a, ...b.reverse()], true));
		}
	}
	return { top: out.top.join(""), shine: out.shine.join("") };
}

// A turned part's flat faces (illustrations.md § 4 "Turned parts"): the cells of its flat rows (an end cap, a shoulder, a disc's face:
// a row that keeps one station along the axis), split out of one of the vendored lathe's band paths. A flat face does not turn, so it
// is lit as a box face is; only the curved rows take the turned tones. From the shade it is the solid's `end`, painted as a face of
// the solid rather than as its away side (which in dark falls below the page, so a round end read as the bore of a tube); from the
// light bands it is its `face`. `path` is joined subpaths on the grid of `n` cells; a subpath is flat when every vertex lies on one
// flat row's two rings.
export function splitFlat(path, meridian, F, P, n) {
	if (!path) return { flat: null, curved: null };
	const at = point => pathOf([point]).slice(1);
	const flats = [];
	for (let i = 0; i + 1 < meridian.length; i++) {
		const [[s0, r0], [s1, r1]] = [meridian[i], meridian[i + 1]];
		if (Math.abs(s1 - s0) > 1e-9 || Math.abs(r1 - r0) < 1e-9) continue;
		flats.push(new Set([r0, r1].flatMap(r => Array.from({ length: n }, (_, j) => at(iso(pointOf(F, s0, r, (j / n) * TAU), P))))));
	}
	const parts = { flat: [], curved: [] };
	for (const sub of path.split(/(?=M)/)) {
		const points = sub.replace(/Z/g, "").slice(1).split("L");
		parts[flats.some(set => points.every(point => set.has(point))) ? "flat" : "curved"].push(sub);
	}
	return { flat: parts.flat.join("") || null, curved: parts.curved.join("") || null };
}

// Runs of true cells round a ring, as [first, last] (last may pass n when a run wraps through cell 0).
function runsOf(on) {
	const n = on.length;
	if (on.every(Boolean)) return [[0, n - 1]];
	const start = on.findIndex((value, j) => !value && on[(j + 1) % n]);
	if (start < 0) return [];
	const out = [];
	let run = null;
	for (let k = 1; k <= n; k++) {
		const j = start + k;
		if (on[j % n]) (run ??= [j, j])[1] = j;
		else if (run) out.push(run), (run = null);
	}
	if (run) out.push(run);
	return out;
}
