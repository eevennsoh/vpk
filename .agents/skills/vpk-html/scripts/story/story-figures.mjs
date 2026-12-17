// Step figures: a story may show a different drawing per step instead of one hero. Each step names its figure as
// inline SVG or as a skill asset (`{ asset: 'diagrams/line-chart.html' }`), and the kit reads the drawing out of that
// file, so the story never carries a second copy of it. At build time every drawing becomes a still: SMIL, the chart
// reveal classes, focus stops and the canvas fill come off, ids are scoped per figure, and each drawing is nested in
// one 8:5 stage SVG (the chapter thumbnail’s shape). story-figures.js shows the step’s drawing for the player’s time.
// A drawing in the flat chart look keeps its points (data-vpk-point with its name and tooltip), so story-figure-points.js
// can mount the shared chart runtime on it: the current drawing then answers the pointer, focus and touch like its page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ISO_CSS } from '../iso/runtime-css.mjs';
import { compileMotions } from './figure-motion.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KIT = path.dirname(fileURLToPath(import.meta.url));

export const STORY_FIGURES_ID = 'story-figures';
export const STORY_FIGURE_VIEWBOX = Object.freeze([800, 500]);
export const STORY_FIGURE_ASSET = /^(?:diagrams|illustrations)\/[a-z0-9][a-z0-9-]*\.html$/;

const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const SMIL = new Set(['animate', 'animateTransform', 'animateMotion', 'set']);
// CSS-clock reveals from the shared chart CSS: removing them leaves each mark at its settled pose.
const CLOCK_CLASSES = new Set(['vpk-chart-draw', 'vpk-chart-grow', 'vpk-chart-reveal', 'vpk-chart-focal-pulse', 'vpk-iso-assembling']);
// Opening-tag attributes the nested drawing drops: its name moves to the stage, its size to the stage box, and the
// iso id, SMIL arming and blink belong to the interactive runtime a still figure does not load.
const DROPPED_ROOT_ATTRIBUTES = /^(?:xmlns(?::\w+)?|role|aria-label|aria-labelledby|aria-describedby|width|height|x|y|id|tabindex|data-vpk-iso-id|data-vpk-iso-blink|data-vpk-smil-[\w-]+|data-vpk-chart)$/;

// Every tag scan in this file goes through scanTags, so a value is read the same way everywhere: double-quoted,
// single-quoted or bare, with `>` allowed inside quotes. A bare value ends before `/>`, so `<path id=a/>` is a
// self-closing path whose id is `a`. ATTRIBUTE reads one attribute with its leading whitespace; an edited attribute
// is written back double-quoted.
const BARE_VALUE = String.raw`(?:[^\s"'=<>\x60/]|\/(?!>))+`;
const ATTRIBUTE_SOURCE = String.raw`(\s+)([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(${BARE_VALUE})))?`;
const ATTRIBUTES_SOURCE = `(?:${ATTRIBUTE_SOURCE.replace(/\((?!\?)/g, '(?:')})*`;
const ATTRIBUTE = new RegExp(ATTRIBUTE_SOURCE, 'g');
const OPEN_TAG = new RegExp(String.raw`<([a-zA-Z][\w:.-]*)(${ATTRIBUTES_SOURCE})(\s*\/?)>`, 'y');
const CLOSE_TAG = /<\/([a-zA-Z][\w:.-]*)\s*>/y;
// Elements whose content is text, not tags: CSS like `a > b`, a script's '<svg' string or a textarea's '<script>' is
// never read as a tag. Each ends at its real close tag, `</name` then whitespace, `/` or `>`, in any case.
const RAW_TEXT = new Map(['script', 'style', 'textarea', 'title'].map(name => [name, new RegExp(String.raw`</${name}[\t\n\f\r />]`, 'gi')]));
// A declaration (`<!DOCTYPE …>`, quoted values and an internal subset may hold `>`) is skipped whole, as is a
// processing instruction (`<?…?>`), so a tag-like string inside either never starts raw-text mode.
const DECLARATION = /<!(?:[^>"'[]|"[^"]*"|'[^']*'|\[(?:[^\]"']|"[^"]*"|'[^']*')*\])*>/y;
const DELIMITED = [['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>']];
const quoted = value => `"${value.replaceAll('"', '&quot;')}"`;

