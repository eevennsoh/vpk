// Carried marks use the endpoints' own coordinates. Put both in the outer SVG's
// xMidYMid meet space once, before playback. Never read screen geometry on seek.
const attr = (node, name) => Number(node.getAttribute(name));
const point = (node, x, y) => [attr(node, x), attr(node, y)];
const round = n => Math.round(n * 1000) / 1000;
const distance = ([x, y], [a, b]) => Math.hypot(x - a, y - b);
const numbers = s => s.trim().split(/[\s,]+/).map(Number);

function strokeInStage(width, scale, viewWidth, viewHeight) {
	const literal = /^(\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(px|%)?$/i.exec(width.trim());
	if (!literal) return scale === 1 ? width : `calc((${width}) * ${scale})`;
	const [, amount, unit] = literal;
	// SVG percentages use the normalized diagonal of the local viewport.
	const length = unit === '%' ? Math.hypot(viewWidth, viewHeight) / Math.SQRT2 / 100 : 1;
	return `${Number(amount) * length * scale}px`;
}

function roundedBox(x, y, width, height, rx, ry) {
	const points = [];
	for (const [i, [cx, cy]] of [[x + rx, y + ry], [x + width - rx, y + ry], [x + width - rx, y + height - ry], [x + rx, y + height - ry]].entries()) {
		for (let j = 0; j <= 6; j++) {
			const angle = (i + j / 6) * Math.PI / 2 + Math.PI;
			points.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
		}
	}
	return points;
}

function geometry(node) {
	switch (node.localName) {
		case 'line': return [point(node, 'x1', 'y1'), point(node, 'x2', 'y2')];
		case 'rect': {
			const width = attr(node, 'width'), height = attr(node, 'height');
			const rx = Math.min(width / 2, attr(node, 'rx') || attr(node, 'ry'));
			const ry = Math.min(height / 2, attr(node, 'ry') || rx);
			return roundedBox(...point(node, 'x', 'y'), width, height, rx, ry);
		}
		case 'circle':
		case 'ellipse': {
			const [cx, cy] = point(node, 'cx', 'cy');
			const rx = attr(node, 'r') || attr(node, 'rx'), ry = attr(node, 'r') || attr(node, 'ry');
			return roundedBox(cx - rx, cy - ry, rx * 2, ry * 2, rx, ry);
		}
		case 'polyline':
		case 'polygon': {
			const list = numbers(node.getAttribute('points') || '');
			return list.filter((_, i) => i % 2 === 0).map((x, i) => [x, list[2 * i + 1]]);
		}
		case 'path': {
			const d = node.getAttribute('d')?.trim() || '';
			if (!/^M[\d\s.L,eE+-]+[Zz]?$/.test(d)) break;
			const list = d.slice(1).replace(/[Zz]$/, '').trim().split(/[\s,L]+/).map(Number);
			return list.filter((_, i) => i % 2 === 0).map((x, i) => [x, list[2 * i + 1]]);
		}
	}
	throw new Error('carry needs a rect, circle, ellipse, line, polyline, polygon or one absolute M/L path. Use draw or wipe for other paths.');
}

function outline(node, stage) {
	const svg = node.ownerDocument.documentElement;
	const [x, y, w, h] = numbers(svg.getAttribute('viewBox') || '');
	if (!(w > 0 && h > 0)) throw new Error('carry needs a viewBox');
	for (let n = node; n !== svg; n = n.parentNode) {
		if (n.hasAttribute('transform') || n.localName === 'svg') throw new Error('carry needs geometry in the drawing’s viewBox without nested transforms');
	}
	const scale = Math.min(stage[0] / w, stage[1] / h);
	const ox = (stage[0] - w * scale) / 2 - x * scale;
	const oy = (stage[1] - h * scale) / 2 - y * scale;
	const points = geometry(node).map(([a, b]) => [ox + a * scale, oy + b * scale]);
	if (points.some(p => !p.every(Number.isFinite))) throw new Error('carry needs finite coordinates');
	const closed = ['rect', 'circle', 'ellipse', 'polygon'].includes(node.localName) || /[Zz]\s*$/.test(node.getAttribute('d') || '');
	const paint = (attribute, fallback) => {
		for (let element = node; element; element = element.parentElement) {
			const value = element.style?.getPropertyValue(attribute) || element.getAttribute(attribute);
			if (value && value !== 'inherit') return value;
		}
		return fallback;
	};
	return {
		points, closed,
		fill: paint('fill', 'none'), stroke: paint('stroke', 'none'),
		width: strokeInStage(paint('stroke-width', 'var(--stroke-rule)'), scale, w, h),
		space: [scale, ox, oy],
	};
}

// Match the winding and nearest start corner before interpolation so a card
// can turn into an isometric surface without turning itself inside out.
function align(a, b) {
	const area = points => points.reduce((sum, [x, y], i) => {
		const [u, v] = points[(i + 1) % points.length];
		return sum + x * v - y * u;
	}, 0);
	if (area(a) * area(b) < 0) b.reverse();
	const relative = points => {
		const axes = [0, 1].map(i => points.map(p => p[i]));
		const center = axes.map(ns => (Math.max(...ns) + Math.min(...ns)) / 2);
		return points.map(p => p.map((n, i) => n - center[i]));
	};
	const [start] = relative(a);
	const costs = relative(b).map(p => distance(start, p));
	b.push(...b.splice(0, costs.indexOf(Math.min(...costs))));
}

function measure(points) {
	const run = [0];
	for (let i = 1; i < points.length; i++) run.push(run.at(-1) + distance(points[i], points[i - 1]));
	if (!(run.at(-1) > 0)) throw new Error('carry needs a nonempty outline');
	const stops = run.map(n => n / run.at(-1));
	const sample = t => {
		const i = stops.findIndex(s => s >= t);
		if (stops[i] === t) return points[i];
		const f = (t - stops[i - 1]) / (stops[i] - stops[i - 1]);
		return points[i - 1].map((n, j) => n + (points[i][j] - n) * f);
	};
	return { stops, sample };
}

export function matchOutlines(from, to, stage) {
	const a = outline(from, stage), b = outline(to, stage);
	const closed = a.closed || b.closed;
	if (from.localName === 'rect' && to.localName === 'rect') {
		// Match corresponding corners even when the aspect ratio changes.
		for (const item of [a, b]) item.points = item.points.flat().map(round);
		return { a, b, closed };
	}
	if (a.closed && b.closed) align(a.points, b.points);
	// A line opens into a band by retracing its own edge. A straight closing
	// chord here would invent a wedge of area at the line endpoint.
	if (closed) {
		for (const item of [a, b]) {
			if (item.closed) item.points.push(item.points[0]);
			else item.points.push(...item.points.slice(0, -1).reverse());
		}
	}
	const left = measure(a.points), right = measure(b.points);
	// Union, rather than a fixed sample count, keeps every original vertex.
	const stops = [...new Set([...left.stops, ...right.stops])].sort((x, y) => x - y);
	a.points = stops.flatMap(left.sample).map(round);
	b.points = stops.flatMap(right.sample).map(round);
	return { a, b, closed };
}
