#!/usr/bin/env node
// iso/build-figure — iso-kit brief → standalone page or region fragment.
//
//   node .agents/skills/vpk-html/scripts/iso/build-figure.mjs --brief <brief.json> [--style manual] [--out <file>] [--fragment] [--no-runtime] [--print-bytes]
//
// A page goes through validateBrief → auditScene → illustrationPage → the ws0 runtime pipeline →
// check-html → auditHtml; any failure exits 1 and writes nothing. A story never takes a patched region:
// its build file passes buildFigure({ brief, fragment: true }).region to buildStory() as a step figure.
// Exit codes: 0 ok, 1 validation / audit failure, 2 usage error (including a --style other than manual,
// the kit's one style). Writing under .agents/skills/ or artifacts/ is unsandboxed.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { illustrationPage } from "../figures/page.mjs";
import { auditHtml, auditScene, formatFindings, uniqueFindings } from "./audit.mjs";
import { renderFigure } from "./emit.mjs";
import { presetFor } from "./palette.mjs";
import { BriefError, buildScene } from "./scene.mjs";

export function loadBrief(input) {
	if (input && typeof input === "object") return input;
	const file = path.resolve(String(input));
	try {
		return JSON.parse(fs.readFileSync(file, "utf8"));
	} catch (error) {
		throw new BriefError([`cannot read brief ${file}: ${error.message}`]);
	}
}

/** Region HTML for one brief (deterministic). ws4b's engine demo calls this. */
export function renderIsoFigure(brief, { style, src, indent = "", attrs = "" } = {}) {
	const scene = buildScene(loadBrief(brief), style ? { style } : {});
	const figure = renderFigure(scene, { src, indent, attrs });
	return { region: figure.region, sizes: figure.sizes, scene, warnings: scene.warnings };
}

const errorsIn = findings => findings.filter(finding => finding.severity === "error");

/**
 * Builds a figure page (or fragment). Never writes; returns
 * { html, region, sizes, warnings, findings, failures }.
 */
export async function buildFigure({ brief, style, fragment = false, runtime = true, src, filePath, slug, title, summary, eyebrow } = {}) {
	const data = loadBrief(brief);
	const { region, sizes, scene, warnings } = renderIsoFigure(data, { style, src, indent: "\t" });
	const findings = auditScene(scene);
	if (fragment) {
		const audit = auditHtml(region);
		return { html: `${region}\n`, region, sizes, warnings, findings: uniqueFindings([...findings, ...audit.findings]), failures: [] };
	}
	const name = slug ?? data.id;
	let html = illustrationPage({ slug: name, title: title ?? data.title, summary: summary ?? data.caption ?? data.label, figureHtml: `\t${region}`, figureEngine: "iso-kit", eyebrow });
	let failures = [];
	if (runtime) {
		const { applyRuntimePipeline } = await import("../runtime/pipeline.mjs");
		html = applyRuntimePipeline(html, { filePath: filePath ?? path.join(os.tmpdir(), `${name}.html`) });
		const { validateHtmlString } = await import("../check-html.mjs");
		failures = validateHtmlString(html, filePath ?? name).failures;
	}
	return { html, region, sizes, warnings, findings: uniqueFindings([...findings, ...auditHtml(html).findings]), failures };
}

const USAGE = `Usage:
  build-figure.mjs --brief <brief.json> [--style manual] [--out <file>] [--fragment] [--no-runtime] [--print-bytes]`;

function parseArgs(argv) {
	const args = { fragment: false, runtime: true, printBytes: false };
	const value = (i, flag) => {
		if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error(`${flag} needs a value`);
		return argv[i + 1];
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--brief") args.brief = value(i++, arg);
		else if (arg === "--style") presetFor((args.style = value(i++, arg)));
		else if (arg === "--out") args.out = value(i++, arg);
		else if (arg === "--fragment") args.fragment = true;
		else if (arg === "--no-runtime") args.runtime = false;
		else if (arg === "--print-bytes") args.printBytes = true;
		else throw new Error(`unknown argument ${arg}`);
	}
	if (!args.brief) throw new Error("--brief is required");
	return args;
}

export async function main(argv = process.argv.slice(2)) {
	let args;
	try {
		args = parseArgs(argv);
	} catch (error) {
		console.error(`${error.message}\n${USAGE}`);
		return 2;
	}
	try {
		const out = args.out ? path.resolve(args.out) : undefined;
		const result = await buildFigure({ brief: args.brief, style: args.style, fragment: args.fragment, runtime: args.runtime, filePath: out });
		for (const warning of result.warnings) console.warn(`warn ${warning}`);
		const errors = errorsIn(result.findings);
		if (errors.length || result.failures.length) {
			if (errors.length) console.error(formatFindings({ figures: 1, findings: result.findings }, { label: args.brief }));
			for (const failure of result.failures) console.error(`- ${failure}`);
			return 1;
		}
		if (args.printBytes) console.error(`bytes: region ${result.sizes.region}, svg ${result.sizes.svg}, page ${Buffer.byteLength(result.html)}`);
		if (out) {
			fs.mkdirSync(path.dirname(out), { recursive: true });
			fs.writeFileSync(out, result.html, "utf8");
			console.error(`wrote ${path.relative(process.cwd(), out)}`);
		} else process.stdout.write(result.html);
		return 0;
	} catch (error) {
		console.error(error instanceof BriefError ? error.message : `build-figure: ${error.message}`);
		return 1;
	}
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().then(code => (process.exitCode = code));
