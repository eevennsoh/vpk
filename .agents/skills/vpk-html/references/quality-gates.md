# Quality gates

Owner of the advisory gates, the story checks inside `check-html.mjs`, and the engine audits for [SKILL.md](../SKILL.md). Load when you run a `--check-*` gate, read a gate or audit finding, or tune `checks-thresholds.json`. The order you run checks in, and capturing the modes, is [verification](verification.md).

Contents: [Which gates mean something on a story](#which-gates-mean-something-on-a-story) · [Fix each finding in the page](#fix-each-finding-in-the-page-not-in-the-report) · [Story checks](#story-checks-in-check-html-and-the-three-left-by-hand) · [Audit engine figures](#audit-engine-figures-with---check-iso-and---check-figures) · [Tune thresholds](#tune-thresholds-for-a-document-class-never-for-one-page)

The gates are heuristics on the same headless-Chromium DOM that `--verify` opens (`scripts/gates.mjs`). They never modify the artifact and only warn; `--strict` makes a finding exit 1. Thresholds live in `references/checks-thresholds.json`.

## Which gates mean something on a story

```bash
node .agents/skills/vpk-html/scripts/gates.mjs <file> --check-layout --check-orphans --check-caption-echo
node .agents/skills/vpk-html/scripts/build.mjs --check-<gate> <file> [--strict]   # one gate; --strict exits 1 on a finding
```

The gates were written for many document shapes; on a story some read the kit’s own markup. Measured on the two example documents:

| Gate | On a story | Why |
| --- | --- | --- |
| `layout` | run it | overflow, clipped text and controls, overlapping text, in Page mode at 1280 × 900; the [verification § 3](verification.md#3-capture-every-mode-at-three-steps) captures cover the other modes and widths |
| `orphans` | run it | a step title or body whose last line is a lone word |
| `caption-echo` | run it | a step body or caption that repeats its title or the drawing’s `aria-label` ([writing](writing.md) checklist row 10) |
| `density` | clean; skip | the kit sizes steps itself |
| `focal` | noise with step figures | the stage nests every step’s drawing in one SVG, and the thumbnails copy them, so focal marks add up across steps (16 and 21 findings on the examples) |
| `motion-budget` | noise from assets | iso illustration CSS carries durations above 300ms (6 findings on `page-read-path`) |

Report a skipped gate’s findings under Not verified only if you ran it. `--verify` and `check-html.mjs` report page weight and the data-URL budget as advisories ([production § Size budget](production.md#size-budget)); never shrink a figure to clear them.

## Fix each finding in the page, not in the report

| Gate | Flags | Threshold (`checks-thresholds.json`) | Fix |
| --- | --- | --- | --- |
| density | A non-final `section` taller than `minSectionHeightPx` whose trailing empty space exceeds `maxTrailingRatio` (25%) | `density` | Fill the section with content or shorten it |
| orphans | A multi-line block whose last line is under `minLastLineWidthRatio` of the widest line and under `minLastLineChars`; a heading of 3+ words whose last word sits alone on a line under `minHeadingLastLineWidthRatio` (0.5) | `orphans` | Rewrite the line; `text-wrap: balance` on headings |
| focal | More than `maxFocalElements` uses of `var(--focal)` in an ordinary SVG. `data-vpk-illustration` SVGs are exempt; a flat chart or diagram has no `--focal` and passes, its one focal role held by check-html instead | `focal` | Keep one focal element per diagram |
| motion-budget | An authored CSS duration above `maxDurationMs` (300ms) in `<style>` or inline styles. The `vpk-shared`, `vpk-algebrica-v2` and trailing `vpk presentation mode` regions are skipped | `motionBudget` | Use `--vpk-dur-*` tokens for interface motion |
| caption-echo | A caption that repeats a nearby heading (`minSharedWords`) or an SVG title or `aria-label` (also `minCaptionCoverage`, 0.6, of the caption’s content words). Words count once; words of 2 characters or fewer never count | `captionEcho` | State what the reader learns, per the [writing](writing.md) “adds to its heading” box |
| layout | `page-horizontal-overflow`, `clipped-text`, `clipped-control`, `overlapping-text`, each as `- rule · target · amount at <width>`. `scripts/layout-audit.mjs`; skips intended truncation, scrollers, hidden and 1px elements, and svg | `layout` (`minOutsidePx`, `minOutsideRatio`, `minOcclusionRatio`, `minOcclusionSamples`, `maxFindings`) | Fix the overflowing or clipped element |

A figure camera move timed from the production reference can exceed 300ms and warn under motion-budget. Keep the reference timing and note the finding under Not verified.

| Wrong | Right |
| --- | --- |
| Dismiss a caption-echo finding as a false positive | Rewrite the caption until it adds to its heading |
| Shorten a reference-timed camera move to 300ms to clear motion-budget | Keep the reference duration and report the advisory |

The tell: a finding closed with no change to the page and no line under Not verified.

## Story checks in check-html, and the three left by hand

`check-html.mjs` runs four checks on any page whose `<body>` carries `data-vpk-layout="story"` (`scripts/check-html-story.mjs`, tests in `check-html-story.test.mjs`). Each is a failure, not a warning.

| Id | Fails on | Fix |
| --- | --- | --- |
| `rail-title` | A `button`, `a`, `summary`, `label`, `input` or `select` with a `title=` tooltip | `aria-label` plus `data-tip` ([accessibility](accessibility.md#name-icon-buttons-with-aria-label-and-show-the-tooltip-from-data-tip)) |
| `duplicate-id` | One id on two elements in the static markup (`<template>` elements, scripts and comments excluded) | Prefix each copy’s ids with its scope |
| `straight-apostrophe` | `'` or `"` (or its entity) in a visible text node or a `data-tip`; `pre`, `code`, `kbd`, `samp` and `textarea` keep their quotes ([writing § Keep exactly](writing.md#keep-exactly)) | `’`, `“`, `”` |
| `inline-script-syntax` | A classic inline script that does not parse | Fix the script; a straight quote inside a quoted string is the usual cause |

A hero’s product-UI scene adds three checks a script cannot hold from the HTML file; check them by hand and report each under Not verified:

| Check | Catches | Why no script holds it | Check by hand |
| --- | --- | --- | --- |
| `figure-text` | Text in a product-UI scene outside the named exceptions | Scenes are drawn at run time by figure modules (the EU26 page’s 12 `data-vpk-figure` hosts hold no static `<text>`), and the exceptions are selectors in the brief, so only the rendered DOM can be tested | Your behaviour test asserts it ([figure fidelity § 2](figure-fidelity.md#2-no-text-in-product-ui-scenes-except-named-exceptions)) |
| `figure-ink-fill` | A figure fill above 42% ink, or solid black | Fills resolve from tokens per theme at run time | The token probe in [verification § 4](verification.md#4-check-dark-theme-at-the-same-times) |
| `figure-copy-scope` | Thumbnails or snapshots outside the colour scope, and ids they repeat | The copies exist only after the runtime renders them | The dark page sheet ([figure fidelity § 4](figure-fidelity.md#4-copies-outside-the-root-share-the-colour-scope)), plus `document.querySelectorAll('[id]')` grouped by id |

A module script (`type="module"`) is not parsed by `inline-script-syntax`; the `pageerror` line of the [verification § 5](verification.md#5-filter-every-command-on-error) filter catches its syntax errors.

## Audit engine figures with --check-iso and --check-figures

### iso (static, always available)

```bash
node .agents/skills/vpk-html/scripts/build.mjs --check-iso <file> [--strict] [--json]
```

Audits every iso-kit plate (`scripts/iso/audit.mjs`): A1 grayscale paint (plus the one accent pair of `scripts/iso/accent.mjs`), A2 at most 5 face fills, A3 one focal on the accent faces, A4 stroke widths and the one style (`data-vpk-iso-style="manual"`), A5 painter order, A6 guides before plates, A7 labels outside, leaders on target and one numbered `data-vpk-iso-tag` per label for narrow stages (pose and slider-stop checks also run from the HTML), A8 label type, A9 ids, A10 camera, A11 static art, A12 SMIL assembly, A15 local patterns, A16 guide grammar, A17 weight and precision. Advisory unless `--strict`. `scripts/iso/build-figure.mjs` treats errors as fatal: it exits 1 and writes nothing while the audit has errors. Exit codes: 0 ok, 1 errors under `--strict`, 2 a missing file or usage. A13 and A14 (pointer, loop) run in `tests/vpk-html/iso-runtime*.spec.ts`.

### figures

```bash
node .agents/skills/vpk-html/scripts/build.mjs --check-figures <file> [--strict] [--json]   # or .agents/skills/vpk-html/scripts/figures/check-figures.mjs
```

Hard checks also run inside check-html: E1 roots without `<meta name="vpk-figure-engine">`; E2 an unknown meta value or a root the meta does not cover; E3 (warning) meta `both` with one kind of root, or an engine meta with no root; anatomy H1-H8 (blocks, ids and island, grayscale grammar, print-safe rest, ws1 block and lightbox opt-out, markers and relative `src`, stage role and ARIA, live scripts that never own a loop). Advisories: A1 heroes per document (off: `maxHeroes` null), A2 camera parity, A3 lit accent and one `data-focal`, A4 parts per tier, A5 budgets, A6 flow and pulse animations. `--strict` fails only A4 below the part bar; size advisories (A5, A7) never fail. Thresholds: `checks-thresholds.json` → `figures`.

Browser checks run unsandboxed: `scripts/anatomy/check-lines.mjs` and `scripts/figures/check-runtime.mjs` ([figure engines § 7](figure-engines.md#7-verify-checklist)). `check-runtime` records B6 (no page or console errors) across the reduced-motion page and both full-motion phases; with an iso-kit figure on the page it also records B12 iso (grayscale apart from the iso accent) and B2 mixed (one outstanding rAF, both boards on the one `vpkFrameLoop`). `buildStory()` writes nothing when a hero fails its audit.

### Flat chart AAA

`scripts/figures/charts.browser.test.mjs` holds all 61 flat charts, with no exception list, to the pointed cue (ink edge or casing) and to three WCAG 2.2 AAA checks: labels at 7:1 in both themes once the theme has settled (1.4.6), a 44 px target at 1280 and 390 px, short only where a neighbour or the drawing’s edge stops it, never empty space (2.5.5), and at 390 and 320 px a named, focusable scroll region with no sideways page scroll and the smallest label at 11 px or more (1.4.10, 2.1.1, 1.4.4). Never loosen a check to admit a chart.

The same floor holds for every drawing in a story stage, a live flat one or an iso-kit still: `scripts/story/story-figures.browser.test.mjs` steps every shipped example through every mode at 1280, 1024, 390 and 320 px in both themes (and Page in Chromium, WebKit and Firefox at 1280 × 720, 1024, 390 and 320 px) and requires the shown drawing’s smallest rendered label at 11 px or more, no sideways page scroll, and a stage that scrolls to be a named, focusable region with the hint directly above the drawing; at 1280 px, in every mode that sets text beside the figure, the drawing must fit whole inside the card with no scroll region ([story modes § Live step figures](story-modes.md#live-step-figures-a-flat-chart-answers-like-its-page)).

An iso-kit figure outside a story holds it too: `scripts/iso/iso.browser.test.mjs` opens every library illustration at 1280, 768, 721, 720, 390 and 320 px in both themes (and 390 px in WebKit and Firefox) and requires every visible piece of figure text (svg callouts, tag numerals, the legend, the readout, controls) at 11 px or more, tag discs that do not overlap each other or leave the stage, and no sideways page scroll ([illustrations § Narrow stages](illustrations.md#7-using-the-kit)).

An anatomy hero holds it as well: `scripts/figures/figures.browser.test.mjs` B19 opens `demo-anatomy-hero.html` and `demo-figure-engines.html` at 1280, 768, 390 and 320 px in both themes (and 390 px in WebKit and Firefox) and requires every visible piece of hero text (the 11 px plate corners, any svg text in the plate measured as rendered, the legend and the caption) at 11 px or more, and no sideways page scroll ([figure engines § 4](figure-engines.md#4-vpk-deltas-from-upstream-anatomy)).

A label on a heat-ramp cell holds 7:1 like any other, because the ramp keeps every step out of the luminance band no ink can clear (about 0.10 to 0.40 in light, 0.07 to 0.40 in dark) and a label takes its step’s ink, `--focal` on heat0 and heat1 and `--inverse-text` on heat2 to heat4 in both themes (`check-html` `RAMP_LABEL_INK`).

The one named exception, an owner decision on 2026-12-07: a resting amber line on white (`--ill-accent` `#fca700` on `--paper` `#ffffff`), such as the focal links in `tree` or the focal series in a line chart, measures 1.97:1, under the 3:1 of WCAG 1.4.11 (in dark theme it is 8.36:1). The amber is the look’s one focal colour, and the owner, shown a grey hairline casing as the fix, chose the plain line: “don’t add grey hairline”. Do not add a casing or outline to a resting focal line to close it.

## Tune thresholds for a document class, never for one page

```bash
node -p 'require("./.agents/skills/vpk-html/references/checks-thresholds.json").density'
# { maxTrailingRatio: 0.25, minSectionHeightPx: 120 }
```

Keys are camelCase (`motionBudget`, `captionEcho`). Change a value only when the same false positive recurs across documents, per [evaluation § Land each correction](evaluation.md#land-each-correction-in-the-narrowest-owner).

| Wrong | Right |
| --- | --- |
| Raise `density.maxTrailingRatio` to 0.4 so this brief’s short last section passes | Fill or shorten the section; keep 0.25 |

The tell: a thresholds edit in the same change as the page it unblocks.

Content coverage (`--check-content`) and the environment doctor (`--doctor`) are correctness checks, not gates: they take no `--strict` and live in [contract](contract.md) and [production](production.md).
