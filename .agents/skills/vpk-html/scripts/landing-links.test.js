#!/usr/bin/env node

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

let modules;

async function loadModules() {
	if (!modules) {
		const [checkHtml, shared] = await Promise.all([
			import("./check-html.mjs"),
			import("./shared.mjs"),
		]);
		modules = {
			validateHtmlFile: checkHtml.validateHtmlFile,
			ROOT: shared.ROOT,
		};
	}
	return modules;
}

function readLandingRows(indexPath) {
	const html = fs.readFileSync(indexPath, "utf8");
	return [...html.matchAll(/<a class="cover-index-link" href="([^"]+)" data-gallery-row/g)].map(match => match[1]);
}

function readCssBlock(html, selector) {
	const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`).exec(html);
	assert.ok(match, `missing CSS block: ${selector}`);
	return match[1];
}

function readCssBlocks(html, selector) {
	const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return [...html.matchAll(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`, "g"))]
		.map(match => match[1]);
}

test("gallery rows link only to examples, figure assets and iso-kit collections", async () => {
	const { ROOT } = await loadModules();
	const rows = readLandingRows(path.join(ROOT, "index.html"));
	assert.ok(rows.length > 0, "expected gallery rows");
	const allowed = /^(?:assets\/examples\/[a-z0-9-]+\/[a-z0-9-]+\.html|assets\/(?:diagrams|illustrations)\/[a-z0-9-]+\.html|assets\/demos\/demo-illustration-gallery[a-z0-9-]*\.html|local\/artifacts\/vpk-html\/[a-z0-9-]+\/[a-z0-9-]+\.html)$/;
	for (const href of rows) {
		assert.match(href, allowed, `gallery row points outside the gallery: ${href}`);
		assert.doesNotMatch(href, /assets\/templates\//, `gallery row must not point at a template: ${href}`);
	}
});

test("the gallery has one index, numbered like a story cover", async () => {
	const { ROOT } = await loadModules();
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	const sections = [...html.matchAll(/<section class="cover-index-group gallery-section" id="([a-z-]+)"/g)].map(match => match[1]);
	assert.deepEqual(sections, ["foundation-tabs", "examples", "illustrations", "diagrams", "charts-distribution", "charts-comparison", "charts-time-series", "charts-parts-intensity", "charts-relationships"]);
	assert.doesNotMatch(html, /id="site-sidebar-right"|class="cover-index"/, "one index: no sidebar and no separate summary");
	assert.equal((html.match(/<h1\b/g) || []).length, 1);
	assert.match(html, /<h1 class="cover-title" id="gallery-title">Stories and assets<\/h1>/);
	const headings = [...html.matchAll(/<h2 id="[a-z-]+-title">([^<]+)<\/h2>/g)].map(match => match[1]);
	assert.deepEqual(headings.map(heading => heading.split(". ")[0]), ["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
	assert.deepEqual(headings.slice(0, 2), ["1. Foundations", "2. Examples"]);
	for (const [index, id] of sections.entries()) {
		const group = html.slice(html.indexOf(`id="${id}"`), sections[index + 1] ? html.indexOf(`id="${sections[index + 1]}"`) : undefined);
		const folios = [...group.matchAll(/class="cover-folio">([^<]+)</g)].map(match => match[1]);
		assert.deepEqual(folios, folios.map((_, row) => `${index + 1}.${row + 1}`), `${id} rows count within the group`);
	}
	const { FOUNDATION_TABS } = await import("./foundation-gallery.mjs");
	const tabs = html.slice(html.indexOf('id="foundation-tabs"'), html.indexOf('id="examples"'));
	assert.deepEqual([...tabs.matchAll(/href="([^"]+)"><span class="cover-index-title">([^<]+)</g)].map(match => [match[1], match[2]]), FOUNDATION_TABS.map(([key, label]) => [`foundations.html#fd-${key}`, label]), "Foundations lists each tab as a deep link");
	const illustrations = html.slice(html.indexOf('id="illustrations"'), html.indexOf('id="diagrams"'));
	assert.match(illustrations, /id="illustrations-title">3\. Illustrations<\/h2>/);
	const allIllustrations = readLandingRows(path.join(ROOT, "index.html")).filter(href => /^assets\/(illustrations\/|demos\/demo-illustration-gallery)/.test(href));
	assert.deepEqual([...illustrations.matchAll(/href="([^"]+)" data-gallery-row/g)].map(match => match[1]), allIllustrations);
	for (const retired of ["Document types", "Exploration and planning", "Code review and understanding", "Prototyping", "Decks", "Research and learning", "Reports", "Custom editing interfaces"]) {
		assert.doesNotMatch(html, new RegExp(`>${retired}<`), `template section ${retired} is gone`);
	}
	const examples = html.slice(html.indexOf('id="examples"'), html.indexOf('id="illustrations"'));
	assert.equal((examples.match(/data-gallery-row/g) || []).length, 4, "every example has a row");
	// The Butter List comparison is a local row: hidden until a development host serves its artifact.
	assert.match(examples, /href="local\/artifacts\/vpk-html\/butter-list-drag\/butter-list-drag\.html" data-gallery-row data-gallery-local hidden><span class="cover-index-title">Dragging rows, before and after</);
});

test("the dedicated page and design guide contain the full foundations reference", async () => {
	const { ROOT } = await loadModules();
	const { reference, tables } = await import("./foundations.mjs");
	const html = fs.readFileSync(path.join(ROOT, "foundations.html"), "utf8");
	const guide = fs.readFileSync(path.join(ROOT, "design.md"), "utf8");
	assert.ok(guide.includes(reference()), "Run node .agents/skills/vpk-html/scripts/foundations.mjs --write");
	for (const [title, , rows] of Object.values(tables)) {
		assert.ok(html.includes(`<table aria-label="${title}">`), title);
		for (const [name] of rows) assert.ok(html.includes(name), name);
	}
	for (const [name, light, dark, source] of tables.colors[2]) {
		assert.ok(source && light && dark, name);
		assert.ok(html.includes(`style="background:var(${name})"`), name);
	}
});

test("the gallery and Foundations link both ways without stacking their content", {
	skip: process.env.VPK_HTML_BROWSER !== "1",
	timeout: 30000,
}, async () => {
	const { ROOT } = await loadModules();
	const { FOUNDATION_TABS } = await import("./foundation-gallery.mjs");
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
		const index = pathToFileURL(path.join(ROOT, "index.html")).href;
		await page.goto(index);
		await page.locator('#foundation-tabs a[href="foundations.html#fd-states"]').click();
		await page.waitForURL("**/foundations.html#fd-states");
		await page.waitForFunction(() => Math.abs(document.getElementById("fd-states").getBoundingClientRect().top) < 40);
		assert.equal(await page.getByRole("tab").count(), 0, "Foundations has no tab bar");
		assert.deepEqual(await page.locator(".fd-section-title").allInnerTexts(), FOUNDATION_TABS.map(([, label]) => label), "every section reads as one page");
		assert.equal(await page.locator("[data-gallery-row], .docnav-controls").count(), 0);
		assert.equal(await page.locator("#site-sidebar-right, .sidebar").count(), 0, "a page opened from the index has no sidebar");
		await page.locator('.cover-kicker a[href="index.html"]').click();
		await page.waitForURL(index);
		await page.goto(index + "#fd-motion");
		await page.waitForURL("**/foundations.html#fd-motion");
		await page.waitForFunction(() => Math.abs(document.getElementById("fd-motion").getBoundingClientRect().top) < 40);
	} finally { await browser.close(); }
});

test("the gallery reads like a story page: the reading rail, chapter grid and theme replace docnav", {
	skip: process.env.VPK_HTML_BROWSER !== "1",
	timeout: 30000,
}, async () => {
	const { ROOT } = await loadModules();
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
		await page.goto(pathToFileURL(path.join(ROOT, "index.html")).href);
		await page.waitForFunction(() => document.querySelector(".story-rail-tools [data-vpk-theme-toggle]"));
		assert.equal(await page.locator(".docnav-controls").count(), 0, "no docnav stepper");
		assert.equal(await page.locator("body > [data-vpk-theme-toggle]").count(), 0, "the theme sits in the dock, not a corner");
		const ticks = page.locator(".story-timeline-tick");
		assert.equal(await ticks.count(), 9, "one tick per index group");
		const active = () => page.evaluate(() => [...document.querySelectorAll(".story-timeline-tick")].findIndex(tick => tick.classList.contains("story-timeline-playhead")));
		assert.equal(await active(), 0);
		await page.mouse.wheel(0, 100000);
		await page.waitForFunction(() => document.querySelectorAll(".story-timeline-tick")[8].classList.contains("story-timeline-playhead"));
		await page.mouse.wheel(0, -100000);
		await page.waitForFunction(() => document.querySelectorAll(".story-timeline-tick")[0].classList.contains("story-timeline-playhead"));
		const ruler = await page.locator(".story-timeline-ruler").boundingBox();
		await page.mouse.move(ruler.x + ruler.width / 2, ruler.y + ruler.height / 2);
		await page.waitForFunction(() => document.querySelector("#story-player-controls").dataset.contextVisible === "true");
		assert.match(await page.locator(".story-context-title").textContent(), /Charts: distributions/);
		assert.equal(await page.locator(".story-context-thumb svg").count(), 1, "the preview shows the group's cover tile");
		await page.mouse.move(700, 500);
		await page.locator(".story-chapter-trigger").click();
		await page.locator('#story-chapters [data-story-jump="7"]').click();
		await page.waitForFunction(() => Math.abs(document.getElementById("charts-parts-intensity").getBoundingClientRect().top) < 80);
		assert.equal(await active(), 7);
		assert.equal(await page.locator('#story-chapters [data-story-jump="7"]').getAttribute("aria-current"), "step");
		await page.locator("[data-vpk-theme-toggle]").click();
		await page.locator("[data-vpk-theme-toggle]").click();
		assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
	} finally { await browser.close(); }
});

test("Foundations supports theme changes, keyboard navigation and a filtered mobile reference", {
	skip: process.env.VPK_HTML_BROWSER !== "1",
	timeout: 30000,
}, async () => {
	const { ROOT } = await loadModules();
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
		await page.goto(pathToFileURL(path.join(ROOT, "foundations.html")).href);
		const swatch = page.locator('[data-copy="--ink"]');
		const theme = page.locator('[data-vpk-theme-toggle]');
		const light = await swatch.innerText();
		await theme.click();
		await theme.click();
		assert.notEqual(await swatch.innerText(), light);
		await page.setViewportSize({ width: 320, height: 740 });
		await page.locator("#fd-colors summary").first().click();
		await page.getByRole("searchbox").fill("--paper-background");
		const matches = page.locator("#fd-colors details[open] tbody tr:visible");
		assert.equal(await matches.count(), 1);
		assert.equal(await matches.locator("th").innerText(), "--paper-background");
		assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
	} finally { await browser.close(); }
});

test("Motion inventory uses the shipped registry in the gallery and Markdown", async () => {
	const { ROOT } = await loadModules();
	const { MOTION_TOKENS } = await import('./motion-tokens.mjs');
	const { motionTables, samplerRecipes } = await import('./foundations-motion.mjs');
	const { renderFoundations } = await import('./foundation-gallery.mjs');
	const guide = fs.readFileSync(path.join(ROOT, 'design.md'), 'utf8');
	const html = renderFoundations();
	for (const [name, value] of Object.entries(MOTION_TOKENS)) {
		assert.ok(motionTables.motionTokens[2].some(row => row[0] === name && row[1] === value), name);
	}
	for (const [, , rows] of Object.values(motionTables)) for (const row of rows) for (const value of row) {
		assert.ok(guide.includes(value), `Markdown missing ${value}`);
		const escaped = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('#', '&#35;');
		assert.ok(html.includes(escaped), `Gallery missing ${value}`);
	}
	for (const recipe of samplerRecipes) {
		assert.ok(MOTION_TOKENS[recipe.duration], recipe.id);
		assert.ok(MOTION_TOKENS[recipe.curve], recipe.id);
	}
});

test("Motion remains inspectable through keys, interruption, reduced motion and responsive layouts", {
	skip: process.env.VPK_HTML_BROWSER !== '1', timeout: 90000,
}, async () => {
	const { ROOT } = await loadModules();
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	const evidence = process.env.VPK_HTML_EVIDENCE === '1' ? path.resolve(ROOT, '../../..', 'output/agent-browser/vpk-motion-gallery') : null;
	if (evidence) fs.mkdirSync(evidence, { recursive: true });
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...(evidence ? { recordVideo: { dir: evidence, size: { width: 1440, height: 900 } } } : {}) });
	try {
		const page = await context.newPage();
		const setProgress = amount => page.getByRole('slider', { name: 'Inspect motion progress' }).evaluate((element, value) => { element.value = String(value); element.dispatchEvent(new Event('input', { bubbles: true })); }, amount);
		const settled = () => page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.playState === 'running' && animation.id.startsWith('fd-')).map(animation => animation.finished.catch(() => {}))));
		const errors = [];
		page.on('pageerror', error => errors.push(error.message));
		await page.goto(pathToFileURL(path.join(ROOT, 'foundations.html')).href + '#fd-motion');
		await page.evaluate(() => document.fonts.ready);
		await page.waitForFunction(() => Math.abs(document.getElementById('fd-motion').getBoundingClientRect().top) < 40);
		assert.equal(await page.getByRole('button', { name: 'Replay', exact: true }).count(), 1);
		assert.equal(await page.evaluate(() => document.getAnimations().filter(item => item.id === 'fd-sampler' && item.playState === 'running').length), 0);
		await page.locator('#fd-components').scrollIntoViewIfNeeded();
		const frameHeight = await page.locator('.fd-model').evaluate(element => element.offsetHeight);
		await page.getByRole('button', { name: 'Video', exact: true }).click();
		await page.getByRole('button', { name: 'Slides', exact: true }).click();
		await page.getByRole('button', { name: 'Page', exact: true }).click();
		assert.equal(await page.locator('.fd-model').evaluate(element => element.offsetHeight), frameHeight);
		await page.locator('#fd-motion').scrollIntoViewIfNeeded();
		await page.getByRole('button', { name: '0.1×', exact: true }).click();
		await page.getByRole('button', { name: 'Replay', exact: true }).click();
		await page.waitForFunction(() => Number(document.querySelector('.fd-sampler input').value) > 2);
		await page.getByRole('button', { name: 'Pause', exact: true }).click();
		assert.equal(await page.getByRole('button', { name: 'Resume', exact: true }).count(), 1);
		await setProgress(37);
		assert.equal(await page.getByRole('slider').inputValue(), '37');
		for (const id of ['move', 'press', 'draw', 'chapter', 'menu']) {
			await page.getByRole('combobox', { name: 'Motion specimen' }).selectOption(id);
			await setProgress(50);
			assert.equal(await page.getByRole('slider').inputValue(), '50');
		}
		await setProgress(100);
		for (const width of [1440, 1110, 390, 320]) {
			await page.setViewportSize({ width, height: 900 });
			await page.evaluate(() => new Promise(requestAnimationFrame));
			await page.evaluate(() => { for (const details of document.querySelectorAll('#fd-motion details')) details.open = true; });
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${width}px opened tables: ${JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('body *')].filter(element => element.getBoundingClientRect().right > innerWidth + 1).map(element => [element.tagName, element.className, element.getBoundingClientRect().right]).slice(0, 12)))}`);
			await page.evaluate(() => { for (const details of document.querySelectorAll('#fd-motion details')) details.open = false; document.getElementById('foundations').scrollIntoView({ block: 'start', behavior: 'instant' }); });
			await settled();
			if (evidence) await page.screenshot({ path: path.join(evidence, width + '-motion-light.png') });
		}
		await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
		await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
		await setProgress(35);
		assert.equal(await page.getByRole('slider').inputValue(), '35');
		assert.equal(await page.evaluate(() => document.getAnimations().filter(item => item.playState === 'running' && item.id.startsWith('fd-')).length), 0);
		if (evidence) await page.screenshot({ path: path.join(evidence, '320-motion-reduced-dark.png') });
		if (evidence) {
			await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' });
			await page.setViewportSize({ width: 1110, height: 900 });
			await page.getByRole('combobox', { name: 'Motion specimen' }).selectOption('move');
			await page.getByRole('button', { name: '0.1×', exact: true }).click();
			await settled();
			for (const amount of [0, 50, 100]) { await setProgress(amount); await page.screenshot({ path: path.join(evidence, `move-frame-${amount}.png`) }); }
		}
		if (process.env.VPK_HTML_AXE_SOURCE) {
			await page.addScriptTag({ path: process.env.VPK_HTML_AXE_SOURCE });
			const audits = [];
			for (const colorScheme of ['light', 'dark']) {
				await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
				const result = await page.evaluate(() => window.axe.run({ include: [['[data-foundations]'], ['.cover-kicker']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } }));
				audits.push({ colorScheme, violations: result.violations });
			}
			if (evidence) fs.writeFileSync(path.join(evidence, 'accessibility.json'), JSON.stringify(audits, null, 2));
			assert.deepEqual(audits.flatMap(audit => audit.violations.map(violation => [audit.colorScheme, violation.id, violation.nodes.map(node => node.target)])), []);
		}
		assert.deepEqual(errors, []);
		const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
		const phone = await touch.newPage();
		await phone.goto(pathToFileURL(path.join(ROOT, 'foundations.html')).href + '#fd-motion');
		await phone.locator('#fd-components').scrollIntoViewIfNeeded();
		await phone.getByRole('button', { name: 'Video', exact: true }).tap();
		assert.equal(await phone.locator('.fd-model').getAttribute('data-mode'), '2');
		assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
		await touch.close();
	} finally { await context.close(); await browser.close(); }
});

test("every page the index opens carries one back button to the index", async () => {
	const { ROOT } = await loadModules();
	const index = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	const pages = [...new Set([...index.matchAll(/class="cover-index-link" href="([^"#]+)/g)].map(match => match[1]))].filter(href => !href.startsWith("local/"));
	assert.ok(pages.length > 80, "the index lists the library");
	const missing = pages.filter(href => {
		const html = fs.readFileSync(path.join(ROOT, href), "utf8");
		// Asset pages and Foundations carry the link in markup; an example's cover adds it from its JSON model.
		const backs = [...html.replace(/\\"/g, '"').matchAll(/class="gallery-back" href="([^"]+)"/g)].map(match => match[1]);
		return backs.length !== 1 || path.resolve(path.dirname(path.join(ROOT, href)), backs[0]) !== path.join(ROOT, "index.html");
	});
	assert.deepEqual(missing, [], "pages without exactly one back button to index.html");
});

test("the EU26 example row stays hidden until a host serves local artifacts", async () => {
	const { ROOT } = await loadModules();
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	assert.match(html, /href="local\/artifacts\/vpk-html\/eu26-animation-explained\/eu26-animation-explained\.html" data-gallery-row data-gallery-local hidden>/);
	assert.match(html, /\.cover-index-link\[hidden\] \{ display: none; \}/, "hidden beats the row's flex display");
	const script = html.match(/<script data-gallery-local-rows>([\s\S]*?)<\/script>/)[1];
	assert.match(script, /location\.protocol/, "file:// never probes");
	assert.match(script, /method: "HEAD"/);
});

test("landing removes decorative section separators", async () => {
	const { ROOT } = await loadModules();
	const landing = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

	for (const selector of [".cover-index-link", ".cover-index-group"]) {
		assert.doesNotMatch(readCssBlock(landing, selector), /border-(?:top|bottom)\s*:/);
	}

	const titleBlocks = readCssBlocks(landing, ".cover-title");
	assert.ok(titleBlocks.length > 0, "missing cover title CSS");
	for (const block of titleBlocks) {
		assert.doesNotMatch(block, /(?:border-top|padding-top)\s*:/);
	}
});

test("landing omits logo and search chrome", async () => {
	const { ROOT } = await loadModules();
	const landing = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

	assert.doesNotMatch(landing, /sidebar__logo/);
	assert.doesNotMatch(landing, /sidebar__search/);
	assert.doesNotMatch(landing, /search-input/);
	assert.doesNotMatch(landing, /search__icon/);
	assert.doesNotMatch(landing, /aria-label="Search catalog"/);
});

test("landing has no footer", async () => {
	const { ROOT } = await loadModules();
	const landing = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

	assert.doesNotMatch(landing, /<footer\b/i);
	assert.doesNotMatch(landing, /\bfooter\s*\{/);
	assert.doesNotMatch(landing, /local-only demo catalog/);
});

test("landing backdrop uses plain paper background", async () => {
	const { ROOT } = await loadModules();
	const landing = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	const bodyStyles = readCssBlock(landing, "body");

	assert.match(bodyStyles, /background:\s*var\(--paper-background\);/);
	assert.doesNotMatch(bodyStyles, /grid-background/);
	assert.doesNotMatch(bodyStyles, /background-size\s*:/);
});

test("gallery targets exist and validate", async () => {
	const { ROOT, validateHtmlFile } = await loadModules();
	for (const href of readLandingRows(path.join(ROOT, "index.html")).filter(row => !row.startsWith("local/"))) {
		const target = path.join(ROOT, href);
		assert.ok(fs.existsSync(target), `missing landing target: ${href}`);

		const html = fs.readFileSync(target, "utf8");
		// Diagram primitives are copy sources whose placeholders a document fills; finished pages opt in explicitly.
		if (!/^assets\/diagrams\//.test(href) && /{{[^}]+}}/.test(html)) {
			assert.match(
				html,
				/data-vpk-literal-double-braces="true"/,
				`literal double braces require explicit opt-in: ${href}`,
			);
		}

		const result = validateHtmlFile(target);
		assert.equal(
			result.ok,
			true,
			`${href} failed check-html:\n${result.failures.join("\n")}`,
		);
	}
});

test("every figure asset and every example appears in exactly one gallery row", async () => {
	const { ROOT } = await loadModules();
	const rows = readLandingRows(path.join(ROOT, "index.html"));
	const duplicates = rows.filter((href, index) => rows.indexOf(href) !== index);
	assert.deepEqual(duplicates, [], "an entry is listed more than once");
	const listed = folder => fs.readdirSync(path.join(ROOT, "assets", folder)).filter(name => name.endsWith(".html")).map(name => `assets/${folder}/${name}`);
	const examples = fs.readdirSync(path.join(ROOT, "assets", "examples"), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => `assets/examples/${entry.name}/${entry.name}.html`);
	const collections = listed("demos").filter(href => /\/demo-illustration-gallery/.test(href));
	assert.deepEqual(rows.filter(href => href.startsWith("assets/")).sort(), [...examples, ...listed("diagrams"), ...listed("illustrations"), ...collections].sort(), "the gallery lists every example, diagram, illustration and iso-kit collection");
});

test("illustration collections link back to the library without duplicating its index at the bottom", async () => {
	const { ROOT } = await loadModules();
	const rows = readLandingRows(path.join(ROOT, "index.html"));
	const collections = rows.filter(href => href.startsWith("assets/demos/demo-illustration-gallery"));
	assert.ok(collections.length > 0);
	for (const href of collections) {
		const html = fs.readFileSync(path.join(ROOT, href), "utf8");
		assert.ok(/<a class="gallery-back" href="\.\.\/\.\.\/index\.html"/.test(html), `${href} is missing the gallery back link`);
		assert.ok(!/<nav class="gallery-pages"\b|<h2[^>]*>Gallery pages<\/h2>/.test(html), `${href} still has the gallery footer`);
	}
});

test('the States reference supports a mixed selection, validation and reset in either theme', {
	skip: process.env.VPK_HTML_BROWSER !== '1', timeout: 30000,
}, async () => {
	const { ROOT } = await loadModules();
	const { stateGroups } = await import('./interaction-states.mjs');
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	try {
		for (const [width, colorScheme] of [[1440, 'light'], [320, 'dark']]) {
			const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' });
			await page.goto(pathToFileURL(path.join(ROOT, 'foundations.html')).href + '#fd-states');
			const panel = page.locator('#fd-states');
			await panel.waitFor();
			assert.equal(await panel.locator('[data-sample]').count(), stateGroups.flatMap(group => group[1]).length);
			if (width > 520) {
				const columns = await panel.locator('.fd-state-group').first().evaluate(group => {
					const lefts = row => [...row.children].map(cell => Math.round(cell.getBoundingClientRect().left)).join();
					const code = group.querySelector('tbody code');
					const probe = Object.assign(code.cloneNode(), { textContent: 'x'.repeat(code.textContent.length) });
					code.after(probe);
					const drift = Math.abs(code.getBoundingClientRect().width - probe.getBoundingClientRect().width);
					probe.remove();
					return { head: lefts(group.querySelector('thead tr')), rows: [...new Set([...group.querySelectorAll('tbody tr')].map(lefts))], drift, label: group.querySelector('thead th:nth-child(2)').textContent };
				});
				assert.deepEqual(columns.rows, [columns.head], 'every row shares the header column edges');
				assert.ok(columns.drift < 0.5, 'token names keep one advance per character, so the -- ligature cannot pull them left of the column');
				assert.equal(columns.label, 'Background token');
			}
			const all = panel.locator('[data-mixed]');
			assert.ok(await all.evaluate(el => el.indeterminate));
			await all.check();
			assert.equal(await panel.locator('[data-step]:checked').count(), 2);
			const pin = panel.locator('[data-pin]');
			await pin.press('Space');
			assert.equal(await pin.getAttribute('aria-pressed'), 'true');
			await panel.getByRole('button', { name: 'Check title' }).click();
			const field = panel.locator('input[required]');
			assert.equal(await field.getAttribute('aria-invalid'), 'true');
			await field.fill('New title');
			assert.equal(await panel.locator('output').getAttribute('data-state'), 'success');
			const swatch = panel.locator('[data-sample="Selected"]');
			const fill = el => getComputedStyle(el).backgroundColor;
			const orange = await swatch.evaluate(fill);
			await panel.getByRole('button', { name: 'Neutral grey' }).click();
			assert.notEqual(await swatch.evaluate(fill), orange);
			assert.equal(await panel.locator('[data-sample="Hover"] + code').textContent(), '--neutral-hover');
			assert.equal(await field.inputValue(), 'New title');
			assert.equal(await field.evaluate(fill), await panel.locator('[data-sample="Valid"]').evaluate(fill));
			assert.equal(await pin.getAttribute('aria-pressed'), 'true');
			assert.ok(await all.isChecked());
			await panel.locator('[data-clear]').click();
			assert.ok(await panel.locator('[data-clear]').isDisabled());
			assert.ok(await all.evaluate(el => el.indeterminate));
			await panel.locator('summary:visible').click();
			assert.equal(await panel.getByRole('table', { name: 'Neutral grey states' }).locator('tbody tr').count(), 32);
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
			await panel.getByRole('button', { name: 'Orange accent' }).click();
			assert.equal(await swatch.evaluate(fill), orange);
			await page.close();
		}
	} finally { await browser.close(); }
});
