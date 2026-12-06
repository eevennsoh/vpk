import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// The story kit's document actions (Notes, Export to PDF, Download, Publish to GitHub Gist) on file://, on plain http
// and under a stubbed VPK host. agent-browser drives the page; Playwright emulates print media, which agent-browser cannot.
const require = createRequire(import.meta.url);
const { spawnInGroup } = require('../../../../scripts/lib/test-process.js');
const session = `eu26-document-actions-test-${process.pid}`;
const artifact = fileURLToPath(new URL('../eu26-animation-explained.html', import.meta.url));
const hostPage = 'local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html';
const run = (...args) => execFileSync('agent-browser', ['--session', session, ...args], { encoding: 'utf8', timeout: 45000 });
const evaluate = source => JSON.parse(run('eval', '-b', Buffer.from(source).toString('base64')));
const scenario = source => evaluate(`(async () => {
	const story = window.__vpkStory;
	const root = document.querySelector('main[data-vpk-story]');
	const button = id => document.querySelector('button[data-story-doc="' + id + '"]');
	const panel = document.querySelector('[data-story-notes]');
	const dialog = document.querySelector('[data-story-publish]');
	const mine = document.querySelector('[data-story-notes-mine]');
	const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
	const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	const until = async (condition, message) => {
		const deadline = performance.now() + 4000;
		while (performance.now() < deadline) { if (condition()) return; await wait(20); }
		throw new Error(message);
	};
	${source}
})()`);
const consoleErrors = () => JSON.parse(run('console', '--json')).data.messages.filter(message => message.type === 'error').map(message => message.text);
const pageErrors = () => run('errors').trim();
const ready = () => run('wait', '--fn', 'Boolean(window.__vpkStory && window.__vpkStoryPlayer && document.querySelector("main[data-vpk-story]").dataset.storyActionsMounted)');

// A stub VPK host in its own process (agent-browser calls block this one): it serves the artifact at the VPK path,
// answers the notes and publish routes and records every API request.
const SERVER = `
const http = require('node:http'), fs = require('node:fs');
const [artifact, hostPage] = process.argv.slice(1);
let notes = 'Rehearse the drop twice.', revision = 0, mode = 'ok';
const log = [];
const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
http.createServer((req, res) => {
	const url = new URL(req.url, 'http://x');
	let body = '';
	req.on('data', chunk => { body += chunk; });
	req.on('end', () => {
		if (url.pathname === '/__log') return send(res, 200, { log, notes });
		if (url.pathname === '/__mode') { mode = url.searchParams.get('mode'); return send(res, 200, { mode }); }
		const html = () => fs.readFileSync(artifact, 'utf8');
		if (url.pathname === '/api/vpk-html/' + hostPage) return send(res, 200, html(), 'text/html; charset=utf-8');
		if (url.pathname === '/plain/eu26-animation-explained.html') return send(res, 200, html(), 'text/html; charset=utf-8');
		if (url.pathname === '/plain/filled/eu26-animation-explained.html') return send(res, 200, html().replace(/(data-vpk-video-export>)\\{\\}(<\\/script>)/, '$1{"endpoint":"/render","token":"stub-render-key"}$2'), 'text/html; charset=utf-8');
		if (url.pathname.startsWith('/api/')) log.push({ method: req.method, path: url.pathname, page: url.searchParams.get('page'), body });
		if (url.pathname === '/api/vpk-html/notes') {
			if (url.searchParams.get('page') !== hostPage) return send(res, 400, { error: 'Invalid vpk-html asset path' });
			if (req.method === 'GET') return send(res, 200, { notes, revision });
			if (req.method === 'PUT') {
				// The backend's rule: keep the highest revision and answer what is held.
				const save = JSON.parse(body);
				if (!Number.isSafeInteger(save.revision) || save.revision < 1) return send(res, 400, { error: 'revision must be a positive integer' });
				if (save.revision < revision || (save.revision === revision && save.notes !== notes)) return send(res, 200, { stored: false, notes, revision });
				notes = save.notes; revision = save.revision;
				return send(res, 200, { stored: true, notes, revision });
			}
		}
		if (url.pathname === '/api/vpk-html/publish-gist' && req.method === 'POST') {
			if (mode === 'refuse') return send(res, 422, { error: 'Publish preflight failed for ' + hostPage + ': P1 secret: OpenAI API Key at offset 42' });
			return send(res, 200, { ok: true, url: 'https://gist.github.com/stub/abc123' });
		}
		send(res, 404, { error: 'Not found' });
	});
}).listen(0, '127.0.0.1', function () { process.stdout.write(String(this.address().port) + '\\n'); });
`;

