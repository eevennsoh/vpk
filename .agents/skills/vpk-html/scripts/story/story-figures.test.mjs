import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { collectStoryExplainerIssues } from '../check-html-story.mjs';
import { buildStory } from './build-story.mjs';
import { buildStepFigures, extractSvg, resolveStepFigure, scanTags, scopeSvgIds, stepFiguresPlayer, stillSvg, STORY_FIGURE_VIEWBOX } from './story-figures.mjs';

const KIT = path.dirname(new URL(import.meta.url).pathname);
const square = '<svg viewBox="0 0 120 80" role="img" aria-label="A square"><rect x="40" y="20" width="40" height="40" fill="var(--ink)"/></svg>';
const steps = [
	{ id: 'chart', title: 'A chart', description: 'A line chart from the library.', body: 'Read out of the asset file.', time: 0, figure: { asset: 'diagrams/index-chart.html' } },
	{ id: 'same', title: 'The same chart', description: 'No figure keeps the previous drawing.', body: 'Steps may share a drawing.', time: 3 },
	{ id: 'square', title: 'A square', description: 'Inline SVG works too.', body: 'Any SVG markup.', time: 6, figure: square },
];

test('extractSvg returns the first svg after <body> with its balanced end, nested svgs included', () => {
	const html = '<head><svg id="head"></svg></head><body><p>x</p><svg id="outer"><svg id="inner"><rect/></svg><use/></svg><svg id="next"></svg></body>';
	assert.equal(extractSvg(html), '<svg id="outer"><svg id="inner"><rect/></svg><use/></svg>');
	assert.throws(() => extractSvg('<body><p>none</p></body>'), /has no <svg>/);
});

test('stillSvg drops SMIL, clock reveal classes, focus stops and the canvas fill, and keeps labels', () => {
	const svg = '<svg viewBox="0 0 10 10"><rect width="100%" height="100%" fill="var(--paper)"/><g class="vpk-chart-reveal keep"><path class="vpk-chart-draw" d="M0 0"/><circle data-vpk-point tabindex="0" role="button" r="1"><animate attributeName="r" dur="1s"/></circle><animateTransform attributeName="transform" type="translate" values="0 0;1 1"></animateTransform></g><text x="1" y="1">Q4 2026</text></svg>';
	assert.equal(stillSvg(svg), '<svg viewBox="0 0 10 10"><g class="keep"><path d="M0 0"/><circle r="1"></circle></g><text x="1" y="1">Q4 2026</text></svg>');
	assert.equal(stillSvg(svg, { points: true }), '<svg viewBox="0 0 10 10"><g class="keep"><path d="M0 0"/><circle data-vpk-point r="1"></circle></g><text x="1" y="1">Q4 2026</text></svg>', 'points: true keeps the tooltip points and still drops the focus stops, SMIL and reveals');
});

