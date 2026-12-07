// iso/hollow — what a cutaway shell's back piece paints (plan § 2 C; cutaway.mjs): only what a reader can see through the window.
//   inner wall  the shell's inner surface on the material side of the window (the angles the window leaves standing) where it faces
//               the reader, in flat tone steps for a hollow: the inward normal is lit by the kit's one light (vendored lightOf, the
//               light the outside of every turned part is banded by), so the wall facing away from it (tucked under the cut edge
//               the light comes over) is the deep step, the rest the mid or lit step; a cell within reach of a part standing inside
//               the shell (vendored signed distance: the wall's thickness, or an eighth of the bore on a thin shell) is occluded by
//               it and takes the deep step too, and a lit cell within twice that reach drops to mid, so the wall steps down to an
//               occlusion as it does to its own shade. A strip narrower than SLIVER_DEG between two runs of another step takes theirs.
//   rims        the inner wall's edges: an open end's rim (an edge: the shell ends there) and its profile's corners (creases).
//   outer       the outer surface beside the window that faces the reader on its near side, for where the front's window hull
//               reaches past the window (a stepped or ribbed profile); never the outside of the far wall, which the wall hides.
// The cells are a grid over each meridian row and the material angles; a row is sliced along its length only where it has parts
// inside to occlude it. Built on the vendored anatomy kit (MIT © 2026 Ryan, scripts/anatomy/vendor/LICENSE); the kit is imported,
// never edited.

import { iso, pathOf } from "../anatomy/vendor/kit/iso-kit.mjs";
import { bandOf, dot3, lightOf, pointOf, viewOf } from "../anatomy/vendor/kit/lathe.mjs";
import * as A from "../anatomy/vendor/kit/audit.mjs";
import { isHighlight, rowLight } from "./light.mjs";

const RAD = Math.PI / 180;
// Degrees per cell round the axis.
export const CELL_DEG = 2.5;
// The longest cell along a row that has parts inside the shell, so where they occlude the wall follows them (world units).
const SLICE = 2;

// The tone step of an inner-wall cell from its inward normal's light score (vendored bands 0–4).
export const hollowStep = band => (band === 0 ? "deep" : band >= 3 ? "lit" : "mid");

// A run of one step narrower than SLIVER_DEG with the same other step on both sides (a strip of mid wall between the deep wall tucked
// under the cut edge and the deep wall a core occludes) read as a streak of light, not as a turn of the wall: it takes its neighbours'
// step. In place on one row of cell steps (null where the wall does not show).
export const SLIVER_DEG = 10;
export function fillSlivers(row, cells = Math.ceil(SLIVER_DEG / CELL_DEG)) {
	let j = 0;
	while (j < row.length) {
		let end = j;
		while (end + 1 < row.length && row[end + 1] === row[j]) end++;
		const [before, after] = [row[j - 1], row[end + 1]];
		if (row[j] && before && before === after && end - j + 1 < cells) row.fill(before, j, end + 1);
		j = end + 1;
	}
	return row;
}

// The angles the window leaves standing, from `to` round to `from` + 360, as cell edges in radians.
export function materialAngles(from, to, step = CELL_DEG) {
	const n = Math.max(1, Math.ceil((from + 360 - to) / step));
	return Array.from({ length: n + 1 }, (_, j) => (to + ((from + 360 - to) * j) / n) * RAD);
}

// A meridian is convex as a solid of revolution when the polygon it closes with the axis turns one way only; then no visible
// cell of its inner wall covers another, and the steps can be painted as one path each.
export function convexMeridian(meridian) {
	const poly = [[meridian[0][0], 0], ...meridian, [meridian.at(-1)[0], 0]];
	let sign = 0;
	for (let i = 0; i < poly.length; i++) {
		const [a, b, c] = [poly[i], poly[(i + 1) % poly.length], poly[(i + 2) % poly.length]];
		const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
		if (Math.abs(cross) < 1e-9) continue;
		if (sign && Math.sign(cross) !== sign) return false;
		sign = Math.sign(cross);
	}
	return true;
}

