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
	const charts = new Map();
	for (const layer of stage.querySelectorAll(':scope > [data-story-figure][data-story-points]')) {
		const svg = layer.querySelector(':scope > svg');
		if (!svg?.querySelector('[data-vpk-point]')) continue;
		const handle = runtime.mount(svg, { roving: true });
		for (const own of svg.querySelectorAll(':scope > :is([data-vpk-hit-layer], [data-vpk-edge-layer])')) own.setAttribute('data-story-snapshot-skip', '');
		charts.set(Number(layer.dataset.storyFigure), { layer, svg, handle, built: false });
	}
	if (!charts.size) return;
	let printing = false;
	let frame = 0;
	let timer = 0;
	let refocus = 0;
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
				const live = [...charts.values()].find(chart => chart.layer.hasAttribute('data-story-live'));
				if (live) rebuild(live);
			}, 150);
		}).observe(stage);
	}
	sync();
})();
