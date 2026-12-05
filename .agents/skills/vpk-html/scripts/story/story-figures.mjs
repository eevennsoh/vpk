// Step figures: a story may show a different drawing per step instead of one hero. Each step names its figure as
// inline SVG or as a skill asset (`{ asset: 'diagrams/line-chart.html' }`), and the kit reads the drawing out of that
// file, so the story never carries a second copy of it. At build time every drawing becomes a still: SMIL, the chart
// reveal classes, focus stops and the canvas fill come off, ids are scoped per figure, and each drawing is nested in
// one 8:5 stage SVG (the chapter thumbnail’s shape). story-figures.js shows the step’s drawing for the player’s time.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ISO_CSS } from '../iso/runtime-css.mjs';
import { RAY_TOKENS_CSS } from '../iso/accent.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KIT = path.dirname(fileURLToPath(import.meta.url));

export const STORY_FIGURES_ID = 'story-figures';
export const STORY_FIGURE_VIEWBOX = Object.freeze([800, 500]);
export const STORY_FIGURE_ASSET = /^(?:diagrams|illustrations)\/[a-z0-9][a-z0-9-]*\.html$/;

const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const SMIL = /<(animate|animateTransform|animateMotion|set)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1\s*>)/g;
// CSS-clock reveals from the shared chart CSS: removing them leaves each mark at its settled pose.
const CLOCK_CLASSES = new Set(['vpk-chart-draw', 'vpk-chart-grow', 'vpk-chart-reveal', 'vpk-chart-focal-pulse', 'vpk-iso-assembling']);
// Opening-tag attributes the nested drawing drops: its name moves to the stage, its size to the stage box, and the
// iso id, SMIL arming and blink belong to the interactive runtime a still figure does not load.
const DROPPED_ROOT_ATTRIBUTES = /^(?:xmlns(?::\w+)?|role|aria-label|aria-labelledby|aria-describedby|width|height|x|y|id|tabindex|data-vpk-iso-id|data-vpk-iso-blink|data-vpk-smil-[\w-]+|data-vpk-chart)$/;

// The first <svg> after <body> with its balanced end tag.
export function extractSvg(html, label = 'figure') {
	const from = Math.max(0, html.search(/<body\b/i));
	const start = html.slice(from).search(/<svg\b/i);
	if (start < 0) throw new Error(`buildStory: ${label} has no <svg>`);
	const tags = /<(\/?)svg\b[^>]*?(\/?)>/gi;
	tags.lastIndex = from + start;
	let depth = 0;
	for (let match; (match = tags.exec(html));) {
		if (match[1]) depth -= 1;
		else if (!match[2]) depth += 1;
		if (depth === 0) return html.slice(from + start, match.index + match[0].length);
	}
	throw new Error(`buildStory: ${label} has an unclosed <svg>`);
}

// SVG attributes come double-quoted, single-quoted or bare. TAG matches an opening tag whose attribute values may hold
// `>`; ATTRIBUTE reads one attribute with its leading whitespace. An edited attribute is written back double-quoted.
const ATTRIBUTE_SOURCE = String.raw`(\s+)([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?`;
const ATTRIBUTES_SOURCE = `(?:${ATTRIBUTE_SOURCE.replace(/\((?!\?)/g, '(?:')})*`;
const ATTRIBUTE = new RegExp(ATTRIBUTE_SOURCE, 'g');
const TAG = new RegExp(String.raw`<([a-zA-Z][\w:.-]*)(${ATTRIBUTES_SOURCE})(\s*\/?)>`, 'g');
const firstTag = svg => new RegExp(`^${TAG.source}`).exec(svg)[0];
const quoted = value => `"${value.replaceAll('"', '&quot;')}"`;

// The attributes of one opening tag, in order: [{ space, name, value }], value null for a bare attribute.
export function parseAttributes(openTag) {
	const inner = openTag.replace(/^<[a-zA-Z][\w:.-]*/, '').replace(/\/?>$/, '');
	return [...inner.matchAll(ATTRIBUTE)].map(([, space, name, double, single, bare]) => ({ space, name, value: double ?? single ?? bare ?? null }));
}

// Rewrites attributes in every tag: edit(tag, name, value) returns undefined to keep one as written, null to drop it,
// or a new value. A tag nobody edits keeps its exact bytes.
function editAttributes(svg, edit) {
	return svg.replace(TAG, (whole, tag, attributes, tail) => {
		let changed = false;
		const next = attributes.replace(ATTRIBUTE, (match, space, name, double, single, bare) => {
			const result = edit(tag, name, double ?? single ?? bare ?? null);
			if (result === undefined) return match;
			changed = true;
			return result === null ? '' : `${space}${name}=${quoted(result)}`;
		});
		return changed ? `<${tag}${next}${tail}>` : whole;
	});
}

const attributeValue = (openTag, name) => parseAttributes(openTag).find(attribute => attribute.name === name)?.value ?? null;

