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
// Narrow screens: the smallest label in a scrolling drawing renders at this size or more.
const MIN_LABEL_PX = 11;
const SHARED_EVIDENCE = process.env.VPK_SHARED_EVIDENCE === "1" ? path.resolve(HERE, "../../../../../output/agent-browser/shared-motion") : null;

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

test("the slope chart caption spans the reading frame with separate summary and body text", { skip: skip || Boolean(ONLY && ONLY !== "slope-chart") }, async t => {
	for (const width of [1440, 390]) {
		const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
		t.after(() => page.close());
		await page.goto(chartUrl("slope-chart"));
		const caption = page.locator(".chart-figure > figcaption");
		const measure = () => caption.evaluate(element => {
			const figure = element.parentElement;
			const frame = figure.getBoundingClientRect();
			const box = element.getBoundingClientRect();
			const paragraphs = [...element.querySelectorAll("p")].map(paragraph => {
				const style = getComputedStyle(paragraph);
				return { size: parseFloat(style.fontSize), weight: style.fontWeight };
			});
			return { width: box.width, frame: figure.clientWidth, inset: box.left - frame.left, alignment: getComputedStyle(element).textAlign, paragraphs };
		});
		const reading = await measure();
		assert.ok(Math.abs(reading.width - reading.frame) < 1, `caption fills the chart container at ${width}px`);
		assert.ok(Math.abs(reading.inset) < 1, `caption shares the figure’s left edge at ${width}px`);
		assert.equal(reading.alignment, "start");
		assert.deepEqual(reading.paragraphs, [{ size: 17, weight: "400" }, { size: 14, weight: "400" }, { size: 13, weight: "400" }]);
		if (width === 390) {
			await caption.evaluate(element => { element.parentElement.scrollLeft = element.parentElement.scrollWidth; });
			assert.ok(Math.abs((await measure()).inset) < 1, "the caption stays aligned when the chart pans");
		}
	}
});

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
	probe.style.fill = "var(--ill-line)";
	const ink = getComputedStyle(probe).fill;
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
		targets: targets.map(element => {
			const casing = element.previousElementSibling?.matches("[data-vpk-casing]") ? getComputedStyle(element.previousElementSibling) : null;
			const own = getComputedStyle(element);
			return { kind: kind(element), slot: slot(element), fill: own.fill, stroke: own.stroke, strokeWidth: parseFloat(own.strokeWidth), casing: casing && { stroke: casing.stroke, width: parseFloat(casing.strokeWidth) } };
		}),
		headEdges: active[0] ? [...active[0].querySelectorAll("[data-vpk-arrowhead]")].map(head => getComputedStyle(head).stroke) : [],
		accent,
		accentInk,
		ink,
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
	// The pointed cue (references/charts.md § Highlight): beside the accent, the pointed mark takes the ink (--ill-line), which
	// the resting focal never has, so it is told from the focal without colour alone and without fading anything. A face or
	// arrowhead takes an ink edge; a line or ramp cell an ink casing drawn just under it, wider than its accent stroke.
	for (const target of state.targets) {
		if (target.kind === "face") {
			assert.equal(target.stroke, state.ink, `${name}: a pointed face takes the ink edge`);
			assert.ok(target.strokeWidth >= 2, `${name}: the ink edge is at least 2 px (${target.strokeWidth})`);
		} else {
			assert.ok(target.casing, `${name}: a pointed ${target.kind} has an ink casing under it`);
			assert.equal(target.casing.stroke, state.ink, `${name}: the casing under a pointed ${target.kind} is ink`);
			assert.ok(target.casing.width >= target.strokeWidth + 2, `${name}: the casing shows at least 1 px of ink either side (${target.casing.width} over ${target.strokeWidth})`);
		}
	}
	for (const edge of state.headEdges) assert.equal(edge, state.ink, `${name}: a pointed arrowhead takes the ink edge`);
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
			// The shared rule passes the pointer through everything that is not a point (labels, axes, bands, focal outlines, the
			// runtime’s casings and its hit layer, whose areas take it back), and never through a mark.
			const pointerEvents = await frame.evaluate(() => {
				const chart = document.querySelector("[data-vpk-chart]");
				const value = element => getComputedStyle(element).pointerEvents;
				const marks = [...chart.querySelectorAll("[data-vpk-point], [data-vpk-point] *:not([data-vpk-hit], [data-vpk-casing])")];
				const decor = [...chart.querySelectorAll("*")].filter(element => !element.closest("[data-vpk-point]") && !element.querySelector("[data-vpk-point]") && !element.matches("[data-vpk-hit-area]"));
				return { disabledMarks: marks.filter(element => value(element) === "none").length, liveDecor: decor.filter(element => value(element) !== "none").length };
			});
			assert.deepEqual(pointerEvents, { disabledMarks: 0, liveDecor: 0 }, `${name}: marks take the pointer; nothing drawn outside the points does`);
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

	// The AAA checks below hold every flat chart (references/charts.md § The chart look, quality-gates.md § Flat chart AAA).
	// WCAG 2.2 1.4.6 (AAA): every label drawn in the chart reads at 7:1 against what is painted under it (4.5:1 from 24 px),
	// in both themes, read once the theme's colour transitions have settled. The background is found geometrically from
	// the shapes painted before the text; a text with a halo (a stroke of 2 or more painted first) is read against its halo.
	for (const theme of ["light", "dark"]) {
		test(`${name}: in ${theme}, every label in the drawing reads at 7:1 (AAA)`, { skip }, async () => {
			const { page, frame } = await openChart(name);
			try {
				if (theme === "dark") {
					await frame.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
					await frame.waitForFunction(() => !document.getAnimations().some(animation => animation instanceof CSSTransition && animation.playState === "running"));
				}
				const failures = await frame.evaluate(measureTextContrast);
				assert.deepEqual(failures, [], `${name} ${theme}: labels under 7:1`);
			} finally {
				await page.close();
			}
		});
	}

	// WCAG 2.5.5 (AAA): every point can be pointed at through a square of 44 CSS px, or the largest square its neighbours
	// leave it: a point whose own square is under 44 px fails if a 44 px square touching its mark would cover no other
	// point, only empty drawing, since then empty space, not a neighbour, is what cut it. Measured at 1280 px and at 390 px,
	// with each point scrolled into view.
	for (const width of [1280, 390]) {
		test(`${name}: at ${width} px every point has a 44 px target or as much as its neighbours leave`, { skip }, async () => {
			const { page, frame } = await openChart(name, { width, height: width < 500 ? 844 : 900 });
			try {
				await frame.waitForFunction(() => document.querySelector("[data-vpk-chart] [data-vpk-hit-area]"), null, { timeout: 5000 }).catch(() => {});
				const short = await frame.evaluate(measureTargets);
				assert.deepEqual(short, [], `${name} ${width} px: points whose target stops short of 44 px in open space`);
			} finally {
				await page.close();
			}
		});
	}

	// Narrow screens (references/charts.md § Narrow screens): at 390 and 320 px a figure wider than the screen scrolls
	// sideways inside itself, never the page; it is a region named after the chart that takes focus with a visible 2 px ring,
	// a hint says there is more to the side, the focal mark is in view on load, and the smallest label renders at 11 px.
	for (const width of [390, 320]) {
		test(`${name}: at ${width} px the figure is a named, focusable scroll region and the page never scrolls sideways`, { skip }, async () => {
			const { page, frame } = await openChart(name, { width, height: 844 });
			try {
				const state = await frame.evaluate(() => {
					const figure = document.querySelector("[data-vpk-chart]").closest(".chart-figure");
					const chart = figure.querySelector("[data-vpk-chart]");
					const focal = chart.querySelector("[data-vpk-focal]");
					const view = figure.getBoundingClientRect();
					const mark = focal?.getBoundingClientRect();
					const hint = figure.querySelector(".vpk-chart-scroll-hint");
					return {
						pageSideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
						scrolls: figure.scrollWidth > figure.clientWidth + 1,
						role: figure.getAttribute("role"),
						tabindex: figure.getAttribute("tabindex"),
						name: figure.getAttribute("aria-label") ?? "",
						chartName: chart.getAttribute("aria-label") ?? "",
						hintShown: !!hint && !hint.hidden && hint.getBoundingClientRect().width > 0,
						focalInView: !mark || (mark.left >= view.left - 1 && mark.right <= view.right + 1) || mark.width > view.width,
						smallestLabel: Math.min(...[...chart.querySelectorAll("text, tspan")].filter(text => text.getClientRects().length && text.textContent.trim()).map(text => {
							const ctm = text.getScreenCTM();
							return parseFloat(getComputedStyle(text).fontSize) * Math.hypot(ctm.a, ctm.b);
						})),
					};
				});
				assert.equal(state.pageSideways, false, `${name} ${width} px: the page does not scroll sideways`);
				assert.ok(state.smallestLabel >= MIN_LABEL_PX - 0.01, `${name} ${width} px: the smallest label renders at ${MIN_LABEL_PX} px or more (${state.smallestLabel.toFixed(2)} px)`);
				if (state.scrolls) {
					assert.equal(state.role, "region", `${name} ${width} px: the scrolling figure is a region`);
					assert.equal(state.tabindex, "0", `${name} ${width} px: the scrolling figure takes focus`);
					assert.ok(state.name.startsWith(state.chartName) && state.name.length > state.chartName.length, `${name} ${width} px: the region is named after the chart and says it scrolls (${state.name})`);
					assert.ok(state.hintShown, `${name} ${width} px: a hint says there is more to the side`);
					assert.ok(state.focalInView, `${name} ${width} px: the focal mark is in view on load`);
					await frame.locator("[data-vpk-chart]").evaluate(chart => chart.closest(".chart-figure").scrollLeft = 0);
					// The gallery header's links (the vpk-html kicker and the back button) come first; the figure is the first stop after them.
					do await page.keyboard.press("Tab");
					while (await frame.evaluate(() => !!document.activeElement.closest(".cover-kicker, .gallery-back")));
					const ring = await frame.evaluate(() => {
						const figure = document.activeElement;
						const s = getComputedStyle(figure);
						return { isFigure: figure.classList.contains("chart-figure"), style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
					});
					assert.deepEqual(ring, { isFigure: true, style: "solid", width: 2 }, `${name} ${width} px: Tab reaches the region right after the gallery header and shows a 2 px ring`);
					await page.keyboard.press("ArrowRight");
					await frame.waitForFunction(() => document.activeElement.scrollLeft > 0, null, { timeout: 2000 }).catch(() => {});
					assert.ok(await frame.evaluate(() => document.activeElement.scrollLeft > 0), `${name} ${width} px: arrow keys scroll the focused region`);
				}
			} finally {
				await page.close();
			}
		});
	}
}

