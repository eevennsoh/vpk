#!/usr/bin/env node

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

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
	return [...html.matchAll(/<a\s+class="gallery-row"\s+href="([^"]+)"/g)].map(match => match[1]);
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

test("the gallery lists examples first, then the asset groups, with no template section", async () => {
	const { ROOT } = await loadModules();
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	const sections = [...html.matchAll(/<section class="module-index-section gallery-section" id="([a-z-]+)"/g)].map(match => match[1]);
	assert.deepEqual(sections, ["examples", "illustrations", "generated-illustrations", "diagrams", "charts-distribution", "charts-comparison", "charts-time-series", "charts-parts-intensity", "charts-relationships"]);
	for (const retired of ["Document types", "Exploration and planning", "Code review and understanding", "Prototyping", "Decks", "Research and learning", "Reports", "Custom editing interfaces"]) {
		assert.doesNotMatch(html, new RegExp(`>${retired}<`), `template section ${retired} is gone`);
	}
	const examples = html.slice(html.indexOf('id="examples"'), html.indexOf('id="illustrations"'));
	assert.equal((examples.match(/class="gallery-row__uses"/g) || []).length, 3, "every example says which assets it uses");
	assert.match(examples, /Charts: connected scatter, index chart, stacked area, waffle and chord diagram\./);
	assert.match(examples, /Diagrams: architecture, swimlane, layer stack and state machine\. Illustrations: card anatomy and isometric pipeline\./);
});

test("the EU26 example row stays hidden until a host serves local artifacts", async () => {
	const { ROOT } = await loadModules();
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
	assert.match(html, /<div class="module-index-post" data-gallery-local hidden>[\s\S]*?href="local\/artifacts\/vpk-html\/eu26-animation-explained\/eu26-animation-explained\.html"/);
	assert.match(html, /\.module-index-post\[hidden\] \{\n\tdisplay: none;\n\}/, "hidden beats the row's flex display");
	const script = html.match(/<script data-gallery-local-rows>([\s\S]*?)<\/script>/)[1];
	assert.match(script, /location\.protocol/, "file:// never probes");
	assert.match(script, /method: "HEAD"/);
});

test("landing removes decorative section separators", async () => {
	const { ROOT } = await loadModules();
	const landing = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

	for (const selector of [".hero-intro", ".gallery-part", ".gallery-row__uses", ".module-index-post"]) {
		assert.doesNotMatch(readCssBlock(landing, selector), /border-(?:top|bottom)\s*:/);
	}

	const titleBlocks = readCssBlocks(landing, ".module-index__title");
	assert.ok(titleBlocks.length > 0, "missing module index title CSS");
	const pageTitleBlock = titleBlocks.at(-1);
	assert.match(pageTitleBlock, /border-top:\s*0;/);
	assert.match(pageTitleBlock, /padding-top:\s*0;/);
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
