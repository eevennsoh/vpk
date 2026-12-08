// iso-kit browser suite. Opt-in, never in the unit manifest (R25); needs Playwright Chromium and the unsandboxed
// shell:
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/iso/iso.browser.test.mjs
// Covers the narrow-stage CSS on a real page: the callouts hide at 390 px and the flow arrows stay, and the legend
// keeps its type against a host page's unlayered `li { ... !important }` (P4 items 10 and 22).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const skip = process.env.VPK_HTML_BROWSER === "1" ? false : "set VPK_HTML_BROWSER=1 to run the browser suite";

// The template shell's own `li` rule (identity block), which once beat the legend's class rule.
const HOST_LI = 'li { font-size: 17px !important; line-height: 23px !important; font-family: "Geist Mono Numeric", var(--font-body) !important; }';

async function figurePage(dir) {
	const [{ renderIsoFigure }, { applyRuntimePipeline }, { illustrationPage }] = await Promise.all([
		import("./build-figure.mjs"),
		import("../runtime/pipeline.mjs"),
		import("../figures/page.mjs"),
	]);
	const brief = JSON.parse(fs.readFileSync(path.join(HERE, "..", "figures", "briefs", "round-trip.json"), "utf8"));
	brief.annotations = [
		{ kind: "dimension", from: [0, 64, 0], to: [160, 64, 0], text: "160 MM" },
		{ kind: "arrow", from: [52, 36, 10], to: [60, 36, 10] },
		{ kind: "arrow", from: [104, 36, 10], to: [112, 36, 10] },
	];
	const file = path.join(dir, "iso-narrow.html");
	const html = illustrationPage({ slug: "iso-narrow", title: "Narrow stage", summary: "Fixture.", eyebrow: "fixture", figureHtml: `\t${renderIsoFigure(brief, { indent: "\t" }).region}`, figureEngine: "iso-kit" });
	fs.writeFileSync(file, applyRuntimePipeline(html, { filePath: file }).replace("</head>", `<style>${HOST_LI}</style>\n</head>`));
	return file;
}

const PROBE = () => {
	const display = el => getComputedStyle(el).display;
	const box = el => {
		const rect = el.getBoundingClientRect();
		return rect.width > 0 || rect.height > 0;
	};
	const li = document.querySelector(".vpk-iso-legend li");
	const dot = li?.querySelector("span");
	const type = el => (el ? { size: getComputedStyle(el).fontSize, line: getComputedStyle(el).lineHeight, family: getComputedStyle(el).fontFamily } : null);
	return {
		arrows: [...document.querySelectorAll('[data-vpk-iso-annotation="arrow"] path')].map(box),
		labels: [...document.querySelectorAll("[data-vpk-iso-label-for]")].map(display),
		dimensions: [...document.querySelectorAll('[data-vpk-iso-annotation="dimension"]')].map(display),
		legend: li ? display(li.parentElement) : null,
		li: type(li),
		dot: type(dot),
		dotBox: dot ? (({ height }) => height)(dot.getBoundingClientRect()) : null,
		arrowStroke: getComputedStyle(document.querySelector('[data-vpk-iso-annotation="arrow"] path')).strokeWidth,
		leaderStroke: getComputedStyle(document.querySelector('[data-vpk-iso-role="leader"]')).strokeWidth,
	};
};

