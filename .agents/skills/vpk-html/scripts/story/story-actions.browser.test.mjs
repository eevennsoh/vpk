// Document actions and Video on the example story.
// Opt-in like the other browser suites (needs Playwright Chromium and the unsandboxed shell):
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/story/story-actions.browser.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const skip = process.env.VPK_HTML_BROWSER === '1' ? false : 'set VPK_HTML_BROWSER=1 to run the browser suite';
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SLUG = 'support-automation-review';
const FILE = path.join(SKILL, 'assets', 'examples', SLUG, `${SLUG}.html`);
// A VPK host serves documents at /api/vpk-html/<page>; the stub origin never leaves the browser.
const ORIGIN = 'http://vpk-host.test';
const HOST_PAGE = `local/examples/${SLUG}.html`;

async function withBrowser(run) {
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	try { await run(browser); } finally { await browser.close(); }
}

const PAGE_OPTIONS = { viewport: { width: 1440, height: 900 }, colorScheme: 'light' };
// `target` is a browser (a page in its own context) or a context, whose pages share localStorage like tabs.
async function open(target, url, setup) {
	const page = await (target.newContext ? target.newPage(PAGE_OPTIONS) : target.newPage());
	const errors = [];
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
	page.on('pageerror', error => errors.push(String(error)));
	await setup?.(page);
	await page.goto(url);
	await page.waitForFunction(() => window.__vpkStory && window.__vpkStoryPlayer && window.__vpkVideoPreview && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted);
	return { page, errors };
}

test('Share toggles on click, stays open on pointer leave and closes accessibly without keyboard motion', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const url = `${ORIGIN}/story.html`;
		const { page, errors } = await open(browser, url, page => page.route(url, route => route.fulfill({ path: FILE })));
		const share = page.getByRole('button', { name: 'Share' });
		const menu = page.locator('#story-share-menu');
		for (const [width, height] of [[1440, 900], [390, 844], [320, 640]]) {
			await page.setViewportSize({ width, height });
			await page.mouse.move(0, height - 1);
			await share.hover();
			assert.equal(await share.getAttribute('aria-expanded'), 'false');
			assert.equal(await menu.isVisible(), false);
			await share.click();
			assert.equal(await share.getAttribute('aria-expanded'), 'true');
			await menu.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
			const geometry = await menu.evaluate(element => {
				const box = element.getBoundingClientRect(), trigger = document.querySelector('[data-story-doc="share"]').getBoundingClientRect();
				return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, origin: getComputedStyle(element).transformOrigin, width: box.width, height: box.height, trigger: { x: trigger.x, y: trigger.y, right: trigger.right, bottom: trigger.bottom } };
			});
			assert.ok(geometry.x >= 0 && geometry.y >= 0 && geometry.right <= width && geometry.bottom <= height, `Share fits at ${width}px`);
			assert.equal(geometry.origin, `${geometry.width}px ${width <= 760 ? 0 : geometry.height}px`);
			await page.mouse.move(0, height - 1);
			await menu.hover();
			await share.click();
			assert.equal(await share.getAttribute('aria-expanded'), 'false');
			assert.equal(await menu.evaluate(element => element.inert), true);
			await share.press('Enter');
			assert.equal(await menu.evaluate(element => element.contains(document.activeElement)), true);
			await page.keyboard.press('Escape');
			assert.equal(await menu.evaluate(element => element.hidden && element.inert && element.getAttribute('aria-hidden') === 'true' && element.getAnimations().length === 0), true);
			await share.focus();
			await page.keyboard.press('ArrowDown');
			assert.equal(await menu.evaluate(element => !element.hidden && !element.inert && element.getAnimations().length === 0 && element.contains(document.activeElement)), true);
			await page.keyboard.press('Escape');
			assert.equal(await share.evaluate(element => document.activeElement === element), true, 'keyboard dismissal restores focus');
		}
		await page.mouse.move(0, 600);
		await share.click();
		await page.mouse.move(0, 600);
		await menu.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
		assert.equal(await share.getAttribute('aria-expanded'), 'true', 'moving away leaves the menu open');
		const reversal = await menu.evaluate(async element => {
			const trigger = element.parentElement.querySelector('[data-story-doc="share"]');
			const click = () => trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
			click();
			await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			const closing = { opacity: Number(getComputedStyle(element).opacity), inert: element.inert, hidden: element.hidden };
			click();
			const retargeted = Number(getComputedStyle(element).opacity);
			await Promise.all(element.getAnimations().map(animation => animation.finished));
			return { closing, retargeted, open: !element.hidden && !element.inert && Number(getComputedStyle(element).opacity) === 1 };
		});
		assert.ok(reversal.closing.inert && !reversal.closing.hidden, 'the exit becomes inert before its visual transition completes');
		assert.ok(Math.abs(reversal.retargeted - reversal.closing.opacity) < 0.01, 'a reversal retains the displayed opacity');
		assert.ok(reversal.open);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		assert.equal(await menu.evaluate(element => getComputedStyle(element).transform), 'none');
		assert.deepEqual(errors, []);
	});
});

