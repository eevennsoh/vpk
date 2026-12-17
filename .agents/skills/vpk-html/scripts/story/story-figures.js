(() => {
	const root = document.querySelector('#story-hero [data-vpk-figure="story-figures"]');
	const island = document.querySelector('[data-story-figures-model]');
	if (!root || !island) return;
	const model = JSON.parse(island.textContent);
	const { figures, labels, motions } = model;
	const pose = createFigurePose(model);
	const stage = root.querySelector('svg[data-story-figures]');
	const layers = [...stage.querySelectorAll(':scope > [data-story-figure]')];
	const drawings = motions ? layers.map(layer => [...layer.querySelector('svg').querySelectorAll('*')]) : [];
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
	const restore = (node, name, value) => value === null ? node.removeAttribute(name) : node.setAttribute(name, value);
	const blend = (a, b, f) => {
		if (a === b) return a;
		const ink = value => value === 'none' ? 'transparent' : value;
		return 'color-mix(in srgb, ' + ink(a) + ' ' + ((1 - f) * 100).toFixed(2) + '%, ' + ink(b) + ')';
	};

	// Bind once, before the chart runtime adds its hit targets. All geometry
	// is in SVG units. A frame writes only the active tracks and never measures.
	function part(track, nodes, entering) {
		const { start, end, spread, effect, ring, scale = 1 } = track;
		return track.nodes.map((index, i, list) => {
			const node = nodes[index];
			const style = node.getAttribute('style');
			const length = node.getAttribute('pathLength');
			const opacity = Number(node.style.opacity || node.getAttribute('opacity') || 1);
			const order = i / Math.max(1, list.length - 1);
			const delay = (end - start) * Math.abs(spread);
			const first = start + delay * (spread < 0 ? 1 - order : order);
			const last = first + end - start - delay;
			let [dx, dy] = track.offset ?? [0, 0];
			if (ring) {
				const angle = 2 * Math.PI * (i + .5) / list.length - Math.PI;
				dx = ring[0] + ring[2] * Math.cos(angle) - Number(node.getAttribute('x')) - Number(node.getAttribute('width')) / 2;
				dy = ring[1] + ring[2] * Math.sin(angle) - Number(node.getAttribute('y')) - Number(node.getAttribute('height')) / 2;
			}
			let previous;
			return {
				render(t) {
					const f = pose.phase(t, first, last);
					const amount = entering ? f : 1 - f;
					if (amount === previous) return;
					previous = amount;
					if (amount === 1) {
						restore(node, 'style', style);
						if (effect === 'draw') restore(node, 'pathLength', length);
						return;
					}
					const away = 1 - amount;
					if (effect === 'draw') {
						node.setAttribute('pathLength', '1');
						node.style.strokeDasharray = '1 1';
						node.style.strokeDashoffset = String(away);
					} else if (effect === 'wipe') {
						node.style.clipPath = 'inset(0 ' + (away * 100) + '% 0 0) fill-box';
					}
					node.style.opacity = String((ring ? Math.min(1, amount * 12) : effect === 'fade' ? amount : Math.min(1, amount * 16)) * (Number.isFinite(opacity) ? opacity : 1));
					if (dx || dy || scale !== 1) {
						node.style.transformBox = 'fill-box';
						node.style.transformOrigin = 'center';
						node.style.transform = 'translate(' + dx * away + 'px,' + dy * away + 'px) scale(' + (1 + (scale - 1) * away) + ')';
					}
				},
				reset() {
					previous = undefined;
					restore(node, 'style', style);
					if (effect === 'draw') restore(node, 'pathLength', length);
				},
			};
		});
	}

	const graphic = tag => document.createElementNS(stage.namespaceURI, tag);
	// Move node names at their original type size. Only the box stretches.
	function names(shape, nodes) {
		const group = graphic('g');
		const originals = shape.labels.map(index => nodes[index]);
		const [scale, ox, oy] = shape.space;
		const [cx, cy] = [0, 1].map(axis => {
			const values = shape.points.filter((_, i) => i % 2 === axis);
			return (Math.min(...values) + Math.max(...values)) / 2;
		});
		group.toggleAttribute('data-story-compact', originals[0].ownerSVGElement.hasAttribute('data-story-compact'));
		for (const node of originals) {
			const copy = node.cloneNode(true);
			copy.removeAttribute('id');
			group.append(copy);
		}
		return { group, originals, cx, cy, place(x, y, alpha) {
			group.setAttribute('transform', 'translate(' + (ox + x - cx) + ' ' + (oy + y - cy) + ') scale(' + scale + ')');
			group.setAttribute('opacity', String(alpha));
		} };
	}

	function carry(track, left, right) {
		const { a, b } = track;
		const source = left[track.from], target = right[track.to];
		const caption = a.labels ? [names(a, left), names(b, right)] : [];
		const originals = [source, target, ...caption.flatMap(side => side.originals)];
		const styles = originals.map(n => n.getAttribute('style'));
		const group = graphic('g');
		const path = graphic('path');
		path.setAttribute('data-story-carry', track.key);
		group.setAttribute('data-story-snapshot-skip', '');
		group.setAttribute('aria-hidden', 'true');
		group.setAttribute('pointer-events', 'none');
		group.append(path, ...caption.map(side => side.group));
		path.setAttribute('stroke-linejoin', 'round');
		path.setAttribute('stroke-linecap', 'round');
		let previous;
		return {
			render(t) {
				const f = pose.phase(t, track.start, track.end);
				if (f === previous) return;
				previous = f;
				source.style.opacity = f === 0 ? '1' : '0';
				target.style.opacity = f === 1 ? '1' : '0';
				if (!group.parentNode) stage.append(group);
				group.style.display = f === 0 || f === 1 ? 'none' : '';
				if (caption.length) {
					const [l, r] = caption;
					for (const n of l.originals) n.style.opacity = source.style.opacity;
					for (const n of r.originals) n.style.opacity = target.style.opacity;
					const x = l.cx + (r.cx - l.cx) * f, y = l.cy + (r.cy - l.cy) * f + track.bow * 4 * f * (1 - f);
					l.place(x, y, 1 - pose.phase(f, .12, .38));
					r.place(x, y, pose.phase(f, .7, .93));
				}
				path.setAttribute('d', pose.path(track, f));
				path.setAttribute('fill', blend(a.fill, b.fill, f));
				// A hairline keeps a folding paper face legible edge-on.
				const edge = value => value === 'none' ? 'var(--ill-edge)' : value;
				path.setAttribute('stroke', blend(edge(a.stroke), edge(b.stroke), f));
				path.setAttribute('stroke-width', a.width === b.width ? a.width : 'calc(' + a.width + ' * ' + (1 - f) + ' + ' + b.width + ' * ' + f + ')');
			},
			reset() {
				previous = undefined;
				originals.forEach((node, i) => restore(node, 'style', styles[i]));
				group.remove();
			},
		};
	}

	const moves = motions?.map((move, i) => {
		if (!move) return null;
		const left = drawings[figures[i - 1]], right = drawings[figures[i]];
		return [
			...move.exit.flatMap(track => part(track, left, false)),
			...move.enter.flatMap(track => part(track, right, true)),
			...move.carry.map(track => carry(track, left, right)),
		];
	});

	let current = figures[0], active;
	root.addEventListener('vpk:figure-seek', event => {
		const seconds = Number(event.detail.time) || 0;
		root.dataset.heroTime = String(seconds);
		const { figure, next, progress } = pose.frame(seconds, reduced.matches);
		if (active !== next || current !== figure) {
			if (active !== undefined) for (const track of moves[active]) track.reset();
			active = next;
			current = figure;
			root.dataset.storyFigureIndex = String(figure);
			root.toggleAttribute('data-story-moving', next !== undefined);
			stage.setAttribute('aria-label', next === undefined ? labels[figure] : labels[figure] + ' → ' + labels[figures[next]]);
			layers.forEach((layer, i) => {
				const display = i === figure || i === figures[next] ? '' : 'none';
				if (layer.style.display !== display) layer.style.display = display;
			});
		}
		if (active !== undefined) for (const track of moves[active]) track.render(progress);
	});
	root.addEventListener('vpk:figure-capture', event => {
		event.detail.state = { travel: pose.travel(Number(root.dataset.heroTime), event.detail.target) };
	});
})();
