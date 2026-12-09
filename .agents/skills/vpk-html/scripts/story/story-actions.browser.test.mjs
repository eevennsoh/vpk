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

// A stub VPK host for the reader-note tests. Its notes route follows the backend's rule (backend/routes/vpk-html.js):
// it keeps the highest revision, refuses a PUT without a positive integer revision, and answers what it holds. Every
// PUT is recorded. `hold(n)` keeps the nth PUT from landing until its release is called; `{ answer: true }` lets it
// land and holds only its answer; `{ method: 'GET' }` holds the nth GET's answer. `fail(n)` aborts the nth PUT unlanded;
// `downUntilGet()` aborts every PUT until the next GET (a keepalive PUT sent at unload may bypass the page's routing,
// so a test cannot count on its order).
function stubHost(html, { notes = '', revision = 0 } = {}) {
	const host = { notes, revision, puts: [], gets: 0, holds: new Map(), failures: new Set(), landed: [] };
	host.hold = (order, { method = 'PUT', answer = false } = {}) => {
		let release;
		host.holds.set(`${method}:${order}`, { answer, held: new Promise(resolve => { release = resolve; }) });
		return release;
	};
	host.fail = order => host.failures.add(order);
	host.downUntilGet = () => { host.down = true; };
	host.route = async route => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.pathname === `/api/vpk-html/${HOST_PAGE}`) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
		if (url.pathname === '/api/vpk-html/notes' && url.searchParams.get('page') === HOST_PAGE) {
			if (request.method() === 'GET') {
				host.gets += 1;
				host.down = false;
				await host.holds.get(`GET:${host.gets}`)?.held;
				return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ notes: host.notes, revision: host.revision }) }).catch(() => {});
			}
			const { notes, revision } = JSON.parse(request.postData());
			const order = host.puts.push({ notes, revision });
			if (host.down || host.failures.has(order)) return route.abort().catch(() => {});
			const hold = host.holds.get(`PUT:${order}`);
			if (hold && !hold.answer) await hold.held;
			let status = 200, answer;
			if (!Number.isSafeInteger(revision) || revision < 1) { status = 400; answer = { error: 'revision must be a positive integer' }; }
			else if (revision < host.revision || (revision === host.revision && notes !== host.notes)) answer = { stored: false, notes: host.notes, revision: host.revision };
			else { host.notes = notes; host.revision = revision; answer = { stored: true, notes, revision }; }
			host.landed.push(order);
			if (hold?.answer) await hold.held;
			// The page that sent a held PUT may be gone by now; its answer then goes nowhere.
			return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(answer) }).catch(() => {});
		}
		return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"Not found"}' });
	};
	return host;
}
const until = (check, what, timeout = 10000) => new Promise((resolve, reject) => {
	const started = Date.now();
	const poll = () => (check() ? resolve() : Date.now() - started > timeout ? reject(new Error(`timed out waiting for ${what}`)) : setTimeout(poll, 10));
	poll();
});
const hostAnswered = page => page.waitForFunction(() => !document.querySelector('button[data-story-doc="publish"]').hidden);
const openHosted = async (target, host, { setup, answered = true } = {}) => {
	const opened = await open(target, `${ORIGIN}/api/vpk-html/${HOST_PAGE}`, async page => { await setup?.(page); await page.route(`${ORIGIN}/**`, host.route); });
	if (answered) await hostAnswered(opened.page);
	await opened.page.evaluate(() => document.querySelector('button[data-story-doc="notes"]').click());
	return opened;
};
const reloadHosted = async page => {
	await page.reload();
	await page.waitForFunction(() => window.__vpkStory && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted);
	await hostAnswered(page);
};
const boxText = page => page.evaluate(() => document.querySelector('[data-story-notes-mine]').value);
const settleFor = ms => new Promise(resolve => setTimeout(resolve, ms));
const typeNotes = (page, text, { blur = true } = {}) => page.evaluate(({ text, blur }) => {
	const mine = document.querySelector('[data-story-notes-mine]');
	mine.value = text;
	mine.dispatchEvent(new Event('input', { bubbles: true }));
	if (blur) mine.dispatchEvent(new Event('blur'));
}, { text, blur });
const localNotes = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), `vpk-html:notes:${HOST_PAGE}`);
// Another tab's write reaches this tab's renderer asynchronously, queued behind whatever task it is running, and a scripted
// edit can run before it lands; a test whose second tab edits on top of the first tab's entry waits until it can read it.
const seesStoredRevision = (page, revision) => page.waitForFunction(({ key, revision }) => JSON.parse(localStorage.getItem(key))?.revision === revision, { key: `vpk-html:notes:${HOST_PAGE}`, revision });
const notesStatusText = page => page.evaluate(() => document.querySelector('[data-story-notes-status]').textContent);

