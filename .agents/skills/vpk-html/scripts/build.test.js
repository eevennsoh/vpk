#!/usr/bin/env node

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

async function loadShared() {
	return import("./shared.mjs");
}

function cssRuleBlock(source, selector) {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`, "m").exec(source);
	assert.ok(match, `missing CSS rule: ${selector}`);
	return match[1];
}

function cssDeclaration(block, property) {
	const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = new RegExp(`${escaped}:\\s*([^;]+);`).exec(block);
	assert.ok(match, `missing CSS declaration: ${property}`);
	return match[1].trim();
}

test("addMainLandmark closes after body content when head contains a script", async () => {
	const { addMainLandmark } = await loadShared();
	const html = `<!doctype html>
<html>
<head>
<script src="/head.js"></script>
</head>
<body class="doc">
<section>Visible content</section>
<script src="/body.js"></script>
</body>
</html>`;

	const result = addMainLandmark(html);
	const headScript = result.indexOf(`<script src="/head.js"></script>`);
	const bodyOpen = result.indexOf(`<body class="doc">`);
	const mainOpen = result.indexOf("<main>");
	const visibleContent = result.indexOf("<section>Visible content</section>");
	const mainClose = result.indexOf("</main>");
	const bodyScript = result.indexOf(`<script src="/body.js"></script>`);

	assert.ok(headScript < bodyOpen, "fixture should keep the head script before body");
	assert.ok(bodyOpen < mainOpen, "main opens inside body");
	assert.ok(mainOpen < visibleContent, "main wraps visible body content");
	assert.ok(visibleContent < mainClose, "main closes after visible body content");
	assert.ok(mainClose < bodyScript, "body scripts stay outside the main landmark");
});

test("addMainLandmark closes before body end when no body script exists", async () => {
	const { addMainLandmark } = await loadShared();
	const result = addMainLandmark("<html><body><article>Report</article></body></html>");

	assert.match(result, /<body>\n<main><article>Report<\/article>\n<\/main><\/body>/);
});

test("addMainLandmark is idempotent — a document with <main> is unchanged", async () => {
	const { addMainLandmark } = await loadShared();
	const once = addMainLandmark("<html><body><article>Report</article></body></html>");
	const twice = addMainLandmark(once);
	assert.equal(twice, once, "re-running addMainLandmark must not double-wrap");
});

test("addLabeledMainLandmark wraps content and sets the aria-label", async () => {
	const { addLabeledMainLandmark } = await loadShared();
	const result = addLabeledMainLandmark(
		`<html><body>\n<section>Demo</section>\n<script src="/x.js"></script></body></html>`,
		"curated demo",
	);
	assert.match(result, /<main aria-label="curated demo">/, "labeled main carries the aria-label");
	const mainClose = result.indexOf("</main>");
	const bodyScript = result.indexOf(`<script src="/x.js"></script>`);
	assert.ok(mainClose >= 0 && mainClose < bodyScript, "main closes before the trailing body script");
});

test("addLabeledMainLandmark is idempotent", async () => {
	const { addLabeledMainLandmark } = await loadShared();
	const once = addLabeledMainLandmark("<html><body><article>Demo</article></body></html>", "demo");
	const twice = addLabeledMainLandmark(once, "demo");
	assert.equal(twice, once, "re-running addLabeledMainLandmark must not double-wrap");
});

test("buildStylesCssFromTokens emits the shared motion contract", async () => {
	const { buildStylesCssFromTokens } = await loadShared();
	const css = buildStylesCssFromTokens();

	assert.match(css, /--ease-out:\s*cubic-bezier\(0\.16,1,0\.3,1\);/);
	assert.match(css, /--ease-in-out:\s*cubic-bezier\(0\.65,0,0\.35,1\);/);
	assert.match(css, /--vpk-dur-enter:\s*140ms;/);
	assert.match(css, /@keyframes vpk-enter/);
	assert.match(css, /@keyframes vpk-chart-draw/);
	assert.match(css, /@keyframes vpk-chart-grow/);
	assert.match(css, /@keyframes vpk-chart-focal-pulse/);
	assert.match(css, /\.vpk-chart-draw[\s\S]*stroke-dasharray:\s*var\(--vpk-draw-length, 1\);/);
	assert.match(css, /\.vpk-chart-grow[\s\S]*transform-origin:\s*center bottom;/);
	assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.vpk-chart-draw[\s\S]*stroke-dashoffset:\s*0 !important;/);
	assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: vpk-opacity[^;]*;\s*transform: none;\s*filter: none;/);
	assert.doesNotMatch(css, /--vpk-enter-y:\s*0px;/);
	assert.match(css, /@media print[\s\S]*animation:\s*none !important;/);
	assert.doesNotMatch(css, /(^|[^-])ease-in(?!-)/i);
	assert.doesNotMatch(css, /--grid-(?:background|dot|line|major|dot-gap)/);
	assert.doesNotMatch(css, /vpk-slide-(?:in|out|enter)|\.slide\b|data-vpk-motion="deck"/, "the retired deck's slide motion stays out");

	const enterDuration = Number(css.match(/--vpk-dur-enter:\s*(\d+)ms;/)?.[1]);
	assert.ok(enterDuration <= 300, "entrance duration stays under 300ms");
});

test("shared motion roles come from one map and reduced motion never adds a descendant transition", async () => {
	const { MOTION_TOKENS } = await import("./motion-tokens.mjs");
	const { buildStylesCssFromTokens } = await loadShared();
	const css = buildStylesCssFromTokens();
	const root = cssRuleBlock(css, ":root");
	for (const [name, value] of Object.entries(MOTION_TOKENS)) assert.equal(cssDeclaration(root, name), value, name);
	assert.equal(MOTION_TOKENS["--vpk-ui-out"], "cubic-bezier(0.23, 1, 0.32, 1)");
	assert.equal(MOTION_TOKENS["--vpk-ui-move"], "cubic-bezier(0.77, 0, 0.175, 1)");
	assert.equal(css.includes("transition-duration: 200ms !important"), false);
	assert.equal(css.includes("animation-duration: 200ms !important"), false);
	assert.equal(css.includes("transition-duration: 0.001ms !important"), false);
	assert.equal(cssDeclaration(cssRuleBlock(css, ".vpk-chart-tooltip"), "transition"), "none");
	assert.equal(cssRuleBlock(css, "button").includes("transition"), false, "base button geometry never overrides shared interaction timing");
});

test("document arrows jump directly, preserve control focus and never dim the document", async () => {
	const { GlobalRegistrator } = await import("@happy-dom/global-registrator");
	const { buildDocNavJs } = await import("./docnav.mjs");
	GlobalRegistrator.register({ url: "http://localhost/", width: 1280, height: 800 });
	try {
		document.body.setAttribute("data-vpk-docnav", "true");
		document.body.innerHTML = '<main><section>One</section><section>Two</section><section>Three</section><input aria-label="Search"><button>Action</button></main>';
		let y = 0;
		let reduced = false;
		Object.defineProperty(window, "scrollY", { get: () => y, configurable: true });
		Object.defineProperty(document.documentElement, "scrollHeight", { get: () => 2400, configurable: true });
		window.matchMedia = () => ({ matches: reduced });
		const jumps = [];
		const sections = [...document.querySelectorAll("section")];
		sections.forEach((section, index) => {
			section.getBoundingClientRect = () => ({ top: index * 700 - y, height: 600 });
			section.scrollIntoView = options => { jumps.push(options.behavior); y = index * 700; };
		});
		new Function(buildDocNavJs())();
		const arrow = target => target.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
		arrow(document.body);
		assert.deepEqual(jumps, ["instant"]);
		assert.equal(sections[1].classList.contains("is-docnav-active"), true);
		assert.equal(document.querySelector("[data-vpk-progress-arc]").style.transition, "none");
		for (const control of document.querySelectorAll("input, main button, .docnav-controls button")) {
			control.focus();
			arrow(control);
			assert.equal(document.activeElement === control, true);
		}
		assert.equal(jumps.length, 1, "arrows owned by controls are untouched");
		reduced = true;
		document.querySelector("[data-docnav-next]").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
		assert.deepEqual(jumps, ["instant", "instant"]);
		assert.equal(document.querySelector("[data-vpk-progress-arc]").style.transition, "none");
		assert.equal(document.body.hasAttribute("data-docnav-focus"), false);
		y = 0;
		document.dispatchEvent(new Event("scroll"));
		assert.equal(sections[0].classList.contains("is-docnav-active"), true);
	} finally {
		await GlobalRegistrator.unregister();
	}
});

test("quality gate command surface includes focal and tidy audit gates", async () => {
	const { loadThresholds } = await import("./gates.mjs");
	const thresholds = loadThresholds();
	const buildSource = fs.readFileSync(path.join(__dirname, "build.mjs"), "utf8");

	assert.equal(thresholds.focal.maxFocalElements, 1);
	assert.equal(thresholds.motionBudget.maxDurationMs, 300);
	assert.equal(thresholds.captionEcho.minSharedWords, 3);
	assert.match(buildSource, /--check-focal/);
	assert.match(buildSource, /--check-motion-budget/);
	assert.match(buildSource, /--check-caption-echo/);
});

test("enhancement scroll fades are scoped to the active page container region", () => {
	const source = fs.readFileSync(path.join(__dirname, "inject-enhancements.mjs"), "utf8");

	assert.match(source, /left:\s*var\(--vpkh-scroll-fade-left,\s*0\);/);
	assert.match(source, /width:\s*var\(--vpkh-scroll-fade-width,\s*100vw\);/);
	assert.match(source, /\.vpkh-scroll-fade\[data-visible="true"\]/);
	assert.match(source, /const scrollFades = new Map\(\);/);
	assert.match(source, /function readScrollRegionCandidate\(selector\)/);
	assert.match(source, /const selectors = \["\.site-container", "\.page", "\.sheet", "\.doc-page", "\.document-page", "\.post-content", "\.site-column-main", "main", "body"\];/);
	assert.match(source, /for \(const selector of selectors\) \{[\s\S]*const region = readScrollRegionCandidate\(selector\);[\s\S]*if \(region\) return region;/);
	assert.match(source, /return \{ left: 0, width: window\.innerWidth \};/);
	assert.match(source, /const candidate = document\.querySelector\(selector\);/);
	assert.match(source, /function setScrollFade\(edge, visible, region\)/);
	assert.match(source, /function pollScrollFades\(\)/);
	assert.match(source, /document\.addEventListener\("scroll", scheduleScrollUpdate, \{ passive: true, capture: true \}\);/);
	assert.match(source, /window\.setInterval\(pollScrollFades, 250\);/);
	assert.doesNotMatch(source, /html\.vpkh-has-scroll\.vpkh-show-top \.vpkh-scroll-fade/);
});

test("shared control chrome uses ink text and 34px theme toggle", async () => {
	const { wrapSharedCss } = await loadShared();
	const source = wrapSharedCss();
	const root = cssRuleBlock(source, ":root");
	const themeToggle = cssRuleBlock(source, ".vpk-theme-toggle");

	assert.equal(cssDeclaration(root, "--vpk-control-text"), "var(--ink)");
	assert.equal(cssDeclaration(root, "--target-theme"), "34px");
	assert.equal(cssDeclaration(themeToggle, "width"), "var(--target-theme)");
	assert.equal(cssDeclaration(themeToggle, "height"), "var(--target-theme)");
});

test("the gallery sections reuse the cover index's ruled groups and rows", async () => {
	const { buildIndexHtml } = await import("./build-index.mjs");
	const source = await buildIndexHtml();
	const sections = [...source.matchAll(/<section class="cover-index-group gallery-section" id="([a-z-]+)"/g)];
	assert.equal(sections.length, 8);
	assert.doesNotMatch(source, /module-index-post|gallery-row__meta|gallery-row__uses/, "the old row layout is gone");
	assert.equal(cssDeclaration(cssRuleBlock(source, ".cover-index-link"), "min-block-size"), "32px");
});

// Every `property: value` declaration in `css` with the stack of enclosing at-rule preludes
// (`@media ...`, `@supports ...`) it sits in. Comments are dropped first; plain rule blocks do not
// extend the stack, so only conditional-group at-rules appear in `context`.
function declarationsWithContext(css, property) {
	const found = [];
	const stack = [];
	let prelude = "";
	const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
	for (let index = 0; index < text.length; index += 1) {
		const char = text[index];
		if (char === "{") {
			stack.push(prelude.trim().startsWith("@") ? prelude.trim() : "");
			prelude = "";
		} else if (char === "}") {
			stack.pop();
			prelude = "";
		} else if (char === ";") {
			const declaration = prelude.trim();
			if (declaration.startsWith(`${property}:`)) found.push({ value: declaration.slice(property.length + 1).trim(), context: stack.filter(Boolean) });
			prelude = "";
		} else {
			prelude += char;
		}
	}
	return found;
}

test("B2 decision 14: the view() section reveal never applies under prefers-reduced-motion: reduce", async () => {
	const { buildMotionCssBlock } = await loadShared();
	const styles = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
	for (const [label, css] of [["buildMotionCssBlock()", buildMotionCssBlock()], ["styles.css", styles]]) {
		const timelines = declarationsWithContext(css, "animation-timeline");
		assert.ok(timelines.length >= 1, `${label} still declares the scroll-driven section reveal`);
		for (const { value, context } of timelines) {
			assert.equal(value, "view()", `${label}: the only animation-timeline is view()`);
			assert.ok(context.includes("@media (prefers-reduced-motion: no-preference)"), `${label}: view() is declared outside @media (prefers-reduced-motion: no-preference): ${JSON.stringify(context)}`);
			assert.ok(context.includes("@supports (animation-timeline: view())"), `${label}: view() keeps its @supports guard`);
		}
	}
	// The helper sees an unguarded declaration (control), so the assertions above can fail.
	assert.deepEqual(declarationsWithContext("a { animation-timeline: view(); }", "animation-timeline"), [{ value: "view()", context: [] }]);
	assert.deepEqual(declarationsWithContext("@media (prefers-reduced-motion: reduce) { a { animation-timeline: view(); } }", "animation-timeline"), [{ value: "view()", context: ["@media (prefers-reduced-motion: reduce)"] }]);
});

test("github publishing helpers derive stable repo names and validate repo specs", async () => {
	const { deriveRepoName, parseRepoSpec } = await import("./github-pages.mjs");

	assert.equal(deriveRepoName("artifacts/vpk-html/Symphony Explainer/symphony-explainer.html"), "symphony-explainer");
	assert.equal(deriveRepoName("artifacts/vpk-html/!!!/index.html"), "index");
	assert.deepEqual(parseRepoSpec("eevennsoh/symphony-explainer"), {
		owner: "eevennsoh",
		name: "symphony-explainer",
		fullName: "eevennsoh/symphony-explainer",
	});
	assert.throws(() => parseRepoSpec("symphony-explainer"), /owner\/name/);
});

test("the CLI rejects PDF export", () => {
	assert.throws(() => execFileSync(process.execPath, [path.join(__dirname, "build.mjs"), "--pdf"], { stdio: "pipe" }), /Unknown argument: --pdf/);
});

test("github publishing command surface is documented in build and skill docs", () => {
	const skillRoot = path.join(__dirname, "..");
	const buildSource = fs.readFileSync(path.join(__dirname, "build.mjs"), "utf8");
	const skillDoc = fs.readFileSync(path.join(skillRoot, "SKILL.md"), "utf8");

	assert.match(buildSource, /--github <file>/);
	assert.match(buildSource, /--repo owner\/name/);
	assert.match(skillDoc, /\/vpk-html --github/);
	assert.match(skillDoc, /GitHub Pages/);
});

test("user render docs route generated HTML into per-slug artifact folders", () => {
	const docs = [
		"SKILL.md",
		"README.md",
		"CHEATSHEET.md",
		"references/production.md",
		"references/contract.md",
		"references/publish.md",
	];
	const skillRoot = path.join(__dirname, "..");

	for (const relativePath of docs) {
		const source = fs.readFileSync(path.join(skillRoot, relativePath), "utf8");
		assert.match(source, /artifacts\/vpk-html\//, `${relativePath} should use the durable vpk-html artifact root`);
		assert.doesNotMatch(source, /docs\/html\/(?:<slug>|my-doc)\.html/, `${relativePath} should not revive the legacy flat docs/html render path`);
	}
});

test("document nav retrofit is idempotent", async () => {
	const { retrofitDocumentNav } = await import("./docnav.mjs");
	const doc = `<!doctype html><html><head><style></style></head><body><main><section><h2>One</h2></section><section><h2>Two</h2></section></main></body></html>`;
	const once = retrofitDocumentNav(doc);
	assert.equal(retrofitDocumentNav(once), once);
	assert.match(once, /data-vpk-motion="document"/);
	assert.match(once, /data-vpk-docnav-runtime/);
	assert.match(once, /className = 'docnav-controls'/);
	assert.match(once, /vpk presentation mode/);
	assert.match(once, /data-vpk-progress-arc/);
	assert.match(once, /viewBox="0 0 24 24"/);
	assert.match(once, /data-vpk-progress-arc cx="12" cy="12" r="11\.5"/);
	assert.match(once, /const progress = activeIndex \/ \(targets\.length - 1\);/);
	assert.match(once, /arc\.style\.opacity = progress <= 0 \? '0' : '1';/);
	assert.match(once, /is-docnav-active/);
	assert.match(once, /\.docnav-controls\s*\{[\s\S]*z-index:\s*2147483001;/);
	// The retired deck, slide counter, presenter window and speaker-notes CSS stay out of the pager.
	assert.doesNotMatch(once, /data-vpk-motion="deck"|\.slide\b|vpk-slide-counter|presenter|BroadcastChannel|speaker-notes/);
	// Pager uses the shared control palette + inline @atlaskit SVG arrows (no HTML entities).
	assert.match(once, /background: var\(--vpk-control-surface\)/);
	assert.match(once, /border: var\(--stroke-rule\) solid var\(--vpk-control-border\)/);
	assert.match(once, /right: var\(--vpk-pager-right, 24px\);/);
	assert.match(once, /color: var\(--vpk-control-text\)/);
	assert.doesNotMatch(once, /&uarr;|&darr;/);
	assert.match(once, /M8\.75 15V3\.56/);
	assert.match(once, /currentColor/);
	assert.doesNotMatch(once, /viewBox="0 0 44 44"/);
	assert.doesNotMatch(once, /vpk-nav-progress__track/);
	assert.doesNotMatch(once, /data-vpk-docnav-style/);
});

test("document nav retrofit leaves data-vpk-docnav=off bodies unchanged", async () => {
	const { buildDocNavJs, retrofitDocumentNav } = await import("./docnav.mjs");
	const html = `<!doctype html><html><head><style></style></head><body data-vpk-motion="document" data-vpk-docnav="off"><main><section><h2>One</h2></section><section><h2>Two</h2></section></main></body></html>`;
	assert.equal(retrofitDocumentNav(html), html);
	assert.equal(retrofitDocumentNav(html.replace(`data-vpk-docnav="off"`, "data-vpk-docnav='off'")), html.replace(`data-vpk-docnav="off"`, "data-vpk-docnav='off'"));
	// A page that already carries the runtime still opts out at run time.
	assert.match(buildDocNavJs(), /document\.body\.matches\('\[data-vpk-docnav\]:not\(\[data-vpk-docnav="off"\]\)'\)/);
});

test("theme runtime injector is idempotent and applies before the shared style block", async () => {
	const { retrofitThemeRuntime } = await import("./theme.mjs");
	const html = `<!doctype html><html><head><style>:root { color-scheme: light dark; }</style></head><body><main><section>Report</section></main></body></html>`;
	const once = retrofitThemeRuntime(html);
	const twice = retrofitThemeRuntime(once);

	assert.equal(twice, once, "theme runtime must not duplicate on repeated generation");
	assert.ok(once.indexOf("data-vpk-theme-init") < once.indexOf("<style>"), "theme init runs before CSS paint");
	assert.match(once, /localStorage\.getItem\(key\)/);
	assert.match(once, /vpk-html-theme/);
	assert.match(once, /data-vpk-theme-runtime/);
	assert.match(once, /data-vpk-theme-toggle/);
	// Theme toggle is icon-only: the @atlaskit contrast glyph, no visible "theme" text label.
	assert.match(once, /M8 1\.5a6\.5 6\.5 0 1 0 0 13/);
	assert.doesNotMatch(once, /vpk-theme-toggle__label">theme/);
	assert.match(once, /removeAttribute\("aria-pressed"\)/);
	assert.doesNotMatch(once, /setAttribute\("aria-pressed"/);
});

test("icons.mjs inlines @atlaskit glyphs as pure-HTML svg (viewBox 16, currentColor)", async () => {
	const { inlineIcon } = await import("./icons.mjs");
	const up = inlineIcon("arrow-up", { label: "Up" });
	assert.match(up, /^<svg /);
	assert.match(up, /viewBox="0 0 16 16"/);
	assert.match(up, /fill="currentColor"/);
	assert.match(up, /role="img" aria-label="Up"/);
	assert.match(up, /<path[^>]*d="M8\.75 15V3\.56/);
	// Decorative by default (aria-hidden, no role) and no React import in the output.
	assert.match(inlineIcon("theme"), /aria-hidden="true"/);
	assert.doesNotMatch(inlineIcon("theme"), /import|dangerouslySetGlyph/);
	assert.throws(() => inlineIcon("definitely-not-a-real-icon-xyz"));
});

test("check-html enforces the SMIL starter contract", async () => {
	const { validateHtmlString } = await import("./check-html.mjs");
	const base = `<!doctype html><html><head><style>@font-face { font-family: "Geist"; src: url(data:font/woff2;base64,AA==); } :root { color-scheme: light dark; } [data-theme="dark"] { color-scheme: light dark; }</style></head><body><main><svg aria-label="demo"><animateTransform attributeName="transform" type="translate" begin="indefinite"/></svg></main></body></html>`;

	assert.match(
		validateHtmlString(base).failures.join("\n"),
		/data-vpk-smil-starter/,
	);
	assert.match(
		validateHtmlString(base.replace('begin="indefinite"', 'begin="0s"')).failures.join("\n"),
		/begin="indefinite"/,
	);
	assert.match(
		validateHtmlString(base.replace(/<animateTransform[^>]*\/>/, '<animate attributeName="width" from="0" to="10" begin="0s" dur="200ms" fill="freeze"/>')).failures.join("\n"),
		/is not gated/,
	);
});

test("check-html flags decorative side stripes while allowing hairline separators", async () => {
	const { collectBorderStripeIssues } = await import("./check-html.mjs");

	assert.deepEqual(
		collectBorderStripeIssues(`<style>.ok { border-left: 1.5px solid var(--rule-strong); }</style>`),
		[],
	);
	assert.match(
		collectBorderStripeIssues(`<style>.bad { border-left: 2px solid var(--danger); }</style>`).join("\n"),
		/side-border stripes over 1\.6px/,
	);
	assert.match(
		collectBorderStripeIssues(`<div style="border-right-width: 0.14rem; border-right-style: solid;"></div>`).join("\n"),
		/border-right-width sets right border/,
	);
	assert.match(
		collectBorderStripeIssues(`<style>.bad { border-width: 0 2px 0 1px; }</style>`).join("\n"),
		/border-width sets right border/,
	);
});

test("check-html enforces the Algebrica SVG grammar", async () => {
	const { collectColorTokenIssues, collectSvgGrammarIssues } = await import("./check-html.mjs");
	const valid = `<svg aria-label="ok" fill="none"><path d="M0 0h10" stroke="var(--focal)" stroke-width="2"/><text x="0" y="12" fill="var(--ill-ink50)" font-family="Geist Mono, monospace">label</text></svg>`;
	const animatedInteractive = `<svg class="vpk-chart" data-vpk-chart aria-label="chart" fill="none" viewBox="0 0 120 80">
		<g data-series="alpha" aria-label="Alpha">
			<path class="vpk-chart-draw" style="--vpk-draw-length: 120; --vpk-stagger-index: 1;" d="M10 60 L50 30 L100 20" stroke="var(--focal)" stroke-width="2" fill="none" transform="translate(0 0)"/>
			<circle class="vpk-chart-reveal" data-vpk-point data-series="alpha" tabindex="0" role="button" aria-label="Alpha point" aria-describedby="chart-tooltip" data-tooltip="Alpha · 10" cx="100" cy="20" r="4" fill="var(--focal)" stroke="var(--paper)" stroke-width="1.5"/>
			<text x="104" y="24" fill="var(--ill-ink50)" font-family="Geist Mono, monospace">10</text>
		</g>
		<script data-vpk-chart-runtime>document.currentScript.closest("svg").setAttribute("data-ready","true");</script>
	</svg>`;
	assert.deepEqual(collectSvgGrammarIssues(valid), []);
	assert.deepEqual(collectSvgGrammarIssues(animatedInteractive), []);

	assert.match(
		collectSvgGrammarIssues(valid.replace('stroke="var(--focal)"', 'stroke="#0c66e4"')).join("\n"),
		/grayscale figure tokens/,
	);
	assert.match(
		collectSvgGrammarIssues(valid.replace("</svg>", "<linearGradient id=\"g\"></linearGradient></svg>")).join("\n"),
		/gradients, filters, or drop shadows/,
	);
	assert.match(
		collectSvgGrammarIssues(animatedInteractive.replace("</svg>", "<linearGradient id=\"g\"></linearGradient></svg>")).join("\n"),
		/gradients, filters, or drop shadows/,
	);
	assert.match(
		collectSvgGrammarIssues(valid.replace("Geist Mono, monospace", "Charlie Text")).join("\n"),
		/SVG font-family must resolve to Geist Mono/,
	);
	assert.match(
		collectSvgGrammarIssues(valid.replace('stroke-width="2"', 'stroke-width="3"')).join("\n"),
		/stroke-width "3" must be numeric within 0.5-2.5/,
	);
	assert.match(
		collectSvgGrammarIssues(valid.replace("var(--focal)", "var(--accent)")).join("\n"),
		/must not use accent or link tokens/,
	);
	assert.deepEqual(
		collectSvgGrammarIssues(valid.replace("<svg ", "<svg data-vpk-external-asset ")),
		[],
	);
	assert.deepEqual(
		collectColorTokenIssues(valid.replace("<svg ", "<svg data-vpk-external-asset ").replace('stroke="var(--focal)"', 'stroke="#0c66e4"')),
		[],
	);
});

test("v2 agent tooling surface", () => {
	const help = execFileSync(process.execPath, [path.join(__dirname, "build.mjs"), "--help"], { encoding: "utf8", env: { ...process.env, OPENSSL_CONF: "/dev/null" } });
	for (const flag of ["--doctor", "--check-content", "--screenshot", "--publish <artifacts|gist>", "--allow-local-paths", "--confirm", "--check-iso", "--check-figures", "--check-layout"]) {
		assert.ok(help.includes(flag), `--help lists ${flag}`);
	}
	for (const retired of ["--inject-runtime", "--check-templates", "--playbook", "--include-review", "--inject-review", "--stamp", "--embed-review", "--strip-review", "--check-resume-balance", "--build-hero", "--check-rhythm", "scripts/lab/", "scripts/media/capture.mjs"]) {
		assert.ok(!help.includes(retired), `--help no longer lists ${retired}`);
	}
});

test("SKILL.md workflow skeleton", () => {
	const skill = fs.readFileSync(path.join(__dirname, "..", "SKILL.md"), "utf8");
	const phases = [...skill.matchAll(/^## Phase ([A-Z]): (.+)$/gm)].map(match => [match[1], match[2].trim()]);
	assert.deepEqual(phases, [
		["A", "Frame"],
		["B", "Reference"],
		["C", "Draft"],
		["D", "Figure"],
		["E", "Verify"],
		["F", "Deliver"],
	]);
	// The body of one phase: from its heading line to the next H2.
	const phase = letter => skill.split(/^## Phase /m).find(chunk => chunk.startsWith(`${letter}: `)).split(/^## /m)[0].replace(/^.*\n/, "");
	for (const letter of ["A", "B", "C", "D", "E", "F"]) assert.match(phase(letter), /^Completion criterion:\n- \[ \] /m, `phase ${letter} ends with checkable completion criteria`);
	for (const letter of ["B", "E"]) assert.match(phase(letter), /^\*\*Stop\.\*\* Show /m, `phase ${letter} stops to show frames`);
	const lock = phase("A");
	assert.match(lock, /If you ask, stop and wait for the answer/);
	assert.ok(lock.includes("references/contract.md#figure-engine"), "Frame routes the engine question to its owner");
	assert.ok(!lock.includes("**iso kit**"), "the engine options live only in contract.md");
	const contract = fs.readFileSync(path.join(__dirname, "..", "references", "contract.md"), "utf8");
	const engine = contract.split(/^## Figure engine$/m)[1].split(/^## /m)[0];
	// A story shows one figure kind (buildStory() throws on a hero with step figures): two options, no "both".
	for (const option of ["iso kit", "anatomy hero"]) assert.ok(engine.includes(`**${option}**`), `the engine question offers ${option}`);
	assert.ok(!engine.includes("**both**"), "the engine question never offers both: a story never mixes a hero with step figures");
	assert.ok(engine.includes("The meta values, including the library-only ones, live in [figure engines](figure-engines.md)"), "the engine meta values have one owner");
	assert.ok(!engine.includes(`<meta name="vpk-figure-engine"`), "contract.md holds no copy of the meta enum");
	assert.ok(fs.readFileSync(path.join(__dirname, "..", "references", "figure-engines.md"), "utf8").includes(`<meta name="vpk-figure-engine" content="none|iso-kit|anatomy-hero|both|hairline|anatomy-gl">`));
	assert.match(engine, /With nobody to ask \([^)]*\), use the iso kit/);
	assert.match(engine, /There is no part or size cap\. A story carries one hero\./);
	assert.match(engine, /illustrations\.md#iso-drawings-as-step-figures/, "the iso option points at the working step-figure path");
	assert.match(engine, /When you ask, say which planned figure each option would draw and what the others become\. With the anatomy hero the hero is the only figure/);
	assert.ok(!/[;] /.test(engine.slice(engine.indexOf("- **iso kit**"), engine.indexOf("When you ask, say"))), "the engine options use full stops, not semicolons");
	const done = contract.split(/^## Definition of done$/m)[1].split(/^## /m)[0];
	assert.equal(done.match(/^\d+\. /gm).length, 6, "the definition of done has six items");
	assert.ok(phase("F").includes("references/contract.md#definition-of-done"), "Deliver routes the reply to the definition of done");
});

test("P4 cycle 2 item 1: a question turn still ends with the one-line contract", () => {
	const contract = fs.readFileSync(path.join(__dirname, "..", "references", "contract.md"), "utf8");
	const budget = contract.split(/^## Question budget$/m)[1].split(/^## /m)[0].replace(/\s+/g, " ");
	assert.ok(budget.includes("When you ask, end the message with the rest of the contract as one line in the usual format (all five fields, including the length/viewport target and the verification commands), with the engine marked open."), "the question budget says what the contract line looks like on a question turn");
	assert.ok(budget.indexOf("When you ask") < budget.indexOf("When nothing needs asking"), "the question-turn rule comes before the no-question rule");
});
