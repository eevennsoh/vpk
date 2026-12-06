# Diagrams

Owner of the diagram and chart asset grammar for [SKILL.md](../SKILL.md): focal emphasis, token map, series encoding, anti-patterns and regeneration. Load when you edit a diagram asset, adapt one into an inline step figure, or draw a new diagram as inline SVG. Choosing an asset for a step is [CHEATSHEET](../CHEATSHEET.md); chart motion and interaction are [charts](charts.md).

Contents: [Use a diagram as a step figure](#use-a-diagram-as-a-step-figure) · [One focal element per diagram](#one-focal-element-per-diagram) · [Token map and series encoding](#token-map-and-series-encoding) · [Anti-patterns](#anti-patterns) · [Regenerate through the library refresh](#regenerate-through-the-library-refresh)

vpk-html ships 61 standalone SVG diagram and chart primitives at `assets/diagrams/*.html`. They are data-shape diagrams in one figure language: grayscale, token-only, flat, precise and typography-led. The 52 charts (gallery sections 5 to 9) carry the flat chart look with one amber focal mark, owned by [charts](charts.md); the rules below are for the nine diagrams of section 4. For object, assembly and mechanism drawings, use [illustrations](illustrations.md) and `assets/illustrations/`. Read [SVG style](svg-style.md) before drawing or modifying any SVG.

## Use a diagram as a step figure

Each diagram file is a complete standalone HTML page whose first `<svg>` after `<body>` is the drawing. A step takes it whole with `figure: { asset: 'diagrams/<type>.html' }`, or fills its `{{placeholders}}` with `replace`. When the material’s numbers or labels differ from the asset’s, copy that `<svg>…</svg>` into the step as an inline figure and redraw it: move the marks to the material’s values, rewrite every label, keep the viewBox, tokens, Geist Mono labels and the one focal mark, and give the root an `aria-label` that says what the drawing shows ([authoring detail § Step figures](authoring-detail.md#step-figures-assets-or-inline-svg)).

In a story the drawing is a still: its SMIL, reveal classes, tooltip points and focus stops come off, so everything the reader needs must be visible at rest. Before drawing, ask: would a well-written step body teach the reader less than this diagram? If no, give the step no new figure.

## One focal element per diagram

Every ordinary diagram gets one darkest-ink focal element:

| Element | Paint | Stroke width |
|---|---|---|
| The focal stroke or fill | `var(--focal)` | `2` |
| Everything else | `--ill-*`, `--rule*`, `--muted-text` or `--subtlest-text` | 1-2 |

If more than one node feels important, the diagram is doing too much. Split it or demote the supporting nodes. `build.mjs --check-focal --strict` counts `var(--focal)` in ordinary SVGs and fails when a diagram exceeds the configured threshold.

## Token map and series encoding

| Role | Token |
|---|---|
| Paper / SVG background | `--paper` |
| Default ink | `--ink` |
| Focal node/path | `--focal` |
| Primary linework | `--ill-line` |
| Secondary label | `--ill-ink50` |
| Guide / axis | `--ill-guide` |
| Dashed guide | `--ill-guide-dashed` |
| Frame | `--ill-frame` |
| Primary fill | `--ill-fill`, `--ill-tone2` |
| Alternate fill | `--ill-fill-alt`, `--ill-tone1` |
| Deep fill / construction tone | `--ill-tone3`, `--ill-hatch` |
| Heatmap intensity | `--heat0` through `--heat4` |

Labels, chart numbers, figure identifiers, and technical callouts inside SVGs use Geist Mono at 11-13px when possible. Smaller labels are allowed only when the diagram geometry demands it.

Do not use color to distinguish series: the encodings are in [svg style § Separate series by tone, dash and marker](svg-style.md#separate-series-by-tone-dash-and-marker-never-hue). Put the focal series on top and draw it with stroke-width 2. For bars, combine fill tone and a small marker or direct label. For lines, combine stroke tone, dash pattern, and point marker. For heatmap-like intensity charts, use the warm mauve ramp `--heat0` through `--heat4`. A chart instead follows [charts § The chart look](charts.md#the-chart-look-readable-first-grey-tones-and-one-accent): no dash or marker codes.

## Anti-patterns

| Anti-pattern | Symptom | Fix |
|---|---|---|
| Two focal elements | Multiple `--focal` nodes compete | Pick one, demote the rest |
| Hue series | Lines differ only by color | Use tone, dash, and marker |
| Mystery axis | Units or time anchors missing | Label the axis or remove it |
| Overlapping nodes | Semantic overlap is unclear | Move nodes apart or split the diagram |
| Decorative chart | It repeats the paragraph | Delete it |
| Caption echo | Caption restates the title | State the insight |

## Regenerate through the library refresh

The committed diagrams are maintained in place. For shared CSS/font/token/runtime refreshes, use (unsandboxed):

```bash
node .agents/skills/vpk-html/scripts/build.mjs --refresh-library
```

After editing an asset, check it on its own (on a story the focal gate adds up every step’s drawing, [quality gates](quality-gates.md#which-gates-mean-something-on-a-story)):

```bash
node .agents/skills/vpk-html/scripts/build.mjs --check-focal .agents/skills/vpk-html/assets/diagrams/<type>.html --strict
```
