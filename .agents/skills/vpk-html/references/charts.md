# vpk-html Charts

Owner of the chart assets’ look, motion and interaction for [SKILL.md](../SKILL.md). Load when you edit a chart asset or redraw one as an inline step figure. Choosing a chart for a step is [CHEATSHEET](../CHEATSHEET.md); structural diagrams are [diagrams](diagrams.md).

In a story a chart is a still step figure: the kit strips the motion classes, tooltips and focus stops below, so the static chart must carry every label and value. The motion and interaction sections apply to the assets and their demos.

## The chart look: readable first, grey tones and one accent

A chart is a flat, conventional data chart that a reader understands in a few seconds: 2D geometry and axes so values read by position, in the iso kit’s language (white and lightest-tone faces, thin grey hairlines, one amber focal mark). It is never isometric or decorative. It sits alone on the figure page in the paper look of [paper system](paper-system.md) § 4. Staging: the six distribution charts (`box-plot`, `histogram`, `ridgeline`, `beeswarm`, `dot-strip`, `violin-plot`) carry this look; sections 6 to 9 of the gallery and the diagrams keep the earlier grayscale `--focal` look until the owner has reviewed this section.

| Rule | Value |
|---|---|
| One message | The headline states the takeaway; the chart shows the one comparison that supports it; nothing else on the chart |
| Values by position | A labelled value axis with units, a few `--ill-guide` grid lines at 0.5, no axis box, no tick clutter; conventional forms (a box plot looks like a box plot) |
| Labels | Direct labels before legends; the focal mark labelled with its value; no label overlaps a label or a mark at 1280 px or 390 px; Geist Mono 11–12 in `--ill-ink50` (axes) and `--ill-line` (direct labels) |
| Faces | Data marks `--ill-tone1` (areas) or `--surface-raised` (dots); never a mid or dark grey; two series by the lightest two tones, dash, marker shape or direct labels |
| Lines | Mark outlines are the iso kit’s part edge: `color-mix(in srgb, var(--ill-line) 60%, var(--paper))`, `stroke-width="1"`; grid and axis quieter in `--ill-guide`; a median or mean rule may take `--ill-line` at 1–1.5 |
| Focal | The one focal mark or series in `--ill-accent`, anything drawn on it in `--ill-accent-ink`, each carrying `data-vpk-focal="<role>"` with one role per chart; a chart with no focal has no accent |
| Shapes | Rectangles `rx="3"`; a leader ends in a 2 px `--ill-line` dot on the mark |
| Root | `class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat"`; the shared stylesheet declares the accent pair on it and owns the highlight |
| Caption | A short bold lead-in, one sentence on how to read the chart, then the source |

| Wrong | → Right |
|---|---|
| A cumulative line, mean rule and three callouts over a histogram | → the bars and the mean; the headline names the one comparison |
| A mid or dark grey box, bar or dot for the focal (`--ill-tone3`, `--focal`) | → `--ill-accent` with `data-vpk-focal`, everything else `--ill-tone1` or white |
| Accent on two roles at rest (the focal bar and a second callout) | → one `data-vpk-focal` role; anything else in grey |
| A hex fill, gradient, filter or drop shadow | → tokens only (check-html rejects them) |
| Legend toggles to tell series apart | → direct labels; toggles only when the chart cannot be read without them |
| An isometric or decorative chart | → flat; illustrations are for structure, not data |

`check-html` enforces the mechanical half: in a chart (a `data-vpk-chart` root) `--ill-accent` paints only `data-vpk-focal` elements of a flat chart, all with one role, and a flat chart’s faces (rect, circle above r 2.5, ellipse, polygon, path) are `--paper`, `--surface-raised`, `--ill-tone1`, `--ill-tone2` or the accent (`scripts/check-html-figures.test.mjs`).

## Render the static chart first

| Condition | → Required result |
|---|---|
| JavaScript disabled | → the full figure, data marks, direct labels, caption and fallback legend are visible |
| Reduced motion or print | → motion classes snap to the final state immediately |
| Tooltip or legend script fails | → nothing is lost: both are progressive enhancement only |
| Any external script, stylesheet, image or font | → none: artifacts stay single-file and offline |

## Animate with the shared chart utilities

Shared chart animation CSS comes from `scripts/shared.mjs` and is emitted into `styles.css` and every asset page.