test('touch has no hover tips and every mode change starts from the beginning with motion only for pointer activation', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const start = await page.evaluate(() => JSON.parse(document.querySelector('[data-story-player-model]').textContent).states[0].time);
		await page.evaluate(() => window.__vpkStoryPlayer.seek(1.25));
		await page.locator('button[data-story-mode="carousel"]').click();
		const pointer = await page.evaluate(() => ({ time: window.__vpkStoryPlayer.getState().time, animations: document.getAnimations().filter(animation => animation.id === 'story-mode-bridge').length }));
		assert.equal(pointer.time, start);
		assert.ok(pointer.animations > 0, 'pointer switching bridges changed content surfaces');
		await page.evaluate(() => window.__vpkStoryPlayer.seek(1.25));
		await page.locator('button[data-story-mode="theater"]').focus();
		await page.keyboard.press('Enter');
		assert.equal(await page.evaluate(() => document.getAnimations().filter(animation => animation.id === 'story-mode-bridge').length), 0, 'keyboard switching is immediate');
		assert.equal(await page.evaluate(() => window.__vpkStoryPlayer.getState().time), start);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.locator('button[data-story-mode="carousel"]').click();
		assert.equal(await page.evaluate(() => document.getAnimations().filter(animation => animation.id === 'story-mode-bridge').length), 0);
		assert.deepEqual(errors, []);
		const url = `${ORIGIN}/touch.html`;
		const touch = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
		await touch.route(url, route => route.fulfill({ path: FILE }));
		await touch.goto(url);
		await touch.waitForFunction(() => window.__vpkStoryPlayer && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted);
		await touch.getByRole('button', { name: 'Share' }).tap();
		const tips = await touch.locator('[data-tip]').evaluateAll(elements => elements.map(element => Number(getComputedStyle(element, '::after').opacity)));
		assert.ok(tips.every(opacity => opacity === 0), 'touch does not trigger hover-only tooltip presentation');
		assert.equal(await touch.locator('#story-share-menu').evaluate(element => !element.hidden && !element.inert), true, 'a touch tap still opens Share');
		await touch.touchscreen.tap(5, 600);
		assert.equal(await touch.locator('#story-share-menu').evaluate(element => element.inert && element.getAttribute('aria-hidden') === 'true'), true, 'outside touch removes menu access immediately');
		await touch.close();
	});
});

test('compact Video timestamps keep exact endpoints while hiding colliding intermediate labels', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const html = fs.readFileSync(FILE, 'utf8').replace(/(<script type="application\/json" data-story-player-model>)([\s\S]*?)(<\/script>)/, (match, start, content, end) => `${start}${JSON.stringify({ ...JSON.parse(content), duration: 39, playbackRate: 1 })}${end}`);
		const url = `${ORIGIN}/long-story.html`;
		const { page, errors } = await open(browser, url, page => page.route(url, route => route.fulfill({ contentType: 'text/html', body: html })));
		await page.evaluate(() => window.__vpkStory.setMode('theater'));
		for (const width of [1440, 1110, 390, 320]) {
			await page.setViewportSize({ width, height: 844 });
			await page.waitForFunction(width => {
				const ruler = document.querySelector('.story-timeline-ruler').getBoundingClientRect();
				const labels = [...document.querySelectorAll('.story-timeline-timestamp')].filter(label => getComputedStyle(label).visibility !== 'hidden');
				if (innerWidth !== width || labels[0]?.textContent !== '0:00' || labels.at(-1)?.textContent !== '0:39' || width <= 390 && labels.length >= 9) return false;
				const startGap = labels[0].getBoundingClientRect().left - ruler.left, endGap = ruler.right - labels.at(-1).getBoundingClientRect().right;
				return startGap >= -0.5 && startGap <= 11 && endGap >= -0.5 && endGap <= 11
					&& labels.every((label, index) => index === 0 || label.getBoundingClientRect().left - labels[index - 1].getBoundingClientRect().right >= 11);
			}, width);
			const labels = await page.locator('.story-timeline-timestamp').evaluateAll(elements => elements.filter(element => getComputedStyle(element).visibility !== 'hidden').map(element => element.textContent));
			assert.equal(labels[0], '0:00');
			assert.equal(labels.at(-1), '0:39');
			if (width <= 390) assert.ok(labels.length < 9, 'the narrow ruler thins labels');
		}
		assert.deepEqual(errors, []);
	});
});

