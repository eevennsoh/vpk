# 003 — Unify motion values and remove accidental movement

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** High
- **Category** Performance and accessibility
- **Estimated scope** Kit shared.mjs, chart-runtime.mjs, chart-css.mjs, docnav.mjs, inject-enhancements.mjs, motion-tokens.mjs and relevant tests under .agents/skills/vpk-html/scripts.

## Problem

The all-descendant rule in `shared.mjs:363–367` generates a 200ms transition even where transition-property defaults to all. Chart and zoom positions become late in reduced motion. Keyboard docnav animates scrolling and focuses sections for longer than controls need. `chart-runtime.mjs:48–54` writes and then remeasures every pointer tick. `inject-enhancements.mjs:479–507,726–728` schedules zoomable discovery for tooltip changes.

```css
transition-duration: 200ms !important;
```

```js
targets[next].scrollIntoView({ block: 'start', behavior: 'smooth' });
tooltip.style.left = left + "px";
tooltip.style.top = top + "px";
const box = tooltip.getBoundingClientRect();
```

The interpolated strings in the sources represent indentation as escaped tabs.

## Target

One shared token map for the interaction roles listed below, with no animation on keyboard actions or direct manipulation. On reduced motion keep immediate controls and restrained opacity changes that help reveal content. Explanatory drawings have a separate timescale. Preserve sizing, fixed chart tooltip residue correction and existing spring physics.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. First create .agents/skills/vpk-html/scripts/motion-tokens.mjs exporting MOTION_TOKENS, a flat object keyed by full CSS variable names with string CSS values. Include the values from this plan’s Repo conventions, current chart and stagger parameters, current --ease-out and --ease-in-out and --vpk-enter-y/blur from pushThemeAliases. Add --vpk-dur-hover:100ms and --vpk-dur-panel:200ms only if consumed. Preserve the old instructional values. Consume this map once in shared.mjs where the current tokens are hardcoded. Tell the team when available. Use exactly the specified names, including --vpk-ui-out and --vpk-ui-move. Existing story-specific spring and tip constants should be documented from the owning files, not silently replaced.
2. Fix the accidental reduced-motion cascade at its source without a blanket nonzero duration on every descendant. Eliminate scale/translation for reduced-motion interactions, retain immediate keyboard focus/selection and stable hit boxes with 100ms/140ms press/release for deliberate pressable glyphs and 100ms colors for repeated pointer hover, no ungated hover motion. Honor design decisions already made for chart draw/grow timing, settled print, marketing motion and one-shot entrances. Only animate precisely scoped properties.
3. In docnav.mjs make navigation immediate for keyboard, reduced motion and user scroll. Retain direct predictable movement on pointer controls, avoid 420/560ms dimming and filters, keep text from moving and make progress retarget correctly. Check focus, positional feedback and keyboard shortcuts don't override controls. In inject-enhancements.mjs review zoom and lightbox open/close (200ms enter at .97 plus opacity, 140ms exit, only when it adds context, no keyboard travel) and avoid unrelated scans from high-frequency changes. No changes to stable overlay placement or document focus while the lightbox is closed.
4. Chart tooltips should remain pixel-correct when following the pointer at both edges in normal and reduced motion. Read geometry before writes, avoid forced after-write layout on every pointermove. Exercise deferred images, chart interaction and hidden/inert/print states. Respect 10px pointer gap, 8px edge, rendering under transformed roots, resizes, and focus. Only retain optimizations if proven.
5. Add regression coverage of key behaviors (especially direct arrow key selection and reduced motion chart tracking) under existing test owners. Report exact parameters and any unchanged exceptions, tests and performance evidence to me.

## Boundaries

Only this plan’s script files and test owners, no edits to gallery, foundations, story/, generated output or vendor sources. Do not run --refresh-library yourself, I coordinate the final build. Preserve existing surfaces and all other work. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Run node --test .agents/skills/vpk-html/scripts/{build.test.js,inject-enhancements.test.mjs,runtime/frame-loop.test.mjs}. For browser proofs use isolated fixtures in ignored output or a scoped sample of the builder. Record normal and reduced motion at desktop/mobile. Prove a tooltip stays near the pointer as it moves, the keyboard jumps settle instantly and no unintended dimming remains.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
