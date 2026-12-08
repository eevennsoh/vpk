// iso/cutaway — a turned part with a window cut into it (plan § 2 C): `cutaway: { from, to, wall, hatch? }` on a lathe, cone or
// cylinder. `from` → `to` are degrees around the axis, measured from the frame's u towards v (geometry.mjs frameFor: an upright part
// has u = +x, v = +y); `wall` is the shell's thickness, so the part is drawn as a shell of that thickness and its inside shows
// through the window. It becomes several pieces of one unit (`of`):
//   <id>:back     what the window shows of the shell (hollow.mjs): the inner wall in flat tone steps (deep where it tucks under the
//                 cut edge away from the light or where a part inside stands near it, lit where the window lets the light in), its
//                 rims, and the outer surface beside the window that the window's hull reaches past; painted before the contents.
//                 Never the whole outer lathe: past an open end or the far rim the window shows what stands behind the shell;
//   <id>:front    the outer lathe, clipped by the complement of the visible window (`window`; the emitter's even-odd clipPath),
//                 then the section faces at `from` and `to` that face the reader (role "cut", optional hatch), painted after the
//                 contents. Its detail rides here, so it is cut with the shell, and the runtime hits it outside the window only.
//                 An open profile's end that faces the reader is an opening: its bore joins the window (boreOpening) and the wall's
//                 ring there is a cut face like the section faces (endRing), one tone and hatch, meeting each section face along the
//                 radial edge they share; unless another part passes through it (openEndOf).
// Painter shapes: the front is the solid body (it stands in front of everything inside it), the back is the shell with the window
// and its near half removed (vendored sdf `cut`). Built on the vendored anatomy kit (MIT © 2026 Ryan,
// scripts/anatomy/vendor/LICENSE); the kit is imported, never edited.

import { iso, pathOf } from "../anatomy/vendor/kit/iso-kit.mjs";
import { add3, dot3, mul3, pointOf, tangentOf, viewOf } from "../anatomy/vendor/kit/lathe.mjs";
import * as A from "../anatomy/vendor/kit/audit.mjs";
import { hull, pointInPolygon } from "./core.mjs";
import { bodiesOf, boundsOf, partShapes, radiusAt } from "./geometry.mjs";
import { clipConvex } from "./layout.mjs";
import { hollowOf } from "./hollow.mjs";

const RAD = Math.PI / 180;
// Window arcs are sampled at least every ARC_STEP degrees (the chord's sagitta stays far below a pixel).
const ARC_STEP = 5;
export const CUTAWAY_KINDS = Object.freeze(["lathe", "cone", "cylinder"]);
// How far the window's hull reaches past the removed material's outline (screen units: a stroke and a half at the narrowest stage).
export const WINDOW_GROW = 1.5;
const KEYS = new Set(["from", "to", "wall", "hatch"]);
const isNum = value => typeof value === "number" && Number.isFinite(value);

// The outer profile [[s, r], …] of a cutaway kind and whether its ends are capped.
export function profileOf(part) {
	if (part.kind === "lathe") return { profile: part.profile.map(([s, r]) => [s, r]), closed: part.closed !== false };
	if (part.kind === "cone") return { profile: [[0, part.r0], [part.length, part.r1]], closed: true };
	return { profile: [[0, part.size[0]], [part.size[2], part.size[0]]], closed: true };
}

export function validateCutaway(part, at, push) {
	const c = part.cutaway;
	if (c === undefined) return;
	const where = `${at}.cutaway`;
	if (!CUTAWAY_KINDS.includes(part.kind)) return push(`${where} applies to turned parts (${CUTAWAY_KINDS.join(", ")})`);
	if (!c || typeof c !== "object" || Array.isArray(c)) return push(`${where} must be { from, to, wall, hatch? }`);
	for (const key of Object.keys(c)) if (!KEYS.has(key)) push(`${where}.${key} is not a cutaway field (from, to, wall, hatch)`);
	if (!isNum(c.from) || !isNum(c.to)) push(`${where}.from and to must be degrees around the axis`);
	else if (!(c.to > c.from && c.to - c.from < 360)) push(`${where} needs from < to and a window narrower than 360°`);
	if (!(isNum(c.wall) && c.wall > 0)) push(`${where}.wall must be > 0 (the shell's thickness)`);
	if (c.hatch !== undefined && !(isNum(c.hatch) && c.hatch >= 0.5)) push(`${where}.hatch is the section hatch spacing, ≥ 0.5`);
	if (part.tone === "glass") push(`${where}: a glass part shows its inside already; drop the cutaway or the tone`);
	if (part.hole !== undefined && part.hole !== null) push(`${where}: a cutaway shell takes wall, not hole`);
	if (part.kind === "lathe" && !Array.isArray(part.profile)) return;
	if (part.kind === "cone" && !(isNum(part.r0) && isNum(part.r1) && isNum(part.length))) return;
	if (part.kind === "cylinder" && !(Array.isArray(part.size) && part.size.every(isNum))) return;
	const { profile, closed } = profileOf(part);
	if (!isNum(c.wall)) return;
	if (!profile.some(([, r]) => r > c.wall)) push(`${where}.wall ${c.wall} leaves no cavity: it must be thinner than the widest radius`);
	if (closed && !(profile.at(-1)[0] - profile[0][0] > 2 * c.wall)) push(`${where}.wall ${c.wall} leaves no cavity between the capped ends`);
}

