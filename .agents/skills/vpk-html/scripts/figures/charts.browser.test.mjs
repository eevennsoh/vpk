// Flat-look chart interaction (references/charts.md § Wire interaction): the shared data-vpk-chart-runtime gives every
// flat chart one highlight and one tooltip placement. The charts are discovered: every assets/diagrams/*.html whose chart
// root carries data-vpk-chart-look="flat" is tested, so a migrated chart needs no edit here. A flat diagram (the root also
// carries data-vpk-diagram, references/diagrams.md) takes every assertion but one: its tooltips need not hold a number,
// because a step or state has no value; instead each must say more than the node's own label. Opt-in like the rest of the
// browser suite; needs Playwright Chromium and the unsandboxed shell:
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/charts.browser.test.mjs
//   VPK_HTML_CHART=line-chart VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/charts.browser.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// VPK_HTML_DIAGRAMS points the suite at another copy of the diagrams (for example HEAD’s, to see a test fail before a fix).
const DIAGRAMS = process.env.VPK_HTML_DIAGRAMS ? path.resolve(process.env.VPK_HTML_DIAGRAMS) : path.resolve(HERE, "..", "..", "assets", "diagrams");
const FLAT_ROOT = /<svg\b[^>]*\sdata-vpk-chart[\s>=][^>]*>/;

// Every diagram whose chart root opts into the flat look.
export function discoverFlatCharts(directory = DIAGRAMS) {
	return fs.readdirSync(directory)
		.filter(name => name.endsWith(".html"))
		.filter(name => {
			const root = fs.readFileSync(path.join(directory, name), "utf8").match(FLAT_ROOT)?.[0] ?? "";
			return /\sdata-vpk-chart-look=["']flat["']/.test(root);
		})
		.map(name => name.slice(0, -".html".length))
		.sort();
}

const ONLY = process.env.VPK_HTML_CHART;
const FLAT_CHARTS = discoverFlatCharts().filter(name => !ONLY || name === ONLY);
const skip = process.env.VPK_HTML_BROWSER === "1" ? false : "set VPK_HTML_BROWSER=1 to run the browser suite";
const NEAR = 16;

test("the flat charts are discovered from their chart roots", () => {
	const names = discoverFlatCharts();
	for (const name of ["box-plot", "histogram", "line-chart", "stacked-area", "calendar-heatmap", "flowchart"]) assert.ok(names.includes(name), name);
	// The fixture keeps the earlier look's case: a chart root without the flat opt-in is not tested as flat.
	const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-flat-discovery-"));
	fs.writeFileSync(path.join(fixture, "earlier.html"), `<style>.vpk-chart[data-vpk-chart-look="flat"] {}</style><svg class="vpk-chart" data-vpk-chart aria-label="x"></svg>`);
	fs.writeFileSync(path.join(fixture, "flat.html"), `<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" aria-label="x"></svg>`);
	assert.deepEqual(discoverFlatCharts(fixture), ["flat"], "only a chart root that opts in is discovered, not a page whose CSS names the look");
});

let browser;
before(async () => {
	if (skip) return;
	const { chromium } = await import("@playwright/test");
	browser = await chromium.launch();
});
after(async () => {
	await browser?.close();
});

const chartUrl = name => pathToFileURL(path.join(DIAGRAMS, `${name}.html`)).href;

// A page with the chart, either standalone or inside an iframe on a scrolled host page, scrolled so the chart sits near the
// top of its viewport with the page above it scrolled away. Returns the frame that holds the chart and offset(), the frame's
// current position in page coordinates (a scrollIntoView inside the frame also scrolls the host, so read it after aiming).
async function openChart(name, { width = 1280, height = 900, iframe = false, touch = false } = {}) {
	const page = await browser.newPage({ viewport: { width, height }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
	const errors = [];
	page.on("pageerror", error => errors.push(String(error)));
	let frame = page.mainFrame();
	let offset = async () => ({ x: 0, y: 0 });
	if (iframe) {
		const host = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "vpk-chart-host-")), "host.html");
		const frameWidth = Math.min(1000, width - 40);
		fs.writeFileSync(host, `<!doctype html><body style="margin:0"><div style="height:500px"></div><iframe src="${chartUrl(name)}" style="display:block;margin-left:24px;border:0;width:${frameWidth}px;height:${height - 120}px"></iframe><div style="height:1500px"></div></body>`);
		await page.goto(pathToFileURL(host).href);
		await page.evaluate(() => window.scrollTo(0, 440));
		const element = await page.waitForSelector("iframe");
		frame = await element.contentFrame();
		await frame.waitForSelector("[data-vpk-chart] [data-vpk-point]");
		offset = async () => { const box = await element.boundingBox(); return { x: box.x, y: box.y }; };
	} else {
		await page.goto(chartUrl(name));
	}
	await frame.evaluate(() => {
		const spacer = document.createElement("div");
		spacer.style.height = "1600px";
		document.body.appendChild(spacer);
		document.querySelector("[data-vpk-chart]").scrollIntoView({ block: "start" });
		window.scrollBy(0, -24);
	});
	await frame.waitForFunction(() => window.scrollY > 0 && !document.getAnimations().some(animation => animation.playState === "running" && !(animation instanceof CSSTransition)), null, { timeout: 5000 }).catch(() => {});
	return { page, frame, offset, errors };
}

