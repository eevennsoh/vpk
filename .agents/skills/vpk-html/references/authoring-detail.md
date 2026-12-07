# Authoring detail

Owner of how a story’s content is written and assembled: the slug folder, steps, what `time` means, choosing and filling step figures, the build file, offline assets and metadata. Load when you write steps (Phase C), choose or fill figures (Phases B and D), or write the build file. The `buildStory()` field list is the kit [README](../scripts/story/README.md); back to [SKILL.md](../SKILL.md).

Contents: [Every file lives in its slug folder](#every-file-lives-in-its-slug-folder) · [Inventory the material before drafting](#inventory-the-material-before-drafting) · [Write steps that work in every mode](#write-steps-that-work-in-every-mode) · [What time means](#what-time-means) · [Hero or step figures](#hero-or-step-figures) · [Step figures: assets or inline SVG](#step-figures-assets-or-inline-svg) · [The build file](#the-build-file) · [Everything is inlined](#everything-is-inlined) · [Metadata](#metadata)

## Every file lives in its slug folder

```text
artifacts/vpk-html/<slug>/
  <slug>.html                 the deliverable, written by the build
  <slug>.content.json         the contract sidecar (contract.md)
  <slug>.pdf                  derived PDF, when asked for
  _figures/content.mjs        the story: title, description, eyebrow, steps
  _figures/build.mjs          calls buildStory()
  _figures/<id>.hero.mjs      a hero module, when the story has one
  _figures/*.behavior.test.mjs  hero behaviour tests, when the story has a hero
output/vpk-html/<slug>/       captures, contact sheets, logs: never inside artifacts/
```

Never put generated HTML in the repository root or directly under `artifacts/vpk-html/`. Git ignores `artifacts/vpk-html/` apart from the EU26 exemplar, but its folders are durable deliverables: automation and housekeeping must not delete or rewrite them, and deletion needs an explicit request naming the exact path.

## Inventory the material before drafting

Distinguish quoted or observed facts from interpretation, resolve conflicting figures, and keep attribution. Do not browse to decorate a document; verify a claim only when [source policy](source-policy.md) says to.

| Wrong | → Right |
| --- | --- |
| Three steps repeating one point | → one step with one strong claim |
| “Significantly faster” | → the measured number from the material |
| A step the material does not support, padded to fill the rail | → fewer steps |
| An invented metric, quote or cause | → `[DATA NEEDED: description]` for a real gap |

## Write steps that work in every mode

A step is `{ id, title, description, body, time, seconds?, href?, source?, code?, notes?, figure? }`. Each field has one job:

| Field | Job | Shown in |
| --- | --- | --- |
| `title` | the step’s finding, as a sentence (“Automated remediation closes 62 of every 100 alerts”) | every mode, thumbnails’ names, print |
| `description` | the finding in one line, with its key number | every mode, print |
| `body` | the evidence, and what to notice in this step’s figure | Page, Slides, X Threads, Video from 1024px, print |
| `notes` | what a presenter says; never visible on the page or in print | the Notes panel only |
| `code` | a block from `scripts/code/highlight.mjs`, quoted from the real file ([paper system § 6](paper-system.md#6-code-blocks-quote-real-source-highlighted-at-build-time)) | below the body |
| `href`, `source` | a link to the step’s source | below the body |

The four modes read the same steps differently, and a step written for scrolling breaks in the others:

- **Slides** shows one step, centred, in one viewport. A step that leans on the previous one (“as above”, “this rise”) loses its referent.
- **X Threads** lists every step as a timeline with the figure pinned beside it. Non-current steps are muted, so each title must read on its own.
- **Video** fits the figure and timeline in one viewport; below 1024px the reading column hides entirely and only the figure tells the story, so the figure must carry the step’s point.
- **Print** reads every step in order beside a still of its figure at the step’s `time`.

So: one claim per step; the title and description carry the claim without the body; the body names what the figure shows (“the longest segment, 2024 to 2025, is the step change”); and the body stays short enough to fit beside the figure in Video at 1280 × 720 (the examples’ bodies run 20 to 41 words). Write typographic apostrophes in every string, per [writing § Keep exactly](writing.md#keep-exactly).

## What time means

Every step has a finite `time`; the player clock runs from 0 to the last step’s time (or the hero’s `duration`), and scrolling a step into view seeks to its time.

- **Step figures:** `time` only orders the steps and spaces them on the timeline. Use even gaps (the examples use 0, 4, 8, 12, 16); a step’s drawing shows from its time until the next step’s.
- **A hero:** `time` is the figure’s authored position, the pose `model({ time })` draws for that step’s poster, thumbnail and print still. Pick the second where the step’s point is visible, not where a move starts.
- `seconds` overrides only the time the step displays; the figure still seeks to `time`.

## Hero or step figures

| Choose | When | Cost |
| --- | --- | --- |
| Step figures | each step shows something different: a chart per finding, a diagram per part of a system, an illustration per object | minutes; no motion to author |
| A hero | the reader must scrub one thing changing over time: a mechanism, an animation port, a product scene | hours: a hero module whose pure `model({ time })` draws any second ([figure engines](figure-engines.md)) |

Pass `hero` or give steps `figure`, never both; `buildStory()` throws on the mix. A hero story passes `hero` as region markup, not the module: an empty `<!-- vpk-anatomy-hero:start id="<id>" src="_figures/<id>.hero.mjs" -->` … `<!-- vpk-anatomy-hero:end id="<id>" -->` region that the kit fills from the module ([figure engines § 6](figure-engines.md#6-files-and-commands)), plus `player` with the hero’s `states`, `duration` and optional `loop`; a step-figure story gets its player from the steps. A hero that ports product UI needs its reference frames first ([verification § 2](verification.md#2-extract-reference-frames-before-you-draw)).

## Step figures: assets or inline SVG

`figure` is `{ asset: 'diagrams/<name>.html' }`, `{ asset: 'illustrations/<name>.html' }`, or a string of inline SVG with an `aria-label`. The first step needs one; a step without one keeps the previous drawing. The kit takes the first `<svg>` after `<body>` of the asset, removes its motion (SMIL, chart reveal classes), scopes its ids and draws it with every label; a flat chart or diagram keeps its points and tooltips, which answer on the visible step, and anything else is a still ([kit README § Step figures](../scripts/story/README.md#step-figures)).

**An asset brings its own labels and numbers.** The chart assets carry illustrative data and the diagrams carry generic labels (“CDN”, “API”). The examples write their text to match those drawings; your material will not. For each step, open the asset and choose:

| The asset shows | Do |
| --- | --- |
| exactly the labels and values your material states | `{ asset }` as is |
| your shape, with `{{placeholders}}` where your labels go | `{ asset, label, replace: { '{{Decision}}': 'Cache hit?', '{{Describe input}}': 'Request arrives' } }`. `replace` swaps any text in the drawing, every occurrence (tooltips included), so also replace any other label of the asset that does not fit your material; a placeholder left over throws, a key the drawing does not contain throws, and `replace` never moves geometry |
| the right chart type with other numbers or labels | copy its `<svg>…</svg>` into the step as inline SVG and redraw the marks and labels from the material, keeping its grammar: tokens, Geist Mono labels, one focal mark ([charts](charts.md), [SVG style](svg-style.md)) |
| nothing close | draw inline SVG from [diagrams](diagrams.md) and [SVG style](svg-style.md), or reconsider whether the step needs a figure |

**Name every asset with `label`.** An asset’s own `aria-label` is generic (“Flowchart of one step, a decision and its two outcomes”), and it becomes the stage’s accessible name and the thumbnail name; give each asset step a `label` that says what this drawing shows. Inline SVG is named by its own `aria-label`.

Nineteen diagram assets carry `{{placeholders}}` inside the drawing ([CHEATSHEET](../CHEATSHEET.md) marks them †); the build throws, naming the asset, on any you leave. Never present an asset’s illustrative numbers as the material’s; the content IR coverage check (`--check-content`) cannot catch a chart whose marks disagree with its caption.

## The build file

`_figures/content.mjs` exports the story and `_figures/build.mjs` passes it to `buildStory()` with an absolute `output`; [SKILL.md § Phase C](../SKILL.md#phase-c-draft) has the file. Run it from the repository root after every edit:

```sh
node artifacts/vpk-html/<slug>/_figures/build.mjs
```

The build writes the file atomically, so a failed build leaves the previous document intact, and it throws on: a relative `output`; a step without `id` or finite `time`; non-string `notes`; `hero` mixed with step figures; a first step without a figure; an asset path outside `diagrams/` or `illustrations/`; a leftover `{{placeholder}}`; an inline SVG without an `aria-label`; and, for an anatomy hero, a failed audit (`audit: true` by default).

Optional story fields: `sourcesHref` and `sourcesLabel` add a Sources link to the rail; `readingHint`, `skipLabel`, `keywords`, `lang`; `css` adds document CSS before the layout CSS; `scripts` adds runtime after the kit’s. Reach for `css` and `scripts` only for a hero’s shading and runtime, as EU26 does.

## Everything is inlined

The kit inlines fonts, tokens, CSS, runtimes and figures. Anything you add must be inlined the same way, because the file is opened from disk, from Atlassian Artifacts and from a gist.

| Asset | Wrong | → Right |
| --- | --- | --- |
| A raster image in a figure | `src="https://…"` or `src="file:…"` | → a `data:image/*` URI, supplied or licensed for the task |
| SVG | `<img src="x.svg">` | → inline SVG in `figure` |
| Fonts, CSS, scripts | a CDN, `<link>`, `<script src>` | → nothing: the kit already ships Geist and its runtime |

`check-html.mjs` fails on an unresolved external asset.

## Metadata

`buildStory()` writes the head from the story: `title` becomes the `<title>` and `h1`, `description` the meta description (keep it to one sentence of 150 characters or fewer), `keywords` the meta keywords (three to five terms from the title and step titles), and it keeps `<meta name="generator" content="vpk-html">`. A hero’s builder inserts `<meta name="vpk-figure-engine" content="anatomy-hero">`; step figures record no engine.
