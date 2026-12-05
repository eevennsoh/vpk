// Document actions and the Video panel in a real browser, on the kit's example story: the Notes panel follows the
// current step however it moves (the player's seek and play included), reader-note saves reach a stubbed VPK host in
// order, and Generate video exists only in a copy whose export island names an endpoint.
// Opt-in like the other browser suites (needs Playwright Chromium and the unsandboxed shell):
//   VPK_HTML_BROWSER=1 node --test .agents/skills/vpk-html/scripts/story/story-actions.browser.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

async function open(browser, url, setup) {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
	const errors = [];
	page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
	page.on('pageerror', error => errors.push(String(error)));
	await setup?.(page);
	await page.goto(url);
	await page.waitForFunction(() => window.__vpkStory && window.__vpkStoryPlayer && window.__vpkVideoPreview && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted);
	return { page, errors };
}

const notesState = page => page.evaluate(() => ({
	index: window.__vpkStory.getState().index,
	step: document.querySelector('[data-story-notes-step]').textContent,
	count: document.querySelectorAll('[data-story-step]').length,
}));
const label = (index, count) => `${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')} · `;

test('the Notes panel follows the player’s seek() and play() across chapters in Page and Slides', { skip, timeout: 120000 }, async t => {
	await withBrowser(async browser => {
		const { page, errors } = await open(browser, `file://${FILE}`);
		const times = await page.evaluate(() => JSON.parse(document.querySelector('[data-story-player-model]').textContent).states.map(state => state.time));
		await page.evaluate(() => document.querySelector('button[data-story-doc="notes"]').click());
		for (const mode of ['page', 'carousel']) {
			await t.test(mode, async () => {
				await page.evaluate(mode => { window.__vpkStoryPlayer.pause(); window.__vpkStory.setMode(mode); }, mode);
				for (const index of [2, times.length - 1, 1]) {
					// Halfway into the chapter: a scrub lands inside a chapter, not on its first frame.
					const time = times[index] + ((times[index + 1] ?? times[index] + 2) - times[index]) / 2;
					await page.evaluate(time => window.__vpkStoryPlayer.seek(time), time);
					const sought = await notesState(page);
					assert.equal(sought.index, index, `${mode}: seek(${time}) moves the story to step ${index + 1}`);
					assert.ok(sought.step.startsWith(label(index, sought.count)), `${mode}: after seek(${time}) the panel reads ${sought.step}`);
				}
				await page.evaluate(time => window.__vpkStoryPlayer.seek(time - 0.3), times[2]);
				await page.evaluate(() => window.__vpkStoryPlayer.play());
				await page.waitForFunction(() => window.__vpkStory.getState().index === 2, null, { timeout: 5000 });
				const played = await notesState(page);
				await page.evaluate(() => window.__vpkStoryPlayer.pause());
				assert.ok(played.step.startsWith(label(2, played.count)), `${mode}: play() into step 3 moves the panel (${played.step})`);
			});
		}
		assert.deepEqual(errors, []);
	});
});

test('reader-note saves reach the host in order, so the server ends with the latest text', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const html = fs.readFileSync(FILE, 'utf8');
		const server = { notes: '', puts: [] };
		let releaseFirst;
		const firstHeld = new Promise(resolve => { releaseFirst = resolve; });
		const { page, errors } = await open(browser, `${ORIGIN}/api/vpk-html/${HOST_PAGE}`, page => page.route(`${ORIGIN}/**`, async route => {
			const request = route.request();
			const url = new URL(request.url());
			if (url.pathname === `/api/vpk-html/${HOST_PAGE}`) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
			if (url.pathname === '/api/vpk-html/notes' && url.searchParams.get('page') === HOST_PAGE) {
				if (request.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ notes: server.notes }) });
				const text = JSON.parse(request.postData()).notes;
				const order = server.puts.push(text);
				// The first save is slow: a later save must not overtake it.
				if (order === 1) await firstHeld;
				server.notes = text;
				return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
			}
			return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Not found"}' });
		}));
		await page.waitForFunction(() => !document.querySelector('button[data-story-doc="publish"]').hidden);
		const type = text => page.evaluate(text => {
			const mine = document.querySelector('[data-story-notes-mine]');
			mine.value = text;
			mine.dispatchEvent(new Event('input', { bubbles: true }));
			mine.dispatchEvent(new Event('blur'));
		}, text);
		await page.evaluate(() => document.querySelector('button[data-story-doc="notes"]').click());
		await type('First draft');
		await new Promise(resolve => { const check = () => (server.puts.length ? resolve() : setTimeout(check, 10)); check(); });
		await type('Second draft');
		// Give an unserialized second PUT time to overtake the held first one before releasing it.
		await new Promise(resolve => setTimeout(resolve, 300));
		releaseFirst();
		await page.waitForFunction(() => document.querySelector('[data-story-notes-status]').textContent === 'Saved to VPK and this browser');
		const local = await page.evaluate(page => JSON.parse(localStorage.getItem(`vpk-html:notes:${page}`)), HOST_PAGE);
		assert.equal(server.notes, 'Second draft', `the server ends with the latest text (PUTs: ${JSON.stringify(server.puts)})`);
		assert.deepEqual(server.puts, ['First draft', 'Second draft'], 'one PUT at a time, in typing order');
		assert.deepEqual(local, { text: 'Second draft', synced: true }, 'synced only for the text the server stored');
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
