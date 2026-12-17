/*
 * runtime/pipeline — the one runtime pipeline for every vpk-html HTML file.
 *
 * Commands:
 *   node .agents/skills/vpk-html/scripts/build.mjs --refresh-library [--check]   # the committed skill library
 * It writes under .agents/skills/, so run it unsandboxed. inject-enhancements.mjs and build-index.mjs
 * are aliases of --refresh-library. Story documents (kind artifact) get the pipeline from buildStory(),
 * which writes the whole file; no command patches an existing story.
 *
 * Kinds (classifyTarget, first match wins, relative to the realpathed skill root):
 *   index.html, foundations.html → index · assets/demos/*.html → demo
 *   assets/diagrams/*.html → diagram · assets/illustrations/*.html → illustration
 *   anything else, including paths outside the skill → artifact
 * New asset directories add a row here; until then they classify as artifact.
 *
 * Steps, in this fixed order (a step not listed for a kind is skipped):
 *   retrofit      demo index diagram illustration            retrofitHtml (shared CSS, chart runtime, favicons, docnav)
 *   font-faces    every kind                                  repairFontFaces (invalid faces, corrupted font-family declarations)
 *   theme         demo index artifact                         retrofitThemeRuntime
 *   RUNTIME_STEPS each step's own `kinds`                     runtime/registry.mjs, in registry order
 *   enhancements  demo index artifact                         injectEnhancements, ALWAYS LAST
 * Diagram and illustration primitives get no theme, docnav, or enhancement chrome: they are copy
 * sources pasted into documents that already carry it. Artifacts (story documents) get no docnav:
 * the story layout carries its own navigation.
 *
 * Fixed-point rules: registry steps replace their block in place and insert before the last
 * </body> only when absent (never move a block). Enhancements strip and re-append, so they must
 * run last: `X ENH` → `X ENH SMIL` (insert) → `X SMIL ENH` (move); a second run is a no-op.
 *
 * Import rules (no ESM cycles, no import side effects):
 *   - runtime/blocks.mjs imports nothing local; runtime/define.mjs imports only blocks.mjs.
 *   - adapters (runtime/<id>.mjs) import blocks.mjs, define.mjs, ../shared.mjs and their own domain
 *     modules, never registry.mjs, pipeline.mjs or check-html.mjs; no file reads or heavy imports at
 *     module top level.
 *   - registry.mjs imports only adapters; this module imports the registry and the classic steps.
 *   - check-html.mjs may import adapters' pure checks, never the registry or this module.
 *   - CLIs that delegate here import it dynamically inside main().
 */

import fs from "node:fs";
import path from "node:path";
import { assertFoundations, ROOT } from "../shared.mjs";
import { buildIndexHtml } from "../build-index.mjs";
import { repairFontFaces } from "../font-faces.mjs";
import { injectEnhancements } from "../inject-enhancements.mjs";
import { retrofitHtml } from "../retrofit.mjs";
import { retrofitThemeRuntime } from "../theme.mjs";
import { RUNTIME_STEPS } from "./registry.mjs";
import { replaceMarkedBlock } from "./blocks.mjs";
import { ANATOMY_GL_START, ANATOMY_GL_END, anatomyGlRuntimeBlock } from "../anatomy-gl/inline.mjs";

export const KINDS = ["demo", "index", "diagram", "illustration", "artifact"];

const LIBRARY_KINDS = ["demo", "index", "diagram", "illustration"];
const LIBRARY_DIRECTORIES = ["assets/demos", "assets/diagrams", "assets/illustrations"];

const KIND_ROWS = [
	[/^(?:index|foundations)\.html$/, "index"],
	[/^assets\/demos\/[^/]+\.html$/, "demo"],
	[/^assets\/diagrams\/[^/]+\.html$/, "diagram"],
	[/^assets\/illustrations\/[^/]+\.html$/, "illustration"],
];

