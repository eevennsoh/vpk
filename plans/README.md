# VPK HTML motion review

Study of the vpk-html kit at `b355cec69` with the existing gallery, Share and Butter changes included. The project asks for the full experience, including the cover and a record of the actual motion values. The review covers the shared sources that generate the offline gallery, assets and stories, plus the Butter cover. All paths in the tables are relative to `.agents/skills/vpk-html/scripts/` unless marked Butter.

## Order of work

| Plan | Priority | Status | Depends on |
| --- | --- | --- | --- |
| [003 Shared motion and direct manipulation](003-shared.md) | High | Done | Baseline measurements |
| [002 Chapter changes, previews and Share](002-reader.md) | High | Done | 003 token names |
| [001 Ruled Butter cover and chapter links](001-cover.md) | High | Done | 002 keyboard path |
| [005 Preserve Butter’s place in Video](005-butter-playback.md) | High | Done | 001 and 002 mode events |
| [004 Gallery and Motion reference](004-gallery.md) | High | Done | 001–003 values |
| [006 Continuous example](006-continuous-example.md) | Medium | Done | 002 and 003 |

## Scope and frequency

The gallery, docnav, chart and lightbox runtimes use CSS and plain JavaScript. The gallery includes a Web Animations API demonstration. Stories share a frame loop, a seekable player, a physical ruler and CSS. The Butter recording uses its own authored timeline with stage artwork, narration and independent chapter loops. The code already distinguishes deliberate page entrances, charts and illustration animation from interface feedback. Preserve that distinction.

- Frequent keyboard, scroll, search and pointer tracking need immediate results.
- Links, disclosure summaries, controls, tabs and hover marks see repeated use and need restrained feedback.
- Share, a mode change, chapter selection, compact Contents and the recording dialog are occasional and merit a short explanation of what changed.
- First exposure to the opening, chart assembly, annotated drawings and the motion demonstrations is explanatory. They can run longer while the reader can still act.

## Opportunities

Times use the existing kit roles or the UI curves listed under Standards. Each row passed the four checks for frequency, purpose, timing and function.

| # | Location | Before | Purpose | Frequency | Motion and functional limit |
| --- | --- | --- | --- | --- | --- |
| 1 | story/story-actions.js:86–95 | Share switches hidden immediately | Spatial consistency | Occasional | Opacity and scale .97 → 1 from the trigger, 180ms out curve, 120ms exit. No delayed clicks or focus. |
| 2 | story/story-layout.js:182–190 | The dock and active surface change in one frame | Preventing a jarring change | Occasional | 150ms out curve on the changing surface only, 4px maximum travel. Keep the stage, scroll and player synchronized. |
| 3 | foundation-gallery.mjs:105–124 | Selected tab and panel jump | State indication | Repeated | Underline travels for 200ms with the in-place curve on the same line only. Incoming panel uses 150ms out with 4px of travel. Keyboard navigation is immediate. |
| 4 | foundation-gallery.mjs:99–102 | Compact navigation appears without context | Spatial consistency | Occasional | Show the relation to Contents in 180ms and dismiss in 120ms, out curve. Do not animate the entire document. |
| 5 | foundation-gallery.mjs:161–168 | The three reading layouts replace each other | Explanation | Occasional | Move the schematic pieces in 200ms with the in-place curve and a stable outer frame. Keep the controls stationary. |
| 6 | Butter _figures/build.mjs:25–36 | Film appears without a handoff | Preventing a jarring change | Occasional | 240ms entry from .97 and 140ms exit on the out curve. Preserve native dialog behavior and stop audio immediately. |

## Deliberate omissions

- `foundation-gallery.mjs:125–134` filtering. Typing is frequent and the result count must stay current.
- `build-index.mjs:384–395,508–520` gallery links. Repeated spatial effects would make the index harder to scan.
- `story/story-timeline.js:470–498` range input. A trailing tween would separate the scrubber from its gesture.
- `story/timeline-motion.mjs:18–44` magnetic rail. Preserve its specified physics and static input.
- `shared.mjs:265–302` explanatory chart growth. A bar encodes magnitude from its baseline. It is not a popup or button.

