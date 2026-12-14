// hairline/inline — the hairline engine's page blocks (figure-engines.md § 10):
//   <style data-vpk-hairline-css> in <head>: upstream's stylesheet (vendored core/styles.ts css()) with its raw-hex
//     palette fallbacks dropped, and the five --hairline-* colours set from vpk tokens, so figures follow the theme;
//   <!-- vpk-hairline:start --><script data-vpk-hairline-runtime>…</script><!-- vpk-hairline:end --> before </body>:
//     the shared frame loop (runtime/frame-loop.mjs, inlined as the iso block does) around one esbuild bundle that
//     holds only the figures the page shows (tree-shaken from the vendored package), and the boot.
// The vendored files are bundled as they are. A plugin points their `core/stage` and `core/styles` imports at the
// adapters in ./runtime (register on window.vpkFrameLoop; the stylesheet written here), and turns each Marks page's
// figure script into a module. esbuild is pinned by the lockfile, so the block is deterministic.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { ACCENT_FACES, SHADOW } from "../iso/accent.mjs";
import { DARK_ACCENT_OVERRIDES, DARK_TONE_OVERRIDES } from "../iso/palette.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, "vendor/packages/hairline/src");
const SKILL_PAGES = path.join(HERE, "vendor/apps/site/public/skill");
const RUNTIME = path.join(HERE, "runtime");
const FRAME_LOOP = new URL("../runtime/frame-loop.mjs", import.meta.url);

export const HAIRLINE_RUNTIME_ID = "hairline";
export const HAIRLINE_START = `<!-- vpk-${HAIRLINE_RUNTIME_ID}:start -->`;
export const HAIRLINE_END = `<!-- vpk-${HAIRLINE_RUNTIME_ID}:end -->`;
export const HAIRLINE_NOTICE = "/* vpk hairline runtime · figures from hairline 0.5.1 (MIT, Copyright (c) 2026 Lucas Marques, github.com/lucasmarkes/hairline), vendored unmodified · see scripts/hairline/NOTICE.md in the vpk-html skill */";

// The iso tone map on hairline solids (runtime/paint.mjs classifies every filled outline): a flat face takes data-hl-tone, a
// solid gets a g[data-hl-faces] after it with its side bands and its outline; top = plate, near (l) side tone 1, far (r) side
// tone 2. An active part (hairline's `.hi`, which some figures set at rest: the laptop lid, a rail's marked body) takes the iso
// accent faces and the neutral edge; the darker accent outline is drawn only while the figure is hovered or focused, as on a
// hovered iso part. A faceless `.hi` stroke (`.nf`: a shackle, a ring) keeps the accent at rest, having no face to carry it.
// Cast shadows are one flat fill (SHADOW.TONE, dark SHADOW.DARK_TONE) in g[data-hl-shadows], the svg's first child. In dark the far
// side is the iso dark far side (DARK_TONE_OVERRIDES.dark, above the page) and an active part's near and far sides the iso dark
// accent sides (DARK_ACCENT_OVERRIDES), so its far side stays its darkest face; only the shadows lie below the page.
const SVG = '[data-vpk-engine="hairline"] [data-vpk-hairline] > svg';
const HOVER = '[data-vpk-engine="hairline"] [data-vpk-hairline]:is(:hover, :focus-visible) > svg';
const HI = `:is(.hi, .hi + [data-hl-faces] > *)`;
const TONE_CSS = `${SVG} [data-hl-side] { stroke: none; }
${SVG} [data-hl-side="l"], ${SVG} :is([data-hl-tone="l"], [data-hl-tone="c"]) { fill: var(--ill-tone1); }
${SVG} [data-hl-side="r"], ${SVG} [data-hl-tone="r"] { fill: var(--ill-tone2); }
${SVG} [data-hl-edge] { fill: none; stroke: var(--hl-edge); }
${SVG} [data-hl-edge].lo { stroke: var(--hl-lo); }
${SVG} [data-hl-shadows] path { fill: ${SHADOW.TONE}; stroke: none; }
${SVG} :where(path.hi:not(.nf), polygon.hi, ellipse.hi:not(.nf)), ${SVG} .hi:is([data-hl-tone="t"], [data-hl-tone="c"]) { fill: ${ACCENT_FACES.top}; }
${SVG} ${HI}:is([data-hl-side="l"], [data-hl-tone="l"]) { fill: ${ACCENT_FACES.light}; }
${SVG} ${HI}:is([data-hl-side="r"], [data-hl-tone="r"]) { fill: ${ACCENT_FACES.dark}; }
${SVG} .hi:not(.nf) { stroke: var(--hl-edge); }
${HOVER} .hi:not(.nf), ${HOVER} .hi + [data-hl-faces] > [data-hl-edge] { stroke: ${ACCENT_FACES.edge}; stroke-width: var(--stroke-field); }
${SVG} .ghost { display: none; }
${SVG} .dot { fill: var(--ill-line); }
${SVG} .dot.m { fill: var(--ill-accent); }
${SVG} .dot.off { fill: var(--ill-dot-off); }
[data-theme="dark"] ${SVG} [data-hl-shadows] path { fill: ${SHADOW.DARK_TONE}; }
[data-theme="dark"] ${SVG} :is([data-hl-side="r"], [data-hl-tone="r"]):not(${HI}) { fill: ${DARK_TONE_OVERRIDES.dark}; }
[data-theme="dark"] ${SVG} ${HI}:is([data-hl-side="l"], [data-hl-tone="l"]) { fill: ${DARK_ACCENT_OVERRIDES["accent-face"]}; }
[data-theme="dark"] ${SVG} ${HI}:is([data-hl-side="r"], [data-hl-tone="r"]) { fill: ${DARK_ACCENT_OVERRIDES["accent-shade"]}; }`;