| Utility | Effect | Use on |
|---|---|---|
| `.vpk-chart-draw` | Stroke draw-in: sets `stroke-dasharray` and `stroke-dashoffset`, then animates the offset to `0` | Lines and paths; set `--vpk-draw-length` on the mark to a path/polyline length estimate |
| `.vpk-chart-grow` | Grow-in with `transform: scaleY`, `transform-box: fill-box`, `transform-origin: center bottom` | Bars and areas |
| `.vpk-chart-reveal` | Point or label reveal | Dots, markers, callouts and direct labels |
| `.vpk-chart-focal-pulse` | Short emphasis pulse | The single focal value, never a whole series |
| `style="--vpk-stagger-index: N;"` | Staggers any of the above | Any animated mark |

Reduced motion forces draw/grow/reveal/pulse utilities to their final visible state. Do not write chart-specific keyframes unless the shared vocabulary cannot express the behavior.

Prefer these utilities. SMIL is allowed for motion they can’t express, under `svg-style.md` § SMIL motion; 22 shipped chart primitives use it.

## Wire interaction through the inline chart runtime

Use the inline `data-vpk-chart-runtime` pattern from `scripts/shared.mjs`. It is dependency-free and inline, and every chart gets the same behaviour from it: no per-chart script. `assets/diagrams/box-plot.html` is the worked flat-look scaffold (figure block, caption, direct value labels, one focal role, animation classes, grouped points); `assets/diagrams/line-chart.html` still shows legend toggles.

| Element | Attributes | Runtime behavior |
|---|---|---|
| SVG root | `data-vpk-chart` (`data-vpk-chart-look="flat"` for the chart look) | Scopes the runtime |
| Series group and each interactive point | `data-series="<id>"` | Groups marks for legend toggles |
| Focusable data point | `data-vpk-point`, `aria-label`, `data-tooltip` (label and exact value) | Adds `tabindex="0"` and `role="button"` when absent; Arrow keys move between points, Home and End jump to the first and last, Escape clears |
| Highlight | runtime-set `.is-active` on the point, `data-vpk-chart-active` on the root | Pointer enter, focus or a touch tap shows the tooltip and marks the point; leaving, blur, Escape or a tap elsewhere restores the rest state. In a flat chart the point (or its `data-vpk-face` children, when the point is a `<g>`) takes `--ill-accent` and the other points drop to 35% fill and 45% stroke opacity; the focus ring is a 2 px `--focus-ring` outline |
| Legend button | `data-vpk-legend-toggle data-series="<id>" aria-pressed="true"` | Toggling dims the matching series with `.is-muted` |
| Tooltip | `role="tooltip"`, `.vpk-chart-tooltip` | Token-styled; appears on hover, focus or tap only |

Keep direct labels in the SVG whenever they read better than a legend. Use legend toggles for series visibility, not as the only way to identify series. With JavaScript off the chart is complete: every value the headline needs is a direct label, the rest are in the axes.

## Catalog

| Chart | Communicates | Animation / interaction notes |
|---|---|---|
| `bar-chart` | Category magnitudes or grouped category comparisons. | Grow bars from the baseline; use direct labels before legend toggles. |
| `line-chart` | Time-series trend and focal turning point. | Uses the full chart scaffold: draw-in lines, reveal points, tooltip points, and legend toggles. |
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
| `stacked-area` | Changing composition of a total over time. | Grow/reveal stacked areas; legend toggles dim layers without breaking the static stack. |
| `calendar-heatmap` | Daily activity or contribution intensity over a calendar year. | Reveal cells by week; use `--heat0` to `--heat4` and tooltip date/value. |
| `matrix-heatmap` | Two-dimensional intensity or risk matrix. | Reveal cells by row/column; tooltip row, column, and score. |
| `waffle` | Part-to-whole share in fixed-count units. | Reveal units in order; legend toggles dim categories while totals remain visible. |
| `grid-choropleth` | Geographic-like regional intensity without map projection complexity. | Reveal grid cells; use heat tokens and tooltip region/status. |
| `treemap` | Hierarchical budget or volume share. | Reveal rectangles by hierarchy order; tooltip full path and value. |
| `sankey` | Flow volume between stages or regions. | Draw node and ribbon strokes; tooltip ribbons with source, target, and volume. |
| `arc-diagram` | Relationship intensity among ordered nodes. | Draw arcs with stagger; hover/focus can isolate connected nodes. |
| `scatter` | Relationship between two quantitative variables. | Reveal points; tooltip entity and x/y values, using marker shape/tone for groups. |
| `connected-scatter` | Trajectory through two measures across ordered periods. | Draw path segments in order; reveal points and arrow direction, tooltip period values. |
| `icicle` | Hierarchical composition across depth levels. | Reveal cells by depth; tooltip full hierarchy path and share. |
