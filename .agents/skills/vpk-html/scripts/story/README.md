# Story kit

The one vpk-html layout: an anchored story the reader reads as Page, Slides, X Threads or Video inside one offline document. Import it; never copy its files. The contract for each mode is [story modes](../../references/story-modes.md); the paper look is [paper system](../../references/paper-system.md). The first document built on it is `artifacts/vpk-html/eu26-animation-explained/`.

## Files

| File | Owns |
| --- | --- |
| `build-story.mjs` | `buildStory()`, the one entry point: base document, shell, CSS and runtime, written atomically |
| `story-shell.mjs` | `renderStoryShell()`: reading bar, mode buttons, document actions, `#story-hero`, reading column, Notes panel, Publish dialog, Video panel; `STORY_MODES`, `DOCUMENT_ACTIONS`, `jsonIsland` |
| `story-base.css` | page base the layout was tuned on (element defaults, `.page`, skip link), after the shared VPK CSS |
| `story-layout.css`, `story-layout.js` | anchored reading layout, the four modes, scroll following, keyboard, print; no figure dependency |
| `story-timeline.css`, `story-timeline.js` | the chapter rail, Slides carousel, Video ruler and Frames gallery (`window.mountStoryTimeline`) |
| `timeline-motion.mjs` | chapter grid, nearest tick, proximity wave and bounded spring; acceptance in `marks-reference.md` |
| `story-player.css`, `story-player.js` | the figure player: one clock for figure, timeline and layout (`window.__vpkStoryPlayer`) |
| `video-view.js` | coded Video preview; only Generate video calls a local exporter (`window.__vpkVideoPreview`) |
| `story-actions.css`, `story-actions.js` | document actions: Notes, Export to PDF (print stills), Download, Publish to Gist; host detection |
| `story-figures.mjs`, `story-figures.js`, `story-figures.css` | step figures: one drawing per step, read from inline SVG or a library asset file, shown for the player’s time |
| `story-figure-points.js` | live step figures: mounts the shared chart runtime (`../chart-runtime.mjs`) on each flat drawing and keeps only the shown one live |

## Build a story