// The shell's meridian polygon (outer profile out, the inner wall back) and the cavity's meridian (the inner wall; capped to the
// axis when the ends are). Inner radii are the outer ones less the wall, at the outer profile's own points, so steps stay steps.
export function shellOf(profile, closed, wall) {
	const s0 = profile[0][0];
	const s1 = profile.at(-1)[0];
	const lo = closed ? s0 + wall : s0;
	const hi = closed ? s1 - wall : s1;
	const inside = r => Math.max(0, r - wall);
	const mid = profile.filter(([s]) => s > lo + 1e-9 && s < hi - 1e-9).map(([s, r]) => [s, inside(r)]);
	const inner = [[lo, inside(lo === s0 ? profile[0][1] : radiusAt(profile, lo))], ...mid, [hi, inside(hi === s1 ? profile.at(-1)[1] : radiusAt(profile, hi))]];
	const outer = closed ? [[s0, 0], ...profile, [s1, 0]] : profile.slice();
	const cavity = closed ? [[lo, 0], ...inner, [hi, 0]] : inner;
	return { section: [...outer, ...cavity.slice().reverse()], cavity, outer, inner };
}

const arc = (a0, a1) => {
	const n = Math.max(1, Math.ceil((a1 - a0) / ARC_STEP));
	return Array.from({ length: n + 1 }, (_, i) => (a0 + ((a1 - a0) * i) / n) * RAD);
};

// The visible window on screen: the hull of the outer surface's points inside the window angles that face the reader (each meridian
// segment's facing test is the vendored lathe's), or null when the window faces away and nothing of it shows. `grow` pushes the
// points strictly inside the window out from their ring's centre by that many screen units, so the clip also takes the outline of the
// material the window removed (half of a stroke on the hull's edge would show outside it); the edges at `from` and `to` stay put.
export function windowOf(F, outer, from, to, P, grow = 0) {
	const V = viewOf(P);
	const [aV, uV, vV] = [dot3(F.a, V), dot3(F.u, V), dot3(F.v, V)];
	const points = [];
	const angles = arc(from, to);
	const at = (s, r, angle, inside) => {
		const p = iso(pointOf(F, s, r, angle), P);
		if (!inside || !grow || r <= 1e-9) return p;
		const c = iso(pointOf(F, s, 0, angle), P);
		const d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
		return [p[0] + ((p[0] - c[0]) / d) * grow, p[1] + ((p[1] - c[1]) / d) * grow];
	};
	angles.forEach((angle, k) => {
		const [c, n] = [Math.cos(angle), Math.sin(angle)];
		const inside = k > 0 && k < angles.length - 1;
		for (let i = 0; i + 1 < outer.length; i++) {
			const [s0, r0] = outer[i];
			const [s1, r1] = outer[i + 1];
			const facing = (s1 - s0) * (c * uV + n * vV) - (r1 - r0) * aV;
			if (facing > 1e-6 * (Math.hypot(s1 - s0, r1 - r0) || 1)) points.push(at(s0, r0, angle, inside), at(s1, r1, angle, inside));
		}
	});
	const out = hull(points);
	return out.length >= 3 ? out : null;
}

