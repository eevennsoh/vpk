import { inlineIcon } from "./icons.mjs";

// Inline @atlaskit arrow glyphs baked in at build time for the pure-HTML pager (no React import).
const ICON_ARROW_UP = inlineIcon("arrow-up", { size: 12 });
const ICON_ARROW_DOWN = inlineIcon("arrow-down", { size: 12 });

function ensureBodyAttribute(html, name, value = null) {
	const bodyOpen = /<body\b([^>]*)>/i.exec(html);
	if (!bodyOpen) return html;
	const tag = bodyOpen[0];
	const attrPattern = new RegExp(`\\s${name}(?:=["'][^"']*["'])?`, "i");
	if (attrPattern.test(tag)) return html;
	const attribute = value === null ? name : `${name}="${value}"`;
	return html.replace(tag, tag.replace(/>$/, ` ${attribute}>`));
}

function escapeRegExp(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function injectStyle(html, css, marker) {
	if (html.includes(marker)) {
		const markerPattern = escapeRegExp(marker);
		return html.replace(
			new RegExp(`\\n?/\\* ${markerPattern} \\*/[\\s\\S]*?(?=\\n</style>)`, "i"),
			`\n${css}`,
		);
	}
	return html.replace(/<\/style>/i, `\n${css}\n</style>`);
}

function injectBodyScript(html, js, marker) {
	if (html.includes(marker)) {
		const markerPattern = escapeRegExp(marker);
		return html.replace(
			new RegExp(`\\n?<script\\b(?=[^>]*\\b${markerPattern}\\b)[^>]*>[\\s\\S]*?</script>\\s*`, "i"),
			`\n<script ${marker}>\n${js}\n</script>\n`,
		);
	}
	return html.replace(/<\/body>/i, `\n<script ${marker}>\n${js}\n</script>\n</body>`);
}

// The section pager the library refresh gives demos and index.html: previous/next, a counter, a progress ring and a
// positional feedback without moving or dimming text. Stories set data-vpk-docnav="off" and carry their own navigation.
export function buildDocNavCss() {
	return `/* vpk presentation mode */
@media screen {
\t.docnav-controls {
\t\talign-items: center;
\t\tbackdrop-filter: blur(10px);
\t\tbackground: var(--vpk-control-surface);
\t\tborder: var(--stroke-rule) solid var(--vpk-control-border);
\t\tborder-radius: var(--radius-round);
\t\tbottom: 24px;
\t\tbox-shadow: none;
\t\tdisplay: flex;
\t\tfont-family: var(--font-mono);
\t\tgap: var(--space-4);
\t\tletter-spacing: 0;
\t\tpadding: var(--space-4);
\t\tposition: fixed;
\t\tright: var(--vpk-pager-right, 24px);
\t\t/* Above the scroll fade, below the lightbox overlay. */
\t\tz-index: 2147483001;
\t}

\t.docnav-controls button {
\t\talign-items: center;
\t\tbackground: transparent;
\t\tborder: var(--stroke-rule) solid var(--vpk-control-border);
\t\tborder-radius: var(--radius-round);
\t\tcolor: var(--vpk-control-text);
\t\tcursor: pointer;
\t\tdisplay: flex;
\t\tfont-family: var(--font-mono);
\t\tfont-size: var(--size-lead);
\t\theight: 24px;
\t\tjustify-content: center;
\t\tline-height: var(--leading-flat);
\t\tpadding: 0;
\t\twidth: 24px;
\t}

\t.docnav-controls button svg {
\t\tdisplay: block;
\t}

\t.docnav-controls button:hover,
\t.docnav-controls button:focus-visible {
\t\tbackground: var(--vpk-control-surface-hover);
\t\tcolor: var(--vpk-control-text-strong);
\t\toutline: none;
\t}

\t.docnav-controls button:disabled {
\t\tcursor: default;
\t\topacity: var(--opacity-faint);
\t}

\t.docnav-counter {
\t\tcolor: var(--vpk-control-text);
\t\tfont-family: var(--font-mono);
\t\tfont-size: var(--size-caption);
\t\tfont-variant-numeric: tabular-nums;
\t\tmin-width: 40px;
\t\ttext-align: center;
\t}

\t.vpk-nav-next-wrap {
\t\talign-items: center;
\t\tdisplay: grid;
\t\theight: 24px;
\t\tjustify-items: center;
\t\tposition: relative;
\t\twidth: 24px;
\t}

\t.vpk-nav-next-wrap button {
\t\tposition: relative;
\t\tz-index: 1;
\t}

\t.vpk-nav-progress {
\t\tinset: 0;
\t\tpointer-events: none;
\t\tposition: absolute;
\t\ttransform: rotate(-90deg);
\t\tz-index: 2;
\t}

\t.vpk-nav-progress__arc {
\t\tfill: none;
\t\tstroke: var(--ink);
\t\tstroke-dasharray: var(--vpk-progress-circumference, 72.26);
\t\tstroke-dashoffset: var(--vpk-progress-offset, 72.26);
\t\tstroke-linecap: round;
\t\tstroke-width: var(--stroke-rule);
\t\topacity: 0;
\t\ttransition: stroke-dashoffset var(--vpk-dur-fast) var(--vpk-ui-move);
\t}

\tbody[data-vpk-docnav] main > section {
\t\tscroll-margin-top: 32px;
\t}
}

@media (prefers-reduced-motion: reduce) {
\t.vpk-nav-progress__arc {
\t\ttransition: none !important;
\t}
}

@media print {
\t.docnav-controls {
\t\tdisplay: none !important;
\t}

\tbody[data-vpk-docnav] main > section {
\t\tanimation: none !important;
\t\ttransition: none !important;
\t\ttransform: none !important;
\t\topacity: 1 !important;
\t\tfilter: none !important;
\t}
}`;
}

export function buildDocNavJs() {
	return `(() => {
\tif (!document.body.matches('[data-vpk-docnav]:not([data-vpk-docnav="off"])')) return;
\tconst sectionTargets = [...document.querySelectorAll('main > section')]
\t\t.filter(el => el.getBoundingClientRect().height > 0);
\tconst targets = sectionTargets.length >= 2
\t\t? sectionTargets
\t\t: [...document.querySelectorAll('main h1, main h2, main section[id]')]
\t\t\t.filter(el => el.getBoundingClientRect().height > 0);
\tif (targets.length < 2) return;
\tlet activeIndex = 0;

\tfunction progressSvg() {
\t\treturn '<svg class="vpk-nav-progress" data-vpk-progress-ring aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle class="vpk-nav-progress__arc" data-vpk-progress-arc cx="12" cy="12" r="11.5"></circle></svg>';
\t}

\tconst controls = document.createElement('nav');
\tcontrols.className = 'docnav-controls';
\tcontrols.setAttribute('aria-label', 'Document section navigation');
\tcontrols.innerHTML = '<button type="button" data-docnav-prev aria-label="Previous section">' + ${JSON.stringify(ICON_ARROW_UP)} + '</button><span class="docnav-counter" aria-live="polite"></span><span class="vpk-nav-next-wrap"><button type="button" data-docnav-next aria-label="Next section">' + ${JSON.stringify(ICON_ARROW_DOWN)} + '</button>' + progressSvg() + '</span>';
\tdocument.body.appendChild(controls);

\tconst prevButton = controls.querySelector('[data-docnav-prev]');
\tconst nextButton = controls.querySelector('[data-docnav-next]');
\tconst counter = controls.querySelector('.docnav-counter');
\tconst arc = controls.querySelector('[data-vpk-progress-arc]');

\tfunction updateControls() {
\t\tprevButton.disabled = activeIndex === 0;
\t\tnextButton.disabled = activeIndex === targets.length - 1;
\t\tcounter.textContent = String(activeIndex + 1).padStart(2, '0') + ' / ' + String(targets.length).padStart(2, '0');
\t\tconst radius = Number(arc.getAttribute('r') || 11.5);
\t\tconst circumference = 2 * Math.PI * radius;
\t\tconst progress = activeIndex / (targets.length - 1);
\t\tarc.style.setProperty('--vpk-progress-circumference', String(circumference));
\t\tarc.style.setProperty('--vpk-progress-offset', String(circumference * (1 - progress)));
\t\tarc.style.opacity = progress <= 0 ? '0' : '1';
\t}

\tfunction setActive(index, animate = false) {
\t\tactiveIndex = Math.max(0, Math.min(targets.length - 1, index));
\t\tarc.style.transition = animate ? '' : 'none';
\t\ttargets.forEach((target, targetIndex) => {
\t\t\ttarget.classList.toggle('is-docnav-active', targetIndex === activeIndex);
\t\t});
\t\tupdateControls();
\t\tdocument.body.dataset.docnavReady = 'true';
\t}

\tfunction currentIndex() {
\t\tconst doc = document.documentElement;
\t\tconst maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
\t\t// At (or effectively at) the bottom, the final sections sit in the non-scrollable
\t\t// zone and their tops never reach the activation line, so snap to the last target.
\t\tif (maxScroll - window.scrollY <= 2) return targets.length - 1;
\t\tconst y = window.scrollY + 80;
\t\tlet selected = 0;
\t\ttargets.forEach((target, index) => {
\t\t\tif (target.getBoundingClientRect().top + window.scrollY <= y) selected = index;
\t\t});
\t\treturn selected;
\t}

\tfunction go(delta, pointer = false) {
\t\tconst next = Math.max(0, Math.min(targets.length - 1, activeIndex + delta));
\t\tsetActive(next, pointer && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
\t\ttargets[next].scrollIntoView({ block: 'start', behavior: 'instant' });
\t}

\tprevButton.addEventListener('click', event => go(-1, event.detail > 0));
\tnextButton.addEventListener('click', event => go(1, event.detail > 0));

\tdocument.addEventListener('keydown', event => {
\t\tif (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
\t\tconst control = event.target?.closest?.('a, button, input, textarea, select, summary, video, [role="button"], [role="slider"], [role="tab"], [role="listbox"], [contenteditable]:not([contenteditable="false"])');
\t\tif (control) return;
\t\tif (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
\t\tevent.preventDefault();
\t\tgo(event.key === 'ArrowDown' ? 1 : -1);
\t});

\tdocument.addEventListener('scroll', () => {
\t\tconst index = currentIndex();
\t\tif (index !== activeIndex) setActive(index);
\t}, { passive: true });
\tsetActive(currentIndex());
})();`;
}

export function retrofitDocumentNav(html) {
	if (/<body\b[^>]*\bdata-vpk-docnav=["']off["']/i.test(html)) return html;
	let out = ensureBodyAttribute(html, "data-vpk-motion", "document");
	out = ensureBodyAttribute(out, "data-vpk-docnav", "true");
	out = injectStyle(out, buildDocNavCss(), "vpk presentation mode");
	out = injectBodyScript(out, buildDocNavJs(), "data-vpk-docnav-runtime");
	return out;
}
