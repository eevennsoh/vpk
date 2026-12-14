# 006 — Apply the reader changes to the kit’s continuous example

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** Medium
- **Category** Consistency and end-to-end coverage
- **Estimated scope** The tracked continuous-story example in artifacts/vpk-html/eu26-animation-explained, including its local build metadata, checks and reader guidance. Preserve the art and authored motion.

## Problem

The vpk-html README names two chart/illustration examples and one continuous-motion example, Team ’26 Europe. Its README:29–36 requires rebuilding after a kit change. Its saved HTML predates the runtime changes and still ships the legacy notes, X Threads and document actions. The source uses the standard builder, but some older test fixtures assume that retired controls and timings are always present.

```js
// _figures/build-explorer.mjs
await buildStory({
	output: file,
	title: 'From Done to an endless wall.',
```

The builder also writes `contract.brief.length_target` containing “Slides, X Threads and Video”. Preserve the named reading modes requested for this kit. Continuous interpolation must be verified on this actual hero, not inferred from the step illustrations.

## Target

Use the default Page, Slides and Video story runtime for this kit reference. Keep the story’s artwork, twelve chapter timestamps, custom pose capture and all scene-specific behavior intact. Confirm that navigation from an in-flight pose is continuous, a pointer jump blends over 240ms using --vpk-ui-move, keyboard and scrubbing are immediate, reduced motion holds, and the physical ruler and hover preview work. Browser printing and the local Video integration stay functional. Preserve isolated legacy fixture coverage only when deliberate, without reintroducing retired controls for the reader.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. Inspect the supplied example, its builder and scoped tests. Preserve any user edits, including the removal of PDF actions. Build from the example’s _figures/build-explorer.mjs with no optional flag. Evaluate the result with the shared story source and distinguish genuine kit regressions from old helper assumptions. Keep all scene and camera data intact. Compare before/after signatures at meaningful settled times. Do not edit the underlying story subject.
2. Make the smallest matching updates to the descriptive metadata and related README, because the published example should describe Page, Slides and Video. Do not opt in to X Threads. Keep the local video-building contract, no real export is needed. Keep source material and links.
3. Run the example’s tests serially as described by its README. Work only on checks directly affected by the transition to the current shared reader, particularly keyboard navigation, jump timings, rail and document controls. Replace deleted-action checks with behavior for the current Share menu and native printing or use the shared kit tests where they exercise the same behavior. Keep all relevant assertions, do not dismiss a real failure or indiscriminately skip tests. Keep references to opt-in legacy fixtures out of the default UX. If a broad rewrite or a change to kit sources seems necessary, report the scope and evidence first. For a genuine kit issue, coordinate with me rather than touching the other workers’ code.
4. Report browser coverage of the actual demo in this checkout, including real 240ms pointer changes, immediate keyboard and scrub, rapid reversals, reduced motion, native print and mobile framing. Include the path to the rendered example and selected screenshots. The primary will use the official builder again with the integrated changes.

### Follow-up after the first serial run

The old fixture called a removed `window.__vpkStoryTimeline.setExpanded` method before measuring any poses. Other tests addressed an old Frames gallery, the retired elapsed label and a fourth view that the user explicitly removed from defaults. Replace only obsolete interactions and preserve real assertions on the current UI. The corresponding targets are the Page input, single chapter preview, chapter list, Slides thumbnails and Video time ruler. The Page range spans zero-based chapter positions. The Video range spans seconds. The 20-second video still plays at 1.7× model time.

- **Vertical timeline** owns only `_figures/vertical-timeline.behavior.test.mjs`. Keep geometry, pointer tracking, arrow keys, scrub continuity, focus, exact poses, inactive controls, reachability, resize and reduced-motion coverage. Map old gallery coverage to the corresponding chapter index or slide strip. Test the actual trigger, thumbnail and numbered caption. Retain one test per distinct supported behavior. Do not recreate obsolete UI in the reader.
- **Video** owns only `_figures/media-ui.behavior.test.mjs`, `_figures/video-playhead.behavior.test.mjs` and the test of the prepared local composition under `_video/`. Retain placeholder-free offline playback, active and preview time separation, Play, Replay, Pause, keyboard and pointer seeking, exact first and last labels, hidden controls and the existing stubbed exporter. Complete the local preparation step for the composition test. Do not run a real export, contact a server outside the local test fixture or change the movie.
- **Continuous scene** retains the existing scene, layout, actions, refinement and build checks. No visual changes or test-only shims. A new runtime issue should be reported to the shared owner with a concrete reproduction. Run each changed suite, then run the combined example suite serially at the end.

## Boundaries

Limit this to the vpk-html kit’s explicitly listed continuous reference and its tests. No source changes to the shared builder, gallery, other artifacts, authored animation, remote infrastructure or rendered MP4. Never post or publish. Do not delete saved reader data. All browser tests must be local and headless. Record pre-existing failures separately. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Run the builder then node .agents/skills/vpk-html/scripts/check-html.mjs artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html, --verify, and the tests listed under that example’s README as appropriate. Use the short path focused on this example in isolated W. Visually check the settled output, the live pointer and the chapter handoff. Run checks serially where clock-dependent.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