test('the chapter picker preserves pointer motion, immediate keyboard selection and reduced-motion access', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const trigger = page.getByRole('button', { name: 'Chapters', exact: true });
		const chapters = page.locator('#story-chapters');
		const { inlineIcon } = await import('../icons.mjs');
		const expected = await page.evaluate(icon => new DOMParser().parseFromString(icon, 'text/html').querySelector('svg').innerHTML, inlineIcon('grid'));
		assert.equal(await trigger.locator('svg').innerHTML(), expected, 'the original grid glyph opens the chapter index');
		assert.equal(await page.locator('.story-chapter-bar').count(), 0);
		await trigger.focus();
		const focus = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.color = 'var(--neutral-focus)';
			document.body.append(probe);
			const color = getComputedStyle(probe).color;
			probe.remove();
			return color;
		});
		assert.equal(await trigger.evaluate(element => getComputedStyle(element).outlineColor), focus);
		await page.keyboard.press('ArrowDown');
		assert.equal(await chapters.evaluate(element => element.matches(':popover-open') && element.contains(document.activeElement)), true);
		assert.equal(await chapters.evaluate(element => element.getAnimations({ subtree: true }).length), 0, 'keyboard opens the picker at its settled geometry');
		assert.equal(await chapters.evaluate(() => getComputedStyle(document.activeElement).outlineColor), focus);
		await page.keyboard.press('End');
		await page.keyboard.press('Enter');
		const last = await page.evaluate(() => window.__vpkStory.getState().stepCount - 1);
		assert.equal(await page.evaluate(() => window.__vpkStory.getState().index), last);
		assert.equal(await page.evaluate(() => window.__vpkStoryPlayer.getState().transitioning), false);
		assert.equal(await chapters.evaluate(element => element.matches(':popover-open')), false);
		assert.equal(await trigger.evaluate(element => document.activeElement === element), true, 'selection returns focus to the trigger');
		await trigger.click();
		const reference = await chapters.evaluate(async element => {
			const animations = element.getAnimations();
			const sample = fraction => {
				for (const animation of animations) {
					animation.pause();
					animation.currentTime = animation.effect.getTiming().duration * fraction;
				}
				return { box: element.getBoundingClientRect(), opacity: Number(getComputedStyle(element).opacity) };
			};
			const start = sample(0);
			const halfway = sample(.5);
			for (const animation of animations) animation.finish();
			await Promise.all(animations.map(animation => animation.finished));
			const pane = getComputedStyle(element);
			const list = element.querySelector('.story-chapter-list');
			const box = element.getBoundingClientRect();
			const trigger = document.querySelector('.story-chapter-trigger').getBoundingClientRect();
			const preview = getComputedStyle(document.querySelector('.story-context-surface'));
			return {
				aligned: Math.abs(box.top + box.bottom - trigger.top - trigger.bottom) < 1 && box.right < trigger.left,
				growsLeft: start.box.left > halfway.box.left && halfway.box.left > box.left,
				anchored: [start.box, halfway.box].every(frame => Math.abs(frame.right - box.right) < .1 &&
					Math.abs(frame.top + frame.bottom - box.top - box.bottom) < .1),
				easesOut: halfway.box.width - start.box.width > box.width - halfway.box.width,
				inSync: Math.abs(halfway.opacity - (halfway.box.width - start.box.width) / (box.width - start.box.width)) < .01,
				padding: [list.firstElementChild.getBoundingClientRect().top - box.top, box.bottom - list.lastElementChild.getBoundingClientRect().bottom],
				shadow: pane.boxShadow !== 'none' && pane.boxShadow === preview.boxShadow,
				bounded: box.width <= 380 && element.scrollHeight === element.clientHeight,
			};
		});
		assert.deepEqual(reference, {
			aligned: true, growsLeft: true, anchored: true, easesOut: true, inSync: true,
			padding: [8, 8], shadow: true, bounded: true,
		});
		const reversal = await chapters.evaluate(element => {
			element.hidePopover();
			for (const animation of element.getAnimations()) {
				animation.pause();
				animation.currentTime = animation.effect.getTiming().duration / 4;
			}
			const closing = Number(getComputedStyle(element).opacity);
			const left = element.getBoundingClientRect().left;
			element.showPopover();
			return {
				fading: closing > 0 && closing < 1,
				continuous: Math.abs(Number(getComputedStyle(element).opacity) - closing) < .01 &&
					Math.abs(element.getBoundingClientRect().left - left) < .1,
			};
		});
		assert.deepEqual(reversal, { fading: true, continuous: true });
		await chapters.locator('[data-story-jump="0"]').click();
		await page.waitForFunction(() => !window.__vpkStoryPlayer.getState().transitioning);
		assert.equal(await page.evaluate(() => window.__vpkStory.getState().index), 0);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await trigger.click();
		assert.equal(await chapters.evaluate(element => getComputedStyle(element).transform), 'none');
		assert.equal(await chapters.evaluate(element => element.getAnimations({ subtree: true }).length), 0);
		await page.keyboard.press('Escape');
		assert.equal(await chapters.evaluate(element => element.matches(':popover-open')), false);
		assert.deepEqual(errors, []);
	});
});

test('story links and menu items inherit the shared feedback timings', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const url = `${ORIGIN}/feedback.html`;
		const { page, errors } = await open(browser, url, page => page.route(url, route => route.fulfill({ path: FILE })));
		const timings = await page.evaluate(() => {
			const normal = document.createElement('button');
			normal.textContent = 'Test button'; document.body.append(normal);
			const smart = document.createElement('a');
			smart.className = 'story-smart-link'; smart.href = '#'; smart.textContent = 'Test source'; document.body.append(smart);
			const targets = [smart, normal, document.querySelector('[data-share-html]')];
			const results = targets.map(element => {
				const style = getComputedStyle(element), properties = style.transitionProperty.split(', '), durations = style.transitionDuration.split(', ');
				return Object.fromEntries(properties.map((property, index) => [property, durations[index % durations.length]]));
			});
			normal.remove();
			smart.remove();
			return results;
		});
		for (const timing of timings) {
			assert.equal(timing['background-color'], '0.1s');
			assert.equal(timing.opacity, '0.14s');
		}
		assert.deepEqual(errors, []);
	});
});

test('chapter preview position follows the spring directly while pointer exit retains its short fade', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		await page.locator('.story-timeline-ruler').hover();
		await page.waitForFunction(() => getComputedStyle(document.querySelector('.story-context-surface')).opacity === '1');
		assert.equal(await page.locator('.story-chapter-context').evaluate(element => getComputedStyle(element).transitionProperty.includes('transform')), false, 'the spring-controlled outer position has no CSS transform lag');
		await page.mouse.move(0, 0);
		const closing = await page.locator('.story-chapter-context').evaluate(element => ({ inert: element.inert, hidden: element.getAttribute('aria-hidden'), duration: getComputedStyle(element.querySelector('.story-context-surface')).transitionDuration }));
		assert.equal(closing.inert, true);
		assert.equal(closing.hidden, 'true');
		assert.equal(closing.duration, '0.12s, 0.12s', 'restoring the current chapter does not erase the hover exit');
		await page.locator('#story-player-timeline').focus();
		assert.equal(await page.locator('.story-context-surface').evaluate(element => getComputedStyle(element).transitionDuration), '0s', 'keyboard focus presents the preview immediately');
		assert.deepEqual(errors, []);
	});
});

