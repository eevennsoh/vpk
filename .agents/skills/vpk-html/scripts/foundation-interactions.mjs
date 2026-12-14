export function mountGallery(mountPage) {
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const compact = matchMedia('(max-width:1130px)');
	const style = getComputedStyle(document.documentElement);
	const value = name => style.getPropertyValue(name).trim();
	const ms = name => parseFloat(value(name));
	const canMove = event => !reduced.matches && Number(event?.detail) > 0;
	const animations = new Map();
	function cancel(element) {
		animations.get(element)?.cancel();
		animations.delete(element);
	}
	function animate(element, frames, duration, easing, id) {
		cancel(element);
		const animation = element.animate(frames, { duration, easing });
		animation.id = id;
		animations.set(element, animation);
		animation.finished.then(() => { if (animations.get(element) === animation) animations.delete(element); }, () => {});
		return animation;
	}

	const sidebar = document.querySelector('.sidebar');
	const brand = sidebar.querySelector('.sidebar__brand');
	const contents = document.createElement('button');
	contents.type = 'button';
	contents.textContent = 'Contents';
	contents.className = 'fd-contents';
	contents.setAttribute('aria-controls', 'gallery-navigation');
	contents.setAttribute('aria-expanded', 'false');
	const navigation = document.createElement('div');
	navigation.id = 'gallery-navigation';
	navigation.className = 'fd-navigation';
	navigation.append(sidebar.querySelector('.sidebar__section'), sidebar.querySelector('.sidebar__bottom-links'));
	sidebar.append(navigation);
	brand.append(contents);
	function placeTheme() {
		const theme = document.querySelector('[data-vpk-theme-toggle]');
		if (theme) brand.append(theme);
	}
	window.addEventListener('load', placeTheme, { once: true });
	placeTheme();
	function setContents(open, event) {
		const from = navigation.getBoundingClientRect().height;
		cancel(navigation);
		contents.setAttribute('aria-expanded', String(open));
		navigation.hidden = false;
		navigation.inert = compact.matches && !open;
		if (!compact.matches) return;
		if (canMove(event)) {
			const to = open ? navigation.scrollHeight : 0;
			const animation = animate(navigation, [{ height: from + 'px', overflow: 'clip' }, { height: to + 'px', overflow: 'clip' }], ms(open ? '--vpk-dur-menu' : '--vpk-dur-slide-out'), value('--vpk-ui-out'), 'fd-contents');
			animation.finished.then(() => { if (contents.getAttribute('aria-expanded') === 'false') navigation.hidden = true; }, () => {});
		} else navigation.hidden = !open;
	}
	contents.addEventListener('click', event => setContents(contents.getAttribute('aria-expanded') !== 'true', event));
	contents.addEventListener('pointerdown', () => { contents.dataset.input = 'pointer'; });
	contents.addEventListener('keydown', () => { contents.dataset.input = 'keyboard'; });
	navigation.addEventListener('click', event => { if (event.target.closest('a')) setContents(false, event); });
	sidebar.addEventListener('keydown', event => {
		if (event.key === 'Escape' && contents.getAttribute('aria-expanded') === 'true') {
			setContents(false);
			contents.focus();
		}
	});
	compact.addEventListener('change', () => { setContents(false); navigation.hidden = compact.matches; navigation.inert = compact.matches; });
	navigation.hidden = compact.matches;
	navigation.inert = compact.matches;
	const syncContents = () => setContents(contents.getAttribute('aria-expanded') === 'true');
	window.addEventListener('resize', syncContents);
	reduced.addEventListener('change', syncContents);
	mountPage?.({ reduced, value, ms, canMove, animations, cancel, animate });
}

