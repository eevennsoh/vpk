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

## Build a story

```js
import { buildStory } from '../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs';

await buildStory({
	output: path.resolve(dir, '../<slug>.html'),        // absolute; replaced atomically, so the live file is never partial
	title, description, eyebrow,
	steps,                                              // [{ id, title, description, body, time, seconds?, href?, source?, code?, notes? }]
	hero: `<!-- vpk-anatomy-hero:start id="<id>" src="_figures/<id>.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="<id>" -->`,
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

The base document carries the embedded Geist faces and shared tokens (`../shared.mjs`), favicons, the accent pair (`../iso/accent.mjs`) and code CSS. `buildHeroFile` fills anatomy hero regions, then the runtime pipeline (`../runtime/pipeline.mjs`) places the theme and figure runtimes; the kit runtime follows them. The body is `<body data-vpk-layout="story" data-vpk-docnav="off" data-vpk-enhancements="off">`.

## Figure protocol

Without `player`, the figure only follows scroll: listen for `vpk:story-frame` on `[data-vpk-story]`.

With `player`, the figure is the `[data-vpk-figure="<figure>"]` inside `#story-hero`; an anatomy hero also exposes `data-hero-time`. The player dispatches on it:

| Event | Detail | The figure |
| --- | --- | --- |
| `vpk:figure-seek` | `{ time, transition }` | draws the exact pose at `time`; `transition` is `{ from, progress }` while blending a chapter jump |
| `vpk:figure-capture` | `{}` | sets `detail.state` to its current pose, the `from` of the next blend |
| `vpk:figure-variant` | `{ variant }` | switches variant |

The figure dispatches `vpk:figure-resized` when its frame changes size, so thumbnails are retaken. Elements marked `data-story-snapshot-skip` stay out of thumbnails. `loop.from` starts an endless tail: past it the figure keeps its own clock beyond the last chapter until paused, and the status reads `loop.label`.

The layout API is `root.story` (also `window.__vpkStory`): `getState()`, `setMode(id)`, `select(index)`, `follow()`, `suspendFollowing(reason)`, `reflect(index, time, { scroll, previewIndex, playing })`. It emits `vpk:story-frame` `{ index, time, reason, mode }`, `vpk:story-mode` and `vpk:story-ready`; the player emits `vpk:story-player-state`. Scrolling seeks an exact pose; navigation may blend. Text changes instantly at each chapter boundary, never with a transition.

## Timeline

All views share distance-based tick scaling: the active mark starts at the normal size and it and its neighbours grow toward a 32px peak as the pointer approaches, then return on leave. Normal marks sit on a uniform grid independent of chapter timing; the orange indicator colours an existing tick. Strokes stay one pixel and share a fixed right anchor. Ticks share a 20px gap in both orientations and shrink together on short viewports. Reduced motion keeps normal lengths and the active colour.

Page and X Threads use one fixed right-edge rail with Play and Frames; hover and focus reveal one chapter thumbnail and name. Slides replaces the ruler and Frames with a centred carousel of chapter thumbnails: hover previews, click or Enter selects, arrows step (`story-layout.js` owns the page arrows). Video moves the same timeline into a horizontal ruler with intermediate marks, five-second stamps, an elapsed/total readout and a time-based playhead outside the magnetic field. There is one native range input; the unused control set is `hidden` and `inert`. Frames opens the full chapter gallery with Previous, Replay and Next; Escape restores focus before the panel goes inert; a touch swipe never commits a card.

`timeline-motion.mjs` uses a 20px engagement zone and 26px approach range from the inspected reference, the Awake spring response, and VPK’s `resolveMagneticAxisOffset` from `components/ui-custom/hooks/magnetic-proximity-model.ts`, inlined by the builder. The kit is therefore repo-only.

## Video

Entering Video, playing and seeking never request a render or load an MP4. Generate video posts `{ variant, theme }` to the `endpoint` in the `data-vpk-video-export` island with its `token` as `X-VPK-Render-Key`, then polls the returned `statusUrl`. The file on disk ships an empty island; a local exporter fills it in the copy it serves. The exporter is per story (EU26’s is `artifacts/vpk-html/eu26-animation-explained/_video/`).

## Document actions

The rail’s tools group carries Notes, Export to PDF, Download and Publish to Gist with no host wrapper. Download appears only over http(s) and Publish only when a VPK host answers `GET /api/vpk-html/notes?page=<page>` for a document served at `/api/vpk-html/<page>`; until then both are `hidden` and `inert`, and a `file://` document makes no request. Reader notes always live in `localStorage` (`vpk-html:notes:<page or path>`) and sync through `PUT /api/vpk-html/notes` under a host. Print builds one figure still per step from `__vpkStoryPlayer.snapshots('print')` on `beforeprint`. Download fetches the file as served and blanks a filled `data-vpk-video-export` island. The stack’s height is measured into `--story-tools-block`, so the rail always starts 24px below it.
