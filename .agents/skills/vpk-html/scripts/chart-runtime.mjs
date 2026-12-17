// The inline chart runtime (references/charts.md § Wire interaction): one dependency-free <script data-vpk-chart-runtime>
// that the library refresh writes into every page with a data-vpk-chart root. Re-exported by shared.mjs.
export function buildChartInteractionScriptBlock() {
	return `<script data-vpk-chart-runtime>
(() => {
\t// One copy per page: a page that inlines the runtime twice keeps the first.
\tif (window.vpkChartRuntime) return;
\tconst SVG_NS = "http://www.w3.org/2000/svg";
\t// WCAG 2.5.5: each point gets at least a TARGET px square to point at, where its neighbours leave the room.
\tconst TARGET = 44;
\t// Narrow screens: a scrolling figure's drawing is never so small that its smallest label renders under MIN_LABEL px.
\tconst MIN_LABEL = 11;

\t// The tooltip lives on <body>: inside the page, an ancestor left with a transform by the entry motion (main > * keeps
\t// translateY(0) after vpk-enter) becomes the containing block of a fixed element and shifts it by that ancestor's offset.
\tfunction ensureTooltip(chart, index) {
\t\tconst tooltip = document.createElement("div");
\t\ttooltip.className = "vpk-chart-tooltip";
\t\ttooltip.id = chart.id ? chart.id + "-tooltip" : "vpk-chart-tooltip-" + index;
\t\ttooltip.setAttribute("role", "tooltip");
\t\ttooltip.hidden = true;
\t\tdocument.body.appendChild(tooltip);
\t\treturn tooltip;
\t}

\t// With a pointer the tooltip's near corner sits 10 px below and right of it, flipping to the other side at the right or
\t// bottom edge; with keyboard focus it sits 10 px above the mark (below it when there is no room). Coordinates are the
\t// viewport's (the frame's own viewport inside an iframe); a measured residue from any containing block is undone.
\tfunction placeTooltip(tooltip, at, target) {
\t\tconst root = document.documentElement;
\t\tconst width = root.clientWidth;
\t\tconst height = root.clientHeight;
\t\tconst box = tooltip.getBoundingClientRect();
\t\tconst w = box.width;
\t\tconst h = box.height;
\t\tconst residueX = box.left - (parseFloat(tooltip.style.left) || 0);
\t\tconst residueY = box.top - (parseFloat(tooltip.style.top) || 0);
\t\tconst gap = 10;
\t\tconst edge = 8;
\t\tconst clampX = x => Math.max(edge, Math.min(x, width - edge - w));
\t\tlet left;
\t\tlet top;
\t\tif (at) {
\t\t\tleft = at.x + gap + w <= width - edge ? at.x + gap : at.x - gap - w >= edge ? at.x - gap - w : clampX(at.x + gap);
\t\t\ttop = at.y + gap + h <= height - edge || at.y - gap - h < edge ? at.y + gap : at.y - gap - h;
\t\t} else {
\t\t\tconst rect = target.getBoundingClientRect();
\t\t\tleft = clampX(rect.left + rect.width / 2 - w / 2);
\t\t\ttop = rect.top - gap - h >= edge ? rect.top - gap - h : Math.min(rect.bottom + gap, height - edge - h);
\t\t}
\t\ttooltip.style.left = left - residueX + "px";
\t\ttooltip.style.top = top - residueY + "px";
\t}

\t// A thin line is a small target: each data-vpk-line inside a <g data-vpk-point> gets an invisible 14 px copy
\t// (data-vpk-hit) at the end of that group, so pointing near the line points at its series.
\tfunction addHitStrokes(chart) {
\t\tchart.querySelectorAll("[data-vpk-point] [data-vpk-line]").forEach(line => {
\t\t\tconst hit = line.cloneNode(false);
\t\t\tfor (const name of ["class", "style", "id", "data-vpk-line", "data-vpk-focal", "aria-label"]) hit.removeAttribute(name);
\t\t\thit.setAttribute("data-vpk-hit", "");
\t\t\thit.setAttribute("aria-hidden", "true");
\t\t\tline.closest("[data-vpk-point]").appendChild(hit);
\t\t});
\t}

\t// The pointed mark's ink edge (references/charts.md): a line or ramp cell gets a copy drawn just under it (data-vpk-casing),
\t// invisible until its point is active, when it shows as ink either side of the accent stroke. A copy of a point that is
\t// itself the line or cell is returned so the highlight can switch it with its point.
\tfunction addCasings(chart) {
\t\tconst strip = ["class", "style", "id", "tabindex", "role", "aria-label", "aria-describedby", "data-tooltip", "data-series", "data-vpk-point", "data-vpk-line", "data-vpk-cell", "data-vpk-face", "data-vpk-focal"];
\t\tconst make = mark => {
\t\t\tconst casing = mark.cloneNode(false);
\t\t\tfor (const name of strip) casing.removeAttribute(name);
\t\t\tcasing.setAttribute("data-vpk-casing", "");
\t\t\tcasing.setAttribute("aria-hidden", "true");
\t\t\tmark.before(casing);
\t\t\treturn casing;
\t\t};
\t\tchart.querySelectorAll("[data-vpk-point] :is([data-vpk-line], [data-vpk-cell])").forEach(make);
\t\tconst own = new Map();
\t\tchart.querySelectorAll("[data-vpk-point]:is([data-vpk-line], [data-vpk-cell]):not(g)").forEach(point => own.set(point, make(point)));
\t\treturn own;
\t}

\t// The matrix from a chart's own units to the screen. An outermost svg's getScreenCTM() is that in every engine; a nested
\t// svg's (a story's stage) is not: Chromium and WebKit include the svg's own viewBox, Firefox leaves it out. So a nested
\t// chart is read through an untransformed child, whose matrix includes it everywhere.
\tfunction chartScreenCTM(chart) {
\t\tif (!chart.ownerSVGElement) return chart.getScreenCTM();
\t\tconst probe = chart.appendChild(document.createElementNS(SVG_NS, "g"));
\t\tconst matrix = probe.getScreenCTM();
\t\tprobe.remove();
\t\treturn matrix;
\t}

\t// The pointed mark's cue on top (references/charts.md): a mark drawn later paints its hairline over half of the pointed
\t// mark's ink edge where marks touch, so while a point is active its edges are drawn again in a layer after every mark
\t// (data-vpk-edge-layer, empty at rest): a face's or arrowhead's ink edge, a line's or cell's casing and accent stroke.
\t// Copies of the geometry only, placed by the mark's own transform, never filled, never taking the pointer.
\tconst EDGE_STROKE = ["strokeWidth", "strokeLinejoin", "strokeLinecap", "strokeMiterlimit", "strokeDasharray", "strokeDashoffset"];
\tfunction paintEdges(chart, layer, point, ownCasing) {
\t\tlayer.replaceChildren();
\t\tconst toChart = chartScreenCTM(chart);
\t\tif (!toChart) return;
\t\tconst fromChart = toChart.inverse();
\t\tconst targets = point.matches("g") ? [...point.querySelectorAll("[data-vpk-face], [data-vpk-arrowhead], [data-vpk-line], [data-vpk-cell]")] : [point];
\t\tconst copy = (source, kind) => {
\t\t\tconst ctm = source && source.getScreenCTM && source.getScreenCTM();
\t\t\tif (!ctm) return;
\t\t\tconst edge = source.cloneNode(false);
\t\t\tfor (const name of edge.getAttributeNames()) if (/^(?:class|style|id|transform|tabindex|role|aria-.*|data-.*)$/.test(name)) edge.removeAttribute(name);
\t\t\tconst m = fromChart.multiply(ctm);
\t\t\tedge.setAttribute("transform", "matrix(" + [m.a, m.b, m.c, m.d, m.e, m.f].join(" ") + ")");
\t\t\tconst style = getComputedStyle(source);
\t\t\tfor (const name of EDGE_STROKE) edge.style[name] = style[name];
\t\t\tedge.setAttribute("data-vpk-edge", kind);
\t\t\tedge.setAttribute("aria-hidden", "true");
\t\t\tlayer.appendChild(edge);
\t\t};
\t\tfor (const target of targets) {
\t\t\tif (target.matches("[data-vpk-line], [data-vpk-cell]")) {
\t\t\t\tconst casing = target === point ? ownCasing.get(point) : target.previousElementSibling;
\t\t\t\tif (casing && casing.matches("[data-vpk-casing]")) copy(casing, "ink");
\t\t\t\tcopy(target, "accent");
\t\t\t} else copy(target, "ink");
\t\t}
\t}

\t// Hit areas (WCAG 2.5.5), drawn in a layer under every mark so a mark always keeps the pointer: on a grid of cells a
\t// twelfth of TARGET wide, each cell goes to the point whose marks are nearest, out to TARGET from them across and down
\t// (a square reach, not a radius: a round reach leaves a mark boxed in on two sides a quarter disc that cannot hold the
\t// square), so a TARGET square fits beside a mark even where neighbours close in on its other sides. Neighbours split the
\t// room between them, so no two hit areas overlap. Each cell carries its nearest seed, so ownership is by true distance.
\tfunction* buildHitAreas(chart, points, layer, wire) {
\t\tconst box = chart.viewBox && chart.viewBox.baseVal;
\t\tconst screen = chartScreenCTM(chart);
\t\tif (!box || !box.width || !screen) return 0;
\t\tconst scale = Math.hypot(screen.a, screen.b);
\t\tif (!scale) return 0;
\t\tconst target = TARGET / scale;
\t\tconst reach = target;
\t\tconst cell = target / 12;
\t\tconst cols = Math.ceil(box.width / cell);
\t\tconst rows = Math.ceil(box.height / cell);
\t\tconst owner = new Int32Array(cols * rows).fill(-1);
\t\tconst dist = new Float32Array(cols * rows).fill(Infinity);
\t\tconst seedCol = new Int32Array(cols * rows);
\t\tconst seedRow = new Int32Array(cols * rows);
\t\tconst toRoot = screen.inverse();
\t\tconst seed = (index, x, y) => {
\t\t\tconst c = Math.floor((x - box.x) / cell);
\t\t\tconst r = Math.floor((y - box.y) / cell);
\t\t\tif (c < 0 || r < 0 || c >= cols || r >= rows) return;
\t\t\towner[r * cols + c] = index;
\t\t\tdist[r * cols + c] = 0;
\t\t\tseedCol[r * cols + c] = c;
\t\t\tseedRow[r * cols + c] = r;
\t\t};
\t\tconst skip = "[data-vpk-hit], [data-vpk-casing], g, title, desc, tspan, animate, animateTransform, animateMotion, set";
\t\tfor (const [index, point] of points.entries()) {
\t\t\tconst marks = point.matches("g") ? [...point.querySelectorAll("*")].filter(mark => !mark.matches(skip)) : [point];
\t\t\tfor (const mark of marks) {
\t\t\t\tconst ctm = mark.getScreenCTM && mark.getScreenCTM();
\t\t\t\tif (!ctm || getComputedStyle(mark).display === "none") continue;
\t\t\t\tlet own;
\t\t\t\ttry {
\t\t\t\t\town = mark.getBBox();
\t\t\t\t} catch {
\t\t\t\t\tcontinue;
\t\t\t\t}
\t\t\t\tif (!own.width && !own.height) continue;
\t\t\t\tconst toMark = ctm.inverse().multiply(screen);
\t\t\t\tconst fromMark = toRoot.multiply(ctm);
\t\t\t\tconst corners = [[own.x, own.y], [own.x + own.width, own.y], [own.x, own.y + own.height], [own.x + own.width, own.y + own.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(fromMark));
\t\t\t\tconst c0 = Math.max(0, Math.floor((Math.min(...corners.map(p => p.x)) - box.x) / cell));
\t\t\t\tconst c1 = Math.min(cols - 1, Math.floor((Math.max(...corners.map(p => p.x)) - box.x) / cell));
\t\t\t\tconst r0 = Math.max(0, Math.floor((Math.min(...corners.map(p => p.y)) - box.y) / cell));
\t\t\t\tconst r1 = Math.min(rows - 1, Math.floor((Math.max(...corners.map(p => p.y)) - box.y) / cell));
\t\t\t\tconst geometry = typeof mark.isPointInFill === "function";
\t\t\t\tconst stroked = geometry && (mark.matches("[data-vpk-line], polyline, line") || getComputedStyle(mark).fill === "none");
\t\t\t\tfor (let r = r0; r <= r1; r += 1) {
\t\t\t\t\tfor (let c = c0; c <= c1; c += 1) {
\t\t\t\t\t\tconst x = box.x + (c + 0.5) * cell;
\t\t\t\t\t\tconst y = box.y + (r + 0.5) * cell;
\t\t\t\t\t\tif (!geometry || (!stroked && mark.isPointInFill(new DOMPoint(x, y).matrixTransform(toMark)))) seed(index, x, y);
\t\t\t\t\t}
\t\t\t\t\tyield;
\t\t\t\t}
\t\t\t\tif (!geometry) continue;
\t\t\t\tconst length = mark.getTotalLength();
\t\t\t\tconst step = Math.max(cell / 2, length / 4000);
\t\t\t\tfor (let at = 0; at <= length; at += step) {
\t\t\t\t\tconst p = mark.getPointAtLength(at).matrixTransform(fromMark);
\t\t\t\t\tseed(index, p.x, p.y);
\t\t\t\t}
\t\t\t}
\t\t\tyield;
\t\t}
\t\t// Two sweeps carry each cell's nearest seed from its neighbours (a vector distance transform): the owner is the point
\t\t// of the nearest seed, and the reach is measured to that seed across and down.
\t\tconst relax = (i, j, c, r) => {
\t\t\tif (owner[j] < 0) return;
\t\t\tconst d = Math.hypot(c - seedCol[j], r - seedRow[j]);
\t\t\tif (d < dist[i]) {
\t\t\t\tdist[i] = d;
\t\t\t\towner[i] = owner[j];
\t\t\t\tseedCol[i] = seedCol[j];
\t\t\t\tseedRow[i] = seedRow[j];
\t\t\t}
\t\t};
\t\tfor (let r = 0; r < rows; r += 1) {
\t\t\tfor (let c = 0; c < cols; c += 1) {
\t\t\t\tconst i = r * cols + c;
\t\t\t\tif (c > 0) relax(i, i - 1, c, r);
\t\t\t\tif (r > 0) {
\t\t\t\t\trelax(i, i - cols, c, r);
\t\t\t\t\tif (c > 0) relax(i, i - cols - 1, c, r);
\t\t\t\t\tif (c < cols - 1) relax(i, i - cols + 1, c, r);
\t\t\t\t}
\t\t\t}
\t\t\tfor (let c = cols - 2; c >= 0; c -= 1) relax(r * cols + c, r * cols + c + 1, c, r);
\t\t\tyield;
\t\t}
\t\tfor (let r = rows - 1; r >= 0; r -= 1) {
\t\t\tfor (let c = cols - 1; c >= 0; c -= 1) {
\t\t\t\tconst i = r * cols + c;
\t\t\t\tif (c < cols - 1) relax(i, i + 1, c, r);
\t\t\t\tif (r < rows - 1) {
\t\t\t\t\trelax(i, i + cols, c, r);
\t\t\t\t\tif (c < cols - 1) relax(i, i + cols + 1, c, r);
\t\t\t\t\tif (c > 0) relax(i, i + cols - 1, c, r);
\t\t\t\t}
\t\t\t}
\t\t\tfor (let c = 1; c < cols; c += 1) relax(r * cols + c, r * cols + c - 1, c, r);
\t\t\tyield;
\t\t}
\t\t// Runs of one owner on a row, merged down the rows into rectangles, become each point's path. Corners are rounded as
\t\t// absolute grid lines, so rectangles that meet share an edge exactly and leave no seam between them.
\t\tconst paths = points.map(() => []);
\t\t// The reach is the distance across or down to the nearest seed of the cell's own point (not of the nearest seed, which
\t\t// on a slanted mark is not the one nearest across and down): two more sweeps carry it between cells of one owner.
\t\tconst reachTo = new Float32Array(cols * rows);
\t\tfor (let i = 0; i < cols * rows; i += 1) reachTo[i] = owner[i] < 0 ? Infinity : Math.max(Math.abs((i % cols) - seedCol[i]), Math.abs(Math.floor(i / cols) - seedRow[i]));
\t\tconst carry = (i, j) => {
\t\t\tif (owner[i] === owner[j] && reachTo[j] + 1 < reachTo[i]) reachTo[i] = reachTo[j] + 1;
\t\t};
\t\tfor (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
\t\t\tconst i = r * cols + c;
\t\t\tif (c > 0) carry(i, i - 1);
\t\t\tif (r > 0) {
\t\t\t\tcarry(i, i - cols);
\t\t\t\tif (c > 0) carry(i, i - cols - 1);
\t\t\t\tif (c < cols - 1) carry(i, i - cols + 1);
\t\t\t}
\t\t}
\t\tfor (let r = rows - 1; r >= 0; r -= 1) for (let c = cols - 1; c >= 0; c -= 1) {
\t\t\tconst i = r * cols + c;
\t\t\tif (c < cols - 1) carry(i, i + 1);
\t\t\tif (r < rows - 1) {
\t\t\t\tcarry(i, i + cols);
\t\t\t\tif (c < cols - 1) carry(i, i + cols + 1);
\t\t\t\tif (c > 0) carry(i, i + cols - 1);
\t\t\t}
\t\t}
\t\t// One cell over the reach, so a seed cell's partial width never leaves the square a cell short.
\t\tconst span = Math.ceil(reach / cell) + 1;
\t\tconst at = i => (owner[i] >= 0 && reachTo[i] <= span ? owner[i] : -1);
\t\tconst n = value => Math.round(value * 10) / 10;
\t\tlet open = new Map();
\t\tfor (let r = 0; r <= rows; r += 1) {
\t\t\tconst next = new Map();
\t\t\tfor (let c = 0; r < rows && c < cols; ) {
\t\t\t\tconst o = at(r * cols + c);
\t\t\t\tlet e = c + 1;
\t\t\t\twhile (e < cols && at(r * cols + e) === o) e += 1;
\t\t\t\tif (o >= 0) {
\t\t\t\t\tconst key = o + ":" + c + ":" + e;
\t\t\t\t\tnext.set(key, open.get(key) || { o, c, e, r });
\t\t\t\t\topen.delete(key);
\t\t\t\t}
\t\t\t\tc = e;
\t\t\t}
\t\t\tfor (const run of open.values()) {
\t\t\t\tpaths[run.o].push("M" + n(box.x + run.c * cell) + " " + n(box.y + run.r * cell) + "H" + n(box.x + run.e * cell) + "V" + n(box.y + r * cell) + "H" + n(box.x + run.c * cell) + "z");
\t\t\t}
\t\t\topen = next;
\t\t\tyield;
\t\t}
\t\tlayer.replaceChildren();
\t\tpaths.forEach((d, index) => {
\t\t\tif (!d.length) return;
\t\t\tconst area = document.createElementNS(SVG_NS, "path");
\t\t\tarea.setAttribute("d", d.join(""));
\t\t\tarea.setAttribute("data-vpk-hit-area", String(index));
\t\t\tarea.vpkPoint = points[index];
\t\t\twire(area, points[index]);
\t\t\tlayer.appendChild(area);
\t\t});
\t\treturn scale;
\t}

\t// The drawing's least width (references/charts.md § Narrow screens): the page CSS's min-width, raised to what puts the
\t// chart's smallest label (font size times its own transforms, in viewBox units) at MIN_LABEL px, so a narrow figure
\t// scrolls a little further instead of shrinking its labels. Worked out per chart from its viewBox and labels; a figure
\t// that is already wider than this is unchanged. A chart nested in its frame's own svg (a story's stage) is measured in
\t// that svg's units, so the frame's least width comes out the same whatever size the stage is drawn at now.
\tfunction leastWidth(chart, frame) {
\t\tconst box = chart.viewBox && chart.viewBox.baseVal;
\t\tif (!box || !box.width) return 0;
\t\tlet smallest = Infinity;
\t\tfor (const text of chart.querySelectorAll("text, tspan")) {
\t\t\tif (!text.getClientRects().length || !text.textContent.trim()) continue;
\t\t\tlet scale = 1;
\t\t\tfor (let element = text; element && element !== chart; element = element.parentNode) {
\t\t\t\tconst own = element.transform && element.transform.baseVal.consolidate();
\t\t\t\tif (own) scale *= Math.hypot(own.matrix.a, own.matrix.b);
\t\t\t}
\t\t\tconst size = parseFloat(getComputedStyle(text).fontSize) * scale;
\t\t\tif (size > 0) smallest = Math.min(smallest, size);
\t\t}
\t\tif (smallest === Infinity) return 0;
\t\tif (frame === chart) return Math.ceil((box.width * MIN_LABEL) / smallest);
\t\tconst outer = chart.ownerSVGElement;
\t\tconst inner = chartScreenCTM(chart);
\t\tconst at = outer && outer.getScreenCTM();
\t\tconst width = outer && outer.viewBox.baseVal && outer.viewBox.baseVal.width;
\t\tif (!inner || !at || !width) return 0;
\t\treturn Math.ceil((width * MIN_LABEL) / (smallest * (Math.hypot(inner.a, inner.b) / Math.hypot(at.a, at.b))));
\t}
\tfunction fitLabels(chart, frame) {
\t\tconst least = leastWidth(chart, frame);
\t\tif (least > (parseFloat(getComputedStyle(frame).minWidth) || 0)) frame.style.minWidth = least + "px";
\t}

\t// A figure narrower than its chart scrolls sideways (references/charts.md § Narrow screens): it becomes a named region that
\t// takes focus, a hint above the drawing says there is more to the side and which way, and the focal marks (or, with no
\t// focal, the whole drawing when it fits) are scrolled into view on load. The hint is a div, never a <p>: the page's prose
\t// rule sets every p to 17 px body type. On a chart page the figure is the chart's own .chart-figure and the frame (the
\t// box whose min-width is raised) the chart. A story passes { figure, frame, focal? }: its drawings share one figure (the
\t// stage) and its hint, the frame is the box around the stage svg, and only the drawing that takes the figure (take(true),
\t// as it shows) widens the frame, names the region and aims (at focal, by default [data-vpk-focal]); take(false) by that
\t// drawing gives the figure back at rest.
\tfunction setupScroll(chart, shared) {
\t\tconst figure = shared ? shared.figure : chart.parentElement;
\t\tconst frame = shared ? shared.frame : chart;
\t\tif (!figure || !frame || (!shared && !figure.classList.contains("chart-figure"))) return { update() {}, take() {}, reveal() {} };
\t\tlet active = !shared;
\t\tif (active) fitLabels(chart, frame);
\t\tlet hint = shared ? figure.querySelector(":scope > .vpk-chart-scroll-hint") : null;
\t\tif (!hint) {
\t\t\thint = document.createElement("div");
\t\t\thint.className = "vpk-chart-scroll-hint";
\t\t\thint.setAttribute("aria-hidden", "true");
\t\t\thint.hidden = true;
\t\t\tconst back = document.createElement("span");
\t\t\tback.className = "vpk-chart-scroll-hint__back";
\t\t\tback.textContent = "← ";
\t\t\tconst on = document.createElement("span");
\t\t\ton.className = "vpk-chart-scroll-hint__on";
\t\t\ton.textContent = " →";
\t\t\thint.append(back, "Scroll sideways for more", on);
\t\t\tfigure.insertBefore(hint, frame);
\t\t}
\t\tconst named = () => (chart.getAttribute("aria-label") || (chart.ownerSVGElement && chart.ownerSVGElement.getAttribute("aria-label")) || "Chart") + ", scrolls sideways";
\t\tlet aimed = false;
\t\tlet frameRequest = 0;
\t\tfunction aim() {
\t\t\tconst visible = figure.getBoundingClientRect();
\t\t\tconst focal = [...chart.querySelectorAll((shared && shared.focal) || "[data-vpk-focal]")].map(mark => mark.getBoundingClientRect()).filter(box => box.width || box.height);
\t\t\tconst boxes = focal.length ? focal : [...chart.querySelectorAll("[data-vpk-point]")].map(point => point.getBoundingClientRect());
\t\t\tif (!boxes.length) return;
\t\t\tconst mark = { left: Math.min(...boxes.map(box => box.left)), right: Math.max(...boxes.map(box => box.right)) };
\t\t\tconst room = visible.width - (mark.right - mark.left);
\t\t\t// With no focal, the whole drawing is aimed at only when it fits; a focal wider than the figure shows its start.
\t\t\tif (room < 0) {
\t\t\t\tif (focal.length) figure.scrollLeft += mark.left - visible.left;
\t\t\t\treturn;
\t\t\t}
\t\t\t// The least scroll that brings every focal mark in, with up to 24 px to spare, so as much as possible of the start of
\t\t\t// the reading order stays.
\t\t\tconst margin = Math.min(24, room / 2);
\t\t\tif (mark.right > visible.right - margin) figure.scrollLeft += mark.right - visible.right + margin;
\t\t\telse if (mark.left < visible.left + margin) figure.scrollLeft -= visible.left + margin - mark.left;
\t\t}

\t\t// A story's point reached by keyboard comes fully into view (the least scroll, with up to 24 px to spare): focus alone
\t\t// leaves a mark that is partly in view where it is.
\t\tfunction reveal(mark) {
\t\t\tif (!shared || !active || !figure.hasAttribute("data-vpk-scroll")) return;
\t\t\tconst visible = figure.getBoundingClientRect();
\t\t\tconst box = mark.getBoundingClientRect();
\t\t\tconst margin = Math.max(0, Math.min(24, (visible.width - box.width) / 2));
\t\t\tif (box.width > visible.width) figure.scrollLeft += box.left - visible.left;
\t\t\telse if (box.right > visible.right - margin) figure.scrollLeft += box.right - visible.right + margin;
\t\t\telse if (box.left < visible.left + margin) figure.scrollLeft -= visible.left + margin - box.left;
\t\t}
\t\tfunction rest() {
\t\t\tfor (const attribute of ["data-vpk-scroll", "tabindex", "role", "aria-label"]) figure.removeAttribute(attribute);
\t\t\thint.hidden = true;
\t\t}
\t\tfunction update() {
\t\t\tframeRequest = 0;
\t\t\tif (!active) return;
\t\t\tconst room = figure.scrollWidth - figure.clientWidth;
\t\t\tif (room <= 1) {
\t\t\t\tif (figure.hasAttribute("data-vpk-scroll")) rest();
\t\t\t\treturn;
\t\t\t}
\t\t\t// The region's layout (data-vpk-scroll) applies before the first aim, so the aim measures the drawing as it is then
\t\t\t// drawn: a story's stage switches to its 8:5 scrolling frame under that attribute.
\t\t\tif (!figure.hasAttribute("data-vpk-scroll")) {
\t\t\t\tfigure.setAttribute("tabindex", "0");
\t\t\t\tfigure.setAttribute("role", "region");
\t\t\t\tfigure.setAttribute("aria-label", named());
\t\t\t\tfigure.setAttribute("data-vpk-scroll", "start");
\t\t\t\thint.hidden = false;
\t\t\t}
\t\t\tif (!aimed) {
\t\t\t\taimed = true;
\t\t\t\taim();
\t\t\t}
\t\t\tfigure.setAttribute("data-vpk-scroll", figure.scrollLeft <= 1 ? "start" : figure.scrollLeft >= room - 1 ? "end" : "middle");
\t\t}
\t\tfigure.addEventListener("scroll", () => {
\t\t\tif (active && !frameRequest) frameRequest = requestAnimationFrame(update);
\t\t}, { passive: true });
\t\tupdate();
\t\t// A drawing that takes the figure starts it from the left, with no offset left from the drawing before, widens the frame
\t\t// to its own least width and renames the region (focus on the region stays put); giving it back leaves no trace.
\t\tfunction take(on) {
\t\t\tif (!shared) return;
\t\t\tif (on) {
\t\t\t\tactive = true;
\t\t\t\tfigure.vpkScrollOwner = chart;
\t\t\t\taimed = false;
\t\t\t\tframe.style.minWidth = "";
\t\t\t\tfigure.scrollLeft = 0;
\t\t\t\tfitLabels(chart, frame);
\t\t\t\tif (figure.hasAttribute("data-vpk-scroll")) figure.setAttribute("aria-label", named());
\t\t\t\tupdate();
\t\t\t\treturn;
\t\t\t}
\t\t\tactive = false;
\t\t\tif (figure.vpkScrollOwner !== chart) return;
\t\t\tfigure.vpkScrollOwner = null;
\t\t\tframe.style.minWidth = "";
\t\t\tfigure.scrollLeft = 0;
\t\t\trest();
\t\t}
\t\treturn { update, take, reveal };
\t}

\t// Mounts the runtime on one chart root. A page mounts every [data-vpk-chart] root as it loads; a story mounts each flat
\t// step figure itself (scripts/story/story-figure-points.js) with { roving: true }: then the chart is one Tab stop, the
\t// point focused last, and the arrow keys walk its points. The handle rebuilds the hit areas (refresh, for a drawing that
\t// was not laid out when it mounted), clears the highlight (clear) and takes the chart out of the Tab order (tabbable). A story
\t// also passes scroll: { figure, frame } (setupScroll): the handle's least() is the frame width that holds the chart's
\t// labels at MIN_LABEL px, and scroll(on) makes the chart the one that owns that figure's scrolling, or gives it back.
\tlet mounted = 0;
\tfunction mount(chart, { roving = false, scroll = null } = {}) {
\t\tconst tooltip = ensureTooltip(chart, mounted++);
\t\taddHitStrokes(chart);
\t\tconst ownCasing = addCasings(chart);
\t\tconst points = Array.from(chart.querySelectorAll("[data-vpk-point]"));
\t\tconst edges = document.createElementNS(SVG_NS, "g");
\t\tedges.setAttribute("data-vpk-edge-layer", "");
\t\tedges.setAttribute("aria-hidden", "true");
\t\tchart.insertBefore(edges, chart.querySelector(":scope > [data-vpk-axis]"));
\t\tlet stop = points[0];
\t\tlet tabbable = true;
\t\tconst syncStops = () => points.forEach(point => point.setAttribute("tabindex", tabbable && point === stop ? "0" : "-1"));
\t\tconst toggles = Array.from((chart.parentElement || chart).querySelectorAll("[data-vpk-legend-toggle][data-series]"));

\t\t// One highlight for every chart: the pointed, focused or tapped point gets .is-active and nothing else changes
\t\t// (references/charts.md). A touch tap keeps its point shown until the next tap elsewhere; Escape clears it.
\t\tlet active = null;
\t\tlet hovered = null;
\t\tlet pending = null;
\t\tlet position = null;
\t\tlet frame = 0;
\t\tfunction cancelFollow() {
\t\t\tif (frame) cancelAnimationFrame(frame);
\t\t\tframe = 0;
\t\t\tpending = null;
\t\t}
\t\tconst pointerAt = event => (event && "clientX" in event ? { x: event.clientX, y: event.clientY } : null);
\t\t// A point owns its marks and its hit area; moving between them is not leaving the point.
\t\tconst owns = (point, target) => !!target && (point.contains(target) || target.vpkPoint === point);
\t\tfunction mark(point, on) {
\t\t\tpoint.classList.toggle("is-active", on);
\t\t\townCasing.get(point)?.classList.toggle("is-active", on);
\t\t\tif (on) paintEdges(chart, edges, point, ownCasing);
\t\t\telse edges.replaceChildren();
\t\t}
\t\tfunction show(point, at) {
\t\t\tif (point.closest("[hidden], [inert]")) return;
\t\t\tcancelFollow();
\t\t\tposition = at;
\t\t\tchart.dataset.vpkChartInput = at ? "pointer" : "keyboard";
\t\t\tif (active && active !== point) mark(active, false);
\t\t\tactive = point;
\t\t\tmark(point, true);
\t\t\tconst text = point.getAttribute("data-tooltip");
\t\t\tif (!text) return;
\t\t\ttooltip.textContent = text;
\t\t\ttooltip.hidden = false;
\t\t\tpoint.setAttribute("aria-describedby", tooltip.id);
\t\t\tplaceTooltip(tooltip, at, point);
\t\t}
\t\tfunction hide(point) {
\t\t\tif (point !== active) return;
\t\t\tcancelFollow();
\t\t\tactive = null;
\t\t\tmark(point, false);
\t\t\ttooltip.hidden = true;
\t\t\tpoint.removeAttribute("aria-describedby");
\t\t}
\t\tfunction follow(point, event) {
\t\t\tif (point !== active || tooltip.hidden) return;
\t\t\tpending = pointerAt(event);
\t\t\tposition = pending;
\t\t\tif (frame) return;
\t\t\tframe = requestAnimationFrame(() => {
\t\t\t\tframe = 0;
\t\t\t\tif (active && pending && !tooltip.hidden) placeTooltip(tooltip, pending, active);
\t\t\t});
\t\t}
\t\twindow.addEventListener("resize", () => {
\t\t\tif (active && !tooltip.hidden) placeTooltip(tooltip, position, active);
\t\t}, { passive: true });
\t\tdocument.addEventListener("pointerdown", event => {
\t\t\tif (active && !owns(active, event.target)) hide(active);
\t\t});
\t\tfunction enter(point, event) {
\t\t\thovered = point;
\t\t\tshow(point, pointerAt(event));
\t\t}
\t\tfunction leave(point, event) {
\t\t\tif (owns(point, event.relatedTarget)) return;
\t\t\tif (hovered === point) hovered = null;
\t\t\tif (event.pointerType !== "touch") hide(point);
\t\t}
\t\tfunction wire(area, point) {
\t\t\tarea.addEventListener("pointerenter", event => enter(point, event));
\t\t\tarea.addEventListener("pointerdown", event => show(point, pointerAt(event)));
\t\t\tarea.addEventListener("pointermove", event => follow(point, event));
\t\t\tarea.addEventListener("pointerleave", event => leave(point, event));
\t\t}

\t\tif (roving) syncStops();
\t\tpoints.forEach((point, pointIndex) => {
\t\t\tif (!roving && !point.hasAttribute("tabindex")) point.setAttribute("tabindex", "0");
\t\t\tif (!point.hasAttribute("role")) point.setAttribute("role", "button");
\t\t\tpoint.addEventListener("pointerenter", event => enter(point, event));
\t\t\tpoint.addEventListener("pointerdown", event => show(point, pointerAt(event)));
\t\t\tpoint.addEventListener("pointermove", event => follow(point, event));
\t\t\tpoint.addEventListener("pointerleave", event => leave(point, event));
\t\t\t// Focus from a click keeps the tooltip at the pointer; keyboard focus places it above the mark.
\t\t\tpoint.addEventListener("focus", () => {
\t\t\t\tif (roving && stop !== point) {
\t\t\t\t\tstop = point;
\t\t\t\t\tsyncStops();
\t\t\t\t}
\t\t\t\tif (hovered === point && active === point) return;
\t\t\t\tscroller.reveal(point);
\t\t\t\tshow(point, null);
\t\t\t});
\t\t\tpoint.addEventListener("blur", () => hide(point));
\t\t\tpoint.addEventListener("keydown", event => {
\t\t\t\tif (event.key === "Escape") {
\t\t\t\t\thide(point);
\t\t\t\t\treturn;
\t\t\t\t}
\t\t\t\tconst keyMap = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
\t\t\t\tlet nextIndex = pointIndex;
\t\t\t\tif (event.key in keyMap) nextIndex = (pointIndex + keyMap[event.key] + points.length) % points.length;
\t\t\t\telse if (event.key === "Home") nextIndex = 0;
\t\t\t\telse if (event.key === "End") nextIndex = points.length - 1;
\t\t\t\telse return;
\t\t\t\tevent.preventDefault();
\t\t\t\tpoints[nextIndex].focus();
\t\t\t});
\t\t});

\t\t// The hit-area layer is built once the entry motion has settled (a mark mid-reveal is not where it rests) and again
\t\t// whenever the drawing's scale changes by more than a tenth.
\t\tconst layer = document.createElementNS(SVG_NS, "g");
\t\tlayer.setAttribute("data-vpk-hit-layer", "");
\t\tlayer.setAttribute("aria-hidden", "true");
\t\tchart.insertBefore(layer, chart.firstChild);
\t\tlet builtAt = 0;
\t\tlet timer = 0;
\t\tlet hitFrame = 0;
\t\tconst cancelBuild = () => {
\t\t\tif (hitFrame) cancelAnimationFrame(hitFrame);
\t\t\thitFrame = 0;
\t\t};
\t\tconst build = (ready) => {
\t\t\tconst work = buildHitAreas(chart, points, layer, wire);
\t\t\tif (!scroll) {
\t\t\t\tlet next;
\t\t\t\tdo { next = work.next(); } while (!next.done);
\t\t\t\tbuiltAt = next.value || builtAt;
\t\t\t\treturn;
\t\t\t}
\t\t\tcancelBuild();
\t\t\t// Stories already accept pointers on the original marks. Add the
\t\t\t// widened targets in short slices without blocking wheel or scrub.
\t\t\tconst advance = () => {
\t\t\t\thitFrame = 0;
\t\t\t\tconst until = performance.now() + 3;
\t\t\t\tdo {
\t\t\t\t\tconst next = work.next();
\t\t\t\t\tif (next.done) {
\t\t\t\t\t\tready?.(next.value);
\t\t\t\t\t\treturn;
\t\t\t\t\t}
\t\t\t\t} while (performance.now() < until);
\t\t\t\thitFrame = requestAnimationFrame(advance);
\t\t\t};
\t\t\thitFrame = requestAnimationFrame(advance);
\t\t};
\t\tconst settled = () => Promise.all(chart.getAnimations({ subtree: true }).filter(animation => !(animation instanceof CSSTransition)).map(animation => animation.finished.catch(() => {})));
\t\tif (!scroll) (document.fonts ? document.fonts.ready : Promise.resolve()).then(settled).then(() => requestAnimationFrame(build));
\t\tconst scroller = setupScroll(chart, scroll);
\t\tif (typeof ResizeObserver === "function") {
\t\t\tnew ResizeObserver(() => {
\t\t\t\tscroller.update();
\t\t\t\tif (scroll) return;
\t\t\t\tclearTimeout(timer);
\t\t\t\ttimer = setTimeout(() => {
\t\t\t\t\tconst screen = chartScreenCTM(chart);
\t\t\t\t\tconst scale = screen ? Math.hypot(screen.a, screen.b) : 0;
\t\t\t\t\tif (builtAt && scale && Math.abs(scale - builtAt) / builtAt > 0.1) build();
\t\t\t\t}, 150);
\t\t\t}).observe(scroll ? scroll.figure : chart.parentElement || chart);
\t\t}

\t\ttoggles.forEach(toggle => {
\t\t\ttoggle.addEventListener("click", () => {
\t\t\t\tconst series = toggle.getAttribute("data-series");
\t\t\t\tconst pressed = toggle.getAttribute("aria-pressed") === "true";
\t\t\t\ttoggle.setAttribute("aria-pressed", String(!pressed));
\t\t\t\tchart.querySelectorAll('[data-series="' + series + '"]').forEach(target => {
\t\t\t\t\tif (target === toggle) return;
\t\t\t\t\ttarget.classList.toggle("is-muted", pressed);
\t\t\t\t\ttarget.setAttribute("aria-hidden", pressed ? "true" : "false");
\t\t\t\t});
\t\t\t});
\t\t});
\t\treturn Object.freeze({
\t\t\trefresh: build,
\t\t\tcancelRefresh: cancelBuild,
\t\t\tclear() {
\t\t\t\thovered = null;
\t\t\t\tif (active) hide(active);
\t\t\t},
\t\t\ttabbable(on) {
\t\t\t\ttabbable = !!on;
\t\t\t\tif (roving) syncStops();
\t\t\t},
\t\t\tleast: () => leastWidth(chart, scroll ? scroll.frame : chart),
\t\t\tscroll: on => scroller.take(!!on),
\t\t});
\t}

\t// A story's still drawing with labels (an iso illustration) has no points, but the stage shrinks its labels as it does a
\t// chart's, so it shares the stage's scroll region through the same handle a mounted chart gives a story, and nothing else:
\t// least() and scroll(on), aimed at scroll.focal. It adds no Tab stop, layer or listener to the drawing itself.
\tfunction still(chart, { scroll }) {
\t\tconst scroller = setupScroll(chart, scroll);
\t\tif (typeof ResizeObserver === "function") new ResizeObserver(() => scroller.update()).observe(scroll.figure);
\t\treturn Object.freeze({ least: () => leastWidth(chart, scroll.frame), scroll: on => scroller.take(!!on) });
\t}

\twindow.vpkChartRuntime = Object.freeze({ mount, still });
\tdocument.querySelectorAll("[data-vpk-chart]").forEach(chart => mount(chart));
})();
</script>`;
}
