// Step figures in a real browser: each example steps through every chapter in Page, Slides, X Threads and Video and
// the stage, the rail or carousel thumbnail and the print still show that step's drawing; a chapter jump blends only
// through the player's seekable tween, reduced motion never blends, and the wheel scrolls Page to the last drawing.
// A flat chart or diagram on show is live (story-figure-points.js): pointing at a mark gives the shared amber highlight
// and its tooltip at the pointer in every mode, the drawing is one Tab stop whose points the arrow keys walk, a hidden
// step's points never take focus, the story's own arrow keys still change slides, and print shows no tooltip or mark.
// Opt-in like the other browser suites (needs Playwright Chromium and the unsandboxed shell):
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/story/story-figures.browser.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const skip = process.env.VPK_HTML_BROWSER === '1' ? false : 'set VPK_HTML_BROWSER=1 to run the browser suite';
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXAMPLES = ['support-automation-review', 'page-read-path'];
// VPK_HTML_EXAMPLES points the suite at another copy of the built examples (for example HEAD’s, to see a test fail before a fix).
const EXAMPLES_DIR = process.env.VPK_HTML_EXAMPLES ? path.resolve(process.env.VPK_HTML_EXAMPLES) : path.join(SKILL, 'assets', 'examples');
const exampleUrl = slug => `file://${path.join(EXAMPLES_DIR, slug, `${slug}.html`)}`;
const MODES = ['page', 'carousel', 'lifeline', 'theater'];

async function openExample(browser, slug, options = {}) {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...options });
	const errors = [];
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
	page.on('pageerror', error => errors.push(String(error)));
	await page.goto(exampleUrl(slug));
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

// The live drawing's points the pointer can reach, with a spot on each that the point (or its hit area) answers.
const reachablePoints = page => page.evaluate(() => {
	const live = document.querySelector('#story-hero [data-story-live]');
	if (!live) return [];
	const points = [...live.querySelectorAll('[data-vpk-point]')];
	return points.map((point, index) => {
		// The spot nearest the mark's middle that the point answers, away from its neighbours.
		const box = point.getBoundingClientRect();
		const middle = [box.left + box.width / 2, box.top + box.height / 2];
		let best = null;
		for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
			const x = box.left + (box.width * i) / 10, y = box.top + (box.height * j) / 10;
			const hit = document.elementFromPoint(x, y);
			const distance = Math.hypot(x - middle[0], y - middle[1]);
			if (hit && (point.contains(hit) || hit.vpkPoint === point) && (!best || distance < best.distance)) best = { x, y, distance };
		}
		return best && { index, at: [best.x, best.y], area: box.width * box.height, focal: point.matches('[data-vpk-focal], :has([data-vpk-focal])') };
	}).filter(Boolean);
});