// Hatch lines across a polygon in its own plane: parallel lines `spacing` apart at `angle` degrees, each clipped to the polygon
// (even-odd, so a concave section is hatched only inside). [[a, b], …] in the polygon's coordinates.
export function hatchSegments(poly, spacing, angle = 45) {
	const d = [Math.cos(angle * RAD), Math.sin(angle * RAD)];
	const n = [-d[1], d[0]];
	const across = poly.map(([x, y]) => x * n[0] + y * n[1]);
	const out = [];
	for (let k = Math.ceil(Math.min(...across) / spacing + 1e-9); k * spacing < Math.max(...across) - 1e-9; k++) {
		const c = k * spacing;
		const ts = [];
		poly.forEach((p, i) => {
			const j = (i + 1) % poly.length;
			const [pa, qa] = [across[i] - c, across[j] - c];
			if (pa < 0 === qa < 0) return;
			const q = poly[j];
			const t = pa / (pa - qa);
			ts.push((p[0] + (q[0] - p[0]) * t) * d[0] + (p[1] + (q[1] - p[1]) * t) * d[1]);
		});
		ts.sort((a, b) => a - b);
		for (let i = 0; i + 1 < ts.length; i += 2) out.push([ts[i], ts[i + 1]].map(t => [n[0] * c + d[0] * t, n[1] * c + d[1] * t]));
	}
	return out;
}

// An open profile has no caps, so its end that faces the reader is an opening: the bore [s, r] at that end (the outer radius less
// the wall). null when the profile is closed, the end is edge-on, the wall fills it, or another part passes through it (its
// bounds reach both sides of the end's plane and its centre or a sample lies inside the bore, like a column through a vessel's
// mouth): that end keeps its face, which reads as the shell closing round what passes through.
export function openEndOf(F, profile, closed, wall, P, others = []) {
	if (closed) return null;
	const aV = dot3(F.a, viewOf(P));
	if (Math.abs(aV) < 1e-6) return null;
	const out = aV > 0 ? 1 : -1;
	const [s, r] = out > 0 ? profile.at(-1) : profile[0];
	if (!(r - wall > 1e-6)) return null;
	const bore = r - wall;
	const across = other => {
		const { samples3, centre } = boundsOf(other);
		const local = point => {
			const d = [0, 1, 2].map(i => point[i] - F.o[i]);
			return { side: (dot3(d, F.a) - s) * out, radial: Math.hypot(dot3(d, F.u), dot3(d, F.v)) };
		};
		const points = samples3.map(local);
		return points.some(p => p.side > 1e-3) && points.some(p => p.side < -1e-3) && Math.min(local(centre).radial, ...points.map(p => p.radial)) < bore;
	};
	return others.some(across) ? null : [s, bore];
}

// The union of two overlapping convex polygons as one simple polygon, or null when they do not overlap. The union is star-shaped
// about any point both share, so its outline is the vertices of each outside the other plus the edge crossings, in angle order.
export function unionConvex(a, b) {
	const both = clipConvex(a, b);
	if (both.length < 3) return null;
	const c = [0, 1].map(k => both.reduce((sum, point) => sum + point[k], 0) / both.length);
	const points = [...a.filter(point => !pointInPolygon(point, b)), ...b.filter(point => !pointInPolygon(point, a))];
	a.forEach((p, i) => {
		const q = a[(i + 1) % a.length];
		b.forEach((r, j) => {
			const s = b[(j + 1) % b.length];
			const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
			if (Math.abs(d) < 1e-12) return;
			const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
			const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
			if (t >= 0 && t <= 1 && u >= 0 && u <= 1) points.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
		});
	});
	return points.sort((p, q) => Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(q[1] - c[1], q[0] - c[0]));
}

// The front's window grown by an open shell's near bore ([s, r] from openEndOf): the union of the two, or the window as it was
// when there is no bore or it does not meet the window. Like the window, the bore reaches `grow` screen units past its rim, so the
// clip takes the rim's chords and stroke (the end ring, drawn unclipped over it, covers the rest).
export function boreOpening(F, bore, P, window, grow = 0) {
	if (!bore) return window;
	const centre = iso(pointOf(F, bore[0], 0, 0), P);
	const ring = arc(0, 360).slice(0, -1).map(angle => {
		const p = iso(pointOf(F, bore[0], bore[1], angle), P);
		const d = Math.hypot(p[0] - centre[0], p[1] - centre[1]) || 1;
		return [p[0] + ((p[0] - centre[0]) / d) * grow, p[1] + ((p[1] - centre[1]) / d) * grow];
	});
	return unionConvex(window, ring) ?? window;
}

