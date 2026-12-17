# Story kit

The one vpk-html layout: an anchored story the reader reads as Page, Slides or Video inside one offline document. Import it; never copy its files. The contract for each mode is [story modes](../../references/story-modes.md); the paper look is [paper system](../../references/paper-system.md). The first document built on it is `artifacts/vpk-html/eu26-animation-explained/`.

## Files

| File | Owns |
| --- | --- |
| `build-story.mjs` | `buildStory()`, the one entry point: base document, shell, CSS and runtime, written atomically |
| `templates.mjs`, `template-chart.mjs` | JSON input, chapter selection, executable examples and chart geometry for supplied values |
| `story-shell.mjs` | `renderStoryShell()`: reading bar, mode buttons, document actions, `#story-hero`, reading column, Video panel; `STORY_MODES`, `DOCUMENT_ACTIONS`, `jsonIsland` |
| `story-base.css` | page base the layout was tuned on (element defaults, `.page`, skip link), after the shared VPK CSS |
| `story-layout.css`, `story-layout.js` | anchored reading layout, the enabled modes, scroll following, keyboard, print; no figure dependency |
| `story-timeline.css`, `story-timeline.js` | the chapter rail, Slides carousel and Video ruler (`window.mountStoryTimeline`) |
| `timeline-motion.mjs` | chapter grid, nearest tick, proximity wave and bounded spring; acceptance in `marks-reference.md` |
| `story-player.css`, `story-player.js` | the figure player: one clock for figure, timeline and layout (`window.__vpkStoryPlayer`) |
| `video-view.js` | coded Video preview; only Generate video calls a local exporter (`window.__vpkVideoPreview`) |
| `story-actions.css`, `story-actions.js` | Download and browser print support |
| `story-figures.mjs`, `story-figures.js`, `story-figures.css` | step figures: one drawing per step, read from inline SVG or a library asset file, shown for the player’s time |
| `story-cover.mjs`, `story-cover.css`, `story-cover.js` | the optional story cover (`buildStory({ cover })`): ruled kicker, chip, two-line title, four chapter stills, deck and grouped chapter index |
| `story-figure-points.js` | live step figures: mounts the shared chart runtime (`../chart-runtime.mjs`) on each flat drawing and keeps only the shown one live |

## Build a story

