import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { buildStory } from './build-story.mjs';

const skip = process.env.VPK_HTML_BROWSER === '1' ? false : 'set VPK_HTML_BROWSER=1 to run the browser suite';
const modes = ['page', 'carousel', 'theater'];
const examples = ['page-read-path', 'support-automation-review'];
const hero = '#story-hero [data-vpk-figure]';

test('carried outlines keep the rendered stroke scale from both source drawings', { skip, timeout: 30000 }, async t => {
	const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vpk-story-strokes-'));
	t.after(() => fs.rm(dir, { recursive: true, force: true }));
	const output = path.join(dir, 'strokes.html');
	const figure = (viewBox, width) => '<svg viewBox="' + viewBox + '" aria-label="Box"><rect x="4" y="12" width="60" height="24" fill="var(--paper)" stroke="var(--ill-line)" stroke-width="' + width + '"/></svg>';
	const caption = { title: 'Box', description: 'One box travels.', body: 'Follow the outline.' };
	await buildStory({
		output, title: 'Stroke scale', description: caption.description, eyebrow: 'Kit / Test',
		steps: [
			{ ...caption, id: 'first', time: 0, figure: figure('0 0 100 80', '2') },
			{ ...caption, id: 'second', time: 4, figure: figure('0 0 400 250', 'var(--stroke-focus)'), motion: { start: 0, carry: [{ key: 'box', from: 'rect', to: 'rect', at: [0, 1] }] } },
		],
	});
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage();
		await page.goto(pathToFileURL(output).href);
		await page.waitForFunction(() => window.__vpkStoryPlayer);
		const widths = await page.locator(hero).evaluate(root => {
			const stage = root.querySelector('svg');
			const [from, to] = stage.querySelectorAll('svg rect');
			const inStageUnits = node => {
				const scale = node => Math.hypot(node.getScreenCTM().a, node.getScreenCTM().b);
				return parseFloat(getComputedStyle(node).strokeWidth) * scale(node) / scale(stage);
			};
			const seek = time => window.__vpkStoryPlayer.seek(time);
			const values = [inStageUnits(from)];
			for (const time of [.001, 2, 3.999]) {
				seek(time);
				values.push(inStageUnits(stage.querySelector('[data-story-carry]')));
			}
			seek(4);
			values.push(inStageUnits(to));
			return values;
		});
		for (const [i, expected] of [12.5, 12.5, 8.25, 4, 4].entries()) assert.ok(Math.abs(widths[i] - expected) < .02, widths.join(', '));
	} finally { await browser.close(); }
});

async function open(browser, slug, options) {
	const page = await browser.newPage(options);
	const errors = [];
	page.on('pageerror', error => errors.push(error.message));
	await page.goto(new URL('../../assets/examples/' + slug + '/' + slug + '.html', import.meta.url).href);
	await page.waitForFunction(() => window.__vpkStoryPlayer);
	await page.evaluate(() => document.fonts.ready);
	return { page, errors };
}

const sample = page => page.locator(hero).evaluate(root => {
	const svg = root.querySelector('svg');
	const bands = [...svg.querySelectorAll(':scope > [data-story-figure]')].filter(n => n.style.display !== 'none');
	const marks = [...svg.querySelectorAll('[data-story-carry]')].filter(n => n.parentElement.style.display !== 'none');
	return {
		time: Number(root.dataset.heroTime),
		moving: root.hasAttribute('data-story-moving'),
		paths: marks.map(n => [n.dataset.storyCarry, n.getAttribute('d'), n.getAttribute('fill')]),
		styles: bands.flatMap(n => [...n.querySelectorAll('[style]')].filter(n => !n.matches('[data-vpk-hit], [data-vpk-casing]')).map(n => n.getAttribute('style'))),
		live: root.querySelectorAll('[data-story-live]').length,
		stops: root.querySelectorAll('[data-vpk-point][tabindex="0"]').length,
		aria: svg.getAttribute('aria-label'),
	};
});