test("390 px: callouts hide, flow arrows stay visible and heavier than leaders, legend type is 11 px mono", { skip }, async () => {
	const fs2 = await import("node:fs");
	const os = await import("node:os");
	const dir = fs2.mkdtempSync(path.join(os.tmpdir(), "vpk-iso-narrow-"));
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const file = await figurePage(dir);
		for (const [width, narrow] of [[390, true], [1280, false]]) {
			const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
			try {
				const page = await context.newPage();
				const errors = [];
				page.on("pageerror", error => errors.push(error.message));
				await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
				await page.evaluate(async () => {
					try { await document.fonts.ready; } catch { /* noop */ }
				});
				const probe = await page.evaluate(PROBE);
				const label = `${width}px`;
				assert.equal(probe.arrows.length, 2, `${label}: two arrow annotations`);
				assert.deepEqual(probe.arrows, [true, true], `${label}: every arrow path has a non-zero box`);
				assert.ok(Number.parseFloat(probe.arrowStroke) > Number.parseFloat(probe.leaderStroke), `${label}: flow arrows are heavier than leaders (${probe.arrowStroke} vs ${probe.leaderStroke})`);
				if (narrow) {
					assert.ok(probe.labels.length > 0 && probe.labels.every(value => value === "none"), `${label}: label callouts hidden`);
					assert.ok(probe.dimensions.length > 0 && probe.dimensions.every(value => value === "none"), `${label}: dimension notes hidden (their text is in the legend)`);
					assert.equal(probe.legend, "flex", `${label}: the legend is shown`);
					assert.equal(probe.li.size, "11px", `${label}: legend type is 11 px, not the host li rule's 17 px (${JSON.stringify(probe.li)})`);
					assert.match(probe.li.family, /mono/i, `${label}: legend is set in the mono face (${probe.li.family})`);
					assert.notEqual(probe.li.line, "23px", `${label}: the host li line-height does not apply`);
					assert.equal(probe.dot.size, "11px", `${label}: the legend digit is 11 px, the figure text floor (${probe.dot.size})`);
					assert.equal(probe.dot.line, "11px", `${label}: the digit's line box (${probe.dot.line}) fits its 20 px circle`);
					assert.ok(probe.dotBox <= 22, `${label}: the circle stays 20 px tall (${probe.dotBox})`);
				} else {
					assert.ok(probe.labels.every(value => value !== "none"), `${label}: label callouts shown`);
					assert.ok(probe.dimensions.every(value => value !== "none"), `${label}: dimension notes shown`);
				}
				assert.deepEqual(errors, [], `${label}: no page errors`);
			} finally {
				await context.close();
			}
		}
	} finally {
		await browser.close();
		fs2.rmSync(dir, { recursive: true, force: true });
	}
});

// Hover-only accent outline (user decision 2026-10-27): at rest the focal part has its accent faces and the neutral 1 px edge;
// under .is-active (hover, select) the same edge takes the 2 px accent outline. Both themes.
test("focal at rest has no accent outline; .is-active gives it the 2 px accent outline, light and dark", { skip }, async () => {
	const fs2 = await import("node:fs");
	const os = await import("node:os");
	const dir = fs2.mkdtempSync(path.join(os.tmpdir(), "vpk-iso-outline-"));
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const file = await figurePage(dir);
		for (const theme of ["light", "dark"]) {
			const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
			try {
				const page = await context.newPage();
				await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
				const probe = await page.evaluate(theme => {
					document.documentElement.dataset.theme = theme;
					const part = document.querySelector("[data-vpk-iso-focal]");
					const edge = part.querySelector(':scope > [data-vpk-iso-role="edge"]');
					const neutral = document.querySelector('[data-vpk-iso-part]:not([data-vpk-iso-focal]) > [data-vpk-iso-role="edge"]');
					// The edge's own stroke transition would report a mid-way colour; read the end state.
					edge.style.transition = "none";
					const read = () => ({ stroke: getComputedStyle(edge).stroke, width: getComputedStyle(edge).strokeWidth });
					const swatch = document.createElement("i");
					swatch.style.color = "var(--ill-accent)";
					document.body.append(swatch);
					const accent = getComputedStyle(swatch).color;
					const rest = read();
					part.classList.add("is-active");
					const active = read();
					return { rest, active, accent, neutral: getComputedStyle(neutral).stroke };
				}, theme);
				assert.equal(probe.rest.width, "1px", `${theme}: the focal edge is 1 px at rest`);
				assert.equal(probe.rest.stroke, probe.neutral, `${theme}: the focal edge at rest is every part's neutral edge`);
				assert.notEqual(probe.rest.stroke, probe.accent, `${theme}: no accent stroke at rest`);
				assert.equal(probe.active.width, "2px", `${theme}: .is-active gives a 2 px outline`);
				assert.equal(probe.active.stroke, probe.accent, `${theme}: .is-active outlines it in the accent`);
			} finally {
				await context.close();
			}
		}
	} finally {
		await browser.close();
		fs2.rmSync(dir, { recursive: true, force: true });
	}
});

