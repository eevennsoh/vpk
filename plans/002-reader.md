# 002 — Make every chapter change interruptible

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** High
- **Category** Interruptibility, physicality and accessibility
- **Estimated scope** Story player, timeline, menus and reading modes in .agents/skills/vpk-html/scripts/story and browser tests.

## Problem

The input type gets lost between `story-layout.js:230–251`, `story-timeline.js:493–520` and `story-player.js:290–312`. Keyboard changes start the same 240–420ms tween as pointer jumps, including a slow initial phase. Interrupted step blends in `story-figures.js:14–36` remember the incoming index but discard the outgoing layer. Share and the previews currently lack a spatial opening or dismissal, and the tooltip hover selector applies to touch. Examples:

```js
const navigationSeconds = Math.min(0.42, Math.max(0.24, motionSeconds * 2 + Math.abs(from - player.time) / duration * 0.14));
root.addEventListener('vpk:figure-capture', event => { event.detail.state = { figure: current }; });
```

```css
transition: background-color var(--vpk-tip-exit, 100ms ease-in);
```

`story-actions.js:86–95` toggles `menu.hidden` without a transition.

## Target

Keyboard, wheel, range input and direct seeks settle immediately. For pointer jumps, the next frame starts from what was actually visible. Blend step drawings with a 200ms ease-out; preserve temporal interpolation for a continuous hero, 240ms in-place easing. Page, Slides and Video hand off a common chapter with the same player time and stable controls. Distinguish an edge-anchored Share menu from a centered presentation.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. Propagate explicit {animate:false} for action keys and keyboard button clicks through story.select, story-frame, player.select and timeline actions. Keep normal programmatic API tests and pointer jumps working. Branch on origin, not on hover capability alone. Preserve focus-visible and never animate keyboard traversal or recentering. Stabilize interruptible crossfades using a snapshot of visible layer weights. Ensure a seek or print clears the blend. Preserve intended direct chart swaps and keep pointer and keyboard accessibility.
2. For pointer mode changes, bridge the visible content in its final layout with short 150–200ms transitions on changing surfaces only. Do not fade the whole page or translate the chrome, trigger scroll, animate every frame during playback, or flash text during rapid hovers. No transitions on active scrubbing, automatic chapter updates or reduced-motion changes. For a stationary switch, a 4px in-place origin cue and opacity are sufficient. Respect hidden/inert surfaces and the visible 44px targets. Keep View this moment and deep links working.
3. In story-actions.{js,css}, animate pointer/touch Share entry with opacity and scale(.97) at the trigger edge (bottom right on desktop and top right compact) in 180ms --vpk-ui-out, exit in 120ms. Preserve the 8px bridge, keyboard menu, focus return, busy/download behavior and 180ms grace. Rapid reversals retarget. For keyboard entry/exit omit motion entirely. Reduced pointer motion uses opacity only at 120ms. No frame of stale accessibility.
4. In story-timeline.{js,css}, gate hover presentation with (hover: hover) and (pointer: fine). Keep focus-visible tips immediate and allow immediate neighbors. Use 150ms ease-out entrance and 120ms exit for trigger-anchored hover feedback. Remove ease-in from thumbnail hover and active treatment. Use 100ms subtle feedback on repeated actions. Keep direct rail geometry exact during seek, fast travel and scrub. Avoid CSS transform lag on a position already controlled by a spring. Use a distinct inner transform for the chapter preview if needed, anchored to the corresponding rail side. Keep chapter number, caption and 8:5 preview. Control feedback must use the shared vocabulary and preserve the hit area, .97 on a glyph if needed. Preserve the physical spring and reference choices in marks-reference.md.
5. Add behavioral tests exercising standard input, interruption, keyboard, touch, reduced motion, focus and a mode change. Use existing story-actions.browser.test.mjs and story-figures.browser.test.mjs. Report exact parameters to the documentation owner, including any existing timing constants you keep.

## Boundaries

Own story/* only. Do not introduce global animation loops, dark flashes, blocking timers, multiple players, or a helper library. Retain existing fast scrub, hover preview, cue, print, share, animation pause and legacy --twitter behavior. No change to painted diagrams or author-defined clip durations. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Rebuild both example build.mjs entries in .agents/skills/vpk-html/assets/examples, then run VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/story/story-actions.browser.test.mjs and the focused jump, input and interruption tests from story-figures.browser.test.mjs. Check that two or more rapid jumps never brighten the previous target to 100%, and that a key press or seek lands immediately. Test the Share hover bridge at page edges and compact widths.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