// The end of the markup that starts at `at` and is not a tag (a comment, CDATA, declaration or processing
// instruction), or -1 when a tag may start there. Unclosed markup runs to the end of the source.
function skipMarkup(source, at) {
	const fixed = DELIMITED.find(([open]) => source.startsWith(open, at));
	if (fixed) {
		const end = source.indexOf(fixed[1], at + fixed[0].length);
		return end < 0 ? source.length : end + fixed[1].length;
	}
	if (!source.startsWith('<!', at)) return -1;
	DECLARATION.lastIndex = at;
	return DECLARATION.test(source) ? DECLARATION.lastIndex : source.length;
}

/**
 * The tags of an HTML or SVG source in order, skipping comments, CDATA, declarations, processing instructions and
 * raw-text content.
 * @returns {{ name: string, close: boolean, selfClosing: boolean, start: number, end: number, attributes: string, tail: string }[]}
 */
export function scanTags(source) {
	const tags = [];
	for (let at = source.indexOf('<'); at !== -1; at = source.indexOf('<', at)) {
		const skipped = skipMarkup(source, at);
		if (skipped >= 0) { at = skipped; continue; }
		const close = source[at + 1] === '/';
		const pattern = close ? CLOSE_TAG : OPEN_TAG;
		pattern.lastIndex = at;
		const match = pattern.exec(source);
		if (!match) { at += 1; continue; }
		const tag = { name: match[1], close, selfClosing: !close && match[3].includes('/'), start: at, end: pattern.lastIndex, attributes: close ? '' : match[2], tail: close ? '' : match[3] };
		tags.push(tag);
		at = tag.end;
		const rawEnd = close || tag.selfClosing ? undefined : RAW_TEXT.get(tag.name.toLowerCase());
		if (rawEnd) {
			rawEnd.lastIndex = at;
			at = rawEnd.exec(source)?.index ?? source.length;
		}
	}
	return tags;
}

// The attributes of one opening tag, in order: [{ space, name, value }], value null for a bare attribute.
export function parseAttributes(tag) {
	return [...tag.attributes.matchAll(ATTRIBUTE)].map(([, space, name, double, single, bare]) => ({ space, name, value: double ?? single ?? bare ?? null }));
}
const attributeValue = (tag, name) => parseAttributes(tag).find(attribute => attribute.name === name)?.value ?? null;
const isOpen = (tag, name) => !tag.close && tag.name.toLowerCase() === name;

// Replaces tags: replace(tag, index, tags) returns undefined to keep a tag's exact bytes, or [text, end] to put text
// in place of the source from the tag's start to `end` (the tag's own end, or a later tag's for a whole element).
function rewriteTags(source, replace) {
	const tags = scanTags(source);
	let out = '', last = 0;
	tags.forEach((tag, index) => {
		if (tag.start < last) return;
		const result = replace(tag, index, tags);
		if (result === undefined) return;
		out += source.slice(last, tag.start) + result[0];
		last = result[1];
	});
	return out + source.slice(last);
}

// The end of the element an opening tag starts: its own end when self-closing, else the end of its matching close tag
// (null when it never closes).
export function elementEnd(tags, index) {
	const open = tags[index];
	if (open.selfClosing) return open.end;
	let depth = 0;
	for (const tag of tags.slice(index)) {
		if (tag.name !== open.name) continue;
		if (tag.close) depth -= 1;
		else if (!tag.selfClosing) depth += 1;
		if (depth === 0) return tag.end;
	}
	return null;
}

// Rewrites attributes in every opening tag: edit(tag, name, value) returns undefined to keep one as written, null to
// drop it, or a new value. A tag nobody edits keeps its exact bytes.
function editedTag(tag, edit) {
	let changed = false;
	const next = tag.attributes.replace(ATTRIBUTE, (match, space, name, double, single, bare) => {
		const result = edit(tag.name, name, double ?? single ?? bare ?? null);
		if (result === undefined) return match;
		changed = true;
		return result === null ? '' : `${space}${name}=${quoted(result)}`;
	});
	return changed ? `<${tag.name}${next}${tag.tail}>` : undefined;
}
const editAttributes = (svg, edit) => rewriteTags(svg, tag => {
	if (tag.close) return undefined;
	const next = editedTag(tag, edit);
	return next === undefined ? undefined : [next, tag.end];
});