// One row's cells (`slices` along it, an angle cell each round it) → closed polygons on screen, one list per key: runs of slices
// in one column merge, and neighbouring columns with the same runs merge, so a band that runs the length of a row is one polygon.
// `keyOf(k, j)` → a key or null; `at(t, angle)` → the screen point at fraction t along the row.
function cellPolygons(slices, angles, keyOf, at) {
	const out = new Map();
	const close = ([key, k0, k1, j0], j1) => {
		const side = (t, a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => at(t, angles[a + Math.sign(b - a) * i]));
		if (!out.has(key)) out.set(key, []);
		out.get(key).push([...side(k0 / slices, j0, j1), ...side((k1 + 1) / slices, j1, j0)]);
	};
	let open = new Map();
	for (let j = 0; j + 1 < angles.length; j++) {
		const next = new Map();
		let run = null;
		for (let k = 0; k <= slices; k++) {
			const key = k < slices ? keyOf(k, j) : null;
			if (run && run.key === key) continue;
			if (run && run.key !== null) {
				const id = `${run.key}|${run.k}|${k - 1}`;
				next.set(id, open.get(id) ?? [run.key, run.k, k - 1, j]);
			}
			run = { key, k };
		}
		for (const [id, cell] of open) if (!next.has(id)) close(cell, j);
		open = next;
	}
	for (const cell of open.values()) close(cell, angles.length - 1);
	return out;
}

const polygonsPath = polys => polys.map(poly => pathOf(poly, true)).join("") || null;

// Arcs of the ring (s, r) over the angle cells where `on(j)` holds, as one path.
function arcsPath(F, s, r, angles, on, P) {
	const runs = [];
	let run = null;
	for (let j = 0; j + 1 < angles.length; j++) {
		if (on(j)) (run ??= [angles[j]]).push(angles[j + 1]);
		else if (run) runs.push(run), (run = null);
	}
	if (run) runs.push(run);
	return runs.map(list => pathOf(list.map(angle => iso(pointOf(F, s, r, angle), P)))).join("");
}

// How near a part must come to a shell's wall for the two to occlude each other: the wall's thickness, or an eighth of the bore on
// a thin shell. `inner` is shellOf()'s inner wall meridian.
const reachOf = (inner, wall) => Math.max(wall, 0.12 * Math.max(...inner.map(([, r]) => r)));

// How near the wall at `p` comes to the parts standing inside the shell (vendored signed distance), in reaches: under 1 a part
// occludes it (the deep step), under 2 it is in that part's penumbra (the lit step drops to mid), so an occlusion turns from deep
// through mid into lit like the wall's own turn from the light.
const nearness = (p, shapes, reach) => Math.min(Infinity, ...shapes.map(shape => A.sdf(shape, p))) / reach;

// The back piece's paint for one cutaway shell: { cavity: [{ d, tone }], edge, crease, outer: { fill, shade, top } | null }.
// `shell` is shellOf()'s, `inside` the vendored shapes of the parts that may stand in the cavity.
export function hollowOf(F, shell, { from, to, closed, wall, P, shading = true, inside = [] }) {
	const V = viewOf(P);
	const L = lightOf(P);
	const angles = materialAngles(from, to);
	const mid = angles.slice(0, -1).map((angle, j) => (angle + angles[j + 1]) / 2);
	const R = angle => [0, 1, 2].map(i => Math.cos(angle) * F.u[i] + Math.sin(angle) * F.v[i]);
	const reach = reachOf(shell.inner, wall);
	const rows = [];
	const cavity = shell.cavity;
	for (let i = 0; i + 1 < cavity.length; i++) {
		const [[s0, r0], [s1, r1]] = [cavity[i], cavity[i + 1]];
		const length = Math.hypot(s1 - s0, r1 - r0);
		if (length < 1e-9) continue;
		// The inward normal of the inner wall: the outward normal of the cavity's surface, reversed.
		const normal = angle => R(angle).map((c, k) => (-(s1 - s0) * c + (r1 - r0) * F.a[k]) / length);
		const seen = mid.map(angle => dot3(normal(angle), V) > 1e-6);
		if (!seen.some(Boolean)) continue;
		const band = mid.map(angle => bandOf(dot3(normal(angle), L)));
		const point = (t, angle) => pointOf(F, s0 + (s1 - s0) * t, r0 + (r1 - r0) * t, angle);
		const at = (t, angle) => iso(point(t, angle), P);
		const slices = inside.length ? Math.max(1, Math.ceil(length / SLICE)) : 1;
		const step = (k, j) => {
			if (!seen[j]) return null;
			const tone = hollowStep(band[j]);
			if (tone === "deep" || !inside.length) return tone;
			const near = nearness(point((k + 0.5) / slices, mid[j]), inside, reach);
			return near < 1 ? "deep" : near < 2 && tone === "lit" ? "mid" : tone;
		};
		const grid = Array.from({ length: slices }, (_, k) => fillSlivers(mid.map((_, j) => step(k, j))));
		const all = cellPolygons(1, angles, (_, j) => (seen[j] ? "all" : null), at).get("all") ?? [];
		const steps = cellPolygons(slices, angles, (k, j) => (grid[k][j] === "mid" ? null : grid[k][j]), at);
		// Far rows first, so on a stepped bore the nearer wall covers what it hides.
		const depth = dot3(pointOf(F, (s0 + s1) / 2, (r0 + r1) / 2, Math.atan2(-dot3(V, F.v), -dot3(V, F.u))), V);
		rows.push({ i, depth, seen, base: all, deep: steps.get("deep") ?? [], lit: steps.get("lit") ?? [] });
	}
	rows.sort((a, b) => a.depth - b.depth);
	const groups = convexMeridian(shell.inner) ? [rows] : rows.map(row => [row]);
	const out = [];
	for (const group of groups) {
		for (const [key, tone] of [["base", "mid"], ["lit", "lit"], ["deep", "deep"]]) {
			const d = polygonsPath(group.flatMap(row => row[key]));
			if (d) out.push({ d, tone });
		}
	}
	// Rims and corners: at each meridian vertex, over the angles where a row beside it shows. An open end is the shell's edge.
	const seenAt = new Map(rows.map(row => [row.i, row.seen]));
	let edge = "";
	let crease = "";
	cavity.forEach(([s, r, soft], i) => {
		if (r <= 1e-9 || soft) return;
		const before = seenAt.get(i - 1);
		const after = seenAt.get(i);
		if (!before && !after) return;
		const end = i === 0 || i === cavity.length - 1;
		if (!end) {
			const [p, q] = [cavity[i - 1], cavity[i + 1]];
			if (Math.abs((s - p[0]) * (q[1] - r) - (r - p[1]) * (q[0] - s)) < 1e-9) return;
		}
		const path = arcsPath(F, s, r, angles, j => Boolean(before?.[j] || after?.[j]), P);
		if (end && !closed) edge += path;
		else crease += path;
	});
	return { cavity: out, edge: edge || null, crease: crease || null, outer: outerBeside(F, shell.outer, closed, angles, mid, P, shading) };
}