// An open end's ring, the wall cut across at s from radius r0 (the bore) to r1, over the angles the window leaves standing (`to`
// round to `from` + 360): the same cut as the section faces, so it takes their tone and hatch and meets each of them along the
// radial edge they share. Its polygon in the frame's (u, v) plane and on screen.
export function endRing(F, [s, r0, r1], from, to, P) {
	const angles = arc(to, from + 360);
	const plane = [...angles.map(a => [r1 * Math.cos(a), r1 * Math.sin(a)]), ...angles.slice().reverse().map(a => [r0 * Math.cos(a), r0 * Math.sin(a)])];
	const at = ([x, y]) => iso([0, 1, 2].map(i => F.o[i] + F.a[i] * s + x * F.u[i] + y * F.v[i]), P);
	return { plane, poly: plane.map(at), at };
}

// A sector of the frame's (u, v) plane from a0 to a1 degrees, radius R: the polygon of a vendored prism that cuts the shell.
const sector = (a0, a1, R) => [[0, 0], ...arc(a0, a1).map(a => [R * Math.cos(a), R * Math.sin(a)])];

// The vendored shapes a part stands in, for the inner wall of a cutaway shell it stands inside (hollow.mjs occludes the wall near
// them): another cutaway shell is its section turned round the axis less its window, so the wall behind its window stays open.
export function standingShapes(part) {
	const body = part.cutaway ? bodiesOf(part)?.[0] : null;
	if (!body || body.type !== "lathe" || part.tone === "glass") return part.tone === "glass" ? [] : partShapes(part);
	const { from, to, wall } = part.cutaway;
	const { profile, closed } = profileOf(part);
	const R = Math.max(...profile.map(([, r]) => r)) * 2 + 4;
	const cut = A.prism({ o: body.F.o, a: body.F.a, u: body.F.u, v: body.F.v }, sector(from, to, R), profile[0][0] - 1, profile.at(-1)[0] + 1);
	return [{ ...A.body(body.F, shellOf(profile, closed, wall).section), cut: [cut] }];
}

// Where a leader may land on a cutaway shell (scene.mjs anchorCandidates): the middle of the wall's thickness on each cut face that
// faces the reader (along each section face, round an open end that faces the reader) and the outer surface the window leaves
// standing, away from the corners, so a leader never ends on a corner, a sliver or the open window. Null when the window faces
// away and the part draws as the plain solid.
export function cutawayAnchors(part, P) {
	const body = bodiesOf(part)?.[0];
	if (!body || body.type !== "lathe") return null;
	const { F } = body;
	const { from, to, wall } = part.cutaway;
	const { profile, closed } = profileOf(part);
	const shell = shellOf(profile, closed, wall);
	if (!windowOf(F, shell.outer, from, to, P)) return null;
	const V = viewOf(P);
	const [s0, s1] = [profile[0][0], profile.at(-1)[0]];
	const along = [0.2, 0.35, 0.5, 0.65, 0.8].map(t => s0 + (s1 - s0) * t);
	const midWall = s => radiusAt(profile, s) - wall / 2;
	const out = [];
	[[from, 1], [to, -1]].forEach(([deg, sign]) => {
		if (dot3(mul3(tangentOf(F, deg * RAD), sign), V) > 1e-6) for (const s of along) out.push(pointOf(F, s, midWall(s), deg * RAD));
	});
	const inner = arc(to, from + 360).slice(1, -1);
	const aV = dot3(F.a, V);
	if (!closed && Math.abs(aV) > 1e-6) {
		const [s, r] = aV > 0 ? profile.at(-1) : profile[0];
		for (const angle of inner) out.push(pointOf(F, s, r - wall / 2, angle));
	}
	for (const angle of inner) {
		const R = [0, 1, 2].map(i => Math.cos(angle) * F.u[i] + Math.sin(angle) * F.v[i]);
		if (dot3(R, V) > 0.2) for (const s of along) out.push(pointOf(F, s, radiusAt(profile, s), angle));
	}
	return out.length ? out : null;
}

// A section face: the cut polygon on screen, its outline as a crease and, with `hatch`, hatch lines from its plane polygon.
function cutFace(plane, at, hatch) {
	const poly = plane.map(at);
	const hatched = hatch ? hatchSegments(plane, hatch).map(([a, b]) => pathOf([at(a), at(b)])).join("") : "";
	return { fill: null, top: null, shade: null, edge: null, cut: pathOf(poly, true), crease: pathOf([...poly, poly[0]]), hatch: hatched || null };
}