const CLASSIC_STEPS = [
	{ id: "retrofit", kinds: ["demo", "index", "diagram", "illustration"], apply: (html, ctx) => retrofitHtml(html, ctx.filePath) },
	{ id: "font-faces", kinds: ["demo", "index", "diagram", "illustration", "artifact"], apply: html => repairFontFaces(html) },
	{ id: "theme", kinds: ["demo", "index", "artifact"], apply: html => retrofitThemeRuntime(html) },
];

const ENHANCEMENTS_STEP = { id: "enhancements", kinds: ["demo", "index", "artifact"], apply: (html, ctx) => injectEnhancements(html, ctx.filePath) };

// Realpath of the longest existing prefix plus the remaining segments, so symlinked
// (.claude/skills → .agents/skills) and virtual test paths classify like real ones.
function realpathLoose(target) {
	const rest = [];
	let current = path.resolve(target);
	for (;;) {
		try {
			return path.join(fs.realpathSync(current), ...rest);
		} catch {
			const parent = path.dirname(current);
			if (parent === current) return path.join(current, ...rest);
			rest.unshift(path.basename(current));
			current = parent;
		}
	}
}

export function classifyTarget(absPath, { root = ROOT } = {}) {
	if (!absPath) throw new Error("classifyTarget requires a file path");
	const relative = path.relative(realpathLoose(root), realpathLoose(absPath));
	if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return "artifact";
	const posix = relative.split(path.sep).join("/");
	return KIND_ROWS.find(([pattern]) => pattern.test(posix))?.[1] ?? "artifact";
}

export function pipelineStepsFor(kind, { steps = RUNTIME_STEPS } = {}) {
	return [...CLASSIC_STEPS, ...steps, ENHANCEMENTS_STEP]
		.filter(step => step.kinds.includes(kind))
		.map(({ id, apply }) => ({ id, apply }));
}

export function runRuntimePipeline(html, { filePath, kind, root = ROOT, steps = RUNTIME_STEPS } = {}) {
	if (!filePath) throw new Error("runRuntimePipeline requires filePath (a real or virtual path)");
	const resolvedKind = kind ?? classifyTarget(filePath, { root });
	if (!KINDS.includes(resolvedKind)) throw new Error(`unknown runtime kind: ${resolvedKind}`);
	const ctx = { filePath, kind: resolvedKind, root };
	const changed = [];
	let out = html;
	for (const step of pipelineStepsFor(resolvedKind, { steps })) {
		const next = step.apply(out, ctx);
		if (typeof next !== "string") throw new Error(`runtime step ${step.id} returned ${typeof next} for ${filePath}`);
		if (next !== out) changed.push(step.id);
		out = next;
	}
	return { html: out, steps: changed };
}

// Generators call this before writing so their drift checks can compare whole files.
export function applyRuntimePipeline(html, opts) {
	return runRuntimePipeline(html, opts).html;
}

function htmlFilesIn(directory) {
	if (!fs.existsSync(directory)) return [];
	return fs.readdirSync(directory).filter(name => name.endsWith(".html")).sort().map(name => path.join(directory, name));
}

const GALLERY_PAGES = ["index.html", "foundations.html"];

export function listLibraryFiles({ root = ROOT } = {}) {
	const files = LIBRARY_DIRECTORIES.flatMap(directory => htmlFilesIn(path.join(root, directory)));
	return files.concat(GALLERY_PAGES.map(name => path.join(root, name)).filter(file => fs.existsSync(file)));
}

// Step ids reported by the library refresh: every step whose kinds meet a library kind, then index.
function reportedStepIds(steps) {
	return [...CLASSIC_STEPS, ...steps, ENHANCEMENTS_STEP]
		.filter(step => step.kinds.some(kind => LIBRARY_KINDS.includes(kind)))
		.map(step => step.id);
}

function toPosix(relative) {
	return relative.split(path.sep).join("/");
}

