// A cutaway shell seen from inside (plan § 2 C; hollow.mjs, cutaway.mjs): the inner wall's flat tone steps (deep under the cut
// edge away from the light and where a part inside stands near it, lit where the window lets the light in), the open end's ring cut
// like the section faces, the corners where they meet, and where leaders land on the shell.
import assert from "node:assert/strict";
import test from "node:test";
import { cutawayAnchors, endRing, shellOf, windowOf } from "./cutaway.mjs";
import { convexMeridian, hollowOf, hollowStep, materialAngles } from "./hollow.mjs";
import { renderSvg } from "./emit.mjs";
import { bodiesOf, bodyShape, frameFor } from "./geometry.mjs";
import { CAVITY_STEPS, CUT_TONE, rolesFor } from "./palette.mjs";
import { ISO_CSS } from "./runtime-css.mjs";
import { buildScene } from "./scene.mjs";
import { pointInPolygon } from "./core.mjs";
import { signedArea } from "./polygon.mjs";
import { iso } from "../anatomy/vendor/kit/iso-kit.mjs";
import { bandOf, dot3, lightOf, pointOf, viewOf } from "../anatomy/vendor/kit/lathe.mjs";

const P = { origin: [0, 0], scale: 4, azimuth: 45, elevation: 30 };
const RAD = Math.PI / 180;
// The cable: a sheath along x, cut open along its top and its near side, three cores inside.
const F = frameFor([0, 0, 20], "x", [0, 0, 1]);
const CUT = { from: -120, to: 30, wall: 3 };
const PROFILE = [[0, 20], [120, 20]];
const shell = shellOf(PROFILE, false, CUT.wall);
const SHEATH = { id: "sheath", kind: "lathe", axis: "x", up: [0, 0, 1], at: [0, 0, 20], profile: PROFILE, closed: false, cutaway: { ...CUT, hatch: 1.4 } };
const coreAt = (id, y) => ({ id, kind: "cylinder", axis: "x", up: [0, 0, 1], at: [0, y, 20], size: [5, 5, 120] });
const CABLE = { schema: "vpk-iso-brief/1", id: "hw", figId: "FIG_402", title: "Cable", label: "A cut-open cable.", emphasis: "accent", focal: "live", parts: [SHEATH, coreAt("live", 0), coreAt("neutral", -11), coreAt("earth", 11)] };

// Each closed subpath of a path's d as a polygon.
const polygonsOf = d => (d ?? "").split("M").filter(Boolean).map(chunk => chunk.replace(/Z/g, "").trim().split("L").map(pair => pair.trim().split(/[\s,]+/).map(Number)));
const inPath = (point, d) => polygonsOf(d).some(poly => pointInPolygon(point, poly));
const stepAt = (cavity, point) => cavity.filter(step => inPath(point, step.d)).map(step => step.tone).at(-1) ?? null;
// The inner wall's mid-length point at `deg` on screen, nudged off the cell edges.
const wallAt = (deg, s = 60) => iso(pointOf(F, s, shell.inner[0][1], deg * RAD), P);
const inwardBand = deg => {
	const R = [0, 1, 2].map(i => Math.cos(deg * RAD) * F.u[i] + Math.sin(deg * RAD) * F.v[i]);
	return { seen: dot3(R, viewOf(P)) < 0, band: bandOf(-dot3(R, lightOf(P))) };
};

test("hollow: tone steps from the light band, material angles from `to` round to `from` + 360, convex meridians", () => {
	assert.equal(hollowStep(0), "deep");
	assert.equal(hollowStep(1), "mid");
	assert.equal(hollowStep(2), "mid");
	assert.equal(hollowStep(3), "lit");
	assert.equal(hollowStep(4), "lit");
	const angles = materialAngles(-120, 30, 10);
	assert.equal(angles.length, 22);
	assert.ok(Math.abs(angles[0] - 30 * RAD) < 1e-12 && Math.abs(angles.at(-1) - 240 * RAD) < 1e-12);
	assert.ok(convexMeridian([[0, 17], [120, 17]]));
	assert.ok(convexMeridian([[0, 5], [10, 9], [20, 5]]), "a barrel");
	assert.ok(!convexMeridian([[0, 9], [10, 5], [20, 9]]), "a waist");
});

