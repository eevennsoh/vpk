// ws4b browser suite B2–B13 (spec section 7.3). Opt-in, never in the unit manifest (R25); needs Playwright
// Chromium and the unsandboxed shell:
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/figures.browser.test.mjs
// Runs on the Tier A demo; the cases marked (B) and B8 (isolation and one look across engines) run on Tier B's
// demo-figure-engines.html and skip until it exists.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { islandTour } from "../anatomy/hero.mjs";
import { CONTRAST_MIN, CORNERS_VISIBLE, CORNER_FIT, TEXT_CONTRAST, VISIBLE_VIEWPORTS, checkFigureRuntime, reducedMotionToggle } from "./check-runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS = path.resolve(HERE, "..");
const DEMOS = path.resolve(SCRIPTS, "..", "assets", "demos");
const DEMO = path.join(DEMOS, "demo-anatomy-hero.html");
const ENGINES = path.join(DEMOS, "demo-figure-engines.html");
// A static demo: zoomable figures, no engine root and no figure runtime (every illustration demo is an iso-kit figure now).
const STATIC = path.join(DEMOS, "demo-diagram-gantt.html");
const skip = process.env.VPK_HTML_BROWSER === "1" ? false : "set VPK_HTML_BROWSER=1 to run the browser suite";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const RAF_PROBE = () => {
	const raf = window.requestAnimationFrame.bind(window);
	window.__vpkRafCalls = 0;
	window.requestAnimationFrame = fn => {
		window.__vpkRafCalls += 1;
		return raf(fn);
	};
};

// Chromium drops a MediaQueryList's change event when .matches is read before the event is dispatched, and whether the frame
// loop's rAF reads it first is a race: some runs deliver the loop's events and some drop them. Run before the page, this
// drops every change event on the frame loop's own list (the one createFrameLoop listens to), so a probe always meets the
// dropped case; every other list, the mount runtime's own included, is untouched.
const DROP_FRAME_LOOP_MEDIA_EVENTS = () => {
	const add = MediaQueryList.prototype.addEventListener;
	MediaQueryList.prototype.addEventListener = function (type, listener, options) {
		if (type === "change" && /\bcreateFrameLoop\b/.test(new Error().stack)) {
			window.__vpkDroppedLoopListeners = (window.__vpkDroppedLoopListeners || 0) + 1;
			return;
		}
		return add.call(this, type, listener, options);
	};
};

async function withPage(file, { init = [], ...options }, run) {
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
		await context.addInitScript(RAF_PROBE);
		for (const script of init) await context.addInitScript(script);
		const page = await context.newPage();
		const errors = [];
		page.on("pageerror", error => errors.push(error.message));
		await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
		return await run(page, errors);
	} finally {
		await browser.close();
	}
}

test("B2–B7, B9a, B11, B12, B14–B17 on the Tier A demo (check-runtime, light and dark)", { skip }, async () => {
	const result = await checkFigureRuntime(DEMO);
	const failed = result.checks.filter(check => !check.ok).map(check => `${check.id} ${check.theme}: ${check.detail}`);
	assert.deepEqual(failed, []);
	const ran = new Set(result.checks.map(check => check.id.split(" ")[0]));
	for (const id of ["B2", "B3", "B4", "B5", "B6", "B7", "B9a", "B11", "B12", "B14", "B15", "B16", "B17", "B18"]) assert.ok(ran.has(id), `${id} ran`);
	assert.equal(result.checks.filter(check => check.id.startsWith("B5")).length, 10, "B5 max, min, step, pointer and full in both themes");
	assert.deepEqual(result.checks.filter(check => check.id === "B5 full").map(check => check.theme), ["light", "dark"], "B5 full: Home then End under full motion");
});

