(() => {
	// Live step figures: story-figures.mjs keeps a flat chart’s or diagram’s points, and the shared chart runtime
	// (data-vpk-chart-runtime, references/charts.md) mounts on each such drawing here, so the drawing on show answers the
	// pointer, a tap and the keyboard exactly as on its own page. Only the shown drawing is live: it takes the pointer and is
	// one Tab stop (its last focused point; the arrow keys, Home and End walk its points, Escape clears), while every other
	// drawing is out of the Tab order, hidden from assistive technology and cleared. Print clears the highlight before the
	// stills are drawn, and the runtime’s hit and edge layers stay out of thumbnails and stills (data-story-snapshot-skip).
	const root = document.querySelector('#story-hero [data-vpk-figure="story-figures"]');
	const runtime = window.vpkChartRuntime;
	if (!root || !runtime) return;
	const hero = root.closest('#story-hero');
	const stage = root.querySelector('svg[data-story-figures]');
	// The frame around the stage svg and the stage box that scrolls it: a drawing whose labels the stage would shrink under
	// 11 px widens the frame and the stage scrolls sideways, owned by the chart runtime (charts.md § Narrow screens).
	const box = root.querySelector('.story-figures-frame');
	const scroller = box?.parentElement ?? null;
	const charts = new Map();
	for (const layer of stage.querySelectorAll(':scope > [data-story-figure][data-story-points]')) {
		const svg = layer.querySelector(':scope > svg');
		if (!svg?.querySelector('[data-vpk-point]')) continue;
		const handle = runtime.mount(svg, { roving: true, scroll: box ? { figure: scroller, frame: box } : null });
		for (const own of svg.querySelectorAll(':scope > :is([data-vpk-hit-layer], [data-vpk-edge-layer])')) own.setAttribute('data-story-snapshot-skip', '');
		charts.set(Number(layer.dataset.storyFigure), { layer, svg, handle, built: false, tall: 0 });
	}
	if (!charts.size) return;
	let printing = false;
	let frame = 0;
	let timer = 0;
	let refocus = 0;
	let scrolling = null;
	let placing = false;
	let band = 0;
	// Hit areas are measured on the drawing as laid out, so they are rebuilt once a drawing shows and after the stage resizes.
	const rebuild = chart => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			if (chart.layer.hasAttribute('data-story-live') && chart.layer.style.display !== 'none') chart.handle.refresh();
		});
	};
	function sync() {
		const live = printing ? null : charts.get(Number(root.dataset.storyFigureIndex) || 0) ?? null;
		for (const chart of charts.values()) {
			const on = chart === live;
			if (on !== chart.layer.hasAttribute('data-story-live')) {
				chart.layer.toggleAttribute('data-story-live', on);
				chart.handle.tabbable(on);
				if (on) chart.svg.removeAttribute('aria-hidden');
				else {
					chart.handle.clear();
					chart.svg.setAttribute('aria-hidden', 'true');
					chart.built = false;
				}
			}
			if (on && !chart.built && chart.layer.style.display !== 'none') {
				chart.built = true;
				rebuild(chart);
			}
		}
		// The stage names the drawing; a live one is a group of buttons, a still an image.
		const role = live ? 'group' : 'img';
		if (stage.getAttribute('role') !== role) stage.setAttribute('role', role);
		if (!refocus && [...charts.values()].some(chart => chart !== live && chart.layer.contains(document.activeElement))) refocus = requestAnimationFrame(moveFocus);
		if (!placing) {
			placing = true;
			queueMicrotask(placeScroll);
		}
	}
	// The shown drawing takes the stage’s scrolling, and the one before gives it back. It runs after the task, so the player’s
	// snapshots (a seek to each step and back, all in one task) never reset the reader’s scroll, and before the frame is drawn.
	function placeScroll() {
		placing = false;
		const live = printing ? null : [...charts.values()].find(chart => chart.layer.hasAttribute('data-story-live')) ?? null;
		if (live === scrolling) return;
		live?.handle.scroll(true);
		scrolling?.handle.scroll(false);
		scrolling = live;
		show();
		reserve();
	}
	// The frame shows only the scrolling drawing’s own height, so its hint sits directly above it.
	function show() {
		const tall = scrolling?.tall ?? 0;
		if (tall) scroller.style.setProperty('--story-figure-shown', `${tall}px`);
		else scroller?.style.removeProperty('--story-figure-shown');
	}
	// The band: the tallest height, at its own least width, of any drawing the stage is too narrow for, so the stage keeps one
	// height as the steps change. Each hidden drawing shows for its measurement and hides again in the same task, unseen.
	function measure() {
		if (!box) return;
		const width = scroller.clientWidth;
		const shape = stage.viewBox.baseVal.height / stage.viewBox.baseVal.width;
		let tallest = 0;
		for (const chart of charts.values()) {
			const hidden = chart.layer.style.display === 'none';
			if (hidden) chart.layer.style.display = '';
			const least = chart.handle.least();
			if (hidden) chart.layer.style.display = 'none';
			const view = chart.svg.viewBox.baseVal;
			chart.tall = least > width + 1 && view.width ? Math.ceil(least * Math.min(view.height / view.width, shape)) : 0;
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
		if (![...charts.values()].some(chart => chart !== live && chart.layer.contains(document.activeElement))) return;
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
				if (live) rebuild(live);
			}, 150);
		}).observe(stage);
	}
	measure();
	sync();
})();