test('reader-note saves reach the host in order, so the server ends with the latest text', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const releaseFirst = host.hold(1);
		const { page, errors } = await openHosted(browser, host);
		await typeNotes(page, 'First draft');
		await until(() => host.puts.length === 1, 'the first PUT');
		await typeNotes(page, 'Second draft');
		// Give an unserialized second PUT time to overtake the held first one before releasing it.
		await new Promise(resolve => setTimeout(resolve, 300));
		releaseFirst();
		await page.waitForFunction(() => document.querySelector('[data-story-notes-status]').textContent === 'Saved to VPK and this browser');
		assert.equal(host.notes, 'Second draft', `the server ends with the latest text (PUTs: ${JSON.stringify(host.puts)})`);
		assert.deepEqual(host.puts.map(put => put.notes), ['First draft', 'Second draft'], 'one PUT at a time, in typing order');
		assert.ok(host.puts[1].revision > host.puts[0].revision, 'each edit takes a higher revision');
		assert.deepEqual(await localNotes(page), { text: 'Second draft', revision: host.puts[1].revision, synced: true }, 'synced only for the text the server stored');
		assert.deepEqual(errors, []);
	});
});

test('a save still in flight at reload cannot replace the text typed after it', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const releaseA = host.hold(1);
		const { page, errors } = await openHosted(browser, host);
		await typeNotes(page, 'Draft A');
		await until(() => host.puts.length === 1, 'PUT A');
		// B waits behind A within the page, so the reload's keepalive PUT is the only way it leaves.
		await typeNotes(page, 'Draft B');
		await page.reload();
		await page.waitForFunction(() => window.__vpkStory && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted && !document.querySelector('button[data-story-doc="publish"]').hidden);
		await until(() => host.notes === 'Draft B', 'the keepalive PUT to store B');
		await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.synced === true, `vpk-html:notes:${HOST_PAGE}`);
		releaseA();
		await until(() => host.landed.includes(1), 'PUT A to land');
		assert.equal(host.notes, 'Draft B', `the late save does not replace the newer one (PUTs: ${JSON.stringify(host.puts)})`);
		await page.reload();
		await page.waitForFunction(() => window.__vpkStory && document.querySelector('[data-vpk-story]')?.dataset.storyActionsMounted && !document.querySelector('button[data-story-doc="publish"]').hidden);
		assert.equal(await page.evaluate(() => document.querySelector('[data-story-notes-mine]').value), 'Draft B', 'after another reload the box shows B');
		assert.equal(host.notes, 'Draft B', 'the host holds B');
		assert.deepEqual(errors, []);
	});
});

test('the notes status never reads Saved while the box holds text the host has not acknowledged', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const releaseA = host.hold(1);
		const releaseB = host.hold(2);
		const { page, errors } = await openHosted(browser, host);
		// Record the box's text every time the status changes.
		await page.evaluate(() => {
			const status = document.querySelector('[data-story-notes-status]');
			const mine = document.querySelector('[data-story-notes-mine]');
			window.__notesLog = [];
			new MutationObserver(() => window.__notesLog.push({ status: status.textContent, box: mine.value })).observe(status, { childList: true, characterData: true, subtree: true });
		});
		await typeNotes(page, 'Draft A');
		await until(() => host.puts.length === 1, 'PUT A');
		// B is typed while A is in flight and still waits on its debounce when A is acknowledged.
		await typeNotes(page, 'Draft B', { blur: false });
		releaseA();
		await until(() => host.landed.includes(1), 'PUT A to land');
		await until(() => host.puts.length === 2, 'PUT B after its debounce');
		await new Promise(resolve => setTimeout(resolve, 100));
		assert.notEqual(await notesStatusText(page), 'Saved to VPK and this browser', 'B is not acknowledged yet');
		const beforeB = await page.evaluate(() => window.__notesLog.slice());
		assert.deepEqual(beforeB.filter(entry => entry.status === 'Saved to VPK and this browser'), [], `no Saved while the box held unacknowledged text (${JSON.stringify(beforeB)})`);
		assert.equal((await localNotes(page)).synced, false);
		releaseB();
		await page.waitForFunction(() => document.querySelector('[data-story-notes-status]').textContent === 'Saved to VPK and this browser');
		assert.deepEqual(await localNotes(page), { text: 'Draft B', revision: host.revision, synced: true });
		assert.deepEqual(errors, []);
	});
});

