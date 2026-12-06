// The inline chart runtime (references/charts.md § Wire interaction): one dependency-free <script data-vpk-chart-runtime>
// that the library refresh writes into every page with a data-vpk-chart root. Re-exported by shared.mjs.
export function buildChartInteractionScriptBlock() {
	return `<script data-vpk-chart-runtime>
(() => {
\tconst charts = document.querySelectorAll("[data-vpk-chart]");
\tif (!charts.length) return;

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
\t\tconst w = tooltip.offsetWidth;
\t\tconst h = tooltip.offsetHeight;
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
\t\ttooltip.style.left = left + "px";
\t\ttooltip.style.top = top + "px";
\t\tconst box = tooltip.getBoundingClientRect();
\t\tif (Math.abs(box.left - left) > 0.5 || Math.abs(box.top - top) > 0.5) {
\t\t\ttooltip.style.left = 2 * left - box.left + "px";
\t\t\ttooltip.style.top = 2 * top - box.top + "px";
\t\t}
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

\tcharts.forEach((chart, index) => {
\t\tconst tooltip = ensureTooltip(chart, index);
\t\taddHitStrokes(chart);
\t\tconst points = Array.from(chart.querySelectorAll("[data-vpk-point]"));
\t\tconst toggles = Array.from((chart.parentElement || chart).querySelectorAll("[data-vpk-legend-toggle][data-series]"));

\t\t// One highlight for every chart: the pointed, focused or tapped point gets .is-active and nothing else changes
\t\t// (references/charts.md). A touch tap keeps its point shown until the next tap elsewhere; Escape clears it.
\t\tlet active = null;
\t\tlet hovered = null;
\t\tlet pending = null;
\t\tlet frame = 0;
\t\tconst pointerAt = event => (event && "clientX" in event ? { x: event.clientX, y: event.clientY } : null);
\t\tfunction show(point, at) {
\t\t\tif (active && active !== point) active.classList.remove("is-active");
\t\t\tactive = point;
\t\t\tpoint.classList.add("is-active");
\t\t\tconst text = point.getAttribute("data-tooltip");
\t\t\tif (!text) return;
\t\t\ttooltip.textContent = text;
\t\t\ttooltip.hidden = false;
\t\t\tpoint.setAttribute("aria-describedby", tooltip.id);
\t\t\tplaceTooltip(tooltip, at, point);
\t\t}
\t\tfunction hide(point) {
\t\t\tif (point !== active) return;
\t\t\tactive = null;
\t\t\tpoint.classList.remove("is-active");
\t\t\ttooltip.hidden = true;
\t\t\tpoint.removeAttribute("aria-describedby");
\t\t}
\t\tfunction follow(point, event) {
\t\t\tif (point !== active || tooltip.hidden) return;
\t\t\tpending = pointerAt(event);
\t\t\tif (frame) return;
\t\t\tframe = requestAnimationFrame(() => {
\t\t\t\tframe = 0;
\t\t\t\tif (active && pending && !tooltip.hidden) placeTooltip(tooltip, pending, active);
\t\t\t});
\t\t}
\t\tdocument.addEventListener("pointerdown", event => {
\t\t\tif (active && !active.contains(event.target)) hide(active);
\t\t});

\t\tpoints.forEach((point, pointIndex) => {
\t\t\tif (!point.hasAttribute("tabindex")) point.setAttribute("tabindex", "0");
\t\t\tif (!point.hasAttribute("role")) point.setAttribute("role", "button");
\t\t\tpoint.addEventListener("pointerenter", event => {
\t\t\t\thovered = point;
\t\t\t\tshow(point, pointerAt(event));
\t\t\t});
\t\t\tpoint.addEventListener("pointerdown", event => show(point, pointerAt(event)));
\t\t\tpoint.addEventListener("pointermove", event => follow(point, event));
\t\t\tpoint.addEventListener("pointerleave", event => {
\t\t\t\tif (hovered === point) hovered = null;
\t\t\t\tif (event.pointerType !== "touch") hide(point);
\t\t\t});
\t\t\t// Focus from a click keeps the tooltip at the pointer; keyboard focus places it above the mark.
\t\t\tpoint.addEventListener("focus", () => {
\t\t\t\tif (hovered === point && active === point) return;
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
\t});
})();
</script>`;
}
