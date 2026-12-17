import assert from "node:assert/strict";
import test from "node:test";

import { buildPlan, createFrameSampler, effectDurationMs, frameToProps, gradientTextStyle, staggerSlots, willChangeFor } from "./lib.ts";

test("staggerSlots: normal mode is identity order", () => {
	assert.deepEqual(staggerSlots(4, "normal"), [0, 1, 2, 3]);
});

test("staggerSlots: center-out reveals middle first and radiates outward", () => {
	// n=5, center=2: order by distance [2,1,3,0,4] -> position->slot map.
	assert.deepEqual(staggerSlots(5, "center-out"), [3, 1, 0, 2, 4]);
});

test("buildPlan: per-word keeps spaces static and staggers only words", () => {
	const plan = buildPlan("a bb\ncc", "word");
	assert.equal(plan.count, 3);
	assert.equal(plan.lines.length, 2);

	const [first, second] = plan.lines;
	assert.deepEqual(
		first.map((t) => ({ text: t.text, animate: t.animate, slot: t.slot })),
		[
			{ text: "a", animate: true, slot: 0 },
			{ text: " ", animate: false, slot: -1 },
			{ text: "bb", animate: true, slot: 1 },
		],
	);
	assert.deepEqual(
		second.map((t) => ({ text: t.text, animate: t.animate, slot: t.slot })),
		[{ text: "cc", animate: true, slot: 2 }],
	);
});

test("buildPlan: per-character leaves space glyphs unstaggered", () => {
	const plan = buildPlan("ab c", "char");
	assert.equal(plan.count, 3);
	const slots = plan.lines[0].map((t) => t.slot);
	assert.deepEqual(slots, [0, 1, -1, 2]);
});

test("buildPlan: per-line treats each line as one animated unit", () => {
	const plan = buildPlan("x\ny", "line");
	assert.equal(plan.count, 2);
	assert.deepEqual(
		plan.lines.map((line) => line.map((t) => ({ text: t.text, slot: t.slot }))),
		[[{ text: "x", slot: 0 }], [{ text: "y", slot: 1 }]],
	);
});

test("frameToProps: maps blur to a filter string and passes transforms through", () => {
	assert.deepEqual(frameToProps({ opacity: 0, y: 16, blur: 12 }), {
		opacity: 0,
		y: 16,
		filter: "blur(12px)",
	});
	assert.deepEqual(frameToProps({ opacity: 1, x: 0, scale: 1 }), { opacity: 1, x: 0, scale: 1 });
});

test("the playhead samples each unit at its own stagger offset", () => {
	const sample = createFrameSampler({
		from: { opacity: 0, y: 20, blur: 10 },
		to: { opacity: 1, y: 0, blur: 0 },
		easing: [0, 0, 1, 1],
	});
	assert.equal(effectDurationMs({ durationMs: 200, staggerMs: 80 }, 3), 360);
	assert.deepEqual(sample(100, 200, 0), { opacity: 0.5, y: 10, blur: 5 });
	assert.deepEqual(sample(100, 200, 160), { opacity: 0, y: 20, blur: 10 });
	assert.deepEqual(sample(360, 200, 160), { opacity: 1, y: 0, blur: 0 });
});

test("the typewriter reveal holds opacity until the end of each unit", () => {
	const sample = createFrameSampler({ from: { opacity: 0 }, to: { opacity: 1 }, easing: [0, 0, 1, 1], stepped: true });
	assert.equal(sample(278, 200, 80).opacity, 0);
	assert.ok(Math.abs((sample(279, 200, 80).opacity ?? 0) - 0.5) < 1e-8);
	assert.equal(sample(280, 200, 80).opacity, 1);
});

test("willChangeFor: lists only animated GPU-friendly properties", () => {
	assert.equal(willChangeFor({ opacity: 0, y: 16, blur: 12 }, { opacity: 1, y: 0, blur: 0 }), "opacity, transform, filter");
	assert.equal(willChangeFor({ opacity: 0 }, { opacity: 1 }), "opacity");
	assert.equal(willChangeFor({ x: -48 }, { x: 0 }), "transform");
});

test("buildPlan: colorIndex follows reading order even when stagger reorders slots", () => {
	// center-out reorders the delay slots, but colours must still read L->R.
	const plan = buildPlan("abc", "char", "center-out");
	const tokens = plan.lines[0];
	assert.deepEqual(
		tokens.map((t) => ({ slot: t.slot, colorIndex: t.colorIndex })),
		[
			{ slot: 1, colorIndex: 0 },
			{ slot: 0, colorIndex: 1 },
			{ slot: 2, colorIndex: 2 },
		],
	);
});

test("buildPlan: static (whitespace) tokens get colorIndex -1", () => {
	const plan = buildPlan("a b", "char");
	assert.deepEqual(plan.lines[0].map((t) => t.colorIndex), [0, -1, 1]);
});

test("gradientTextStyle: two+ stops clip a left-to-right gradient onto the text", () => {
	assert.deepEqual(gradientTextStyle(["#1868db", "#fca700"]), {
		backgroundImage: "linear-gradient(to right, #1868db, #fca700)",
		backgroundClip: "text",
		WebkitBackgroundClip: "text",
		color: "transparent",
	});
});

test("gradientTextStyle: a single stop degrades to a flat colour (no invalid 1-stop gradient)", () => {
	assert.deepEqual(gradientTextStyle(["#1868db"]), { color: "#1868db" });
	assert.deepEqual(gradientTextStyle([]), {});
});
