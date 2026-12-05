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

export function buildDocNavCss() {
	return `/* vpk presentation mode */
.speaker-notes {
\tdisplay: none !important;
}

@media screen {
\tbody[data-vpk-motion="deck"] {
\t\tbackground: var(--paper-background);
\t\toverflow: hidden;
\t}

\tbody[data-vpk-motion="deck"] main {
\t\theight: 100vh;
\t\tpadding: 0;
\t\tposition: relative;
\t\twidth: 100vw;
\t}

\tbody[data-vpk-motion="deck"] .slide {
\t\t--vpk-slide-rest-transform: translate(-50%, -50%) scale(var(--vpk-slide-scale, 1));
\t\t--vpk-slide-enter-from: translate(calc(-50% + 24px), -50%) scale(var(--vpk-slide-scale, 1));
\t\t--vpk-slide-enter-to: var(--vpk-slide-rest-transform);
\t\tdisplay: none;
\t\tleft: 50%;
\t\tposition: absolute;
\t\ttop: 50%;
\t\ttransform: var(--vpk-slide-rest-transform);
\t\ttransform-origin: center center;
\t}

\tbody[data-vpk-motion="deck"]:not([data-vpk-deck-ready="true"]) .slide:first-of-type,
\tbody[data-vpk-motion="deck"] .slide.is-active {
\t\tdisplay: block;
\t}

\tbody[data-vpk-motion="deck"] .slide.is-active {
\t\tanimation: vpk-slide-in var(--vpk-dur-enter) var(--ease-out) both;
\t}

\tbody[data-vpk-motion="deck"] .slide.is-leaving {
\t\tanimation: vpk-slide-out var(--vpk-dur-slide-out) var(--ease-out) both;
\t}

\t.vpk-slide-counter,
\t.docnav-controls {
\t\talign-items: center;
\t\tbackdrop-filter: blur(10px);
\t\tbackground: var(--vpk-control-surface, color-mix(in srgb, var(--paper) 88%, transparent));
\t\tborder: 1px solid var(--vpk-control-border, var(--rule));
\t\tborder-radius: 999px;
\t\tbottom: 24px;
\t\tbox-shadow: none;
\t\tdisplay: flex;
\t\tfont-family: var(--font-mono);
\t\tgap: 4px;
\t\tletter-spacing: 0;
\t\tpadding: 4px;
\t\tposition: fixed;
\t\tright: var(--vpk-pager-right, 24px);
\t\t/* Above the scroll fade, below the lightbox overlay. */
\t\tz-index: 2147483001;
\t}

\t.vpk-slide-counter button,
\t.docnav-controls button {
\t\talign-items: center;
\t\tbackground: transparent;
\t\tborder: 1px solid var(--vpk-control-border, var(--rule));
\t\tborder-radius: 999px;
\t\tcolor: var(--vpk-control-text, var(--muted-text));
\t\tcursor: pointer;
\t\tdisplay: flex;
\t\tfont-family: var(--font-mono);
\t\tfont-size: 18px;
\t\theight: 24px;
\t\tjustify-content: center;
\t\tline-height: 1;
\t\tpadding: 0;
\t\twidth: 24px;
\t}

\t.vpk-slide-counter button svg,
\t.docnav-controls button svg {
\t\tdisplay: block;
\t}

\t.vpk-slide-counter button:hover,
\t.vpk-slide-counter button:focus-visible,
\t.docnav-controls button:hover,
\t.docnav-controls button:focus-visible {
\t\tbackground: var(--vpk-control-surface-hover, var(--accent-soft));
\t\tcolor: var(--vpk-control-text-strong, var(--ink));
\t\toutline: none;
\t}

\t.vpk-slide-counter button:disabled,
\t.docnav-controls button:disabled {
\t\tcursor: default;
\t\topacity: 0.35;
\t}

\t.vpk-nav-counter,
\t.docnav-counter {
\t\tcolor: var(--vpk-control-text, var(--muted-text));
\t\tfont-family: var(--font-mono);
\t\tfont-size: 11px;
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
\t\tstroke-width: 1;
\t}

\t.vpk-nav-progress__arc {
\t\tstroke: var(--ink);
\t\tstroke-dasharray: var(--vpk-progress-circumference, 72.26);
\t\tstroke-dashoffset: var(--vpk-progress-offset, 72.26);
\t\tstroke-linecap: round;
\t\topacity: 0;
\t\ttransition: stroke-dashoffset 180ms var(--ease-out);
\t}

\tbody[data-vpk-docnav] main > section {
\t\tscroll-margin-top: 32px;
\t\ttransition:
\t\t\topacity 560ms var(--ease-out),
\t\t\tfilter 560ms var(--ease-out),
\t\t\ttransform 420ms var(--ease-out);
\t}

\tbody[data-vpk-docnav][data-docnav-focus="true"] main > section:not(.is-docnav-active) {
\t\topacity: 0.34 !important;
\t\tfilter: grayscale(0.14) !important;
\t}

\tbody[data-vpk-docnav][data-docnav-focus="true"] main > section.is-docnav-active {
\t\topacity: 1 !important;
\t\tfilter: none !important;
\t\ttransform: translateY(-2px) !important;
\t}

\thtml[data-vpk-presenter="true"],
\thtml[data-vpk-presenter="true"] body {
\t\theight: 100%;
\t\toverflow: hidden;
\t}

\tbody.vpk-presenter-window {
\t\tbackground: var(--paper-background);
\t\tcolor: var(--ink);
\t\tfont-family: var(--font-body);
\t}

\t.vpk-presenter {
\t\tdisplay: grid;
\t\tgap: 24px;
\t\tgrid-template-columns: minmax(0, 1fr) minmax(280px, 0.44fr);
\t\theight: 100vh;
\t\tpadding: 24px;
\t}

\t.vpk-presenter-preview,
\t.vpk-presenter-notes {
\t\tbackground: var(--surface-raised);
\t\tborder: 1px solid var(--rule);
\t\tbox-shadow: var(--shadow);
\t\tmin-width: 0;
\t\tpadding: 18px;
\t}

\t.vpk-presenter-preview-frame {
\t\talign-items: center;
\t\taspect-ratio: 280 / 158;
\t\tbackground: var(--paper);
\t\tborder: 1px solid var(--rule);
\t\tdisplay: flex;
\t\tjustify-content: center;
\t\toverflow: hidden;
\t}

\t.vpk-presenter-preview-frame .slide {
\t\tdisplay: block !important;
\t\tposition: static !important;
\t\ttransform: scale(0.28) !important;
\t\ttransform-origin: center center !important;
\t}

\t.vpk-presenter-kicker {
\t\tcolor: var(--muted-text);
\t\tfont-family: var(--font-body);
\t\tfont-size: 13px;
\t\tletter-spacing: 0;
\t\tmargin-bottom: 10px;
\t\ttext-transform: none;
\t}

\t.vpk-presenter-notes-text {
\t\tfont-size: 22px;
\t\tline-height: 1.45;
\t\twhite-space: pre-wrap;
\t}

\t.vpk-presenter-timer {
\t\tcolor: var(--muted-text);
\t\tfont-family: var(--font-mono);
\t\tfont-size: 14px;
\t\tmargin-top: 20px;
\t}

\tbody.vpk-presenter-window .vpk-theme-toggle {
\t\tdisplay: none !important;
\t}
}

@media (prefers-reduced-motion: reduce) {
\t.vpk-nav-progress__arc {
\t\ttransition: none !important;
\t}
}

@media print {
\t.speaker-notes,
\t.vpk-slide-counter,
\t.docnav-controls,
\t.vpk-presenter {
\t\tdisplay: none !important;
\t}

\tbody[data-vpk-motion="deck"] .slide,
\tbody[data-vpk-docnav] main > section {
\t\tanimation: none !important;
\t\ttransition: none !important;
\t\ttransform: none !important;
\t}

\tbody[data-vpk-docnav] main > section {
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
\tconst channel = (() => {
\t\ttry { return new BroadcastChannel('vpk-deck'); }
\t\tcatch { return null; }
\t})();
\tlet activeIndex = readPresenterIndex();
\tlet focusTimer = 0;
\tlet manualTimer = 0;
\tlet presenterWindow = null;
\tlet startedAt = Date.now();
\tlet controls = null;
\tlet lastBroadcastIndex = -1;

\tfunction readPresenterIndex() {
\t\tconst match = location.hash.match(/presenter-section-(\\d+)/);
\t\tif (!match) return 0;
\t\treturn Math.max(0, Math.min(targets.length - 1, Number(match[1]) - 1));
\t}

\tfunction sectionTitle(section) {
\t\treturn (section.querySelector('h1,h2,h3,.title')?.textContent || 'Section').trim();
\t}

\tfunction sectionNotes(section) {
\t\treturn (section.querySelector('.speaker-notes')?.textContent || '').trim() || 'No speaker notes for this section.';
\t}

\tfunction progressSvg() {
\t\treturn '<svg class="vpk-nav-progress" data-vpk-progress-ring aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle class="vpk-nav-progress__arc" data-vpk-progress-arc cx="12" cy="12" r="11.5"></circle></svg>';
\t}

\tfunction clonePreview(section) {
\t\tconst clone = section?.cloneNode(true);
\t\tclone?.querySelectorAll('.speaker-notes').forEach(note => note.remove());
\t\treturn clone;
\t}

\tfunction broadcast() {
\t\tif (activeIndex === lastBroadcastIndex) return;
\t\tlastBroadcastIndex = activeIndex;
\t\tconst payload = { type: 'state', index: activeIndex, total: targets.length, title: sectionTitle(targets[activeIndex]), notes: sectionNotes(targets[activeIndex]) };
\t\ttry { channel?.postMessage(payload); } catch { /* noop */ }
\t\ttry { presenterWindow?.postMessage({ source: 'vpk-deck', ...payload }, '*'); } catch { /* noop */ }
\t}

\tfunction updateControls() {
\t\tif (!controls) return;
\t\tconst prevButton = controls.querySelector('[data-docnav-prev]');
\t\tconst nextButton = controls.querySelector('[data-docnav-next]');
\t\tconst counter = controls.querySelector('.docnav-counter');
\t\tconst arc = controls.querySelector('[data-vpk-progress-arc]');
\t\tif (prevButton) prevButton.disabled = activeIndex === 0;
\t\tif (nextButton) nextButton.disabled = activeIndex === targets.length - 1;
\t\tif (counter) counter.textContent = String(activeIndex + 1).padStart(2, '0') + ' / ' + String(targets.length).padStart(2, '0');
\t\tif (arc) {
\t\t\tconst radius = Number(arc.getAttribute('r') || 11.5);
\t\t\tconst circumference = 2 * Math.PI * radius;
\t\t\tconst progress = targets.length <= 1 ? 0 : activeIndex / (targets.length - 1);
\t\t\tarc.style.setProperty('--vpk-progress-circumference', String(circumference));
\t\t\tarc.style.setProperty('--vpk-progress-offset', String(circumference * (1 - progress)));
\t\t\tarc.style.opacity = progress <= 0 ? '0' : '1';
\t\t}
\t}

\tfunction buildPresenter() {
\t\tdocument.documentElement.dataset.vpkPresenter = 'true';
\t\tdocument.body.className = (document.body.className + ' vpk-presenter-window').trim();
\t\tdocument.body.innerHTML = '<main class="vpk-presenter"><section class="vpk-presenter-preview"><p class="vpk-presenter-kicker">Next section</p><div class="vpk-presenter-preview-frame" data-vpk-next-preview></div></section><section class="vpk-presenter-notes"><p class="vpk-presenter-kicker" data-vpk-presenter-title></p><div class="vpk-presenter-notes-text" data-vpk-presenter-notes contenteditable="true" role="textbox" aria-label="Speaker notes" spellcheck="false"></div><p class="vpk-presenter-timer" data-vpk-presenter-timer></p></section></main>';
\t\tconst title = document.querySelector('[data-vpk-presenter-title]');
\t\tconst notes = document.querySelector('[data-vpk-presenter-notes]');
\t\tconst timer = document.querySelector('[data-vpk-presenter-timer]');
\t\tconst preview = document.querySelector('[data-vpk-next-preview]');
\t\tfunction render(payload = {}) {
\t\t\tconst current = payload.index ?? activeIndex;
\t\t\tconst bounded = Math.max(0, Math.min(targets.length - 1, current));
\t\t\tconst next = clonePreview(targets[Math.min(targets.length - 1, bounded + 1)]);
\t\t\tif (title) title.textContent = 'Section ' + String(bounded + 1) + ' / ' + targets.length + ' - ' + (payload.title || sectionTitle(targets[bounded]));
\t\t\tif (notes) notes.textContent = payload.notes || sectionNotes(targets[bounded]);
\t\t\tif (preview) {
\t\t\t\tpreview.textContent = '';
\t\t\t\tif (next) preview.append(next);
\t\t\t}
\t\t}
\t\trender();
\t\tsetInterval(() => {
\t\t\tconst elapsed = Math.floor((Date.now() - startedAt) / 1000);
\t\t\tif (timer) timer.textContent = Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0');
\t\t}, 500);
\t\tchannel?.addEventListener('message', event => {
\t\t\tif (event.data?.type === 'state') render(event.data);
\t\t});
\t\twindow.addEventListener('message', event => {
\t\t\tif (event.data?.source === 'vpk-deck' && event.data?.type === 'state') render(event.data);
\t\t});
\t\tdocument.addEventListener('keydown', event => {
\t\t\tif (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
\t\t\t\tif (channel) channel.postMessage({ type: 'request', delta: 1 });
\t\t\t}
\t\t\tif (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
\t\t\t\tif (channel) channel.postMessage({ type: 'request', delta: -1 });
\t\t\t}
\t\t});
\t}

\tif (location.hash.startsWith('#presenter')) {
\t\tbuildPresenter();
\t\treturn;
\t}

\tcontrols = document.createElement('nav');
\tcontrols.className = 'docnav-controls';
\tcontrols.setAttribute('aria-label', 'Document section navigation');
\tcontrols.innerHTML = '<button type="button" data-docnav-prev aria-label="Previous section">' + ${JSON.stringify(ICON_ARROW_UP)} + '</button><span class="docnav-counter" aria-live="polite"></span><span class="vpk-nav-next-wrap"><button type="button" data-docnav-next aria-label="Next section">' + ${JSON.stringify(ICON_ARROW_DOWN)} + '</button>' + progressSvg() + '</span>';
\tdocument.body.appendChild(controls);

\tconst prevButton = controls.querySelector('[data-docnav-prev]');
\tconst nextButton = controls.querySelector('[data-docnav-next]');

\tfunction setActive(index, shouldBroadcast = true) {
\t\tactiveIndex = Math.max(0, Math.min(targets.length - 1, index));
\t\ttargets.forEach((target, targetIndex) => {
\t\t\ttarget.classList.toggle('is-docnav-active', targetIndex === activeIndex);
\t\t});
\t\tupdateControls();
\t\tdocument.body.dataset.docnavReady = 'true';
\t\tif (shouldBroadcast) broadcast();
\t}

\tfunction setFocusMode() {
\t\tdocument.body.dataset.docnavFocus = 'true';
\t\tclearTimeout(focusTimer);
\t\tfocusTimer = window.setTimeout(() => {
\t\t\tdelete document.body.dataset.docnavFocus;
\t\t}, 1800);
\t}

\tfunction releaseFocusModeSoon() {
\t\tclearTimeout(manualTimer);
\t\tmanualTimer = window.setTimeout(() => {
\t\t\tdelete document.body.dataset.docnavFocus;
\t\t}, 120);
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

\tfunction go(delta) {
\t\tconst next = Math.max(0, Math.min(targets.length - 1, currentIndex() + delta));
\t\tsetActive(next);
\t\tsetFocusMode();
\t\ttargets[next].scrollIntoView({ block: 'start', behavior: 'smooth' });
\t}

\tprevButton.addEventListener('click', () => go(-1));
\tnextButton.addEventListener('click', () => go(1));

\tdocument.addEventListener('keydown', event => {
\t\tif (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
\t\tconst editable = event.target?.closest?.('input, textarea, select, [contenteditable="true"]');
\t\tif (editable) return;
\t\tif (event.key.toLowerCase() === 'p') { event.preventDefault(); openPresenter(); return; }
\t\tif (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
\t\tevent.preventDefault();
\t\tconst delta = event.key === 'ArrowDown' ? 1 : -1;
\t\tgo(delta);
\t});

\tfunction openPresenter() {
\t\tconst url = new URL(location.href);
\t\turl.hash = 'presenter-section-' + String(activeIndex + 1);
\t\ttry { presenterWindow = window.open(url.href, 'vpk-presenter', 'popup,width=1180,height=760'); }
\t\tcatch { /* noop */ }
\t}

\tchannel?.addEventListener('message', event => {
\t\tif (event.data?.type === 'request') go(Number(event.data.delta || 0));
\t});
\tdocument.addEventListener('scroll', () => setActive(currentIndex()), { passive: true });
\tdocument.addEventListener('wheel', releaseFocusModeSoon, { passive: true });
\tdocument.addEventListener('touchstart', releaseFocusModeSoon, { passive: true });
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