The most important intervention is eliminating lag from direct navigation. Introduce new motion only when it gives the reader context. The implementation handoff uses the four linked plans.

## Audit

| Severity | Category | Location | Finding | Target |
| --- | --- | --- | --- | --- |
| High | Purpose and frequency | story/story-layout.js:247–250, story/story-player.js:290–310 | Arrow keys use the pointer animation | Immediate semantic and visual selection |
| High | Interruptibility | story/story-figures.js:14–36 | Reversing a blend drops the current visual mix | Capture the rendered weights |
| High | Accessibility | shared.mjs:363–367, docnav.mjs:262–278 | Reduced motion adds a 200ms transition to unscoped properties and retains smooth scrolling | Explicit feedback, no travel |
| High | Timing | story/story-player.js:211,309 | 240–420ms chapter changes ease in slowly | Bounded 200ms / 240ms according to figure type |
| High | Continuity | Butter _figures/slides.mjs:65, narrated/player.mjs:103 | Switching from the third chapter opened the Slides cover or rewound Video from 24s to 0s | Read the previous scroll position while Page is still mounted. Preserve the selected time when changing view. |
| Medium | Legibility | story/story-timeline.js:325 | The 35s and 39s timestamp labels touch on the 390px Video ruler | Keep both endpoints and show only the intermediate labels that fit |
| Medium | Performance | chart-runtime.mjs:29–53, inject-enhancements.mjs:479–507,726–728 | Tooltip position writes force a geometry read and can trigger zoom discovery | Measure before placement and narrow invalidation |
| Medium | Origin | story/story-actions.js:86–101 | Share lacks a trigger origin or interruption path | Reversible feedback and immediate focus |
| Medium | Cohesion | story/story-timeline.css:502–511,596–635 | Tooltip exit curve used for thumbnail hover, including touch hover | Separate feedback from travel and limit hover to fine pointers |
| Medium | Missed opportunities | foundation-gallery.mjs:99–167 | No transition between related layouts and only a single unnamed timing demo | Anchored changes, useful interactive samples and a shared registry |

Additional opportunities are the Share menu, mode changes, compact contents and gallery state changes. These are the only new interaction groups recommended outside the requested cover.

## Standards review

| Before | After target | Why |
| --- | --- | --- |
| `story-player.js:309` keyboard transition measured at 313ms in one 1440px Chromium sample | 0ms | Rapid presses should land on the correct chapter at once. |
| `story-figures.js:33–36` interruption at 88.6% / 11.4% led to 0% / 100% next frame | Continuous layer weights | Preserve the visible blend. |
| `docnav.mjs:266` with reduced motion scrolled through 0, 106, 197, 219, 222px | Immediate location | Explicit smooth scrolling bypasses CSS. |
| `shared.mjs:366–367` reduced motion gave the tooltip a 200ms default transition | No interpolation on tracked positions | Keep marks tied to the pointer. |
| `story-timeline.css:502–511` exit easing applied on entry | 100ms rapid feedback, 150ms popover entry | Fast onset without repeated travel. |

The UI out curve is `cubic-bezier(0.23, 1, 0.32, 1)`. In-place motion uses `cubic-bezier(0.77, 0, 0.175, 1)`. The existing artwork curves and physically modelled ruler have their own roles. Reduced motion removes spatial changes while preserving state, contrast and brief opacity feedback. Pointer hover motion is for fine hover-capable devices. Keyboard actions and direct manipulation settle immediately.

**Initial verdict — Block.** The abrupt interrupted blend, keyboard lag and reduced-motion regression are direct failures. The measurements are observations of local generated HTML, not a production benchmark.

## Review of the implemented changes