const statusIs = (page, text) => page.waitForFunction(text => document.querySelector('[data-story-notes-status]').textContent === text, text);
const SAVED = 'Saved to VPK and this browser';
const SUPERSEDED = 'The host has newer notes. Yours are kept in this browser only.';

test('R5d: two tabs that load with empty storage show the host’s notes and upload nothing', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'), { notes: 'O', revision: 1 });
		const context = await browser.newContext(PAGE_OPTIONS);
		// Tab A loads first with empty storage; its GET answers only after tab B's GET has written the cache.
		const releaseA = host.hold(1, { method: 'GET' });
		const a = await openHosted(context, host, { answered: false });
		const b = await openHosted(context, host);
		assert.deepEqual(await localNotes(b.page), { text: 'O', revision: 1, synced: true });
		releaseA();
		await hostAnswered(a.page);
		await settleFor(900);
		assert.deepEqual(host.puts, [], 'neither tab uploads anything');
		assert.deepEqual([host.notes, host.revision], ['O', 1]);
		assert.deepEqual([await boxText(a.page), await boxText(b.page)], ['O', 'O']);
		assert.deepEqual([...a.errors, ...b.errors], []);
	});
});

test('R3: an acknowledgement never overwrites another tab’s newer entry in storage', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const context = await browser.newContext(PAGE_OPTIONS);
		const a = await openHosted(context, host);
		const b = await openHosted(context, host);
		await typeNotes(a.page, 'A1');
		await statusIs(a.page, SAVED);
		const releaseAnswer = host.hold(2, { answer: true });
		await typeNotes(a.page, 'A');
		await until(() => host.landed.includes(2), 'A at 2 to land');
		await seesStoredRevision(b.page, 2);
		await typeNotes(b.page, 'B');
		await statusIs(b.page, SAVED);
		assert.deepEqual(host.puts.at(-1), { notes: 'B', revision: 3 }, 'tab B takes the revision above storage');
		releaseAnswer();
		await statusIs(a.page, 'Saved to VPK');
		assert.deepEqual(await localNotes(a.page), { text: 'B', revision: 3, synced: true }, 'storage still holds B at 3');
		assert.deepEqual([...a.errors, ...b.errors], []);
	});
});

test('R4: a save another tab superseded stays in its box and is not resent', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const context = await browser.newContext(PAGE_OPTIONS);
		const a = await openHosted(context, host);
		const b = await openHosted(context, host);
		await typeNotes(a.page, 'A1');
		await statusIs(a.page, SAVED);
		const releaseA = host.hold(2);
		await typeNotes(a.page, 'A');
		await until(() => host.puts.length === 2, 'PUT A at 2');
		await seesStoredRevision(b.page, 2);
		await typeNotes(b.page, 'B');
		await until(() => host.notes === 'B', 'B at 3 to be stored');
		releaseA();
		await statusIs(a.page, 'The host has newer notes. Yours are only in this box.');
		await settleFor(900);
		assert.deepEqual(host.puts.map(put => `${put.notes}@${put.revision}`), ['A1@1', 'A@2', 'B@3'], 'A is refused and not resent');
		assert.deepEqual([host.notes, host.revision], ['B', 3]);
		assert.deepEqual(await localNotes(a.page), { text: 'B', revision: 3, synced: true });
		assert.equal(await boxText(a.page), 'A', 'the superseded text stays in its box');
		assert.deepEqual([...a.errors, ...b.errors], []);
	});
});

