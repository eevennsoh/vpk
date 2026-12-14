# 001 — Make the cover a chapter index

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** High
- **Category** Spatial consistency and explanation
- **Estimated scope** Butter’s opening, slide adapter and recording dialog in artifacts/vpk-html/butter-list-drag/_figures plus a focused interaction check.

## Problem

The user asked for the heading and index specimens from taste/notion-work/index.html. The existing cover at `opening.mjs:64–81` mounts the bento after the description with no index. `opening.css:62–74` runs several competing loops. The fourth and fifth user-facing actions must remain distinct from chapter selection. Relevant code:

```js
opening.append(intro)
opening.insertAdjacentHTML("beforeend",markup)
intro.querySelector(".story-start")?.remove()
```

`slides.mjs:87–99` also handles keyboard navigation outside the shared layout. `build.mjs:25–36` calls `dialog.showModal()` and `dialog.close()` without a visual handoff.

## Target

Use the two referenced specimens as the cover’s design, with original Butter copy. Frame the serif project label in two equal 1px rules at 10% ink. Set a centered two-line question in the spirit of “Reorder or nest?” in regular 64/64px Inter at −.046em, responsive below desktop. Use 16/24px Source Serif 4 weight 460 for the ruled index titles. Two logical groups of two links each, titles matched to the actual sections with right-aligned decimal folios 1.1, 1.2, 2.1, 2.2, 15/20px Inter 420, 1px rules, 6px row insets. Use the locally licensed faces from taste/notion-work/fonts, embed with their license notices. Keep the four equal existing illustrations legible and integrated with the index. Preserve the chapter count, source links, Kbd and recording. Use a single intentional visual rhythm. Avoid a redundant opening CTA, filler labels and extra panels.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. In the opening and slides adapter, derive entries from story.steps, handle Page and Slides selection with the kit API and move keyboard focus sensibly. Preserve cover selection, the separate chapter loops, narration and the MP4. Do not intercept arrows belonging to an index link or other control. For keyboard activation use story.select(index,{animate:false}).
2. Choreograph the original four diagrams as an ordered, looping illustration. Keep their resting silhouettes and accents. Limit simultaneous competing movement. Gate offscreen via the existing observer. Under reduced motion use a meaningful still. Keep headings, page reading text and keyboard interactions immediate. Document exact local choreography and values for the shared motion inventory. One cover entrance at most on pointer-free initial load, artwork only, if useful, 200ms ease-out from 4px/opacity 0 staggered 40ms, no fill that pins compositing.
3. For the centered recording dialog, use a 240ms ease-out entry from .97 with opacity, a 140ms exit, immediate native semantics for focus and audio, no transform under reduced motion, no stale or delayed close when reopened. Use the shared --vpk duration and curve tokens above. Apply similar restraint to controls with 100/140ms feedback and .97 presses on the inside surfaces only. Keep text links stable.
4. Adapt the cover at short, wide and phone viewports. The cover belongs to the story and its Slides cover. Keep the current full-length Video track and the shorter screen recording. Avoid editing the reference canvas.

## Boundaries

Do not edit the common story runtime, the Notion canvas, gallery, third-party artwork, or any other artifact. Preserve the existing 39s Video and inline Share exports. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Build with `node artifacts/vpk-html/butter-list-drag/_figures/build.mjs`. Exercise all four cover links in Page and Slides, return to cover, inspect narrow and full-size captures and verify keyboard, reduced motion, dialog open/close and the touch targets. Inspect the two reference templates from `taste/notion-work/index.html` at their intended size.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
