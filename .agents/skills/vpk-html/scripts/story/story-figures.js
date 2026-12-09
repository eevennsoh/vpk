(() => {
	// Step figures (story-figures.mjs): one drawing per step inside #story-hero. The player seeks by time and the
	// drawing whose step starts at or before that time shows; a chapter jump cross-fades the two drawings by the
	// player’s own blend progress. Every frame is a function of the player state, so scrubbing, thumbnails, print and
	// reduced motion (where the player never blends) always land on one settled drawing.
	const root = document.querySelector('#story-hero [data-vpk-figure="story-figures"]');
	const island = document.querySelector('[data-story-figures-model]');
	if (!root || !island) return;
	const { times, figures, labels } = JSON.parse(island.textContent);
	const stage = root.querySelector('svg[data-story-figures]');
	const layers = [...stage.querySelectorAll(':scope > [data-story-figure]')];
	const figureAt = time => figures[Math.max(0, times.findLastIndex(start => start <= time + 0.00001))];
	let current = Number(root.dataset.storyFigureIndex) || 0;
	const show = (figure, from, progress) => {
		const blending = from !== figure && progress < 1;
		layers.forEach((layer, index) => {
			const opacity = index === figure ? (blending ? progress : 1) : blending && index === from ? 1 - progress : 0;
			const display = opacity > 0 ? '' : 'none';
			const fade = opacity > 0 && opacity < 1 ? String(Math.round(opacity * 1000) / 1000) : '';
			if (layer.style.display !== display) layer.style.display = display;
			if (layer.style.opacity !== fade) layer.style.opacity = fade;
		});
		if (figure === current) return;
		current = figure;
		root.dataset.storyFigureIndex = String(figure);
		stage.setAttribute('aria-label', labels[figure]);
	};
	root.addEventListener('vpk:figure-seek', event => {
		const { time, transition } = event.detail || {};
		const seconds = Number(time) || 0;
		root.dataset.heroTime = String(seconds);
		const figure = figureAt(seconds);
		const from = Number.isInteger(transition?.from?.figure) ? transition.from.figure : figure;
		show(figure, from, transition ? Math.max(0, Math.min(1, Number(transition.progress) || 0)) : 1);
	});
	root.addEventListener('vpk:figure-capture', event => { event.detail.state = { figure: current }; });
})();