test("B14 bites: the vendored absolute, nowrap corners overflow the plate at phone widths", { skip }, async () => {
	// The pre-fix layout: corners absolutely placed with white-space:nowrap (the vendored kit CSS alone). The shipped CSS
	// drops the vendored corner offsets, inert on its static corners (round-4 budget fix), so they come back here too.
	const H = '[data-vpk-engine="anatomy-hero"] .iso-plate-corner';
	const VENDORED = `[data-vpk-engine="anatomy-hero"] .iso-plate-corners{display:block!important}${H}{position:absolute!important;line-height:1!important}${H}[data-corner="hint"]{white-space:nowrap!important}${H}[data-corner="fig"]{top:0;left:0}${H}[data-corner="title"]{top:0;right:0}${H}[data-corner="hint"]{bottom:0;left:0}${H}[data-corner="readout"]{right:0;bottom:0}@media (max-width:560px){${H}[data-corner="hint"]{bottom:18px}}`;
	for (const width of [390, 600]) {
		await withPage(DEMO, { reducedMotion: "reduce", viewport: { width, height: 900 } }, async page => {
			const args = { selector: '[data-vpk-figure="dial"]', text: "between blocks · reads 18.0 px" };
			assert.deepEqual(await page.evaluate(CORNER_FIT, args), [], `${width}px: the shipped corners fit`);
			await page.addStyleTag({ content: VENDORED });
			const issues = await page.evaluate(CORNER_FIT, args);
			assert.ok(issues.some(issue => (width === 390 ? /^hint text spans/ : /^hint and readout overlap/).test(issue)), `${width}px: ${issues.join("; ") || "no issue found"}`);
		});
	}
});

test("B15 bites: without the runtime's own reduced-motion listener the tour never comes back", { skip }, async () => {
	// Chromium drops the frame loop's change event for the switch to reduce while a board ticks (the loop reads
	// .matches every frame), and the loop's cached calm then swallows the switch back. A copy of the demo without the
	// mount runtime's own listener is the round-2 page, so the probe must report no resume there. Whether Chromium drops
	// the event is a race with the loop's next frame (a delivered pair resumes the round-2 page through the loop itself, the
	// mutant's resume in about one full suite run in two), so both pages run with the loop's events dropped every time.
	const LISTENER = 'win.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener("change", event => resumeAll(event.matches));';
	const html = fs.readFileSync(DEMO, "utf8");
	assert.equal(html.split(LISTENER).length - 1, 1, "the demo inlines the listener once");
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-anatomy-b15-"));
	const mutant = path.join(dir, "demo-anatomy-hero.html");
	fs.writeFileSync(mutant, html.replace(LISTENER, ""));
	const { hero } = await import(pathToFileURL(path.join(SCRIPTS, "anatomy", "examples", "dial-indicator.hero.mjs")).href);
	for (const [file, own] of [[DEMO, true], [mutant, false]]) {
		await withPage(file, { reducedMotion: "no-preference", init: [DROP_FRAME_LOOP_MEDIA_EVENTS] }, async (page, errors) => {
			assert.equal(await page.evaluate(() => window.__vpkDroppedLoopListeners), 1, "the frame loop's one change listener is the one dropped");
			await page.mouse.move(1, 1);
			await page.locator('[data-vpk-figure="dial"] .iso-plate').scrollIntoViewIfNeeded();
			const toggle = await reducedMotionToggle(page, "dial", islandTour(hero.stage.tour));
			assert.ok(toggle.before !== null && toggle.stopped, `${own ? "shipped" : "mutant"}: touring, then stopped under reduce`);
			if (own) assert.ok(toggle.resumed !== null, "the shipped runtime resumes the tour");
			else assert.equal(toggle.resumed, null, "without its own listener the tour stays off");
			assert.deepEqual(errors, []);
		});
	}
	fs.rmSync(dir, { recursive: true, force: true });
});