test('R4: a superseded draft sends exactly one PUT, and the reader’s next edit is stored above the host', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const { page, errors } = await openHosted(browser, host);
		// Another browser saves after this page loaded.
		Object.assign(host, { notes: 'Other', revision: 5 });
		await typeNotes(page, 'Mine');
		await statusIs(page, SUPERSEDED);
		await page.evaluate(() => document.querySelector('[data-story-notes-mine]').dispatchEvent(new Event('blur')));
		await page.evaluate(() => document.querySelector('[data-story-notes-close]').click());
		await settleFor(900);
		assert.deepEqual(host.puts, [{ notes: 'Mine', revision: 1 }], 'one PUT, never resent');
		assert.equal(await notesStatusText(page), SUPERSEDED);
		assert.deepEqual(await localNotes(page), { text: 'Mine', revision: 1, synced: false });
		await page.evaluate(() => document.querySelector('button[data-story-doc="notes"]').click());
		await typeNotes(page, 'Mine, again');
		await statusIs(page, SAVED);
		assert.deepEqual([host.notes, host.revision], ['Mine, again', 6]);
		assert.deepEqual(errors, []);
	});
});

test('R5b: an unsynced draft above the host goes as it is, even with the host’s text, so a late lower save is refused', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'), { notes: 'O', revision: 1 });
		const { page } = await openHosted(browser, host);
		const releaseA = host.hold(1);
		await typeNotes(page, 'A');
		await until(() => host.puts.length === 1, 'PUT A at 2');
		await typeNotes(page, 'O');
		// The keepalive PUT of O at 3 fails as the page unloads; A at 2 is still held.
		host.downUntilGet();
		await reloadHosted(page);
		await until(() => host.revision === 3, 'O at 3 to be stored');
		await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.synced === true, `vpk-html:notes:${HOST_PAGE}`);
		releaseA();
		await until(() => host.landed.includes(1), 'A at 2 to land');
		assert.deepEqual([host.notes, host.revision], ['O', 3], `A is refused (PUTs: ${JSON.stringify(host.puts)})`);
		assert.deepEqual(host.puts.filter(put => put.notes === 'A'), [{ notes: 'A', revision: 2 }], 'A is never resent');
		assert.deepEqual(host.puts.at(-1), { notes: 'O', revision: 3 }, 'the load sends O at its own revision');
		await reloadHosted(page);
		assert.equal(await boxText(page), 'O');
	});
});

test('R7: a page restored from the back/forward cache sends a draft whose keepalive PUT failed', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const { page } = await openHosted(browser, host);
		host.fail(1);
		await typeNotes(page, 'Draft', { blur: false });
		await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
		await until(() => host.puts.length === 1, 'the keepalive PUT');
		await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
		await statusIs(page, SAVED);
		assert.deepEqual(host.puts, [{ notes: 'Draft', revision: 1 }, { notes: 'Draft', revision: 1 }], 'sent again as it is');
		assert.deepEqual([host.notes, host.revision], ['Draft', 1]);
	});
});

test('R8: when storage and the PUT both fail the status claims no save in this browser', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const { page } = await openHosted(browser, host, { setup: page => page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); }; }) });
		host.fail(1);
		await typeNotes(page, 'Lost');
		await until(() => host.puts.length === 1, 'the PUT');
		await page.waitForFunction(() => document.querySelector('[data-story-notes-status]').textContent.startsWith('Not saved'));
		const status = await notesStatusText(page);
		assert.match(status, /^Not saved: this browser cannot keep notes\./);
		assert.doesNotMatch(status, /Saved in this browser|and this browser/);
	});
});

test('R9: a flush with nothing to send shows the saved status', { skip, timeout: 60000 }, async () => {
	await withBrowser(async browser => {
		const host = stubHost(fs.readFileSync(FILE, 'utf8'));
		const { page, errors } = await openHosted(browser, host);
		await typeNotes(page, 'Kept');
		await statusIs(page, SAVED);
		// A stale status line, then a blur with the draft already synced: the flush says where the notes are.
		await page.evaluate(() => {
			document.querySelector('[data-story-notes-status]').textContent = 'Saving…';
			document.querySelector('[data-story-notes-mine]').dispatchEvent(new Event('blur'));
		});
		assert.equal(await notesStatusText(page), SAVED);
		assert.equal(host.puts.length, 1, 'nothing is sent');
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