export function mountFoundations({ reduced, value, ms, canMove, animations, cancel, animate }) {
	const root = document.querySelector('[data-foundations]');
	document.addEventListener('pointerdown', () => { root.dataset.input = 'pointer'; }, true);
	document.addEventListener('keydown', () => { root.dataset.input = 'keyboard'; }, true);
	const tabs = [...root.querySelectorAll('[role="tab"]')];
	const indicator = root.querySelector('.fd-tab-indicator');
	let activeTab = tabs[0];
	let stopSampler = () => {};
	let showSampler = () => {};
	function positionIndicator(move) {
		const from = indicator.getBoundingClientRect();
		const target = activeTab.getBoundingClientRect();
		const parent = indicator.parentElement.getBoundingClientRect();
		const left = target.left - parent.left;
		const top = target.bottom - parent.top - 1;
		cancel(indicator);
		indicator.style.width = target.width + 'px';
		indicator.style.top = top + 'px';
		indicator.style.transform = `translateX(${left}px)`;
		if (move && from.width && Math.abs(from.top - (parent.top + top)) < 2) {
			animate(indicator, [{ transform: `translateX(${from.left - parent.left}px) scaleX(${from.width / target.width})` }, { transform: `translateX(${left}px) scaleX(1)` }], ms('--vpk-dur-switch'), value('--vpk-ui-move'), 'fd-tab-indicator');
		}
	}
	function select(tab, event) {
		if (tab === activeTab) { if (!canMove(event)) { cancel(document.getElementById(tab.getAttribute('aria-controls'))); positionIndicator(false); } return; }
		stopSampler();
		const panel = document.getElementById(tab.getAttribute('aria-controls'));
		for (const item of tabs) {
			const active = item === tab;
			item.tabIndex = active ? 0 : -1;
			item.setAttribute('aria-selected', String(active));
			const target = document.getElementById(item.getAttribute('aria-controls'));
			cancel(target);
			target.hidden = !active;
		}
		activeTab = tab;
		positionIndicator(canMove(event));
		if (canMove(event)) animate(panel, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], ms('--vpk-dur-pop'), value('--vpk-ui-out'), 'fd-panel');
		if (tab.id === 'fd-motion') showSampler();
	}
	tabs.forEach((tab, index) => {
		tab.addEventListener('click', event => select(tab, event));
		tab.addEventListener('keydown', event => {
			const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
			if (next === undefined) return;
			event.preventDefault();
			event.stopPropagation();
			const target = tabs[(next + tabs.length) % tabs.length];
			select(target);
			target.focus();
		});
	});
	function fragment() {
		const tab = tabs.find(item => '#' + item.id === location.hash || '#' + item.getAttribute('aria-controls') === location.hash);
		if (tab) { select(tab); document.getElementById('foundations').scrollIntoView({ block: 'start', behavior: 'instant' }); }
	}
	window.addEventListener('hashchange', fragment);
	window.addEventListener('load', () => requestAnimationFrame(fragment), { once: true });
	window.addEventListener('resize', () => positionIndicator(false));
	fragment();
	positionIndicator(false);
	document.fonts?.ready.then(() => { positionIndicator(false); if (location.hash.startsWith('#fd-')) fragment(); });
	const filter = root.querySelector('.fd-filter');
	const rows = [...filter.parentElement.querySelectorAll('tbody tr')];
	filter.addEventListener('input', () => {
		const query = filter.value.trim().toLowerCase();
		let count = 0;
		for (const row of rows) {
			row.hidden = !row.textContent.toLowerCase().includes(query);
			if (!row.hidden) count++;
		}
		root.querySelector('.fd-matches').textContent = query ? count + ' of ' + rows.length + ' colors' : '';
	});
	const status = root.querySelector('.fd-status');
	let timer, copyRequest = 0;
	for (const button of root.querySelectorAll('[data-copy]')) {
		button.addEventListener('click', async () => {
			const request = ++copyRequest;
			const text = 'var(' + button.dataset.copy + ')';
			let copied = true;
			try { await navigator.clipboard.writeText(text); } catch { copied = false; }
			if (request !== copyRequest) return;
			root.querySelector('[data-copied]')?.removeAttribute('data-copied');
			button.dataset.copied = 'true';
			status.textContent = copied ? 'Copied ' + text : 'Select and copy: ' + text;
			if (!copied) window.getSelection()?.selectAllChildren(status);
			clearTimeout(timer);
			timer = setTimeout(() => { status.textContent = ''; button.removeAttribute('data-copied'); }, 3200);
		});
	}
	const modes = [...root.querySelectorAll('[data-example]')];
	const captions = [root.querySelector('.fd-component p').textContent, 'Step through one chapter at a time using the thumbnail strip.', 'Play or scrub the figure on a horizontal timeline.'];
	for (const button of modes) button.addEventListener('click', event => {
		if (button.getAttribute('aria-pressed') === 'true') return;
		root.dataset.input = canMove(event) ? 'pointer' : 'keyboard';
		for (const item of modes) item.setAttribute('aria-pressed', String(item === button));
		root.querySelector('.fd-model').dataset.mode = button.dataset.example;
		root.querySelector('.fd-component strong').textContent = button.textContent;
		root.querySelector('.fd-component p').textContent = captions[button.dataset.example];
	});

	const sampler = root.querySelector('.fd-sampler');
	const recipes = JSON.parse(sampler.querySelector('[data-motion-recipes]').textContent);
	const picker = sampler.querySelector('select');
	const progress = sampler.querySelector('input');
	const pause = sampler.querySelector('[data-pause]');
	const output = sampler.querySelector('output');
	const message = sampler.querySelector('[role="status"]');
	const samples = [...sampler.querySelectorAll('.fd-sample')];
	let recipe, players = [], total = 0, elapsed = 0, rate = 1, running = false, raf = 0, last = 0, board = null;
	const resolve = name => name?.startsWith('--') ? value(name) : name;
	const transport = label => pause.replaceChildren(sampler.querySelector(`[data-transport="${label}"]`).content.cloneNode(true));
	function frame() {
		for (const player of players) player.currentTime = elapsed;
		progress.value = String(total ? elapsed / total * 100 : 0);
		output.textContent = Math.round(elapsed) + ' / ' + Math.round(total) + 'ms';
	}
	function halt() {
		running = false;
		cancelAnimationFrame(raf);
		pause.setAttribute('aria-pressed', 'false');
		transport(elapsed >= total ? 'Replay' : elapsed > 0 ? 'Resume' : 'Play');
	}
	stopSampler = () => { halt(); for (const player of players) player.cancel(); players = []; };
	function prepare(fraction = 1) {
		stopSampler();
		if (sampler.closest('[hidden]')) return;
		recipe = recipes.find(item => item.id === picker.value);
		sampler.dataset.kind = recipe.kind;
		sampler.querySelector('.fd-sampler-detail').textContent = recipe.detail;
		total = Math.max(ms(recipe.duration), ms(recipe.compareDuration || recipe.duration));
		for (const [index, sample] of samples.entries()) {
			const duration = ms(index ? recipe.compareDuration || recipe.duration : recipe.duration);
			const easing = resolve(index ? recipe.compareCurve || recipe.curve : recipe.curve);
			sample.querySelector('.fd-sample-label').textContent = index ? recipe.compare : recipe.name;
			sample.querySelector('code').textContent = duration + 'ms · ' + easing;
			let subject = sample.querySelector('.fd-subject');
			let frames = [{ opacity: 0, transform: recipe.from }, { opacity: 1, transform: recipe.to }];
			if (recipe.kind === 'move' || (recipe.kind === 'chapter' && !index)) {
				const distance = sample.querySelector('.fd-stage').clientWidth - subject.offsetWidth;
				frames = [{ transform: 'translateX(0)' }, { transform: `translateX(${distance}px)` }];
			} else if (recipe.kind === 'chapter') frames = [{ opacity: 0 }, { opacity: 1 }];
			else if (recipe.kind === 'press') frames = index ? [{ transform: 'scale(.97)' }, { transform: 'scale(1)' }] : [{ transform: recipe.from }, { transform: recipe.to }];
			else if (recipe.kind === 'draw') {
				subject = sample.querySelector(index ? '.fd-bar' : '.fd-chart-line path');
				frames = index ? [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }] : [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }];
			}
			const player = subject.animate(frames, { duration, easing, fill: 'both' });
			player.id = 'fd-sampler';
			player.pause();
			players.push(player);
		}
		elapsed = fraction * total;
		frame();
		halt();
		message.textContent = reduced.matches ? 'Reduced motion: playback is off. Drag the progress control to inspect a frame.' : 'Replay to compare, or drag the progress control to inspect a frame.';
	}
	function tick(now) {
		if (!running) return false;
		elapsed = Math.min(total, elapsed + (now - last) * rate);
		last = now;
		frame();
		if (elapsed < total) { if (!board) raf = requestAnimationFrame(tick); return true; }
		halt();
		message.textContent = 'Complete. Replay or inspect a frame.';
		return false;
	}
	function play() {
		if (reduced.matches) { elapsed = total; frame(); return; }
		running = true;
		last = performance.now();
		transport('Pause');
		pause.setAttribute('aria-pressed', 'false');
		message.textContent = 'Playing at ' + rate + '×. Timings below show the original duration.';
		if (!board && window.vpkFrameLoop) board = window.vpkFrameLoop.register(sampler, (dt, now) => tick(now), { rest: halt });
		if (board) board.wake();
		else raf = requestAnimationFrame(tick);
	}
	showSampler = () => prepare();
	picker.addEventListener('change', () => prepare());
	pause.addEventListener('click', () => {
		if (running) { halt(); pause.setAttribute('aria-pressed', 'true'); message.textContent = 'Paused. Inspect a frame or resume.'; }
		else { if (!players.length || elapsed >= total) prepare(0); play(); }
	});
	progress.addEventListener('input', () => {
		const fraction = Number(progress.value) / 100;
		if (!players.length) prepare(fraction);
		halt();
		elapsed = fraction * total;
		frame();
		halt();
		message.textContent = 'Inspecting ' + Math.round(elapsed / total * 100) + '% of the shared clock.';
	});
	for (const button of sampler.querySelectorAll('[data-speed]')) button.addEventListener('click', () => {
		rate = Number(button.dataset.speed);
		for (const item of sampler.querySelectorAll('[data-speed]')) item.setAttribute('aria-pressed', String(item === button));
		message.textContent = 'Playback speed ' + rate + '×. Original timings stay unchanged.';
	});
	document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); });
	new IntersectionObserver(entries => { if (!entries[0].isIntersecting) halt(); }).observe(sampler);
	reduced.addEventListener('change', () => { const fraction = running ? 1 : total ? elapsed / total : 1; for (const element of animations.keys()) cancel(element); prepare(fraction); positionIndicator(false); });
	window.addEventListener('resize', () => { if (!sampler.closest('[hidden]')) prepare(total ? elapsed / total : 1); });
	if (!sampler.closest('[hidden]')) prepare();
}