test("B16 bites: low-contrast corners and legend fail 4.5:1 in light", { skip }, async () => {
	await withPage(DEMO, { reducedMotion: "reduce", colorScheme: "light" }, async page => {
		const selector = '[data-vpk-figure="dial"]';
		assert.deepEqual((await page.evaluate(TEXT_CONTRAST, selector)).filter(entry => entry.ratio < CONTRAST_MIN), [], "the shipped tokens pass");
		await page.addStyleTag({ content: '[data-vpk-engine="anatomy-hero"]{--anatomy-muted:var(--rule)!important}' });
		const contrast = (await page.evaluate(TEXT_CONTRAST, selector)).filter(entry => entry.ratio < CONTRAST_MIN);
		assert.ok(contrast.every(entry => Number.isFinite(entry.ratio) && entry.ratio > 0), JSON.stringify(contrast));
		const low = contrast.map(entry => entry.text);
		assert.ok(low.includes("Dial indicator") && low.some(text => text.startsWith("Hover or use")) && low.length >= 5, low.join("; ") || "nothing found");
	});
});

test("B17 bites: an uncapped stage, a plate without scroll-margin, or the round-4 240px floor hides the readout", { skip }, async () => {
	const UNCAPPED = '[data-vpk-engine="anatomy-hero"] .iso-svg{width:100%!important;max-width:none!important;max-height:none!important}';
	const NO_MARGIN = '[data-vpk-engine="anatomy-hero"] .iso-plate{scroll-margin:0!important}';
	// The round-4 sizing: a 240px drawing floor and a fixed 80px margin, too tall for 200% zoom and phone landscape.
	const FLOOR = '[data-vpk-engine="anatomy-hero"] .iso-svg{max-height:max(240px,100vh - 300px)!important}[data-vpk-engine="anatomy-hero"] .iso-plate{scroll-margin:80px 0!important}';
	const selector = '[data-vpk-figure="dial"]';
	const cases = [[UNCAPPED, "centred", [1280, 800]], [NO_MARGIN, "tab", [1280, 800]], [FLOOR, "tab", [640, 360]], [FLOOR, "tab", [844, 390]], [FLOOR, "centred", [640, 400]]];
	const operate = async (page, how) => {
		if (how === "tab") {
			for (let index = 0; index < 40; index++) {
				await page.keyboard.press("Tab");
				if (await page.evaluate(s => document.activeElement === document.querySelector(`${s} .iso-stage`), selector)) break;
			}
		} else await page.evaluate(s => document.querySelector(`${s} .iso-plate`).scrollIntoView({ block: "center" }), selector);
		await wait(400);
		return page.evaluate(CORNERS_VISIBLE, selector);
	};
	for (const [css, how, [width, height]] of cases) {
		const viewport = { width, height };
		assert.ok(VISIBLE_VIEWPORTS.some(size => size.join("x") === `${width}x${height}`), `${width}x${height} is a B17 viewport`);
		// The shipped sizing keeps every corner clear at the same short viewport.
		if (css === FLOOR) await withPage(DEMO, { reducedMotion: "reduce", viewport }, async page => assert.deepEqual(await operate(page, how), [], `${width}x${height} ${how}: shipped`));
		await withPage(DEMO, { reducedMotion: "reduce", viewport }, async page => {
			await page.addStyleTag({ content: css });
			const issues = await operate(page, how);
			assert.ok(issues.some(issue => /^readout /.test(issue)), `${width}x${height} ${how}: ${issues.join("; ") || "no issue found"}`);
		});
	}
});

