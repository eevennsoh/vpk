// Flat-look chart interaction (references/charts.md § Wire interaction): the shared data-vpk-chart-runtime gives every
// flat chart one highlight. Opt-in like the rest of the browser suite; needs Playwright Chromium and the unsandboxed shell:
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/charts.browser.test.mjs
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIAGRAMS = path.resolve(HERE, "..", "..", "assets", "diagrams");
const FLAT_CHARTS = ["box-plot", "histogram", "ridgeline", "beeswarm", "dot-strip", "violin-plot"];
const skip = process.env.VPK_HTML_BROWSER === "1" ? false : "set VPK_HTML_BROWSER=1 to run the browser suite";

async function withChart(name, options, run) {
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
		const errors = [];
		page.on("pageerror", error => errors.push(String(error)));
		await page.goto(pathToFileURL(path.join(DIAGRAMS, `${name}.html`)).href);
		await page.locator("[data-vpk-chart]").first().scrollIntoViewIfNeeded();
		await run(page);
		assert.deepEqual(errors, [], `${name}: no page errors`);
	} finally {
		await browser.close();
	}
}

// The highlight eases in over 140 ms; read it once the transitions have settled.
const settled = page => page.waitForFunction(() => !document.getAnimations().some(animation => animation instanceof CSSTransition && animation.playState === "running"));

// The state a reader sees: the tooltip text, which point is active, and the computed fill of the active point's face.
const readState = async page => (await settled(page), page.evaluate(() => {
	const chart = document.querySelector("[data-vpk-chart]");
	const tooltip = document.querySelector(".vpk-chart-tooltip");
	const active = chart.querySelectorAll("[data-vpk-point].is-active");
	const face = active[0] && (active[0].matches("g") ? active[0].querySelector("[data-vpk-face]") : active[0]);
	const probe = document.createElementNS("http://www.w3.org/2000/svg", "rect");
	probe.style.fill = "var(--ill-accent)";
	chart.appendChild(probe);
	const accent = getComputedStyle(probe).fill;
	probe.remove();
	const quiet = [...chart.querySelectorAll("[data-vpk-point]:not(.is-active)")].map(point => getComputedStyle(point).fillOpacity);
	return {
		tooltip: tooltip && !tooltip.hidden ? tooltip.textContent : null,
		activeCount: active.length,
		activeTip: active[0]?.getAttribute("data-tooltip") ?? null,
		highlighted: face ? getComputedStyle(face).fill === accent : false,
		accentResolved: accent !== "" && accent !== "none" && accent !== "rgb(0, 0, 0)",
		chartActive: chart.hasAttribute("data-vpk-chart-active"),
		allQuiet: quiet.length > 0 && quiet.every(value => Number(value) < 1),
		focusedTip: document.activeElement?.getAttribute?.("data-tooltip") ?? null,
	};
}));

for (const name of FLAT_CHARTS) {
	test(`${name}: hovering a mark shows its value and highlights it; leaving restores rest`, { skip }, async () => {
		await withChart(name, {}, async page => {
			const rest = await readState(page);
			assert.equal(rest.tooltip, null);
			assert.equal(rest.activeCount, 0);
			assert.ok(rest.accentResolved, "the flat chart resolves --ill-accent");
			const point = page.locator("[data-vpk-chart] [data-vpk-point]").nth(1);
			const box = await point.boundingBox();
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
			await page.waitForFunction(() => document.querySelector("[data-vpk-chart] .is-active, [data-vpk-chart] [data-vpk-point].is-active"));
			const hovered = await readState(page);
			assert.equal(hovered.activeCount, 1);
			assert.equal(hovered.tooltip, hovered.activeTip, "the tooltip carries the mark's label and value");
			assert.match(hovered.tooltip, /\d/, "the tooltip shows a number");
			assert.ok(hovered.highlighted, "the hovered mark takes the accent");
			assert.ok(hovered.chartActive && hovered.allQuiet, "the other marks quieten");
			await page.mouse.move(2, 2);
			await page.waitForFunction(() => !document.querySelector("[data-vpk-chart][data-vpk-chart-active]"));
			const left = await readState(page);
			assert.equal(left.tooltip, null);
			assert.equal(left.activeCount, 0);
		});
	});

	test(`${name}: focusing a mark and arrowing on shows each value and highlights it`, { skip }, async () => {
		await withChart(name, {}, async page => {
			const points = page.locator("[data-vpk-chart] [data-vpk-point]");
			assert.equal(await points.first().getAttribute("tabindex"), "0", "every mark is a tab stop");
			await points.first().focus();
			const first = await readState(page);
			assert.equal(first.tooltip, first.focusedTip);
			assert.ok(first.highlighted);
			await page.keyboard.press("ArrowRight");
			const second = await readState(page);
			assert.equal(second.focusedTip, await points.nth(1).getAttribute("data-tooltip"), "ArrowRight moves to the next mark");
			assert.equal(second.tooltip, second.focusedTip);
			assert.equal(second.activeCount, 1);
			assert.ok(second.highlighted);
			const ring = await points.nth(1).evaluate(el => getComputedStyle(el).outlineStyle);
			assert.equal(ring, "solid", "a visible focus ring");
			await page.keyboard.press("Escape");
			assert.equal((await readState(page)).tooltip, null, "Escape clears the highlight");
		});
	});
}

test("a touch tap shows the value and holds it until a tap elsewhere", { skip }, async () => {
	await withChart("histogram", { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }, async page => {
		const point = page.locator("[data-vpk-chart] [data-vpk-point]").nth(3);
		await point.scrollIntoViewIfNeeded();
		await point.tap();
		const tapped = await readState(page);
		assert.equal(tapped.tooltip, await point.getAttribute("data-tooltip"));
		assert.ok(tapped.highlighted);
		await page.touchscreen.tap(5, 5);
		await page.waitForFunction(() => !document.querySelector("[data-vpk-chart][data-vpk-chart-active]"));
		assert.equal((await readState(page)).tooltip, null);
	});
});
