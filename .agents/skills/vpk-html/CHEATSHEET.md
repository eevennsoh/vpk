# vpk-html cheatsheet

The intent → asset lookup for [SKILL.md](SKILL.md): which chart, diagram or illustration fits what a step is trying to show. Load when you choose step figures in Phase B. Every path is under `.agents/skills/vpk-html/assets/` and goes into a step as `figure: { asset: '<path>' }`.

Read the asset before you use it: each one brings its own labels and illustrative numbers. Use it as is only when they match your material; † marks the assets whose labels are `{{placeholders}}` you fill with `replace`; otherwise copy its SVG inline and redraw it from your numbers ([authoring detail § Step figures](references/authoring-detail.md#step-figures-assets-or-inline-svg)). To see every asset rendered, open the `/html` gallery in the app or `assets/demos/demo-diagram-<name>.html` and `demo-illustration-<name>.html`.

## Example documents

| Example | Shows | Build |
| --- | --- | --- |
| `assets/examples/support-automation-review/` | a data story: five charts, one finding per step, speaker notes | `node .agents/skills/vpk-html/assets/examples/support-automation-review/build.mjs` |
| `assets/examples/page-read-path/` | a system explainer: four diagrams, then two illustrations | `node .agents/skills/vpk-html/assets/examples/page-read-path/build.mjs` |
| `artifacts/vpk-html/eu26-animation-explained/` | a hero: one anatomy-hero animation port scrubbed across chapters | `node artifacts/vpk-html/eu26-animation-explained/_figures/build-explorer.mjs` |

## Compare values

| The step shows | Asset |
| --- | --- |
| Category comparison, no time | `diagrams/bar-chart.html` † |
| Ranked values with lightweight stems | `diagrams/lollipop.html` |
| Current vs target gap by category | `diagrams/dumbbell.html` |
| Actual value against target and bands | `diagrams/bullet.html` |
| Before/after rank or share change | `diagrams/slope-chart.html` |
| Category magnitude around a circle | `diagrams/polar-area.html` † |
| Mirrored demographic cohorts | `diagrams/population-pyramid.html` |
| Countable units as repeated symbols | `diagrams/isotype.html` |

## Change over time

| The step shows | Asset |
| --- | --- |
| Series across time | `diagrams/line-chart.html` † |
| Time series with event callouts | `diagrams/annotated-line.html` |
| Relative change from baseline 100 | `diagrams/index-chart.html` |
| Observed trend against expected band | `diagrams/band-chart.html` |
| Forecast with widening uncertainty bands | `diagrams/fan-chart.html` † |
| Repeated comparable time-series panels | `diagrams/small-multiples.html` |
| Many dense series in compact bands | `diagrams/horizon-chart.html` † |
| One trace with spikes and bursts | `diagrams/seismogram.html` |
| Changing composition over time | `diagrams/stacked-area.html` |
| Shifting composition around a centre line | `diagrams/streamgraph.html` † |
| Rank changes across many periods | `diagrams/bump-chart.html` † |
| Two-variable trajectory over time | `diagrams/connected-scatter.html` |
| OHLC / stock price history | `diagrams/candlestick.html` † |
| Daily intensity over a calendar year | `diagrams/calendar-heatmap.html` |
| + and − bridge to a total | `diagrams/waterfall.html` † |

## Part to whole

| The step shows | Asset |
| --- | --- |
| Sums to ~100%, ≤ 6 items (7 or more: `diagrams/bar-chart.html`) | `diagrams/donut-chart.html` † |
| Fixed-count part-to-whole units | `diagrams/waffle.html` |
| Hierarchical area share | `diagrams/treemap.html` |
| Weighted share as organic cells | `diagrams/voronoi-treemap.html` |
| Two-level part-to-whole, variable widths | `diagrams/marimekko.html` † |
| Hierarchical composition by depth | `diagrams/icicle.html` |
| Hierarchy as concentric rings | `diagrams/sunburst.html` † |
| Hierarchy as nested circles | `diagrams/circle-packing.html` † |

## Distribution and relationship

| The step shows | Asset |
| --- | --- |
| Frequency distribution | `diagrams/histogram.html` |
| Quartiles, whiskers, outliers | `diagrams/box-plot.html` |
| Distribution shapes compared by group | `diagrams/violin-plot.html` † |
| Multiple stacked distributions | `diagrams/ridgeline.html` |
| Individual observations with density | `diagrams/beeswarm.html` |
| One-dimensional individual observations | `diagrams/dot-strip.html` |
| Two-variable relationship | `diagrams/scatter.html` |
| Dense point cloud binned into hexagons | `diagrams/hexbin.html` † |
| Point density as nested isolines | `diagrams/contour-density.html` |
| Many records across several measures | `diagrams/parallel-coordinates.html` |
| Two-category intensity matrix | `diagrams/matrix-heatmap.html` |
| Regional intensity on a simple grid | `diagrams/grid-choropleth.html` |
| Regions as equal tiles sized by value | `diagrams/grid-cartogram.html` |

## Flow, process and time plans

| The step shows | Asset |
| --- | --- |
| Process with decision branches | `diagrams/flowchart.html` † |
| Cross-team or cross-role process | `diagrams/swimlane.html` |
| Lifecycle / states + transitions | `diagrams/state-machine.html` |
| Flow volumes between stages | `diagrams/sankey.html` |
| Flows between groups in a circle | `diagrams/chord-diagram.html` |
| Time-ordered events / milestones | `diagrams/timeline.html` |
| Tasks with durations and dependencies | `diagrams/gantt.html` |
| Lifespans or eras on a shared time axis | `diagrams/priestley-timeline.html` † |

## Structure, networks and sets

| The step shows | Asset |
| --- | --- |
| Components + connections in a system | `diagrams/architecture.html` |
| Layered architecture / stack | `diagrams/layer-stack.html` |
| Hierarchy / depth ≥ 2 | `diagrams/tree.html` † |
| Network graph of nodes and links | `diagrams/force-network.html` |
| Many links bundled through a hierarchy | `diagrams/edge-bundling.html` |
| Ordered node relationships | `diagrams/arc-diagram.html` |
| 2×2 strategic positioning | `diagrams/quadrant.html` † |
| Set overlaps (2–3 groups) | `diagrams/venn.html` † |
| Intersections of more than three sets | `diagrams/upset-plot.html` |

## Objects, assemblies and mechanisms

Use these when the reader inspects a thing rather than data. As step figures they are stills; the iso-kit ones keep their CSS but not their pointer runtime. Product-UI scenes follow [figure fidelity](references/figure-fidelity.md); new iso-kit figures are briefs per [illustrations](references/illustrations.md).

| The step shows | Asset |
| --- | --- |
| Hardware shell / product surface | `illustrations/isometric-device.html` |
| Layered component stack | `illustrations/exploded-assembly.html` |
| Mechanism with dimension and leader lines | `illustrations/annotated-mechanism.html` |
| Cutaway material section | `illustrations/hatched-cross-section.html` |
| Architecture pipeline / module flow | `illustrations/isometric-pipeline.html` |
| An exploded isometric stack | `illustrations/iso-exploded-stack.html` |
| An assembly-manual step / exploded product | `illustrations/iso-flatpack-shelf.html`, `illustrations/iso-phone-anatomy.html` |
| Annotated anatomy with dimensions and scale bar | `illustrations/iso-turntable-anatomy.html` |
| System or UI layers, one at a time | `illustrations/iso-cache-shelves.html`, `illustrations/iso-card-stack-ui.html` |
| Objects in an open container | `illustrations/iso-parcel-tray.html` |

## When the story needs a hero instead

One figure that changes continuously across steps is a hero, not an asset ([authoring detail § Hero or step figures](references/authoring-detail.md#hero-or-step-figures)). The engine reference pages are `assets/demos/demo-anatomy-hero.html` (one interactive machine) and `assets/demos/demo-figure-engines.html` (iso kit and anatomy hero together); [figure engines](references/figure-engines.md) owns both.