async function startHost(t) {
	const child = spawnInGroup(process.execPath, ['-e', SERVER, artifact, hostPage], { stdio: ['ignore', 'pipe', 'inherit'] }, { t });
	const port = await new Promise((resolve, reject) => {
		child.stdout.once('data', chunk => resolve(Number(String(chunk).trim())));
		child.once('exit', code => reject(new Error(`stub host exited ${code}`)));
	});
	const origin = `http://127.0.0.1:${port}`;
	return { origin, log: async () => (await fetch(`${origin}/__log`)).json(), mode: async value => fetch(`${origin}/__mode?mode=${value}`) };
}

test('document actions work on file://, plain http and a VPK host', { timeout: 240000 }, async t => {
	const host = await startHost(t);
	run('set', 'viewport', '1440', '900');
	run('set', 'media', 'light');
	try {
		await t.test('file:// shows Notes and Export to PDF, hides Download and Publish, and logs no console error', () => {
			run('open', `file://${artifact}`);
			ready();
			const result = scenario(`
				await settle();
				const controls = [...document.querySelectorAll('.story-tools button[data-story-doc]')].map(control => ({ id: control.dataset.storyDoc, name: control.getAttribute('aria-label'), tip: control.dataset.tip, hidden: control.hidden, inert: control.inert, visible: control.checkVisibility() }));
				button('notes').click(); await settle();
				const opened = !panel.hidden && button('notes').getAttribute('aria-expanded') === 'true';
				button('notes').click(); await settle();
				return { controls, opened, closed: panel.hidden && panel.inert, untipped: document.querySelectorAll('[data-tip]:not([aria-label]):not(:has([aria-label]))').length };
			`);
			assert.deepEqual(result.controls, [
				{ id: 'notes', name: 'Notes', tip: 'Notes', hidden: false, inert: false, visible: true },
				{ id: 'print', name: 'Export to PDF', tip: 'Export to PDF', hidden: false, inert: false, visible: true },
				{ id: 'download', name: 'Download HTML', tip: 'Download', hidden: true, inert: true, visible: false },
				{ id: 'publish', name: 'Publish to GitHub Gist', tip: 'Publish to Gist', hidden: true, inert: true, visible: false },
			]);
			assert.ok(result.opened && result.closed, 'Notes toggles its panel');
			assert.equal(result.untipped, 0, 'every tooltip has an accessible name');
			assert.deepEqual(consoleErrors(), []);
			assert.equal(pageErrors(), '');
		});

		await t.test('Escape closes the notes panel and returns focus to Notes; the panel never moves the figure or the reading line', () => {
			const result = scenario(`
				story.setMode('page'); story.select(2); await settle();
				const hero = document.querySelector('#story-hero'), before = hero.getBoundingClientRect(), line = story.getState().readingLine, y = scrollY;
				button('notes').click(); await settle();
				const after = hero.getBoundingClientRect();
				mine.focus();
				mine.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
				await settle();
				return { moved: Math.abs(before.top - after.top) + Math.abs(before.left - after.left) + Math.abs(before.width - after.width), line: story.getState().readingLine - line, scrolled: scrollY - y, closed: panel.hidden && panel.inert, focus: document.activeElement === button('notes'), expanded: button('notes').getAttribute('aria-expanded') };
			`);
			assert.equal(result.moved, 0);
			assert.equal(result.line, 0);
			assert.equal(result.scrolled, 0);
			assert.ok(result.closed);
			assert.ok(result.focus, 'focus returns to the Notes button');
			assert.equal(result.expanded, 'false');
		});

		await t.test('the notes panel follows the current step in Slides and shows authored notes', () => {
			const result = scenario(`
				story.setMode('carousel'); await settle();
				button('notes').click(); await settle();
				const read = () => ({ step: panel.querySelector('[data-story-notes-step]').textContent, notes: panel.querySelector('[data-story-notes-authored]').textContent, empty: panel.querySelector('[data-story-notes-authored]').hasAttribute('data-empty') });
				const frames = [];
				for (const index of [4, 5, 8]) { story.select(index); await settle(); frames.push(read()); }
				document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
				await settle(); frames.push(read());
				button('notes').click(); story.setMode('page'); await settle();
				return frames;
			`);
			assert.match(result[0].step, /^05 \/ 12 · /);
			assert.match(result[0].notes, /This is the loud moment/);
			assert.equal(result[0].empty, false);
			assert.match(result[1].step, /^06 \/ 12 · /);
			assert.equal(result[1].notes, 'No speaker notes for this step.');
			assert.equal(result[1].empty, true);
			assert.match(result[2].notes, /Slow down/);
			assert.match(result[3].step, /^10 \/ 12 · /, 'the page arrows move the notes with the slide');
		});

		await t.test('reader notes persist in localStorage on file:// without any request', () => {
			const result = scenario(`
				button('notes').click(); await settle();
				mine.value = 'Local reminder'; mine.dispatchEvent(new Event('input', { bubbles: true }));
				return { status: panel.querySelector('[data-story-notes-status]').textContent };
			`);
			assert.equal(result.status, 'Saved in this browser');
			run('reload'); ready();
			assert.equal(scenario(`return mine.value;`), 'Local reminder');
			scenario(`localStorage.clear(); return null;`);
		});

		await t.test('plain http shows Download, keeps Publish hidden and downloads the served bytes with the export island blank', async () => {
			run('open', `${host.origin}/plain/filled/eu26-animation-explained.html`);
			ready();
			const result = scenario(`
				await settle();
				const captured = [];
				const original = HTMLAnchorElement.prototype.click;
				HTMLAnchorElement.prototype.click = function () { if (this.download) captured.push({ name: this.download, href: this.href }); else original.call(this); };
				button('download').click();
				await until(() => captured.length, 'download link');
				HTMLAnchorElement.prototype.click = original;
				const text = await (await fetch(captured[0].href)).text();
				return { download: !button('download').hidden && !button('download').inert, publish: button('publish').hidden && button('publish').inert, name: captured[0].name, island: /data-vpk-video-export>\\{\\}<\\/script>/.test(text), key: text.includes('stub-render-key'), length: text.length, steps: (text.match(/<article id="/g) || []).length, live: text.includes('<figure class="story-print-still"') || text.includes('data-story-actions-mounted="true"') };
			`);
			const served = fs.readFileSync(artifact, 'utf8');
			assert.ok(result.download, 'Download is shown over http');
			assert.ok(result.publish, 'no VPK host, no Publish');
			assert.equal(result.name, 'eu26-animation-explained.html');
			assert.ok(result.island && !result.key, 'a served render key never reaches the downloaded file');
			assert.equal(result.length, served.length, 'the download is the file as served, not the live DOM');
			assert.equal(result.live, false);
			assert.equal(result.steps, 12);
			assert.deepEqual((await host.log()).log, [], 'a page outside /api/vpk-html probes no host');
			assert.deepEqual(consoleErrors(), []);
		});

		await t.test('under a VPK host, notes load, save and survive reload', async () => {
			run('open', `${host.origin}/api/vpk-html/${hostPage}`);
			ready();
			run('wait', '--fn', '!document.querySelector(\'button[data-story-doc="publish"]\').hidden');
			const loaded = scenario(`
				button('notes').click(); await settle();
				const value = mine.value;
				mine.value = 'Synced reminder'; mine.dispatchEvent(new Event('input', { bubbles: true }));
				await until(() => panel.querySelector('[data-story-notes-status]').textContent === 'Saved to VPK and this browser', 'notes saved');
				return { value, download: !button('download').hidden, publish: !button('publish').hidden && !button('publish').inert };
			`);
			assert.deepEqual(loaded, { value: 'Rehearse the drop twice.', download: true, publish: true });
			const { log, notes } = await host.log();
			assert.equal(notes, 'Synced reminder');
			assert.deepEqual(log.map(entry => `${entry.method} ${entry.path} ${entry.page}`), [`GET /api/vpk-html/notes ${hostPage}`, `PUT /api/vpk-html/notes ${hostPage}`]);
			run('reload'); ready();
			run('wait', '--fn', 'document.querySelector("[data-story-notes-mine]").value === "Synced reminder"');
			assert.equal(scenario(`return JSON.parse(localStorage.getItem('vpk-html:notes:${hostPage}'));`).synced, true);
			assert.deepEqual(consoleErrors(), []);
		});

		await t.test('Publish confirms, posts the page, shows the gist link and restores focus on Escape', async () => {
			const result = scenario(`
				button('publish').click(); await settle();
				const confirming = { open: dialog.open, focus: document.activeElement.textContent, modal: dialog.matches(':modal') };
				dialog.querySelector('[data-story-publish-confirm]').click();
				await until(() => !dialog.querySelector('[data-story-publish-result]').hidden, 'gist link');
				const shown = { url: dialog.querySelector('[data-story-publish-url]').value, status: dialog.querySelector('[data-story-publish-status]').textContent, focus: document.activeElement.id };
				return { confirming, shown };
			`);
			assert.deepEqual(result.confirming, { open: true, focus: 'Publish', modal: true });
			assert.deepEqual(result.shown, { url: 'https://gist.github.com/stub/abc123', status: 'Published a secret gist.', focus: 'story-publish-url' });
			const posts = (await host.log()).log.filter(entry => entry.path === '/api/vpk-html/publish-gist');
			assert.deepEqual(posts.map(entry => JSON.parse(entry.body)), [{ page: hostPage }]);
			// Escape on a modal dialog is a close request. agent-browser's press Escape hides the page (visibilityState turns
			// hidden and frames stop), so the test sends the same close request the key does.
			assert.deepEqual(scenario(`dialog.requestClose(); await settle(); return { open: dialog.open, focus: document.activeElement === button('publish') };`), { open: false, focus: true });
		});

		await t.test('a refused publish shows the preflight findings in place', async () => {
			await host.mode('refuse');
			const result = scenario(`
				button('publish').click(); await settle();
				dialog.querySelector('[data-story-publish-confirm]').click();
				await until(() => !dialog.querySelector('[data-story-publish-error]').hidden, 'refusal');
				const error = dialog.querySelector('[data-story-publish-error]');
				const out = { error: error.textContent, role: error.getAttribute('role'), result: dialog.querySelector('[data-story-publish-result]').hidden, retry: dialog.querySelector('[data-story-publish-confirm]').textContent };
				dialog.querySelector('[data-story-publish-cancel]').click(); await settle();
				return { ...out, open: dialog.open };
			`);
			assert.match(result.error, /^Publish preflight failed for .*: P1 secret: OpenAI API Key at offset 42$/);
			assert.equal(result.role, 'alert');
			assert.equal(result.result, true);
			assert.equal(result.retry, 'Try again');
			assert.equal(result.open, false);
			await host.mode('ok');
		});
	} finally {
		try { run('close'); } catch { /* already closed */ }
	}
});