// The outer surface on the material side that faces the reader on its near side (and a closed shell's end caps, which stand in
// front of the cavity), banded like a turned part's outside (kinds.mjs): the highlight its shine (or, on a row that faces up, its
// top; light.mjs), 0–1 the shade, the rest the light fill; a closed shell's end caps are lit as box faces (its end, or its face).
function outerBeside(F, outer, closed, angles, mid, P, shading) {
	const V = viewOf(P);
	const L = lightOf(P);
	const R = angle => [0, 1, 2].map(i => Math.cos(angle) * F.u[i] + Math.sin(angle) * F.v[i]);
	const polys = { all: [], shade: [], end: [], face: [], top: [], shine: [] };
	for (let i = 0; i + 1 < outer.length; i++) {
		const [[s0, r0], [s1, r1]] = [outer[i], outer[i + 1]];
		const length = Math.hypot(s1 - s0, r1 - r0);
		if (length < 1e-9) continue;
		const cap = closed && (i === 0 || i === outer.length - 2);
		const normal = angle => R(angle).map((c, k) => ((s1 - s0) * c - (r1 - r0) * F.a[k]) / length);
		const row = rowLight(F, outer[i], outer[i + 1], L);
		const key = mid.map(angle => {
			if (!(dot3(normal(angle), V) > 1e-6) || !(cap || dot3(R(angle), V) > 0)) return null;
			const lit = dot3(normal(angle), L);
			if (isHighlight(lit, row)) return row.along ? "shine" : "top";
			const flat = Math.abs(s1 - s0) < 1e-9;
			return bandOf(lit) <= 1 && shading ? (flat ? "end" : "shade") : flat ? "face" : "light";
		});
		if (!key.some(Boolean)) continue;
		const at = (t, angle) => iso(pointOf(F, s0 + (s1 - s0) * t, r0 + (r1 - r0) * t, angle), P);
		polys.all.push(...(cellPolygons(1, angles, (_, j) => (key[j] ? "all" : null), at).get("all") ?? []));
		const tones = cellPolygons(1, angles, (_, j) => (key[j] === "light" ? null : key[j]), at);
		for (const tone of ["shade", "end", "face", "top", "shine"]) polys[tone].push(...(tones.get(tone) ?? []));
	}
	if (!polys.all.length) return null;
	return { turned: true, fill: polygonsPath(polys.all), shade: polygonsPath(polys.shade), end: polygonsPath(polys.end), face: polygonsPath(polys.face), top: polygonsPath(polys.top), shine: polygonsPath(polys.shine), edge: null, crease: null };
}