test('vertical chapter ticks stay centred in the viewport independently of the top and bottom controls', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		for (const [width, height] of [[1440, 900], [1024, 620], [761, 844]]) {
			await page.setViewportSize({ width, height });
			for (const extra of [false, true]) {
				const result = await page.evaluate(async extra => {
					const top = document.querySelector('.story-tools');
					const bottom = document.querySelector('.story-rail-tools');
					document.querySelectorAll('[data-test-extra]').forEach(item => item.remove());
					if (extra) {
						for (const parent of [top, bottom]) {
							const item = document.createElement('button');
							item.dataset.testExtra = '';
							item.style.height = parent === top ? '44px' : '84px';
							parent.append(item);
						}
					}
					await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
					const ticks = document.querySelectorAll('.story-timeline-tick');
					const first = ticks[0].getBoundingClientRect();
					const last = ticks[ticks.length - 1].getBoundingClientRect();
					const tools = bottom.getBoundingClientRect();
					const picker = document.querySelector('.story-chapter-trigger').getBoundingClientRect();
					return {
						gap: parseFloat(getComputedStyle(document.querySelector('#story-player-controls')).getPropertyValue('--story-tick-gap')),
						centre: (first.top + last.bottom) / 2, toolsTop: tools.top, toolsBottom: tools.bottom,
						aligned: Math.abs((first.left + first.right - picker.left - picker.right) / 2) <= 0.5,
						belowTicks: picker.top > last.bottom && picker.bottom < tools.top,
						toolGap: tools.top - picker.bottom,
					};
				}, extra);
				assert.equal(result.gap % 2, 0);
				assert.equal(result.toolGap % 2, 0);
				assert.ok(Math.abs(result.centre - height / 2) <= 0.5, JSON.stringify({ width, height, extra, result }));
				assert.ok(result.aligned && result.belowTicks && result.toolsBottom <= height && result.toolsBottom >= height - 48, JSON.stringify(result));
			}
		}
		assert.deepEqual(errors, []);
	});
});

test('Chapters opens a text index on activation, selects a step and yields to other modes', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const url = `${ORIGIN}/story.html`;
		const { page, errors } = await open(browser, url, page => page.route(url, route => route.fulfill({ path: FILE })));
		const trigger = page.getByRole('button', { name: 'Chapters', exact: true });
		const panel = page.getByRole('navigation', { name: 'Chapter index' });
		const entries = panel.getByRole('button');
		const titles = await page.locator('[data-story-step] h2').allTextContents();
		await trigger.hover();
		assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
		await trigger.click();
		await panel.waitFor();
		await entries.first().waitFor();
		const surfaces = await page.evaluate(() => ['#story-chapters', '.story-context-surface', '#story-share-menu'].map(selector => {
			const style = getComputedStyle(document.querySelector(selector));
			return [style.borderRadius, style.padding, style.boxShadow];
		}));
		for (const surface of surfaces) assert.deepEqual(surface, ['14px', '8px', surfaces[1][2]]);
		assert.deepEqual(await entries.locator('span:last-child').allTextContents(), titles);
		assert.equal(await entries.first().getAttribute('aria-current'), 'step');
		await page.locator('.story-timeline-ruler').hover();
		assert.equal(await page.locator('#story-player-controls').getAttribute('data-context-visible'), 'false');
		await page.getByRole('button', { name: 'Share' }).hover();
		assert.equal(await page.getByRole('button', { name: 'Share' }).getAttribute('aria-expanded'), 'false');
		await entries.nth(2).click();
		assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
		await page.waitForFunction(() => window.__vpkStory.getState().index === 2 && window.__vpkStoryPlayer.getState().selectedIndex === 2);
		await trigger.press('Enter');
		await panel.locator('[aria-current="step"]:focus').waitFor();
		assert.equal(await panel.locator(':focus span:first-child').innerText(), '1.3');
		await page.keyboard.press('End');
		assert.ok(await entries.last().evaluate(item => item === document.activeElement));
		await page.keyboard.press('ArrowDown');
		assert.ok(await entries.first().evaluate(item => item === document.activeElement));
		await page.keyboard.press('Escape');
		assert.ok(await trigger.evaluate(item => item === document.activeElement));
		assert.equal(await page.evaluate(() => window.__vpkStory.getState().index), 2);
		await page.setViewportSize({ width: 1024, height: 320 });
		await page.reload();
		await page.waitForFunction(() => window.__vpkStoryPlayer && document.querySelector('[data-vpk-theme-toggle]'));
		await trigger.click();
		await panel.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
		await panel.evaluate(element => {
			const list = element.querySelector('.story-chapter-list');
			list.append(...Array.from(list.children, entry => entry.cloneNode(true)));
		});
		const geometry = await page.evaluate(() => {
			const button = document.querySelector('.story-chapter-trigger').getBoundingClientRect();
			const tools = document.querySelector('.story-rail-tools').getBoundingClientRect();
			const list = document.querySelector('#story-chapters');
			const ticks = [...document.querySelectorAll('.story-timeline-tick')];
			const box = list.getBoundingClientRect();
			return { clear: button.bottom <= tools.top && button.top > ticks.at(-1).getBoundingClientRect().bottom, scrollable: list.scrollHeight > list.clientHeight, fits: box.top >= 16 && box.bottom <= innerHeight - 16 };
		});
		assert.ok(geometry.clear && geometry.scrollable && geometry.fits, JSON.stringify(geometry));
		await page.mouse.click(4, 4);
		assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
		await page.setViewportSize(PAGE_OPTIONS.viewport);
		for (const mode of ['carousel', 'theater']) {
			await trigger.click();
			await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
			assert.ok(await trigger.isHidden() && await panel.isHidden());
			await page.evaluate(() => window.__vpkStory.setMode('page'));
			assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
		}
		await trigger.click();
		await page.setViewportSize({ width: 390, height: 844 });
		await trigger.waitFor({ state: 'hidden' });
		assert.ok(await panel.isHidden());
		assert.deepEqual(errors, []);
	});
});