The [template builder](../../references/authoring-detail.md#chapter-templates) accepts plain JSON and calls `buildStory()`. Both JSON and module builds understand `figure.values`, `figure.decision` and `excerpt` on a step. Modules can also supply their own SVG, hero, player and scripts. See the [template gallery](../../foundations.html#fd-templates).

The default picker shows Page, Slides and Video. Only for an explicit `vpk-html --twitter` request, run the document’s own build file with `--twitter` to include X Threads between Slides and Video. The flag applies to that build only.

```js
import { buildStory } from '../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs';

await buildStory({
	output: path.resolve(dir, '../<slug>.html'),        // absolute; replaced atomically, so the live file is never partial
	title, description, eyebrow,
	steps,                                              // [{ id, title, description, body, time, seconds?, href?, source?, quote?, code?, figure? }]
	hero: `<!-- vpk-anatomy-hero:start id="<id>" src="_figures/<id>.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="<id>" -->`, // or step figures, never both
	heroLabel,                                          // accessible name of #story-hero
	player: { figure: '<id>', states, duration, playbackRate, variants, loop: { from, label } }, // optional
	controls, appearance,                               // slot overrides; default to the player’s mounts
	sourcesHref, sourcesLabel, sourcesDetail, readingHint, skipLabel, keywords, lang,
	css,                                                // document CSS: figure shading, tokens; before the layout CSS
	scripts,                                            // extra runtime: strings or { attributes, code }, after the kit’s
	audit: true,                                        // anatomy hero audit; a failure throws and writes nothing
});
```

`time` is the figure’s authored position, not necessarily a clock second; Only optional X Threads uses `seconds` for its time column. Page and Video previews show the same two-digit chapter number as Slides. `code` is a block from `../code/highlight.mjs`. Every visible string uses typographic apostrophes.

### Quotations and testimonials

Add `quote` to any step in a JSON story or a `buildStory()` module. Supply the speaker’s exact words without enclosing quotation marks. The quote sits in upright Geist Mono beside the ADS quotation mark, laid out like a key point. The attribution beneath it uses the key point meta style: the speaker as a user tag when `people` has them, then the source link.

```json
{
	"quote": {
		"text": "Start with one workflow, or one team. See if it works for you. Then go from there.",
		"author": "Notion",
		"source": "A new shape for work",
		"href": "https://www.notion.com/a-new-shape-for-work#what-is-the-new-shape-for-work"
	}
}
```

Only `text` and `author` are required. The optional `href` links the attribution. For a Loom link with `?t=41`, the reader appends 0:41 to the source label. The chapter’s own citation stays separate.

### Suggested steps and Decisions and updates

Add `suggestedSteps` and `updates` to the story for the opening, or to a step for its chapter. Both render after the body and quote, above Sources, in every mode and in print.

```json
{
	"suggestedSteps": ["Draft the before-and-after spec", "Agree whether main keeps the changes"],
	"updates": [
		{ "text": "Design asked for a spec or a rollback", "author": "Sam Lee", "date": "2026-12-14", "href": "https://…slack.com/archives/…" }
	]
}
```

A suggested step is a short imperative the reader can act on. An update records a decision, request or change that already happened. It needs an `href`, `date` or `source`. `date` is an ISO day and reads as 14 Dec 2026. A missing `source` is named from the link (Slack, Loom, Bitbucket, Jira, Confluence, GitHub, Figma). Gather candidates with `node .agents/skills/vpk-html/scripts/twg-key-points.mjs` when the Teamwork Graph is available ([source policy](../../references/source-policy.md#key-points-from-the-teamwork-graph)).

### Citations

Use `sourcesHref` and `sourcesLabel` for the main reference under the introduction. Set `href` and `source` on a step to cite its evidence under the body, including steps with code. The builder renders unnumbered Smart Links with offline icons under a Sources heading. Use `sourcesDetail` or `step.sourceDetail` to supply known metadata. See [source policy](../../references/source-policy.md#inline-citations).

## Step figures

A story can show a different drawing per step instead of one hero: give steps a `figure` and omit `hero`. The kit reads the drawing out of the skill’s asset file, so the story never carries a second copy, and it supplies the player (one state per step; a `player` you pass overrides its fields).

```js
await buildStory({
	output, title, description, eyebrow,
	steps: [
		{ id: 'growth', title, description, body, time: 0, figure: { asset: 'diagrams/index-chart.html' } },
		{ id: 'flow', title, description, body, time: 4, figure: { asset: 'diagrams/bar-chart.html', replace: { '{{Series A label}}': 'Self-serve', '{{Series B label}}': 'Assisted' } } },
		{ id: 'same', title, description, body, time: 8 },          // no figure: keeps the previous drawing
		{ id: 'mark', title, description, body, time: 12, figure: '<svg viewBox="0 0 120 80" role="img" aria-label="…">…</svg>' },
	],
});
```

| Field | Meaning |
| --- | --- |
| `figure: { asset }` | `diagrams/<name>.html` or `illustrations/<name>.html` under `assets/`; the first `<svg>` after `<body>` is the drawing |
| `figure: '<svg …>'` | inline SVG; its `aria-label` names it |
| `label` | accessible name; defaults to the drawing’s `aria-label` |
| `replace` | `{ from: to }` text swaps, for assets with `{{placeholders}}`; a placeholder left over throws |

The first step needs a figure; a step without one keeps the previous drawing. At build time SMIL elements, the chart reveal classes (`vpk-chart-draw`, `-grow`, `-reveal`, `-focal-pulse`), focus stops and the full-canvas fill come off every drawing, and its ids are scoped (`sf<n>-`). Charts and diagrams keep every label. A drawing in the flat chart look (a root with `data-vpk-chart data-vpk-chart-look="flat"`) keeps its points (`data-vpk-point` with `aria-label` and `data-tooltip`) and its layer carries `data-story-points`; every other drawing loses them and is a still. Each drawing is nested, centred and `aria-hidden`, in one 8:5 stage SVG (`[data-vpk-figure="story-figures"]`, the thumbnail’s shape, `role="img"`) that carries the current drawing’s name; an iso-kit illustration brings the iso CSS but not its interactive runtime.

A story with a flat drawing also carries the shared chart runtime and `story-figure-points.js`, placed after `story-figures.js` and before the kit runtime. The module mounts the runtime on each flat drawing with `{ roving: true }` and keeps only the shown one live (`data-story-live`): it takes the pointer, its nested svg drops `aria-hidden` and the stage becomes `role="group"`, and its last focused point is its one Tab stop. Every other drawing is cleared, `aria-hidden` and out of the Tab order (`tabindex="-1"`); a step change clears the highlight and moves focus left on a departed drawing to the shown one’s point (or to `#story-hero`). `beforeprint` clears it before the stills are drawn, the runtime’s hit and edge layers carry `data-story-snapshot-skip`, and `snapshot()` drops `.is-active`, so thumbnails and print stills are rest poses. Labels never render under 11 px: the stage svg sits in a `.story-figures-frame`, and each drawing mounts with `scroll: { figure: <the stage box>, frame }`, so the runtime’s handle gives its `least()` frame width and `scroll(true)` lets the shown drawing widen the frame and make the stage its named scroll region (`scroll(false)` gives it back); `story-figure-points.js` sets `--story-figure-band`, the tallest scrolling drawing’s height, and `--story-figure-shown`, the shown one’s, on the stage (the frame shows the shown band, so the hint sits directly above the drawing) and raises a short phone stage through `--story-figure-least-height`. An iso-kit still (`svg[data-vpk-iso]`) joins the same stage through the runtime’s `still(svg, { scroll })` handle, which gives only `least()` and `scroll(on)`: it is never live, adds no Tab stop but the region’s, opens on its accent part (`[data-vpk-iso-focal]`) and that part’s label, and its band is its painted art plus 2 px either side, moved to the band’s middle (`--story-figure-shift`); a story with an iso but no flat drawing carries the runtime and the module too. With JavaScript off nothing is live and the story reads as a set of stills. The behaviour per mode is [story modes § Live step figures](../../references/story-modes.md#live-step-figures-a-flat-chart-answers-like-its-page).