// The plate around a figure: the iso kit's frame (iso/runtime-css .vpk-iso-frame and .vpk-iso-plate__foot): a ruled box on
// the paper, the stage at upstream's 5:4, a mono readout in the foot, and the caption below in the house figcaption style.
const PLATE_CSS = `.vpk-hairline-plate { display: block !important; margin: 0; text-align: start !important; }
.vpk-hairline-frame { padding: var(--space-20) var(--space-16) var(--space-12); border: var(--stroke-rule) solid var(--rule); background: var(--paper); }
.vpk-hairline-stage { margin: 0 auto; max-width: 720px; width: 100%; }
:where([data-vpk-hairline]) { aspect-ratio: 5 / 4; display: block; position: relative; }
.vpk-hairline-foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-8) var(--space-20); margin-top: var(--space-8); padding-top: var(--space-8); border-top: var(--stroke-rule) solid var(--rule); }
.vpk-hairline-read { margin: 0; min-width: 9ch; color: var(--ink); font: var(--size-small)/var(--leading-meta) var(--font-numeric); font-variant-numeric: tabular-nums; }
.vpk-hairline-plate > figcaption { max-width: 72ch; text-align: left; }
${TONE_CSS}`;

// Upstream's rules, untouched apart from the palette fallbacks: `var(--hairline-x,#hex)` → `var(--hairline-x)`,
// so the only colours are the vpk tokens above (the dark-ancestor and theme-option rules then restate the same
// variables, which is harmless).
// The vendored css() itself, compiled by esbuild rather than imported: Node 22 before 22.18 cannot load .ts.
function upstreamCss() {
	const source = fs.readFileSync(path.join(SRC, "core/styles.ts"), "utf8");
	const cjs = { exports: {} };
	new Function("module", "exports", loadEsbuild().transformSync(source, { loader: "ts", format: "cjs" }).code)(cjs, cjs.exports);
	return cjs.exports.css(false);
}