// In the page: labels in the drawing under 7:1 (4.5:1 from 24 px) against the shapes painted before them.
function measureTextContrast() {
	const parse = value => {
		let m = value?.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
		if (m) return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: m[4] === undefined ? 1 : +m[4] };
		m = value?.match(/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)/);
		return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
	};
	const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
	const over = (top, bottom) => (top.a >= 1 ? top : { r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
	const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
	const solid = c => c && c.a > 0;
	const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
	const pageBg = solid(bodyBg) ? bodyBg : parse(getComputedStyle(document.documentElement).backgroundColor);
	const chart = document.querySelector("[data-vpk-chart]");
	const shapes = [...chart.querySelectorAll("rect, circle, ellipse, polygon, path")].filter(el => !el.matches("[data-vpk-hit], [data-vpk-hit-area], [data-vpk-casing]"));
	const backgroundAt = (x, y, text) => {
		let bg = pageBg;
		for (const shape of shapes) {
			if (shape.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_PRECEDING) break;
			const s = getComputedStyle(shape);
			const fill = parse(s.fill);
			const ctm = shape.getScreenCTM();
			if (s.display === "none" || s.visibility === "hidden" || !solid(fill) || !ctm) continue;
			if (shape.isPointInFill(new DOMPoint(x, y).matrixTransform(ctm.inverse()))) bg = over({ ...fill, a: fill.a * parseFloat(s.fillOpacity) }, bg);
		}
		return bg;
	};
	const failures = [];
	for (const text of chart.querySelectorAll("text")) {
		const box = text.getBoundingClientRect();
		const s = getComputedStyle(text);
		const fill = parse(s.fill);
		if (!box.width || !solid(fill) || s.visibility === "hidden") continue;
		const size = parseFloat(s.fontSize) * Math.hypot(text.getScreenCTM().a, text.getScreenCTM().b);
		const halo = s.paintOrder.startsWith("stroke") && parseFloat(s.strokeWidth) >= 2 ? parse(s.stroke) : null;
		const backgrounds = solid(halo) ? [over(halo, pageBg)] : [0.15, 0.5, 0.85].map(fx => backgroundAt(box.left + box.width * fx, box.top + box.height / 2, text));
		const need = size >= 24 ? 4.5 : 7;
		const short = backgrounds.map(bg => {
			const value = ratio(fill, bg);
			return value < need - 0.005 ? value : null;
		}).filter(value => value !== null);
		if (short.length) failures.push(`"${text.textContent.trim().slice(0, 24)}" ${Math.min(...short).toFixed(2)}:1`);
	}
	return failures;
}

// In the page: points whose largest pointer square is under 44 px though a 44 px square there would reach no other point.
function measureTargets() {
	const TARGET = 44;
	const chart = document.querySelector("[data-vpk-chart]");
	const figure = chart.closest(".chart-figure");
	const points = [...chart.querySelectorAll("[data-vpk-point]")];
	const ownerAt = (x, y) => {
		const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
		if (x < 0 || y < 0 || x >= vw || y >= vh) return undefined;
		const element = document.elementFromPoint(x, y);
		if (!element || !chart.contains(element)) return undefined;
		return element.vpkPoint ?? element.closest("[data-vpk-point]") ?? null;
	};
	const short = [];
	for (const point of points) {
		point.scrollIntoView({ block: "center", inline: "center" });
		if (figure) {
			const view = figure.getBoundingClientRect(), box = point.getBoundingClientRect();
			figure.scrollLeft += box.left + box.width / 2 - (view.left + view.width / 2);
		}
		const box = point.getBoundingClientRect();
		const reach = [box.left - TARGET, box.top - TARGET, box.right + TARGET, box.bottom + TARGET];
		const grid = [];
		for (let i = 0; i <= 20; i += 1) for (let j = 0; j <= 20; j += 1) {
			const x = reach[0] + ((reach[2] - reach[0]) * i) / 20, y = reach[1] + ((reach[3] - reach[1]) * j) / 20;
			if (ownerAt(x, y) === point) grid.push([x, y]);
		}
		const samples = ([cx, cy], size) => {
			const out = [];
			for (let i = 0; i <= 6; i += 1) for (let j = 0; j <= 6; j += 1) out.push(ownerAt(cx - size / 2 + (size * i) / 6, cy - size / 2 + (size * j) / 6));
			return out;
		};
		let best = 0, at = null;
		for (const centre of grid) {
			let lo = best, hi = TARGET;
			if (!samples(centre, lo + 0.5).every(owner => owner === point)) continue;
			while (hi - lo > 0.5) { const mid = (lo + hi) / 2; if (samples(centre, mid).every(owner => owner === point)) lo = mid; else hi = mid; }
			if (lo > best || !at) { best = lo; at = centre; }
		}
		// The coarse grid can sit a few px off the best place: climb to it in 1 px steps.
		const fits = (centre, size) => samples(centre, size).every(owner => owner === point);
		const largest = centre => {
			let lo = 0, hi = TARGET;
			if (!fits(centre, 0.5)) return 0;
			while (hi - lo > 0.5) { const mid = (lo + hi) / 2; if (fits(centre, mid)) lo = mid; else hi = mid; }
			return lo;
		};
		for (let moved = true, steps = 0; at && best < TARGET - 0.5 && moved && steps < 40; steps += 1) {
			moved = false;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
				const next = [at[0] + dx, at[1] + dy], size = largest(next);
				if (size > best) { best = size; at = next; moved = true; }
			}
		}
		if (best >= TARGET - 0.5) continue;
		// Short of 44: every 44 px square that holds part of the drawn mark must reach another point (or the drawing's edge or
		// the screen's), so neighbours are what limit it. One that covers only this point and empty drawing means empty space
		// cut it. Squares are tried round each place the mark itself takes the pointer.
		const onMark = [];
		for (let i = 0; i <= 24; i += 1) for (let j = 0; j <= 24; j += 1) {
			const x = box.left + (box.width * i) / 24, y = box.top + (box.height * j) / 24;
			const element = document.elementFromPoint(x, y);
			if (element && !element.matches("[data-vpk-hit-area]") && element.closest("[data-vpk-point]") === point) onMark.push([x, y]);
		}
		// A square found free on the 7 by 7 samples is checked on a 2 px grid, so a thin neighbour between samples counts.
		const dense = ([cx, cy]) => {
			const out = [];
			for (let i = 0; i <= 22; i += 1) for (let j = 0; j <= 22; j += 1) out.push(ownerAt(cx - TARGET / 2 + (TARGET * i) / 22, cy - TARGET / 2 + (TARGET * j) / 22));
			return out;
		};
		// A square there that is the point's own all through is a full target the search above missed: it passes.
		let open = null, full = false;
		for (const [mx, my] of onMark.filter((_, index) => index % Math.max(1, Math.floor(onMark.length / 24)) === 0)) {
			for (let i = 0; i <= 4 && !full; i += 1) for (let j = 0; j <= 4 && !full; j += 1) {
				const centre = [mx - TARGET / 2 + (TARGET * i) / 4, my - TARGET / 2 + (TARGET * j) / 4];
				if (!samples(centre, TARGET).every(owner => owner === point || owner === null)) continue;
				const owners = dense(centre);
				if (owners.every(owner => owner === point)) full = true;
				else if (owners.every(owner => owner === point || owner === null)) open = open ?? centre;
			}
			if (full) break;
		}
		if (open && !full) short.push(`${(point.getAttribute("aria-label") ?? "").slice(0, 32)} ${best.toFixed(1)} px`);
	}
	return short;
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

async function sharedMotionFixture(page) {
	const { buildStylesCssFromTokens } = await import("../shared.mjs");
	const { buildChartInteractionScriptBlock } = await import("../chart-runtime.mjs");
	const css = buildStylesCssFromTokens();
	const runtime = buildChartInteractionScriptBlock();
	const html = `<!doctype html><html lang="en"><head><title>Shared motion fixture</title><style>${css}
body { margin: 0; transform: translate(11px, 7px); }
main { margin: 0 !important; padding: 0 !important; max-width: none; }
.motion-fixture { display: block; width: calc(100vw - 22px); height: calc(100vh - 14px); }
</style></head><body data-vpk-chrome="fixture" data-vpk-motion="document"><main><svg class="vpk-chart motion-fixture" data-vpk-chart data-vpk-chart-look="flat" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Pointer tracking fixture"><rect data-vpk-point aria-label="First region" data-tooltip="First region · 1" width="500" height="1000" fill="var(--ill-tone1)"/><rect data-vpk-point aria-label="Second region" data-tooltip="Second region · 2" x="500" width="500" height="1000" fill="var(--ill-tone2)"/></svg></main>${runtime}</body></html>`;
	if (SHARED_EVIDENCE) {
		fs.mkdirSync(SHARED_EVIDENCE, { recursive: true });
		fs.writeFileSync(path.join(SHARED_EVIDENCE, "chart-fixture.html"), html);
	}
	await page.setContent(html);
	await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
}

test("shared tooltip tracking stays direct at both edges, on resize and on keyboard selection", { skip }, async () => {
	for (const width of [320, 390, 1110, 1440]) for (const reducedMotion of ["no-preference", "reduce"]) {
		const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion });
		try {
			await sharedMotionFixture(page);
			for (const [x, y] of [[14, 10], [width - 14, 830], [width / 2, 500], [14, 830], [width - 14, 10]]) {
				await page.mouse.move(x, y);
				await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
				const state = await page.locator(".vpk-chart-tooltip").evaluate(tip => {
					const rect = tip.getBoundingClientRect();
					return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, transition: getComputedStyle(tip).transitionDuration };
				});
				assertNearPointer(state, x, y, `${width} ${reducedMotion}`);
				assert.equal(state.transition, "0s", "direct tracking has no interpolated position");
				assert.ok(state.left >= 7.5 && state.right <= width - 7.5);
				assert.ok(state.top >= 7.5 && state.bottom <= 836.5);
			}
			if (SHARED_EVIDENCE && [390, 1440].includes(width)) await page.screenshot({ path: path.join(SHARED_EVIDENCE, `chart-${width}-${reducedMotion}.png`) });
			await page.locator("[data-vpk-point]").first().focus();
			await page.keyboard.press("ArrowRight");
			const key = await page.evaluate(() => ({
				focused: document.activeElement?.getAttribute("aria-label"),
				transition: getComputedStyle(document.activeElement).transitionDuration,
				pending: document.getAnimations().filter(animation => animation instanceof CSSTransition && animation.playState === "running").length,
			}));
			assert.deepEqual(key, { focused: "Second region", transition: "0s", pending: 0 });
			await page.setViewportSize({ width: width + 20, height: 700 });
			await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
			const resized = await page.locator(".vpk-chart-tooltip").boundingBox();
			assert.ok(resized.x >= 8 && resized.x + resized.width <= width + 12);
			assert.ok(resized.y >= 8 && resized.y + resized.height <= 692, JSON.stringify({ width, reducedMotion, resized, viewport: await page.evaluate(() => ({ width: innerWidth, height: innerHeight, root: document.documentElement.clientHeight, scroll: scrollY, tip: document.querySelector('.vpk-chart-tooltip').style.cssText })) }));
		} finally {
			await page.close();
		}
	}
});

