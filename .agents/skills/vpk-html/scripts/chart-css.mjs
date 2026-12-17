// The chart look's shared CSS (references/charts.md § The chart look, diagrams.md): marks, the flat look and its
// pointed state, casings, hit areas, the narrow-screen scroll region, the entry animations, tooltip and legend. Its own
// module so the chart rules grow here and not in shared.mjs; buildMotionCssBlock() places it in styles.css and every page.
export function buildChartCssBlock() {
	return `/* The same frame serves the placeholder and populated diagram pages. */
body[data-vpk-layout="diagram"] {
	background: var(--paper-background);
	color: var(--ink);
	font: var(--type-diagram);
	min-height: 100vh;
	padding: var(--space-diagram);
}

body[data-vpk-layout="diagram"] .frame {
	margin: 0 auto;
	max-width: var(--width-diagram);
}

body[data-vpk-layout="diagram"] .eyebrow {
	margin-bottom: var(--space-60);
}

body[data-vpk-layout="diagram"] h1 {
	color: var(--headline);
	font: var(--type-diagram-title);
	margin-bottom: var(--space-24);
}

body[data-vpk-layout="diagram"] .chart-figure { overflow-x: auto; }
body[data-vpk-layout="diagram"] .chart-figure > svg {
	align-self: flex-start;
	min-width: var(--width-chart-min);
	width: 100%;
}

/* The caption reads as body copy under the chart: start-aligned at the chart's left edge, never centred with the cover header. */
body[data-vpk-layout="diagram"] .chart-figure > figcaption {
	align-self: flex-start;
	text-align: start;
}

body[data-vpk-layout="diagram"] .source-label {
	font: var(--type-diagram-source);
	color: var(--muted-text);
}

.vpk-chart {
\toverflow: visible;
}

@media (prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) {
\t.vpk-chart [data-series] {
\t\ttransition:
\t\t\topacity var(--vpk-dur-hover) ease,
\t\t\tstroke-opacity var(--vpk-dur-hover) ease,
\t\t\tfill-opacity var(--vpk-dur-hover) ease;
\t}
}

.vpk-chart [data-series].is-muted,
.vpk-chart [data-series][aria-hidden="true"] {
\topacity: var(--opacity-chart-muted);
}

.vpk-chart [data-vpk-point] {
\tcursor: crosshair;
\toutline: none;
}

.vpk-chart:not([data-vpk-chart-look="flat"]) [data-vpk-point]:focus-visible {
\toutline: none;
\tstroke-width: var(--stroke-series);
}

/* The runtime's wider, invisible copy of each data-vpk-line, so a thin series is easy to point at. */
.vpk-chart [data-vpk-hit] {
\tfill: none;
\tstroke: transparent;
\tstroke-width: var(--stroke-hit);
\tpointer-events: stroke;
}

/* Flat charts and diagrams (references/charts.md, diagrams.md): lightest-tone marks on hairlines, one resting accent (the iso kit's
   pair from Foundations) and one highlight: only the .is-active point changes. A face or arrowhead takes
   the accent fill, a label on a face (data-vpk-label) the accent ink, a line the accent stroke, never a fill, and a ramp cell an accent
   outline over its tone (the data). An ink edge (--ill-line) tells the pointed mark from the resting focal, which keeps its grey
   hairline: a face or arrowhead takes the ink as its stroke, which never takes the pointer (an edge that grows under a press
   leaves the click on what was under it), and a line or cell runs inside its ink casing (data-vpk-casing, the runtime's copy
   drawn just under it), so the cue is the same shape on every mark and holds 3:1 against the page in both themes. */
.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point] {
\tcursor: default;
}

@media (prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) {
\t.vpk-chart[data-vpk-chart-look="flat"] :is([data-vpk-point], [data-vpk-face], [data-vpk-line], [data-vpk-cell], [data-vpk-arrowhead], [data-vpk-label]) {
\t\ttransition:
\t\t\tfill var(--vpk-dur-hover) ease,
\t\t\tstroke var(--vpk-dur-hover) ease;
\t}
}

@media (prefers-reduced-motion: reduce) {
\t.vpk-chart [data-series],
\t.vpk-chart[data-vpk-chart-look="flat"] :is([data-vpk-point], [data-vpk-face], [data-vpk-line], [data-vpk-cell], [data-vpk-arrowhead], [data-vpk-label]) {
\t\ttransition: none;
\t}
}

.vpk-chart[data-vpk-chart-input="keyboard"] :is([data-series], [data-vpk-point], [data-vpk-point] *) {
\ttransition: none;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active:not(g, [data-vpk-line], [data-vpk-cell]),
.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active :is([data-vpk-face], [data-vpk-arrowhead]) {
\tfill: var(--ill-accent);
\tpointer-events: visibleFill;
\tstroke: var(--ill-line);
\tstroke-width: var(--stroke-series);
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active [data-vpk-arrowhead] {
\tstroke-width: var(--stroke-rule);
\tstroke-linejoin: round;
}

.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active:is([data-vpk-line], [data-vpk-cell]),
.vpk-chart[data-vpk-chart-look="flat"] [data-vpk-point].is-active :is([data-vpk-line], [data-vpk-cell]) {
\tstroke: var(--ill-accent);
\tstroke-width: var(--stroke-series);
}

/* The ink casing under a line or ramp cell: invisible at rest, 1 unit of ink either side of the pointed mark's accent stroke. */
.vpk-chart [data-vpk-casing] {
\tfill: none;
\tpointer-events: none;
\tstroke: transparent;
}

.vpk-chart[data-vpk-chart-look="flat"] :is([data-vpk-point].is-active [data-vpk-casing], [data-vpk-casing].is-active) {
\tstroke: var(--ill-line);
\tstroke-width: var(--stroke-casing);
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
\toutline: var(--stroke-focus) solid var(--focus-ring);
\toutline-offset: var(--space-4);
}

/* A figure narrower than its chart scrolls sideways (the page never does). The runtime then makes it a named, focusable region
   (data-vpk-scroll says which edge it rests at), shows the hint above the drawing, keeps the hint and caption in view while the
   drawing moves, and scrolls the focal mark into view on load. Nothing here applies to a figure that fits. */
.chart-figure[data-vpk-scroll]:focus-visible {
\toutline: var(--stroke-focus) solid var(--focus-ring);
\toutline-offset: var(--space-2);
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
\tfont-size: var(--size-small);
\tline-height: var(--leading-meta);
\tmargin: 0 0 var(--space-8);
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
\ttransition: none;
\tbackground: var(--surface-raised);
\tborder: var(--stroke-rule) solid var(--rule-strong);
\tborder-radius: var(--radius-popover);
\tbox-shadow: var(--shadow);
\tcolor: var(--ink);
\tfont-family: var(--font-mono);
\tfont-size: var(--size-small);
\tline-height: var(--leading-control);
\tleft: 0;
\tmax-width: min(220px, calc(100vw - 16px));
\tpadding: var(--space-8) var(--space-10);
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
\tgap: var(--space-8);
\tjustify-content: center;
\tmargin: var(--space-12) 0 0;
}

.vpk-chart-legend button {
\tgap: var(--space-8);
}

.vpk-chart-legend button[aria-pressed="false"] {
\topacity: var(--opacity-legend-muted);
}

.vpk-chart-swatch {
\tborder-radius: var(--radius-round);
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
