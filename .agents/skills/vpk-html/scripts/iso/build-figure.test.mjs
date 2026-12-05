import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateHtmlFile } from "../check-html.mjs";
import { auditHtmlFile } from "./audit.mjs";
import { buildFigure, renderIsoFigure } from "./build-figure.mjs";

const CLI = fileURLToPath(new URL("./build-figure.mjs", import.meta.url));
const BRIEF = fileURLToPath(new URL("./briefs/exploded-stack.json", import.meta.url));
const EXEMPLAR = JSON.parse(fs.readFileSync(BRIEF, "utf8"));
const run = args => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", env: { ...process.env, OPENSSL_CONF: "/dev/null" }, cwd: os.tmpdir() });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "vpk-iso-build-"));
const count = (text, needle) => text.split(needle).length - 1;

test("CLI: brief → page that passes check-html and the iso audit", () => {
	const out = path.join(tmp(), "fig.html");
	const result = run(["--brief", BRIEF, "--out", out, "--print-bytes"]);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stderr, /bytes: region \d+, svg \d+, page \d+/);
	const check = validateHtmlFile(out);
	assert.deepEqual(check.failures, []);
	const audit = auditHtmlFile(out);
	assert.equal(audit.figures, 1);
	assert.deepEqual(audit.findings.filter(f => f.severity === "error"), []);
	const html = fs.readFileSync(out, "utf8");
	assert.equal(count(html, "<!-- vpk-iso:start -->"), 1);
	assert.equal(count(html, "<!-- vpk-smil-starter:start -->"), 1);
	assert.match(html, /<meta name="vpk-figure-engine" content="iso-kit">/);
});

test("CLI: --fragment prints the region only (markers, no runtime)", () => {
	const result = run(["--brief", BRIEF, "--fragment"]);
	assert.equal(result.status, 0, result.stderr);
	assert.ok(result.stdout.startsWith('<!-- vpk-figure:begin engine="iso-kit" id="exploded-stack" -->'));
	assert.match(result.stdout, /<!-- vpk-figure:end id="exploded-stack" -->\n$/);
	assert.doesNotMatch(result.stdout, /vpk-iso:start|<!doctype/i);
});

test("CLI: validation and usage errors", () => {
	const dir = tmp();
	const bad = path.join(dir, "bad.json");
	fs.writeFileSync(bad, JSON.stringify({ ...EXEMPLAR, focal: "ghost" }));
	const invalid = run(["--brief", bad, "--out", path.join(dir, "x.html")]);
	assert.equal(invalid.status, 1);
	assert.match(invalid.stderr, /focal "ghost" must name a part/);
	assert.equal(fs.existsSync(path.join(dir, "x.html")), false, "nothing written on failure");
	assert.equal(run([]).status, 2);
	assert.equal(run(["--brief"]).status, 2);
	assert.equal(run(["--brief", BRIEF, "--check"]).status, 2, "--check was retired with --inject");
	assert.equal(run(["--inject", "doc.html"]).status, 2, "a story is never patched: --inject is retired");
	assert.equal(run(["--bogus"]).status, 2);
	// The kit has one style: --style manual is accepted, any other value is a usage error naming it.
	const other = run(["--brief", BRIEF, "--style", "hairline", "--fragment"]);
	assert.equal(other.status, 2);
	assert.match(other.stderr, /style "hairline" is not supported; the iso kit has one style: "manual"/);
	assert.equal(run(["--brief", BRIEF, "--style", "manual", "--fragment"]).status, 0);
});

test("importing build-figure.mjs prints nothing and runs nothing (main guard)", () => {
	const result = spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(pathToFileURL(CLI).href)});`], { encoding: "utf8", env: { ...process.env, OPENSSL_CONF: "/dev/null" }, cwd: os.tmpdir() });
	assert.equal(result.status, 0, result.stderr);
	assert.equal(result.stdout, "");
	assert.equal(result.stderr, "");
});

test("renderIsoFigure is deterministic and reports sizes (ws4b engine demo API)", () => {
	const a = renderIsoFigure(EXEMPLAR, { src: "_figures/exploded-stack.iso.json" });
	const b = renderIsoFigure(structuredClone(EXEMPLAR), { src: "_figures/exploded-stack.iso.json" });
	assert.equal(a.region, b.region);
	assert.deepEqual(Object.keys(a.sizes).sort(), ["region", "svg"]);
	assert.equal(a.sizes.region, Buffer.byteLength(a.region));
	assert.match(a.region, /src="_figures\/exploded-stack\.iso\.json"/);
	assert.match(a.region, /data-vpk-iso-style="manual"/);
	assert.equal(renderIsoFigure(EXEMPLAR, { style: "manual" }).region, renderIsoFigure(EXEMPLAR).region);
	assert.throws(() => renderIsoFigure(EXEMPLAR, { style: "makingsoftware" }), /the iso kit has one style: "manual"/);
});

test("the derived engine meta counts element roots only, never CSS selectors or script strings (R4)", async () => {
	const { deriveFigureEngine, ensureFigureEngineMeta } = await import("../figures/page.mjs");
	const root = renderIsoFigure(EXEMPLAR).region;
	const css = '<style>[data-vpk-engine="anatomy-hero"] { margin: 0; }</style>';
	const js = '<script>const sel = \'[data-vpk-engine="iso-kit"]\';</script>';
	assert.equal(deriveFigureEngine(`${css}${js}`), "none");
	assert.equal(deriveFigureEngine(`${css}${root}`), "iso-kit");
	assert.equal(deriveFigureEngine(`${root}<div data-vpk-engine="anatomy-hero" data-vpk-figure="hero"></div>`), "both");
	const page = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${css}\n</head>\n<body>\n${root}\n</body>\n</html>\n`;
	assert.match(ensureFigureEngineMeta(page), /<meta name="vpk-figure-engine" content="iso-kit">/);
	assert.equal(ensureFigureEngineMeta(`<html><head>${css}${js}</head><body></body></html>`), `<html><head>${css}${js}</head><body></body></html>`, "no roots: no meta");
});

test("--brief and the fragment API both fail a brief whose Gap range hides the focal part (A7 at every slider stop)", async () => {
	const dir = tmp();
	const wide = { ...EXEMPLAR, interact: { ...EXEMPLAR.interact, explode: { ...EXEMPLAR.interact.explode, min: 0 } } };
	const briefPath = path.join(dir, "wide.json");
	fs.writeFileSync(briefPath, JSON.stringify(wide));
	const built = run(["--brief", briefPath, "--out", path.join(dir, "wide.html")]);
	assert.equal(built.status, 1);
	assert.match(built.stderr, /✗ A7 FIG_001: label "Module" leader ends under "shell".* at gap 0\.00…0\.15/);
	assert.equal(fs.existsSync(path.join(dir, "wide.html")), false, "nothing written");
	// A story's build file takes the region from buildFigure({ fragment: true }) as a step figure; the audit still runs.
	const fragment = await buildFigure({ brief: wide, fragment: true });
	assert.ok(fragment.findings.some(f => f.rule === "A7" && f.severity === "error" && /at gap 0\.00…0\.15/.test(f.message)), JSON.stringify(fragment.findings));
});
