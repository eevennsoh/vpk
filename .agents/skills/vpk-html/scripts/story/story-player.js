(() => {
	// The story player: one clock for the figure, the chapter timeline and the story layout. The figure is any
	// [data-vpk-figure] inside #story-hero that answers vpk:figure-seek (and optionally vpk:figure-capture and
	// vpk:figure-variant); the model island names it and supplies states, duration, rate, variants and an optional loop tail.
	function mountPlayer() {
		const island = document.querySelector('[data-story-player-model]');
		const controls = document.querySelector('#story-player-controls');
		const loop = window.vpkFrameLoop;
		if (!island || !controls || !loop || controls.dataset.mounted) return;
		const { figure, states, duration, playbackRate: configuredRate = 1.7, variants = [], timelineIcons = {}, loop: tail = null } = JSON.parse(island.textContent);
		const root = document.querySelector(figure ? `[data-vpk-figure="${CSS.escape(figure)}"]` : '#story-hero [data-vpk-figure]');
		if (!root) return;
		const storyRoot = document.querySelector('[data-vpk-story]');
		const storyLayout = !!storyRoot;
		let storyDriving = false;
		const detachStory = reason => { if (storyLayout && !storyDriving) window.__vpkStory?.suspendFollowing(reason); };
		if (!states?.length || !(duration > 0)) return;
		const playbackRate = Number.isFinite(configuredRate) && configuredRate > 0 ? configuredRate : 1.7;
		const durationSeconds = duration / playbackRate;
		const svg = root.querySelector('svg');
		if (!svg || root.dataset.heroTime === undefined) return;
		controls.dataset.mounted = 'true';
		controls.setAttribute('data-vpkh-no-lightbox', '');
		root.setAttribute('data-vpkh-no-lightbox', '');
		root.classList.remove('vpkh-zoomable');
		const stage = root.querySelector('.iso-stage') || root;
		const clampTime = value => Math.max(0, Math.min(duration, Number(value) || 0));
		const playbackTime = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
		// After loop.from the figure keeps its own clock past the last chapter (an endless tail) until paused.
		const loopStart = Number.isFinite(tail?.from) ? tail.from : Infinity;
		const loopLabel = tail?.label || 'Looping';
		const stateAt = time => Math.max(0, states.findLastIndex(state => state.time <= time + 0.00001));
		const isVideoPreview = () => storyRoot?.dataset.storyMode === 'theater';
		const node = (tag, className, text) => {
			const element = document.createElement(tag);
			if (className) element.className = className;
			if (text !== undefined) element.textContent = text;
			return element;
		};
		const setText = (element, text) => {
			if (element.textContent !== text) element.textContent = text;
		};
		const stepFigures = root.dataset.vpkFigure === 'story-figures';
		const navigationMotion = () => {
			const style = getComputedStyle(document.documentElement);
			const duration = style.getPropertyValue(stepFigures ? '--vpk-chart-draw-duration' : '--vpk-dur-chapter').trim();
			const seconds = (Number.parseFloat(duration) || (stepFigures ? 640 : 240)) / (duration.endsWith('ms') || !duration ? 1000 : 1);
			// Step tracks already ease their own windows. Ease only once.
			if (stepFigures) return { duration: seconds, ease: progress => progress };
			const curve = style.getPropertyValue('--vpk-ui-move').match(/cubic-bezier\(([^)]+)\)/)?.[1].split(',').map(Number);
			const [x1, y1, x2, y2] = curve?.length === 4 && curve.every(Number.isFinite) ? curve : [0.77, 0, 0.175, 1];
			const sample = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
			const ease = progress => {
				if (progress <= 0 || progress >= 1) return progress;
				let lower = 0, upper = 1;
				for (let i = 0; i < 16; i++) {
					const midpoint = (lower + upper) / 2;
					if (sample(midpoint, x1, x2) < progress) lower = midpoint;
					else upper = midpoint;
				}
				return sample((lower + upper) / 2, y1, y2);
			};
			return { duration: seconds, ease };
		};
		const player = {
			variant: variants.find(variant => variant.id === root.dataset.heroVariant)?.id || variants[0]?.id || 'paper',
			time: loop.reducedMotion() && !storyLayout ? duration : 0,
			renderTime: 0,
			selectedIndex: loop.reducedMotion() && !storyLayout ? states.length - 1 : 0,
			visible: !window.IntersectionObserver,
			wantsPlay: false,
			manual: false,
			printing: false,
			tween: null,
			hoverPreview: null,
			focusIndex: null,
			apiPreviewIndex: null,
			// Scroll can only reach the last chapter, so a loop tail keeps its own clock on top of it.
			idle: 0,
		};
		const previewIndex = () => player.apiPreviewIndex ?? player.hoverPreview?.index ?? player.focusIndex;
		const running = () => player.wantsPlay && player.visible && !document.hidden && !player.printing && previewIndex() === null && !player.tween;
		const idling = () => storyLayout && !isVideoPreview() && !player.wantsPlay && !player.tween && player.time >= loopStart && player.visible && !document.hidden && !player.printing && previewIndex() === null && !loop.reducedMotion();
		const shownTime = () => player.time + (storyLayout && !isVideoPreview() && player.time >= loopStart ? player.idle : 0);
		const wantsPause = () => player.wantsPlay || (player.tween && !player.tween.paused);
		const renderPose = (time, transition = null) => {
			player.renderTime = playbackTime(time);
			root.dispatchEvent(new CustomEvent('vpk:figure-seek', { detail: { time: transition ? player.time : player.renderTime, transition } }));
		};
		const capturePose = target => {
			const detail = { target };
			root.dispatchEvent(new CustomEvent('vpk:figure-capture', { detail }));
			return detail.state;
		};
		const renderTween = tween => {
			if (stepFigures) renderPose(tween.progress >= 1 ? player.time : tween.currentTime);
			else renderPose(tween.currentTime, { from: tween.fromState, progress: tween.progress });
		};
		const variantControls = document.querySelector('#story-variant-controls');
		const variantButtons = [];
		const variantDescription = node('p', 'story-variant-description');
		variantDescription.id = 'story-variant-description';
		variantDescription.setAttribute('aria-live', 'polite');
		if (variantControls && variants.length > 1) {
			variantControls.setAttribute('data-vpkh-no-lightbox', '');
			const variantLabel = node('p', 'story-variant-label', 'Visual direction');
			variantLabel.id = 'story-variant-label';
			const options = node('div', 'story-variant-options');
			options.setAttribute('role', 'group');
			options.setAttribute('aria-labelledby', variantLabel.id);
			options.setAttribute('aria-describedby', variantDescription.id);
			for (const variant of variants) {
				const choice = node('button', 'story-variant-choice');
				choice.type = 'button';
				choice.dataset.storyVariant = variant.id;
				const marker = node('span', 'story-variant-marker');
				marker.setAttribute('aria-hidden', 'true');
				choice.append(marker, node('span', '', variant.title));
				options.append(choice);
				variantButtons.push(choice);
			}
			variantControls.append(variantLabel, options, variantDescription);
		}
		const anatomyCss = document.querySelector('style[data-vpk-anatomy-css]');
		if (anatomyCss) {
			const thumbnailCss = node('style');
			thumbnailCss.dataset.storyThumbnailCss = '';
			thumbnailCss.textContent = anatomyCss.textContent.replaceAll(':where([data-vpk-engine="anatomy-hero"])', ':where(.story-state-thumb)');
			controls.prepend(thumbnailCss);
		}

		function snapshot(index, scope = 'thumb') {
			renderPose(states[index].time);
			const svg = root.querySelector('svg');
			const copy = svg.cloneNode(true);
			const sourceElements = [svg, ...svg.querySelectorAll('*')];
			const copiedElements = [copy, ...copy.querySelectorAll('*')];
			for (let item = sourceElements.length - 1; item > 0; item--) {
				const source = sourceElements[item];
				if (source.closest('defs')) continue;
				const style = getComputedStyle(source);
				if (style.display === 'none' || style.visibility === 'hidden' || source.matches('script, animate, animateTransform, set, [data-story-snapshot-skip]')) copiedElements[item].remove();
			}
			const elements = [copy, ...copy.querySelectorAll('*')];
			const ids = new Map(elements.filter(element => element.id).map(element => [element.id, `story-${scope}-${index}-${element.id}`]));
			const rewriteUrls = value => value.replace(/url\(\s*(['"]?)#([^\s)'"]+)\1\s*\)/g, (match, quote, id) => ids.has(id) ? `url(#${ids.get(id)})` : match);
			for (const element of elements) {
				if (element.id) element.id = ids.get(element.id);
				element.removeAttribute('tabindex');
				// A pointed or focused mark (.is-active) is the reader’s, not the pose’s: thumbnails and stills show the rest state.
				element.classList.remove('is-active');
				element.removeAttribute('aria-describedby');
				for (const attribute of [...element.attributes]) {
					let value = rewriteUrls(attribute.value);
					if ((attribute.localName === 'href') && value.startsWith('#') && ids.has(value.slice(1))) value = `#${ids.get(value.slice(1))}`;
					if (attribute.name === 'aria-labelledby' || attribute.name === 'aria-describedby') value = value.split(/\s+/).map(id => ids.get(id) || id).join(' ');
					if (value !== attribute.value) element.setAttributeNS(attribute.namespaceURI, attribute.name, value);
				}
				if (element.tagName.toLowerCase() === 'style') element.textContent = rewriteUrls(element.textContent);
			}
			copy.classList.remove('iso-svg');
			copy.classList.add('story-thumb-svg');
			copy.removeAttribute('role');
			copy.removeAttribute('aria-label');
			copy.removeAttribute('aria-labelledby');
			copy.setAttribute('aria-hidden', 'true');
			copy.setAttribute('focusable', 'false');
			copy.dataset.heroVariant = player.variant;
			return copy;
		}

		const dock = window.mountStoryTimeline({
			controls, states, duration, playbackRate, icons: timelineIcons, snapshot,
			onAction: (action, index, options) => {
				if (action === 'select') select(index, options);
				else if (action === 'previous' && player.selectedIndex > 0) select(player.selectedIndex - 1, options);
				else if (action === 'next' && player.selectedIndex < states.length - 1) select(player.selectedIndex + 1, options);
				else if (action === 'play') {
					if (wantsPause()) pause();
					else play();
				}
				else if (action === 'replay') replay();
			},
			onSeek: time => seek(time, { scrollStory: true }),
			onPreview: (index, source, time = states[index].time) => {
				if (source === 'focus') player.focusIndex = index;
				else player.hoverPreview = { index, time };
				showCurrent();
			},
			onClearPreview: source => {
				if (source === 'focus') player.focusIndex = null;
				else player.hoverPreview = null;
				showCurrent();
			},
		});
		const { slideButtons, announcement } = dock;
		renderPose(player.time);

		function sync({ scrollStory = false } = {}) {
			const preview = previewIndex();
			const variant = variants.find(option => option.id === player.variant);
			if (variant) setText(variantDescription, variant.description || '');
			for (const choice of variantButtons) choice.setAttribute('aria-pressed', String(choice.dataset.storyVariant === player.variant));
			const playing = running();
			const action = wantsPause() ? 'Pause' : 'Play';
			const timelineTime = clampTime(player.time);
			const status = preview !== null ? 'Temporary preview' : player.tween && !player.tween.paused ? 'Moving to state' : playing ? player.time >= loopStart ? loopLabel : 'Playing' : 'Paused';
			dock.render({ time: timelineTime, displayTime: clampTime(player.renderTime), selectedIndex: player.selectedIndex, previewIndex: preview, playAction: action, status, infinite: player.time >= duration });
			controls.dataset.previewing = String(preview !== null);
			root.dataset.playbackTime = player.time.toFixed(3);
			root.dataset.playbackElapsed = (player.time / playbackRate).toFixed(3);
			root.dataset.playbackRate = String(playbackRate);
			root.dataset.playbackState = preview !== null ? 'preview' : player.tween ? 'seeking' : playing ? 'playing' : 'paused';
			root.dataset.playbackLooping = String(player.time >= loopStart);
			if (storyLayout) window.__vpkStory?.reflect(player.selectedIndex, player.time, { scroll: scrollStory, previewIndex: preview, playing });
			storyRoot?.dispatchEvent(new CustomEvent('vpk:story-player-state', { detail: {
				time: player.time, playing, wantsPlay: player.wantsPlay,
				selectedIndex: player.selectedIndex, transitioning: !!player.tween,
			} }));
		}

		let lastFrameTime = null;
		const board = loop.register(stage, (dt, now) => {
			if (!player.visible || document.hidden || player.printing || previewIndex() !== null) {
				lastFrameTime = null;
				return false;
			}
			const frameTime = Number.isFinite(now) ? now : performance.now();
			const elapsed = lastFrameTime === null ? 0 : Math.max(0, (frameTime - lastFrameTime) / 1000);
			lastFrameTime = frameTime;
			if (player.tween) {
				const tween = player.tween;
				if (tween.paused) return false;
				tween.elapsed = Math.min(tween.duration, tween.elapsed + elapsed);
				const progress = tween.elapsed / tween.duration;
				const eased = tween.ease(progress);
				tween.progress = eased;
				tween.currentTime = tween.from + (tween.to - tween.from) * eased;
				renderTween(tween);
				if (progress >= 1) player.tween = null;
			} else if (running()) {
				const nextTime = playbackTime(player.time + elapsed * playbackRate);
				player.time = isVideoPreview() ? Math.min(duration, nextTime) : nextTime;
				if (isVideoPreview() && player.time >= duration) player.wantsPlay = false;
				player.selectedIndex = stateAt(player.time);
				renderPose(player.time);
			} else if (idling()) {
				player.idle += elapsed * playbackRate;
				renderPose(shownTime());
			}
			sync();
			return Boolean(player.tween && !player.tween.paused) || running() || idling();
		}, { rest: () => {
			player.printing = true;
			player.tween = null;
			renderPose(duration);
			sync();
		} });
		const wake = options => { sync(options); lastFrameTime = performance.now(); board.wake(); };
		const clearPreviewSources = () => {
			dock.lockHover();
			player.hoverPreview = null;
			player.focusIndex = null;
			player.apiPreviewIndex = null;
		};
		const showCurrent = () => {
			const preview = previewIndex();
			if (preview !== null) renderPose(player.apiPreviewIndex !== null ? states[preview].time : player.hoverPreview?.time ?? states[preview].time);
			else if (player.tween) renderTween(player.tween);
			else renderPose(shownTime());
			wake();
		};
		const getState = () => ({
			variant: player.variant,
			time: player.time, renderTime: player.renderTime, selectedIndex: player.selectedIndex,
			previewIndex: previewIndex(), playing: running(), wantsPlay: player.wantsPlay,
			visible: player.visible, reducedMotion: loop.reducedMotion(), duration, transitioning: !!player.tween,
			timelineTime: clampTime(player.time), loopElapsed: Math.max(0, player.time - loopStart), looping: player.time >= loopStart,
			playbackRate, durationSeconds, elapsedSeconds: player.time / playbackRate, timelineSeconds: clampTime(player.time) / playbackRate,
		});
		// A figure may plan its poses for the frame it is drawn in (vpk:figure-resized), so thumbnails are retaken when the frame resizes.
		root.addEventListener('vpk:figure-resized', () => {
			const renderTime = player.renderTime;
			for (const [index, choice] of slideButtons.entries()) choice.querySelector('.story-state-thumb').replaceChildren(snapshot(index, 'slide'));
			if (player.tween) renderTween(player.tween);
			else renderPose(renderTime);
		});
		const setVariant = id => {
			if (id === player.variant || !variants.some(variant => variant.id === id)) return getState();
			const renderTime = player.renderTime;
			player.variant = id;
			root.dispatchEvent(new CustomEvent('vpk:figure-variant', { detail: { variant: id } }));
			for (const [index, choice] of slideButtons.entries()) {
				const thumbnail = choice.querySelector('.story-state-thumb');
				thumbnail.dataset.heroVariant = id;
				thumbnail.replaceChildren(snapshot(index, 'slide'));
			}
			if (player.tween) renderTween(player.tween);
			else renderPose(renderTime);
			wake();
			return getState();
		};
		const seek = (time, options) => {
			detachStory('scrub');
			player.manual = true;
			player.wantsPlay = false;
			player.tween = null;
			clearPreviewSources();
			player.time = playbackTime(time);
			if (!storyDriving || player.time < loopStart) player.idle = 0;
			player.selectedIndex = stateAt(player.time);
			renderPose(shownTime());
			wake(options);
			return getState();
		};
		const select = (index, options = {}) => {
			dock.lockHover();
			if (storyLayout && !storyDriving && window.__vpkStory) {
				window.__vpkStory.select(index, { ...options, following: false });
				return getState();
			}
			const target = Math.max(0, Math.min(states.length - 1, Math.trunc(Number(index) || 0)));
			const fromState = capturePose(target);
			const travel = stepFigures ? fromState?.travel : { from: player.renderTime, to: states[target].time };
			const frame = stage.getBoundingClientRect();
			const canAnimate = options.animate !== false && !loop.reducedMotion() && !document.hidden && frame.width > 0 && frame.height > 0 && frame.bottom > 0 && frame.top < window.innerHeight && frame.right > 0 && frame.left < window.innerWidth;
			player.manual = true;
			player.wantsPlay = false;
			clearPreviewSources();
			player.selectedIndex = target;
			player.time = states[target].time;
			player.idle = 0;
			player.tween = canAnimate && travel && Math.abs(travel.from - travel.to) > .001 ? { ...travel, fromState, currentTime: travel.from, progress: 0, elapsed: 0, ...navigationMotion() } : null;
			if (player.tween) renderTween(player.tween);
			else renderPose(player.time);
			setText(announcement, states[target].title);
			wake();
			return getState();
		};
		const preview = index => {
			player.apiPreviewIndex = Math.max(0, Math.min(states.length - 1, Math.trunc(Number(index) || 0)));
			showCurrent();
			return getState();
		};
		const clearPreview = () => {
			clearPreviewSources();
			showCurrent();
			return getState();
		};
		const play = () => {
			detachStory('play');
			player.manual = true;
			clearPreviewSources();
			if (isVideoPreview() && player.time >= duration) {
				player.time = 0;
				player.selectedIndex = 0;
				player.tween = null;
			}
			if (player.time >= loopStart) { player.time = shownTime(); player.idle = 0; }
			if (player.tween) player.tween.paused = false;
			else player.selectedIndex = stateAt(player.time);
			player.wantsPlay = true;
			if (player.tween) renderTween(player.tween);
			else renderPose(player.time);
			wake();
			return getState();
		};
		const pause = () => {
			detachStory('pause');
			player.manual = true;
			player.wantsPlay = false;
			if (player.tween) player.tween.paused = true;
			wake();
			return getState();
		};
		const replay = () => {
			seek(0);
			return play();
		};
		// One still per chapter for print (story-actions.js), with the live pose restored afterwards.
		const snapshots = (scope = 'print') => {
			const renderTime = player.renderTime;
			const images = states.map((_, index) => snapshot(index, scope));
			if (player.tween) renderTween(player.tween);
			else renderPose(renderTime);
			return images;
		};
		window.__vpkStoryPlayer = { getState, seek, select, preview, clearPreview, play, pause, replay, setVariant, snapshots };
		if (storyLayout) {
			storyRoot.addEventListener('vpk:story-frame', event => {
				storyDriving = true;
				try {
					if (event.detail.reason === 'scroll') seek(event.detail.time);
					else if (event.detail.reason === 'mode') { clearPreviewSources(); select(event.detail.index, { animate: false }); }
					else select(event.detail.index, { animate: event.detail.animate });
				} finally { storyDriving = false; }
			});
			const attachStory = () => {
				const theme = document.querySelector('[data-vpk-theme-toggle]');
				const slot = document.querySelector('[data-story-theme]');
				if (theme && slot) {
					slot.append(theme);
					if (theme.dataset.vpkThemeTip) slot.dataset.tip = theme.dataset.vpkThemeTip;
				}
				window.__vpkStory?.follow();
			};
			if (window.__vpkStory) attachStory();
			else storyRoot.addEventListener('vpk:story-ready', attachStory, { once: true });
		}
		for (const choice of variantButtons) choice.addEventListener('click', () => setVariant(choice.dataset.storyVariant));
		if (window.IntersectionObserver) {
			const observer = new IntersectionObserver(entries => {
				for (const entry of entries) {
					player.visible = entry.isIntersecting && entry.intersectionRatio > 0;
					if (!player.visible && player.tween) {
						player.tween = null;
						renderPose(player.time);
					}
					if (player.visible && !player.manual && !loop.reducedMotion() && !storyLayout) player.wantsPlay = true;
					wake();
				}
			}, { threshold: [0, 0.01] });
			observer.observe(root);
		} else if (!loop.reducedMotion() && !storyLayout) player.wantsPlay = true;
		const handleReducedMotion = reduced => {
			if (reduced) {
				player.wantsPlay = false;
				player.tween = null;
				showCurrent();
			}
			wake();
		};
		loop.onReducedMotionChange(handleReducedMotion);
		window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener('change', event => handleReducedMotion(event.matches));
		document.addEventListener('visibilitychange', () => {
			if (document.hidden && player.tween) {
				player.tween = null;
				renderPose(player.time);
			}
			wake();
		});
		window.addEventListener('afterprint', () => {
			player.printing = false;
			showCurrent();
		});
		wake();
	}
	if (document.readyState === 'complete') mountPlayer();
	else window.addEventListener('load', mountPlayer, { once: true });
})();