```js
import { buildStory } from '../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs';

await buildStory({
	output: path.resolve(dir, '../<slug>.html'),        // absolute; replaced atomically, so the live file is never partial
	title, description, eyebrow,
	steps,                                              // [{ id, title, description, body, time, seconds?, href?, source?, code?, notes?, figure? }]
	hero: `<!-- vpk-anatomy-hero:start id="<id>" src="_figures/<id>.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="<id>" -->`, // or step figures, never both
	heroLabel,                                          // accessible name of #story-hero
	player: { figure: '<id>', states, duration, playbackRate, variants, loop: { from, label } }, // optional
	controls, appearance,                               // slot overrides; default to the player’s mounts
	sourcesHref, sourcesLabel, readingHint, skipLabel, keywords, lang,
	css,                                                // document CSS: figure shading, tokens; before the layout CSS
	scripts,                                            // extra runtime: strings or { attributes, code }, after the kit’s
	audit: true,                                        // anatomy hero audit; a failure throws and writes nothing
});
```

`time` is the figure’s authored position, not necessarily a clock second; `seconds` sets the displayed time. `notes` is the step’s speaker notes, shown only in the Notes panel. `code` is a block from `../code/highlight.mjs`. Every visible string uses typographic apostrophes.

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

`story-figures.js` answers the player: `vpk:figure-seek` shows the drawing of the last step whose `time` is at or before the seek time, and a chapter jump cross-fades the two drawings by the player’s blend `progress`. Scrolling, scrubbing, thumbnails, Slides, X Threads, Video and print all seek exact times, so each lands on one settled drawing; reduced motion never blends. The default reading hint counts steps and figures. Examples: `assets/examples/support-automation-review/` (five charts) and `assets/examples/page-read-path/` (four diagrams, two illustrations); `scripts/story/story-figures.browser.test.mjs` drives both through every mode.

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

The layout API is `root.story` (also `window.__vpkStory`): `getState()`, `setMode(id)`, `select(index)`, `follow()`, `suspendFollowing(reason)`, `reflect(index, time, { scroll, previewIndex, playing })`. It emits `vpk:story-frame` `{ index, time, reason, mode }` for its own scroll and navigation (the player seeks on it), `vpk:story-step` `{ index, mode }` whenever the current step changes by any path, the player’s `reflect` included (the Notes panel follows it; nothing seeks on it), `vpk:story-mode` and `vpk:story-ready`; the player emits `vpk:story-player-state`. Scrolling seeks an exact pose; navigation may blend. Text changes instantly at each chapter boundary, never with a transition.

## Timeline

All views share distance-based tick scaling: the active mark starts at the normal size and it and its neighbours grow toward a 32px peak as the pointer approaches, then return on leave. Normal marks sit on a uniform grid independent of chapter timing; the orange indicator colours an existing tick. Strokes stay one pixel and share a fixed right anchor. Ticks share a 20px gap in both orientations and shrink together on short viewports. Reduced motion keeps normal lengths and the active colour.

Page and X Threads use one fixed right-edge rail with Play and Frames; hover and focus reveal one chapter thumbnail and name. Slides replaces the ruler and Frames with a centred carousel of chapter thumbnails: hover previews, click or Enter selects, arrows step (`story-layout.js` owns the page arrows). Video moves the same timeline into a horizontal ruler with intermediate marks, five-second stamps, an elapsed/total readout and a time-based playhead outside the magnetic field. There is one native range input; the unused control set is `hidden` and `inert`. Frames opens the full chapter gallery with Previous, Replay and Next; Escape restores focus before the panel goes inert; a touch swipe never commits a card.

`timeline-motion.mjs` uses a 20px engagement zone and 26px approach range from the inspected reference, the Awake spring response, and VPK’s `resolveMagneticAxisOffset` from `components/ui-custom/hooks/magnetic-proximity-model.ts`, inlined by the builder. The kit is therefore repo-only.

## Video

Entering Video, playing and seeking never request a render or load an MP4. Generate video, its status and its download link are `hidden` and `inert` unless the export island names an `endpoint`; then Generate video posts `{ variant, theme }` to the `endpoint` in the `data-vpk-video-export` island with its `token` as `X-VPK-Render-Key`, then polls the returned `statusUrl`. The file on disk ships an empty island; a local exporter fills it in the copy it serves. The exporter is per story (EU26’s is `artifacts/vpk-html/eu26-animation-explained/_video/`).

## Document actions

The rail’s tools group carries Notes, Export to PDF, Download and Publish to Gist with no host wrapper. Download appears only over http(s) and Publish only when a VPK host answers `GET /api/vpk-html/notes?page=<page>` for a document served at `/api/vpk-html/<page>`; until then both are `hidden` and `inert`, and a `file://` document makes no request. Reader notes always live in `localStorage` (`vpk-html:notes:<page or path>`, `{ text, revision, synced }`, shared by every tab of the document in that browser) and sync through `PUT /api/vpk-html/notes` under a host. The PUT body is `{ notes, revision }`; the host keeps the highest revision and answers `{ stored, notes, revision }` with what it holds, and `GET` answers `{ notes, revision }` (a pre-revision entry reads as revision 0). The client follows nine rules; `hostRevision` is the highest revision the host has reported on this page:

1. **Edit.** An input sets the draft to the box’s text at `max(draft, storage, hostRevision) + 1`, unsynced.
2. **Send.** A PUT carries the draft’s own text and revision, and only a draft above `hostRevision` is sent, so a draft is never renumbered without an edit (5a excepted).
3. **Acknowledged.** An answer holding exactly the save marks the draft synced if it is still that save, and never overwrites a storage entry with a higher revision (another tab’s newer edit).
4. **Superseded.** Any other answer leaves the draft unsynced in the box and unsent, and the status says the host has newer notes; the next edit takes a revision above the host’s.
5. **Load.** One snapshot of storage at load decides the GET answer: (a) text typed before the answer is renumbered above the host if needed and sent; (b) an unsynced snapshot above the host is sent as it is, even with the host’s text; (c) an unsynced snapshot at or below the host is synced when the text matches and superseded when it does not; (d) otherwise the box shows the host’s text, synced at its revision.
6. **Leaving.** `pagehide` sends an unsynced draft as a keepalive PUT; its higher revision keeps a save still in flight from replacing it.
7. **Coming back.** A `pageshow` from the back/forward cache sends an unsynced draft again.
8. **Honest status.** A status claims a save in this browser only when storage holds the draft, and “Saved to VPK and this browser” only after rule 3 with no newer edit waiting.
9. **Nothing to send.** A flush (blur, closing the panel) with a synced draft shows where it is saved.

Tabs do not update each other’s box live. Print builds one figure still per step from `__vpkStoryPlayer.snapshots('print')` on `beforeprint`. Download fetches the file as served and blanks a filled `data-vpk-video-export` island. The stack’s height is measured into `--story-tools-block`, so the rail always starts 24px below it.