test("shared pointer tracking performance", { skip }, async t => {
	const measurements = [];
	for (const reducedMotion of ["no-preference", "reduce"]) {
		const page = await browser.newPage({ viewport: { width: 1110, height: 844 }, reducedMotion });
		try {
			await sharedMotionFixture(page);
			await page.mouse.move(80, 80);
			const cdp = await page.context().newCDPSession(page);
			await cdp.send("Performance.enable");
			const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
			const before = await metrics();
			const timing = await page.evaluate(async () => {
				const point = document.querySelector("[data-vpk-point]");
				const costs = [];
				const latency = [];
				let inputAt = 0;
				const observer = new MutationObserver(() => { if (inputAt) latency.push(performance.now() - inputAt); });
				observer.observe(document.querySelector(".vpk-chart-tooltip"), { attributes: true, attributeFilter: ["style"] });
				for (let index = 0; index < 120; index += 1) {
					await new Promise(resolve => requestAnimationFrame(resolve));
					const start = performance.now();
					inputAt = start;
					point.dispatchEvent(new PointerEvent("pointermove", { clientX: 80 + index * 2, clientY: 80 + index }));
					costs.push(performance.now() - start);
				}
				await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
				observer.disconnect();
				costs.sort((a, b) => a - b);
				latency.sort((a, b) => a - b);
				return { inputHandlerP95Ms: costs[Math.floor(costs.length * .95)], pointerToStyleP95Ms: latency[Math.floor(latency.length * .95)], samples: costs.length };
			});
			const after = await metrics();
			measurements.push({ reducedMotion, ...timing, layouts: after.LayoutCount - before.LayoutCount, layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000, styleRecalcs: after.RecalcStyleCount - before.RecalcStyleCount, taskMs: (after.TaskDuration - before.TaskDuration) * 1000 });
		} finally {
			await page.close();
		}
	}
	t.diagnostic(JSON.stringify({ fixture: "offline chart under a translated body", measurements }));
});