// The first <svg> after <body> with its balanced end tag.
export function extractSvg(html, label = 'figure') {
	const tags = scanTags(html);
	const body = tags.findIndex(tag => isOpen(tag, 'body'));
	const start = tags.findIndex((tag, index) => index > body && isOpen(tag, 'svg'));
	if (start < 0) throw new Error(`buildStory: ${label} has no <svg>`);
	let depth = 0;
	for (const tag of tags.slice(start)) {
		if (tag.name.toLowerCase() !== 'svg') continue;
		if (tag.close) depth -= 1;
		else if (!tag.selfClosing) depth += 1;
		if (depth === 0) return html.slice(tags[start].start, tag.end);
	}
	throw new Error(`buildStory: ${label} has an unclosed <svg>`);
}

// A diagram node can have a name and a second line of visible text. Voice
// control needs both lines in order, alongside the author’s explanation.
function pointLabel(source, tags, index, name) {
	const lines = [];
	for (let i = index + 1; i < tags.length && tags[i].name !== 'g'; i++) {
		const tag = tags[i], next = tags[i + 1];
		if (isOpen(tag, 'text') && next?.close && next.name === 'text' && /\sdata-vpk-label\b/.test(tag.attributes)) {
			lines.push(source.slice(tag.end, next.start).trim());
		}
	}
	const visible = lines.join(' ');
	if (lines.length < 2 || name.includes(visible)) return undefined;
	return name.startsWith(lines[0] + ':') ? visible + name.slice(lines[0].length) : visible + '. ' + name;
}

// A still drawing: no SMIL, no CSS-clock reveal classes, no focus stops, no full-canvas fill, and no tooltip points
// unless `points` keeps them (a flat chart or diagram, which the chart runtime makes live in the page).
export function stillSvg(svg, { points = false } = {}) {
	const withoutSmil = rewriteTags(svg, (tag, index, tags) => {
		if (tag.close || !SMIL.has(tag.name)) return undefined;
		const end = elementEnd(tags, index);
		return end === null ? undefined : ['', end];
	});
	return rewriteTags(withoutSmil, (tag, index, tags) => {
		if (tag.close) return undefined;
		if (tag.name === 'rect' && tag.selfClosing && attributeValue(tag, 'width') === '100%' && attributeValue(tag, 'height') === '100%') return ['', tag.end];
		const next = editedTag(tag, (_tag, name, value) => {
			if (points && name === 'aria-label' && value && isOpen(tag, 'g') && /\sdata-vpk-point\b/.test(tag.attributes)) {
				return pointLabel(withoutSmil, tags, index, value);
			}
			if (name === 'class') {
				const classes = (value ?? '').split(/\s+/).filter(Boolean);
				const kept = classes.filter(className => !CLOCK_CLASSES.has(className));
				return kept.length === classes.length ? undefined : kept.length ? kept.join(' ') : null;
			}
			if (name === 'tabindex' || (name === 'data-vpk-point' && !points) || (name === 'role' && value === 'button')) return null;
			return undefined;
		});
		return next === undefined ? undefined : [next, tag.end];
	});
}