export function hairlineCss() {
	const upstream = upstreamCss()
		.replaceAll('margin:-1px;', 'margin:0;')
		.replaceAll('260ms cubic-bezier(0.5,0,0.1,1)', 'var(--hairline-transition)')
		.replaceAll('1.5px solid', 'var(--stroke-connector) solid')
		.replace('var(--hairline-stroke,0.9)', 'var(--hairline-stroke)')
		.replaceAll('180ms ease', 'var(--vpk-dur-menu) ease')
		.replace(/var\(--hairline-(plate|hi|edge|mid|lo),#[0-9a-fA-F]{3,8}\)/g, "var(--hairline-$1)");
	if (/#[0-9a-fA-F]{3,8}\b/.test(upstream)) throw new Error("hairline css still carries a raw colour after the palette swap; the vendored styles.ts changed");
	return `${PLATE_CSS}\n${upstream}`;
}

export const hairlineStyleTag = () => `<style data-vpk-hairline-css>\n${hairlineCss()}\n</style>`;

/* ---------- what the vendored sources say about each figure ---------- */

let specs = null;

// { id: { label, rest, focusable } } from index.ts's create() calls; the Marks from their pages' hairline({ … }).
export function hairlineSpecs() {
	if (specs) return specs;
	specs = {};
	const index = fs.readFileSync(path.join(SRC, "index.ts"), "utf8");
	for (const match of index.matchAll(/export function (\w+)\(el[^{]*\{\s*return create\(\{([\s\S]*?)\}, el, options\);/g)) {
		const body = match[2];
		specs[match[1]] = { label: body.match(/label: "([^"]*)"/)[1], rest: body.match(/rest: "([^"]*)"/)[1], focusable: /focusable: true/.test(body), mark: false };
	}
	for (const file of fs.readdirSync(SKILL_PAGES).sort()) {
		const id = file.match(/^hairline-([a-z]+)\.html$/)?.[1];
		if (!id) continue;
		const source = markSource(id);
		specs[id] = { label: source.match(/means: "([^"]*)"/)[1], rest: "rest", focusable: false, mark: true };
	}
	return specs;
}

// The figure module of a hairline-create page: its <script type="module" id="hl-figure"> body.
function markSource(id) {
	const html = fs.readFileSync(path.join(SKILL_PAGES, `hairline-${id}.html`), "utf8");
	const body = html.match(/<script type="module" id="hl-figure">([\s\S]*?)<\/script>/)?.[1];
	if (!body) throw new Error(`hairline-${id}.html has no hl-figure script`);
	return body;
}

/* ---------- the bundle ---------- */

function loadEsbuild() {
	try {
		return createRequire(import.meta.url)("esbuild");
	} catch (error) {
		throw new Error(`the hairline runtime block needs esbuild (a repo devDependency); run pnpm install first (${error.message})`);
	}
}

// Vendored modules swapped for adapters: core/stage (loop, tour), core/styles (no injection), core/iso (projected points that
// keep their world points, for the tone map and the shadows in runtime/paint.mjs). Keyed by the vendored path they replace.
const ADAPTED = new Map([
	[path.join(SRC, "core", "stage"), path.join(RUNTIME, "stage.mjs")],
	[path.join(SRC, "core", "styles"), path.join(RUNTIME, "styles.mjs")],
	[path.join(SRC, "core", "iso"), path.join(RUNTIME, "iso.mjs")],
]);

const vendorPlugin = {
	name: "vpk-hairline",
	setup(build) {
		// A vendored import of an adapted module goes to its adapter; the adapters' own `.ts` imports pass.
		build.onResolve({ filter: /^\.\.?\/(?:\.\.\/)?(?:core\/)?(?:stage|styles|iso)$/ }, args => {
			if (!args.importer.startsWith(SRC)) return undefined;
			const adapter = ADAPTED.get(path.resolve(args.resolveDir, args.path));
			return adapter ? { path: adapter, sideEffects: false } : undefined;
		});
		// Extensionless vendored imports resolve to their .ts file; the package declares no side effects.
		build.onResolve({ filter: /^\.\.?\// }, args => {
			if (!args.importer.startsWith(SRC) || path.extname(args.path)) return undefined;
			return { path: `${path.resolve(args.resolveDir, args.path)}.ts`, sideEffects: false };
		});
		build.onResolve({ filter: /^hairline-mark:/ }, args => ({ path: args.path.slice("hairline-mark:".length), namespace: "hairline-mark" }));
		// A Marks figure reads the global HL and calls hairline(spec); as a module it gets HL from the kernel adapter
		// and exports the spec it was given.
		build.onLoad({ filter: /.*/, namespace: "hairline-mark" }, args => ({
			contents: `import * as HL from ${JSON.stringify(path.join(RUNTIME, "kernel.mjs"))};\nlet spec = null;\nconst hairline = given => { spec = given; };\n${markSource(args.path)}\nexport default spec;\n`,
			loader: "js",
			resolveDir: RUNTIME,
		}));
	},
};

function entrySource(ids) {
	const all = hairlineSpecs();
	const unknown = ids.filter(id => !all[id]);
	if (unknown.length) throw new Error(`unknown hairline figure${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}`);
	const lines = [`import { boot } from ${JSON.stringify(path.join(RUNTIME, "boot.mjs"))};`];
	const packaged = ids.filter(id => !all[id].mark);
	if (packaged.length) lines.push(`import { ${packaged.join(", ")} } from ${JSON.stringify(path.join(SRC, "index.ts"))};`);
	const marks = ids.filter(id => all[id].mark);
	if (marks.length) lines.push(`import { markFigure } from ${JSON.stringify(path.join(RUNTIME, "marks.mjs"))};`);
	for (const id of marks) lines.push(`import ${id}Spec from "hairline-mark:${id}";`);
	lines.push(`boot({ ${ids.map(id => (all[id].mark ? `${id}: markFigure(${id}Spec)` : id)).join(", ")} });`);
	return lines.join("\n");
}

const bundles = new Map();

// The figures' bundle as one IIFE, minified, with `getFrameLoop` left free for the inlined loop around it.
// Async because esbuild runs plugins only in its async API; the gallery builder awaits it.
export async function hairlineBundle(ids) {
	const key = ids.join(",");
	if (bundles.has(key)) return bundles.get(key);
	const result = await loadEsbuild().build({
		stdin: { contents: entrySource(ids), resolveDir: HERE, sourcefile: "hairline-entry.mjs", loader: "js" },
		bundle: true,
		write: false,
		format: "iife",
		target: "es2020",
		minify: true,
		legalComments: "none",
		charset: "utf8",
		plugins: [vendorPlugin],
		logLevel: "silent",
	});
	const code = result.outputFiles[0].text.trim();
	bundles.set(key, code);
	return code;
}

const STRIP_EXPORT = /^export (?=(async )?function|const|let|class)/gm;

export async function hairlineRuntimeScript(ids) {
	const loop = fs.readFileSync(FRAME_LOOP, "utf8").replace(STRIP_EXPORT, "");
	const wrapped = loadEsbuild().transformSync(`(() => {\n"use strict";\n${loop}\n${await hairlineBundle(ids)}\n})();`, { loader: "js", minifyWhitespace: true, minifySyntax: true, legalComments: "none", charset: "utf8" }).code.trim();
	return ["<script data-vpk-hairline-runtime>", HAIRLINE_NOTICE, wrapped.replace(/<\/(script)/gi, "<\\/$1"), "</script>"].join("\n");
}

export const hairlineRuntimeBlock = async ids => `${HAIRLINE_START}\n${await hairlineRuntimeScript(ids)}\n${HAIRLINE_END}`;

/* ---------- markup ---------- */

const escapeText = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = text => escapeText(text).replace(/"/g, "&quot;");

// One figure's plate. The host carries the figure's own accessible name (the figure keeps it when it mounts:
// mount.ts never overwrites an attribute the host already has); the readout shows the rest caption until the
// figure's onRead replaces it. A keyboard figure (riffle) is a focusable group; the rest are images.
export function hairlinePlate({ id, caption, indent = "\t\t" }) {
	const spec = hairlineSpecs()[id];
	if (!spec) throw new Error(`unknown hairline figure: ${id}`);
	const role = spec.focusable ? ` role="group" tabindex="0"` : ` role="img"`;
	return [
		`<figure class="vpk-hairline-plate" id="vpk-hairline-${id}" data-vpk-engine="hairline" data-vpk-figure="hl-${id}" data-vpk-camera="45 30" data-vpk-block data-vpkh-no-lightbox>`,
		`\t<div class="vpk-hairline-frame" data-vpk-review-ignore>`,
		`\t\t<div class="vpk-hairline-stage" data-vpk-review-ignore><div data-vpk-hairline="${id}"${role} aria-label="${escapeAttr(spec.label)}"></div></div>`,
		`\t\t<div class="vpk-hairline-foot" data-vpk-review-ignore><p class="vpk-hairline-read" data-vpk-hairline-read>${escapeText(spec.rest)}</p></div>`,
		`\t</div>`,
		`\t<figcaption data-vpk-review-ignore>${escapeText(caption)}</figcaption>`,
		"</figure>",
	].join(`\n${indent}`);
}

export const hasHairlineFigures = html => /<[a-z]+\b[^>]*\sdata-vpk-hairline="/i.test(String(html));
