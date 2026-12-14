# 005 — Keep the selected chapter through the Video handoff

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** High
- **Category** Continuity and interruption
- **Estimated scope** The Butter narrated adapter, standalone builder and local behavior tests in `artifacts/vpk-html/butter-list-drag/narrated/`.

## Problem

On the existing local Butter file, select the third chapter. The state is index 2 and time 24. Choose Video. The selected chapter is now 0 and the time is 0. Return to Page and the first chapter is selected. The behavior is specific to the file and bypasses the shared reading contract. The listener in `narrated/player.mjs:103–112` contains this code.

```js
app.addEventListener("vpk:story-mode",()=>{
	player.pause()
	fit()
	if(theater()){
		transportOrder()
		player.seek(0)
	}
})
```

In `player.mjs:41–56`, a layout with a hidden stage and zero width can also replace the frame source. Its `if(compact!==narrow)` updates the srcdoc despite a hidden stage. The standalone builder imports opening but lacks the new `openingFonts`. The playback scene itself remains the same film.

## Target

Keep a reader’s selected chapter and time as they move between Page, Slides and Video. Opening Video from the actual cover starts at zero. The first frame of Video should match the selected chapter. Do not autoplay narration on a mode switch or change the independent before/after loops, their paused and scrubbed positions, or the exported movie. Clearing an in-flight transition must not pause it forever. The final chapter must return to the same place on Page and in Slides. Use the same two local font faces for the cover of the standalone narrated story.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. In `narrated/player.mjs` use the current player state and `vpk:story-mode` event, including `detail.previousMode` and `previousScrollY`, to test whether the reader was on the actual cover. Follow the cover adapter in `../_figures/slides.mjs`. The incoming Video player should be paused at the selected story time, or zero if entering from the cover. Release a paused navigation tween with an exact seek. Do not reset on leave. No moving the ticker or in-flight rail preview. Preserve the existing syncing code, chapter boundaries at 0, 14, 24 and 32s, total 39s and all frame artwork. Honor active system reduced motion and explicit playback.
2. In `fit`, avoid zero-size iframe work while the stage is hidden. Only change responsive composition if the actual rendered size requires it. Preserve the correct crop and pose immediately after a breakpoint or rotation. Ensure the same clip continues in Page and Slides without layout flashes or running behind the cover. Verify that all four progress controls remain interruptible, pause, scrub and resume on revisiting. Prefer the existing observer and frame loop to new timers. 
3. Import the cover’s `openingFonts` in the standalone builder and share its embedded fonts in its css, as in `../_figures/build.mjs`. Avoid writing to historical experiments and recordings. If the full self-contained Stageshow source needs packaging, keep it as a distinct self-contained HTML media document with the exact original colors, authorship and text. Do not edit the kit checker or exempt its color rules. Only keep media packaging changes when measured to improve byte size or runtime work without breaking file://, native scrubbing or compatibility. It is fine to report an unchanged pre-existing checker limitation.
4. Add a small behavior test for preservation of the reader position from cover and all four chapters. Test each mode from keyboard and pointer, a rapid change during a jump, live reduced motion, visibility, primary and narrow layouts and seek/play/audio synchronization at 17s. Report actual resize / iframe results. Keep tests deterministic and preserve the user’s existing HTML filenames.

## Boundaries

Only `narrated/player.mjs`, `narrated/chapters.js` if required, the related checks and an independent focused test. The cover owner is editing _figures. The shared and gallery executors are editing .agents. Do not edit their files or third party libraries. Do not regenerate a movie or touch the HyperFrames project or the original Loom. Coordinate builds with the cover owner. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Build a local preview from the existing `node artifacts/vpk-html/butter-list-drag/_figures/build.mjs` and, separately, the `narrated/player.mjs` builder in this isolated checkout. Verify the same four paths against each other. Page 2 → Slides 2 → Page 2 → Video 2 at 24s → Page 2, and Page 3 → Video 3 at 32s are required. Use zero-based indices. Verify Video from cover starts at time zero, playback changes the selected chapter and audio stops on mode change. Check that `narrated/butter-stageshow.mp4` is unchanged.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