test('Page, Slides and Video frame chapter artwork separately from its caption', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		for (const [width, height] of [[1440, 900], [390, 844]]) {
			await page.setViewportSize({ width, height });
			const surfaces = new Set();
			for (const mode of ['page', 'carousel', 'theater']) {
				await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
				const slides = mode === 'carousel';
				if (mode === 'page' && width <= 760) {
					assert.ok(await page.locator('#story-player-controls').isHidden());
					continue;
				}
				if (!slides) await page.locator('.story-timeline-ruler').hover();
				const card = page.locator(slides ? '.story-slide-thumb[aria-current="step"]' : '.story-chapter-context');
				await card.waitFor({ state: 'visible' });
				const index = Number(await card.getAttribute(slides ? 'data-story-slide-index' : 'data-story-context-index'));
				assert.equal(await card.locator('.story-slide-number').innerText(), String(index + 1).padStart(2, '0'));
				const preview = await card.evaluate(element => {
					const frame = element.querySelector('.story-state-thumb');
					const image = frame.querySelector('svg').getBoundingClientRect();
					const bounds = frame.getBoundingClientRect();
					const caption = element.querySelector('.story-context-title, .story-slide-caption').getBoundingClientRect();
					const card = element.getBoundingClientRect();
					return {
						inset: Math.min(image.left - bounds.left, image.top - bounds.top, bounds.right - image.right, bounds.bottom - image.bottom),
						gap: caption.top - bounds.bottom,
						captionInsets: [caption.left - card.left, card.right - caption.right, card.bottom - caption.bottom],
						surface: getComputedStyle(frame).backgroundColor,
						parent: getComputedStyle(element).backgroundColor,
					};
				});
				assert.ok(preview.inset >= (slides ? 4 : 8), JSON.stringify(preview));
				assert.ok(preview.gap >= 6, JSON.stringify(preview));
				if (slides) assert.deepEqual([preview.gap, ...preview.captionInsets], [6, 6, 6, 6]);
				assert.notEqual(preview.surface, preview.parent);
				surfaces.add(preview.surface);
			}
			assert.equal(surfaces.size, 1);
		}
		assert.deepEqual(errors, []);
	});
});

test('inactive mode icons use the same hover colour as Theme', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const colour = button => button.locator('svg').first().evaluate(svg => getComputedStyle(svg).color);
		const theme = page.locator('[data-vpk-theme-toggle]');
		const idle = await colour(theme);
		await theme.hover();
		await theme.evaluate(button => Promise.all(button.getAnimations().map(animation => animation.finished)));
		const hover = await colour(theme);
		assert.notEqual(idle, hover);
		for (const mode of ['carousel', 'theater', 'page']) {
			if (mode === 'page') await page.locator('button[data-story-mode="carousel"]').click();
			const button = page.locator(`button[data-story-mode="${mode}"]`);
			await button.hover();
			await page.waitForFunction(({ mode, hover }) => getComputedStyle(document.querySelector(`button[data-story-mode="${mode}"] svg`)).color === hover, { mode, hover }, { timeout: 2000 });
			assert.equal(await button.getAttribute('aria-pressed'), 'false');
		}
		assert.deepEqual(errors, []);
	});
});

test('the selected view reveals its fill from the centre, with instant keys and a reduced-motion fade', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const sample = (mode, property) => page.evaluate(({ mode, property }) => {
			const button = document.querySelector(`button[data-story-mode="${mode}"]`);
			const icon = button.querySelector('svg');
			const before = icon.getBoundingClientRect().toJSON();
			button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
			const transition = button.getAnimations({ subtree: true }).find(item =>
				item.effect.pseudoElement === '::before' && item.transitionProperty === property);
			transition.pause();
			transition.currentTime = transition.effect.getTiming().duration / 4;
			const fill = getComputedStyle(button, '::before');
			return { before, after: icon.getBoundingClientRect().toJSON(), clip: fill.clipPath, opacity: Number(fill.opacity) };
		}, { mode, property });
		const grow = await sample('carousel', 'clip-path');
		const radius = Number.parseFloat(grow.clip.slice('circle('.length));
		assert.ok(radius > 0 && radius < 50, grow.clip);
		assert.deepEqual(grow.before, grow.after);
		await page.locator('button[data-story-mode="theater"]').press('Enter');
		assert.equal(await page.locator('.story-modes').evaluate(group =>
			group.getAnimations({ subtree: true }).length), 0);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const fade = await sample('page', 'opacity');
		assert.equal(fade.clip, 'none');
		assert.ok(fade.opacity > 0 && fade.opacity < 1);
		assert.deepEqual(errors, []);
	});
});