// A still drawing: no SMIL, no CSS-clock reveal classes, no focus stops or tooltip points, no full-canvas fill.
export function stillSvg(svg) {
	const canvas = new RegExp(String.raw`<rect(${ATTRIBUTES_SOURCE})\s*\/>`, 'g');
	return editAttributes(svg.replace(SMIL, ''), (_tag, name, value) => {
		if (name === 'class') {
			const classes = (value ?? '').split(/\s+/).filter(Boolean);
			const kept = classes.filter(className => !CLOCK_CLASSES.has(className));
			return kept.length === classes.length ? undefined : kept.length ? kept.join(' ') : null;
		}
		if (name === 'tabindex' || name === 'data-vpk-point' || (name === 'role' && value === 'button')) return null;
		return undefined;
	}).replace(canvas, (rect, attributes) => {
		const read = name => attributeValue(`<rect${attributes}>`, name);
		return read('width') === '100%' && read('height') === '100%' ? '' : rect;
	});
}

// Prefixes every id, and every reference to it, so several drawings can share one document.
export function scopeSvgIds(svg, prefix) {
	const ids = new Set();
	for (const [openTag] of svg.matchAll(TAG)) {
		const id = attributeValue(openTag, 'id');
		if (id) ids.add(id);
	}
	if (!ids.size) return svg;
	const scoped = id => (ids.has(id) ? `${prefix}${id}` : id);
	return editAttributes(svg, (_tag, name, value) => {
		if (name === 'id' && value) return scoped(value);
		if ((name === 'href' || name === 'xlink:href') && value?.startsWith('#') && ids.has(value.slice(1))) return `#${scoped(value.slice(1))}`;
		return undefined;
	})
		.replace(/url\(\s*(['"]?)#([^\s)'"]+)\1\s*\)/g, (_match, _quote, id) => `url(#${scoped(id)})`)
		.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (_match, open, css, close) => `${open}${css.replace(/#([A-Za-z][\w-]*)/g, (hit, id) => (ids.has(id) ? `#${scoped(id)}` : hit))}${close}`);
}

// One step figure → { svg, label, key }: the drawing as a still, its accessible name and a dedupe key.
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
	const label = spec.label ?? attributeValue(firstTag(svg), 'aria-label') ?? fallback;
	if (!label) throw new Error(`buildStory: figure ${spec.asset ?? 'inline'} needs a label (its accessible name)`);
	return { svg: stillSvg(svg), label, key: spec.asset ? JSON.stringify([spec.asset, spec.replace ?? {}, spec.label ?? '']) : svg };
}

// The drawing as a nested <svg> filling the stage box, its aspect ratio kept and centred; the stage SVG carries the name.
function nestedSvg(svg, prefix) {
	const [width, height] = STORY_FIGURE_VIEWBOX;
	const scopedSvg = scopeSvgIds(svg, prefix);
	const open = firstTag(scopedSvg);
	const kept = parseAttributes(open)
		.filter(({ name }) => !DROPPED_ROOT_ATTRIBUTES.test(name))
		.map(({ name, value }) => (value === null ? ` ${name}` : ` ${name}=${quoted(value)}`))
		.join('');
	return `<svg x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"${kept}>${scopedSvg.slice(open.length)}`;
}

/**
 * Builds the figure region for a story whose steps carry `figure`.
 * @returns {null | { hero: string, label: string, model: { times: number[], figures: number[], labels: string[] }, css: string }}
 */
export function buildStepFigures(steps, { heroLabel, root = SKILL } = {}) {
	if (!steps.some(step => step.figure !== undefined)) return null;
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
	const layers = figures.map(({ svg }, index) => `<g data-story-figure="${index}"${index === stepFigures[0] ? '' : ' style="display: none"'}>${nestedSvg(svg, `sf${index}-`)}</g>`).join('\n');
	const label = figures[stepFigures[0]].label;
	const hero = `<div class="story-figures" data-vpk-figure="${STORY_FIGURES_ID}" data-hero-time="${steps[0].time}" data-story-figure-index="${stepFigures[0]}">
<div class="iso-stage story-figures-stage">
<svg class="iso-svg story-figures-svg" data-story-figures viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escape(label)}">
${layers}
</svg>
</div>
</div>`;
	const iso = figures.some(({ svg }) => /<svg\b[^>]*\sdata-vpk-iso[\s>=]/.test(svg));
	const css = `${fs.readFileSync(path.join(KIT, 'story-figures.css'), 'utf8')}${iso ? `\n${RAY_TOKENS_CSS}\n${ISO_CSS}` : ''}`;
	return { hero, label: heroLabel || 'Figure for the current step', model: { times: steps.map(step => step.time), figures: stepFigures, labels: figures.map(figure => figure.label) }, css };
}

// The player model a figure story gets by default: one state per step, the last held for the step before it.
export function stepFiguresPlayer(steps, player = {}) {
	const last = steps.at(-1).time;
	const hold = steps.length > 1 ? last - steps.at(-2).time : 4;
	return { states: steps.map(({ id, title, description, time }) => ({ id, title, description, time })), duration: last + (hold > 0 ? hold : 4), playbackRate: 1, variants: [], ...player, figure: STORY_FIGURES_ID };
}