// The figure text floor outside a story (illustrations.md § Narrow stages; quality-gates.md): on every library illustration, at
// each width and in both themes, every visible piece of figure text (svg callouts and tag numerals, measured as the glyph box's
// screen height over its user-space height × the font size, so CSS transforms count; html text in the plate: the legend, the
// readout, controls, the caption) renders at 11 px or more, no two tag discs overlap or leave the stage, and the page never
// scrolls sideways. 390 px also runs in WebKit and Firefox.
const FLOOR_PROBE = () => {
	const shown = el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
	const out = [];
	for (const fig of document.querySelectorAll("figure.vpk-iso-plate")) {
		const stage = fig.querySelector("[data-vpk-iso-stage]");
		const sr = stage.getBoundingClientRect();
		for (const t of fig.querySelectorAll("svg text")) {
			if (!t.textContent.trim() || !shown(t)) continue;
			const r = t.getBoundingClientRect();
			if (r.right < sr.left || r.left > sr.right || r.bottom < sr.top || r.top > sr.bottom) continue;
			const box = t.getBBox();
			if (!box.height) continue;
			out.push({ kind: "svg", text: t.textContent.trim().slice(0, 20), px: (parseFloat(getComputedStyle(t).fontSize) * r.height) / box.height });
		}
		for (const el of fig.querySelectorAll("*")) {
			if (el.closest("svg") || !shown(el) || ![...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) continue;
			out.push({ kind: "html", text: el.textContent.trim().slice(0, 20), px: parseFloat(getComputedStyle(el).fontSize) });
		}
		const discs = [...fig.querySelectorAll("[data-vpk-iso-tag]")].filter(shown).map(g => {
			const r = g.querySelector("circle").getBoundingClientRect();
			return { n: g.getAttribute("data-vpk-iso-tag"), x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
		});
		const clash = [];
		for (const [i, a] of discs.entries()) {
			if (a.x - a.r < sr.left - 0.5 || a.x + a.r > sr.right + 0.5 || a.y - a.r < sr.top - 0.5 || a.y + a.r > sr.bottom + 0.5) clash.push(`tag ${a.n} leaves the stage`);
			for (const b of discs.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) clash.push(`tags ${a.n} and ${b.n} overlap`);
		}
		return { texts: out, clash, tags: discs.length, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
	}
	return null;
};

test("every library illustration: figure text at 11 px or more, tags apart, no sideways scroll, at every width and theme", { skip, timeout: 600000 }, async () => {
	const { ILLUSTRATIONS } = await import("../shared.mjs");
	const pw = await import("@playwright/test");
	const files = fs.readdirSync(ILLUSTRATIONS).filter(name => name.endsWith(".html")).sort();
	assert.equal(files.length, 12, "the twelve library illustrations");
	const runs = [["chromium", [1280, 768, 721, 720, 390, 320]], ["webkit", [390]], ["firefox", [390]]];
	const failures = [];
	for (const [engine, widths] of runs) {
		const browser = await pw[engine].launch();
		try {
			for (const width of widths) for (const theme of ["light", "dark"]) {
				const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
				try {
					const page = await context.newPage();
					for (const name of files) {
						await page.goto(pathToFileURL(path.join(ILLUSTRATIONS, name)).href, { waitUntil: "load" });
						await page.evaluate(async theme => {
							document.documentElement.dataset.theme = theme;
							try { await document.fonts.ready; } catch { /* noop */ }
							await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
						}, theme);
						const probe = await page.evaluate(FLOOR_PROBE);
						const where = `${engine} ${name} ${width} ${theme}`;
						if (!probe) { failures.push(`${where}: no iso figure`); continue; }
						const small = probe.texts.filter(t => t.px < 10.95);
						if (small.length) failures.push(`${where}: ${small.length} text(s) under 11 px, smallest ${Math.min(...small.map(t => t.px)).toFixed(2)} px ("${small.sort((a, b) => a.px - b.px)[0].text}", ${small[0].kind})`);
						if (probe.clash.length) failures.push(`${where}: ${probe.clash.join(", ")}`);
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
	assert.deepEqual(failures, [], `${failures.length} failures:\n${failures.join("\n")}`);
});
