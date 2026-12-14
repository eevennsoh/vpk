# 004 — Make motion inspectable in Foundations

- **Status** Done
- **Commit** `b355cec69` plus the existing uncommitted vpk-html work
- **Severity** High
- **Category** Cohesion, explanation and state indication
- **Estimated scope** The landing, documentation and tests at .agents/skills/vpk-html/scripts/foundation-gallery.mjs, foundation-gallery.css, foundations.mjs, build-index.mjs, landing-links.test.js and .agents/skills/vpk-html/design.md.

## Problem

The gallery toggles large groups in one frame. The Effects tab has an unlabeled 640ms demonstration. It does not explain what the visible interaction actually uses. The records for effects, shared CSS and story variables do not show how they combine.

```js
// scripts/foundation-gallery.mjs:110
document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
// scripts/foundation-gallery.mjs:165
root.querySelector('.fd-model').dataset.mode = button.dataset.example;
```

`foundation-gallery.css:58–59,134–137` animates only the chevron while the surrounding panel switches instantly.

## Target

Generate a Motion reference from the same token values that ship in the kit. Give Motion its own top-level tab in Foundations, alongside Color, Typography, Shape and space, Effects and Components. It must be obvious and usable at 320px and 1440px. Preserve sections, links, theme placement, clipboard fallback and search. Make it possible to see and compare the exact values on an actual button/menu/transition illustration. Keep a restrained, compact paper aesthetic.

## Repo conventions to follow

Paths below refer to the VPK checkout. The kit is `.agents/skills/vpk-html`. Use tabs in JS, plain CSS, ES modules and no external runtime dependencies. Keep the document offline and regenerate through its existing builder. Respect `design.md`, the print layer and the shared frame loop. Use the kit’s motion vocabulary. The UI exit and entrance curve `--vpk-ui-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. For in-place changes `--vpk-ui-move` is `cubic-bezier(0.77, 0, 0.175, 1)`. `--vpk-dur-fast` is 140ms, `--vpk-dur-slide-out` is 120ms, `--vpk-dur-pop` is 150ms, `--vpk-dur-menu` is 180ms, `--vpk-dur-switch` is 200ms and `--vpk-dur-chapter` is 240ms. `--vpk-dur-press` is 100ms and `--vpk-dur-release` is 140ms. Use only the roles needed. Keep the existing `--ease-out` and `--ease-in-out` for authored artwork.

## Steps

1. In foundations.mjs and design.md document the shared motion contract from scripts/motion-tokens.mjs, including the exact CSS name, curve or duration, distance/scale, purpose, owner, input and reduced-motion response. Include the story and asset ramps, gallery and cover, and rail spring dynamics (stiffness 260, damping 22, mass .55, 20px engagement + 26px approach, .05s cap, 1/240s slices, 32px peak) and indicate which are dynamic. Keep chart draw 640ms, grow 520ms, pulse 900ms, illustrative entrance and all other motion values separate from UI timing. Reuse data: tables in design.md and the gallery should be generated together, include named recipe rows for the actual components. Clearly distinguish animation times from dwell timers and media duration. Use an on-demand, labelled Motion sampler with a speed control for 1× and quarter speed, simple replay and a timed path or state specimen. Make waves and transitions meaningful. No timers running on load, stale animations, automatic attention loops, or disconnected copied numeric values.
2. In foundation-gallery.mjs and CSS, unify pointer state for tabs, compact Contents, disclosures, mode specimen and swatch copy feedback. Move only the active tab underline from its last displayed geometry (200ms in-place, avoid diagonal travel across wrapped rows), settle instantly with keys. Give the incoming panel a restrained 4px, 150ms ease-out reveal with opacity, no delayed display or interference with focus, no re-animation on selecting the same item. Retarget interrupted states. Use one measured 180ms transition for compact Contents if safe, 120ms on close. Keep long filter/reading tables still and update chevron and summary state immediately with keys. Change the Components mode demonstration by moving its internal graphic elements, preserving the outer height. Use 200ms in-place transform and opacity; support fast reversals. Keep status confirmation clear for copy. Scope movement to pointer gestures, omit spatial motion in reduced motion, use instant focus, keys, filtering and responsive resize. Any hover animation needs (hover: hover) and (pointer: fine).
3. Add browser and unit coverage for focus, reduced motion, cancellation, controls and generated value parity. Follow landing-links.test.js and the existing renderFoundations and mountFoundations split. A separate helper is fine to keep the modules small. Preserve the offline one-file gallery. Do not recolor or redesign the gallery.
4. Support a direct link to Motion via the stand-alone gallery URL with a fragment. Keep fragment navigation immediate. Link from the existing vpk-html paragraph in the repo-level DESIGN.md and bring references/paper-system.md's tooltip example in line with the active runtime. Record the cover's Inter / Source Serif 4 pairing as a specific example alongside the shared Geist styles. The new chapter picker has a separate opening recipe, with the primary checkout's chapter-specific custom properties. Describe those values when present in the story stylesheet. Keep documentation at the owners so that unrelated stories need no Butter dependencies.

## Boundaries

Limit changes to the given paths and dedicated small test/helpers. Use the registry provided by the shared executor. Keep every generated section synchronized with its reference. Do not import new framework dependencies, hardcode arbitrary timing alternatives or change Story interactions here. Use the current checkout with its existing uncommitted changes as the baseline. If the cited excerpt has drifted, pause the affected edit and report it for a revised plan. Leave all unrelated changes intact. No commits or publishing.

## Verification

Run node .agents/skills/vpk-html/scripts/foundations.mjs --write then node .agents/skills/vpk-html/scripts/build.mjs --refresh-library in the isolated checkout once token scripts are available. With VPK_HTML_BROWSER=1, run node --test .agents/skills/vpk-html/scripts/landing-links.test.js. Confirm all panels and opened tables fit 320px and 390px. Exercise all motion specimens, reduced motion and rapid input changes with keyboard, pointer and touch. Confirm every value in the Motion tab is also present in the Markdown.

Inspect the settled state and the first, middle and last frames at 10% playback. Repeat with rapid reversals and keyboard activation, then enable reduced motion and check that movement stops without losing state feedback. Test coarse input on an actual touch device if available and disclose any emulation. Run `pnpm run check` in the integrated worktree. A passing implementation has stable hit regions, no stale presentations, and no overflow at 320, 390, 1110 and 1440px.