test("hollow: the inner wall is darker than the outside, in three flat steps that hold in dark theme", () => {
	const outside = rolesFor({});
	assert.deepEqual(Object.keys(CAVITY_STEPS), ["lit", "mid", "deep"]);
	for (const step of Object.values(CAVITY_STEPS)) {
		assert.ok(![outside.top.fill, outside.fill.fill, outside.shade.fill].includes(step.fill), `${step.fill} is not an outside face`);
		assert.doesNotMatch(step.fill, /gradient|url\(|opacity/);
		// Each step rides a tone name the dark theme already overrides, so the inlined CSS is unchanged.
		assert.match(ISO_CSS, new RegExp(`\\[data-theme="dark"\\][^\\n]*\\[data-vpk-iso-tone="${step.tone}"\\]`), step.tone);
	}
	assert.notEqual(CAVITY_STEPS.deep.fill, CUT_TONE, "the deep wall is not the cut tone");
	assert.equal(CAVITY_STEPS.deep.tone, "dark", "deep takes the darkest dark-theme face");
});

test("hollow: the wall tucked under the upper cut edge is the deep step, the wall the window lights is the lit step", () => {
	const { cavity, edge, crease } = hollowOf(F, shell, { from: CUT.from, to: CUT.to, closed: false, wall: CUT.wall, P });
	assert.deepEqual(cavity.map(step => step.tone), ["mid", "lit", "deep"], "base first, then the steps over it");
	// Just under the upper cut edge (the `to` face, where the wall comes into view past 39°) the inward normal turns from the light.
	assert.deepEqual(inwardBand(45), { seen: true, band: 0 });
	assert.equal(stepAt(cavity, wallAt(45)), "deep");
	// Low on the far wall the window lets the light in.
	const lit = [150, 160, 170, 180, 190].find(deg => inwardBand(deg).seen && inwardBand(deg).band >= 3);
	assert.ok(lit, "some far wall faces the light");
	assert.equal(stepAt(cavity, wallAt(lit)), "lit");
	assert.ok(edge, "the open ends' rims are edges");
	assert.equal(crease, null, "a plain tube has no inner corners");
});

test("hollow: where a part inside stands near the wall, the wall is occluded and takes the deep step", () => {
	const options = { from: CUT.from, to: CUT.to, closed: false, wall: CUT.wall, P };
	const bare = hollowOf(F, shell, options).cavity;
	// A core lying against the far wall at 120°, 1 unit clear of it.
	const deg = 120;
	const centre = pointOf(F, 0, shell.inner[0][1] - 6, deg * RAD);
	const core = bodiesOf({ ...coreAt("core", 0), at: centre })[0];
	const near = hollowOf(F, shell, { ...options, inside: [bodyShape(core)] }).cavity;
	const point = wallAt(deg);
	assert.notEqual(stepAt(bare, point), "deep", "without the core the wall there is lit or mid");
	assert.equal(stepAt(near, point), "deep", "beside the core it is occluded");
	assert.notEqual(stepAt(near, wallAt(deg + 60)), "deep", "away from the core it is not");
});

test("cutaway: the open end's ring and the long section faces are one cut treatment, joined at the four corners", () => {
	const scene = buildScene(CABLE);
	const front = scene.pieces.find(piece => piece.id === "sheath:front");
	const cuts = front.solids.filter(solid => solid.cut);
	assert.equal(cuts.length, 3, "the near end's ring and the faces at `from` and `to`");
	for (const solid of cuts) {
		assert.equal(solid.fill, null);
		assert.ok(solid.crease && solid.hatch, "each with its outline crease and hatch");
	}
	const svg = renderSvg(scene);
	const faces = [...svg.matchAll(/<path data-vpk-iso-role="cut"[^>]*>/g)].map(([tag]) => tag.replace(/ d="[^"]*"/, ""));
	assert.equal(faces.length, 3);
	assert.equal(new Set(faces).size, 1, "one tone and fill for all three");
	// The corners: the ring's radial edges at `to` and at `from` + 360 are the section faces' edges at the near end.
	const end = PROFILE.at(-1)[0];
	const ring = endRing(F, [end, PROFILE.at(-1)[1] - CUT.wall, PROFILE.at(-1)[1]], CUT.from, CUT.to, P);
	const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
	const half = ring.poly.length / 2;
	for (const [deg, outer, inner] of [[CUT.to, ring.poly[0], ring.poly.at(-1)], [CUT.from, ring.poly[half - 1], ring.poly[half]]]) {
		assert.ok(close(outer, iso(pointOf(F, end, PROFILE.at(-1)[1], deg * RAD), P)), `outer corner at ${deg}°`);
		assert.ok(close(inner, iso(pointOf(F, end, PROFILE.at(-1)[1] - CUT.wall, deg * RAD), P)), `inner corner at ${deg}°`);
	}
	assert.ok(Math.abs(signedArea(ring.plane)) > 0, "the ring is a face, not a line");
	assert.equal(front.solids.filter(solid => solid.crease && !solid.fill && !solid.cut).length, 0, "no rim crease to hook past a corner");
});

test("cutaway: the back paints only what the window shows, never the outer lathe behind an open end", () => {
	const back = buildScene(CABLE).pieces.find(piece => piece.id === "sheath:back");
	assert.equal(back.solids[0].fill, null, "the inner wall carries no outer fill");
	assert.deepEqual(back.solids[0].cavity.map(step => step.tone), ["mid", "lit", "deep"]);
	// The far end's annulus faces away; the paper shows through the open end beyond the far rim.
	const far = iso([0, 0, 20 + shell.inner[0][1] + 0.5], P);
	assert.ok(!back.solids.some(solid => [solid.fill, ...(solid.cavity ?? []).map(step => step.d)].some(d => inPath(far, d))), "nothing paints the far end's wall face");
});

test("cutaway: the window grows past the removed material's outline, so no half stroke shows inside it", () => {
	const plain = windowOf(F, shell.outer, CUT.from, CUT.to, P);
	const grown = windowOf(F, shell.outer, CUT.from, CUT.to, P, 1.5);
	assert.ok(Math.abs(signedArea(grown)) > Math.abs(signedArea(plain)));
	for (const point of plain) assert.ok(pointInPolygon(point, grown) || grown.some(q => Math.hypot(q[0] - point[0], q[1] - point[1]) < 1e-9), String(point));
});

test("cutaway: leaders land mid-wall on a cut face or on the outer surface, never on a corner or the window", () => {
	const anchors = cutawayAnchors(SHEATH, P);
	assert.ok(anchors.length > 0);
	const [r0, r1] = [PROFILE[0][1] - CUT.wall, PROFILE[0][1]];
	for (const point of anchors) {
		const d = [0, 1, 2].map(i => point[i] - F.o[i]);
		const s = dot3(d, F.a);
		const r = Math.hypot(dot3(d, F.u), dot3(d, F.v));
		const angle = (Math.atan2(dot3(d, F.v), dot3(d, F.u)) / RAD + 360) % 360;
		assert.ok(r >= r0 - 1e-9 && r <= r1 + 1e-9, `r ${r} in the wall`);
		const onEnd = Math.abs(s - PROFILE.at(-1)[0]) < 1e-9;
		assert.ok(onEnd || (s >= 24 - 1e-9 && s <= 96 + 1e-9), `s ${s} away from the ends`);
		if (onEnd) assert.ok(Math.abs(r - (r0 + r1) / 2) < 1e-9, "mid-ring on the open end");
		if (onEnd) assert.ok(angle > CUT.to && angle < CUT.from + 360, "between the ring's corners");
	}
	assert.equal(cutawayAnchors({ ...SHEATH, cutaway: { from: 100, to: 200, wall: 3 } }, P), null, "a window turned away: the plain solid's anchors");
});