| Before | After | Why |
| --- | --- | --- |
| Slides used a navigation tween after pressing an arrow key | The key selects the next drawing immediately in Chromium, Firefox and WebKit | Readers can repeat a key press without watching several blends |
| Replacing the target dropped the partially visible drawing | Thirteen successive jumps in each engine recorded zero change in any layer’s weight at the point of interruption. The weights sum to 1 within 0.000002. | A rapid reversal continues from the image on screen |
| A chapter switch reset the Butter cover or video | Page, Slides and Video keep chapter 2.1 at 24 seconds and 2.2 at 32 seconds. Starting from the cover opens Video at zero. | A view change should keep the reader’s place |
| The gallery’s section keys scrolled through intermediate positions | The first frame lands at the destination. Clicking uses the 140ms progress arc, with no section dimming. | Readers can move directly to the next section |
| A page-wide reduced-motion rule moved the tooltip for 200ms | Pointer position has no transition. Reduced motion and keyboard focus also settle chart paint immediately. | The tooltip stays with its mark |
| No transition on the shared viewer | At 10% playback the 200ms viewer changed from scale .97 to 1. A dismissal during entry kept opacity at .398124 on the first frame of the 140ms exit. | The viewer can close before its opening finishes without flashing |
| The Butter cover showed four numbered illustrations without chapter links | The ruled index links the four titles in two groups. The nine animation tracks run in sequence. Samples at 15,999ms, 16,000ms and 16,001ms are pixel-identical. | The cover shows reading order and the loop joins cleanly |
| The rail applied a transition to the preview position and could swallow its dismissal | Only the inner image and caption move on entry, over 150ms. The frame follows the ruler without delay. A 120ms exit makes the menu inert immediately. | Do not add a second motion to a spring-driven position |
| The 35 and 39 second labels ran together on phones | The ruler fits intermediate labels between the first and last timestamps with 12px clearance | The beginning and duration remain legible on compact screens |
| The keyboard could focus a still-fading chapter list | Opening by key places focus on the current chapter with a fully opaque list. The pointer retains the 300ms expansion from the trigger. | A keyboard action should not leave focus inside invisible content |

### Evidence

The chart comparison used two interleaved runs of 120 synthetic pointer updates in one local Chromium fixture at 1110 × 844. There was no network or model wait. Normal-motion layout count went from 240 to 119 per run. Under reduced motion, style recalculations fell from 363 to 123–124. The 95th percentile dispatch cost was 0.1ms and pointer-to-style time stayed near one frame. These results support doing less layout work. They do not establish lower input latency.

The Butter checks covered the two offline builds, keyboard, pointer, touch emulation and the live hosted file. The final cover pairs equal tiles with a short description and 32px ruled index rows. The grid trigger stays in a 44px target below the centred ticks. The comparison controls remain available during a drag or keyboard focus. Offscreen artwork pauses. Reduced motion stopped all nine tracks. The movie document decodes once, even when a reader seeks before decoding finishes. HTML and video downloads from the hosted Share menu matched their source bytes at 390px and 1110px.

The complete Butter walkthrough includes the video for offline sharing. At 6.39 MB it requires a file or web URL in a browser. The 1.57 MB data-URL viewer budget is smaller than the movie itself.

### Final verdict

**Pass for the reader and gallery.** The original grid icon sits directly below the vertical ruler. Clicking it opens the chapter list to its left, from a fixed lower edge. The sheet changes height from 40px to at most 352px in 300ms. The text fades over 150ms. The cover ends with the chapter index and the recording and walkthrough link are in the first chapter.

The final local run passed all 17 repository guards, typechecking, lint and 39 related suites. The kit’s default run passed 546 tests. The focused browser runs passed 48 gallery and Butter checks and 66 continuous-scene and timeline checks. All 76 motion entries matched between the gallery and Markdown. The hosted menu returned focus to Chapters after opening 2.1 at 24 seconds.

The plain hosted walkthrough passed in Chromium, Firefox and WebKit. One WebKit run with the optional Grab overlay reported an access-control error for the local Grab health probe. The chapter interactions still passed. The six motion-budget warnings on the diagram example are the existing tour and ambient illustration timings.
