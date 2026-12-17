// The gallery landing's reading rail: the story page's dock (story-timeline.js) driven by page scroll, one tick per
// index group. Hovering the rail previews a group with its cover tile; selecting a tick, a preview or a chapter in the
// grid scrolls to that group; the theme button moves into the dock's foot as on a story page.
(() => {
	const root = document.querySelector('[data-vpk-story]');
	const controls = document.getElementById('story-player-controls');
	const groups = [...root.querySelectorAll('.gallery-section')];
	if (!controls || !groups.length || !window.mountStoryTimeline) return;
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const tiles = [...root.querySelectorAll('[data-cover-tile]')];
	const states = groups.map((group, index) => ({ title: group.querySelector('h2').textContent.replace(/^\d+\.\s*/, ''), time: index }));
	const jumps = [...root.querySelectorAll('#story-chapters [data-story-jump]')];
	const snapshot = index => {
		const copy = tiles[Number(groups[index].dataset.galleryTile)].cloneNode(true);
		copy.removeAttribute('data-cover-tile');
		copy.classList.add('story-thumb-svg', 'cover-picture');
		return copy;
	};
	// A chosen group stays selected until the reader scrolls: a right-column group shares the reading line with the
	// left column's, which the scroll position alone would pick.
	let selected = 0, driving = false, frame = 0, chosen = null;
	const go = (index, { animate = false } = {}) => {
		chosen = Math.max(0, Math.min(groups.length - 1, Math.round(index)));
		const target = groups[chosen];
		driving = true;
		target.scrollIntoView({ block: 'start', behavior: animate && !reduced.matches ? 'smooth' : 'instant' });
		requestAnimationFrame(() => { driving = false; follow(); });
	};
	const dock = window.mountStoryTimeline({
		controls, states, duration: Math.max(1, states.length - 1), playbackRate: 1, icons: {}, snapshot,
		onAction: (action, index, options) => {
			if (action === 'select') go(index, options);
			else if (action === 'previous') go(selected - 1, options);
			else if (action === 'next') go(selected + 1, options);
		},
		onSeek: time => go(time),
		onPreview: () => {},
		onClearPreview: () => {},
	});
	// Where the reader is in the index. It flows in two columns, so no point on screen says which group is being read;
	// instead the scroll from the index's top reaching the reading line to the page's end walks the groups in index order
	// (left column, then right), each taking its share of the index's height, so the playhead reaches the last group at
	// the bottom of the page.
	const contents = root.querySelector('.gallery-contents');
	const position = () => {
		const line = innerHeight * 0.3;
		const start = scrollY + contents.getBoundingClientRect().top - line;
		const end = document.documentElement.scrollHeight - innerHeight;
		if (scrollY <= start || end <= start) return 0;
		const reached = Math.min(1, (scrollY - start) / (end - start));
		const heights = groups.map(group => group.getBoundingClientRect().height);
		const total = heights.reduce((sum, height) => sum + height, 0);
		let before = 0;
		for (const [index, height] of heights.entries()) {
			if ((before + height) / total >= reached) return index;
			before += height;
		}
		return groups.length - 1;
	};
	function follow() {
		frame = 0;
		const time = chosen ?? position();
		selected = Math.round(time);
		dock.render({ time, displayTime: time, selectedIndex: selected, previewIndex: null, playAction: 'Play', status: '' });
		for (const [index, jump] of jumps.entries()) {
			if (index === selected) jump.setAttribute('aria-current', 'step');
			else jump.removeAttribute('aria-current');
		}
	}
	const release = () => { chosen = null; };
	for (const type of ['wheel', 'touchmove']) addEventListener(type, release, { passive: true });
	addEventListener('keydown', event => { if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key) && !event.target.closest?.('#story-player-controls, #story-chapters')) release(); });
	addEventListener('scroll', () => { if (!driving && !frame) frame = requestAnimationFrame(follow); }, { passive: true });
	addEventListener('resize', () => { if (!frame) frame = requestAnimationFrame(follow); }, { passive: true });
	root.addEventListener('click', event => {
		const jump = event.target instanceof Element ? event.target.closest('[data-story-jump]') : null;
		if (jump) go(Number(jump.dataset.storyJump), { animate: event.detail > 0 });
	});
	const placeTheme = () => {
		const theme = document.querySelector('[data-vpk-theme-toggle]');
		const slot = root.querySelector('[data-story-theme]');
		if (!theme || !slot) return;
		slot.append(theme);
		if (theme.dataset.vpkThemeTip) slot.dataset.tip = theme.dataset.vpkThemeTip;
	};
	placeTheme();
	addEventListener('load', () => { placeTheme(); follow(); }, { once: true });
	follow();
})();