// Prefixes every id, and every reference to it, so several drawings can share one document.
export function scopeSvgIds(svg, prefix) {
	const ids = new Set();
	for (const tag of scanTags(svg)) {
		const id = tag.close ? null : attributeValue(tag, 'id');
		if (id) ids.add(id);
	}
	if (!ids.size) return svg;
	const scoped = id => (ids.has(id) ? `${prefix}${id}` : id);
	const edited = editAttributes(svg, (_tag, name, value) => {
		if (name === 'id' && value) return scoped(value);
		if ((name === 'href' || name === 'xlink:href') && value?.startsWith('#') && ids.has(value.slice(1))) return `#${scoped(value.slice(1))}`;
		return undefined;
	}).replace(/url\(\s*(['"]?)#([^\s)'"]+)\1\s*\)/g, (_match, _quote, id) => `url(#${scoped(id)})`);
	return rewriteTags(edited, (tag, index, tags) => {
		if (!isOpen(tag, 'style') || tag.selfClosing) return undefined;
		const close = tags[index + 1];
		if (!close?.close || close.name.toLowerCase() !== 'style') return undefined;
		const css = edited.slice(tag.end, close.start).replace(/#([A-Za-z][\w-]*)/g, (hit, id) => (ids.has(id) ? `#${scoped(id)}` : hit));
		return [`${edited.slice(tag.start, tag.end)}${css}`, close.start];
	});
}

// The flat chart look (references/charts.md): a root that opts in keeps its points in a story.
const isFlatRoot = tag => attributeValue(tag, 'data-vpk-chart-look') === 'flat' && parseAttributes(tag).some(({ name }) => name === 'data-vpk-chart');

// A compact layout changes type and label placement, never the data or the
// shape of a motion path. Match text here so a renamed label fails the build.
function compactLabels(svg, layout) {
	if (layout !== true && (!layout || typeof layout !== 'object' || Array.isArray(layout))) throw new Error('figure.compact needs true or a label map');
	const missing = new Set(Object.keys(layout));
	const result = rewriteTags(svg, (tag, i, tags) => {
		const markup = svg.slice(tag.start, tag.end - 1);
		if (i === 0) return ['<' + tag.name + tag.attributes + ' data-story-compact' + tag.tail + '>', tag.end];
		if (!isOpen(tag, 'text') || !tags[i + 1]?.close) return;
		const name = svg.slice(tag.end, tags[i + 1].start);
		if (!Object.hasOwn(layout, name)) return;
		missing.delete(name);
		const move = layout[name];
		if (move === false) return [markup + ' data-story-detail>', tag.end];
		if (!Array.isArray(move) || ![2, 3].includes(move.length) || !move.every(Number.isFinite)) throw new Error('figure.compact needs [dx, dy, degrees?] or false for ' + name);
		const [x, y, angle = 0] = move;
		const position = '--label-offset:' + x + 'px ' + y + 'px;--label-turn:' + angle + 'deg';
		const style = attributeValue(tag, 'style');
		const edited = style === null ? markup + ' style="' + position + '">' : editedTag(tag, (_, key) => key === 'style' ? style + ';' + position : undefined);
		return [edited, tag.end];
	});
	if (missing.size) throw new Error('figure.compact has no matching label for ' + [...missing].join(', '));
	return result;
}

// One step figure → { svg, label, key, points }: the drawing as a still, its accessible name, a dedupe key and whether it
// keeps its points (a flat chart or diagram).
export function resolveStepFigure(figure, { root = SKILL, label: fallback = '' } = {}) {
	const spec = typeof figure === 'string' ? { svg: figure } : figure;
	if (!spec || typeof spec !== 'object' || (typeof spec.svg !== 'string' && typeof spec.asset !== 'string')) throw new Error('buildStory: a step figure is SVG markup or { asset } naming a file under assets/diagrams/ or assets/illustrations/');
	let source = spec.svg;
	if (typeof spec.asset === 'string') {
		if (!STORY_FIGURE_ASSET.test(spec.asset)) throw new Error(`buildStory: figure asset ${spec.asset} must be diagrams/<name>.html or illustrations/<name>.html`);
		source = fs.readFileSync(path.join(root, 'assets', spec.asset), 'utf8');
	}
	let svg = extractSvg(source, spec.asset ?? 'inline figure');
	for (const [from, to] of Object.entries(spec.replace ?? {})) {
		if (!svg.includes(from)) throw new Error(`buildStory: figure ${spec.asset ?? 'inline'} has no ${JSON.stringify(from)} to replace`);
		svg = svg.replaceAll(from, to);
	}
	if (/\{\{[^}]*\}\}/.test(svg)) throw new Error(`buildStory: figure ${spec.asset ?? 'inline'} still has a {{placeholder}}; fill it with replace`);
	const open = scanTags(svg)[0];
	const label = spec.label ?? attributeValue(open, 'aria-label') ?? fallback;
	if (!label) throw new Error(`buildStory: figure ${spec.asset ?? 'inline'} needs a label (its accessible name)`);
	const points = isFlatRoot(open) && /\sdata-vpk-point[\s=>/]/.test(svg);
	if (spec.compact !== undefined) svg = compactLabels(svg, spec.compact);
	return { svg: stillSvg(svg, { points }), label, key: JSON.stringify([spec.asset || svg, spec.replace, label, spec.compact]), points };
}

// The drawing as a nested <svg> filling the stage box, its aspect ratio kept and centred; the stage SVG carries the name.
function nestedSvg(svg, prefix) {
	const [width, height] = STORY_FIGURE_VIEWBOX;
	const scopedSvg = scopeSvgIds(svg, prefix);
	const open = scanTags(scopedSvg)[0];
	const kept = parseAttributes(open)
		.filter(({ name }) => !DROPPED_ROOT_ATTRIBUTES.test(name))
		.map(({ name, value }) => (value === null ? ` ${name}` : ` ${name}=${quoted(value)}`))
		.join('');
	return `<svg x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"${kept}>${open.selfClosing ? '</svg>' : scopedSvg.slice(open.end)}`;
}

/**
 * Builds the figure region for a story whose steps carry `figure`.
 * @returns {null | { hero: string, label: string, model: { times: number[], figures: number[], labels: string[] }, css: string, points: boolean, iso: boolean }}
 */
export function buildStepFigures(steps, { heroLabel, root = SKILL } = {}) {
	if (!steps.some(step => step.figure !== undefined)) {
		if (steps.some(step => step.motion !== undefined)) throw new Error('buildStory: step.motion needs step figures');
		return null;
	}
	if (steps[0].figure === undefined) throw new Error('buildStory: the first step needs a figure; later steps without one keep the previous drawing');
	const figures = [];
	const indexOf = new Map();
	const stepFigures = [];
	for (const step of steps) {
		if (step.figure === undefined) { stepFigures.push(stepFigures.at(-1)); continue; }
		const resolved = resolveStepFigure(step.figure, { root, label: step.title });
		if (!indexOf.has(resolved.key)) { indexOf.set(resolved.key, figures.length); figures.push(resolved); }
		stepFigures.push(indexOf.get(resolved.key));
	}
	const [width, height] = STORY_FIGURE_VIEWBOX;
	const layers = figures.map(({ svg, points }, index) => `<g data-story-figure="${index}"${points ? ' data-story-points' : ''}${index === stepFigures[0] ? '' : ' style="display: none"'}>${nestedSvg(svg, `sf${index}-`)}</g>`).join('\n');
	const label = figures[stepFigures[0]].label;
	const hero = `<div class="story-figures" data-vpk-figure="${STORY_FIGURES_ID}" data-hero-time="${steps[0].time}" data-story-figure-index="${stepFigures[0]}">
<div class="iso-stage story-figures-stage">
<div class="story-figures-frame">
<svg class="iso-svg story-figures-svg" data-story-figures viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escape(label)}">
${layers}
</svg>
</div>
</div>
</div>`;
	const iso = figures.some(({ svg }) => scanTags(svg).some(tag => isOpen(tag, 'svg') && parseAttributes(tag).some(({ name }) => name === 'data-vpk-iso')));
	const css = `${fs.readFileSync(path.join(KIT, 'story-figures.css'), 'utf8')}${iso ? `\n${ISO_CSS}` : ''}`;
	// points: a flat drawing the chart runtime makes live; iso: an iso still whose labels the runtime holds at 11 px too.
	const motions = compileMotions(steps, figures, stepFigures, STORY_FIGURE_VIEWBOX);
	const model = { times: steps.map(step => step.time), figures: stepFigures, labels: figures.map(figure => figure.label), motions };
	return { hero, label: heroLabel || 'Figure for the current step', model, css, points: figures.some(figure => figure.points), iso };
}

// The player model a figure story gets by default: one state per step, the last held for the step before it.
export function stepFiguresPlayer(steps, player = {}) {
	const last = steps.at(-1).time;
	const hold = steps.length > 1 ? last - steps.at(-2).time : 4;
	return { states: steps.map(({ id, title, description, time }) => ({ id, title, description, time })), duration: last + (hold > 0 ? hold : 4), playbackRate: 1, variants: [], ...player, figure: STORY_FIGURES_ID };
}
