# Diagrams

Owner of the diagram asset grammar for [SKILL.md](../SKILL.md): the flat diagram look, its hooks, the migration recipe, anti-patterns and regeneration. Load when you edit a diagram asset, adapt one into an inline step figure, or draw a new diagram as inline SVG. Choosing an asset for a step is [CHEATSHEET](../CHEATSHEET.md); data charts, the shared highlight and the runtime are [charts](charts.md).

Contents: [Use a diagram as a step figure](#use-a-diagram-as-a-step-figure) · [The diagram look](#the-diagram-look-nodes-connectors-and-one-accent) · [Migrate a diagram to the flat look](#migrate-a-diagram-to-the-flat-look) · [Anti-patterns](#anti-patterns) · [Regenerate through the library refresh](#regenerate-through-the-library-refresh)

vpk-html ships 61 standalone SVG diagram and chart primitives at `assets/diagrams/*.html`, all in one figure language: token-only, flat, precise and typography-led. The 52 charts (gallery sections 5 to 9) are data charts, owned by [charts](charts.md). The nine diagrams of gallery section 4 are node-and-connector drawings in the same flat look, with the few allowances below that a diagram needs and a data chart does not. For object, assembly and mechanism drawings, use [illustrations](illustrations.md) and `assets/illustrations/`. Read [SVG style](svg-style.md) before drawing or modifying any SVG.

## Use a diagram as a step figure

Each diagram file is a complete standalone HTML page whose first `<svg>` after `<body>` is the drawing. A step takes it whole with `figure: { asset: 'diagrams/<type>.html' }`, or fills its `{{placeholders}}` with `replace`. When the material’s labels differ from the asset’s, copy that `<svg>…</svg>` into the step as an inline figure and redraw it: rewrite every label, keep the viewBox, tokens, Geist Mono labels and the one focal role, and give the root an `aria-label` that says what the drawing shows ([authoring detail § Step figures](authoring-detail.md#step-figures-assets-or-inline-svg)).

In a story the drawing has no motion (its SMIL and reveal classes come off) and keeps its points: on the visible step it answers the pointer, a tap and the keyboard as on its page, while thumbnails, print and the other steps stay stills ([story modes § Live step figures](story-modes.md#live-step-figures-a-flat-chart-answers-like-its-page)). Everything the reader needs must still be visible at rest; a tooltip only ever adds detail. Before drawing, ask: would a well-written step body teach the reader less than this diagram? If no, give the step no new figure.

## The diagram look: nodes, connectors and one accent

A reader should, in a few seconds, name the kind of diagram, follow it in the right order and find the one thing it wants them to notice. Everything in [charts § The chart look](charts.md#the-chart-look-readable-first-grey-tones-and-one-accent) holds (white and lightest-tone faces, part-edge hairlines, Geist Mono, one amber focal role, direct labels, a takeaway caption, the shared highlight); this table adds what a diagram needs. `EDGE` is the part edge, `var(--ill-edge)`.

| Element | Rule | Hooks and values |
|---|---|---|
| Root | The chart root plus one attribute that turns on the diagram allowances; without it a flat root is a data chart and the check rejects arrowheads, marker dots and dashed lines | `class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" data-vpk-diagram`, viewBox about 720 wide so the drawing fills the figure as the charts do |
| Node (step, state, component, item) | A face with one primary label a reader can read at 1280 px, and at most one short secondary line; keep a shape whose convention means something (decision diamond, start and end pill, UML state, a dot on a plane) | `<g data-vpk-point aria-label data-tooltip>` around a `data-vpk-face` (`--paper`, or `--ill-tone1` for a second node kind, `stroke="EDGE" stroke-width="var(--stroke-rule)"`, rects `rx="3"`, a pill `rx` = half its height) and its label; a label drawn on the face carries `data-vpk-label`, 12 px `--ill-line`; a secondary line is 11 px `--ill-ink50` on a `--paper` face and `--ill-line` on a tone face, where `--ill-ink50` falls under 7:1 |
| Focal | One role in the accent: the node the diagram is about and, where it helps, the path through it; never dark ink, never `--focal` | `fill="var(--ill-accent)"` with `data-vpk-focal="<role>"` on the face, its connectors and heads; a label on the accent face `fill="var(--ill-accent-ink)" font-weight="var(--weight-medium)"` with the same role; a label beside a focal dot stays `--ill-line` at weight 500 (accent ink beside the mark would vanish on dark paper) |
| Connector | A directed stroke, orthogonal elbows or straight runs; a curve only where the convention has one (a state machine’s return arc) | `<polyline\|path data-vpk-line fill="none" stroke="EDGE" stroke-width="var(--stroke-connector)" stroke-linejoin="round" stroke-linecap="round">`, ending where its head begins; on the focal path `stroke="var(--ill-accent)" stroke-width="var(--stroke-focus)"` with `data-vpk-focal` |
| Arrowhead | The one head a flat diagram draws: a small filled triangle in its connector’s colour, drawn as geometry (no `<marker>`, whose `context-stroke` and orientation differ between Chromium, Safari and Firefox), tip on the target’s edge; only where the layout does not already give the direction (a tree reads top-down without heads) | `<polygon data-vpk-arrowhead points="tip base+n base−n" fill="EDGE">`, 8 long and 7 wide, the base 8 units back along the last segment’s direction (on a curve, its end tangent); focal: `fill="var(--ill-accent)"` with `data-vpk-focal`; the check allows three points within 12 units, no stroke |
| Start and end markers | A UML start is a filled dot, an end a ring around a filled dot | `<circle data-vpk-terminal r="6" fill="EDGE">`; the end’s ring a `--paper` circle with `stroke="EDGE" stroke-width="var(--stroke-connector)"` around a `data-vpk-terminal` dot of r 4; the check allows r ≤ 7 |
| Second connector meaning | One dash, once per diagram (a return or response path, an asynchronous call, an exception), named by a direct label on the connector. It is not the series dash code the chart look forbids: a chart’s dashes tell five equal series apart and need a legend, while a diagram’s one dash marks one different kind of connector and is labelled where it runs | `stroke-dasharray="4 3"` on its `data-vpk-line`; the check allows one pattern per diagram and none in a data chart |
| Container (lane, layer, quadrant region, group) | Quiet: white or the lightest tone with a hairline and a direct label (horizontal, top left, never rotated), never competing with its nodes; a container is the focal role only when the diagram is about it | in the first `aria-hidden="true"` group, so it passes the pointer to the nodes; `--ill-tone1` or `--paper`, `stroke="EDGE" stroke-width="var(--stroke-rule)"`; one outer rect plus divider lines for adjoining lanes; label 12 px `--ill-line` (`--ill-ink50` on `--ill-tone1` is under 7:1) |
| Labels on connectors and axes | Direct, beside the run, never over a divider or a node | 11 px `--ill-line` in an `aria-hidden="true"` group after the marks; axis words 11 px `--ill-ink50` |
| Legend | None: each meaning goes onto the marks as a direct label, or is dropped when the diagram reads without it | — |
| Connector as a point | Only when the connector carries information of its own that no node says (a protocol, a branch condition worth explaining, a transition’s trigger); a branch whose direct label (“Yes”) says it all is not a point | `<g data-vpk-point aria-label data-tooltip>` around its `data-vpk-line` and head; the runtime adds the 14 px hit stroke and a hit area, and the highlight paints line and head amber with the ink casing and edge |
| Highlight and tooltip | The shared highlight: the pointed, focused or tapped node turns amber with a 2.5 ink edge, which the resting amber focal does not have, its `data-vpk-label` text takes the accent ink, nothing else changes; the tooltip says what the label does not (what happens at this step, what triggers this transition) | `data-tooltip="<label> · <what it adds>"`; points in reading order, so Tab and the arrow keys follow the flow |
| Words | The demo twin’s headline states the finding or answer; the caption is a bold takeaway, one sentence on how to read the diagram (direction, what the accent marks), then the source; no authoring advice on the page | `<figcaption><strong>…</strong> …<span class="source-label" …>Source: …</span></figcaption>` |

Each of the nine shows its kind of diagram drawn this way; when you adapt one or draw a new one of the same kind, keep what its row says:

| Diagram | What the drawing needs beyond the table |
|---|---|
| `flowchart` | Start and end pills, steps as rects, the decision a diamond; branches leave the diamond’s side corners as elbows labelled “Yes” and “No”, which are not points because the label says it all |
| `swimlane` | One outer rect with divider lines for the lanes, each lane named top left; the request runs as solid connectors that are points (their protocol is information), the response is the one dash |
| `quadrant` | A plane with its two midlines and the four region names in its corners; items are dots, each a point, with their label beside the dot; the focal region may take `--ill-tone1` behind the dots |
| `venn` | Overlapping sets cannot be opaque faces over each other: draw each region (A only, both, B only) as its own `data-vpk-face` path cut from the circle arcs between the two intersections, so every edge lies on an outline, one point per region, and the set circles as `fill="none"` EDGE outlines in an `aria-hidden` group on top, each set named just outside its circle; the focal region takes the accent |
| `timeline` | A time axis across the frame: one EDGE line with ticks; each milestone is a dot on the axis and a card (a node with its name and one short secondary line) hung from it by a plain EDGE leader at 1 (no head: the axis gives the order), the cards alternating above and below so five fill the frame, the year on the opposite side of the axis from its card; the dot and its card are one point; the focal milestone in the accent |
| `layer-stack` | Stacked bands are nodes that alternate `--ill-tone1` and `--paper` like stacked parts, the focal layer in the accent, the name at the left and its contents in one column; the request and response arrows down and up the side are connectors, the response the one dashed meaning, each named by a direct label |
| `state-machine` | Start and end markers with `data-vpk-terminal`; states are rounded rects; transitions are connectors whose triggers are their direct labels (points when the tooltip adds the guard or effect); the main path runs left to right with the focal state raised above the others so the drawing fills the frame; the reset or timeout return arc is a curved `data-vpk-line` with the one dash, drawn below the states as a symmetric cubic (both control points at the same depth, apex midway), a short straight stub out of the source mirroring the head’s run into the target, ending at its head’s base with its last control point straight behind the tip, so the head sits on the end tangent |
| `architecture` | Components are nodes, the flow left to right; the protocol links (HTTPS, SSR, read, query) are connectors and points, a fan-out an elbow from the node’s top or bottom edge; keep the `App Server` label (`scripts/story/story-figures.test.mjs` reads it) |
| `tree` | Parent-child links are orthogonal elbows without heads, siblings sharing one bus line; a focal sub-tree is one role across its root node and child links, the leaves below it staying white |

`check-html` enforces the mechanical half (`scripts/check-html-figures.test.mjs`): everything listed under the chart look, plus, under a `data-vpk-diagram` flat root only, `data-vpk-arrowhead` polygons and `data-vpk-terminal` circles filled EDGE or the focal accent within their size limits, and every dashed `data-vpk-line` sharing one pattern. Under a data chart root the same hooks and any dashed `data-vpk-line` fail; an unhooked filled head or dot fails as a dark face. The browser test (`scripts/figures/charts.browser.test.mjs`) discovers every flat root, diagrams included, and checks the highlight, that arrowheads and face labels follow it, the tooltip at the pointer and keyboard order; for a diagram it checks that the tooltip says more than the label instead of holding a number. For the nine diagrams and `chord-diagram` it also holds the AAA checks below.

### AAA

The flat diagrams, like every flat chart, are measured against WCAG 2.2 AAA, and the browser test keeps them there: every label in the drawing at 7:1 in both themes (4.5:1 from 24 px), every point a 44 px target or as much as its neighbours leave at 1280 and 390 px, and at 390 and 320 px a named, focusable scroll region with a hint, the focal in view on load and no sideways page scroll; the pointed cue (ink edge or casing) is checked on every flat chart. Two failures are the tokens’, not the drawings’: a resting amber connector (`tree`’s focal links) is 1.97:1 on white (1.4.11), because `--ill-accent` is. While a figure scrolls on a phone its smallest label stays at 11 px (charts.md § Narrow screens).

## Migrate a diagram to the flat look

All nine section 4 diagrams carry this look; follow these steps to redraw one or to add a diagram page. Worked examples: `assets/diagrams/flowchart.html` (nodes, a decision, branches, placeholders), `swimlane.html` (lanes, connectors as points, the dashed response), `quadrant.html` (a plane, regions, dots with side labels, twelve placeholders), `venn.html` (regions cut from circle arcs under outlines), `state-machine.html` (start and end markers, the curved dashed return arc) and `tree.html` (headless elbows, a focal sub-tree, nine placeholders). Everything a migration needs is in the diagram’s own two files; the shared stylesheet, runtime, check and tests stay untouched.

1. **Files and page.** A diagram owns `assets/diagrams/<slug>.html` and its twin `assets/demos/demo-diagram-<slug>.html`. Replace the asset’s `<main>` region with box-plot’s structure: eyebrow, `<h1>`, the `DATA START` comment, `<figure class="chart-figure">` holding the `<svg>` and a `<figcaption>`. In both files the page CSS (from `/* vpk-shared:end */` to `/* vpk-algebrica-v2:start */`) becomes `box-plot.html`’s, byte for byte: copy that range over. Do not paste the chart runtime; the library refresh adds it to every page with a `data-vpk-chart` root (step 8).
2. **Root.** `<svg id="<slug>-…" class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" data-vpk-diagram role="group" aria-label="<what it shows>" viewBox="0 0 720 …" fill="none" xmlns="http://www.w3.org/2000/svg">`. Drop the full-size canvas rects, the `<defs>` markers and patterns, `opacity`, rotated text, the legend and every `--focal`, `--ink`, `--muted-text`, `--subtle*`, `--surface-sunken` and `--rule*` paint.
3. **Marks, in reading order.** First an `aria-hidden="true"` group with the containers, their labels and the connectors that are not points; then the nodes and point connectors interleaved in the order a reader follows them (keyboard order is DOM order); last an `aria-hidden="true"` group with connector and axis labels. Values per the table above; a generator script beside your screenshots that computes heads from the last segment keeps the geometry exact.
4. **Sizes.** At 1280 px the figure is 1080 px wide, so a 720-unit viewBox draws 1.5× (12 px labels read at 18 px). Size each node for its longest label as written, placeholder included: Geist Mono is about 0.6 em per character, so 12 px text needs 7.2 units a character plus 16 units of padding.
5. **Words.** `<h1>` states the finding (a placeholder asset keeps its placeholders and may build the sentence around them); the caption is `<strong>takeaway.</strong> One sentence on how to read it.<span class="source-label" style="display:block; margin-top:var(--space-6);">Source: …</span>`. Put any authoring advice that is still true in this file, not on the page.
6. **Placeholders.** Keep every `{{…}}` the asset has, exactly as written, and in the same element kind (a placeholder in the `<h1>` stays outside the drawing, because a story fills only the drawing and throws on any left there). Tooltips and the caption may repeat a placeholder name. Never add a new name, and never add placeholders to a diagram with real content.
7. **Twin.** Paste the asset’s `<main>` region into the twin and fill each placeholder with demo text; nothing else differs. Indent with spaces: `<figure>` at 4, `<svg>` and `<figcaption>` at 6, children at 8, two more per nested group; never a tab.
8. **Check** the asset and twin, refresh the library once (it adds the runtime and rewrites `index.html`), then run the focused browser test and look at the page at 1280 and 390 px in both themes:

   ```sh
   node .agents/skills/vpk-html/scripts/check-html.mjs .agents/skills/vpk-html/assets/diagrams/<slug>.html
   node .agents/skills/vpk-html/scripts/check-html.mjs .agents/skills/vpk-html/assets/demos/demo-diagram-<slug>.html
   node .agents/skills/vpk-html/scripts/build.mjs --refresh-library
   VPK_HTML_CHART=<slug> VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/charts.browser.test.mjs
   ```

   A story that inlines the diagram (`assets/examples/*/content.mjs`) is rebuilt with its `build.mjs`; reread its step text and change only the sentences the new drawing makes untrue.

## Anti-patterns

| Anti-pattern | Symptom | Fix |
|---|---|---|
| Two focal roles | The decision and one branch both amber | One `data-vpk-focal` role; a path joins its node’s role or stays grey |
| Dark-ink focal | `var(--focal)` or `--ill-line` fill on the node that matters | `--ill-accent` with `data-vpk-focal` |
| Legend strip | Swatches under the drawing explain the shapes | Direct labels on the marks, or nothing |
| Tiny labels | 6 to 9 px kicker text (`STEP 01`, `HANDLER`) | One 12 px label per node; drop the kicker |
| Arrow from a marker | `<marker>` heads that render differently per browser | A `data-vpk-arrowhead` polygon |
| Dash code | Three dash patterns for three kinds of link | One dashed meaning, labelled where it runs |
| Hue series | Lines differ only by colour | Direct labels |
| Mystery axis | Units or time anchors missing | Label the axis or remove it |
| Overlapping nodes | Semantic overlap is unclear | Move nodes apart, or draw the overlap as its own region (`venn`) |
| Caption echo or authoring note | “Focal rule: one darkest-ink node…” | The takeaway for the reader |

## Regenerate through the library refresh

The committed diagrams are maintained in place. For shared CSS/font/token/runtime refreshes, use (unsandboxed):

```bash
node .agents/skills/vpk-html/scripts/build.mjs --refresh-library
```

A flat diagram carries no `var(--focal)`, so the focal gate passes it trivially and `check-html` (one `data-vpk-focal` role) is what holds it to one focal; the gate still counts `--focal` in hand-drawn inline SVG ([quality gates](quality-gates.md#which-gates-mean-something-on-a-story)):

```bash
node .agents/skills/vpk-html/scripts/build.mjs --check-focal .agents/skills/vpk-html/assets/diagrams/<type>.html --strict
```
