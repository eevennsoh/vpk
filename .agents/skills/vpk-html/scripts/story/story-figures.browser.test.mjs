// Step figures in a real browser: each example steps through every chapter in Page, Slides, X Threads and Video and
// the stage, the rail or carousel thumbnail and the print still show that step's drawing; a chapter jump blends only
// through the player's seekable tween, reduced motion never blends, and the wheel scrolls Page to the last drawing.
// Opt-in like the other browser suites (needs Playwright Chromium and the unsandboxed shell):
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/story/story-figures.browser.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const skip = process.env.VPK_HTML_BROWSER === '1' ? false : 'set VPK_HTML_BROWSER=1 to run the browser suite';
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXAMPLES = ['support-automation-review', 'page-read-path'];
const MODES = ['page', 'carousel', 'lifeline', 'theater'];

async function openExample(browser, slug, options = {}) {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...options });
	const errors = [];
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
	page.on('pageerror', error => errors.push(String(error)));
	await page.goto(`file://${path.join(SKILL, 'assets', 'examples', slug, `${slug}.html`)}`);
	await page.waitForFunction(() => window.__vpkStory && window.__vpkStoryPlayer && document.querySelector('#story-player-controls')?.dataset.mounted);
	const model = await page.evaluate(() => JSON.parse(document.querySelector('[data-story-figures-model]').textContent));
	return { page, errors, model };
}

// What the stage shows now: the visible layers with their opacity, the figure index and the stage's name.
const stageState = page => page.evaluate(() => {
	const root = document.querySelector('[data-vpk-figure="story-figures"]');
	const stage = root.querySelector('svg[data-story-figures]');
	const layers = [...stage.querySelectorAll(':scope > [data-story-figure]')].filter(layer => getComputedStyle(layer).display !== 'none');
	const box = layers[0]?.getBoundingClientRect();
	return {
		index: Number(root.dataset.storyFigureIndex),
		shown: layers.map(layer => ({ figure: Number(layer.dataset.storyFigure), opacity: Number(getComputedStyle(layer).opacity) })),
		label: stage.getAttribute('aria-label'),
		drawn: Boolean(box && box.width > 100 && box.height > 50),
		player: window.__vpkStoryPlayer.getState(),
		story: window.__vpkStory.getState(),
	};
});

// The drawing inside a thumbnail copy: snapshot() keeps only the layer that was showing.
const thumbFigures = (page, selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].map(svg => [...svg.querySelectorAll('[data-story-figure]')].map(layer => Number(layer.dataset.storyFigure))), selector);

async function selectAndSettle(page, index) {
	await page.evaluate(index => window.__vpkStory.select(index), index);
	await page.waitForFunction(index => {
		const player = window.__vpkStoryPlayer.getState();
		return player.selectedIndex === index && !player.transitioning && window.__vpkStory.getState().index === index;
	}, index, { timeout: 5000 });
}