test("shared document navigation and interrupted viewer motion preserve direct keyboard feedback", { skip }, async t => {
	const { buildStylesCssFromTokens } = await import("../shared.mjs");
	const { buildDocNavCss, buildDocNavJs } = await import("../docnav.mjs");
	const { ENHANCEMENT_BLOCK } = await import("../inject-enhancements.mjs");
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	try {
		await page.setContent(`<!doctype html><html lang="en"><head><title>Shared controls fixture</title><style>${buildStylesCssFromTokens()}${buildDocNavCss()}
body { margin: 0; } main { padding: 40px; } section { height: 750px; animation: none !important; } html { scroll-behavior: smooth; }
</style></head><body data-vpk-chrome="fixture" data-vpk-motion="document" data-vpk-docnav="true"><main>${["One", "Two", "Three", "Four"].map((title, index) => `<section><h${index ? "2" : "1"}>${title}</h${index ? "2" : "1"}>${index ? "" : '<figure><svg width="640" height="360" viewBox="0 0 640 360" role="img" aria-label="Viewer fixture"><rect width="640" height="360" fill="var(--ill-tone1)"/></svg></figure>'}</section>`).join("")}</main><script>${buildDocNavJs()}</script>${ENHANCEMENT_BLOCK}</body></html>`);
		await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
		const cue = await page.evaluate(async () => {
			document.querySelector('[data-docnav-next]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
			const arc = document.querySelector('[data-vpk-progress-arc]');
			const animation = arc.getAnimations()[0];
			animation?.pause();
			await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			return { animations: arc.getAnimations().length, duration: animation?.effect.getTiming().duration, transition: arc.style.transition, scroll: scrollY };
		});
		assert.equal(cue.animations, 1, "the pointer progress cue survives the resulting scroll event");
		assert.equal(cue.duration, 140);
		assert.equal(cue.transition, "");
		await page.evaluate(() => document.activeElement?.blur());
		await page.keyboard.press("ArrowUp");
		const keyboard = await page.evaluate(() => ({
			scroll: scrollY,
			active: [...document.querySelectorAll('section')].findIndex(section => section.classList.contains('is-docnav-active')),
			animations: document.querySelector('[data-vpk-progress-arc]').getAnimations().length,
			dimmed: [...document.querySelectorAll('section')].some(section => Number(getComputedStyle(section).opacity) < 1 || getComputedStyle(section).filter !== 'none'),
		}));
		assert.equal(keyboard.active, 0);
		assert.equal(keyboard.animations, 0);
		assert.equal(keyboard.dimmed, false);
		await page.locator("figure svg").click();
		const frames = await page.locator(".vpkh-lightbox").evaluate(box => {
			const animations = box.getAnimations({ subtree: true });
			animations.forEach(animation => { animation.pause(); animation.playbackRate = .1; });
			return [0, 100, 200].map(time => {
				animations.forEach(animation => { animation.currentTime = time; });
				return { time, opacity: Number(getComputedStyle(box).opacity), transform: getComputedStyle(box.querySelector('.vpkh-lightbox__stage')).transform };
			});
		});
		assert.equal(frames[0].opacity, 0);
		assert.equal(frames[2].opacity, 1);
		if (SHARED_EVIDENCE) for (const time of [0, 100, 200]) {
			await page.locator(".vpkh-lightbox").evaluate((box, at) => box.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = at; }), time);
			await page.screenshot({ path: path.join(SHARED_EVIDENCE, `viewer-${time}ms.png`) });
		}
		const beforeClose = await page.locator(".vpkh-lightbox").evaluate(box => {
			box.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 20; });
			return Number(getComputedStyle(box).opacity);
		});
		await page.locator(".vpkh-lightbox__stage").click({ position: { x: 4, y: 4 } });
		const closing = await page.locator(".vpkh-lightbox.is-closing").evaluate(box => ({ opacity: Number(getComputedStyle(box).opacity), inert: box.inert, duration: box.getAnimations()[0]?.effect.getTiming().duration }));
		assert.ok(closing.opacity <= beforeClose + .02, "interruption never jumps back to fully opaque");
		assert.equal(closing.inert, true);
		assert.equal(closing.duration, 140);
		await page.waitForSelector(".vpkh-lightbox", { state: "detached" });
		await page.locator("figure svg").dispatchEvent("click", { detail: 0 });
		assert.equal(await page.locator(".vpkh-lightbox").evaluate(box => box.getAnimations({ subtree: true }).length), 0, "keyboard opening has no travel");
		await page.keyboard.press("Escape");
		assert.equal(await page.locator(".vpkh-lightbox").count(), 0, "keyboard dismissal is immediate");
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.locator("figure svg").click();
		assert.equal(await page.locator(".vpkh-lightbox").evaluate(box => box.getAnimations({ subtree: true }).length), 0);
		await page.emulateMedia({ media: "print" });
		assert.equal(await page.locator(".vpkh-lightbox").isVisible(), false);
		t.diagnostic(JSON.stringify({ viewerFramesAt10PercentPlayback: frames, interruptedExit: { beforeClose, ...closing }, pointerCue: cue, keyboard }));
	} finally {
		await page.close();
	}
});
