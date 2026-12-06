# SVG style

Owner of the SVG figure grammar for [SKILL.md](../SKILL.md). Load when you draw a diagram, chart, illustration or SMIL motion.

Contents: [Paint only with figure tokens, in both themes](#paint-only-with-figure-tokens-in-both-themes) · [One focal element per figure](#one-focal-element-per-figure) · [Separate series by tone, dash and marker, never hue](#separate-series-by-tone-dash-and-marker-never-hue) · [SMIL motion](#smil-motion) · [Strokes stay numeric, 0.5 to 2.5](#strokes-stay-numeric-05-to-25) · [Figure text is Geist Mono, 11 to 13px](#figure-text-is-geist-mono-11-to-13px) · [Hatch with a local pattern, never a transform](#hatch-with-a-local-pattern-never-a-transform) · [The base pose is what prints](#the-base-pose-is-what-prints) · [Status colours mean a real state](#status-colours-mean-a-real-state) · [External asset opt-out](#external-asset-opt-out) · [check-html fails these SVGs](#check-html-fails-these-svgs)

This is the required figure grammar for generated vpk-html SVGs. It applies to diagrams, charts, and technical illustrations unless the SVG is a user-supplied external asset.

## Paint only with figure tokens, in both themes

Use tokens only. Raw hex, rgb, hsl, and named decorative colors are rejected in figure paint attributes because they cannot invert under `data-theme="dark"`.

| Figure role | Token | Faithful light value |
|---|---|---|
| Focal element | `--focal` | `#000000` |
| Primary linework | `--ill-line` | `#333333` |
| Secondary label | `--ill-ink50` | `#636363` |
| Guide / axis | `--ill-guide` | `#bababa` |
| Dashed guide | `--ill-guide-dashed` | `#d3d3d3` |
| Frame | `--ill-frame` | `#c9c9c9` |
| Primary fill | `--ill-fill` / `--ill-tone2` | `#eaeaea` |
| Alternate fill | `--ill-fill-alt` / `--ill-tone1` | `#f6f6f6` |
| Deep tone | `--ill-tone3` | `#d3d3d3` |

Allowed color values in SVG paint/style fields:

- `none`, `transparent`, `currentColor`, `inherit`
- `var(--allowed-figure-token)`
- `color-mix(in srgb, var(--allowed-figure-token) N%, transparent)`

Forbidden in SVGs:

- raw hex, rgb, rgba, hsl, hsla
- `var(--accent*)`
- `var(--link*)`
- gradients, filters, blur, glow, drop shadows

Exceptions in the iso kit (`references/illustrations.md` § 4): its flat cast shadows are plain token-filled paths (one fill on `g[data-vpk-iso-shadows]`, `color-mix(in srgb, var(--ill-line) 12%, var(--paper))`, no filter, blur, gradient or opacity), so they are figure paint, not a drop-shadow effect; and the one accent pair (`--ill-accent`, `--ill-accent-ink`) marks only the focal or active part, its motion arrow, the focal leader dot and, during the one-shot entry, the layer that is dropping (a SMIL `class` animation on the scene group switches the accent faces on and hands them back to the neutral tone map; the rest pose carries no class). Neither is a `var(--accent*)` token. Outside the iso kit the same pair paints only the one focal role of a flat-look chart or diagram (`data-vpk-chart-look="flat"`, `data-vpk-focal`) and its hover highlight ([charts](charts.md#the-chart-look-readable-first-grey-tones-and-one-accent), [diagrams](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent)); check-html rejects it in any other chart. The iso kit draws no hatching, no entry arrow and no ghost outline, and no `opacity` attribute anywhere.

Dark mode works only when figures route all paint through tokens. Raw grayscale is not an exception: the lint rejects raw `#000000`, `#333333`, `#636363`, `#bababa`, `#d3d3d3`, `#c9c9c9`, `#eaeaea`, `#f6f6f6`, and every other fixed color inside generated SVGs.

## One focal element per figure

One element may be the darkest-ink focal element:

```html
<path d="..." stroke="var(--focal)" stroke-width="2" />
```

Everything else should use `--ill-line`, `--ill-ink50`, `--ill-tone*`, or rule tokens. Use `--ill-guide`, `--ill-guide-dashed`, `--ill-frame`, `--ill-fill`, and `--ill-fill-alt` when the sampled Algebrica figure roles are more precise. If the figure needs multiple focal elements, split the figure.

A flat chart or diagram (a `data-vpk-chart` root with `data-vpk-chart-look="flat"`: every chart in gallery sections 5 to 9 and the migrated diagrams of section 4) marks its one focal role in `--ill-accent` with `data-vpk-focal` instead, and never uses `--focal`: [charts § The chart look](charts.md#the-chart-look-readable-first-grey-tones-and-one-accent), [diagrams § The diagram look](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent). The `--focal` rule here is for illustrations, hand-drawn inline figures, and the section 4 diagrams not yet migrated ([staging](diagrams.md)).

## Separate series by tone, dash and marker, never hue

| Series role | Encoding |
|---|---|
| The single focal series | Solid `--focal` |
| Supporting series | `--ill-line` / `--ill-ink50` / `--rule-strong` |
| Alternates | `stroke-dasharray="4"` or `stroke-dasharray="8 6"` |
| Markers | Circles, squares, triangles or hollow points |
| Identification | Direct labels beside each line or bar when possible |
| Heatmap or intensity | `--heat0` through `--heat4` (in a flat chart only with `data-vpk-chart-ramp="heat"` on the root) |

This table is the earlier look, kept by hand-drawn inline figures and by the section 4 diagrams not yet migrated ([staging](diagrams.md)). A flat chart tells series apart by part-edge hairlines, one accent and direct labels, never by a dash or marker code ([charts](charts.md)); a flat diagram may dash one kind of connector, once, named by a direct label, because it marks one different meaning rather than telling equal series apart ([diagrams](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent)). For animated or interactive charts, follow `references/charts.md`. Keyframe classes, transforms, CSS custom properties such as `--vpk-draw-length`, `data-*` hooks, ARIA attributes, and inline `data-vpk-chart-runtime` scripts are allowed when the SVG still renders complete without JavaScript and every paint value remains token-safe.

## SMIL motion

One contract for every SVG that uses `<animate>`, `<animateTransform>`, `<animateMotion>` or `<set>`: diagrams, charts, illustrations and figure-engine output alike.

1. The rules apply to every SVG in a document, not only illustrations.
2. Each SMIL element uses `begin="indefinite"`, or chains from one by syncbase (`begin="a1.end+0.2s"`; a `;`-list of syncbase values is also gated). Nothing autoplays on load.
3. The authored offset goes in `data-vpk-begin="80ms"`. Without it, elements are staggered by their index: 70 ms by default, overridden per figure with `data-vpk-smil-stagger="<ms>"` on the root `<svg>` (`0` is allowed).
4. Each root `<svg>` picks one mode:

   | Mode | Authored as | Starter behaviour |
   |---|---|---|
   | offset (default; diagrams, charts, v1 illustrations) | `begin="indefinite"` plus `data-vpk-begin`, or the index stagger | starts on viewport entry; before its offset an element shows its base (final) pose |
   | shared begin (iso kit) | `data-vpk-smil-stagger="0"`, the stagger baked into `keyTimes` | every animation begins together |
   | armed (opt-in) | `data-vpk-smil-arm` on the root, with shared begin | on load it pauses at t = 0 so an off-screen figure holds keyframe 0; it plays on entry |

   Use `data-vpk-smil-arm` only when every element shares one begin and the
   stagger is baked into `keyTimes`. Arming an offset-mode figure would hold
   only its offset-0 elements at their start pose.
5. Base attributes are the final pose, so static, PDF and reduced-motion renders show the assembled figure.
6. Animate `transform` only with `<animateTransform>`: `<animate attributeName="transform">` → `<animateTransform type="translate|scale|rotate|skewX|skewY">`, because Chromium ignores the first.
7. No infinite repeats (`repeatCount`/`repeatDur="indefinite"`): WCAG 2.2.2 would need a pause control. Use a finite repeat.
8. SMIL paint values (`fill`, `stroke`, `stop-color`, `color`, `flood-color`, `lighting-color` animations: every `values` item and `from`/`to`/`by`) use the grayscale figure tokens.
9. One shared `data-vpk-smil-starter` block (`<!-- vpk-smil-starter:start -->`) starts each figure once on viewport entry, does nothing under `prefers-reduced-motion: reduce`, lands every figure when reduced motion turns on, and lands on print. No other script starts, arms or strips SMIL. Runtimes control figures only through `window.vpkSmil` (`version`, `figures()`, `start(svg?)`, `land(svg?)`, `hold(t, svg?)`, `duration(svg?)`), read lazily at call time because block order is not guaranteed.
10. `buildStory()` (stories, through the same pipeline as it writes the file) and `build.mjs --refresh-library` (skill assets) normalise autoplay SMIL to the gated form and insert the starter. `check-html.mjs` enforces the static rules; `--verify` and `scripts/runtime/smil-starter.mjs --sweep` check behaviour in Chromium.
11. Prefer the `.vpk-chart-*` CSS utilities (`references/charts.md`) for single-step chart entrances; use SMIL for choreography they cannot express.

## Strokes stay numeric, 0.5 to 2.5

| Part | Value |
|---|---|
| SVG root | `fill="none"` |
| Stroke width | Numeric 0.5-2.5 |
| Usual linework | 1-2px |
| Focal stroke | 2px |
| Line caps and joins | Round when the geometry benefits from it |
| Frames | Rounded rects allowed, `rx <= 9` |
| Arrowheads | Filled triangles, not open chevrons, drawn as geometry rather than `<marker>`; a flat chart has none (a filled head fails as a dark face): a directed link ends in a 2 px leader dot, or labels give the order; a flat diagram draws a `data-vpk-arrowhead` polygon in its connector’s colour ([diagrams](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent)) |
| Construction lines | `stroke-dasharray="4"` or similar short dashes |

## Figure text is Geist Mono, 11 to 13px

Tighter diagrams may drop below 11px only when the label remains legible.

| Wrong | → Right |
|---|---|
| A Geist or system face in `<text>` | → Geist Mono |
| A secondary label in `--ill-line` | → `var(--ill-ink50)` |
| One long label overflowing a fixed box | → several `<text>` lines, or a wider node |

## Hatch with a local pattern, never a transform

| Wrong | → Right |
|---|---|
| `fill="url(#hatch)"` pointing at a gradient or another SVG | → a `<pattern id="vpk-hatch">` in the same SVG |
| `patternTransform="rotate(45)"` | → 45° diagonals baked into the tile |

`fill`/`stroke` may reference `url(#id)` only when `id` is a `<pattern>` in the same SVG (check-html: "fill references url(#x) that is not a local <pattern>"). Prefix ids `vpk-…` so `#id` never reads as a hex colour, bake the 45° diagonals into the tile, and never use `patternTransform`; the print CSS neutralises transforms, so a rotated hatch prints vertical. This applies to hand-drawn figures. The iso kit no longer hatches: its side faces are plain flat faces, a brief part with `cut` fails validation, and the audit (A15) rejects a stale `cut` face or `-hatch` pattern.

## The base pose is what prints

| Wrong | → Right |
|---|---|
| `transform="rotate(-90)"` on a vertical label | → `writing-mode` |
| `opacity="0.4"` for a muted part | → a lighter `--ill-*` token |
| A static figure placed by a `transform` attribute | → coordinates in the geometry itself |

The print stylesheet sets `transform: none` and `opacity: 1` on everything, so static figures must not rely on `transform` attributes, rotated text or `opacity < 1`: the base pose is what prints. Use `writing-mode` for vertical labels. Anatomy heroes are class-painted through `--ill-*` and `--focal` tokens; their rest pose carries no `transform` or `opacity` attribute (live code moves parts by delta from rest), and engraved face text is hidden in print.

## Status colours mean a real state

Status tokens are allowed only when the figure communicates a real semantic state: success, warning, danger, or neutral information.

| Wrong | → Right |
|---|---|
| Status tokens as chart series colours or decoration | → grayscale series per the table above |
| A human-review or approval gate in danger red | → warning yellow, unless the node means an actual failure |

## External asset opt-out

User-supplied logos, screenshots, or third-party SVGs can opt out:

```html
<svg data-vpk-external-asset aria-label="Partner logo">...</svg>
```

Use this only for externally supplied assets. Generated vpk-html diagrams and illustrations must not use the opt-out.

## check-html fails these SVGs

| `scripts/check-html.mjs` hard-fails when | Fix |
|---|---|
| fill, stroke, stop-color or style color is not token-safe | A figure token from the palette table |
| Gradients, filters or drop shadows appear | Flat token fills |
| SVG `font-family` does not resolve to Geist Mono | Geist Mono |
| Numeric `stroke-width` is outside 0.5-2.5 | A stroke within the range |
| `--accent*` or `--link*` appears inside SVG paint/style | `--focal` or an `--ill-*` token |
| `--ill-accent*` in a chart (`data-vpk-chart` root) on anything but a flat chart’s one `data-vpk-focal` role, a mid or dark face, a heat face without the ramp opt-in, or a filled, dark or dashed `data-vpk-line` in a flat chart | the chart rules in [charts](charts.md#the-chart-look-readable-first-grey-tones-and-one-accent) |
| In a flat diagram (`data-vpk-diagram`): an arrowhead that is not a small part-edge or focal-accent triangle, a marker dot over r 7 or in another colour, or two dash patterns; any of the three under a data chart root | the diagram rules in [diagrams](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent) |

The lint does not reject chart keyframes, transforms, `data-*` attributes, ARIA attributes, or inline progressive-enhancement scripts by themselves.
