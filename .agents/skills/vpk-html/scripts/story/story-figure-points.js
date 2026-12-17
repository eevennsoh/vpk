(() => {
	// Live step figures: story-figures.mjs keeps a flat chart’s or diagram’s points, and the shared chart runtime
	// (data-vpk-chart-runtime, references/charts.md) mounts on each such drawing here, so the drawing on show answers the
	// pointer, a tap and the keyboard exactly as on its own page. Only the shown drawing is live: it takes the pointer and is
	// one Tab stop (its last focused point; the arrow keys, Home and End walk its points, Escape clears), while every other
	// drawing is out of the Tab order, hidden from assistive technology and cleared. Print clears the highlight before the
	// stills are drawn, and the runtime’s hit and edge layers stay out of thumbnails and stills (data-story-snapshot-skip).
	// An iso illustration stays a still, but its labels shrink with the stage like a chart’s, so it takes the same stage
	// scrolling through the runtime’s still() handle, aimed at its accent part; it adds no Tab stop and never takes the pointer.
	const root = document.querySelector('#story-hero [data-vpk-figure="story-figures"]');
	const runtime = window.vpkChartRuntime;
	if (!root || !runtime) return;
	const hero = root.closest('#story-hero');
	const stage = root.querySelector('svg[data-story-figures]');
	// The frame around the stage svg and the stage box that scrolls it: a drawing whose labels the stage would shrink under
	// 11 px widens the frame and the stage scrolls sideways, owned by the chart runtime (charts.md § Narrow screens).
	const box = root.querySelector('.story-figures-frame');
	const scroller = box?.parentElement ?? null;
	// An iso opens on its accent part and that part’s label, as a chart opens on its focal marks.
	const ISO_FOCAL = '[data-vpk-iso-focal], [data-vpk-iso-label-for][data-vpk-iso-accent]';
	const charts = new Map();
	for (const layer of stage.querySelectorAll(':scope > [data-story-figure]')) {
		const svg = layer.querySelector(':scope > svg');
		const index = Number(layer.dataset.storyFigure);
		if (layer.hasAttribute('data-story-points') && svg?.querySelector('[data-vpk-point]')) {
			const handle = runtime.mount(svg, { roving: true, scroll: box ? { figure: scroller, frame: box } : null });
			for (const own of svg.querySelectorAll(':scope > :is([data-vpk-hit-layer], [data-vpk-edge-layer])')) own.setAttribute('data-story-snapshot-skip', '');
			charts.set(index, { layer, svg, handle, built: false, tall: 0, shift: 0 });
		} else if (box && runtime.still && svg?.hasAttribute('data-vpk-iso')) {
			charts.set(index, { layer, svg, handle: runtime.still(svg, { scroll: { figure: scroller, frame: box, focal: ISO_FOCAL } }), still: true, tall: 0, shift: 0 });
		}
	}
	if (!charts.size) return;
	let printing = false;
	let pending = null;
	let timer = 0;
	let refocus = 0;
	let scrolling = null;
	let placing = false;
	let band = 0;
	const shownChart = () => (printing ? null : charts.get(Number(root.dataset.storyFigureIndex) || 0) ?? null);
	// Hit areas are measured on the drawing as laid out, so they are rebuilt once a drawing shows and after the stage resizes.
	const build = chart => {
		if (pending === chart) return;
		pending?.handle.cancelRefresh();
		pending = chart;
		chart?.handle.refresh(scale => {
			chart.built = Boolean(scale);
			pending = null;
		});
	};
	function sync() {
		const shown = shownChart();
		const live = shown?.still || root.hasAttribute('data-story-moving') ? null : shown;
		for (const chart of charts.values()) {
			if (chart.still) continue;
			const on = chart === live;
			if (on !== chart.layer.hasAttribute('data-story-live')) {
				chart.layer.toggleAttribute('data-story-live', on);
				chart.handle.tabbable(on);
				if (on) chart.svg.removeAttribute('aria-hidden');
				else {
					chart.handle.clear();
					chart.svg.setAttribute('aria-hidden', 'true');
				}
			}
		}
		// The stage names the drawing; a live one is a group of buttons, a still an image.
		const role = live ? 'group' : 'img';
		if (stage.getAttribute('role') !== role) stage.setAttribute('role', role);
		build(live && !live.built ? live : null);
		if (!refocus && [...charts.values()].some(chart => chart !== live && !chart.still && chart.layer.contains(document.activeElement))) refocus = requestAnimationFrame(moveFocus);
		if (!placing) {
			placing = true;
			queueMicrotask(placeScroll);
		}
	}
	// The shown drawing takes the stage’s scrolling, and the one before gives it back. It runs after the task, so the player’s
	// snapshots (a seek to each step and back, all in one task) never reset the reader’s scroll, and before the frame is drawn.
	function placeScroll() {
		placing = false;
		const shown = shownChart();
		if (shown === scrolling) return;
		shown?.handle.scroll(true);
		scrolling?.handle.scroll(false);
		scrolling = shown;
		show();
		reserve();
	}
	// The frame shows only the scrolling drawing’s own height, so its hint sits directly above it; a still’s art is moved to
	// the middle of that band.
	function show() {
		const tall = scrolling?.tall ?? 0;
		if (tall) scroller.style.setProperty('--story-figure-shown', `${tall}px`);
		else scroller?.style.removeProperty('--story-figure-shown');
		if (tall && scrolling.shift) scroller.style.setProperty('--story-figure-shift', `${scrolling.shift}px`);
		else scroller?.style.removeProperty('--story-figure-shift');
	}
	// A still’s painted extent in stage units, top and bottom: its viewBox holds the kit’s empty margin round the scene and
	// labels. A live chart’s band stays its viewBox, which its hit areas and tooltips reach.
	function painted(svg) {
		const ctm = stage.getScreenCTM();
		let top = Infinity, bottom = -Infinity;
		for (const part of svg.children) {
			const rect = part.getBoundingClientRect();
			if (!rect.width && !rect.height) continue;
			top = Math.min(top, rect.top);
			bottom = Math.max(bottom, rect.bottom);
		}
		return ctm && top < bottom ? [(top - ctm.f) / ctm.d, (bottom - ctm.f) / ctm.d] : null;
	}
	// The band: the tallest height, at its own least width, of any drawing the stage is too narrow for, so the stage keeps one
	// height as the steps change. Each hidden drawing shows for its measurement and hides again in the same task, unseen.
	function measure() {
		if (!box) return;
		const width = scroller.clientWidth;
		const [stageWidth, stageHeight] = [stage.viewBox.baseVal.width, stage.viewBox.baseVal.height];
		let tallest = 0;
		for (const chart of charts.values()) {
			const hidden = chart.layer.style.display === 'none';
			if (hidden) chart.layer.style.display = '';
			const least = chart.handle.least();
			const view = chart.svg.viewBox.baseVal;
			const scrolls = least > width + 1 && view.width;
			const art = scrolls && chart.still ? painted(chart.svg) : null;
			if (hidden) chart.layer.style.display = 'none';
			const scale = least / stageWidth;
			// A still’s band holds its art and 2 px either side for the line work, with the art moved to the band’s middle.
			chart.tall = !scrolls ? 0 : art ? Math.ceil((art[1] - art[0]) * scale + 4) : Math.ceil(least * Math.min(view.height / view.width, stageHeight / stageWidth));
			chart.shift = art ? Math.round((stageHeight / 2 - (art[0] + art[1]) / 2) * scale * 10) / 10 : 0;
			tallest = Math.max(tallest, chart.tall);
		}
		show();
		if (tallest === band) return;
		band = tallest;
		if (band) scroller.style.setProperty('--story-figure-band', `${band}px`);
		else scroller.style.removeProperty('--story-figure-band');
		reserve();
	}
	// A stage shorter than the band, the hint and the scrollbar (a phone’s) grows to hold them, through
	// --story-figure-least-height, which the layout’s --story-hero-height never goes under.
	function reserve() {
		if (!band) {
			document.body.style.removeProperty('--story-figure-least-height');
			return;
		}
		const hint = scroller.querySelector(':scope > .vpk-chart-scroll-hint');
		const style = hint ? getComputedStyle(hint) : null;
		const row = style ? Math.ceil(parseFloat(style.fontSize) * 1.4 + parseFloat(style.marginBottom)) : 0;
		const gutter = scroller.offsetHeight - scroller.clientHeight;
		const least = `${band + row + gutter}px`;
		if (document.body.style.getPropertyValue('--story-figure-least-height') !== least) document.body.style.setProperty('--story-figure-least-height', least);
	}
	// Focus on a point of a drawing that has left moves to the shown drawing’s point, or to the figure region. It waits a
	// frame, so the player’s snapshots (a seek to each step and back, all in one task) never move it.
	function moveFocus() {
		refocus = 0;
		const live = [...charts.values()].find(chart => chart.layer.hasAttribute('data-story-live'));
		if (![...charts.values()].some(chart => chart !== live && !chart.still && chart.layer.contains(document.activeElement))) return;
		const next = live?.svg.querySelector('[data-vpk-point][tabindex="0"]');
		if (next) next.focus({ preventScroll: true });
		else if (hero) {
			hero.tabIndex = -1;
			hero.focus({ preventScroll: true });
		}
	}
	// story-figures.js handles the same seek first (it registered first), so the shown drawing is already settled here.
	root.addEventListener('vpk:figure-seek', sync);
	window.addEventListener('beforeprint', () => { printing = true; sync(); });
	window.addEventListener('afterprint', () => { printing = false; sync(); });
	if (window.ResizeObserver) {
		new ResizeObserver(() => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				measure();
				const live = [...charts.values()].find(chart => chart.layer.hasAttribute('data-story-live'));
				for (const chart of charts.values()) chart.built = false;
				build(null);
				if (live) build(live);
			}, 150);
		}).observe(stage);
	}
	measure();
	sync();
	// A still’s band includes its label text, whose height waits on the fonts.
	document.fonts?.ready.then(measure);
})();