// The highlight eases in over 140 ms; read it once the transitions have settled.
const settled = frame => frame.waitForFunction(() => !document.getAnimations().some(animation => animation instanceof CSSTransition && animation.playState === "running"));

// A point of the mark that the pointer actually reaches (its centre when that hits, else the first hit on a grid over the
// visible part of its box), in the frame's viewport coordinates. Scrolls the mark into view first.
async function aimAt(frame, index, { skipFocal = false } = {}) {
	return frame.evaluate(([wanted, avoidFocal]) => {
		const points = [...document.querySelector("[data-vpk-chart]").querySelectorAll("[data-vpk-point]")];
		const candidates = avoidFocal ? points.filter(point => !point.matches("[data-vpk-focal]") && !point.querySelector("[data-vpk-focal]")) : points;
		const point = candidates[Math.min(wanted, candidates.length - 1)];
		point.scrollIntoView({ block: "nearest", inline: "nearest" });
		const box = point.getBoundingClientRect();
		const left = Math.max(box.left, 2), right = Math.min(box.right, document.documentElement.clientWidth - 2);
		const top = Math.max(box.top, 2), bottom = Math.min(box.bottom, document.documentElement.clientHeight - 2);
		const hits = (x, y) => point.contains(document.elementFromPoint(x, y));
		const tries = [[(left + right) / 2, (top + bottom) / 2]];
		for (let i = 1; i < 12; i += 1) for (let j = 1; j < 12; j += 1) tries.push([left + ((right - left) * i) / 12, top + ((bottom - top) * j) / 12]);
		const found = tries.filter(([x, y]) => hits(x, y));
		if (!found.length) return null;
		return { index: points.indexOf(point), at: found[0], next: found.find(([x, y]) => Math.hypot(x - found[0][0], y - found[0][1]) > 12) ?? found[0] };
	}, [index, skipFocal]);
}