for (const slug of examples) {
	test(slug + ' seeks the same intermediate poses in Page, Slides and Video', { skip, timeout: 60000 }, async () => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors } = await open(browser, slug, { viewport: { width: 1440, height: 900 } });
			const model = await page.locator('[data-story-figures-model]').evaluate(n => JSON.parse(n.textContent));
			const times = model.times.slice(1).map((end, i) => end - (end - model.times[i]) * .3);
			const poses = new Map();
			for (const mode of modes) {
				await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
				if (mode === 'carousel') {
					const first = page.locator('.story-slide-thumb').first();
					const caption = await first.locator('.story-slide-caption').textContent();
					const named = page.getByRole('button', { name: caption, exact: true });
					assert.equal(await named.getAttribute('data-story-slide-index'), '0', 'the visible caption is the slide button’s accessible name');
				}
				for (const t of mode === 'page' ? times : times.slice().reverse()) {
					await page.evaluate(t => window.__vpkStoryPlayer.seek(t), t);
					const state = await sample(page);
					assert.equal(state.moving, true);
					assert.equal(state.live, 0);
					assert.equal(state.stops, 0);
					if (poses.has(t)) assert.deepEqual(state, poses.get(t), mode + ' at ' + t);
					else poses.set(t, state);
				}
			}
			await page.evaluate(t => window.__vpkStoryPlayer.seek(t), times[0]);
			await page.getByRole('button', { name: 'Play video preview', exact: true }).click();
			await page.waitForFunction(t => window.__vpkStoryPlayer.getState().time > t + .1, times[0]);
			assert.ok((await sample(page)).paths.length > 0, 'clock playback passes through a moving pose');
			await page.evaluate(() => window.__vpkStoryPlayer.pause());
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.waitForFunction(() => window.__vpkStoryPlayer.getState().reducedMotion);
			await page.evaluate(t => window.__vpkStoryPlayer.seek(t), times[0]);
			const reduced = await sample(page);
			assert.deepEqual({ moving: reduced.moving, paths: reduced.paths, live: reduced.live }, { moving: false, paths: [], live: 1 });
			assert.deepEqual(errors, []);
		} finally { await browser.close(); }
	});

	for (const width of [1440, 390]) {
		test(slug + ' wheel scroll reverses every transition at ' + width + 'px', { skip, timeout: 120000 }, async () => {
			const { chromium } = await import('@playwright/test');
			const browser = await chromium.launch();
			const height = width < 500 ? 844 : 900;
			try {
				const { page, errors } = await open(browser, slug, { viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500, colorScheme: width < 500 ? 'dark' : 'light' });
				await page.evaluate(() => {
					window.__vpkStory.select(0, { animate: false });
					document.activeElement.blur();
				});
				await page.mouse.move(60, height - 90);
				const position = () => page.evaluate(() => scrollY);
				const raf = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
				const move = async delta => {
					const y = await position();
					await page.mouse.wheel(0, delta);
					await page.waitForFunction(before => scrollY !== before, y, { timeout: 5000 });
					await raf();
				};
				const visited = [];
				const last = await page.evaluate(() => window.__vpkStoryPlayer.getState().duration);
				const times = await page.locator('[data-story-figures-model]').evaluate(n => JSON.parse(n.textContent).times);
				const end = times.at(-1);
				for (let i = 0; i < 120; i++) {
					const current = await sample(page);
					visited.push({ at: await position(), current });
					if (current.time >= end || await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 1)) break;
					await move(72);
				}
				assert.equal(visited.at(-1).current.time, end);
				assert.ok(last > end, 'Video includes a last still');
				for (let i = 1; i < times.length; i++) {
					const samples = visited.filter(({ current }) => current.moving && current.time > times[i - 1] && current.time < times[i]);
					assert.ok(samples.length > 1, 'wheel reached multiple moving poses before chapter ' + i);
				}
				for (const { at, current } of visited.slice(0, -1).reverse()) {
					const delta = at - await position();
					// Bottom clamping can leave a near-duplicate sample within the
					// browser's minimum wheel step.
					if (Math.abs(delta) < 12) continue;
					if (delta) await move(delta);
					let actual = await position();
					if (actual !== at) {
						await move(at - actual);
						actual = await position();
					}
					assert.equal(actual, at);
					const back = await sample(page);
					assert.ok(Math.abs(back.time - current.time) < .001, 'same time to one millisecond at ' + at + 'px');
					assert.deepEqual({ ...back, time: current.time }, current, 'same pose when reversing at ' + at + 'px');
				}
				assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
				assert.deepEqual(errors, []);
			} finally { await browser.close(); }
		});
	}
}