const overlaps = (a, b) => [0, 1, 2].every(i => a.min[i] <= b.max[i] && b.min[i] <= a.max[i]);

// One cutaway part → its pieces (kinds.mjs calls it with the part's lathe body, its solid shape, latheSolid() and the figure's
// other parts, which keep its near end shut where they pass through it and occlude its inner wall where they stand near it).
export function cutawayPieces(part, body, P, style, { shape, solidOf, others = [] }) {
	const { F } = body;
	const { from, to, wall, hatch } = part.cutaway;
	const { profile, closed } = profileOf(part);
	const shell = shellOf(profile, closed, wall);
	const bounds = boundsOf(part);
	const base = { kind: part.kind, plan: [bounds.plan], bottom: bounds.bottom, top: bounds.top };
	const outer = solidOf(body, P, { shading: style.shading, bevel: part.bevel ?? 0, steps: part.steps });
	const window = windowOf(F, shell.outer, from, to, P, WINDOW_GROW);
	// A window turned away from the reader shows nothing: the part draws as the plain solid it is.
	if (!window) return [{ ...base, id: part.id, of: undefined, solids: [outer], depthPoint: bounds.centre, shapes: [shape] }];
	const V = viewOf(P);
	const reach = Math.hypot(...bounds.max.map((v, i) => v - bounds.min[i])) / 2;
	// The back paints only what shows through the window (hollow.mjs): the inner wall in its tone steps, its rims, and the outer
	// surface beside the window where the window's hull reaches past it. Never the whole outer lathe: through an open end or past
	// the far rim the window shows what stands behind the shell.
	const inside = others.filter(other => overlaps(boundsOf(other), bounds)).flatMap(standingShapes);
	const hollow = hollowOf(F, shell, { from, to, closed, wall, P, shading: style.shading, inside });
	const back = [{ fill: null, top: null, shade: null, edge: hollow.edge, crease: hollow.crease, cavity: hollow.cavity }];
	if (hollow.outer) back.push(hollow.outer);
	const s0 = profile[0][0] - 1;
	const s1 = profile.at(-1)[0] + 1;
	const R = Math.max(...profile.map(([, r]) => r)) * 2 + 4;
	const plane = { o: F.o, a: F.a, u: F.u, v: F.v };
	const facingAt = Math.atan2(dot3(V, F.v), dot3(V, F.u)) / RAD;
	const cuts = [A.prism(plane, sector(from, to, R), s0, s1)];
	if (Math.hypot(dot3(V, F.u), dot3(V, F.v)) > 1e-3) cuts.push(A.prism(plane, sector(facingAt - 90, facingAt + 90, R), s0, s1));
	const pieces = [{ ...base, id: `${part.id}:back`, of: part.id, solids: back, depthPoint: add3(bounds.centre, mul3(V, -reach)), shapes: [{ ...A.body(F, shell.section), cut: cuts }], cutaway: "back" }];
	// The front: the outer lathe clipped to everything but the window (the emitter's clip group, with the part's detail), then the
	// cut faces that face the reader, unclipped, last. The face at `from` bounds the material below it, so its outward normal is
	// +tangent; the face at `to`, −tangent. One piece, so its painter shape is the solid body: it stands in front of all it holds.
	// An open shell's near end is its bore: the bore joins the window (clip, hit test and audit alike) and the wall's ring there is
	// a cut face like the section faces (endRing), drawn first, so each section face meets it along their shared radial edge.
	const solids = [{ ...outer, clipped: true }];
	const bore = openEndOf(F, profile, closed, wall, P, others);
	const opening = boreOpening(F, bore, P, window, WINDOW_GROW);
	if (bore && opening !== window) {
		const ring = endRing(F, [bore[0], bore[1], bore[1] + wall], from, to, P);
		solids.push(cutFace(ring.plane, ring.at, hatch));
	}
	[[from, 1], [to, -1]].forEach(([deg, sign]) => {
		const angle = deg * RAD;
		if (dot3(mul3(tangentOf(F, angle), sign), V) <= 1e-6) return;
		solids.push(cutFace(shell.section, ([s, r]) => iso(pointOf(F, s, r, angle), P), hatch));
	});
	pieces.push({ ...base, id: `${part.id}:front`, of: part.id, solids, depthPoint: add3(bounds.centre, mul3(V, reach)), shapes: [shape], cutaway: "front", window: opening, detailHost: true });
	return pieces;
}
