# vpk-html Charts

Owner of the chart assets’ look, motion and interaction for [SKILL.md](../SKILL.md). Load when you edit a chart asset or redraw one as an inline step figure. Choosing a chart for a step is [CHEATSHEET](../CHEATSHEET.md); structural diagrams are [diagrams](diagrams.md).

In a story a chart is a step figure with no motion: the kit strips the motion classes below, so the static chart must carry every label and value. A flat chart keeps its points, and on the visible step it answers the pointer, a tap and the keyboard through the same runtime as on its page; thumbnails, print stills and every other step stay stills ([story modes § Live step figures](story-modes.md#live-step-figures-a-flat-chart-answers-like-its-page)). The motion sections apply to the assets and their demos.

## The chart look: readable first, grey tones and one accent

A chart is a flat, conventional data chart that a reader understands in a few seconds: 2D geometry and axes so values read by position, in the iso kit’s language (white and lightest-tone faces, thin grey hairlines, one amber focal mark). It is never isometric or decorative. It sits alone on the figure page in the paper look of [paper system](paper-system.md) § 4. Every chart in gallery sections 5 to 9 carries this look. The diagrams of section 4 take the same look with a few diagram-only allowances (arrowheads, start and end markers, one dashed connector meaning), owned by [diagrams](diagrams.md#the-diagram-look-nodes-connectors-and-one-accent). A chart redrawn later follows [the recipe below](#migrate-a-chart-to-the-flat-look).

| Rule | Value |
|---|---|
| One message | The headline states the takeaway; the chart shows the one comparison that supports it; nothing else on the chart |
| Values by position | A labelled value axis with units, a few `--ill-guide` grid lines at 0.5, no axis box, no tick clutter; conventional forms (a box plot looks like a box plot) |
| Labels | Direct labels before legends; the focal mark labelled with its value; no label overlaps a label or a mark at 1280 px or 390 px; Geist Mono 11–12 in `--ill-ink50` (axes) and `--ill-line` (direct labels); every label reads at 7:1 against what is under it (WCAG 1.4.6), so a label on a tone1 face is `--ill-line` (`--ill-ink50` there is 6.9:1 in light and 5.7:1 in dark) and a label on a tone2 face is `--focal` (`--ill-line` there is 6.8:1 in dark, `--focal` 8.2:1). On the heat ramp the ink follows the step, the same in both themes: `--ill-line` or `--focal` on heat0, `--focal` on heat1, `--inverse-text` on heat2 to heat4 (`check-html` holds a label on a cell to it, `RAMP_LABEL_INK`); the ramp keeps its steps out of the mid band where no ink reaches 7:1 (quality-gates.md § Flat chart AAA) |
| Faces | Data marks `--ill-tone1` (areas) or `--surface-raised` (dots); never a mid or dark grey; two series by the lightest two tones, dash, marker shape or direct labels |
| Lines and links | A series, link or arc is a stroke (`data-vpk-line`, `fill="none"`): non-focal ones the part edge at `stroke-width="var(--stroke-connector)"`, round joins; the focal one `--ill-accent` at 2; each named by a direct label at its end, so five grey lines stay tellable apart by position and label, never by a darker grey or a dash code |
| Stacked and nested parts | Parts are told apart by 1 px part-edge boundaries and direct labels; faces cycle tone1 → white (`--paper`) → tone2 in stack or reading order, skipping the focal part (accent), and a part takes the first of the three that no neighbour already has, so neighbours never share a tone. A part too small for its label (narrower than the text plus 8 px, or under 16 px tall) is labelled outside with a leader, or folded into “Other” |
| Intensity | The value is the tone: `--heat0` to `--heat4` on faces only with `data-vpk-chart-ramp="heat"` on the root; two quiet steps, one wide jump, then three strong steps (light `#f0f1f2` `#b7b9be` · `#505258` `#3b3d42` `#1e1f21`, dark `#2b2b2e` `#3d3f43` · `#a9abaf` `#bfc1c4` `#e2e3e4`), so the cells worth reading stand apart from the quiet ground and every label reaches 7:1; each cell (`data-vpk-cell`) carries the part edge at 0.5; the legend is the five ramp swatches each labelled with its range; the focal cell or region is an `--ill-accent` outline (`fill="none"`, 1.5) plus its label, never a cell repainted amber, because amber would read as a sixth ramp step and hide the focal’s own value |
| Lines | Mark outlines are the iso kit’s part edge: `var(--ill-edge)`, `stroke-width="var(--stroke-rule)"`; grid and axis quieter in `--ill-guide`; a median or mean rule may take `--ill-line` at 1–1.5 |
| Focal | The one focal mark or series in `--ill-accent`, anything drawn on it in `--ill-accent-ink`, each carrying `data-vpk-focal="<role>"` with one role per chart; a chart with no focal has no accent |
| Shapes | Rectangles `rx="3"`; a leader ends in a 2 px `--ill-line` dot on the mark |
| Root | `class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat"` (plus `data-vpk-chart-ramp="heat"` for intensity); the shared stylesheet declares the accent pair on it and owns the highlight |
| Caption | A short bold lead-in, one sentence on how to read the chart, then the source |

| Wrong | → Right |
|---|---|
| A cumulative line, mean rule and three callouts over a histogram | → the bars and the mean; the headline names the one comparison |
| A mid or dark grey box, bar or dot for the focal (`--ill-tone3`, `--focal`) | → `--ill-accent` with `data-vpk-focal`, everything else `--ill-tone1` or white |
| Accent on two roles at rest (the focal bar and a second callout) | → one `data-vpk-focal` role; anything else in grey |
| A hex fill, gradient, filter or drop shadow | → tokens only (check-html rejects them) |
| Legend toggles to tell series apart | → direct labels; toggles only when the chart cannot be read without them |
| Five series in five greys, or a dash code to tell them apart | → five part-edge hairlines, one accent, each labelled at its end |
| Stacked parts in tone1, tone2 and tone3, or a fourth tone for a fourth part | → tone1, white and tone2 alternating; the boundary and the label do the rest |
| The focal heat cell or region filled amber | → an accent outline and a label; the cell keeps its ramp tone |
| A heat ramp in a chart whose root does not say `data-vpk-chart-ramp="heat"` | → the opt-in, or lightest-tone faces |
| An isometric or decorative chart | → flat; illustrations are for structure, not data |

`check-html` enforces the mechanical half (`scripts/check-html-figures.test.mjs`): in a chart (a `data-vpk-chart` root) `--ill-accent`, as fill or stroke, paints only `data-vpk-focal` elements of a flat chart, all with one role; a flat chart’s faces (rect, circle above r 2.5, ellipse, polygon, path) are `--paper`, `--surface-raised`, `--ill-tone1`, `--ill-tone2` or the accent, plus `--heat0` to `--heat4` under `data-vpk-chart-ramp="heat"`, where no face is filled with the accent and every `data-vpk-cell` has a stroke; a `data-vpk-line` is never filled, never dashed and never stroked in `--focal`, `--ink` or `--ill-line`; `data-vpk-arrowhead` and `data-vpk-terminal` fail in a data chart (they are a flat diagram’s, under a `data-vpk-diagram` root).

## Render the static chart first

| Condition | → Required result |
|---|---|
| JavaScript disabled | → the full figure, data marks, direct labels, caption and fallback legend are visible |
| Reduced motion or print | → motion classes snap to the final state immediately |
| Tooltip or legend script fails | → nothing is lost: both are progressive enhancement only |
| Any external script, stylesheet, image or font | → none: artifacts stay single-file and offline |

## Animate with the shared chart utilities

Shared chart CSS (the look, animations, hit areas, scroll region, tooltip and legend) comes from `scripts/chart-css.mjs`; `scripts/shared.mjs` places it in `styles.css` and every asset page.

| Utility | Effect | Use on |
|---|---|---|
| `.vpk-chart-draw` | Stroke draw-in: sets `stroke-dasharray` and `stroke-dashoffset`, then animates the offset to `0` | Lines and paths; set `--vpk-draw-length` on the mark to a path/polyline length estimate |
| `.vpk-chart-grow` | Grow-in with `transform: scaleY`, `transform-box: fill-box`, `transform-origin: center bottom` | Bars and areas |
| `.vpk-chart-reveal` | Point or label reveal | Dots, markers, callouts and direct labels |
| `.vpk-chart-focal-pulse` | Short emphasis pulse | The single focal value, never a whole series |
| `style="--vpk-stagger-index: N;"` | Staggers any of the above | Any animated mark |

Reduced motion forces draw/grow/reveal/pulse utilities to their final visible state. Do not write chart-specific keyframes unless the shared vocabulary cannot express the behavior.

Prefer these utilities. SMIL is allowed for motion they can’t express, under `svg-style.md` § SMIL motion; no shipped chart uses it.

## Wire interaction through the inline chart runtime

Use the inline `data-vpk-chart-runtime` pattern from `scripts/chart-runtime.mjs` (its CSS is in `scripts/chart-css.mjs`). It is dependency-free and inline, and every chart gets the same behaviour from it: no per-chart script. A page mounts every `[data-vpk-chart]` root as it loads; `window.vpkChartRuntime.mount(svg, { roving })` mounts one more root (a story’s step figure) and returns `{ refresh, clear, tabbable }`, where `roving: true` makes the chart one Tab stop, the point focused last, and `scroll: { figure, frame }` (a story’s stage) lets several drawings share one scroll region (§ Narrow screens): the handle’s `least()` and `scroll(on)`. `window.vpkChartRuntime.still(svg, { scroll: { figure, frame, focal } })` gives a story’s still drawing (an iso illustration) only that pair, aimed at `focal`, with no points, layers or Tab stop. Worked flat-look scaffolds: `assets/diagrams/box-plot.html` (faces in grouped points), `line-chart.html` (lines), `stacked-area.html` (stacked parts) and `calendar-heatmap.html` (ramp cells). No flat chart needs legend toggles; the hook stays for a chart that cannot be read without hiding a series.

| Element | Attributes | Runtime behavior |
|---|---|---|
| SVG root | `data-vpk-chart` (`data-vpk-chart-look="flat"` for the chart look, `data-vpk-chart-ramp="heat"` for intensity) | Scopes the runtime |
| Series group and each interactive point | `data-series="<id>"` | Groups marks for legend toggles |
| Focusable data point | `data-vpk-point`, `aria-label`, `data-tooltip` (label and exact value) | Adds `tabindex="0"` and `role="button"` when absent; Arrow keys move between points, Home and End jump to the first and last, Escape clears |
| Mark hooks (flat look) | on the point or its children: `data-vpk-face` (a filled mark), `data-vpk-line` (a stroke: series, link, arc), `data-vpk-cell` (a ramp cell) | Tell the highlight how to paint the mark; a point with none of them is a face |
| Pass-through | everything in the drawing that is not a point, inside one, holding one, or the hit layer: label groups, axes, grid, bands, focal outlines | The shared stylesheet sets `pointer-events: none` on them, so a label, band or outline drawn over a mark or a hit area never takes the pointer from it (an aria-hidden band face in `band-chart` cut its points’ targets to 15 px); never write the attribute per chart |
| Hit stroke | runtime-added `data-vpk-hit` copy of each `data-vpk-line` inside a `<g data-vpk-point>` | 14 px wide and invisible, so pointing within 7 px of a thin line points at its series |
| Hit area | runtime-built `<g data-vpk-hit-layer aria-hidden="true">`, the svg’s first child, holding one invisible `<path data-vpk-hit-area>` per point | WCAG 2.5.5: once the entry motion settles, each cell of a grid a twelfth of 44 px goes to the point whose marks are nearest, out to 44 px from them across and down (a square reach: a round one leaves a mark boxed in on two sides a quarter disc that cannot hold the square), so every point has a 44 px square to point at or as much as its neighbours leave; two hit areas never overlap. Under every mark, so a mark always keeps the pointer; rebuilt when the drawing’s scale changes by a tenth. Never draw hit areas by hand, and never widen a mark to make a target |
| Casing | runtime-added `data-vpk-casing` copy just under each `data-vpk-line` and `data-vpk-cell` | Invisible at rest; when its point is active it shows as a 4.5 px `--ill-line` stroke, 1 px of ink either side of the accent stroke |
| Edge layer | runtime-built `<g data-vpk-edge-layer aria-hidden="true">`, the svg’s last child, empty at rest | While a point is active it holds copies of that point’s cue (a face’s or arrowhead’s ink edge, a line’s or cell’s casing and accent stroke) in the mark’s own geometry and stroke width, never filled and never taking the pointer, so where marks touch (chord arcs, treemap and marimekko cells, stacked areas, sunburst rings) a mark drawn later never covers half of the ink edge. DOM order, tab order and hit testing are unchanged |
| Highlight | runtime-set `.is-active` on the point | Pointer enter, focus or a touch tap shows the tooltip and marks the point; leaving, blur, Escape or a tap elsewhere restores the rest state. In a flat chart only that point changes: a face or arrowhead takes the `--ill-accent` fill and a 2.5 `--ill-line` ink edge, a line the 2.5 accent stroke (never a fill) over its ink casing, a ramp cell a 2.5 accent outline over its casing and its unchanged tone. The ink is the pointed cue: the resting focal is amber with no ink (an EDGE hairline or none), so the pointed mark is told from the focal by its outline, not by colour alone, in both themes, and a pointed part beside the focal part stays a separate part. Every other mark, the resting focal included, stays as it is; nothing changes opacity. The focus ring is a 2 px `--focus-ring` outline |
| Scroll region | runtime-set on the `.chart-figure` when it is narrower than its chart (§ Narrow screens) | `role="region"`, `tabindex="0"`, `aria-label="<chart’s aria-label>, scrolls sideways"`, `data-vpk-scroll="start\|middle\|end"`, a 2 px `--focus-ring` outline on focus, and a hint above the drawing |
| Legend button | `data-vpk-legend-toggle data-series="<id>" aria-pressed="true"` | Toggling dims the matching series with `.is-muted` |
| Tooltip | `role="tooltip"`, `.vpk-chart-tooltip`, appended to `<body>` | Token-styled; appears on hover, focus or tap only. With a pointer its near corner sits 10 px below and right of the pointer and follows it, flipping left or up at the viewport edge and never covering the pointer; with keyboard focus it sits 10 px above the mark (below when there is no room). A measured correction undoes any transformed ancestor, so it holds in an iframe and after scrolling |

Keep direct labels in the SVG whenever they read better than a legend. Use legend toggles for series visibility, not as the only way to identify series. With JavaScript off the chart is complete: every value the headline needs is a direct label, the rest are in the axes.

### Narrow screens

The page CSS gives the chart `min-width: 560px`, so below about 600 px of screen the figure scrolls sideways inside itself and the page never does. The runtime then raises that minimum per chart so its smallest label never renders under 11 px: it takes the smallest label’s font size times its own transforms, in viewBox units, and sets the svg’s `min-width` to viewBox width × 11 ÷ that size (720 for a 720-unit viewBox with 11-unit labels, 640 for a 640 one, 660 for `tree` and `venn` with 12-unit labels). At 1280 px the svg is 1080 px wide, above every chart’s minimum, so nothing changes there. A fit would put a 12-unit label at 6.5 px on a 390 px screen, so no flat chart fits a phone and all of them scroll. The runtime makes the scrolling figure a named region that takes focus (arrow keys scroll it), shows “← Scroll sideways for more →” above the drawing in 12 px mono, dropping the arrow for the side already reached, and on load makes the least scroll that brings every focal mark into view with up to 24 px to spare (with no focal, the whole drawing when it fits). The caption and hint stay put while the drawing scrolls. A page whose page CSS lacks the `*, *::before, *::after { box-sizing: border-box; … }` reset lets the body’s padding widen the page past the screen; copy the page CSS whole, as the migration below says.

## Migrate a chart to the flat look

Everything a migration needs is in the chart’s own two files; shared files (`scripts/shared.mjs`, `scripts/chart-css.mjs`, `scripts/chart-runtime.mjs`, `styles.css`, `check-html.mjs`, the tests, `index.html`) stay untouched. `EDGE` below is the part edge, `var(--ill-edge)`.

1. **Files.** A chart owns `assets/diagrams/<slug>.html` and its twin `assets/demos/demo-diagram-<slug>.html`. Edit the asset’s `<main>` region (eyebrow, `<h1>`, the `DATA START` comment through `</figure>`), then paste the same region into the twin. The twin is byte-identical there, except that a placeholder chart’s twin fills each `{{…}}` with demo text (its `<h1>` and caption too). In both files the page CSS (after `/* vpk-shared:end */`) is `box-plot.html`’s, byte for byte: its chart rule is `.chart-figure > svg { display: block; min-width: 560px; width: 100%; height: auto; }`, scoped so it never reaches the demo’s theme-toggle icon, then `.chart-figure { overflow-x: auto; }` and `.chart-figure > svg { align-self: flex-start; }`. A page on the older template (no `DATA START` comment, a 42 px headline, a 900 px frame, its own `.chart-figure svg` rule) has the same markup, so it takes that CSS whole. A page with no `<figure>` gets `<figure class="chart-figure">` around the `<svg>` and a `<figcaption>`; the chart runtime is never pasted, because the library refresh gives every page with a `data-vpk-chart` root the current one.
2. **Root.** `<svg id="<slug>-…" class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" role="group" aria-label="<what it plots>" viewBox="…" fill="none">`; add `data-vpk-chart-ramp="heat"` only when the tone is the value. Drop the full-size `--paper` canvas rect, SMIL (use the `.vpk-chart-*` classes), legend toggles, `transform="rotate(…)"` axis titles, `opacity` and every `--focal` paint.
3. **Marks.** One `data-vpk-point` per thing a reader asks about, each with `aria-label` and `data-tooltip` (label · exact value):

   | Mark | Markup | Rest | Highlight (from the shared CSS) |
   |---|---|---|---|
   | Face (bar, box, band, part, slice, node, value-width ribbon) | the point itself, or a `<g data-vpk-point>` whose filled children carry `data-vpk-face` | `--ill-tone1`, `--paper` or `--ill-tone2` (parts alternate, § The chart look), `stroke="EDGE" stroke-width="var(--stroke-rule)"`, rects `rx="3"`; focal `--ill-accent` with `data-vpk-focal` | accent fill, 2.5 ink edge |
   | Line (series, thin link, arc) | `<g data-vpk-point>` around a `<polyline\|path data-vpk-line fill="none">` and its 2.5 px end dot; the runtime adds the 14 px hit stroke | `stroke="EDGE" stroke-width="var(--stroke-connector)" stroke-linejoin="round" stroke-linecap="round"`; focal `stroke="var(--ill-accent)" stroke-width="var(--stroke-focus)"` with `data-vpk-focal` on the line and its dot | 2.5 accent stroke over the ink casing, no fill |
   | Ramp cell | `<rect data-vpk-point data-vpk-cell rx="2" fill="var(--heatN)" stroke="EDGE" stroke-width="var(--stroke-guide)">` under a ramp root | its ramp tone; focal: a separate `<rect fill="none" stroke="var(--ill-accent)" stroke-width="var(--stroke-connector)" data-vpk-focal="…">` around the cell or region, plus a label | 2.5 accent outline over the ink casing, tone unchanged |

   Edge cases: a link whose width is its value keeps that width (within 0.5–2.5) in the part edge and says the value in its tooltip; a ramp cell with no data is `--paper` with `stroke-dasharray="2 2"` and a “no data” legend entry, never a hatch; a value printed on a `--heat2`, `--heat3` or `--heat4` cell is `--inverse-text`, on `--heat1` `--focal`; an on/off mark (an UpSet membership dot) is a 2.5 px `--ill-line` dot when on and a 2.5 px `--ill-tone2` dot when off. Hovering a node highlights only that node: drop any caption that promises to isolate connected links.

   | Case | Do |
   |---|---|
   | A range shown only on hover (`band-chart`) | the resting range is one tone1 face; each period’s point carries its range as a `data-vpk-line` with `stroke="transparent"`, which the highlight paints amber |
   | Up and down (`candlestick`) | up is a hollow `--paper` body, down an `--ill-tone2` body, the lightest two tones; the caption says which is which |
   | A ribbon whose width is its value (`chord-diagram`, `sankey`) | a face (`data-vpk-face`), not a line: ribbons cycle tone1 and white like parts, nodes tone2. A directed ribbon (`chord-diagram`) keeps the classic chord shape, each edge one smooth curve from arc to arc: it sits flush on both arcs, each end spanning its count, never a point or arrowhead at the receiver; direction is its face, its sender’s, which the sender’s arc shares, plus the tooltip and the caption. The ring is closed: each arc is its team’s share of all ends over the full 360° and runs on to its neighbour, the two meeting at one radial hairline across the band, never a gap, because the page showing through reads as a hole. The ribbon ends tile the whole inner circle with shared corners; a ribbon whose ends meet at a team boundary runs on along the rim, and two ribbons whose ends meet at both arcs share one edge. What stays open is the classic middle area with its tips, never shortened by extra curves. Ribbons that touch differ in face. Pick the ring order with no crossings, by looking. `chord-diagram` rests with no focal, because every flow is an equal part of the ring until the reader points at one; a white face is `--surface-raised` and goes to a node, not a ribbon, because it nearly vanishes in dark theme. A node that only receives (Product) is one tone1 face like the senders’ arcs; an arc meeting a ribbon of its own tone across the hairline edge is the chord’s normal state. A count printed on a ribbon sits inside the ribbon’s point as its `data-vpk-label` (the ribbon is a `<g data-vpk-point>` of one `data-vpk-face` and the count), in `--ill-line` on tone1 and `--focal` on tone2 (7:1 in both themes, no halo), and takes the accent ink when the ribbon is pointed |
   | Marks with no value (network links) | plain strokes that are not points; when a link must be a point, its tooltip gives its count (“1 import link”) |
   | A focal node and its links | one role may span them (`edge-bundling`, `force-network`); still one role per chart |
   | A directed link (`gantt`, `connected-scatter`) | no filled arrowhead (it fails as a dark face, and `data-vpk-arrowhead` is a diagram’s only) and no open chevron: a connector that ends in a 2 px leader dot on the target, or labels that give the order |
   | No shared baseline (`streamgraph`) | the value axis measures thickness either side of the centre line; its title says so |
   | Qualitative bands (`bullet`) | tone2, tone1 and white from poor to good, not points; the target is an `--ill-line` tick |
   | The three part tones run out (`voronoi-treemap`) | any assignment of tone1, white and tone2 in which no two neighbours share a tone, checked by script, not reading order |

4. **Axes and text.** Grid `<line stroke="var(--ill-guide)" stroke-width="var(--stroke-guide)">`, the zero baseline at 1; tick and axis labels `fill="var(--ill-ink50)" font-size="var(--size-caption)" font-family="var(--font-mono)"`; the value-axis title horizontal above the axis’ top tick; direct labels `--ill-line`, the focal label `font-weight="var(--weight-medium)"` with its value; text on an accent face `--ill-accent-ink`. Put the labels in an `aria-hidden="true"` group after the marks; the shared stylesheet passes the pointer through it, so a label over a mark never steals the hover.
5. **Words.** `<h1>` states the takeaway; the caption is `<strong>lead-in with the focal value.</strong> One sentence on how to read it.<span class="source-label" style="display:block; margin-top:var(--space-6);">Source: …</span>`. Keep every `{{placeholder}}` a chart has, exactly as written; never add one to a chart with real content.
6. **Indentation.** The pages indent with spaces: `<figure>` at 4, `<svg>` and `<figcaption>` at 6, the svg’s children at 8, two more per nested group. Never a tab; `git diff --check` stays clean.
7. **Check one chart** (asset and twin), then the focused browser test, which discovers the chart from its root:

   ```sh
   node .agents/skills/vpk-html/scripts/check-html.mjs .agents/skills/vpk-html/assets/diagrams/<slug>.html
   node .agents/skills/vpk-html/scripts/check-html.mjs .agents/skills/vpk-html/assets/demos/demo-diagram-<slug>.html
   VPK_HTML_CHART=<slug> VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/figures/charts.browser.test.mjs
   ```

   Do not run `build.mjs --refresh-library`: it rewrites `index.html` (which records demo sizes) and is run once after all migrations.

## Catalog

| Chart | Communicates | Animation / interaction notes |
|---|---|---|
| `bar-chart` | Category magnitudes or grouped category comparisons. | Grow bars from the baseline; use direct labels before legend toggles. |
| `line-chart` | Time-series trend of one focal series against the rest. | Draw-in lines; each series is one point with its end label; no legend toggles. |
| `donut-chart` | Part-to-whole share when there are six or fewer slices. | Reveal slices and labels; focal slice may pulse once. Keep center label static-readable. |
| `candlestick` | OHLC movement across ordered periods. | Reveal wick/body groups by period; tooltip each candle with open/high/low/close. |
| `waterfall` | Positive and negative contributions from a start value to an end value. | Grow bridge bars in order; tooltip each bridge contribution and keep total labels visible. |
| `box-plot` | Distribution spread, median, quartiles, whiskers, and outliers by group. | Grow each box group; tooltip the group summary and each outlier. |
| `histogram` | Frequency distribution and right/left-tail shape. | Grow bins from the baseline; one mean rule, no cumulative overlay. |
| `ridgeline` | Multiple normalized distributions compared across rows. | Reveal ridges row by row; tooltip each ridge with its queue, peak and median. |
| `beeswarm` | Individual observations clustered along one measure without hiding density. | Reveal points with stagger; tooltip each point; the dodge is deterministic and carries no value. |
| `violin-plot` | Distribution shapes compared by group, with each median. | Grow each violin; tooltip the median and middle half. |
| `dot-strip` | Individual observations on a single axis with light jitter. | Reveal dots with stagger; tooltip each observation and use the x-axis as the only measure. |
| `slope-chart` | Before/after rank or percentage change across named entities. | Draw each slope segment; tooltip endpoints and keep direct labels at both sides. |
| `dumbbell` | Current-versus-target gaps by category. | Draw connector strokes and reveal both endpoint dots; tooltip gap size. |
| `lollipop` | Ranked category magnitude where labels matter more than bar area. | Draw stems from the baseline and reveal heads; tooltip value and rank. |
| `bullet` | Actual value against target and qualitative bands. | Grow actual bars over static range bands; tooltip target gap. |
| `population-pyramid` | Mirrored demographic or cohort shares. | Grow left/right bars from the centerline; tooltip group, side, and share. |
| `annotated-line` | Time-series trend with labeled events or interventions. | Draw line, reveal points and annotations; tooltip data points while annotations stay static. |
| `index-chart` | Relative change from a baseline index of 100. | Draw indexed series with direct labels; tooltip percent change from baseline. |
| `small-multiples` | Repeated comparable trends sharing one scale. | Draw each mini-line with stagger; tooltips stay panel-local. |
| `band-chart` | Observed value against an expected or confidence range. | Grow/reveal the band and draw the observed line; tooltip range and observed value. |
| `stacked-area` | Changing composition of a total over time. | Reveal stacked bands; direct labels inside the bands; no legend toggles. |
| `calendar-heatmap` | Daily activity or contribution intensity over a calendar year. | Reveal cells by week; `--heat0` to `--heat4` under `data-vpk-chart-ramp="heat"`; tooltip date and value; the focal region is an accent outline. |
| `matrix-heatmap` | Two-dimensional intensity or risk matrix. | Reveal cells by row/column; tooltip row, column, and score. |
| `waffle` | Part-to-whole share in fixed-count units. | Reveal units in order; each square is a point, so a pointed square never merges with the focal block. |
| `grid-choropleth` | Geographic-like regional intensity without map projection complexity. | Reveal grid cells; use heat tokens and tooltip region/status. |
| `treemap` | Hierarchical budget or volume share. | Reveal rectangles by hierarchy order; tooltip full path and value. |
| `sankey` | Flow volume between stages or regions. | Ribbons are faces whose width is the volume; tooltip ribbons with source, target, and volume. |
| `arc-diagram` | Relationship intensity among ordered nodes. | Draw arcs with stagger; an arc’s width is its value; hover highlights only the pointed arc or node. |
| `scatter` | Relationship between two quantitative variables. | Reveal points; tooltip entity and x/y values; the focal group in accent, the other a white marker of another shape, each named by a direct label. |
| `connected-scatter` | Trajectory through two measures across ordered periods. | Draw path segments in order; year labels give the direction (no arrowheads); tooltip period values. |
| `icicle` | Hierarchical composition across depth levels. | Reveal cells by depth; tooltip full hierarchy path and share. |