`story-figures.js` answers the player: `vpk:figure-seek` shows the drawing of the last step whose `time` is at or before the seek time. Pointer chapter jumps blend for `--vpk-dur-switch` (200ms) with `--vpk-ui-out`; the captured pose includes every visible layer’s weight, so repeated jumps retarget without brightening an outgoing drawing. A continuous hero instead interpolates its authored time for `--vpk-dur-chapter` (240ms) with `--vpk-ui-move`. Keyboard navigation, range input, direct seeks, scrolling, thumbnails, print and reduced motion settle immediately. The default reading hint counts steps and figures. Examples: `assets/examples/support-automation-review/` (five charts) and `assets/examples/page-read-path/` (four diagrams, two illustrations); `scripts/story/story-figures.browser.test.mjs` drives both through every mode.

The base document carries the embedded Geist faces and shared tokens (`../shared.mjs`), favicons, the accent pair (`../iso/accent.mjs`) and code CSS. `buildHeroFile` fills anatomy hero regions, then the runtime pipeline (`../runtime/pipeline.mjs`) places the theme and figure runtimes; the kit runtime follows them. The body is `<body data-vpk-layout="story" data-vpk-docnav="off" data-vpk-enhancements="off">`.

## Figure protocol

Without `player`, the figure only follows scroll: listen for `vpk:story-frame` on `[data-vpk-story]`.

With `player`, the figure is the `[data-vpk-figure="<figure>"]` inside `#story-hero`; an anatomy hero also exposes `data-hero-time`. The player dispatches on it:

| Event | Detail | The figure |
| --- | --- | --- |
| `vpk:figure-seek` | `{ time, transition }` | draws the exact pose at `time`; `transition` is `{ from, progress }` while blending a chapter jump |
| `vpk:figure-capture` | `{}` | sets `detail.state` to its current pose, the `from` of the next blend |
| `vpk:figure-variant` | `{ variant }` | switches variant |

The figure dispatches `vpk:figure-resized` when its frame changes size, so thumbnails are retaken. Elements marked `data-story-snapshot-skip` stay out of thumbnails and print stills, and a copy never carries `.is-active` (a pointed mark is the reader’s, not the pose’s). `loop.from` starts an endless tail: past it the figure keeps its own clock beyond the last chapter until paused, and the status reads `loop.label`.

