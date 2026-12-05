import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { collectStoryExplainerIssues } from '../check-html-story.mjs';
import { buildStory } from './build-story.mjs';
import { buildStepFigures, extractSvg, resolveStepFigure, scopeSvgIds, stepFiguresPlayer, stillSvg, STORY_FIGURE_VIEWBOX } from './story-figures.mjs';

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
});

test('scopeSvgIds prefixes ids and every url(), href and style reference to them', () => {
	const svg = '<svg><defs><marker id="arrow"/><clipPath id="clip"/></defs><style>#arrow { fill: red } #other { fill: blue }</style><path marker-end="url(#arrow)" clip-path="url(\'#clip\')"/><use href="#arrow"/><use xlink:href="#missing"/></svg>';
	assert.equal(scopeSvgIds(svg, 'sf1-'), '<svg><defs><marker id="sf1-arrow"/><clipPath id="sf1-clip"/></defs><style>#sf1-arrow { fill: red } #other { fill: blue }</style><path marker-end="url(#sf1-arrow)" clip-path="url(#sf1-clip)"/><use href="#sf1-arrow"/><use xlink:href="#missing"/></svg>');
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
	assert.deepEqual(figures.model.labels, ['Index chart comparing percent change from launch baseline', 'A square']);
	assert.match(figures.hero, new RegExp(`<svg class="iso-svg story-figures-svg" data-story-figures viewBox="0 0 ${STORY_FIGURE_VIEWBOX.join(' ')}"[^>]* role="img" aria-label="Index chart comparing percent change from launch baseline">`));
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
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