test('a flat chart or diagram keeps its points (name and tooltip) for the chart runtime; an illustration or other drawing does not', () => {
	const root = path.resolve(KIT, '../..');
	const flat = resolveStepFigure({ asset: 'diagrams/architecture.html' }, { root });
	assert.equal(flat.points, true, 'a flat diagram is live');
	const points = flat.svg.match(/<[^>]*\sdata-vpk-point[\s>][^>]*>/g) ?? [];
	assert.ok(points.length > 3, 'its points stay');
	assert.ok(points.every(tag => /\saria-label="[^"]+"/.test(tag) && /\sdata-tooltip="[^"]+"/.test(tag)), 'each with its accessible name and tooltip');
	assert.doesNotMatch(flat.svg, /\stabindex=|\srole="button"/, 'focus stops and button roles are the runtime’s to add');
	const iso = resolveStepFigure({ asset: 'illustrations/iso-card-stack-ui.html' }, { root });
	assert.equal(iso.points, false, 'an illustration stays a still');
	assert.doesNotMatch(iso.svg, /\sdata-vpk-point[\s=>]/);
	const inline = '<svg viewBox="0 0 10 10" aria-label="Hand drawn"><circle data-vpk-point data-tooltip="x" r="1"/></svg>';
	assert.equal(resolveStepFigure(inline).points, false, 'inline SVG without the flat chart root stays a still');
	assert.doesNotMatch(resolveStepFigure(inline).svg, /data-vpk-point/);
	const inlineFlat = '<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" viewBox="0 0 10 10" aria-label="Redrawn"><circle data-vpk-point aria-label="A" data-tooltip="A · 1" r="1"/></svg>';
	assert.equal(resolveStepFigure(inlineFlat).points, true, 'an inline redraw that keeps the flat chart root is live like its asset');
	const built = buildStepFigures([{ ...steps[0], figure: { asset: 'diagrams/architecture.html' } }, { ...steps[2], figure: { asset: 'illustrations/iso-card-stack-ui.html' } }], { root });
	assert.equal(built.points, true);
	assert.match(built.hero, /<g data-story-figure="0" data-story-points><svg /, 'the live layer is marked for story-figure-points.js');
	assert.match(built.hero, /<g data-story-figure="1" style="display: none"><svg /, 'the still layer is not');
	assert.match(built.hero, /<svg x="0" y="0" width="800" height="500" preserveAspectRatio="xMidYMid meet" aria-hidden="true"[^>]* class="vpk-chart"[^>]* data-vpk-chart-look="flat"/, 'the nested drawing keeps the chart look’s class, without data-vpk-chart, and stays aria-hidden until the runtime mounts');
	assert.doesNotMatch(built.hero, /\sdata-vpk-chart[\s=>]/);
	assert.equal(buildStepFigures([steps[2]]).points, false, 'a story whose figures are not flat has no live drawing');
});

test('scopeSvgIds prefixes ids and every url(), href and style reference to them', () => {
	const svg = '<svg><defs><marker id="arrow"/><clipPath id="clip"/></defs><style>#arrow { fill: red } #other { fill: blue }</style><path marker-end="url(#arrow)" clip-path="url(\'#clip\')"/><use href="#arrow"/><use xlink:href="#missing"/></svg>';
	assert.equal(scopeSvgIds(svg, 'sf1-'), '<svg><defs><marker id="sf1-arrow"/><clipPath id="sf1-clip"/></defs><style>#sf1-arrow { fill: red } #other { fill: blue }</style><path marker-end="url(#sf1-arrow)" clip-path="url(#sf1-clip)"/><use href="#sf1-arrow"/><use xlink:href="#missing"/></svg>');
});

