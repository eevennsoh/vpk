import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateHtmlFile } from '../check-html.mjs';
import { templateTable } from '../foundation-specimens.mjs';
import { buildStory } from './build-story.mjs';
import { resolveStepFigure } from './story-figures.mjs';
import { prepareStep, readStory, templateForStep, templateStory, templates } from './templates.mjs';

const cli = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL('../build.mjs', import.meta.url)), ...args], { encoding: 'utf8', stdio: 'pipe' });
const fixture = t => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-templates-'));
	t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
	return dir;
};

test('the CLI, gallery and reader agree about every starter', async t => {
	const dir = fixture(t);
	const choices = JSON.parse(cli('--templates', '--json'));
	assert.deepEqual(choices.map(item => [item.id, item.fields, item.use]), templateTable[2]);
	assert.equal(new Set(choices.map(item => item.id)).size, templates.length);
	const gallery = fs.readFileSync(new URL('../../foundations.html', import.meta.url), 'utf8');
	for (const item of choices) {
		const sample = templateStory(item.id);
		assert.equal(templateForStep(sample.steps[0]), item.id);
		const preview = gallery.split('<template id="fd-pattern-' + item.id + '">')[1]?.split('</template>')[0];
		assert.ok(preview?.includes(JSON.stringify(sample, null, 2)), item.id);
		const story = readStory(sample);
		const output = path.join(dir, item.id + '.html');
		await buildStory({ ...story, output });
		assert.deepEqual(validateHtmlFile(output).failures, [], item.id);
		const html = fs.readFileSync(output, 'utf8');
		assert.ok(html.includes(sample.steps[0].title));
		assert.deepEqual([...html.matchAll(/<button type="button" data-story-mode="([^"]+)"/g)].map(match => match[1]), ['page', 'carousel', 'theater']);
		assert.equal(html.includes('1 steps'), false);
		assert.equal(html.includes('data-starter-copy='), false);
	}
	assert.throws(() => cli('--templates', 'missing'), /Unknown template/);
});

test('inset quotations keep their own attribution, escape text and use the shared Geist faces', async t => {
	const input = templateStory('comparison');
	const quote = { text: 'A < B & C', author: 'A & B', source: 'Walkthrough', href: 'https://www.loom.com/share/demo?t=41' };
	input.steps[0].quote = quote;
	input.steps.push({ title: 'Next', description: 'Check the result.', body: 'Read the totals.', quote: { text: 'Done.', author: 'Lee' } });
	const output = path.join(fixture(t), 'quotes.html');
	await buildStory({ ...readStory(input), output });
	assert.deepEqual(validateHtmlFile(output).failures, []);
	const html = fs.readFileSync(output, 'utf8');
	assert.doesNotMatch(html, /story-quote-mark|font-family: "(?:Inter|Source Serif 4)";/);
	assert.equal(html.match(/<figure class="story-quote"/g)?.length, 2);
	assert.ok(html.includes('<blockquote cite="' + quote.href + '">'));
	assert.ok(html.includes('>A &lt; B &amp; C</blockquote>'));
	assert.ok(html.includes('<figcaption><span class="story-quote-author">A &amp; B</span><span aria-hidden="true">·</span><a href="' + quote.href + '" target="_blank" rel="noopener noreferrer" aria-label="A &amp; B, Walkthrough · 0:41, opens in a new tab">Walkthrough · 0:41</a></figcaption>'));
	assert.ok(html.includes('<figcaption><span class="story-quote-author">Lee</span></figcaption>'));
	assert.throws(() => prepareStep({ quote: { ...quote, href: 'javascript:void(0)' } }), /quote.href/);
	assert.throws(() => prepareStep({ quote: { text: 'No speaker' } }), /quote.author/);
	delete input.steps[0].quote;
	delete input.steps[1].quote;
	await buildStory({ ...readStory(input), output });
	assert.doesNotMatch(fs.readFileSync(output, 'utf8'), /font-family: "Source Serif 4";|<figure class="story-quote"/);
});

test('JSON chapters compose in order and only omitted figures repeat', t => {
	const dir = fixture(t);
	const story = JSON.parse(cli('--templates', 'comparison'));
	const first = story.steps[0];
	story.steps.push({ title: 'The scale is unchanged', description: 'Read the same axis.', body: 'Compare the two marks.' });
	story.steps.push(templateStory('decision').steps[0], templateStory('code').steps[0]);
	const input = path.join(dir, 'story.json');
	const output = path.join(dir, 'story.html');
	fs.writeFileSync(input, JSON.stringify(story));
	cli('--story', input, '--out', output);
	const html = fs.readFileSync(output, 'utf8');
	const model = JSON.parse(html.match(/<script type="application\/json" data-story-figures-model>([^<]+)<\/script>/)[1]);
	assert.deepEqual(model.figures, [0, 0, 1, 2]);
	assert.deepEqual(model.times, [0, 4, 8, 12]);
	assert.ok(html.includes('class="sh__line" data-mark'));
	assert.ok(html.includes('Express tray'));
	assert.deepEqual(validateHtmlFile(output).failures, []);
	first.figure.values = [['A', 2], ['B', 3, 4]];
	fs.writeFileSync(input, JSON.stringify(story));
	assert.throws(() => cli('--story', input, '--out', output), /consistent columns/);
	assert.equal(fs.readFileSync(output, 'utf8'), html);
});

test('a template binds the supplied labels, scale, focus and unit without rewriting its input', () => {
	const input = { title: 'Orders', figure: { values: [['R&D', 0], ['Print', 2.5], ['Press', 5]], focus: 'Print', unit: 'Hours' } };
	const before = structuredClone(input);
	const { svg, points } = resolveStepFigure(prepareStep(input).figure);
	assert.deepEqual(input, before);
	assert.equal(points, true);
	assert.ok(svg.includes('R&amp;D'));
	assert.ok(svg.includes('Print · 2.5 Hours'));
	assert.equal((svg.match(/data-vpk-focal=/g) || []).length, 1);
	const question = templateStory('decision').steps[0];
	question.figure.decision.input = 'Pay $& <fee>';
	const diagram = resolveStepFigure(prepareStep(question).figure);
	assert.ok(diagram.svg.includes('Pay $&amp; &lt;fee&gt;'));
	assert.equal(diagram.svg.includes('{{'), false);
	const layers = resolveStepFigure(templateStory('diagram').steps[0].figure);
	assert.match(layers.svg, /aria-label="Presentation UI · views · routing: the only layer/);
});

test('data input rejects ambiguous or incomplete material before writing', () => {
	const story = templateStory('bars');
	const [step] = story.steps;
	const read = (...steps) => readStory({ ...story, steps });
	assert.throws(() => readStory({ ...story, scripts: ['extra'] }), /Unknown field/);
	assert.throws(() => read({ ...step, figure: { svg: '<svg>' } }), /Unknown field/);
	assert.throws(() => read({ ...step, figure: undefined }), /first step/);
	assert.throws(() => read({ ...step, time: 2 }, step), /Set all times/);
	assert.throws(() => read({ ...step, id: 'one' }, { ...step, id: 'one' }), /unique fragment/);
	assert.throws(() => read({ ...step, href: 'invalid' }), /HTTP/);
	assert.throws(() => prepareStep({ ...step, figure: { decision: { yes: 'Go' } } }), /decision.input/);
	for (const values of [[], [['A', null]], [['A', 1], ['A', 4]], [['A', -1]], [['A', Number.NaN]]]) {
		assert.throws(() => prepareStep({ ...step, figure: { values, unit: 'Hours' } }), /figure.values/);
	}
	assert.throws(() => prepareStep({ ...step, figure: { ...step.figure, focus: 'missing' } }), /figure.focus/);
	assert.throws(() => prepareStep({ ...step, figure: { ...step.figure, decision: {} } }), /Unknown field/);
	assert.throws(() => prepareStep({ ...step, excerpt: { code: 'a', start: 0 } }), /positive line/);
	const explicit = read({ ...step, id: 'loading', time: 0 }, { ...step, id: 'done', time: 7.5 });
	assert.deepEqual(explicit.steps.map(s => [s.id, s.time]), [['loading', 0], ['done', 7.5]]);
});

test('horizontal bars meet zero with square corners and round only their value end', {
	skip: process.env.VPK_HTML_BROWSER !== '1',
}, async t => {
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ reducedMotion: 'reduce' });
	const values = [['Zero', 0], ['Tiny', 0.1], ['Half', 50], ['Full', 100]];
	const output = path.join(fixture(t), 'zero-bars.html');
	await buildStory({
		output, title: 'Values', description: 'Every row stays inspectable.',
		steps: [{ id: 'values', time: 0, title: 'Values', description: 'Inspect every row.', body: 'The rows include zero, tiny and full values.', figure: { values, unit: 'Units' } }],
	});
	await page.goto(pathToFileURL(output).href);
	const chart = page.locator('#story-hero [data-story-figure="0"] > svg');
	const bars = await chart.locator('[data-vpk-point]').evaluateAll(points => points.map(point => {
		const face = point.querySelector('[data-vpk-face]');
		const { x, y, width, height } = face.getBBox();
		const inset = Math.min(0.1, width / 10);
		const contains = (px, py) => face.isPointInFill(new DOMPoint(px, py));
		return { x, y, width, height, stroke: getComputedStyle(face).stroke, originStroke: face.isPointInStroke(new DOMPoint(x, y + height / 2)), valueStroke: face.isPointInStroke(new DOMPoint(x + width, y + height / 2)), corners: [
			contains(x + inset, y + inset), contains(x + inset, y + height - inset),
			contains(x + width - inset, y + inset), contains(x + width - inset, y + height - inset),
		] };
	}));
	assert.equal(bars[0].width, 0);
	const axis = chart.locator('[data-vpk-axis]');
	const baseline = Number(await axis.getAttribute('x1'));
	assert.equal(bars[0].x, baseline);
	assert.equal(bars[0].height, bars[2].height);
	assert.ok(bars[0].y < bars[1].y);
	assert.equal(bars[0].stroke, 'none');
	assert.equal(await axis.evaluate(element => [...element.ownerSVGElement.querySelectorAll('[data-vpk-point]')].every(point => Boolean(point.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING))), true);
	assert.equal(await axis.getAttribute('pointer-events'), 'none');
	for (const bar of bars.slice(1)) {
		assert.ok(bar.width > 0);
		assert.equal(bar.x, baseline);
		assert.deepEqual(bar.corners, [true, true, false, false]);
	}
	assert.equal(bars[2].width * 2, bars[3].width);
	for (const bar of bars.slice(2)) {
		assert.equal(bar.originStroke, false);
		assert.equal(bar.valueStroke, true);
	}
	const zeroHit = chart.locator('[data-vpk-hit-area="0"]');
	await zeroHit.waitFor();
	await zeroHit.hover();
	assert.equal(await chart.locator('[data-vpk-point].is-active').getAttribute('data-tooltip'), 'Zero · 0 Units');
	assert.equal(await chart.locator('[data-vpk-point]').first().locator('[data-vpk-face]').evaluate(face => getComputedStyle(face).stroke), 'none');
	await chart.locator('[data-vpk-point]').nth(2).focus();
	await page.keyboard.press('Home');
	assert.equal(await chart.locator('[data-vpk-point]').first().evaluate(point => document.activeElement === point), true);
	await page.locator('.vpk-chart-tooltip:visible').getByText('Zero · 0 Units', { exact: true }).waitFor();
});