// The live drawing's state: the pointed mark's paint against the resolved accent and ink, every other mark's paint, the
// tooltip, and the story's own layout, so a hover can be shown to change only the pointed mark and the tooltip.
const liveState = page => page.evaluate(() => {
	const live = document.querySelector('#story-hero [data-story-live]');
	const svg = live?.querySelector(':scope > svg');
	const resolve = paint => {
		const probe = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		probe.style.fill = paint;
		svg.appendChild(probe);
		const value = getComputedStyle(probe).fill;
		probe.remove();
		return value;
	};
	const points = svg ? [...svg.querySelectorAll('[data-vpk-point]')] : [];
	const paint = element => { const style = getComputedStyle(element); return [style.fill, style.stroke, style.strokeWidth, style.opacity].join('|'); };
	const active = [...document.querySelectorAll('.is-active')].filter(element => element.matches('[data-vpk-point]'));
	const target = active[0] ? (active[0].matches('g') ? active[0].querySelector('[data-vpk-face], [data-vpk-line], [data-vpk-cell]') : active[0]) : null;
	const tooltip = [...document.querySelectorAll('.vpk-chart-tooltip')].find(element => !element.hidden && getComputedStyle(element).display !== 'none');
	const box = element => (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(element.getBoundingClientRect());
	return {
		live: Boolean(svg),
		accent: svg ? resolve('var(--ill-accent)') : null,
		ink: svg ? resolve('var(--ill-line)') : null,
		activeCount: active.length,
		activeIndex: active[0] ? points.indexOf(active[0]) : -1,
		activeTip: active[0]?.getAttribute('data-tooltip') ?? null,
		target: target && { kind: target.matches('[data-vpk-line], [data-vpk-cell]') ? 'line' : 'face', fill: getComputedStyle(target).fill, stroke: getComputedStyle(target).stroke, casing: target.previousElementSibling?.matches('[data-vpk-casing]') ? getComputedStyle(target.previousElementSibling).stroke : null },
		edges: svg ? svg.querySelectorAll(':scope > [data-vpk-edge-layer] > [data-vpk-edge]').length : 0,
		marks: points.map(point => [point, ...point.querySelectorAll('*:not([data-vpk-hit], [data-vpk-casing])')].map(paint).join(';')),
		tooltip: tooltip ? { text: tooltip.textContent, ...box(tooltip) } : null,
		layout: [document.querySelector('[data-story-stage]'), document.querySelector('[data-story-steps]'), ...document.querySelectorAll('[data-story-step]')].map(element => Object.values(box(element)).map(Math.round).join(',')).join(' '),
		layers: [...document.querySelectorAll('#story-hero [data-story-figure]')].map(layer => `${layer.style.display}|${layer.style.opacity}`).join(' '),
		story: (({ index, mode }) => ({ index, mode }))(window.__vpkStory.getState()),
		focused: document.activeElement?.getAttribute?.('data-tooltip') ?? null,
	};
});

async function settleLive(page) {
	await page.waitForFunction(() => document.querySelector('#story-hero [data-story-live] [data-vpk-hit-area]'), null, { timeout: 5000 });
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

function assertAtPointer(tooltip, [x, y], label) {
	assert.ok(tooltip, `${label}: the tooltip is shown`);
	const dx = Math.max(tooltip.left - x, 0, x - tooltip.right), dy = Math.max(tooltip.top - y, 0, y - tooltip.bottom);
	const distance = Math.hypot(dx, dy);
	assert.ok(distance > 0 && distance <= 16, `${label}: the tooltip sits beside the pointer without covering it (${distance.toFixed(1)} px)`);
}

for (const slug of EXAMPLES) {
	test(`${slug}: pointing at a mark of the shown chart highlights it amber with its tooltip at the pointer, in every mode`, { skip, timeout: 120000 }, async t => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors } = await openExample(browser, slug, { reducedMotion: 'reduce' });
			for (const mode of MODES) {
				await t.test(mode, async () => {
					await page.mouse.move(1, 1);
					await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
					await selectAndSettle(page, 0);
					await settleLive(page);
					const rest = await liveState(page);
					assert.equal(rest.live, true, `${mode}: the first step's flat drawing is live`);
					assert.equal(rest.activeCount, 0);
					assert.equal(rest.tooltip, null);
					const aim = (await reachablePoints(page)).find(point => !point.focal);
					assert.ok(aim, `${mode}: a mark the pointer can reach`);
					await page.mouse.move(...aim.at);
					await page.waitForFunction(() => document.querySelector('#story-hero [data-story-live] .is-active'));
					const hovered = await liveState(page);
					assert.equal(hovered.activeCount, 1, `${mode}: one pointed mark`);
					assert.equal(hovered.activeIndex, aim.index, `${mode}: the mark under the pointer`);
					if (hovered.target.kind === 'face') {
						assert.equal(hovered.target.fill, hovered.accent, `${mode}: the pointed face is amber`);
						assert.equal(hovered.target.stroke, hovered.ink, `${mode}: with the ink edge that tells it from the resting focal`);
					} else {
						assert.equal(hovered.target.stroke, hovered.accent, `${mode}: the pointed line is amber`);
						assert.equal(hovered.target.casing, hovered.ink, `${mode}: inside its ink casing`);
					}
					assert.ok(hovered.edges > 0, `${mode}: the cue is drawn again on the drawing's top layer`);
					assert.equal(hovered.tooltip?.text, hovered.activeTip, `${mode}: the tooltip carries the mark's own text`);
					assertAtPointer(hovered.tooltip, aim.at, mode);
					assert.deepEqual(hovered.marks.filter((mark, index) => index !== aim.index && mark !== rest.marks[index]), [], `${mode}: no other mark changes paint or fades`);
					assert.equal(hovered.layout, rest.layout, `${mode}: nothing in the story moves or re-lays out`);
					assert.equal(hovered.layers, rest.layers, `${mode}: the stage's drawings keep their display and opacity`);
					assert.deepEqual(hovered.story, rest.story, `${mode}: the story stays on its step`);
					await page.mouse.move(1, 1);
					await page.waitForFunction(() => !document.querySelector('#story-hero .is-active'));
					const left = await liveState(page);
					assert.equal(left.tooltip, null, `${mode}: leaving hides the tooltip`);
					assert.deepEqual(left.marks, rest.marks, `${mode}: leaving restores every mark`);
					assert.equal(left.edges, 0, `${mode}: and empties the top layer`);
				});
			}
			await t.test('a touch tap shows the value and holds it until a tap elsewhere', async () => {
				const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
				try {
					await touch.goto(exampleUrl(slug));
					await touch.waitForFunction(() => window.__vpkStory && window.__vpkStoryPlayer && document.querySelector('#story-player-controls')?.dataset.mounted);
					await settleLive(touch);
					// The largest mark: at 390 px the stage draws the chart small, and a finger lands on the biggest target surely.
					const aim = (await reachablePoints(touch)).filter(point => !point.focal).sort((a, b) => b.area - a.area)[0];
					assert.ok(aim, 'a mark a finger can reach at 390 px');
					await touch.touchscreen.tap(...aim.at);
					await touch.waitForFunction(() => document.querySelector('#story-hero [data-story-live] .is-active'));
					const tapped = await liveState(touch);
					assert.equal(tapped.activeIndex, aim.index);
					assert.equal(tapped.tooltip?.text, tapped.activeTip, 'the tap shows the mark’s tooltip');
					await touch.touchscreen.tap(5, 5);
					await touch.waitForFunction(() => !document.querySelector('#story-hero .is-active'));
					assert.equal((await liveState(touch)).tooltip, null, 'a tap elsewhere clears it');
				} finally {
					await touch.close();
				}
			});
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});

	test(`${slug}: the shown chart is one Tab stop, its points walk with the arrow keys, and a hidden step's points take no focus`, { skip, timeout: 120000 }, async t => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors, model } = await openExample(browser, slug, { reducedMotion: 'reduce' });
			// A step whose figure is a library diagram or chart (the flat look) must be live; an illustration stays a still.
			const { story } = await import(pathToFileURL(path.join(SKILL, 'assets', 'examples', slug, 'content.mjs')).href);
			let flatAsset = false;
			const expectLive = story.steps.map(step => (step.figure ? (flatAsset = /^diagrams\//.test(step.figure.asset ?? '')) : flatAsset));
			// Where focus is: a point (its drawing, whether that drawing is live and shown) or another element.
			const focusedStop = () => page.evaluate(() => {
				const element = document.activeElement;
				const layer = element?.closest?.('[data-story-figure]');
				return { point: Boolean(element?.matches?.('[data-vpk-point]')), layer: layer ? Number(layer.dataset.storyFigure) : null, live: Boolean(layer?.hasAttribute('data-story-live')), shown: layer ? getComputedStyle(layer).display !== 'none' : null, name: element?.getAttribute?.('aria-label') ?? element?.tagName };
			});
			// Focuses the last Tab stop before the figure region (in document order), so the next Tab enters the figure.
			const focusBeforeFigure = () => page.evaluate(() => {
				const hero = document.querySelector('#story-hero');
				const tabbable = [...document.querySelectorAll('a[href], button, input, summary, [tabindex]')].filter(element => element.tabIndex >= 0 && !element.disabled && !element.closest('[inert]') && element.getClientRects().length);
				const before = tabbable.filter(element => hero.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING).at(-1);
				before.focus({ preventScroll: true });
				return before.getAttribute('aria-label') ?? before.textContent.trim();
			});
			for (const mode of ['page', 'carousel']) {
				await t.test(mode, async () => {
					await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
					for (let index = 0; index < model.figures.length; index++) {
						await selectAndSettle(page, index);
						const figure = model.figures[index];
						const liveFigure = await page.evaluate(() => document.querySelector('#story-hero [data-story-live]')?.dataset.storyFigure ?? null);
						const tabbable = await page.evaluate(() => [...document.querySelectorAll('#story-hero [tabindex]')].filter(element => element.tabIndex >= 0 && element.getClientRects().length).map(element => Number(element.closest('[data-story-figure]')?.dataset.storyFigure)));
						assert.equal(liveFigure !== null, expectLive[index], `${mode} step ${index + 1}: ${expectLive[index] ? 'its flat drawing is live' : 'its illustration stays a still'}`);
						if (liveFigure === null) {
							assert.deepEqual(tabbable, [], `${mode} step ${index + 1}: a still drawing has no Tab stop`);
							continue;
						}
						assert.equal(Number(liveFigure), figure, `${mode} step ${index + 1}: the shown drawing is the live one`);
						assert.deepEqual(tabbable, [figure], `${mode} step ${index + 1}: the figure region holds one Tab stop, on the shown drawing`);
						const from = await focusBeforeFigure();
						await page.keyboard.press('Tab');
						const entered = await focusedStop();
						assert.ok(entered.point && entered.layer === figure && entered.live && entered.shown, `${mode} step ${index + 1}: Tab from ${from} enters the shown drawing (${entered.name})`);
						await page.keyboard.press('Tab');
						const leftStop = await focusedStop();
						assert.equal(leftStop.point, false, `${mode} step ${index + 1}: the next Tab leaves the drawing (${leftStop.name})`);
						await page.keyboard.press('Shift+Tab');
						assert.equal((await focusedStop()).name, entered.name, `${mode} step ${index + 1}: Shift+Tab comes back to the same point`);
						await page.evaluate(() => document.activeElement?.blur());
					}
					const hidden = await page.evaluate(() => {
						const points = [...document.querySelectorAll('#story-hero [data-story-figure]:not([data-story-live]) [data-vpk-point]')];
						return { points: points.length, focused: points.map(point => { point.focus(); return document.activeElement === point || point.getAttribute('tabindex') === '0'; }).filter(Boolean).length };
					});
					assert.ok(hidden.points > 0, `${mode}: the hidden steps’ drawings keep points to try`);
					assert.equal(hidden.focused, 0, `${mode}: no point of a hidden step takes focus or a Tab stop`);
				});
			}
			await t.test('keyboard focus shows each point’s name above it, the arrows walk the points and leave the step, Escape clears', async () => {
				await page.evaluate(() => window.__vpkStory.setMode('carousel'));
				await selectAndSettle(page, 0);
				await focusBeforeFigure();
				await page.keyboard.press('Tab');
				const first = await liveState(page);
				assert.ok(first.focused && first.tooltip?.text === first.focused, 'the focused point shows its tooltip');
				const ring = await page.evaluate(() => { const style = getComputedStyle(document.activeElement); return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }; });
				assert.deepEqual(ring, { style: 'solid', width: 2 }, 'a 2 px focus ring');
				const accessible = await page.evaluate(() => { const element = document.activeElement; return { role: element.getAttribute('role'), name: element.getAttribute('aria-label'), hidden: Boolean(element.closest('[aria-hidden="true"]')), stage: document.querySelector('svg[data-story-figures]').getAttribute('role') }; });
				assert.deepEqual({ role: accessible.role, hidden: accessible.hidden, stage: accessible.stage }, { role: 'button', hidden: false, stage: 'group' }, 'a named button inside a group, not hidden from assistive technology');
				assert.ok(accessible.name, 'the point has an accessible name');
				await page.keyboard.press('ArrowRight');
				const next = await liveState(page);
				assert.notEqual(next.focused, first.focused, 'ArrowRight moves to the next point');
				assert.equal(next.story.index, 0, 'and does not change the slide');
				await page.keyboard.press('Escape');
				assert.equal((await liveState(page)).tooltip, null, 'Escape clears the tooltip');
				assert.equal((await liveState(page)).activeCount, 0, 'and the highlight');
			});
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});

	test(`${slug}: with a chart in view and a mark pointed, the story's arrow keys still change slides and the tooltip goes with the step`, { skip, timeout: 60000 }, async () => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors } = await openExample(browser, slug, { reducedMotion: 'reduce' });
			await page.evaluate(() => window.__vpkStory.setMode('carousel'));
			await selectAndSettle(page, 0);
			await settleLive(page);
			const aim = (await reachablePoints(page)).find(point => !point.focal);
			assert.ok(aim, 'a mark the pointer can reach');
			await page.mouse.move(...aim.at);
			await page.waitForFunction(() => document.querySelector('#story-hero [data-story-live] .is-active'));
			await page.evaluate(() => { document.activeElement?.blur(); });
			await page.keyboard.press('ArrowRight');
			await page.waitForFunction(() => window.__vpkStory.getState().index === 1);
			const moved = await liveState(page);
			assert.equal(moved.story.index, 1, 'ArrowRight moves to the next slide');
			assert.equal(moved.tooltip, null, 'the previous drawing’s tooltip does not stay over the next one');
			assert.equal(await page.evaluate(() => document.querySelectorAll('#story-hero [data-story-figure]:not([data-story-live]) .is-active').length), 0, 'no mark stays amber on a drawing that has left');
			await page.keyboard.press('ArrowLeft');
			await page.waitForFunction(() => window.__vpkStory.getState().index === 0);
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});

	test(`${slug}: print media shows no tooltip, focus ring or amber mark, and thumbnails are stills`, { skip, timeout: 60000 }, async () => {
		const { chromium } = await import('@playwright/test');
		const browser = await chromium.launch();
		try {
			const { page, errors } = await openExample(browser, slug, { reducedMotion: 'reduce' });
			await page.evaluate(() => window.__vpkStory.setMode('carousel'));
			await selectAndSettle(page, 0);
			await settleLive(page);
			const aim = (await reachablePoints(page)).find(point => !point.focal);
			assert.ok(aim, 'a mark the pointer can reach');
			await page.mouse.move(...aim.at);
			await page.waitForFunction(() => document.querySelector('#story-hero [data-story-live] .is-active'));
			const stills = () => page.evaluate(() => {
				const copies = [...document.querySelectorAll('.story-print-still svg, svg.story-thumb-svg')];
				return {
					copies: copies.length,
					active: copies.reduce((sum, svg) => sum + svg.querySelectorAll('.is-active').length, 0),
					layers: copies.reduce((sum, svg) => sum + svg.querySelectorAll('[data-vpk-hit-layer], [data-vpk-edge-layer], [data-vpk-edge]').length, 0),
					stops: copies.reduce((sum, svg) => sum + svg.querySelectorAll('[tabindex]').length, 0),
				};
			});
			const thumbnails = await stills();
			assert.ok(thumbnails.copies > 0, 'the Slides strip has thumbnails');
			assert.deepEqual({ active: thumbnails.active, layers: thumbnails.layers, stops: thumbnails.stops }, { active: 0, layers: 0, stops: 0 }, 'thumbnails carry no highlight, hit or edge layer, or focus stop');
			await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
			await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
			const printed = await page.evaluate(() => ({
				tooltips: [...document.querySelectorAll('.vpk-chart-tooltip')].filter(tooltip => getComputedStyle(tooltip).display !== 'none').length,
				active: document.querySelectorAll('.is-active').length,
				edges: document.querySelectorAll('[data-vpk-edge]').length,
			}));
			assert.deepEqual(printed, { tooltips: 0, active: 0, edges: 0 }, 'print shows no tooltip and no pointed mark');
			const printStills = await stills();
			assert.deepEqual({ active: printStills.active, layers: printStills.layers, stops: printStills.stops }, { active: 0, layers: 0, stops: 0 }, 'the print stills are stills');
			await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' });
			await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
			await page.waitForFunction(() => document.querySelector('#story-hero [data-story-live]'));
			assert.deepEqual(errors, [], 'no console or page errors');
		} finally {
			await browser.close();
		}
	});
}
