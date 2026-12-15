# Butter List cover rehearsal

## Reference and composition

The cover follows the `chapter` and `contents` specimens in `taste/notion-work/index.html`. Equal 1px rules at 10% ink frame the project label. The centered question uses 64/64px Geist Sans at −.046em. Ruled chapter headings use Geist Sans at 400 16/24px. Index links and decimal folios use Inter 420 at 15/20px with 6px vertical padding for 32px rows. At 760px wide or narrower the question uses 42/48px. Short desktop Slides windows use 48/48px to fit the complete index above the thumbnails.

“Before you let go” contains lift, Esc, direction, parents and hover. “After the drop” contains drop and undo. Four equal tiles sit below the two-line question. The description follows the tiles, then the ruled index closes the cover. Each chapter plays its own Before and After recording (`recordings/`, from `record.mjs` and `compose.mjs`) in the figure, and the first chapter links the full Loom. Each quotation and attribution sits below its paragraph.

The grid button beneath the vertical ticks opens the same groups and decimal numbers in a floating index. The panel fits its contents and shares the notch preview shadow. It grows leftward from the centre of its right edge. The fade and scale run together for 180ms on open and 120ms on close. Keyboard navigation and reduced motion show the settled state immediately.

The story embeds Geist Sans and Geist Mono. A 12px quotation mark marks each quotation, in the same icon column as the key points. Text and links appear immediately. Hover underline applies only to a fine pointer. Focus and reduced-motion feedback are immediate.

## Local motion inventory

The diagrams share one seamless 16-second period. Only one operation moves at a time. Shape motion uses the kit’s authored `--ease-in-out`. Highlighting and line drawing use `--ease-out`. Timings below are seconds within that period. Translations are SVG units.

| Drawing | Sequence |
| --- | --- |
| Drag | Lift from 0.4 to 0.8 to `(0,−24)`. Travel to `(72,−60)` at 1.6. Drop to `(72,−36)` at 2.0. Hold through 2.6. Return to rest at 3.6. Neighbors move to `(−36,18)` from 1.2 to 2.0, hold through 2.6 and return at 3.6. |
| Hover | Cursor moves from `(21,13)` to `(−3,−2)` from 4.4 to 5.2, holds through 6.6 and returns at 7.6. Highlight opacity rises from .15 to 1 between 4.8 and 5.6, holds through 6.6 and returns at 7.6. |
| Nest | Lift from rest to `(−12,−46)` between 8.4 and 9.2, land at 10.0 and hold. Draw the 171-unit branch between 9.2 and 10.0, hold through 10.6 and reset at 11.6. |
| Undo | Command presses 12 units from 12.4 to 12.8, holds through 13.2 and releases at 13.6. Z follows from 12.56 to 12.96, holds through 13.36 and releases at 13.76. All poses rest through 16.0. |

The existing IntersectionObserver pauses the whole grid offscreen. Reduced motion shows landed shapes, a cursor at the highlighted target and the completed branch. There is no illustration pause control.

Pointer and touch activation open the native recording dialog with opacity and scale `.97 → 1` over `--vpk-dur-chapter` (240ms). Pointer close uses `--vpk-dur-fast` (140ms). Both directions use `--vpk-ui-out`. Keyboard activation and Escape are immediate, with no transform or opacity animation. Reduced motion also makes every dialog action immediate. Native close, focus restoration and media pause happen immediately for every input. CSS discrete display/overlay transitions retain the pointer exit presentation. Reopening cancels an interrupted exit without applying a stale close event.

Slide-arrow glyphs press to `.97` over `--vpk-dur-press` (100ms) and release over `--vpk-dur-release` (140ms). Hit regions stay fixed.

## Evidence

- [The cover behavior suite](cover.behavior.test.mjs) drives the reference typography, four Page/Slides links, keyboard ownership, chapter continuity, dialog input timings, rapid reopen, exact loop endpoints, offscreen pause and reduced stills.
- Full viewport captures show [1440×900](../../../../output/agent-browser/butter-cover/viewport-1440.png), [1110×1100](../../../../output/agent-browser/butter-cover/viewport-1110.png), [390×844](../../../../output/agent-browser/butter-cover/viewport-390.png) and [320×568](../../../../output/agent-browser/butter-cover/viewport-320.png). Full opening crops use `cover-*.png` in the same directory. The complete desktop index and all four drawings fit in the first 900px viewport.
- Intended-size reference specimens show the [heading](../../../../output/agent-browser/butter-cover/reference-chapter.png) and [index](../../../../output/agent-browser/butter-cover/reference-contents.png). Loop captures show the [first pose](../../../../output/agent-browser/butter-cover/motion-first.png), [drag travel](../../../../output/agent-browser/butter-cover/motion-drag-travel.png) and [last pose](../../../../output/agent-browser/butter-cover/motion-last.png). The same poses were inspected at 10% playback.
- Browser coverage uses headless Playwright. Phone sizes and coarse input are emulated. No physical touch device was available.