for (const slug of EXAMPLES) {
	test(`${slug}: every chapter shows its own figure in Page, Slides, X Threads and Video`, { skip, timeout: 180000 }, async t => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors, model } = await openExample(browser, slug);
			const steps = model.figures.length;
			for (const mode of MODES) {
				await t.test(mode, async () => {
					await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
					await page.waitForFunction(mode => window.__vpkStory.getState().mode === mode, mode);
					for (let index = 0; index < steps; index++) {
						await selectAndSettle(page, index);
						const state = await stageState(page);
						const expected = model.figures[index];
						assert.equal(state.index, expected, `${mode} step ${index + 1}: figure index`);
						assert.deepEqual(state.shown, [{ figure: expected, opacity: 1 }], `${mode} step ${index + 1}: exactly that drawing, settled`);
						assert.equal(state.label, model.labels[expected], `${mode} step ${index + 1}: the stage is named after the drawing`);
						assert.equal(state.drawn, true, `${mode} step ${index + 1}: the drawing has a size on the stage`);
					}
					if (mode === 'carousel') {
						assert.deepEqual(await thumbFigures(page, 'button.story-slide-thumb svg.story-thumb-svg'), model.figures.map(figure => [figure]), 'each Slides thumbnail shows its step’s drawing');
					} else if (mode !== 'theater') {
						assert.deepEqual(await thumbFigures(page, 'button.story-state-choice svg.story-thumb-svg'), model.figures.map(figure => [figure]), 'each chapter thumbnail shows its step’s drawing');
					}
				});
			}
			await t.test('a chapter jump blends two drawings by the player’s tween, and a seek lands on one', async () => {
				// Slides never scrolls the page, so no scroll frame seeks the player mid-jump.
				await page.evaluate(() => window.__vpkStory.setMode('carousel'));
				await selectAndSettle(page, 0);
				const last = steps - 1;
				const sample = await page.evaluate(async last => {
					window.__vpkStory.select(last);
					const frames = [];
					for (let i = 0; i < 40 && frames.length < 3; i++) {
						await new Promise(resolve => requestAnimationFrame(resolve));
						const layers = [...document.querySelectorAll('#story-hero svg[data-story-figures] > [data-story-figure]')].filter(layer => getComputedStyle(layer).display !== 'none');
						if (window.__vpkStoryPlayer.getState().transitioning && layers.length === 2) frames.push(layers.map(layer => Number(getComputedStyle(layer).opacity)));
					}
					return frames;
				}, last);
				assert.ok(sample.length > 0, 'the jump showed both drawings mid-blend');
				for (const [a, b] of sample) assert.ok(Math.abs(a + b - 1) < 0.01, `blend opacities sum to 1 (${a} + ${b})`);
				await page.evaluate(time => window.__vpkStoryPlayer.seek(time), model.times[1]);
				const sought = await stageState(page);
				assert.deepEqual(sought.shown, [{ figure: model.figures[1], opacity: 1 }], 'a seek cancels the blend and shows one drawing');
			});
			await t.test('the wheel scrolls Page to the last drawing, passing every figure in order', async () => {
				await page.evaluate(() => { window.__vpkStory.setMode('page'); window.scrollTo(0, 0); });
				await page.waitForTimeout(300);
				await page.mouse.move(400, 450);
				const seen = [];
				for (let i = 0; i < 160; i++) {
					await page.mouse.wheel(0, 240);
					await page.waitForTimeout(40);
					const { index } = await stageState(page);
					if (seen.at(-1) !== index) seen.push(index);
					if (await page.evaluate(() => window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2)) break;
				}
				await page.waitForTimeout(400);
				const end = await stageState(page);
				assert.equal(end.story.index, steps - 1, 'the wheel reaches the last chapter');
				assert.deepEqual(end.shown, [{ figure: model.figures.at(-1), opacity: 1 }]);
				assert.deepEqual(seen, [...new Set(model.figures)], 'every drawing appears once, in step order');
			});
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});

	test(`${slug}: reduced motion snaps to each drawing, and print reads every step with its own still`, { skip, timeout: 120000 }, async t => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors, model } = await openExample(browser, slug, { reducedMotion: 'reduce' });
			const steps = model.figures.length;
			await t.test('reduced motion never blends', async () => {
				for (const target of [steps - 1, 0, Math.floor(steps / 2)]) {
					const during = await page.evaluate(async target => {
						window.__vpkStory.select(target);
						await new Promise(resolve => requestAnimationFrame(resolve));
						const layers = [...document.querySelectorAll('#story-hero svg[data-story-figures] > [data-story-figure]')].filter(layer => getComputedStyle(layer).display !== 'none');
						return { transitioning: window.__vpkStoryPlayer.getState().transitioning, shown: layers.map(layer => [Number(layer.dataset.storyFigure), Number(getComputedStyle(layer).opacity)]) };
					}, target);
					assert.equal(during.transitioning, false, 'no tween under reduced motion');
					assert.deepEqual(during.shown, [[model.figures[target], 1]], 'the next frame already shows the settled drawing');
				}
			});
			await t.test('print hides the stage and controls and gives every step its drawing', async () => {
				for (const mode of MODES) {
					await page.evaluate(mode => { window.__vpkStory.setMode(mode); window.dispatchEvent(new Event('beforeprint')); }, mode);
					await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
					const printed = await page.evaluate(() => {
						const shown = element => Boolean(element) && getComputedStyle(element).display !== 'none' && element.getBoundingClientRect().height > 0;
						const steps = [...document.querySelectorAll('[data-story-step]')];
						return {
							stage: shown(document.querySelector('[data-story-stage]')),
							controls: shown(document.querySelector('#story-player-controls')) || shown(document.querySelector('.story-bar')),
							steps: steps.map(step => ({ shown: shown(step), figures: [...step.querySelectorAll('.story-print-still svg [data-story-figure]')].map(layer => Number(layer.dataset.storyFigure)), sized: (step.querySelector('.story-print-still svg')?.getBoundingClientRect().width ?? 0) > 100 })),
						};
					});
					assert.equal(printed.stage, false, `${mode}: the live stage is hidden in print`);
					assert.equal(printed.controls, false, `${mode}: no controls in print`);
					assert.deepEqual(printed.steps.map(step => step.figures), model.figures.map(figure => [figure]), `${mode}: each step prints its own drawing`);
					assert.ok(printed.steps.every(step => step.shown && step.sized), `${mode}: every step and still is laid out`);
					await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' });
					await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
				}
			});
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});
}