test('the selected mode keeps a contrasting icon on solid grey through hover and press in both themes', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		for (const colorScheme of ['light', 'dark']) {
			await page.emulateMedia({ colorScheme });
			for (const mode of ['carousel', 'theater', 'page']) {
				await page.locator(`button[data-story-mode="${mode}"]`).click();
				await page.mouse.move(1, 1);
				const selected = page.locator('.story-modes [aria-pressed="true"]');
				await page.waitForFunction(mode => {
					const active = document.querySelectorAll('.story-modes [aria-pressed="true"]');
					return active.length === 1 && active[0].dataset.storyMode === mode
						&& getComputedStyle(active[0], '::before').clipPath === 'circle(50%)';
				}, mode, { timeout: 2000 });
				const checkFill = async token => {
					const colors = await selected.evaluate((button, token) => {
						const style = getComputedStyle(button);
						const rgb = name => 'rgb(' + style.getPropertyValue(name).match(/[0-9a-f]{2}/gi).map(hex => parseInt(hex, 16)).join(', ') + ')';
						return {
							fill: getComputedStyle(button, '::before').backgroundColor,
							icon: getComputedStyle(button.querySelector('svg')).color,
							expectedFill: rgb(token), expectedIcon: rgb('--neutral-on-solid'),
						};
					}, token);
					assert.equal(colors.fill, colors.expectedFill);
					assert.equal(colors.icon, colors.expectedIcon);
				};
				await checkFill('--neutral-solid');
				await selected.hover();
				await checkFill('--neutral-selected-hover');
				await page.mouse.down();
				await checkFill('--neutral-selected-pressed');
				await page.mouse.up();
			}
		}
		assert.deepEqual(errors, []);
	});
});

test('neutral previews keep the current slide and video playhead orange', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const checkPaint = async (selector, role, property = 'backgroundColor') => {
			const [paint, expected] = await page.locator(selector).first().evaluate((node, { role, property }) => {
				const style = getComputedStyle(node);
				const probe = document.createElement('span');
				probe.style.color = 'var(--' + role + ')';
				document.body.append(probe);
				const color = getComputedStyle(probe).color;
				probe.remove();
				return [style[property], color];
			}, { role, property });
			assert.ok(paint.includes(expected), `${selector} ${property} was ${paint}, expected ${role} (${expected})`);
		};
		for (const colorScheme of ['light', 'dark']) {
			await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
			await page.locator('button[data-story-mode="page"]').click();
			await page.getByRole('button', { name: 'Chapters', exact: true }).click();
			await page.mouse.move(1, 1);
			await checkPaint('#story-chapters button[aria-current="step"]', 'selected');
			const chapter = page.locator('#story-chapters button:not([aria-current])').first();
			await chapter.hover();
			await checkPaint('#story-chapters button:hover', 'ui-hover');
			await page.keyboard.press('Escape');
			await page.locator('button[data-story-mode="carousel"]').click();
			await page.mouse.move(1, 1);
			const next = page.locator('.story-slide-thumb:not([aria-current])').first();
			await next.hover();
			await page.waitForSelector('.story-slide-thumb[data-preview]:not([aria-current])', { timeout: 2000 });
			await checkPaint('.story-slide-thumb[data-preview]', 'neutral-preview');
			await checkPaint('.story-slide-thumb[aria-current]', 'selected');
			await checkPaint('.story-slide-thumb[aria-current] .story-slide-image', 'ill-accent', 'boxShadow');
			await page.locator('button[data-story-mode="theater"]').click();
			await checkPaint('[data-timeline-action="play"]', 'neutral-solid');
			await checkPaint('[data-timeline-action="play"]', 'neutral-on-solid', 'color');
			await checkPaint('.story-video-playhead', 'ill-accent');
		}
		assert.deepEqual(errors, []);
	});
});

test('desktop view modes and rail tools share the same top, right and bottom inset', { skip }, async () => {
	await withBrowser(async browser => {
		const { page } = await open(browser, `file://${FILE}`);
		for (const [width, height] of [[1440, 900], [844, 360]]) {
			await page.setViewportSize({ width, height });
			const modes = await page.locator('[aria-label="View mode"]').boundingBox();
			const tools = await page.locator('#content > .story-rail-tools').boundingBox();
			const right = width - modes.x - modes.width;
			assert.equal(right, 20);
			assert.equal(modes.y, right);
			assert.equal(width - tools.x - tools.width, right);
			assert.equal(height - tools.y - tools.height, right);
		}
	});
});

test('the theme tooltip names the current theme and System shows the devices glyph', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const theme = page.locator('[data-vpk-theme-toggle]');
		await page.waitForFunction(() => document.querySelector('[data-story-theme] [data-vpk-theme-toggle]'));
		const read = () => theme.evaluate(button => ({ choice: button.dataset.vpkThemeChoice, tip: button.closest('[data-tip]')?.dataset.tip, label: button.getAttribute('aria-label'), glyph: button.querySelector('svg').innerHTML }));
		const seen = {};
		for (let i = 0; i < 3; i++) {
			const state = await read();
			seen[state.choice] = state;
			await theme.click();
		}
		for (const [choice, tip, next] of [['system', 'System theme', 'Light theme'], ['light', 'Light theme', 'Dark theme'], ['dark', 'Dark theme', 'System theme']]) {
			assert.equal(seen[choice].tip, tip);
			assert.equal(seen[choice].label, `${tip}. Activate for ${next}.`);
		}
		assert.equal(seen.light.glyph, seen.dark.glyph, 'light and dark share the contrast glyph');
		assert.notEqual(seen.system.glyph, seen.light.glyph, 'system shows the devices glyph');
		assert.deepEqual(errors, []);
	});
});