test('Templates opens by fragment, shows live marks, copies both formats and remains usable at 320px', {
	skip: process.env.VPK_HTML_BROWSER !== '1', timeout: 40000,
}, async t => {
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
	const errors = [];
	page.on('pageerror', e => errors.push(e.message));
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => {
			if (window.rejectCopy) throw new Error('No clipboard');
			window.copied = JSON.parse(text);
		} } });
	});
	await page.goto(new URL('../../foundations.html#fd-templates', import.meta.url).href);
	if (process.env.VPK_HTML_AXE_SOURCE) await page.addScriptTag({ path: process.env.VPK_HTML_AXE_SOURCE });
	const audit = async () => {
		if (!process.env.VPK_HTML_AXE_SOURCE) return;
		const findings = await page.evaluate(async () => {
			const report = await window.axe.run(document.querySelector('[data-foundations]'), {
				runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
			});
			return report.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]);
		});
		assert.deepEqual(findings, []);
	};
	const selected = page.locator('#fd-starter > div:visible');
	await selected.waitFor();
	assert.equal(await page.locator('#fd-templates').getAttribute('aria-selected'), 'true');
	const initial = selected.locator('[data-vpk-point]').first();
	await initial.focus();
	await page.keyboard.press('ArrowRight');
	assert.ok(await selected.locator('[data-vpk-point]').nth(1).evaluate(el => document.activeElement === el));
	await page.keyboard.press('Escape');
	for (const { id } of templates) {
		await page.locator('[data-starter="' + id + '"]').click();
		assert.equal(await selected.count(), 1);
		await audit();
		await selected.locator('[data-starter-copy="story"]').click();
		assert.deepEqual(await page.evaluate(() => window.copied), templateStory(id));
		await selected.locator('[data-starter-copy="chapter"]').click();
		assert.deepEqual(await page.evaluate(() => window.copied), templateStory(id).steps[0]);
		if (id === 'bars') {
			await selected.locator('[data-vpk-point]').first().focus();
			assert.equal(await selected.locator('[data-vpk-axis]').evaluate(axis => {
				const edges = axis.ownerSVGElement.querySelector('[data-vpk-edge-layer]');
				return edges.children.length > 0 && Boolean(edges.compareDocumentPosition(axis) & Node.DOCUMENT_POSITION_FOLLOWING);
			}), true);
		}
	}
	await page.setViewportSize({ width: 390, height: 844 });
	for (const id of ['comparison', 'bars']) {
		await page.locator('[data-starter="' + id + '"]').click();
		const figure = selected.locator('.chart-figure');
		assert.equal(await figure.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, id + ' shows the numbers at phone width');
	}
	await page.locator('[data-starter="code"]').click();
	await page.evaluate(() => { window.rejectCopy = true; });
	await selected.locator('[data-starter-copy="chapter"]').click();
	assert.deepEqual(JSON.parse(await page.evaluate(() => String(getSelection()))), templateStory('code').steps[0]);
	await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
	await page.setViewportSize({ width: 320, height: 740 });
	for (const { id } of templates) {
		await page.locator('[data-starter="' + id + '"]').click();
		await selected.locator('details').evaluate(el => { el.open = true; });
		if (id === 'illustration') {
			const scroller = selected.locator('.chart-figure');
			assert.equal(await scroller.getAttribute('role'), 'region');
			assert.equal(await scroller.getAttribute('tabindex'), '0');
		}
		await audit();
		assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, id);
	}
	await page.locator('#fd-components').click();
	await page.getByText('Chapter anatomy', { exact: true }).click();
	const chapter = page.locator('.fd-reader .story-step');
	assert.equal(await chapter.locator('.story-step-kicker').textContent(), '03 / 06');
	assert.equal(await chapter.getByRole('link', { name: 'View this moment' }).count(), 0);
	assert.match(await chapter.locator('.story-smart-link').getAttribute('href'), /demo-diagram-layer-stack\.html$/);
	assert.equal(await chapter.locator('.story-step-summary').evaluate(element => getComputedStyle(element).fontSize), '17px');
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
	await audit();
	await page.locator('#fd-colors').click();
	await audit();
	assert.deepEqual(errors, []);
});