// Decision 18d: B6 once read only the reduced-motion page, so an error raised by motion code (which reduced motion
// skips) passed. The error below fires only when the page is not under reduced motion.
test("B6 bites: a console error that only full motion raises fails B6, and nothing else", { skip }, async () => {
	const html = fs.readFileSync(DEMO, "utf8");
	const at = html.lastIndexOf("</body>");
	assert.ok(at > 0);
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-anatomy-b6-"));
	const mutant = path.join(dir, "demo-anatomy-hero.html");
	const motionOnly = '<script>if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setTimeout(() => console.error("full-motion-only failure"), 600);</script>\n';
	// The region's src is relative to the demo's folder; the copy lives elsewhere, so point it at the module.
	const heroModule = path.join(SCRIPTS, "anatomy", "examples", "dial-indicator.hero.mjs");
	const copied = (html.slice(0, at) + motionOnly + html.slice(at)).replace(/(<!-- vpk-anatomy-hero:start id="dial" src=")[^"]*"/, `$1${heroModule}"`);
	assert.ok(copied.includes(heroModule));
	fs.writeFileSync(mutant, copied);
	const result = await checkFigureRuntime(mutant, { themes: ["light"] });
	assert.deepEqual(result.checks.filter(check => !check.ok).map(check => check.id), ["B6"], JSON.stringify(result.checks.filter(check => !check.ok)));
	const b6 = result.checks.filter(check => check.id === "B6");
	assert.equal(b6.length, 1, "B6 is recorded once per hero and theme");
	assert.match(b6[0].detail, /console\.error: full-motion-only failure/);
	fs.rmSync(dir, { recursive: true, force: true });
});

const skipTierB = skip || (!fs.existsSync(ENGINES) && "Tier B (P3) has not built demo-figure-engines.html yet");
// The shared stylesheet animates every colour change (`transition: all`), so computed styles read right after a theme
// switch are mid-transition. Tier B's style probes switch it off.
const NO_TRANSITIONS = "*,*::before,*::after{transition:none!important;animation-duration:0s!important}";

// Computed paint of every drawing element under `selector`, as one comparable string.
const paintOf = selector => {
	const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linejoin", "stroke-linecap", "vector-effect", "opacity", "fill-opacity", "stroke-opacity", "display"];
	return [...document.querySelectorAll(`${selector} :is(path, line, polyline, polygon, ellipse, circle, rect)`)].map(el => {
		const style = getComputedStyle(el);
		return props.map(prop => style.getPropertyValue(prop)).join("|");
	}).join("\n");
};

test("B2, B6 and B12 (B) on the Tier B demo: check-runtime runs the mixed-engine cases in light and dark", { skip: skipTierB }, async () => {
	const result = await checkFigureRuntime(ENGINES);
	const failed = result.checks.filter(check => !check.ok).map(check => `${check.id} ${check.theme}: ${check.detail}`);
	assert.deepEqual(failed, []);
	for (const theme of ["light", "dark"]) {
		const ids = result.checks.filter(check => check.theme === theme).map(check => check.id);
		for (const id of ["B2", "B2 mixed", "B6", "B12", "B12 iso", "B9a", "B5 full", "B11 tour", "B3"]) assert.ok(ids.includes(id), `${theme}: ${id} ran`);
	}
	const mixed = result.checks.find(check => check.id === "B2 mixed");
	assert.match(mixed.detail, /2 boards on one vpkFrameLoop, 2 visible, 2 awake at once/, "both engines were moving at the same time");
});

test("B8 isolation and one look across engines (Tier B)", { skip: skipTierB }, async () => {
	const fillsAt = (page, theme) => page.evaluate(value => {
		document.documentElement.dataset.theme = value;
		const fill = selector => getComputedStyle(document.querySelector(selector)).fill;
		const anatomy = '[data-vpk-engine="anatomy-hero"]';
		const iso = '[data-vpk-engine="iso-kit"]';
		return {
			anatomyTop: fill(`${anatomy} .iso-top`), isoTop: fill(`${iso} [data-vpk-iso-role="top"]`),
			anatomyNear: fill(`${anatomy} [data-shade="3"]`), isoNear: fill(`${iso} [data-vpk-iso-role="fill"]`),
			anatomyFar: fill(`${anatomy} [data-shade="2"]`), anatomyDeep: fill(`${anatomy} [data-shade="0"]`),
		};
	}, theme);
	const luminance = fill => {
		// A color-mix() face computes to color(srgb r g b) with 0–1 channels; rgb() gives 0–255.
		const scale = fill.startsWith("color(srgb") ? 255 : 1;
		const [r, g, b] = fill.replace(/^color\(srgb/, "").match(/[\d.]+/g).slice(0, 3).map(n => Number(n) * scale);
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	await withPage(ENGINES, { reducedMotion: "reduce" }, async (page, errors) => {
		await page.addStyleTag({ content: NO_TRANSITIONS });
		for (const theme of ["light", "dark"]) {
			const fills = await fillsAt(page, theme);
			// K13 (amended at B2, decision 1): tops and near sides match; far sides need not, and the order holds.
			assert.equal(fills.anatomyTop, fills.isoTop, `${theme}: top faces resolve to the same fill`);
			assert.equal(fills.anatomyNear, fills.isoNear, `${theme}: near sides resolve to the same fill`);
			assert.ok(luminance(fills.anatomyTop) > luminance(fills.anatomyNear) && luminance(fills.anatomyNear) > luminance(fills.anatomyFar) && luminance(fills.anatomyFar) >= luminance(fills.anatomyDeep), `${theme}: luminance top > near > far >= deeper: ${JSON.stringify(fills)}`);
		}
		assert.deepEqual(errors, []);
	});
	// Isolation: each engine's block is the only thing styling its own figure, and neither styles the other.
	const heroPaint = '[data-vpk-engine="anatomy-hero"]';
	const isoPaint = '[data-vpk-engine="iso-kit"]';
	for (const theme of ["light", "dark"]) {
		const measure = async removed => withPage(ENGINES, { reducedMotion: "reduce" }, async page => {
			await page.addStyleTag({ content: NO_TRANSITIONS });
			await page.evaluate(value => (document.documentElement.dataset.theme = value), theme);
			if (removed) await page.evaluate(selector => document.querySelector(selector).remove(), removed);
			return { hero: await page.evaluate(paintOf, heroPaint), iso: await page.evaluate(paintOf, isoPaint) };
		});
		const whole = await measure(null);
		const noIso = await measure("style[data-vpk-iso-css]");
		const noAnatomy = await measure("style[data-vpk-anatomy-css]");
		assert.equal(noIso.hero, whole.hero, `${theme}: without the iso block the hero paints the same`);
		assert.equal(noAnatomy.iso, whole.iso, `${theme}: without the anatomy block the iso figure paints the same`);
		assert.notEqual(noIso.iso, whole.iso, `${theme}: the iso block does style the iso figure (the probe bites)`);
		assert.notEqual(noAnatomy.hero, whole.hero, `${theme}: the anatomy block does style the hero (the probe bites)`);
		assert.ok(whole.hero.length > 1000 && whole.iso.length > 500, `${theme}: both figures were measured`);
	}
});

test("B9a (B) the iso stage opens no lightbox and the page has no zoomable node inside either engine root", { skip: skipTierB }, async () => {
	await withPage(ENGINES, { reducedMotion: "reduce" }, async page => {
		await wait(500);
		await page.locator('[data-vpk-engine="iso-kit"] [data-vpk-iso-stage]').click({ position: { x: 20, y: 20 } });
		await wait(300);
		assert.deepEqual(await page.evaluate(() => ({
			open: document.querySelectorAll(".vpkh-lightbox").length,
			zoomable: document.querySelectorAll('[data-vpk-engine] .vpkh-zoomable, [data-vpk-engine].vpkh-zoomable').length,
		})), { open: 0, zoomable: 0 });
	});
});

test("B9b a static figure outside an opt-out root still opens the lightbox", { skip }, async () => {
	await withPage(STATIC, { reducedMotion: "reduce" }, async page => {
		await wait(500);
		const zoomable = page.locator(".vpkh-zoomable").first();
		assert.ok(await zoomable.count(), "the static demo has zoomable figures");
		await zoomable.click();
		await page.waitForSelector(".vpkh-lightbox", { timeout: 3000 });
	});
});

test("B10 enhancer idle: 0 rAF per second on the settled Tier A demo, the Tier B demo (when built) and a static demo", { skip }, async () => {
	for (const file of [DEMO, ...(fs.existsSync(ENGINES) ? [ENGINES] : []), STATIC]) {
		await withPage(file, { reducedMotion: "reduce" }, async (page, errors) => {
			await wait(1500);
			const before = await page.evaluate(() => window.__vpkRafCalls);
			await wait(2000);
			const calls = (await page.evaluate(() => window.__vpkRafCalls)) - before;
			assert.equal(calls, 0, `${path.basename(file)}: ${calls} rAF calls in 2 s idle`);
			assert.deepEqual(errors, []);
		});
	}
});

// A throwaway figure page: `iso` iso-kit figures (distinct ids) with or without the dial hero, through the same
// shell and runtime pipeline the engine demo uses.
async function enginePage(dir, name, { iso, hero }) {
	const [{ renderIsoFigure }, { buildHero }, { applyRuntimePipeline }, { illustrationPage }] = await Promise.all([
		import("../iso/build-figure.mjs"),
		import("../anatomy/hero.mjs"),
		import("../runtime/pipeline.mjs"),
		import("./page.mjs"),
	]);
	const brief = JSON.parse(fs.readFileSync(path.join(HERE, "briefs", "round-trip.json"), "utf8"));
	const file = path.join(dir, `${name}.html`);
	const sections = [];
	for (let index = 0; index < iso; index++) {
		const figure = renderIsoFigure({ ...brief, id: `round-trip-${index + 1}`, figId: `FIG_00${index + 1}` }, { indent: "\t" });
		sections.push(`\t<section class="engine-figure">\n\t\t<h2>Iso figure ${index + 1}</h2>\n${figure.region}\n\t</section>`);
	}
	if (hero) {
		const mod = await import(pathToFileURL(path.join(SCRIPTS, "anatomy", "examples", "dial-indicator.hero.mjs")).href);
		const built = await buildHero(mod, { audit: false, src: path.relative(dir, path.join(SCRIPTS, "anatomy", "examples", "dial-indicator.hero.mjs")).split(path.sep).join("/") });
		sections.push(`\t<section class="engine-figure">\n\t\t<h2>Anatomy hero</h2>\n${built.fragment}\n\t</section>`);
	}
	const html = illustrationPage({ slug: name, title: name, summary: "A fixture page for the check-runtime gate.", eyebrow: "figure engines · fixture", figureHtml: sections.join("\n"), figureEngine: hero ? (iso ? "both" : "anatomy-hero") : "iso-kit" });
	fs.writeFileSync(file, applyRuntimePipeline(html, { filePath: file }));
	return file;
}

test("P4 item 5: check-runtime passes a hero plus two iso-kit figures (B2 mixed sweeps each stage; B10 runs)", { skip }, async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-two-iso-"));
	try {
		const file = await enginePage(dir, "two-iso", { iso: 2, hero: true });
		const result = await checkFigureRuntime(file, { themes: ["light"] });
		assert.deepEqual(result.checks.filter(check => !check.ok).map(check => `${check.id} ${check.hero}: ${check.detail}`), []);
		const ran = result.checks.map(check => check.id);
		assert.ok(ran.includes("B2 mixed"), "B2 mixed ran on a page with two iso stages");
		assert.ok(ran.includes("B10"), "B10 ran");
		assert.equal(ran.filter(id => id === "B12 iso").length, 2, "both iso figures are checked for grayscale");
		assert.match(result.checks.find(check => check.id === "B2 mixed").detail, /2 iso stages hovered in turn/);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test("P4 items 6 and 12: an iso-only page runs B6, B12 iso, B2 idle and B10; a page with no engine root still fails B0 heroes", { skip }, async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vpk-iso-only-"));
	try {
		const file = await enginePage(dir, "iso-only", { iso: 2, hero: false });
		const result = await checkFigureRuntime(file);
		assert.deepEqual(result.checks.filter(check => !check.ok).map(check => `${check.id} ${check.theme}: ${check.detail}`), []);
		for (const theme of ["light", "dark"]) {
			const ids = result.checks.filter(check => check.theme === theme).map(check => check.id).sort();
			assert.deepEqual(ids, ["B10", "B12 iso", "B12 iso", "B2 idle", "B6"], `${theme}: the page-level checks ran, no hero check`);
		}
		const none = await checkFigureRuntime(STATIC, { themes: ["light"] });
		assert.deepEqual(none.checks.map(check => `${check.id} ${check.ok}`), ["B0 heroes false"]);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

// B19: every visible piece of text that belongs to an anatomy hero (plate corners, svg text in the drawing, legend, caption)
// renders at 11 px or more, and the page never scrolls sideways. svg text is measured as rendered: font size times the
// glyph box's screen height over its user-space height, so the scene's transforms count (as iso.browser.test.mjs).
const HERO_FLOOR_PROBE = () => {
	const shown = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
	const texts = [];
	for (const root of document.querySelectorAll('[data-vpk-engine="anatomy-hero"]')) {
		const id = root.getAttribute("data-vpk-figure");
		const plate = root.querySelector(".iso-plate").getBoundingClientRect();
		for (const t of root.querySelectorAll("svg text")) {
			if (!t.textContent.trim() || !shown(t)) continue;
			const r = t.getBoundingClientRect();
			if (r.right < plate.left || r.left > plate.right || r.bottom < plate.top || r.top > plate.bottom) continue;
			const box = t.getBBox();
			if (!box.height) continue;
			texts.push({ id, kind: "svg", text: t.textContent.trim().slice(0, 24), px: (parseFloat(getComputedStyle(t).fontSize) * r.height) / box.height });
		}
		for (const el of root.querySelectorAll("*")) {
			if (el.closest("svg") || !shown(el) || ![...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) continue;
			texts.push({ id, kind: "html", text: el.textContent.trim().slice(0, 24), px: parseFloat(getComputedStyle(el).fontSize) });
		}
	}
	return { texts, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

test("B19 every anatomy hero: figure text at 11 px or more and no sideways scroll, at 1280, 768, 390 and 320 px in both themes (390 px in WebKit and Firefox too)", { skip: skipTierB, timeout: 600000 }, async () => {
	const pw = await import("@playwright/test");
	const runs = [["chromium", [1280, 768, 390, 320]], ["webkit", [390]], ["firefox", [390]]];
	const failures = [];
	let checked = 0;
	for (const [engine, widths] of runs) {
		const browser = await pw[engine].launch();
		try {
			for (const width of widths) for (const theme of ["light", "dark"]) {
				const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
				try {
					const page = await context.newPage();
					for (const file of [DEMO, ENGINES]) {
						await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
						await page.evaluate(async theme => {
							document.documentElement.dataset.theme = theme;
							try { await document.fonts.ready; } catch { /* noop */ }
							await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
						}, theme);
						const probe = await page.evaluate(HERO_FLOOR_PROBE);
						const where = `${engine} ${path.basename(file)} ${width} ${theme}`;
						if (!probe.texts.some(t => t.kind === "html")) failures.push(`${where}: no hero text found`);
						checked += probe.texts.length;
						for (const t of probe.texts.filter(t => t.px < 10.95)) failures.push(`${where}: ${t.id} ${t.kind} "${t.text}" at ${t.px.toFixed(2)} px`);
						if (probe.sideways > 0) failures.push(`${where}: the page scrolls ${probe.sideways} px sideways`);
					}
				} finally {
					await context.close();
				}
			}
		} finally {
			await browser.close();
		}
	}
	assert.ok(checked > 0, "measured some hero text");
	assert.deepEqual(failures, [], `${failures.length} failures:\n${failures.join("\n")}`);
});