test('print media hides every control and reads every step with a figure still', { timeout: 120000 }, async () => {
	const { chromium } = await import('@playwright/test');
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
		const errors = [];
		page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
		page.on('pageerror', error => errors.push(error.message));
		await page.goto(`file://${artifact}`);
		await page.waitForFunction(() => Boolean(window.__vpkStory && window.__vpkStoryPlayer));
		for (const mode of ['carousel', 'theater', 'lifeline', 'page']) {
			await page.evaluate(nextMode => { window.__vpkStory.setMode(nextMode); window.dispatchEvent(new Event('beforeprint')); }, mode);
			await page.emulateMedia({ media: 'print' });
			const result = await page.evaluate(() => {
				const shown = element => Boolean(element) && element.checkVisibility();
				const steps = [...document.querySelectorAll('article[data-story-step]')];
				return {
					chrome: ['.story-bar', '#story-player-controls', '.story-notes', '.story-dialog', '.story-video', '.story-stage'].filter(selector => shown(document.querySelector(selector))),
					intro: shown(document.querySelector('.story-intro h1')),
					steps: steps.length,
					readable: steps.filter(step => shown(step.querySelector('h2')) && shown(step.querySelector('.story-step-body p'))).length,
					stills: steps.filter(step => { const svg = step.querySelector('.story-print-still svg'); return shown(svg) && svg.getBoundingClientRect().width > 100 && svg.getBoundingClientRect().height > 50; }).length,
					notes: [...document.querySelectorAll('.speaker-notes')].filter(shown).length,
				};
			});
			assert.deepEqual(result, { chrome: [], intro: true, steps: 12, readable: 12, stills: 12, notes: 0 }, mode);
			await page.emulateMedia({ media: 'screen' });
			await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
		}
		assert.deepEqual(errors, []);
	} finally {
		await browser.close();
	}
});
