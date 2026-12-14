# Verification

Owner of how you prove a story document for [SKILL.md](../SKILL.md): the check order, reference frames, captures of every mode, print and reduced motion, the error filter, hero-only scroll and sweep tests, test baselines, the contact sheets you show, and the complaint map. Load in Phase B when a hero has a production reference, in Phase E, and when the user says “too detailed”, “too dark” or “not true to production”.

Contents: [Set these first](#set-these-constants-before-you-copy-a-fence) · [1 Order](#1-prove-the-work-in-this-order) · [2 Reference frames](#2-extract-reference-frames-before-you-draw) · [3 Capture](#3-capture-every-mode-at-three-steps) · [4 Dark theme](#4-check-dark-theme-at-the-same-times) · [5 Error filter](#5-filter-every-command-on-error) · [6 Wheel scroll](#6-scroll-to-the-end-with-the-wheel-not-seek) · [7 Time sweeps](#7-sweep-time-for-invariants) · [8 Baselines](#8-keep-test-baselines-honest) · [9 Show frames](#9-show-frames-before-you-claim-done) · [10 Complaints](#10-map-each-user-complaint-to-its-cause)

## Set these constants before you copy a fence

Every fence in § 2–7 reads these by name. `<slug>` in a path is your story’s slug. The last column is the EU26 hero, the worked example for § 2, § 4, § 6 and § 7; a step-figure story sets only `STEPS` and the paths.

| Name | Fences | Set to | EU26 worked example |
| --- | --- | --- | --- |
| `ROUTE` | § 2 | the production route you port | `"/jira-team-eu26-end"` |
| `SEEK_QUERY` | § 2 | a function of `t` returning the route’s query that freezes it at `t` seconds; with none, the route is not a reference (§ 2) | ``t => `?finale=${t}&hold` `` |
| `TIMES`, `MOVES` | § 2, § 3 | your reference times and your camera-move starts, in seconds; a hero with a reference captures at `TIMES` | `[2, 13, 27]`, `[22]` (sh: `"2 13 27"`, `"22"`) |
| `STEPS` | § 3 | three step indices to capture when there is no reference: first, middle, last | `[0, 4, 9]` |
| frame name | § 2, § 3 | fixed, never swapped: `t` plus the time in tenths of a second, 3 digits (`s` plus the step index for `STEPS`), so names sort in order | `t020.png`, `s04.png` |
| `CO`, `CR` | § 3 | one surface’s rectangle as ffmpeg `crop=w:h:x:y` fractions of the image, `CO` in yours and `CR` in the reference; pick both once on the first time’s pair | `"crop=iw*.40:ih*.20:iw*.30:ih*.45"`, `"crop=iw*.30:ih*.25:iw*.50:ih*.40"` |
| `ROOT_SELECTOR` | § 4, § 6, § 7 | `[data-vpk-figure="<your hero id>"]`, the id your build writes on the hero root | `'[data-vpk-figure="eu26-hero"]'` |
| `CHAPTERS`, `TRANSITIONS` | § 7 | your steps’ `time` values, and the instants either side of each hand-off | `[0, 2, 4, 6, 8, 10, 13, 16, 19, 22, 25]`, `[14.1, 14.15, 20.4]` |

The kit’s page APIs are fixed: `window.__vpkStory` (`setMode(id)`, `select(index)`, `getState()`) and `window.__vpkStoryPlayer` (`seek(seconds)`, `getState()`). The default mode ids are `page`, `carousel`, `theater`. Only `--twitter` adds `lifeline`. § 4’s printed shade values are EU26’s; compare your hero’s own values against the rule there.

## 1. Prove the work in this order

```
1 hero with a reference: reference frames on disk before you draw; show them with your plan   § 2
2 --check-placeholders, --verify, check-html, --check-content (+ --check-figures for a hero), Error-filtered   § 5
3 every mode at three steps, light and dark, 1440 and 390; print; reduced motion; a hero beside its reference   § 3-4
4 hero only: wheel-scroll to the end of the page; time-sweep invariants                         § 6-7
5 show the sheets, then stop and wait for the user’s call                                       § 9
```

## 2. Extract reference frames before you draw

| Wrong | Right |
| --- | --- |
| Draw from memory and compare at the end | Extract reference frames first and show them with your plan |
| One thumbnail frame per chapter | A 0.1 s strip across each move, so timing and arcs show, and one surface cropped at native scale (§ 3) |

```sh
TIMES="2 13 27"; MOVES="22"  # set first; EU26 values shown
REF=reference.mp4; OUT=output/vpk-html/<slug>/frames/ref; mkdir -p "$OUT"
frame() { awk -v t="$1" 'BEGIN { printf "t%03d", t * 10 + 0.5 }'; }  # 2.2 s -> t022: names sort in time order
for t in $TIMES; do ffmpeg -v error -y -ss "$t" -i "$REF" -frames:v 1 "$OUT/$(frame "$t").png"; done
for m in $MOVES; do ffmpeg -v error -ss "$m" -t 1 -i "$REF" -vf "fps=10,scale=320:-2,tile=10x1" -frames:v 1 "$OUT/strip-${m}s.png"; done  # 0.1 s strip
```

### Reference is a live route

When the reference is a production route rather than a video file, freeze it at each time with its seek query (`SEEK_QUERY`) and screenshot each frame. Capture the 3 reference times, then a 0.1 s strip of each camera move as 10 held loads from t to t+0.9, and tile the strip with the same ffmpeg `tile=10x1`. Run it headless outside the sandbox (§ 3) against this worktree’s dev origin from `pnpm ports`, from the repository root; save it as `output/vpk-html/<slug>/capture-ref.mjs`.

```js
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";

const ORIGIN = process.argv[2]; // this worktree’s dev origin from `pnpm ports`
// Set first (EU26 values shown):
const ROUTE = "/jira-team-eu26-end";
const SEEK_QUERY = t => `?finale=${t}&hold`;
const TIMES = [2, 13, 27], MOVES = [22]; // chapter times and camera-move starts, in seconds
const OUT = "output/vpk-html/<slug>/frames/ref";
const pad = (t) => String(Math.round(t * 10)).padStart(3, "0"); // frame name: 2.2 s -> t022, sorts in time order
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const shot = async (t, file) => {
	await page.goto(`${ORIGIN}${ROUTE}${SEEK_QUERY(t)}`, { waitUntil: "networkidle" });
	await page.waitForTimeout(500); // let the held frame settle
	await page.screenshot({ path: `${OUT}/${file}` });
};
for (const t of TIMES) await shot(t, `t${pad(t)}.png`);
for (const m of MOVES) {
	for (let i = 0; i < 10; i++) await shot(+(m + i / 10).toFixed(1), `strip-${m}s-${i}.png`);
	execFileSync("ffmpeg", ["-v", "error", "-y", "-start_number", "0", "-i", `${OUT}/strip-${m}s-%d.png`, "-vf", "scale=320:-2,tile=10x1", "-frames:v", "1", `${OUT}/strip-${m}s.png`]);
}
await browser.close();
```

Start the dev server first (`pnpm run dev:tmux:start`). A route with no seek query is not a reference: ask for the video, or with nobody to ask record it under Not verified ([contract § Question budget](contract.md#question-budget)).

The tell: you can’t name the reference timestamp a shape came from. The video or route decides what appears and the source supplies the numbers ([figure motion § Match the production video first](figure-motion.md#match-the-production-video-first)). Use Homebrew `ffmpeg`; Playwright’s bundled ffmpeg has no `fps` or `tile` filter. Evidence lives under `output/vpk-html/<slug>/`, never inside `artifacts/`.

## 3. Capture every mode at three steps

Run headless Playwright outside the sandbox, from the repository root: inside the sandbox Chromium dies with an AppKit SIGTRAP, and a hidden desktop Browser pane throttles `requestAnimationFrame` to about 1 Hz. Save the script as `output/vpk-html/<slug>/capture.mjs` and run `OPENSSL_CONF=/dev/null node output/vpk-html/<slug>/capture.mjs`.

It captures every mode at three steps in light and dark at 1440 and 390 wide, the print layer, and reduced motion, and it prints the [accessibility](accessibility.md#hidden-chrome-is-hidden-and-inert) counts for each mode (both must be 0). A hero with a reference also gets a figure crop at each reference time.

```js
import fs from "node:fs";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";

// Set first:
const FILE = "artifacts/vpk-html/<slug>/<slug>.html";
const OUT = "output/vpk-html/<slug>/frames/ours";
const STEPS = [0, 2, 4]; // first, middle and last step index
const TIMES = []; // a hero with a reference: the § 2 times in seconds, for figure crops beside the reference
const MODES = ["page", "carousel", "theater"]; // Add "lifeline" only for a --twitter build.
const VIEWPORTS = [[1440, 900], [390, 844]];
const pad = t => String(Math.round(t * 10)).padStart(3, "0");
const stepName = i => `s${String(i).padStart(2, "0")}`;

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const open = async (width, height, theme, reducedMotion = "no-preference") => {
	const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion });
	await context.addInitScript(value => localStorage.setItem("vpk-html-theme", value), theme);
	const page = await context.newPage();
	page.on("pageerror", error => console.log(`pageerror ${theme} Error: ${error.message}`));
	page.on("console", message => { if (message.type() === "error") console.log(`console Error: ${message.text()}`); });
	await page.goto(pathToFileURL(FILE).href);
	await page.waitForFunction(() => window.__vpkStory && window.__vpkStoryPlayer && document.querySelector("#story-player-controls")?.dataset.mounted);
	return { context, page };
};
const setMode = (page, mode) => page.evaluate(async mode => {
	window.__vpkStory.setMode(mode);
	if (window.__vpkStory.getState().mode !== mode) throw new Error(`mode ${mode} did not apply`);
	await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}, mode);
const selectStep = (page, index) => page.evaluate(async index => {
	window.__vpkStory.select(index);
	const settled = () => { const p = window.__vpkStoryPlayer.getState(); return p.selectedIndex === index && !p.transitioning && window.__vpkStory.getState().index === index; };
	for (let frame = 0; frame < 600 && !settled(); frame++) await new Promise(r => requestAnimationFrame(r));
	if (!settled()) throw new Error(`step ${index} did not settle`);
	await new Promise(r => setTimeout(r, 300)); // let smooth scrolling and the thumbnail strip come to rest
}, index);
const chrome = page => page.evaluate(() => ({
	visibleHiddenControls: [...document.querySelectorAll("[data-vpk-story] [hidden]")].filter(el => !el.inert && el.querySelector("a, button, input, summary, [tabindex]")).length,
	unnamedTips: document.querySelectorAll("[data-tip]:not([aria-label]):not(:has([aria-label]))").length,
}));

for (const [width, height] of VIEWPORTS) {
	for (const theme of ["light", "dark"]) {
		const { context, page } = await open(width, height, theme);
		for (const mode of MODES) {
			await setMode(page, mode);
			for (const index of STEPS) {
				await selectStep(page, index);
				await page.screenshot({ path: `${OUT}/page-${mode}-w${width}-${theme}-${stepName(index)}.png` });
			}
			if (width === VIEWPORTS[0][0] && theme === "light") console.log(mode, JSON.stringify(await chrome(page)));
		}
		if (width === VIEWPORTS[0][0]) {
			await setMode(page, "page");
			for (const t of TIMES) {
				await page.evaluate(t => window.__vpkStoryPlayer.seek(t), t);
				await page.locator("#story-hero").screenshot({ path: `${OUT}/fig-${theme}-t${pad(t)}.png` });
			}
			await page.evaluate(() => window.dispatchEvent(new Event("beforeprint"))); // the print layer builds one still per step
			await page.emulateMedia({ media: "print" });
			await page.screenshot({ path: `${OUT}/print-${theme}.png`, fullPage: true });
		}
		await context.close();
	}
}
const { context, page } = await open(VIEWPORTS[0][0], VIEWPORTS[0][1], "light", "reduce");
for (const mode of ["page", "carousel"]) {
	await setMode(page, mode);
	for (const index of STEPS) {
		await selectStep(page, index);
		await page.screenshot({ path: `${OUT}/reduced-${mode}-${stepName(index)}.png` });
	}
}
await context.close();
await browser.close();
```

Build the contact sheets next: one per mode and width, light over dark, steps left to right.

```sh
cd output/vpk-html/<slug>/frames
N=3  # the number of STEPS
for m in page carousel theater; do # include lifeline only for --twitter
	for w in 1440 390; do
		for th in light dark; do
			ffmpeg -v error -y -pattern_type glob -i "ours/page-$m-w$w-$th-s*.png" -vf "scale=-2:480,tile=${N}x1" -frames:v 1 "row-$th.png"
		done
		ffmpeg -v error -y -i row-light.png -i row-dark.png -filter_complex vstack "sheet-$m-w$w.png"
	done
done
ffmpeg -v error -y -pattern_type glob -i "ours/reduced-*.png" -vf "scale=-2:480,tile=${N}x2" -frames:v 1 sheet-reduced.png
rm -f row-light.png row-dark.png
```

A hero with a reference also pairs its figure crops with the reference frames. Pick one surface’s rectangle once on the first time’s pair, as fractions of each image (`CO`, `CR`), and reuse both at every time.

```sh
# set first; EU26 values shown
TIMES="2 13 27"
CO="crop=iw*.40:ih*.20:iw*.30:ih*.45"   # the surface in ours
CR="crop=iw*.30:ih*.25:iw*.50:ih*.40"   # the same surface in the reference
cd output/vpk-html/<slug>/frames
frame() { awk -v t="$1" 'BEGIN { printf "t%03d", t * 10 + 0.5 }'; }  # as in § 2
N=$(echo $TIMES | wc -w | tr -d ' ')
for th in light dark; do
	for t in $TIMES; do
		f=$(frame "$t")
		ffmpeg -v error -y -i "ours/fig-$th-$f.png" -i "ref/$f.png" -filter_complex "[0]scale=-2:480[a];[1]scale=-2:480[b];[a][b]hstack" "pair-$th-$f.png"
		ffmpeg -v error -y -i "ours/fig-$th-$f.png" -i "ref/$f.png" -filter_complex "[0]$CO,scale=-2:480[a];[1]$CR,scale=-2:480[b];[a][b]hstack" "crop-$th-$f.png"
	done
done
for kind in pair:reference crop:crops; do
	for th in light dark; do ffmpeg -v error -y -pattern_type glob -i "${kind%%:*}-$th-t*.png" -vf "tile=${N}x1" -frames:v 1 "row-$th.png"; done
	ffmpeg -v error -y -i row-light.png -i row-dark.png -filter_complex vstack "sheet-${kind##*:}.png"
done
```

## 4. Check dark theme at the same times

A hero with product-UI shading only. Measure the shading tokens in each theme and compare them with the light and dark rows of [figure fidelity § 3](figure-fidelity.md#3-shading-after-the-reference-video). Run it in `capture.mjs` after `open()`, with `ROOT_SELECTOR` set. It reads the green channel, which is exact for neutral ink and paper; for a tinted `--paper`, average the three channels.

```js
console.log(theme, await page.evaluate(root => {
	const svg = document.querySelector(`${root} svg.iso-svg`);
	const probe = svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "rect"));
	const green = value => {
		probe.style.fill = `color-mix(in srgb, ${value} 100%, transparent)`;
		return Number(getComputedStyle(probe).fill.match(/[\d.]+/g)[1]);
	};
	const ink = green("var(--ink)");
	const paper = green("var(--paper)");
	const names = ["top", "shade-3", "shade-2", "shade-1", "shade-0", "hi", "mid", "lo"];
	const percent = n => Math.round(100 * (green(`var(--anatomy-${n})`) - paper) / (ink - paper));
	const out = Object.fromEntries(names.map(n => [n, percent(n)]));
	probe.remove();
	return out;
}, ROOT_SELECTOR));
```

The EU26 figure prints light `top 0, shade-3…0 4 6 7 8, hi mid lo 42 30 20` and dark `10, 7 6 5 4, 44 32 22`. The tell: a dark side measured above the dark top’s 10%, so sides read brighter than tops. In the dark page sheet, every line of text stays legible and thumbnails and snapshots switch with the page ([figure fidelity § 4](figure-fidelity.md#4-copies-outside-the-root-share-the-colour-scope)).

## 5. Filter every command on Error

A straight apostrophe inside a JS string literal ([writing § Keep exactly](writing.md#keep-exactly)) once threw a `SyntaxError` that scrolled past in a green build. `--verify` printed it as `✗ <file>` then `pageerror: Unexpected identifier 's'`, which a bare `grep -n Error` misses, so `F` matches each tool’s failure markers and `run` echoes a non-zero exit. `Error:` keeps its colon and TAP markers are anchored, so a passing test named “throws an Error” stays silent. A green run prints nothing. A `warn` line is an advisory from check-html, such as the data-URL size budget: explain each one under Not verified. Any other printed line is a failure. Prove the filter once: `const s = 'it's';` in a page must print the `✗`, `pageerror` and `FAIL exit 1` lines.

```sh
FILE=artifacts/vpk-html/<slug>/<slug>.html
F='^not ok|^ℹ fail [1-9]|^✖|^✗|^- |(Syntax|Reference|Type)?Error:|pageerror|did not load|failed request|^FAIL exit|^warn '
run() { { "$@" 2>&1 || echo "FAIL exit $?"; } | grep -n -E "$F" || true; }
run node .agents/skills/vpk-html/scripts/build.mjs --verify "$FILE"
run node .agents/skills/vpk-html/scripts/check-html.mjs "$FILE"
run node --test <suites>
```

## 6. Scroll to the end with the wheel, not `seek()`

Run this on a hero only; step figures hold still drawings and need nothing more than § 3. Scroll-driven figures clamp time at the last chapter; the EU26 endless wall froze there, and every `seek()` test still passed. The tell: the behaviour suite never calls `mouse.wheel` or scrolls the page. For a figure with an idle clock, also assert the timeline holds while render time advances ([figure motion § An idle clock](figure-motion.md#an-idle-clock-runs-on-top-of-scrolled-time)).

```js
const stage = `${ROOT_SELECTOR} svg.iso-svg`; // the live stage, not a thumbnail
const atEnd = () => page.evaluate(() => innerHeight + scrollY >= document.documentElement.scrollHeight - 1);
await page.mouse.move(720, 450);
for (let step = 0; step < 400 && !(await atEnd()); step++) {
	await page.mouse.wheel(0, 600);
}
const frame = () => page.evaluate(selector => document.querySelector(selector).innerHTML, stage);
const before = await frame();
await page.waitForTimeout(2000);
if ((await frame()) === before) throw new Error("figure stopped moving at the end of the page");
```

## 7. Sweep time for invariants

Motion is a pure function of time, so sweep the model in Node at 0.05 s and assert what must always hold. Save as `output/vpk-html/<slug>/sweep.mjs`; the import resolves from there. The example is the EU26 wall invariant, so set its constants before you run it (`ROOT_SELECTOR`, `CHAPTERS` and `TRANSITIONS` are in [Set these first](#set-these-constants-before-you-copy-a-fence)):

| Constant | EU26 value | Substitute |
| --- | --- | --- |
| `HERO` | `eu26-animation-explained/_figures/eu26-hero.hero.mjs` | `<slug>/_figures/<your hero module>`, the module the build points at |
| `START`, `END` | `27`, `130` s | the first and last second of the chapters your invariant covers; `0` to `data.duration` sweeps the whole figure |
| `VARIANT` | `"paper"` | a variant your hero’s `data.variants` lists |
| the loop body | wall cards airborne only while a cursor carries them | the property your figure must always hold, written against your model’s state |

```js
import assert from "node:assert/strict";

const HERO = "eu26-animation-explained/_figures/eu26-hero.hero.mjs"; // swap: your hero module
const START = 27, END = 130; // swap: the window your invariant covers, in seconds
const VARIANT = "paper"; // swap: a variant your hero’s data.variants lists
const { data, model } = await import(new URL(`../../../artifacts/vpk-html/${HERO}`, import.meta.url));
let airborneSamples = 0;
for (let k = 0; k <= Math.round((END - START) / 0.05); k++) {
	const time = START + k * 0.05;
	const state = model({ time, variant: VARIANT }, data);
	state.wall.forEach((card, index) => {
		const airborne = card.alpha > .02 && card.at[2] > 1e-3; // off the wall plane, so not riding the wall scroll
		const carried = state.cursors.some(c => c.heldTarget?.kind === "wall" && c.heldTarget.index === index);
		if (airborne) airborneSamples++;
		assert.ok(!airborne || carried, `wall card ${index} is in the air with no cursor at ${time.toFixed(2)} s`);
	});
}
console.log(`${airborneSamples} airborne samples, 0 uncarried`);
```

Test the property, not raw position: the EU26 wall scrolls every card, so “position changed” flags thousands of settled cards. On EU26 the sweep prints a count of airborne samples and 0 uncarried; on your figure, 0 samples where the property’s condition applies means the window or the property is wrong. Depth sorting lives in the renderer, so sample it in the page: chapter times, 36 even times and hand-picked transitions. `window.__vpkStoryPlayer.seek()` renders synchronously; add this to `capture.mjs`.

```js
// Set first (EU26 values shown):
const CHAPTERS = [0, 2, 4, 6, 8, 10, 13, 16, 19, 22, 25];
const TRANSITIONS = [14.1, 14.15, 20.4];
const cycles = await page.evaluate(([root, chapters, transitions]) => {
	const { seek, getState } = window.__vpkStoryPlayer;
	const hero = document.querySelector(root);
	const d = getState().duration;
	const even = Array.from({ length: 36 }, (_, i) => d * (i + 1) / 37);
	return [...chapters, d, ...transitions, ...even].filter(t => {
		seek(t);
		return hero.dataset.heroDepthCycles !== "0";
	});
}, [ROOT_SELECTOR, CHAPTERS, TRANSITIONS]);
if (cycles.length) throw new Error(`depth-sort cycles at ${cycles.join(", ")} s`);
```

## 8. Keep test baselines honest

```sh
cd output/vpk-html/<slug>
node --test <suites> > baseline.txt 2>&1   # before your edit: these failures are not yours
node --test <suites> > after.txt 2>&1      # after your edit
fails() { grep -E '^not ok|^✖' "$1" | sed -E 's/ \([0-9.]+m?s\)$//' | sort -u; }
diff <(fails baseline.txt) <(fails after.txt)   # every > line is yours to fix
node --test --test-concurrency=1 <file>   # run a long real-time suite alone: a failure that also fails alone is real
```

| Wrong: widen the assertion until it passes | Right: behaviour changed on purpose, so assert the new behaviour |
| --- | --- |
| The idle wall clock breaks `near(renderTime, stateTime)`, so the test drops the time check | Wall chapters settle at or after their time: `stateTime >= 27 && renderTime >= stateTime` |

## 9. Show frames before you claim done

**Stop.** Show the sheets below, then wait for the user’s call. Done means `frames/` holds them, you looked at each frame at full size, and every check you report ran in this session.

| Sheet in `output/vpk-html/<slug>/frames/` | Look for |
| --- | --- |
| `sheet-<mode>-w1440.png`, `sheet-<mode>-w390.png` for `page`, `carousel`, `theater` and, only with `--twitter`, `lifeline` | each step’s text beside its own figure; nothing clipped or overlapping; Slides shows one step centred over the thumbnail strip; X Threads starts at step 01 with the figure beside or above; Video fits one viewport with no reading column below 1024px; dark rows legible, with thumbnails as dark as the live figure |
| `ours/print-light.png`, `ours/print-dark.png` | no rail, controls or notes; every step with a still of its own figure |
| `sheet-reduced.png` | each step on one settled figure, never two drawings blended |
| hero with a reference: `sheet-reference.png`, `sheet-crops.png`, the 0.1 s strip of every move you changed | the same objects and shading as production at each time ([figure fidelity](figure-fidelity.md)) |

The capture log must print 0 for both counts in every mode; any `pageerror` or `console Error` line is a failure.

If the user says they will verify it, or `VPK_VERIFY=manual` is set, stop browser checks and report NOT VERIFIED with each skipped step. Without rendered frames in both themes at both widths, close with “build verified, visuals unconfirmed” plus each skipped step, never “done”.

Verdict words: VERIFIED when the user saw every sheet above; NOT VERIFIED when the build passed but visuals are unconfirmed, including a user or `VPK_VERIFY=manual` opt-out and an unattended run with nobody to ask (list the sheet paths under Frames shown and “no user review” under Not verified); INCONCLUSIVE when a check could not run.

| Wrong | Right |
| --- | --- |
| “Done, all checks pass.” | “Sheets at `output/vpk-html/<slug>/frames/sheet-*.png`, print at `frames/ours/print-*.png`; waiting for your call.” |

The tell: a done claim with no frame path in it.

## 10. Map each user complaint to its cause

| User says | Cause | Fix in its owner (the tells are indexed in [anti-patterns § 7](anti-patterns.md#7-figure-failures-the-corrections-users-have-had-to-make)) | Add the check |
| --- | --- | --- | --- |
| “too detailed” or “empty”, “just boxes” | Drew the UI from source, or stripped it, with no reference crop to count against | [figure fidelity § 1](figure-fidelity.md#1-container-outlines-on-opaque-surfaces), [§ 2](figure-fidelity.md#2-no-text-in-product-ui-scenes-except-named-exceptions) | crop beside reference |
| “too dark” or “washed out” | Guessed shading and hairlines; checked one theme only | [figure fidelity § 3](figure-fidelity.md#3-shading-after-the-reference-video) | dark and light pair |
| “not true to production” | Drew from source or memory, not from frames | [figure motion § Match the production video first](figure-motion.md#match-the-production-video-first) | 0.1 s strip of the move |
| “never show floating cards” | Moved an object without its carrier | [figure motion § A named cursor carries every arrival](figure-motion.md#a-named-cursor-carries-every-arrival) | § 7 sweep |
| “it stops at the end” | Scrolled time clamps with no idle clock | [figure motion § An idle clock](figure-motion.md#an-idle-clock-runs-on-top-of-scrolled-time) | § 6 wheel test |
