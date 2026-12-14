# Story modes

Owner of the reading modes and the document actions: what each mode shows, what it hides, and the values the kit implements. Load when you change or test a mode, or check a mode’s capture. Writing steps that read well in every mode is [authoring detail](authoring-detail.md#write-steps-that-work-in-every-mode). Back to [SKILL.md](../SKILL.md).

Contents: [modes](#one-figure-one-clock-four-ways-to-read-it) · [live step figures](#live-step-figures-a-flat-chart-answers-like-its-page) · [kit](#the-kit) · [Carousel](#carousel-slides-page-above-a-centred-thumbnail-strip) · [Lifeline](#lifeline-x-threads-a-vertical-timeline-of-every-step) · [Theater](#theater-video-the-player-fits-one-viewport)

## One figure, one clock, four ways to read it

Page, Slides and Video are the defaults. Only an explicit `vpk-html --twitter` request enables X Threads. Run the document’s build file with `--twitter` for that request. A default build rejects `setMode('lifeline')` and leaves the reader in the current mode.

The timeline descriptions below cover the shared player. For [independent demonstrations](authoring-detail.md#what-time-means), the rail selects the section and the preview controls operate on its local time. Switching modes keeps the same section, playback position and pause state. Video mode still lets the reader choose a section.

| UI label | `data-story-mode` | Layout | Timeline |
| --- | --- | --- | --- |
| Page | `page` | [paper system](paper-system.md) § 3; scroll scrubs the figure | vertical rail, one tick per chapter |
| Slides | `carousel` | Page shrunk to one viewport, one chapter at a time, text centred from 1024px | centred bottom Carousel of chapter thumbnails |
| X Threads | `lifeline` | Lifeline vertical timeline of every step; figure pinned right from 1024px, stacked above the timeline below (the kit does not hide it) | vertical rail |
| Video | `theater` | one viewport, no scrollbars; Page’s columns from 1024px, figure and timeline only below | horizontal ruler centred at the bottom |

From 1024px every mode shares the columns of [paper system](paper-system.md) § 3; all share its rail and tooltips (§ 5). Switching modes keeps the exact player time, with one exception: entering Video when the time has run past the player’s `duration` (a hero’s `loop` keeps the clock going after it) seeks to 0, so Video always starts inside its timeline (`video-view.js`). Slides, X Threads and wide Video hide the intro header.

Every mode carries the document actions in the rail’s tools group (`story-actions.js`, `story-actions.css`). Keep one theme button fixed at the bottom right in every mode, including the Slides cover and fullscreen Video. Keep the grid button on the vertical rail only. It opens a text index. Preserve the single-chapter hover and focus preview and the Slides thumbnail strip.

On a vertical rail with multiple chapters, place the Chapters grid icon directly below the ticks. Keep the ticks centred independently. Clicking or tapping the icon opens the floating text index. Use the same headings and decimal numbers as the cover when available. Arrow keys, Home and End move focus. Enter selects the chapter. Escape or an outside click closes the index. The index and hover previews never appear together.

| Action | Does | `file://` | http(s) without a host | VPK host (`/api/vpk-html/<page>`) |
| --- | --- | --- | --- | --- |
| Download | saves the file as served (a filled Video export island is blanked), named after the file | hidden, inert | shown | shown |

At 760px and below the tools appear in a row above the modes.

| Use exactly | Avoid |
| --- | --- |
| Page, Slides, X Threads, Video (labels); `page`, `carousel`, `lifeline`, `theater` (ids) | Story mode, Deck, Twitter, Thread view, Player; the label as an id; a fifth mode |
| A mode, when the user asks for slides, a thread or a video to watch | a second document, or a [video-export](video-export.md) MP4 nobody asked for |

## Live step figures: a flat chart answers like its page

A step figure in the flat chart look (a library chart or diagram, or an inline redraw that keeps the flat root) is live on the visible step: the shared chart runtime ([charts § Wire interaction](charts.md#wire-interaction-through-the-inline-chart-runtime)) mounts on it, so pointing at a mark turns it amber with the ink edge and shows its tooltip at the pointer, a tap does the same on touch, and leaving, a tap elsewhere or Escape clears it. Nothing fades and nothing else in the story moves. Iso-kit illustrations and other inline SVG stay stills; an iso still keeps the label floor below all the same (Label size). Wiring: [kit README § Step figures](../scripts/story/README.md#step-figures).

| Where | The shown flat figure |
| --- | --- |
| Page, Slides, X Threads, Video (paused or playing) | live: hover, focus and tap highlight; when the drawing changes (scroll, a slide, the clock) the highlight clears with the drawing it was on |
| Keyboard | the figure is one Tab stop, the point focused last; Arrow keys walk its points, Home and End jump, Escape clears, Tab leaves. While a point has focus the arrows belong to the figure; anywhere else the story’s arrows change steps as before. A hidden step’s points are `tabindex="-1"` and `aria-hidden`; focus left on a departed drawing moves to the shown one’s point |
| Assistive technology | the stage is `role="group"` named after the drawing, each point a button named by its `aria-label`, its tooltip its description; a still figure’s stage stays `role="img"` |
| Label size | the shown drawing’s smallest label renders at 11 px or more at every width, as on its chart page; an iso-kit still is held the same way, by the same scroll region, opening on its accent part and that part’s label, with no Tab stop but the region’s and the stage still `role="img"`. From 1024px the figure card sits 8px clear of the rail lane and the figure column holds a 720px drawing at 11 px whole while the text keeps its 380px, the card’s inline padding giving way from 22px to 4px first, so every step fits from a 1248px window in every mode that sets text beside the figure (1280 × 720 included); narrower, and on phones, the stage scrolls the drawing sideways with the chart runtime’s own scroll region: named “<drawing>, scrolls sideways”, one more Tab stop, arrow keys scroll it, the hint above, the focal mark in view, a keyboard-reached mark brought into view, the offset reset at each step. The hint sits directly above the shown drawing; a phone stage grows to the hint plus the story’s tallest scrolling drawing at 11 px and no more (a chart’s viewBox height, an iso’s painted art plus 2 px either side, the art moved to the band’s middle), so stepping keeps one height |
| Slides thumbnails, rail thumbnails, print, video frames | stills: copies taken without `.is-active`, the hit and edge layers or a focus stop; `beforeprint` clears the highlight and print hides every tooltip; a frame rendered by seeking the paused player has no pointer, so no highlight |
| Reduced motion | unchanged: the figure snaps to each drawing; the highlight is instant |
| JavaScript off | nothing is live; the story reads exactly as a set of stills |

The tooltip only adds detail: every label and value a step needs is on the drawing at rest.

| Wrong | Right | The tell |
| --- | --- | --- |
| A second highlight or tooltip written for the story | The chart runtime mounted on the step figure | the story’s amber or tooltip differs from the chart page’s |
| Every point a Tab stop | One Tab stop per shown figure, arrows inside | Tab walks dozens of marks before the next chapter |
| The highlight caught in a thumbnail or print still | Copies without `.is-active`; print clears first | an amber mark in the Slides strip or a printed page |

## The kit

The kit lives at `.agents/skills/vpk-html/scripts/story/` and is imported, never copied; its [README](../scripts/story/README.md) is the full contract: `buildStory()` fields, step figures, the figure protocol (`vpk:figure-seek`, `vpk:figure-capture`, `vpk:figure-variant`), the layout API (`window.__vpkStory`) and the player (`window.__vpkStoryPlayer`). It is repo-only, because the timeline inlines `components/ui-custom/hooks/magnetic-proximity-model.ts` from the VPK app.

Mode ids are values, not names to search and replace: `data-vpk-layout="story"`, `layout === 'story'`, class names and APIs are not mode ids, so never run a blanket rename over kit or story code.

## Carousel (Slides): Page above a centred thumbnail strip

The Carousel replaces the tick ruler with a thumbnail strip.
From 1024px, centre the chapter against the figure page; a chapter taller than the figure scrolls inside its column.
Below 1024px, top-align the chapter under the stacked figure: `padding-block: 32px` (28px 40px at 760px and below).

CSS blocks here and in [paper system](paper-system.md) hold values only: diff them against the kit lines they cite. Never paste them; they drop the kit’s specificity and `!important` flags.

```css
/* values only; the kit's selector is body[data-vpk-layout="story"] [data-vpk-story][data-story-mode=…]; source story-layout.css:691-708 */
@media (min-width: 1024px) {
	body[data-vpk-layout="story"] { --story-slides-reserve: calc(16px + 128px + 12px); }
	[data-story-mode="carousel"] .story-layout { box-sizing: border-box; block-size: 100svh; min-block-size: 0; padding-block: calc(var(--story-top) + var(--story-figure-inset)) var(--story-slides-reserve); }
	[data-story-mode="carousel"] .story-stage { position: relative; inset-block-start: auto; block-size: 100%; }
	[data-story-mode="carousel"] .story-reading { display: flex; flex-direction: column; block-size: 100%; overflow-y: auto; scrollbar-width: thin; }
	[data-story-mode="carousel"] .story-step { min-block-size: 0; margin-block: auto; padding-block: 24px; } /* auto margins centre; a tall chapter scrolls from the top */
	:is([data-story-mode="carousel"], [data-story-mode="theater"]) .story-step-play { display: none; } /* the figure already shows the moment */
}
```

| Part (source story-timeline.css:555-641) | Value |
| --- | --- |
| Strip | fixed and centred, bottom `max(16px, env(safe-area-inset-bottom))`, `inline-size: min(var(--story-stage-width), calc(100dvw - 32px))`, `scroll-snap-type: x proximity`, 24px edge fade mask, gap 10px |
| Item | 120px wide (96px at 760px and below), thumbnail `aspect-ratio: 8 / 5`, 6px inset and 6px radius inside a 10px button |
| Idle thumbnail | Drawing at 76% opacity on the same tinted background as Page and Video. Hover, focus and selection bring the drawing to full opacity. |
| Current | `--neutral-ink` on `--neutral-selected` with a 2px `--ill-accent` image ring and `aria-current="step"` |
| Caption | 11px/16px, mono number, ellipsis. Leave 6px above, below and on each side. The current number inherits the title color. |
| Input | hover previews, click or Enter selects, arrows step; the current slide stays centred; a swipe scrolls, never selects |

| Wrong | Right | The tell |
| --- | --- | --- |
| The strip overlaps the figure page | The 156px `--story-slides-reserve` | the figure’s bottom edge hides under the thumbnails |
| A thumbnail drawn from its own frame | The chapter poster ([paper system](paper-system.md) § 3) | selecting a thumbnail jumps the figure to a different pose |

## Lifeline (X Threads): a vertical timeline of every step

Follow Lifeline’s vertical timeline (github.com/evilrabbit/lifeline, `lifeline-vertical.tsx`): a `2.5rem | 1rem | 1fr` grid, one dashed rail, a tick per step, a mono step number, and non-current steps muted. The timeline starts at step 01 with no cover title.
A mono 11px uppercase `Step | Time` row heads the grid. Each step’s time is its 15px/20px label in column 3, ink when current.
h2 22px, summary 15px/1.6 muted; “How it works” starts closed.

```css
/* values only; the kit's selector is body[data-vpk-layout="story"] [data-story-mode=…]; source story-layout.css:384-476 */
[data-story-mode="lifeline"] { --thread-grid: 2.5rem 1rem minmax(0, 1fr); --thread-rail-x: calc(2.5rem + 12px + .5rem); }
[data-story-mode="lifeline"] .story-step { display: grid; grid-template-columns: var(--thread-grid); column-gap: 12px; min-block-size: 0; padding-block: 0 40px; border: 0; opacity: .38; transition: opacity var(--vpk-tip-enter, 150ms ease-out); } /* kit reuses the tooltip enter timing (150ms ease-out-practical) */
[data-story-mode="lifeline"] .story-step:is([aria-current="step"], :hover, :focus-within) { opacity: 1; }
[data-story-mode="lifeline"] .story-step::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: var(--thread-rail-x); border-inline-start: 1px dashed var(--rule-strong); pointer-events: none; }
[data-story-mode="lifeline"] .story-step-kicker { display: contents; font-size: 0; } /* drops the "/ 12" counter */
[data-story-mode="lifeline"] .story-step-index { grid-column: 1; grid-row: 1; align-self: center; text-align: end; color: var(--muted-text); font: 500 11px/16px var(--font-mono); font-variant-numeric: tabular-nums; }
[data-story-mode="lifeline"] .story-step-kicker::after { content: ""; position: relative; z-index: 1; grid-column: 2; grid-row: 1; place-self: center; inline-size: 10px; block-size: 1px; background: var(--rule-strong); }
[data-story-mode="lifeline"] .story-step[aria-current="step"] .story-step-kicker::after { inline-size: 14px; background: var(--ink); }
```

| Wrong | Right | The tell |
| --- | --- | --- |
| Every step at full ink | Non-current steps at .38 | the current step hides in the list |
| Non-current steps below .3 | .38, full on hover and focus | the next title needs a hover to read |

## Theater (Video): the player fits one viewport

Entering, playing and seeking never render or load an MP4; only Generate video calls the local exporter.
The page never scrolls. From 1024px the chapter centres beside the figure; the timeline row centres under both columns, shifted right by half the rail reserves.
Below 1024px the reading column hides and the figure fills the viewport above the timeline.

**Keep the chapter preview card on top.** When the reader hovers over or scrubs the timeline, the entire card must remain visible and clickable above the figure. Centre the timeline with relative positioning and an inline offset. A transform on the timeline wrapper traps the card in a stacking context below the stage, even if the card itself has a high `z-index`. Verify the overlap with the “Video timeline card” browser test in `scripts/story/story-actions.browser.test.mjs`.

```css
/* values only; the kit's selector is body[data-vpk-layout="story"] [data-story-mode=…]; source story-layout.css:667-685 and 710-746 */
[data-story-mode="theater"] .story-layout { box-sizing: border-box; block-size: 100svh; padding-block: 16px 12px; display: flex; flex-direction: column; }
[data-story-mode="theater"] .story-stage { flex: 1 1 0; min-block-size: 220px; }
@media (min-width: 1024px) {
	[data-story-mode="theater"] .story-layout { display: grid; grid-template-columns: minmax(380px, .74fr) minmax(0, 1.26fr); grid-template-rows: minmax(0, 1fr) auto; padding-block: var(--story-figure-inset) 12px; --story-video-centre-shift: calc((var(--story-dock-reserve, 0px) + var(--story-rail-room, 0px)) / 2); }
	[data-story-mode="theater"] .story-reading { grid-column: 1; grid-row: 1; align-self: safe center; max-block-size: 100%; overflow-y: auto; scrollbar-width: thin; }
	[data-story-mode="theater"] .story-stage { grid-column: 2; grid-row: 1; min-block-size: 0; }
	[data-story-mode="theater"] .story-video-timeline { grid-column: 1 / -1; grid-row: 2; justify-self: center; box-sizing: border-box; inline-size: min(960px, calc(100% - 2 * var(--story-video-centre-shift))); position: relative; inset-inline-start: var(--story-video-centre-shift); }
}
```

| Part | Value |
| --- | --- |
| Ruler | 84px tall with 14px ticks, 8px intermediate ticks and 10px mono timestamps every 5 seconds. Keep elapsed and total time in the slider’s accessible value only. |
| Generate video | only when the served copy’s `data-vpk-video-export` island names an endpoint, otherwise `hidden` and `inert` with its status and download; inside the timeline row after Fullscreen; `--neutral-solid` fill, `--neutral-on-solid` text, 44px tall, 14px inline padding, its own progress label |
| Removed | title bar, chapter line, visible status line; `aria-valuetext` names time and chapter, `role="status"` is visually hidden |
| Below 880px height | step padding 12px, h2 28px, summary 15px/1.55, body 13px/1.65, code 11px/1.55, code caption hidden; every chapter fits beside the figure from 1280 × 720 |

| Wrong | Right | The tell |
| --- | --- | --- |
| A scrolling page, a title above the player, a render on Play | One viewport, no title, Generate renders | a scrollbar, a title line, network traffic on Play |
| Type shrunk until the chapter fits at 1440 × 900 | Tighten only below 880px height | body text under 13px |