export async function refreshLibrary({ write = true, root = ROOT, steps = RUNTIME_STEPS } = {}) {
	const files = listLibraryFiles({ root });
	let total = files.length;
	const byStep = Object.fromEntries([...reportedStepIds(steps), "index"].map(id => [id, 0]));
	const changed = [];
	for (const abs of files) {
		if (classifyTarget(abs, { root }) === "index") continue;
		const before = fs.readFileSync(abs, "utf8");
		const result = runRuntimePipeline(before, { filePath: abs, root, steps });
		// The WebGL engine adopts its styles inside shadow roots. Its bindings
		// and corner styles travel in the JS bundle, outside the page CSS.
		if (before.includes(ANATOMY_GL_START)) {
			const slugs = [...before.matchAll(/\sdata-vpk-anatomy-gl="([\w-]+)"/g)].map(match => match[1]);
			const block = await anatomyGlRuntimeBlock(slugs);
			const updated = replaceMarkedBlock(result.html, ANATOMY_GL_START, ANATOMY_GL_END, block);
			if (!updated) throw new Error("Incomplete WebGL runtime in " + abs);
			if (updated !== result.html && !result.steps.includes("retrofit")) result.steps.unshift("retrofit");
			result.html = updated;
		}
		if (root === ROOT) assertFoundations(result.html, abs);
		if (result.html === before) continue;
		const rel = toPosix(path.relative(root, abs));
		changed.push({ file: rel, steps: result.steps });
		for (const id of result.steps) byStep[id] = (byStep[id] ?? 0) + 1;
		if (write) fs.writeFileSync(abs, result.html, "utf8");
	}

	for (const file of GALLERY_PAGES) {
		const filePath = path.join(root, file);
		const before = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
		if (before === null) total++;
		const html = await buildIndexHtml({ foundations: file === "foundations.html" });
		const output = applyRuntimePipeline(html, { filePath, kind: "index", root, steps });
		if (root === ROOT) assertFoundations(output, filePath);
		if (output === before) continue;
		changed.push({ file, steps: ["index"] });
		byStep.index += 1;
		if (write) fs.writeFileSync(filePath, output, "utf8");
	}
	return { total, changed, byStep, write };
}

const REFRESH_FIX = "Run: node .agents/skills/vpk-html/scripts/build.mjs --refresh-library (unsandboxed). After a dependency update, @atlaskit/icon glyphs baked into the theme runtime and enhancement block may have changed; refreshing is the fix.";

export function formatRefreshReport(result, { check = false } = {}) {
	const lines = [`vpk-html library refresh (${check ? "check" : "write"})`];
	for (const [id, count] of Object.entries(result.byStep)) {
		lines.push(`  ${id.padEnd(14)}${String(count).padStart(5)} changed${id === "index" ? " (build-index)" : ""}`);
	}
	const count = result.changed.length;
	if (count === 0) {
		lines.push(`✓ library is at its fixed point (${result.total} files)`);
	} else if (check) {
		lines.push(`✗ vpk-html library drift: ${count} of ${result.total} files differ from the runtime pipeline`);
		for (const { file, steps } of result.changed.slice(0, 20)) lines.push(`  ${file} (${steps.join(", ")})`);
		if (count > 20) lines.push(`  …and ${count - 20} more`);
		lines.push(REFRESH_FIX);
	} else {
		lines.push(`✓ ${count} of ${result.total} files changed`);
	}
	return lines.join("\n");
}

// Shared body of the alias CLIs (inject-enhancements.mjs, build-index.mjs). → exit code
export async function runLibraryRefreshCli({ script, argv = [] } = {}) {
	const unknown = argv.filter(arg => arg !== "--check");
	if (unknown.length > 0) {
		console.error(`Unknown argument(s): ${unknown.join(", ")}`);
		console.error(`Usage: node .agents/skills/vpk-html/scripts/${script} [--check]`);
		return 1;
	}
	const check = argv.includes("--check");
	console.log(`note: ${script} runs the full library refresh (build.mjs --refresh-library)`);
	const result = await refreshLibrary({ write: !check });
	console.log(formatRefreshReport(result, { check }));
	return check && result.changed.length > 0 ? 1 : 0;
}
