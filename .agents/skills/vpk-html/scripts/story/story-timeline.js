(() => {
	window.mountStoryTimeline = ({ controls, states, duration, playbackRate, icons = {}, snapshot, onAction, onSeek, onPreview, onClearPreview }) => {
		const loop = window.vpkFrameLoop;
		const motion = window.vpkTimelineMotion;
		const storyRoot = document.querySelector('[data-vpk-story]');
		const picker = 'showPopover' in HTMLElement.prototype ? storyRoot.querySelector('.story-chapter-picker') : null;
		const chapters = picker?.querySelector('[popover]');
		const picking = () => Boolean(chapters?.matches(':popover-open'));
		const home = document.createComment('timeline home');
		controls.before(home);
		let horizontal = false;
		let pageBased = ['page', 'carousel'].includes(storyRoot?.dataset.storyMode);
		const node = (tag, className, text) => {
			const element = document.createElement(tag);
			if (className) element.className = className;
			if (text !== undefined) element.textContent = text;
			return element;
		};
		const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
		const setIcon = (element, action, fallback) => {
			if (element.dataset.storyIcon === action) return;
			element.dataset.storyIcon = action;
			if (icons[action]) element.innerHTML = icons[action];
			else element.textContent = fallback;
		};
		const durationSeconds = duration / playbackRate;
		const timeIntervals = Math.max(12, Math.min(32, Math.ceil(durationSeconds)));
		const spacingStep = parseFloat(getComputedStyle(controls).getPropertyValue('--space-2'));
		let tickGap = 20;
		controls.classList.add('story-timeline-dock');
		controls.setAttribute('role', 'group');
		controls.setAttribute('aria-label', 'Chapter navigation');
		const bar = node('div', 'story-dock-bar');
		const transport = node('div', 'story-dock-transport');
		const actionButton = (action, symbol, label, className = '') => {
			const button = node('button', `story-player-button ${className}`.trim());
			button.type = 'button';
			button.dataset.timelineAction = action;
			button.setAttribute('aria-label', label);
			button.dataset.tip = label;
			const icon = node('span', 'story-dock-icon');
			icon.setAttribute('aria-hidden', 'true');
			setIcon(icon, action, symbol);
			button.append(icon);
			return button;
		};
		const playButton = actionButton('play', '▶', 'Play animation');
		const replayButton = actionButton('replay', '↻', 'Replay story');
		transport.append(playButton);
		const rulerGroup = node('div', 'story-dock-ruler');
		const label = node('label', 'story-dock-sr', 'Chapter navigation');
		label.htmlFor = 'story-player-timeline';
		const ruler = node('div', 'story-timeline-ruler');
		const ticks = node('div', 'story-timeline-ticks');
		ticks.setAttribute('aria-hidden', 'true');
		const videoPlayhead = node('span', 'story-video-playhead');
		videoPlayhead.setAttribute('aria-hidden', 'true');
		const tickLines = [];
		let tickCount = 0, tickPositions = [];
		const tickRows = [];
		const timestampLabels = node('div', 'story-timeline-timestamps');
		timestampLabels.setAttribute('aria-hidden', 'true');
		const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
		const buildTicks = videoIntervals => {
			tickCount = pageBased ? states.length - 1 : horizontal ? videoIntervals ?? Math.max(1, Math.floor((window.innerWidth - 240) / tickGap)) : timeIntervals;
			tickPositions = motion.marks(tickCount);
			timeline.max = String(pageBased ? states.length - 1 : durationSeconds);
			timeline.step = pageBased ? 'any' : '0.01';
			tickLines.length = tickRows.length = 0;
			ticks.replaceChildren(); timestampLabels.replaceChildren();
			for (const [index, position] of tickPositions.entries()) {
				const mark = node('span', 'story-timeline-mark');
				mark.dataset.timelinePosition = String(position.fraction);
				const tick = node('span', 'story-timeline-tick');
				tick.dataset.timelineTick = String(index);
				tick.dataset.intermediate = String(horizontal && !pageBased && index % 4 !== 0);
				mark.append(tick); ticks.append(mark); tickLines.push(tick); tickRows.push(mark);
			}
			if (horizontal && !pageBased) {
				const times=[];for(let seconds=0;seconds<durationSeconds;seconds+=5)times.push(seconds);times.push(durationSeconds);
				for(const seconds of times) {
					const label=node('span','story-timeline-timestamp',formatTime(seconds));
					label.dataset.timelinePosition=String(seconds/durationSeconds);
					label.dataset.edge=seconds===0?'start':seconds===durationSeconds?'end':'';
					timestampLabels.append(label);
				}
			}
		};
		ruler.append(ticks, videoPlayhead);
		const timeline = node('input');
		timeline.type = 'range';
		timeline.setAttribute('aria-orientation', 'vertical');
		timeline.id = 'story-player-timeline';
		timeline.min = '0';
		timeline.value = '0';
		timeline.setAttribute('aria-describedby', 'story-player-hint');
		buildTicks();
		ruler.append(timeline);
		rulerGroup.append(label, ruler);
		const playbackStatus = node('span', 'story-player-status story-dock-sr');
		playbackStatus.dataset.storyPlaybackStatus = '';
		const fullscreen = actionButton('fullscreen', '⛶', 'Enter fullscreen', 'story-video-fullscreen');
		fullscreen.dataset.videoAction = 'fullscreen';
		fullscreen.hidden = true;
		const syncFullscreen = () => {
			const expanded = document.fullscreenElement === storyRoot.querySelector('.story-layout');
			const label = expanded ? 'Exit fullscreen' : 'Enter fullscreen';
			setIcon(fullscreen.querySelector('.story-dock-icon'), expanded ? 'exitFullscreen' : 'fullscreen', expanded ? '↙' : '⛶');
			fullscreen.dataset.tip = label;
			fullscreen.setAttribute('aria-label', label);
			fullscreen.setAttribute('aria-pressed', String(expanded));
		};
		document.addEventListener('fullscreenchange', syncFullscreen);
		syncFullscreen();
		const dockActions = node('div', 'story-dock-actions');
		dockActions.append(fullscreen);
		const themeSlot = storyRoot.querySelector('[data-story-theme]');
		const share = storyRoot.querySelector('.story-share');
		const railTools = node('div', 'story-tools story-rail-tools');
		if (themeSlot) {
			railTools.append(themeSlot);
			if (share) railTools.append(share);
			const compact = matchMedia('(max-width: 760px)');
			const layout = storyRoot.querySelector('.story-layout');
			const header = storyRoot.querySelector('.story-bar');
			const placeTools = () => {
				const parent = document.fullscreenElement === layout ? layout : compact.matches ? header : storyRoot;
				if (railTools.parentElement !== parent) parent.append(railTools);
			};
			placeTools();
			compact.addEventListener('change', placeTools);
			document.addEventListener('fullscreenchange', placeTools);
		}
		bar.append(transport, rulerGroup, dockActions);
		const context = node('button', 'story-chapter-context');
		context.type = 'button';
		const contextThumb = node('span', 'story-state-thumb story-context-thumb');
		contextThumb.setAttribute('aria-hidden', 'true');
		const contextCaption = node('span', 'story-context-title');
		const contextNumber = node('span', 'story-slide-number');
		const contextTitle = node('span');
		contextCaption.append(contextNumber, contextTitle);
		const contextSurface = node('span', 'story-context-surface');
		contextSurface.append(contextThumb, contextCaption);
		context.append(contextSurface);
		const chapterNumber = index => String(index + 1).padStart(2, '0');
		const carousel = node('ol', 'story-slide-carousel');
		carousel.setAttribute('role', 'list');
		carousel.setAttribute('aria-label', 'Slides');
		const slideButtons = states.map((state, index) => {
			const item = node('li', 'story-slide-item');
			const choice = node('button', 'story-slide-thumb');
			choice.type = 'button';
			choice.dataset.storySlideIndex = String(index);
			choice.setAttribute('aria-label', `${index + 1}. ${state.title}`);
			choice.tabIndex = index === 0 ? 0 : -1;
			const thumbnail = node('span', 'story-state-thumb story-slide-image');
			thumbnail.setAttribute('aria-hidden', 'true');
			thumbnail.append(snapshot(index, 'slide'));
			const caption = node('span', 'story-slide-caption');
			caption.setAttribute('aria-hidden', 'true');
			caption.append(node('span', 'story-slide-number', chapterNumber(index)), node('span', 'story-slide-title', state.title));
			choice.append(thumbnail, caption);
			item.append(choice);
			carousel.append(item);
			return choice;
		});
		const centreSlide = index => {
			const card = slideButtons[index].getBoundingClientRect(), track = carousel.getBoundingClientRect();
			carousel.scrollTo({ left: Math.max(0, carousel.scrollLeft + card.left - track.left - (carousel.clientWidth - card.width) / 2), behavior: 'instant' });
		};
		const hint = node('p', 'story-player-hint story-dock-sr', 'Explore chapters with the rail. Select a preview to move there. Use the arrow keys to navigate. Escape closes previews.');
		hint.id = 'story-player-hint';
		const announcement = node('p', 'story-player-announcement');
		announcement.setAttribute('aria-live', 'polite');
		announcement.setAttribute('aria-atomic', 'true');
		controls.append(bar, carousel, context, playbackStatus, hint, announcement);

		let pointerInside = false, focusInside = false, dismissed = false;
		let dragging = false, pointerId = null, hoverLocked = false, hoverIndex = null, hoverTime = null, focusIndex = null;
		let lastPointer = null, pointerFocus = false, selectedIndex = 0;
		let contextVisible = false, contextIndex = 0, contextFraction = 0, contextY = 0, contextClosing = false;
		let contextImageSource = null, imageSerial = 0, scrollingUntil = 0, scrollTimer = null;
		let rulerHeight = 0, rulerTop = 0, controlsTop = 0, controlsLeft = 0, contextHeight = 0, contextWidth = 0, geometryDirty = true, spacingDirty = false;
		let pendingRailY = null, fraction = 0, playbackFraction = 0, playbackSeconds = 0, activeTick = -1, lensCenter = 0, latestPoint = null;
		let rulerBounds = { top: 0, bottom: 0, left: 0, right: 0 };
		const magnet = { x: motion.spring(), y: motion.spring(), amount: motion.spring() };
		const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
		const canHover = event => event.pointerType !== 'touch' && hoverQuery.matches;
		const coordinate = event => horizontal ? event.clientX : event.clientY;
		const proximityTarget = point => {
			if (!horizontal) return motion.target(point, rulerBounds);
			const right = (rulerBounds.top + rulerBounds.bottom) / 2 + 8;
			return motion.target(point ? { x: point.y, y: point.x } : null, { left: right - (rulerBounds.bottom - rulerBounds.top), right, top: rulerBounds.left, bottom: rulerBounds.right });
		};
		const clampIndex = value => Math.max(0, Math.min(states.length - 1, Math.trunc(Number(value) || 0)));
		const chapterFraction = index => pageBased ? index / Math.max(1, states.length - 1) : states[index].time / duration;
		const pageTime = value => {
			const position = Math.max(0, Math.min(states.length - 1, Number(value) || 0));
			const index = Math.floor(position), next = Math.min(states.length - 1, index + 1);
			return states[index].time + (states[next].time - states[index].time) * (position - index);
		};
		const pagePosition = time => {
			const index = Math.max(0, states.findLastIndex(state => state.time <= time));
			const next = states[index + 1];
			return next ? index + Math.max(0, Math.min(1, (time - states[index].time) / (next.time - states[index].time))) : index;
		};
		const nearestChapter = y => {
			const position = Math.max(0, Math.min(1, (y - rulerTop) / Math.max(1, rulerHeight)));
			if (pageBased) return Math.round(position * (states.length - 1));
			const target = position * duration;
			return states.reduce((closest, state, index) => Math.abs(state.time - target) < Math.abs(states[closest].time - target) ? index : closest, 0);
		};
		const clearSource = source => {
			if (source === 'hover') { if (hoverIndex === null) return; hoverIndex = hoverTime = null; }
			else { if (focusIndex === null) return; focusIndex = null; }
			onClearPreview(source);
		};
		const clearSources = () => { clearSource('hover'); clearSource('focus'); };
		const syncContextImage = () => {
			const source = slideButtons[contextIndex].querySelector('.story-state-thumb svg');
			if (!source || source === contextImageSource) return;
			contextImageSource = source;
			const copy = source.cloneNode(true);
			const elements = [copy, ...copy.querySelectorAll('*')];
			const prefix = `story-context-${++imageSerial}-`;
			const ids = new Map(elements.filter(element => element.id).map(element => [element.id, `${prefix}${element.id}`]));
			const rewriteUrls = value => value.replace(/url\(\s*(['"]?)#([^\s)'"]+)\1\s*\)/g, (match, quote, id) => ids.has(id) ? `url(#${ids.get(id)})` : match);
			for (const element of elements) {
				if (element.id) element.id = ids.get(element.id);
				for (const attribute of [...element.attributes]) {
					let value = rewriteUrls(attribute.value);
					if (attribute.localName === 'href' && value.startsWith('#') && ids.has(value.slice(1))) value = `#${ids.get(value.slice(1))}`;
					if (attribute.name === 'aria-labelledby' || attribute.name === 'aria-describedby') value = value.split(/\s+/).map(id => ids.get(id) || id).join(' ');
					if (value !== attribute.value) element.setAttributeNS(attribute.namespaceURI, attribute.name, value);
				}
				if (element.tagName.toLowerCase() === 'style') element.textContent = rewriteUrls(element.textContent);
			}
			contextThumb.dataset.heroVariant = source.dataset.heroVariant;
			contextThumb.replaceChildren(copy);
			setText(contextNumber, chapterNumber(contextIndex));
			setText(contextTitle, states[contextIndex].title);
			context.setAttribute('aria-label', slideButtons[contextIndex].getAttribute('aria-label'));
			context.dataset.storyContextIndex = String(contextIndex);
			geometryDirty = true;
		};
		const refreshContext = () => {
			const visible = !dismissed && !document.hidden && !picking() && (pointerInside || focusInside || dragging || scrollingUntil > performance.now());
			if (!visible && context.contains(document.activeElement)) {
				contextClosing = true;
				timeline.focus({ preventScroll: true });
				contextClosing = false;
			}
			contextVisible = visible;
			controls.dataset.contextVisible = String(visible);
			context.inert = !visible;
			context.tabIndex = visible ? 0 : -1;
			context.setAttribute('aria-hidden', String(!visible));
			if (visible) { syncContextImage(); contextBoard.wake(); }
		};
		const showContext = (index, nextFraction, source) => {
			contextIndex = clampIndex(index);
			contextFraction = Math.max(0, Math.min(1, loop.reducedMotion() ? chapterFraction(contextIndex) : nextFraction));
			controls.dataset.contextSource = source;
			if (dragging || focusInside || ['focus', 'scroll', 'scrub'].includes(source)) controls.dataset.contextMotion = 'none';
			else if (source === 'hover' || pointerInside) controls.dataset.contextMotion = 'hover';
			refreshContext();
		};
		const reflectContext = () => {
			const preview = hoverIndex ?? focusIndex;
			showContext(preview ?? selectedIndex, fraction, preview !== null ? hoverIndex !== null ? 'hover' : 'focus' : dragging ? 'scrub' : scrollingUntil > performance.now() ? 'scroll' : 'current');
		};
		const pulseContext = () => {
			if (scrollTimer !== null) window.clearTimeout(scrollTimer);
			scrollingUntil = performance.now() + 1000;
			scrollTimer = window.setTimeout(() => { scrollTimer = null; scrollingUntil = 0; refreshContext(); }, 1000);
			reflectContext();
		};
		const lockHover = () => { hoverLocked = true; pendingRailY = null; hoverIndex = hoverTime = null; focusIndex = null; };
		const previewFrame = (index, source, time = states[index].time) => {
			if (dragging || picking() || (source === 'hover' && hoverLocked)) return;
			if (source === 'hover') { if (hoverIndex === index && hoverTime === time) return; hoverIndex = index; hoverTime = time; }
			else { if (focusIndex === index) return; focusIndex = index; }
			onPreview(index, source, time);
			reflectContext();
		};
		const dismiss = () => {
			dismissed = true;
			pointerInside = focusInside = false;
			scrollingUntil = 0;
			if (scrollTimer !== null) window.clearTimeout(scrollTimer);
			scrollTimer = null;
			clearSources();
			lockHover();
			refreshContext();
		};
		if (chapters) {
			const trigger = picker.querySelector('.story-chapter-trigger');
			const list = chapters.querySelector('.story-chapter-list');
			const links = [...list.querySelectorAll('[data-story-jump]')];
			const current = () => links.find(link => link.hasAttribute('aria-current')) ?? links[0];
			const focusChapter = entry => {
				entry.focus({ preventScroll: true });
				entry.scrollIntoView({ block: 'nearest', behavior: 'instant' });
			};
			const close = () => {
				if (picking()) chapters.hidePopover();
			};
			picker.dataset.chapterInput = 'keyboard';
			picker.addEventListener('pointerdown', () => { picker.dataset.chapterInput = 'pointer'; });
			trigger.addEventListener('click', event => { picker.dataset.chapterInput = event.detail > 0 ? 'pointer' : 'keyboard'; });
			chapters.addEventListener('beforetoggle', event => {
				const opening = event.newState === 'open';
				trigger.setAttribute('aria-expanded', String(opening));
				list.inert = !opening;
				if (opening) {
					dismiss();
					latestPoint = null;
					contextBoard.wake();
				} else dismissed = false;
			});
			chapters.addEventListener('toggle', () => {
				if (!picking() || list.contains(document.activeElement)) return;
				if (picker.dataset.chapterInput === 'keyboard') focusChapter(current());
				else current().scrollIntoView({ block: 'nearest', behavior: 'instant' });
			});
			chapters.addEventListener('click', event => {
				if (!event.target.closest('[data-story-jump]')) return;
				close();
				trigger.focus({ preventScroll: true });
			});
			picker.addEventListener('keydown', event => {
				picker.dataset.chapterInput = 'keyboard';
				if (event.key === 'Escape' && picking()) {
					event.preventDefault();
					close();
					trigger.focus({ preventScroll: true });
					return;
				}
				const index = links.indexOf(event.target);
				const next = { Home: 0, End: links.length - 1, ArrowUp: index - 1, ArrowDown: index + 1 }[event.key];
				if (next === undefined) return;
				event.preventDefault();
				if (!picking()) chapters.showPopover({ source: trigger });
				focusChapter(index < 0 && event.key.startsWith('Arrow') ? current() : links[(next + links.length) % links.length]);
			});
			picker.addEventListener('focusout', event => {
				if (picker.dataset.chapterInput === 'keyboard' && event.relatedTarget && !picker.contains(event.relatedTarget)) close();
			});
			storyRoot.addEventListener('vpk:story-mode', close);
			window.addEventListener('beforeprint', close);
			matchMedia('(max-width: 760px)').addEventListener('change', close);
		}
		let pickerMaxTop = Infinity;
		const configureSpacing = () => {
			spacingDirty = false;
			geometryDirty = true;
			const header = storyRoot.querySelector('.story-bar').getBoundingClientRect();
			pickerMaxTop = railTools.getBoundingClientRect().top - (picker?.offsetHeight ?? 0);
			const available = horizontal ? window.innerHeight - header.height - 144
				: window.innerHeight - 2 * (Math.max(header.bottom, window.innerHeight - pickerMaxTop) + 24);
			const intervals = !horizontal && pageBased ? Math.max(1, states.length - 1) : timeIntervals;
			const limit = Math.min(20, (window.innerWidth - 160) / Math.max(1, states.length - 1), available / intervals);
			tickGap = Math.max(1, Math.floor(limit / spacingStep)) * spacingStep;
			controls.style.setProperty('--story-tick-gap',`${tickGap}px`);
			controls.style.setProperty('--story-page-span',`${(states.length-1)*tickGap+1}px`);
			controls.style.setProperty('--story-time-span',`${timeIntervals*tickGap+1}px`);
		};
		const measure = () => {
			const bounds = ruler.getBoundingClientRect();
			if(horizontal&&!pageBased) {
				const count=Math.max(1,Math.floor((bounds.width-1)/tickGap));
				if(count!==tickCount){activeTick=-1;buildTicks(count);}
			}
			rulerBounds = { top: bounds.top, bottom: bounds.bottom, left: bounds.left, right: bounds.right };
			rulerHeight = horizontal ? bounds.width : bounds.height;
			rulerTop = horizontal ? bounds.left : bounds.top;
			const controlsBounds = controls.getBoundingClientRect(), contextBounds = context.getBoundingClientRect();
			controlsTop = controlsBounds.top; controlsLeft = controlsBounds.left;
			contextHeight = contextBounds.height; contextWidth = contextBounds.width;
			if (picker && !horizontal) {
				const fromBottom = Math.round((window.innerHeight - controlsBounds.bottom) / spacingStep) * spacingStep;
				picker.style.setProperty('--story-chapter-top', Math.min(pickerMaxTop, window.innerHeight - fromBottom) + 'px');
			}
			if (horizontal) {
				const headerBottom = storyRoot.querySelector('.story-bar').getBoundingClientRect().bottom;
				const above = controlsTop - Math.max(0, headerBottom) - 24;
				const below = window.innerHeight - controlsBounds.bottom - 24;
				const useBelow = above < Math.min(200, below);
				controls.dataset.popupSide = useBelow ? 'below' : 'above';
			}
			const ratio = window.devicePixelRatio || 1;
			const spacing = tickGap;
			const inset = Math.round((rulerHeight - 1 - spacing * tickCount) * ratio / 2) / ratio;
			for (const [index, row] of tickRows.entries()) {
				row.style[horizontal ? 'left' : 'top'] = `${inset + index * spacing + 0.5}px`;
			}
			const labels = [...timestampLabels.children];
			const labelWidths = labels.map(label => label.getBoundingClientRect().width);
			const positions = labels.map(label => inset + Number(label.dataset.timelinePosition) * spacing * tickCount + 0.5);
			const endLeft = positions.at(-1) - (labelWidths.at(-1) || 0);
			let previousRight = positions[0] + (labelWidths[0] || 0);
			for (const [index, label] of labels.entries()) {
				const edge = index === 0 || index === labels.length - 1;
				const left = positions[index] - labelWidths[index] / 2, right = left + labelWidths[index];
				const visible = edge || left >= previousRight + 12 && right <= endLeft - 12;
				label.style.left = `${positions[index]}px`;
				label.style.visibility = visible ? 'visible' : 'hidden';
				if (visible && !edge) previousRight = right;
			}
			geometryDirty = false;
		};
		const paintTicks = () => {
			const nearest = motion.nearest(tickPositions, fraction);
			if (nearest !== activeTick) {
				if (activeTick >= 0) tickLines[activeTick].classList.remove('story-timeline-playhead');
				activeTick = nearest;
				tickLines[activeTick].classList.add('story-timeline-playhead');
			}
			const translate = horizontal ? `${magnet.y.value.toFixed(3)}px ${magnet.x.value.toFixed(3)}px` : `${magnet.x.value.toFixed(3)}px ${magnet.y.value.toFixed(3)}px`;
			if (ticks.style.translate !== translate) ticks.style.translate = translate;
			for (const [index, tick] of tickLines.entries()) {
				const baseLength = horizontal && tick.dataset.intermediate === 'true' ? 8 : 14;
				const pose = motion.pose(tickPositions[index], lensCenter, rulerHeight, magnet.amount.value, index === activeTick, baseLength);
				const rowTranslate = horizontal ? `${pose.offsetY.toFixed(3)}px 0px` : `0px ${pose.offsetY.toFixed(3)}px`;
				if (tickRows[index].style.translate !== rowTranslate) tickRows[index].style.translate = rowTranslate;
				const transform = `scale${horizontal ? 'Y' : 'X'}(${pose.scale.toFixed(4)})`;
				const opacity = Math.max(0, pose.opacity - (horizontal && tick.dataset.intermediate === 'true' && index !== activeTick ? 0.24 : 0)).toFixed(4);
				if (tick.style.transform !== transform) tick.style.transform = transform;
				if (tick.style.opacity !== opacity) tick.style.opacity = opacity;
			}
		};
		const snapToPixel = (offset, origin) => {
			const ratio = window.devicePixelRatio || 1;
			return Math.round((origin + offset) * ratio) / ratio - origin;
		};
		const writePosition = () => {
			paintTicks();
			if (horizontal && !pageBased) {
				const position = 1 + playbackFraction * Math.max(0, rulerHeight - 2);
				videoPlayhead.style.transform = `translateX(${position}px) translateX(-50%)`;
				videoPlayhead.dataset.playbackSeconds = String(playbackSeconds);
			}
			if (!contextVisible && !horizontal) return;
			if (horizontal) {
				const minimum = 12 - controlsLeft, maximum = Math.max(minimum, innerWidth - 12 - controlsLeft - contextWidth);
				const position = Math.max(minimum, Math.min(maximum, rulerTop - controlsLeft + contextFraction * rulerHeight + magnet.y.value - contextWidth / 2));
				context.style.transform = `translateX(${snapToPixel(position, controlsLeft)}px)`;
				return;
			}
			const minimum = 12 - controlsTop;
			const maximum = Math.max(minimum, window.innerHeight - 12 - controlsTop - contextHeight);
			const contextOffset = motion.pose({ fraction: contextFraction }, lensCenter, rulerHeight, magnet.amount.value, false).offsetY;
			contextY = Math.max(minimum, Math.min(maximum, rulerTop - controlsTop + contextFraction * rulerHeight + contextOffset + magnet.y.value - contextHeight / 2));
			context.style.transform = `translateY(${snapToPixel(contextY, controlsTop)}px)`;
		};
		const contextBoard = loop.register(controls, dt => {
			if(spacingDirty)configureSpacing();
			if (geometryDirty) measure();
			if (pendingRailY !== null && !dragging && !hoverLocked) {
				if(loop.reducedMotion())previewFrame(nearestChapter(pendingRailY),'hover');
				else {
					const position=Math.max(0,Math.min(1,(pendingRailY-rulerTop)/Math.max(1,rulerHeight)));
					const time=pageBased?pageTime(position*(states.length-1)):position*duration;
					const index=Math.max(0,states.findLastIndex(state=>state.time<=time+.00001));
					previewFrame(index,'hover',time);
				}
			}
			if (geometryDirty) measure();
			const target = proximityTarget(loop.reducedMotion() || document.hidden ? null : latestPoint);
			if (target.amount > 0) lensCenter = target.center;
			let moving = false;
			for (const axis of ['x', 'y', 'amount']) {
				if (loop.reducedMotion() || document.hidden) { magnet[axis].value = 0; magnet[axis].velocity = 0; }
				else moving = motion.advance(magnet[axis], target[axis], dt) || moving;
			}
			writePosition();
			return moving;
		});
		const scheduleLens = clientY => { if (clientY === null) latestPoint = null; contextBoard.wake(); };
		document.addEventListener('pointermove', event => {
			latestPoint = canHover(event) && !picking() && !picker?.contains(event.target) ? { x: event.clientX, y: event.clientY } : null;
			if (geometryDirty || proximityTarget(latestPoint).amount > 0 || magnet.amount.value > 0) contextBoard.wake();
		}, { passive: true });
		document.addEventListener('pointerleave', () => scheduleLens(null));
		const finishDrag = event => {
			if (pointerId !== null && event?.pointerId !== undefined && event.pointerId !== pointerId) return;
			dragging = false;
			pointerId = null;
			controls.dataset.scrubbing = 'false';
			refreshContext();
		};
		controls.addEventListener('pointerenter', event => {
			if (!canHover(event)) return;
			pointerInside = true;
			reflectContext();
		});
		controls.addEventListener('pointerleave', event => {
			if (event.pointerType === 'touch') return;
			pointerInside = false;
			pendingRailY = null;
			dismissed = false;
			clearSource('hover');
			scheduleLens(null);
			refreshContext();
		});
		controls.addEventListener('pointermove', event => {
			if (!canHover(event)) return;
			pointerInside = true;
			const moved = !lastPointer || Math.abs(event.clientX - lastPointer.x) + Math.abs(event.clientY - lastPointer.y) > .5;
			lastPointer = { x: event.clientX, y: event.clientY };
			if (!moved) return;
			hoverLocked = false;
			if (rulerGroup.contains(event.target)) { dismissed = false; pendingRailY = coordinate(event); scheduleLens(coordinate(event)); }
			else {
				pendingRailY = null;
				scheduleLens(null);
				const slide = event.target.closest('[data-story-slide-index]');
				if (slide && carousel.contains(slide)) { if (!slideHoverPaused) previewFrame(Number(slide.dataset.storySlideIndex), 'hover'); }
				else if (!context.contains(event.target) && !(horizontal && event.target === controls) && !carousel.contains(event.target)) clearSource('hover');
			}
			refreshContext();
		});
		controls.addEventListener('pointerdown', event => {
			pointerFocus = true;
			if (event.pointerType === 'touch' && !context.contains(event.target)) { clearSources(); pulseContext(); }
		});
		controls.addEventListener('focusin', event => {
			if (contextClosing) return;
			if (pointerFocus) { pointerFocus = false; return; }
			if (!controls.contains(event.relatedTarget) && !picking()) dismissed = false;
			if (dismissed) return;
			focusInside = true;
			if (!context.contains(event.target)) reflectContext();
			else refreshContext();
		});
		controls.addEventListener('focusout', event => {
			if (controls.contains(event.relatedTarget)) return;
			focusInside = false;
			dismissed = false;
			clearSource('focus');
			refreshContext();
		});
		controls.addEventListener('keydown', event => {
			pointerFocus = false;
			controls.dataset.contextMotion = 'none';
			if (event.key === 'Escape') { event.preventDefault(); dismiss(); }
		});
		context.addEventListener('click', event => { const index = contextIndex; clearSources(); lockHover(); onAction('select', index, { animate: event.detail > 0 }); });
		context.addEventListener('focus', () => { if (!pointerFocus && !dismissed) previewFrame(contextIndex, 'focus'); });
		context.addEventListener('blur', () => clearSource('focus'));
		for (const button of [playButton, replayButton]) button.addEventListener('click', event => {
			clearSources();
			lockHover();
			onAction(button.dataset.timelineAction, undefined, { animate: event.detail > 0 });
		});
		timeline.addEventListener('pointerdown', event => {
			if (dragging) return;
			dragging = true;
			pointerId = event.pointerId;
			dismissed = false;
			controls.dataset.scrubbing = 'true';
			clearSources();
			lockHover();
			reflectContext();
		});
		for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) timeline.addEventListener(type, finishDrag);
		window.addEventListener('pointerup', finishDrag);
		window.addEventListener('pointercancel', finishDrag);
		window.addEventListener('blur', () => { finishDrag(); clearSources(); pendingRailY = null; pointerInside = false; focusInside = false; scheduleLens(null); refreshContext(); });
		const scrub = () => {
			dismissed = false;
			lockHover();
			onSeek(pageBased ? pageTime(timeline.value) : Number(timeline.value) * playbackRate);
			reflectContext();
		};
		timeline.addEventListener('input', scrub);
		timeline.addEventListener('change', scrub);
		timeline.addEventListener('keydown', event => {
			if (!pageBased || event.altKey || event.ctrlKey || event.metaKey) return;
			const direction = { ArrowUp: -1, ArrowLeft: -1, PageUp: -1, ArrowDown: 1, ArrowRight: 1, PageDown: 1 }[event.key];
			const target = event.key === 'Home' ? 0 : event.key === 'End' ? states.length - 1 : direction !== undefined ? clampIndex(selectedIndex + direction) : null;
			if (target === null) return;
			event.preventDefault();
			timeline.value = String(target);
			scrub();
		});
		document.addEventListener('pointerdown', event => { if (!controls.contains(event.target) && contextVisible) dismiss(); });
		const inSlides = () => controls.dataset.timelineView === 'carousel';
		// Selecting re-centres the strip under a still pointer; hover previews wait until the pointer really moves.
		let slideHoverPaused = false;
		carousel.addEventListener('pointermove', () => { slideHoverPaused = false; }, { passive: true });
		const selectSlide = (index, focus = false, options = {}) => {
			const target = Math.max(0, Math.min(states.length - 1, index));
			slideHoverPaused = true;
			clearSources(); lockHover(); onAction('select', target, options);
			if (focus) slideButtons[target].focus({ preventScroll: true });
		};
		for (const [index, choice] of slideButtons.entries()) {
			choice.addEventListener('click', event => selectSlide(index, false, { animate: event.detail > 0 }));
			choice.addEventListener('keydown', event => {
				const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: states.length - 1 }[event.key];
				if (target === undefined) return;
				event.preventDefault(); selectSlide(target, true, { animate: false });
			});
		}
		// Page-level arrow keys in Slides are owned by story-layout.js; the carousel handles only its own focused keys.
		document.addEventListener('keydown', event => {
			if (event.key === 'Escape' && contextVisible && !controls.contains(event.target)) { event.preventDefault(); dismiss(); }
		});
		document.addEventListener('visibilitychange', () => { if (document.hidden) { finishDrag(); clearSources(); pendingRailY = null; scheduleLens(null); refreshContext(); } });
		loop.onReducedMotionChange(() => { scheduleLens(null); reflectContext(); });
		if (window.ResizeObserver) {
			const resize = new ResizeObserver(() => { geometryDirty = true; contextBoard.wake(); });
			resize.observe(ruler); resize.observe(context);
			const tools = new ResizeObserver(() => {
				spacingDirty = geometryDirty = true; contextBoard.wake();
			});
			tools.observe(storyRoot.querySelector('.story-bar'));
			tools.observe(railTools);
		}
		window.addEventListener('resize', () => { spacingDirty = geometryDirty = true; contextBoard.wake(); }, { passive: true });
		document.addEventListener('scroll', event => {
			if (horizontal && !controls.contains(event.target)) { geometryDirty = true; contextBoard.wake(); }
		}, { passive: true, capture: true });
		const render = ({ time, displayTime = time, selectedIndex: currentIndex, previewIndex, playAction, status }) => {
			const selectedChanged = currentIndex !== selectedIndex;
			selectedIndex = currentIndex;
			setIcon(playButton.querySelector('.story-dock-icon'), playAction === 'Pause' ? 'pause' : 'play', playAction === 'Pause' ? 'Ⅱ' : '▶');
			playButton.setAttribute('aria-label', `${playAction} ${horizontal && !pageBased ? 'video preview' : 'animation'}`);
			playButton.dataset.tip = `${playAction} ${horizontal && !pageBased ? 'video preview' : 'animation'}`;
			playButton.setAttribute('aria-pressed', String(playAction === 'Pause'));
			timeline.value = String(pageBased ? pagePosition(time) : time / playbackRate);
			timeline.setAttribute('aria-valuetext', horizontal && !pageBased ? `${formatTime(time / playbackRate)} of ${formatTime(durationSeconds)}. ${states[selectedIndex].title}` : states[selectedIndex].title);
			setText(playbackStatus, status);
			for (const [index, choice] of slideButtons.entries()) {
				if (index === selectedIndex) choice.setAttribute('aria-current', 'step');
				else choice.removeAttribute('aria-current');
				choice.toggleAttribute('data-preview', index === previewIndex);
				choice.tabIndex = index === selectedIndex ? 0 : -1;
			}
			if (selectedChanged && inSlides()) centreSlide(selectedIndex);
			fraction = pageBased ? pagePosition(displayTime) / Math.max(1, states.length - 1) : Math.max(0, Math.min(1, displayTime / duration));
			playbackFraction = Math.max(0, Math.min(1, time / duration));
			playbackSeconds = playbackFraction * durationSeconds;
			reflectContext();
			if (geometryDirty) measure();
			writePosition();
		};
		const getState = () => ({ orientation: horizontal ? 'horizontal' : 'vertical', navigation: pageBased ? 'pages' : 'time', dismissed, dragging, selectedIndex, hoverLocked, hoverIndex, focusIndex, contextVisible, contextIndex, contextFraction, contextY, activeTick, magnet: { x: magnet.x.value, y: magnet.y.value, amount: magnet.amount.value }, scrolling: scrollingUntil > performance.now() });
		const orient = () => {
			const nextVideo = storyRoot?.dataset.storyMode === 'theater';
			const nextHorizontal = nextVideo || storyRoot?.dataset.storyMode === 'carousel';
			const nextPageBased = ['page', 'carousel'].includes(storyRoot?.dataset.storyMode);
			controls.dataset.orientation = nextHorizontal ? 'horizontal' : 'vertical';
			controls.dataset.timelineView = storyRoot?.dataset.storyMode || 'page';
			// Slides swaps the tick ruler for the carousel; the unused set leaves layout, tab order and the a11y tree.
			const slidesView = storyRoot?.dataset.storyMode === 'carousel';
			carousel.hidden = carousel.inert = !slidesView;
			bar.hidden = bar.inert = slidesView;
			if (horizontal === nextHorizontal && pageBased === nextPageBased) {
				configureSpacing();
				return;
			}
			dismiss(); finishDrag();
			const focused = controls.contains(document.activeElement) ? document.activeElement : null;
			const wasVideo = horizontal && !pageBased;
			horizontal = nextHorizontal;
			pageBased = nextPageBased;
			if (nextVideo && !wasVideo) {
				storyRoot.querySelector('[data-video-timeline]').append(controls);
				transport.append(replayButton); rulerGroup.append(timestampLabels);
				playButton.dataset.videoAction = 'play'; replayButton.dataset.videoAction = 'replay'; timeline.dataset.videoProgress = '';
			} else if (!nextVideo && wasVideo) {
				home.after(controls); replayButton.remove();
				timestampLabels.remove();
				delete playButton.dataset.videoAction; delete replayButton.dataset.videoAction; delete timeline.dataset.videoProgress;
			}
			fullscreen.hidden = !nextVideo;
			configureSpacing();
			timeline.setAttribute('aria-orientation', horizontal ? 'horizontal' : 'vertical');
			timeline.setAttribute('aria-label', nextVideo ? 'Video preview progress' : horizontal ? 'Slide navigation' : 'Chapter navigation');
			for (const state of Object.values(magnet)) { state.value = 0; state.velocity = 0; }
			latestPoint = pendingRailY = lastPointer = null; activeTick = -1; geometryDirty = true;
			buildTicks();
			dismissed = false;
			focused?.focus({ preventScroll: true }); contextBoard.wake();
			if (inSlides()) requestAnimationFrame(() => centreSlide(selectedIndex));
		};
		storyRoot?.addEventListener('vpk:story-mode', orient);
		let tipTimer = null, activeTip = null;
		storyRoot?.addEventListener('pointerover', event => {
			if (!canHover(event)) return;
			const tip = event.target.closest('[data-tip]');
			if (!tip || tip === activeTip) return;
			if (tipTimer !== null) clearTimeout(tipTimer);
			tipTimer = null;
			tip.dataset.tipImmediate = String(Boolean(activeTip));
			activeTip = tip;
		});
		storyRoot?.addEventListener('pointerout', event => {
			if (!activeTip || activeTip.contains(event.relatedTarget)) return;
			if (tipTimer !== null) clearTimeout(tipTimer);
			tipTimer = setTimeout(() => { activeTip = null; tipTimer = null; }, 120);
		});
		controls.dataset.scrubbing = 'false';
		controls.dataset.contextVisible = 'false';
		context.inert = true;
		context.tabIndex = -1;
		context.setAttribute('aria-hidden', 'true');
		orient();
		window.__vpkStoryTimeline = { getState, dismiss, showContext: () => { dismissed = false; pulseContext(); }, hideContext: dismiss };
		return { render, lockHover, slideButtons, announcement };
	};
})();
