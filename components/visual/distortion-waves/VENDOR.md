# distortion-waves Integration Notes

VPK imports `distortion-waves@0.1.0` with a pnpm patch rebuilt from the
latest upstream web update. [Upstream source at `2ac798ea`](https://github.com/Jakubantalik/Libraries.dev/tree/2ac798ea06b827f772afe7341a714328d9ef4fa7/packages/distortion-waves)

The package is MIT. See [LICENSE](LICENSE) and the [upstream demo](https://libraries.dev/waves).

## Web appearance update

The patch uses the ESM, CommonJS, and declaration outputs of `npm run build`
in `packages/distortion-waves` at the pinned commit. It was built with Vite
5.4.21, Rollup 4.60.1, `@vitejs/plugin-react` 4.7.0, `vite-plugin-dts` 3.9.1,
and TypeScript 5.9.3. Remove the patch when updating to an npm release that
includes `appearance`.

The DialKit panel offers Auto, Light, and Dark in its Wave section. Auto reads the
card's background, which follows the active VPK theme. Each view also has an
opaque background so the fallback crossfades whole views. Light uses deeper
palettes, softer colour and blur, and near-black sparks and edge lines. Dark
uses the brighter glow.

## How it renders

The wave pictures the element's DOM (SVG `foreignObject` snapshot) and bends
that picture in a WebGL2 canvas. Consequences for consumers:

- Views need an opaque background, or one behind the whole element.
- `overlay` is skipped by the snapshot and stays live above the canvas.
- Without WebGL2 or under reduced motion (`reducedMotion: "system"`) the
  wave becomes a crossfade, so callers need no extra reduced-motion gate.

## The Tailwind border fix lives in `capture.ts`

Upstream's snapshot writes only styles that differ from a blank-iframe
baseline. Tailwind's preflight sets `border: 0 solid` on every element, so the
picture kept `border-style: solid`, dropped the `0px` width, and drew a 3px
grey box around every element inside the lens. VPK's `DistortionWave` passes
`captureWithTailwindBorders` as the default `capture`: upstream's built-in
capture, copied, plus a `force` hook that writes the zero widths back. Delete
it and the wrapper's `capture` default once upstream compares border widths
together with their styles; until then, re-copy upstream's capture overrides
on every upgrade.

## On upgrading

`data.test.js` checks that every GUI knob still exists on upstream's
`WaveStyle` and that each range brackets the per-type defaults. Verify
rendered pixels too, not just typecheck and tests.