// Computed paint of every mark, keyed by point and element, plus the active point's own paint by mark type.
const readState = async frame => (await settled(frame), frame.evaluate(() => {
	const chart = document.querySelector("[data-vpk-chart]");
	const tooltip = document.querySelector(".vpk-chart-tooltip");
	const probe = document.createElementNS("http://www.w3.org/2000/svg", "rect");
	probe.style.fill = "var(--ill-accent)";
	chart.appendChild(probe);
	const accent = getComputedStyle(probe).fill;
	probe.remove();
	const points = [...chart.querySelectorAll("[data-vpk-point]")];
	const paint = element => { const s = getComputedStyle(element); return [s.fill, s.stroke, s.strokeWidth, s.fillOpacity, s.strokeOpacity, s.opacity].join("|"); };
	const marks = points.map(point => [point, ...point.querySelectorAll("*:not([data-vpk-hit])")].map(paint).join(";"));
	const active = points.filter(point => point.classList.contains("is-active"));
	const fillOf = element => getComputedStyle(element).fill;
	probe.style.fill = "var(--ill-accent-ink)";
	chart.appendChild(probe);
	const accentInk = getComputedStyle(probe).fill;
	probe.remove();
	const kind = element => (element.matches("[data-vpk-line]") ? "line" : element.matches("[data-vpk-cell]") ? "cell" : "face");
	const targets = active[0] ? (active[0].matches("g") ? [...active[0].querySelectorAll("[data-vpk-face], [data-vpk-line], [data-vpk-cell]")] : [active[0]]) : [];
	// Each target's place in its point's entry of marks, so a target can be compared with its own resting paint.
	const slot = element => [active[0], ...active[0].querySelectorAll("*:not([data-vpk-hit])")].indexOf(element);
	const box = tooltip && !tooltip.hidden ? tooltip.getBoundingClientRect() : null;
	return {
		tooltip: box ? tooltip.textContent : null,
		tooltipBox: box && { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
		activeIndex: active[0] ? points.indexOf(active[0]) : -1,
		activeCount: active.length,
		activeTip: active[0]?.getAttribute("data-tooltip") ?? null,
		activeBox: active[0] ? (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(active[0].getBoundingClientRect()) : null,
		targets: targets.map(element => ({ kind: kind(element), slot: slot(element), fill: getComputedStyle(element).fill, stroke: getComputedStyle(element).stroke })),
		accent,
		accentInk,
		diagram: chart.hasAttribute("data-vpk-diagram"),
		activeText: active[0] ? [...active[0].querySelectorAll("text")].map(text => text.textContent.trim()) : [],
		heads: active[0] ? [...active[0].querySelectorAll("[data-vpk-arrowhead]")].map(fillOf) : [],
		labels: active[0] ? [...active[0].querySelectorAll("[data-vpk-label]")].map(fillOf) : [],
		accentResolved: accent !== "" && accent !== "none" && accent !== "rgb(0, 0, 0)",
		marks,
		focusedTip: document.activeElement?.getAttribute?.("data-tooltip") ?? null,
		viewport: { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
	};
}));

// The pointed mark takes the accent the way its type allows; a line is never filled and a ramp cell keeps its tone.
function assertHighlighted(state, rest, name) {
	assert.ok(state.targets.length > 0, `${name}: the active mark has a paint target`);
	for (const target of state.targets) {
		if (target.kind === "face") assert.equal(target.fill, state.accent, `${name}: a face takes the accent fill`);
		else assert.equal(target.stroke, state.accent, `${name}: a ${target.kind} takes the accent stroke`);
		if (target.kind === "line") assert.equal(target.fill, "none", `${name}: a line is never filled`);
	}
	// A diagram's arrowhead turns with its connector, and a label drawn on a node's face takes the accent ink, so it stays
	// readable on amber in both themes.
	for (const head of state.heads) assert.equal(head, state.accent, `${name}: an arrowhead takes the accent fill with its connector`);
	for (const label of state.labels) assert.equal(label, state.accentInk, `${name}: a label on the pointed face takes the accent ink`);
	for (const cell of state.targets.filter(target => target.kind === "cell")) {
		const before = rest.marks[state.activeIndex].split(";")[cell.slot].split("|")[0];
		assert.equal(cell.fill, before, `${name}: a ramp cell keeps its tone`);
	}
}

// Nothing but the active mark changes: no fade, no dimming.
function assertOthersUnchanged(state, rest, name) {
	const changed = state.marks.map((mark, index) => (index !== state.activeIndex && mark !== rest.marks[index] ? index : -1)).filter(index => index >= 0);
	assert.deepEqual(changed, [], `${name}: no other mark changes paint or opacity`);
}

// The pointer is outside the tooltip and within NEAR px of it.
function assertNearPointer(box, x, y, label) {
	assert.ok(box, `${label}: the tooltip is shown`);
	const dx = Math.max(box.left - x, 0, x - box.right);
	const dy = Math.max(box.top - y, 0, y - box.bottom);
	const distance = Math.hypot(dx, dy);
	assert.ok(distance > 0, `${label}: the tooltip does not cover the pointer (pointer ${x.toFixed(0)},${y.toFixed(0)}, tooltip ${box.left.toFixed(0)},${box.top.toFixed(0)})`);
	assert.ok(distance <= NEAR, `${label}: the tooltip is ${distance.toFixed(1)} px from the pointer (pointer ${x.toFixed(0)},${y.toFixed(0)}, tooltip ${box.left.toFixed(0)},${box.top.toFixed(0)}–${box.right.toFixed(0)},${box.bottom.toFixed(0)})`);
}

const shift = (box, offset) => box && { left: box.left + offset.x, right: box.right + offset.x, top: box.top + offset.y, bottom: box.bottom + offset.y };

for (const name of FLAT_CHARTS) {
	test(`${name}: hovering a mark highlights only that mark and shows its value; leaving restores rest`, { skip }, async () => {
		const { page, frame, errors } = await openChart(name);
		try {
			const rest = await readState(frame);
			assert.equal(rest.tooltip, null);
			assert.equal(rest.activeCount, 0);
			assert.ok(rest.accentResolved, "the flat chart resolves --ill-accent");
			const aim = await aimAt(frame, 1, { skipFocal: true });
			assert.ok(aim, `${name}: a mark the pointer can reach`);
			await page.mouse.move(...aim.at);
			await frame.waitForFunction(() => document.querySelector("[data-vpk-chart] [data-vpk-point].is-active"));
			const hovered = await readState(frame);
			assert.equal(hovered.activeCount, 1);
			assert.equal(hovered.activeIndex, aim.index);
			assert.equal(hovered.tooltip, hovered.activeTip, "the tooltip carries the mark's label and value");
			if (hovered.diagram) {
				const extra = hovered.activeText.reduce((rest, label) => rest.replace(label, ""), hovered.tooltip);
				assert.match(extra, /[a-z]{3,}.*[a-z]{3,}/i, `${name}: the tooltip says more than the node's label (${hovered.tooltip})`);
			} else {
				assert.match(hovered.tooltip, /\d/, "the tooltip shows a number");
			}
			assertHighlighted(hovered, rest, name);
			assertOthersUnchanged(hovered, rest, name);
			// The shared rule passes the pointer through labels and focal outlines, and never through a mark.
			const pointerEvents = await frame.evaluate(() => {
				const chart = document.querySelector("[data-vpk-chart]");
				const value = element => getComputedStyle(element).pointerEvents;
				const marks = [...chart.querySelectorAll("[data-vpk-point], [data-vpk-point] *:not([data-vpk-hit])")];
				const decor = [...chart.querySelectorAll('g[aria-hidden="true"], [data-vpk-focal]')].filter(element => !element.closest("[data-vpk-point]") && !element.querySelector("[data-vpk-point]"));
				return { disabledMarks: marks.filter(element => value(element) === "none").length, liveDecor: decor.filter(element => value(element) !== "none").length };
			});
			assert.deepEqual(pointerEvents, { disabledMarks: 0, liveDecor: 0 }, `${name}: marks take the pointer; label groups and focal outlines do not`);
			await page.mouse.move(1, 1);
			await frame.waitForFunction(() => !document.querySelector("[data-vpk-chart] .is-active"));
			const left = await readState(frame);
			assert.equal(left.tooltip, null);
			assert.deepEqual(left.marks, rest.marks, "leaving restores every mark");
			assert.deepEqual(errors, [], `${name}: no page errors`);
		} finally {
			await page.close();
		}
	});

	for (const [width, iframe] of [[1280, false], [390, false], [1280, true], [390, true]]) {
		const where = `${width} px${iframe ? " in an iframe" : ""}`;
		test(`${name}: at ${where}, after scrolling, the tooltip sits at the pointer and follows it`, { skip }, async () => {
			const { page, frame, offset: frameOffset, errors } = await openChart(name, { width, iframe, height: iframe ? 900 : width < 500 ? 844 : 900 });
			try {
				const aim = await aimAt(frame, 1);
				assert.ok(aim, `${name}: a mark the pointer can reach`);
				const offset = await frameOffset();
				const [x, y] = [aim.at[0] + offset.x, aim.at[1] + offset.y];
				await page.mouse.move(x, y);
				await frame.waitForFunction(() => { const t = document.querySelector(".vpk-chart-tooltip:not([hidden])"); return t && t.getBoundingClientRect().width > 0; });
				assertNearPointer(shift((await readState(frame)).tooltipBox, offset), x, y, `${name} ${where}`);
				const [x2, y2] = [aim.next[0] + offset.x, aim.next[1] + offset.y];
				await page.mouse.move(x2, y2, { steps: 4 });
				await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
				assertNearPointer(shift((await readState(frame)).tooltipBox, offset), x2, y2, `${name} ${where} after moving`);
				assert.deepEqual(errors, [], `${name}: no page errors`);
			} finally {
				await page.close();
			}
		});
	}

	test(`${name}: keyboard focus shows each value just above its mark and highlights it`, { skip }, async () => {
		const { page, frame, errors } = await openChart(name);
		try {
			const rest = await readState(frame);
			const points = frame.locator("[data-vpk-chart] [data-vpk-point]");
			assert.equal(await points.first().getAttribute("tabindex"), "0", "every mark is a tab stop");
			await points.first().focus();
			await page.keyboard.press("ArrowRight");
			const second = await readState(frame);
			assert.equal(second.focusedTip, await points.nth(1).getAttribute("data-tooltip"), "ArrowRight moves to the next mark");
			assert.equal(second.tooltip, second.focusedTip);
			assert.equal(second.activeCount, 1);
			assertHighlighted(second, rest, name);
			assertOthersUnchanged(second, rest, name);
			const { tooltipBox: tip, activeBox: mark } = second;
			const above = tip.bottom <= mark.top + 0.5 && tip.bottom >= mark.top - NEAR;
			const below = tip.top >= mark.bottom - 0.5 && tip.top <= mark.bottom + NEAR;
			assert.ok(above || (below && mark.top < tip.bottom - tip.top + NEAR), `${name}: the tooltip sits just above the focused mark (tooltip ${tip.top.toFixed(0)}–${tip.bottom.toFixed(0)}, mark ${mark.top.toFixed(0)}–${mark.bottom.toFixed(0)})`);
			assert.ok(tip.right > mark.left && tip.left < mark.right, `${name}: the tooltip overlaps the mark horizontally`);
			const ring = await points.nth(1).evaluate(el => getComputedStyle(el).outlineStyle);
			assert.equal(ring, "solid", "a visible focus ring");
			await page.keyboard.press("Escape");
			assert.equal((await readState(frame)).tooltip, null, "Escape clears the highlight");
			assert.deepEqual(errors, [], `${name}: no page errors`);
		} finally {
			await page.close();
		}
	});
}

test("a touch tap shows the value and holds it until a tap elsewhere", { skip }, async () => {
	const { page, frame } = await openChart("histogram", { width: 390, height: 844, touch: true });
	try {
		const aim = await aimAt(frame, 3);
		await page.touchscreen.tap(...aim.at);
		const tapped = await readState(frame);
		assert.equal(tapped.activeIndex, aim.index);
		assert.equal(tapped.tooltip, tapped.activeTip);
		assertHighlighted(tapped, tapped, "histogram");
		await page.touchscreen.tap(5, 5);
		await frame.waitForFunction(() => !document.querySelector("[data-vpk-chart] .is-active"));
		assert.equal((await readState(frame)).tooltip, null);
	} finally {
		await page.close();
	}
});