The layout API is `root.story` (also `window.__vpkStory`): `getState()`, `setMode(id, { animate })`, `select(index, { animate, following, scroll })`, `follow()`, `suspendFollowing(reason)`, `reflect(index, time, { scroll, previewIndex, playing })`. The player’s `select(index, { animate })` accepts the same navigation flag. Pass `{ animate: false }` for keyboard or other immediate actions; normal programmatic chapter selection retains the pointer blend. Mode changes are immediate unless explicitly given `{ animate: true }`, as pointer mode-button clicks do. Their 150ms surface bridge affects changed content in its final layout, preserves the common chapter/time and stops on playback, seek, preview, print or motion-preference changes.

The layout emits `vpk:story-frame` `{ index, time, reason, mode, fromIndex, animate }` for its own scroll and navigation (the player seeks on it), `vpk:story-step` `{ index, mode }` whenever the current step changes by any path, the player’s `reflect` included, `vpk:story-mode` `{ mode, previousMode, previousScrollY, animate }` and `vpk:story-ready`; the player emits `vpk:story-player-state`. `previousScrollY` is captured before the old mode leaves layout, so opening-cover adapters can retain the reader’s position. Scrolling seeks an exact pose; navigation may blend. Text changes instantly at each chapter boundary, never with a transition.

## Timeline

All views share distance-based tick scaling: the active mark starts at the normal size and it and its neighbours grow toward a 32px peak as the pointer approaches, then return on leave. Normal marks sit on a uniform grid independent of chapter timing; the orange indicator colours an existing tick. Strokes stay one pixel and share a fixed right anchor. Ticks share a 20px gap in both orientations and shrink together on short viewports. Reduced motion keeps normal lengths and the active colour.

Page and optional X Threads use a fixed right-edge rail with the theme control below the chapter ticks. Hovering or focusing a tick reveals one chapter thumbnail and name. Hover presentation requires a fine pointer: an inner card enters in 150ms and exits in 120ms with `--vpk-ui-out`, while its outer position follows the spring exactly. Focus, scroll and scrubbing update immediately. Tooltips use the same timings; keyboard focus and neighboring tooltips are immediate (120ms neighbor grace). Slides replaces the ruler with a centred carousel of chapter thumbnails. Hover to preview, click or press Enter to select, and use the arrow keys to step through slides. Thumbnail feedback takes 100ms. Video moves the same timeline into a horizontal ruler with intermediate marks, five-second stamps and a time-based playhead outside the magnetic field. Narrow rulers thin intermediate timestamp labels with 12px clearance, always retaining the exact first and last time. The theme control stays fixed at the bottom right in every mode.

`timeline-motion.mjs` uses a 20px engagement zone and 26px approach range from the inspected reference, the Awake spring response, and VPK’s `resolveMagneticAxisOffset` from `components/ui-custom/hooks/magnetic-proximity-model.ts`, inlined by the builder. The kit is therefore repo-only.

## Video

Entering Video, playing and seeking never request a render or load an MP4. Generate video, its status and its download link are `hidden` and `inert` unless the export island names an `endpoint`; then Generate video posts `{ variant, theme }` to the `endpoint` in the `data-vpk-video-export` island with its `token` as `X-VPK-Render-Key`, then polls the returned `statusUrl`. The file on disk ships an empty island; a local exporter fills it in the copy it serves. The exporter is per story (EU26’s is `artifacts/vpk-html/eu26-animation-explained/_video/`).

## Document actions

Share offers Download HTML over HTTP(S). Generate MP4 downloads the Video render using the configured exporter or the file embedded with `videoFile`. Omit unavailable actions. Click or tap Share to toggle its menu. Arrow keys navigate the menu and Escape closes it. Gist publishing is an agent action requested via `vpk-html --publish`. The builder ignores legacy `notes` fields and includes no reader-note storage or sync.

Pointer/touch Share entry uses 180ms opacity and `.97` scale from the trigger edge (bottom right on desktop, top right compact); exit uses 120ms and the same `--vpk-ui-out`. Reversals continue from the visible state. Moving the pointer over or away from Share leaves the menu state unchanged. Menu access changes immediately with open/close; keyboard entry and exit have no transition, and reduced pointer motion uses opacity only for 120ms.

Print builds one figure still per step from `__vpkStoryPlayer.snapshots('print')` on `beforeprint`. Download fetches the file as served and blanks a filled `data-vpk-video-export` island. The vertical ticks remain centred independently of the Share menu.