test('the theme button keeps its Page position across Slides and Video', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const theme = page.locator('[data-vpk-theme-toggle]');
		for (const [width, height] of [[1440, 900], [900, 720], [390, 844], [320, 640]]) {
			await page.setViewportSize({ width, height });
			await page.waitForFunction(compact => Boolean(document.querySelector('.story-bar .story-rail-tools')) === compact, width <= 760);
			const anchor = await theme.boundingBox();
			assert.ok(anchor && anchor.x > width - 80 && (width <= 760 ? anchor.y < 10 : anchor.y > height - 80));
			for (const mode of ['carousel', 'theater', 'page']) {
				await page.locator(`button[data-story-mode="${mode}"]`).click();
				assert.deepEqual(await theme.boundingBox(), anchor, `${width}px in ${mode}`);
				await theme.click({ trial: true, timeout: 2000 });
				if (mode === 'page') continue;
				const neighbor = await page.locator(mode === 'carousel' ? '.story-slide-carousel' : '[data-video-action="fullscreen"]').boundingBox();
				assert.ok(neighbor && (width <= 760 ? neighbor.y >= anchor.y + anchor.height : neighbor.x + neighbor.width <= anchor.x), `${mode} overlaps the theme button at ${width}px`);
			}
		}
		assert.deepEqual(errors, []);
	});
});

test('Video fullscreen icon follows both the toggle and browser exits', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const url = `${ORIGIN}/story.html`;
		const { page, errors } = await open(browser, url, page => page.route(url, route => route.fulfill({ path: FILE })));
		await page.setViewportSize({ width: 1035, height: 800 });
		await page.evaluate(() => window.__vpkStory.setMode('theater'));
		const button = page.locator('[data-video-action="fullscreen"]');
		async function check(expanded) {
			const label = expanded ? 'Exit fullscreen' : 'Enter fullscreen';
			await page.getByRole('button', { name: label, pressed: expanded }).waitFor({ timeout: 3000 });
			assert.equal(await button.getAttribute('data-tip'), label);
			assert.equal(await button.innerText(), '');
			assert.equal(await page.evaluate(() => Boolean(document.fullscreenElement)), expanded);
			const expand = await button.boundingBox();
			for (const control of ['[data-vpk-theme-toggle]', '[data-story-doc="share"]']) {
				const box = await page.locator(control).boundingBox();
				assert.ok(box.x - (expand.x + expand.width) >= 8, `${label} needs clearance from ${control}`);
			}
			return button.locator('svg').evaluate(svg => svg.innerHTML);
		}
		const enter = await check(false);
		await button.click();
		assert.notEqual(await check(true), enter);
		await button.click();
		assert.equal(await check(false), enter);
		await button.click();
		await check(true);
		await page.evaluate(() => document.exitFullscreen());
		assert.equal(await check(false), enter);
		assert.deepEqual(errors, []);
	});
});

test('Video timeline card paints above the stage where they overlap', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		await page.evaluate(() => window.__vpkStory.setMode('theater'));
		assert.equal(await page.locator('.story-video-elapsed').count(), 0);
		assert.ok(await page.locator('.story-timeline-timestamp').first().isVisible());
		assert.match(await page.locator('#story-player-timeline').getAttribute('aria-valuetext'), /^\d+:\d+ of \d+:\d+/);
		await page.locator('.story-timeline-ruler').hover();
		const card = page.locator('.story-chapter-context');
		await card.waitFor({ state: 'visible' });
		const above = await card.evaluate(element => {
			const card = element.getBoundingClientRect();
			const stage = document.querySelector('.story-stage').getBoundingClientRect();
			const x = (Math.max(card.left, stage.left) + Math.min(card.right, stage.right)) / 2;
			const y = (Math.max(card.top, stage.top) + Math.min(card.bottom, stage.bottom)) / 2;
			return x > stage.left && y < stage.bottom && element.contains(document.elementFromPoint(x, y));
		});
		assert.ok(above, 'the overlapping portion of the card should receive pointer input');
		assert.deepEqual(errors, []);
	});
});