test('single-quoted and bare attributes are read, scoped and survive into the built document', { timeout: 60000 }, async () => {
	const quotedSquare = `<svg viewBox='0 0 10 10' role='img' aria-label='A single-quoted square' data-mark=a&gt;b data-note='say "hi"' focusable><defs><clipPath id='clip'><rect width='10' height='10'/></clipPath></defs><rect id='box' class='vpk-chart-grow keep' tabindex='0' clip-path='url(#clip)' x='2' y='2' width='6' height='6'/><use href='#box'/></svg>`;
	assert.equal(scopeSvgIds(quotedSquare, 'sf0-').includes(`id="sf0-clip"`) && scopeSvgIds(quotedSquare, 'sf0-').includes(`href="#sf0-box"`), true, 'single-quoted ids and hrefs are scoped');
	assert.match(stillSvg(quotedSquare), /<rect id='box' class="keep" clip-path='url\(#clip\)'/, 'single-quoted clock classes and focus stops come off');
	assert.equal(resolveStepFigure(quotedSquare).label, 'A single-quoted square');
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-story-figures-quotes-'));
	try {
		const output = path.join(dir, 'quotes.html');
		await buildStory({ output, title: 'Quotes', description: 'One drawing written with single quotes.', eyebrow: 'Kit / Test', steps: [{ ...steps[2], figure: quotedSquare }], audit: false });
		const html = fs.readFileSync(output, 'utf8');
		assert.ok(html.includes('<svg x="0" y="0" width="800" height="500" preserveAspectRatio="xMidYMid meet" aria-hidden="true" viewBox="0 0 10 10" data-mark="a&gt;b" data-note="say &quot;hi&quot;" focusable>'), 'the root viewBox keeps all four numbers, and a quote inside a value stays escaped');
		assert.match(html, /aria-label="A single-quoted square"/, 'the stage takes the single-quoted name');
		assert.ok(html.includes(`<use href="#sf0-box"/>`), 'a single-quoted reference keeps its scoped target');
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Every tag scan reads `>` inside a quoted value, single quotes, bare values and self-closing tags the same way.
const builtFigure = svg => buildStepFigures([{ ...steps[2], figure: svg }]);
test('a self-closing SMIL element with `>` in a quoted value comes off the still', () => {
	const { hero } = builtFigure('<svg viewBox="0 0 10 10" aria-label="Set"><rect x="1" y="1" width="2" height="2"><set attributeName="x" to="5" data-note="a > b"/></rect></svg>');
	assert.ok(hero.includes('<rect x="1" y="1" width="2" height="2"></rect></svg>'), hero);
	assert.doesNotMatch(hero, /<set\b|a > b/);
});

test('a self-closing root with `>` in a quoted value is read and nested closed', () => {
	const { hero, model } = builtFigure('<svg viewBox="0 0 10 10" aria-label="Empty" data-note="a > b"/>');
	assert.deepEqual(model.labels, ['Empty']);
	assert.ok(hero.includes('<svg x="0" y="0" width="800" height="500" preserveAspectRatio="xMidYMid meet" aria-hidden="true" viewBox="0 0 10 10" data-note="a > b"></svg></g>'), hero);
});

test('an iso drawing gets the iso CSS when a `>` in a value or a <style> comes before data-vpk-iso', () => {
	for (const svg of [
		'<svg viewBox="0 0 10 10" aria-label="Iso" data-note="front > back" data-vpk-iso><rect width="2" height="2"/></svg>',
		'<svg viewBox="0 0 10 10" aria-label="Iso"><style>g > path { fill: red }</style><svg data-note=\'up > down\' data-vpk-iso=""><rect width="2" height="2"/></svg></svg>',
	]) assert.match(builtFigure(svg).css, /svg\[data-vpk-iso\]/, svg);
	assert.doesNotMatch(builtFigure('<svg viewBox="0 0 10 10" aria-label="Flat"><style>/* <svg data-vpk-iso> */</style><rect width="2" height="2"/></svg>').css, /svg\[data-vpk-iso\]/, 'text inside <style> is not a tag');
});

test('a bare id on a self-closing tag is collected and rewritten as the same id', () => {
	const { hero } = builtFigure('<svg viewBox="0 0 10 10" aria-label="Bare"><defs><path id=a/></defs><use href="#a"/><rect fill="url(#a)" width=2 height=2/></svg>');
	assert.ok(hero.includes('<defs><path id="sf0-a"/></defs><use href="#sf0-a"/><rect fill="url(#sf0-a)" width=2 height=2/>'), hero);
});

// scanTags boundaries: what ends a skipped construct, and which elements hold text rather than tags.
const tagNames = source => scanTags(source).map(tag => `${tag.close ? '/' : ''}${tag.name}`);
test('a processing instruction or doctype that contains <script> is skipped whole', () => {
	assert.deepEqual(tagNames('<?xml-stylesheet href="<script>" ?><svg aria-label="After PI"></svg>'), ['svg', '/svg']);
	assert.deepEqual(tagNames('<!DOCTYPE svg PUBLIC "-//x//<script>//EN" \'a > b\'><svg></svg>'), ['svg', '/svg']);
	assert.equal(extractSvg('<!DOCTYPE html "<script>"><body><svg aria-label="Kept"></svg></body>'), '<svg aria-label="Kept"></svg>');
});

test('a script ends at its real close tag, not at </scripture> inside a string', () => {
	assert.deepEqual(tagNames('<script>const a = "</scripture><svg>";</script><p></p>'), ['script', '/script', 'p', '/p']);
	assert.deepEqual(tagNames('<SCRIPT>x</Script\n><b></b>'), ['SCRIPT', '/Script', 'b', '/b']);
});

test('offsets stay on the source when lowercasing changes a character’s length', () => {
	const source = `${'İ'.repeat(15)}<script>x</script><svg></svg>`;
	const tags = scanTags(source);
	assert.deepEqual(tags.map(tag => tag.name), ['script', 'script', 'svg', 'svg']);
	assert.equal(source.slice(tags[2].start, tags[2].end), '<svg>');
});

test('textarea and title content is text: <textarea><script></textarea> does not swallow the document', () => {
	assert.deepEqual(tagNames('<textarea><script></textarea><svg></svg>'), ['textarea', '/textarea', 'svg', '/svg']);
	assert.deepEqual(tagNames('<title><script></title><svg></svg>'), ['title', '/title', 'svg', '/svg']);
});

test('an iso-kit brief becomes a step figure through buildFigure({ fragment: true }), as references/illustrations.md says', async () => {
	const { buildFigure } = await import('../iso/build-figure.mjs');
	const built = await buildFigure({ brief: path.join(KIT, '../iso/briefs/exploded-stack.json'), fragment: true });
	assert.deepEqual(built.findings.filter(finding => finding.severity === 'error'), []);
	const figures = buildStepFigures([{ ...steps[0], figure: { svg: built.region, label: 'An exploded stack' } }]);
	assert.deepEqual(figures.model.labels, ['An exploded stack']);
	assert.match(figures.css, /svg\[data-vpk-iso\]/, 'the iso CSS comes with it');
	assert.doesNotMatch(figures.hero, /data-vpk-iso-id=|<input\b|vpk-figure:begin/, 'a still: no interactive runtime hook, no Gap control, no region markers');
});

test('resolveStepFigure reads every library diagram and illustration as a still with an accessible name', () => {
	const root = path.resolve(KIT, '../..');
	for (const folder of ['diagrams', 'illustrations']) {
		for (const name of fs.readdirSync(path.join(root, 'assets', folder)).filter(file => file.endsWith('.html'))) {
			const html = fs.readFileSync(path.join(root, 'assets', folder, name), 'utf8');
			const placeholders = [...new Set(extractSvg(html).match(/\{\{[^}]*\}\}/g) ?? [])];
			const replace = Object.fromEntries(placeholders.map(token => [token, 'Filled']));
			const figure = resolveStepFigure({ asset: `${folder}/${name}`, replace }, { root, label: 'Fallback' });
			assert.ok(figure.label, `${name} has a label`);
			assert.doesNotMatch(figure.svg, /<(?:animate|animateTransform|animateMotion|set)\b/, `${name} keeps no SMIL`);
			assert.doesNotMatch(figure.svg, /vpk-chart-(?:draw|grow|reveal|focal-pulse)/, `${name} keeps no clock reveal`);
			assert.doesNotMatch(figure.svg, /\stabindex=/, `${name} keeps no focus stop`);
		}
	}
	assert.match(resolveStepFigure({ asset: 'diagrams/architecture.html' }, { root }).svg, />App Server</, 'diagrams keep their labels');
	assert.throws(() => resolveStepFigure({ asset: 'diagrams/bar-chart.html' }, { root }), /still has a \{\{placeholder\}\}/);
	assert.throws(() => resolveStepFigure({ asset: 'templates/one-pager.html' }, { root }), /must be diagrams\/<name>\.html/);
	assert.throws(() => resolveStepFigure({ asset: 'diagrams/architecture.html', replace: { Nowhere: 'x' } }, { root }), /has no "Nowhere" to replace/);
	assert.throws(() => resolveStepFigure({}, { root }), /a step figure is SVG markup/);
});

test('buildStepFigures nests one drawing per distinct figure in an 8:5 stage and maps every step to it', () => {
	const figures = buildStepFigures(steps);
	assert.deepEqual(figures.model.times, [0, 3, 6]);
	assert.deepEqual(figures.model.figures, [0, 0, 1], 'a step without a figure keeps the previous drawing');
	assert.deepEqual(figures.model.labels, ['Index chart of four support channels from launch to Q6, each indexed to 100 at launch', 'A square']);
	assert.match(figures.hero, new RegExp(`<svg class="iso-svg story-figures-svg" data-story-figures viewBox="0 0 ${STORY_FIGURE_VIEWBOX.join(' ')}"[^>]* role="img" aria-label="Index chart of four support channels from launch to Q6, each indexed to 100 at launch">`));
	assert.equal((figures.hero.match(/<g data-story-figure="\d+"/g) || []).length, 2);
	assert.match(figures.hero, /<g data-story-figure="1" style="display: none"><svg x="0" y="0" width="800" height="500" preserveAspectRatio="xMidYMid meet" aria-hidden="true" viewBox="0 0 120 80">/, 'the nested drawing drops its own name and keeps its viewBox');
	assert.doesNotMatch(figures.css, /data-vpk-iso/, 'no iso CSS without an iso figure');
	assert.match(buildStepFigures([{ ...steps[0], figure: { asset: 'illustrations/iso-cache-shelves.html' } }]).css, /svg\[data-vpk-iso\]/, 'an iso figure brings the iso CSS');
	assert.doesNotMatch(buildStepFigures([{ ...steps[0], figure: { asset: 'illustrations/iso-cache-shelves.html' } }]).hero, /data-vpk-iso-id=/, 'and never the interactive iso runtime');
	assert.equal(buildStepFigures(steps.map(({ figure, ...step }) => step)), null, 'no figures, no figure region');
	assert.throws(() => buildStepFigures([{ ...steps[1] }, steps[2]]), /first step needs a figure/);
});

test('stepFiguresPlayer gives one state per step and holds the last one for the previous spacing', () => {
	const player = stepFiguresPlayer(steps);
	assert.equal(player.figure, 'story-figures');
	assert.deepEqual(player.states.map(state => state.time), [0, 3, 6]);
	assert.equal(player.duration, 9);
	assert.equal(stepFiguresPlayer(steps, { duration: 20, figure: 'ignored' }).duration, 20);
	assert.equal(stepFiguresPlayer(steps, { figure: 'ignored' }).figure, 'story-figures');
});

test('the figure runtime shows the step’s drawing for any time and cross-fades only by the player’s blend', () => {
	const listeners = {};
	const layers = [0, 1, 2].map(index => ({ index, style: { display: index ? 'none' : '', opacity: '' } }));
	const stage = { label: '', querySelectorAll: () => layers, setAttribute(name, value) { if (name === 'aria-label') this.label = value; } };
	const root = { dataset: { storyFigureIndex: '0' }, querySelector: () => stage, addEventListener: (type, handler) => { listeners[type] = handler; } };
	const model = { times: [0, 2, 5], figures: [0, 1, 2], labels: ['A', 'B', 'C'] };
	const document = { querySelector: selector => (selector.includes('model') ? { textContent: JSON.stringify(model) } : root) };
	vm.runInNewContext(fs.readFileSync(path.join(KIT, 'story-figures.js'), 'utf8'), { document, Number, String, Math, JSON });
	const shown = () => layers.map(layer => (layer.style.display === 'none' ? '-' : layer.style.opacity || '1')).join(' ');
	const seek = (time, transition) => listeners['vpk:figure-seek']({ detail: { time, transition } });
	seek(3.9);
	assert.equal(shown(), '- 1 -');
	assert.equal(root.dataset.storyFigureIndex, '1');
	assert.equal(stage.label, 'B');
	seek(5);
	assert.equal(shown(), '- - 1', 'a step’s own time shows its drawing, so thumbnails and print match');
	seek(5, { from: { figure: 0 }, progress: 0.25 });
	assert.equal(shown(), '0.75 - 0.25');
	const interrupted = {};
	listeners['vpk:figure-capture']({ detail: interrupted });
	assert.deepEqual(Array.from(interrupted.state.weights), [0.75, 0, 0.25]);
	seek(2, { from: interrupted.state, progress: 0 });
	assert.equal(shown(), '0.75 - 0.25', 'an interrupted target starts at every visible layer’s existing opacity');
	seek(2, { from: interrupted.state, progress: 0.5 });
	assert.equal(shown(), '0.375 0.5 0.125', 'only the new target grows while both outgoing layers fade');
	assert.deepEqual(Array.from(interrupted.state.weights), [0.75, 0, 0.25], 'captured weights remain an immutable snapshot');
	seek(2);
	assert.equal(shown(), '- 1 -', 'a direct seek clears every blend layer immediately');
	seek(5, { from: { figure: 0 }, progress: 1 });
	assert.equal(shown(), '- - 1');
	const capture = {};
	listeners['vpk:figure-capture']({ detail: capture });
	assert.equal(capture.state.figure, 2);
	seek(0.5, { from: { figure: 0 }, progress: 0.4 });
	assert.equal(shown(), '1 - -', 'a blend from the drawing already shown is no blend');
});

test('buildStory builds a figure story with the player, the frame loop and no hero', { timeout: 60000 }, async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-story-figures-'));
	try {
		const output = path.join(dir, 'figures.html');
		await buildStory({ output, title: 'Figures', description: 'Three steps, two drawings.', eyebrow: 'Kit / Test', steps, audit: false });
		const html = fs.readFileSync(output, 'utf8');
		assert.match(html, /<section id="story-hero" class="story-hero" aria-label="Figure for the current step">\n<div class="story-figures" data-vpk-figure="story-figures"/);
		assert.ok(html.indexOf('data-story-frame-loop') < html.indexOf('data-vpk-story-runtime'), 'the frame loop exists before the kit runtime mounts');
		assert.match(html, /<script data-story-figures-runtime>/);
		const model = JSON.parse(html.match(/<script type="application\/json" data-story-player-model>([\s\S]*?)<\/script>/)[1]);
		assert.equal(model.figure, 'story-figures');
		assert.deepEqual(model.states.map(state => state.id), ['chart', 'same', 'square']);
		assert.doesNotMatch(html, /id="story-variant-controls"/, 'one look: no variant mount');
		assert.doesNotMatch(html, /\{\{/, 'no placeholder reaches the page');
		assert.deepEqual(collectStoryExplainerIssues(html), []);
		await assert.rejects(buildStory({ output, title: 'x', description: 'x', eyebrow: 'x', steps, hero: square, audit: false }), /replace hero/);
		await buildStory({ output, title: 'Flat', description: 'One flat diagram.', eyebrow: 'Kit / Test', steps: [{ ...steps[0], figure: { asset: 'diagrams/architecture.html' } }], audit: false });
		const flat = fs.readFileSync(output, 'utf8');
		const order = ['data-story-figures-runtime', 'data-vpk-chart-runtime', 'data-story-figure-points', 'data-vpk-story-runtime', 'data-story-player-runtime'].map(marker => flat.indexOf(`<script ${marker}>`));
		assert.ok(order.every(at => at > 0), 'a flat drawing brings the shared chart runtime and the module that mounts it');
		assert.deepEqual([...order].sort((a, b) => a - b), order, 'after the figure runtime and before the kit and player runtimes, so its seek and print listeners run first');
		assert.equal(flat.split('<script data-vpk-chart-runtime>').length - 1, 1, 'one copy of the runtime');
		await buildStory({ output, title: 'Still', description: 'One inline square.', eyebrow: 'Kit / Test', steps: [steps[2]], audit: false });
		assert.doesNotMatch(fs.readFileSync(output, 'utf8'), /<script data-vpk-chart-runtime>|<script data-story-figure-points>/, 'no flat drawing, no chart runtime');
		await buildStory({ output, title: 'Iso', description: 'One iso illustration.', eyebrow: 'Kit / Test', steps: [{ ...steps[0], figure: { asset: 'illustrations/iso-phone-anatomy.html' } }], audit: false });
		const iso = fs.readFileSync(output, 'utf8');
		assert.match(iso, /<script data-vpk-chart-runtime>[\s\S]*<script data-story-figure-points>/, 'an iso still brings the runtime that holds its labels at 11 px');
		assert.match(iso, /<g data-story-figure="0"><svg [^>]*data-vpk-iso[\s>]/, 'an iso still keeps no points: its layer is not marked live');
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
