import { ACCENT } from "./iso/accent.mjs";

// The chart look's shared CSS (references/charts.md § The chart look, diagrams.md): marks, the flat look and its
// pointed state, casings, hit areas, the narrow-screen scroll region, the entry animations, tooltip and legend. Its own
// module so the chart rules grow here and not in shared.mjs; buildMotionCssBlock() places it in styles.css and every page.
export function buildChartCssBlock() {
	return `.vpk-chart {
\toverflow: visible;
}

.vpk-chart [data-series] {
\ttransition:
\t\topacity 180ms var(--ease-out),
\t\tstroke-opacity 180ms var(--ease-out),
\t\tfill-opacity 180ms var(--ease-out);
}

.vpk-chart [data-series].is-muted,
.vpk-chart [data-series][aria-hidden="true"] {
\topacity: .18;
}

.vpk-chart [data-vpk-point] {
\tcursor: crosshair;
\toutline: none;
}

.vpk-chart:not([data-vpk-chart-look="flat"]) [data-vpk-point]:focus-visible {
\toutline: none;
\tstroke-width: 2.5;
}

/* The runtime's wider, invisible copy of each data-vpk-line, so a thin series is easy to point at. */
.vpk-chart [data-vpk-hit] {
\tfill: none;
\tstroke: transparent;
\tstroke-width: 14px;
\tpointer-events: stroke;
}

/* Flat charts and diagrams (references/charts.md, diagrams.md): lightest-tone marks on hairlines, one resting accent (the iso kit's
   pair; chart pages do not inline iso/accent.mjs) and one highlight: only the .is-active point changes. A face or arrowhead takes
   the accent fill, a label on a face (data-vpk-label) the accent ink, a line the accent stroke, never a fill, and a ramp cell an accent
   outline over its tone (the data). An ink edge (--ill-line) tells the pointed mark from the resting focal, which keeps its grey
   hairline: a face or arrowhead takes the ink as its stroke, which never takes the pointer (an edge that grows under a press
   leaves the click on what was under it), and a line or cell runs inside its ink casing (data-vpk-casing, the runtime's copy
   drawn just under it), so the cue is the same shape on every mark and holds 3:1 against the page in both themes. */
.vpk-chart[data-vpk-chart-look="flat"] {
\t--ill-accent: ${ACCENT.light.accent};
\t--ill-accent-ink: ${ACCENT.light.ink};
}

[data-theme="dark"] .vpk-chart[data-vpk-chart-look="flat"] {
\t--ill-accent: ${ACCENT.dark.accent};
\t--ill-accent-ink: ${ACCENT.dark.ink};
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point] {
\tcursor: default;
}

.vpk-chart[data-vpk-chart-look="flat"] :is([data-vpk-point], [data-vpk-face], [data-vpk-line], [data-vpk-cell], [data-vpk-arrowhead], [data-vpk-label]) {
\ttransition:
\t\tfill 140ms var(--ease-out),
\t\tstroke 140ms var(--ease-out);
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active:not(g, [data-vpk-line], [data-vpk-cell]),
.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active :is([data-vpk-face], [data-vpk-arrowhead]) {
\tfill: var(--ill-accent);
\tpointer-events: visibleFill;
\tstroke: var(--ill-line);
\tstroke-width: 2.5;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active [data-vpk-arrowhead] {
\tstroke-width: 1;
\tstroke-linejoin: round;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active:is([data-vpk-line], [data-vpk-cell]),
.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active :is([data-vpk-line], [data-vpk-cell]) {
\tstroke: var(--ill-accent);
\tstroke-width: 2.5;
}

/* The ink casing under a line or ramp cell: invisible at rest, 1 unit of ink either side of the pointed mark's accent stroke. */
.vpk-chart [data-vpk-casing] {
\tfill: none;
\tpointer-events: none;
\tstroke: transparent;
}

.vpk-chart[data-vpk-chart-look="flat"] :is([data-vpk-point].is-active [data-vpk-casing], [data-vpk-casing].is-active) {
\tstroke: var(--ill-line);
\tstroke-width: 4.5;
}

/* The runtime's top layer (data-vpk-edge-layer, the svg's last child, empty at rest): while a point is active it holds copies
   of that point's ink edge, or of a line's or cell's casing and accent stroke, so a mark drawn later never covers half of the
   cue where marks touch. Geometry and stroke width come from the mark; the paint is set here, never a fill or the pointer. */
.vpk-chart [data-vpk-edge] {
\tfill: none;
\tpointer-events: none;
\tstroke: var(--ill-line);
}

.vpk-chart [data-vpk-edge="accent"] {
\tstroke: var(--ill-accent);
}

/* The runtime's hit areas: a layer under every mark that gives each point at least 44 by 44 CSS px to point at, or as much as its
   neighbours leave, without ever covering a mark. */
.vpk-chart [data-vpk-hit-area] {
\tfill: transparent;
\tpointer-events: all;
\tstroke: none;
}

/* The pressed-button scale is for HTML buttons; a chart point is an SVG mark and never moves when pressed. */
.vpk-chart [data-vpk-point]:active {
\ttransform: none;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active [data-vpk-label] {
\tfill: var(--ill-accent-ink);
}

/* Everything drawn outside the points (labels, axes, grid, bands, focal outlines) passes the pointer to the marks and hit areas
   below, so only a point or its hit area ever answers it: a decoration painted over the hit layer would cut a point's target.
   The hit layer itself passes it too; its areas take it back (pointer-events: all above). */
.vpk-chart[data-vpk-chart-look="flat"] :not([data-vpk-point], [data-vpk-point] *, :has([data-vpk-point]), [data-vpk-hit-area]) {
\tpointer-events: none;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point]:focus-visible {
\toutline: 2px solid var(--focus-ring);
\toutline-offset: 3px;
}

/* A figure narrower than its chart scrolls sideways (the page never does). The runtime then makes it a named, focusable region
   (data-vpk-scroll says which edge it rests at), shows the hint above the drawing, keeps the hint and caption in view while the
   drawing moves, and scrolls the focal mark into view on load. Nothing here applies to a figure that fits. */
.chart-figure[data-vpk-scroll]:focus-visible {
\toutline: 2px solid var(--focus-ring);
\toutline-offset: 2px;
}

.chart-figure[data-vpk-scroll] > :is(figcaption, .vpk-chart-scroll-hint) {
\talign-self: stretch;
\tleft: 0;
\tmax-width: none;
\tposition: sticky;
}

.vpk-chart-scroll-hint {
\tcolor: var(--muted-text);
\tfont-family: var(--font-mono);
\tfont-size: 12px;
\tline-height: 1.4;
\tmargin: 0 0 8px;
\ttext-align: left;
}

.vpk-chart-scroll-hint[hidden],
.chart-figure[data-vpk-scroll="start"] .vpk-chart-scroll-hint__back,
.chart-figure[data-vpk-scroll="end"] .vpk-chart-scroll-hint__on {
\tdisplay: none;
}

.vpk-chart-draw {
\tanimation: vpk-chart-draw var(--vpk-chart-draw-duration) var(--ease-out) both;
\tanimation-delay: calc(var(--vpk-stagger-index, 0) * var(--vpk-stagger));
\tstroke-dasharray: var(--vpk-draw-length, 1);
\tstroke-dashoffset: var(--vpk-draw-length, 1);
}

.vpk-chart-grow {
\tanimation: vpk-chart-grow var(--vpk-chart-grow-duration) var(--ease-out) both;
\tanimation-delay: calc(var(--vpk-stagger-index, 0) * var(--vpk-stagger));
\ttransform-box: fill-box;
\ttransform-origin: center bottom;
}

.vpk-chart-reveal {
\tanimation: vpk-chart-reveal var(--vpk-dur-enter) var(--ease-out) both;
\tanimation-delay: calc(var(--vpk-stagger-index, 0) * var(--vpk-stagger));
}

.vpk-chart-focal-pulse {
\tanimation: vpk-chart-focal-pulse var(--vpk-chart-pulse-duration) var(--ease-in-out) both;
\tanimation-delay: calc(var(--vpk-stagger-index, 0) * var(--vpk-stagger));
\ttransform-box: fill-box;
\ttransform-origin: center;
}

.vpk-chart-tooltip {
\tbackground: var(--surface-raised);
\tborder: 1px solid var(--rule-strong);
\tborder-radius: 8px;
\tbox-shadow: var(--shadow);
\tcolor: var(--ink);
\tfont-family: var(--font-mono);
\tfont-size: 12px;
\tline-height: 1.35;
\tleft: 0;
\tmax-width: min(220px, calc(100vw - 16px));
\tpadding: 8px 10px;
\tpointer-events: none;
\tposition: fixed;
\ttop: 0;
\tz-index: 100000;
}

.vpk-chart-tooltip[hidden] {
\tdisplay: none;
}

.vpk-chart-legend {
\tdisplay: flex;
\tflex-wrap: wrap;
\tgap: 8px;
\tjustify-content: center;
\tmargin: 12px 0 0;
}

.vpk-chart-legend button {
\tgap: 8px;
}

.vpk-chart-legend button[aria-pressed="false"] {
\topacity: .55;
}

.vpk-chart-swatch {
\tborder-radius: 9999px;
\tdisplay: inline-block;
\theight: 8px;
\twidth: 18px;
}

.vpk-chart-swatch.is-focal {
\tbackground: var(--focal);
}

.vpk-chart-swatch.is-muted {
\tbackground: var(--muted-text);
}`;
}