test('stories offer file and host actions without notes or feedback requests', { skip, timeout: 30000 }, async () => {
	await withBrowser(async browser => {
		const html = fs.readFileSync(FILE, 'utf8');
		for (const [url, actions] of [
			[`file://${FILE}`, []],
			[`${ORIGIN}/story.html`, ['share']],
			[`${ORIGIN}/api/vpk-html/${HOST_PAGE}`, ['share']],
		]) {
			const requests = [];
			const { page, errors } = await open(browser, url, page => page.route(`${ORIGIN}/**`, route => {
				requests.push(route.request().url());
				return route.fulfill({ status: 200, contentType: 'text/html', body: html });
			}));
			assert.deepEqual(await page.locator('[data-story-doc]:visible').evaluateAll(nodes => nodes.map(node => node.dataset.storyDoc).sort()), actions);
			if (actions.includes('share')) {
				await page.setViewportSize({ width: 390, height: 844 });
				const controls = await page.locator('.story-modes button, .story-rail-tools button:visible').evaluateAll(buttons => buttons.map(button => {
					const style = getComputedStyle(button);
					return [style.width, style.height, style.borderRadius];
				}));
				assert.deepEqual(controls, Array(5).fill(['44px', '44px', '50%']));
				const share = page.getByRole('button', { name: 'Share' });
				for (const mode of ['carousel', 'theater', 'page']) {
					await page.evaluate(mode => window.__vpkStory.setMode(mode), mode);
					const theme = await page.locator('[data-vpk-theme-toggle]').boundingBox();
					const box = await share.boundingBox();
					const first = await page.locator('button[data-story-mode="page"]').boundingBox();
					assert.equal(first.y, theme.y);
					assert.equal(box.y, theme.y);
					assert.equal(box.x, theme.x + theme.width + 2);
					assert.equal(first.x, 390 - box.x - box.width);
					await share.click();
					await page.getByRole('menuitem', { name: 'Download HTML' }).waitFor({ timeout: 2000 });
					assert.equal(await page.getByRole('menuitem', { name: 'Generate MP4' }).count(), 0);
					await page.keyboard.press('Escape');
					await page.mouse.move(0, 0);
				}
			}
			assert.equal(await page.locator('[data-story-notes], .speaker-notes, [data-story-doc="notes"]').count(), 0);
			assert.equal(await page.locator('[data-story-doc="publish"], [data-story-publish]').count(), 0);
			assert.deepEqual(requests, url.startsWith('file:') ? [] : [url]);
			assert.deepEqual(errors, []);
			await page.close();
		}
	});
});

test('Share downloads the Video render from another mode and strips the exporter from saved HTML', { skip, timeout: 30000 }, async t => {
	await withBrowser(async browser => {
		const html = fs.readFileSync(FILE, 'utf8').replace('data-vpk-video-export>{}', 'data-vpk-video-export>{"endpoint":"/render","token":"fixture-only"}');
		let jobs = 0;
		const server = createServer((request, response) => {
			switch (request.url) {
				case '/story.html': return response.writeHead(200, { 'Content-Type': 'text/html' }).end(html);
				case '/render':
					if (request.method === 'POST') jobs++;
					return response.end(JSON.stringify({ statusUrl: '/job' }));
				case '/job': return response.end(JSON.stringify({ status: 'complete', downloadUrl: '/movie.mp4' }));
				case '/movie.mp4': return response.writeHead(200, { 'Content-Type': 'video/mp4' }).end('fixture video');
				default: return response.writeHead(204).end();
			}
		});
		await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
		t.after(() => server.close());
		const { page, errors } = await open(browser, `http://127.0.0.1:${server.address().port}/story.html`);
		const share = page.getByRole('button', { name: 'Share' });
		await share.focus();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		const [video] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
		assert.equal(video.suggestedFilename(), 'story.mp4');
		assert.equal(fs.readFileSync(await video.path(), 'utf8'), 'fixture video');
		assert.equal(jobs, 1);
		assert.equal(await page.evaluate(() => window.__vpkStory.getState().mode), 'page');
		await page.waitForFunction(() => document.querySelector('#story-share-menu').inert);
		await share.click();
		const [copy] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Download HTML' }).click()]);
		assert.doesNotMatch(fs.readFileSync(await copy.path(), 'utf8'), /fixture-only/);
		assert.deepEqual(errors, []);
	});
});

test('Generate video is hidden and inert without an export endpoint and present with one', { skip, timeout: 60000 }, async t => {
	await withBrowser(async browser => {
		const video = page => page.evaluate(async () => {
			window.__vpkStory.setMode('theater');
			await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			const generate = document.querySelector('[data-video-action="generate"]');
			const status = document.querySelector('[data-video-status]');
			const download = document.querySelector('[data-video-download]');
			const state = element => ({ hidden: element.hidden, inert: element.inert, visible: element.checkVisibility() });
			return { generate: state(generate), status: { hidden: status.hidden, inert: status.inert }, download: state(download), enabled: !generate.disabled };
		});
		await t.test('the file as built: no endpoint, no Generate', async () => {
			const { page, errors } = await open(browser, `file://${FILE}`);
			assert.deepEqual(await video(page), {
				generate: { hidden: true, inert: true, visible: false },
				status: { hidden: true, inert: true },
				download: { hidden: true, inert: true, visible: false },
				enabled: true,
			});
			assert.deepEqual(errors, []);
			await page.close();
		});
		await t.test('a copy served with an endpoint shows Generate', async () => {
			const filled = fs.readFileSync(FILE, 'utf8').replace(/(<script type="application\/json" data-vpk-video-export>)\{\}(<\/script>)/, `$1${JSON.stringify({ endpoint: `${ORIGIN}/api/render`, token: 'stub-render-key' })}$2`);
			assert.ok(filled.includes('stub-render-key'), 'the fixture fills the island');
			const { page, errors } = await open(browser, `${ORIGIN}/preview/${SLUG}.html`, page => page.route(`${ORIGIN}/**`, route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: filled })));
			assert.deepEqual(await video(page), {
				generate: { hidden: false, inert: false, visible: true },
				status: { hidden: false, inert: false },
				download: { hidden: true, inert: true, visible: false },
				enabled: true,
			});
			assert.deepEqual(errors, []);
			await page.close();
		});
	});
});
