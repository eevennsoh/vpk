import { DOMParser } from 'linkedom';
import { matchOutlines } from './figure-outline.mjs';

function fields(value, allowed) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('expected a motion object');
	for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error('unknown motion field ' + key);
}

function vector(value, length, name) {
	if (!Array.isArray(value) || value.length !== length || !value.every(Number.isFinite)) throw new Error(name + ' needs ' + length + ' finite numbers');
	return value;
}

function interval(value) {
	const [a, b] = vector(value, 2, 'at');
	if (a < 0 || b > 1 || a >= b) throw new Error('at needs increasing fractions in [0, 1]');
	return [a, b];
}

// Bind selectors against the still, before the browser adds hit areas and
// highlight copies. Only local element numbers and drawing data ship.
function drawing(source) {
	const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
	const nodes = new Map([...svg.querySelectorAll('*')].map((node, index) => [node, index]));
	const used = new Set();
	const branches = new Set();
	function take(select, single = false) {
		if (typeof select !== 'string' || !select.trim()) throw new Error('expected an SVG selector');
		const found = [...svg.querySelectorAll(select)];
		if (single && found.length !== 1) throw new Error(select + ' must select one carried mark, got ' + found.length);
		if (!found.length) throw new Error('no match for ' + select);
		for (const node of found) {
			if (!nodes.has(node) || node.closest('defs, style, title, desc, script')) throw new Error('expected visible artwork for ' + select);
			if (branches.has(node) || used.has(node)) throw new Error('overlapping motion tracks at ' + select);
			used.add(node);
			for (let parent = node.parentNode; parent !== svg; parent = parent.parentNode) {
				if (used.has(parent)) throw new Error('overlapping motion tracks at ' + select);
				branches.add(parent);
			}
		}
		return found;
	}
	function parts(tracks, entering) {
		const result = [];
		for (const track of tracks) {
			fields(track, ['select', 'at', 'effect', 'offset', 'scale', 'spread', 'ring']);
			const { select, effect = 'fade', offset, scale, spread = 0, ring } = track;
			const [start, end] = interval(track.at);
			if (!['fade', 'draw', 'wipe'].includes(effect)) throw new Error('unknown motion effect ' + effect);
			if (offset !== undefined) vector(offset, 2, 'offset');
			if (scale !== undefined && !(Number.isFinite(scale) && scale >= 0)) throw new Error('scale must be non-negative');
			if (!Number.isFinite(spread) || Math.abs(spread) >= 1) throw new Error('spread must be between -1 and 1');
			const found = take(select);
			if (effect === 'draw' && found.some(n => !n.matches('path, line, polyline, circle, ellipse, rect, polygon'))) throw new Error('draw needs strokes, not groups');
			if (ring) {
				vector(ring, 3, 'ring');
				if (offset || ring[2] <= 0 || found.some(n => n.localName !== 'rect')) throw new Error('ring needs rectangles, a positive radius and no offset');
				// Keep neighbours on the same side as the grid opens. Document
				// order would weave every row through the centre of the ring.
				const coords = found.map(n => [Number(n.getAttribute('x')) + Number(n.getAttribute('width')) / 2, Number(n.getAttribute('y')) + Number(n.getAttribute('height')) / 2]);
				const [cx, cy] = [0, 1].map(i => coords.reduce((sum, p) => sum + p[i], 0) / coords.length);
				const angles = new Map(found.map((n, i) => [n, Math.atan2(coords[i][1] - cy, coords[i][0] - cx)]));
				found.sort((a, b) => angles.get(a) - angles.get(b));
			}
			result.push({ nodes: found.map(n => nodes.get(n)), start, end, spread, effect, offset, scale, ring });
		}
		// Unassigned context retires before the move. New context follows it.
		// Work at the largest untouched branch, not every path in an illustration.
		const rest = [];
		function collect(parent) {
			for (const node of parent.children) {
				if (used.has(node) || node.matches('defs, style, title, desc, script')) continue;
				if (branches.has(node)) collect(node);
				else rest.push(nodes.get(node));
			}
		}
		collect(svg);
		if (rest.length) result.push({ nodes: rest, start: entering ? .8 : 0, end: entering ? 1 : .2, spread: 0, effect: 'fade' });
		return result;
	}
	return { take, parts, index: node => nodes.get(node) };
}

function compile(spec, previous, next, stage) {
	fields(spec, ['start', 'carry', 'exit', 'enter']);
	const { start = .35, carry = [], exit = [], enter = [] } = spec;
	if (!Number.isFinite(start) || start < 0 || start >= 1) throw new Error('start must be in [0, 1)');
	if (![carry, exit, enter].every(Array.isArray)) throw new Error('carry, exit and enter must be arrays');
	if (!carry.length && !(exit.length && enter.length)) throw new Error('name a carry or choreograph both exit and enter');
	const left = drawing(previous.svg), right = drawing(next.svg);
	const keys = new Set();
	const shared = carry.map(track => {
		fields(track, ['key', 'from', 'to', 'at', 'via', 'bow', 'labels']);
		const { key, via, bow = 0 } = track;
		if (typeof key !== 'string' || !key.trim() || keys.has(key)) throw new Error('give every carry a unique key');
		keys.add(key);
		if (!Number.isFinite(bow)) throw new Error('bow needs a finite vertical displacement');
		if (via !== undefined && via !== 'level') throw new Error('unknown carry via ' + via);
		const [a, b] = interval(track.at ?? [.18, .74]);
		const [from] = left.take(track.from, true), [to] = right.take(track.to, true);
		const outline = matchOutlines(from, to, stage);
		if (track.labels !== undefined) {
			if (track.labels !== true || from.localName !== 'rect' || to.localName !== 'rect') throw new Error('labels needs a pair of labelled rectangles');
			outline.a.labels = left.take(track.from + ' ~ text').map(left.index);
			outline.b.labels = right.take(track.to + ' ~ text').map(right.index);
		}
		return { key, from: left.index(from), to: right.index(to), start: a, end: b, via, bow, ...outline };
	});
	return { start, carry: shared, exit: left.parts(exit, false), enter: right.parts(enter, true) };
}

export function compileMotions(steps, figures, indices, stage) {
	if (!steps.some(step => step.motion !== undefined)) return undefined;
	return steps.map(({ motion, id, time }, i) => {
		if (i && time <= steps[i - 1].time) throw new Error('figure motion needs strictly increasing chapter times');
		if (motion === undefined) return null;
		try {
			if (!i || indices[i] === indices[i - 1]) throw new Error('an incoming move needs two distinct drawings');
			return compile(motion, figures[indices[i - 1]], figures[indices[i]], stage);
		} catch (error) {
			throw new Error('buildStory: ' + id + '.motion: ' + error.message, { cause: error });
		}
	});
}
