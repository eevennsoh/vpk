import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { spawnInGroup } = require('../../../../scripts/lib/test-process.js');
const session = `eu26-document-actions-test-${process.pid}`;
const artifact = fileURLToPath(new URL('../eu26-animation-explained.html', import.meta.url));
const hostPage = 'local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html';
const run = (...args) => execFileSync('agent-browser', ['--session', session, ...args], { encoding: 'utf8', timeout: 45000 });
const evaluate = source => JSON.parse(run('eval', '-b', Buffer.from(source).toString('base64')));
const ready = () => run('wait', '--fn', 'Boolean(window.__vpkStoryPlayer && document.querySelector("[data-vpk-story]")?.dataset.storyActionsMounted)');
const forbidden = '[data-story-notes], [data-story-publish], [data-story-doc="notes"], [data-story-doc="print"], [data-story-doc="publish"]';
const SERVER = `
const http = require('node:http'), fs = require('node:fs');
const [artifact, hostPage] = process.argv.slice(1), log = [];
http.createServer((req, res) => {
	const url = new URL(req.url, 'http://x');
	if (url.pathname === '/__log') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(log)); }
	if (url.pathname === '/api/vpk-html/' + hostPage || url.pathname === '/plain/eu26-animation-explained.html') {
		const html = fs.readFileSync(artifact, 'utf8').replace(/(data-vpk-video-export>)\\{\\}(<\\/script>)/, '$1{"endpoint":"/render","token":"stub-render-key"}$2');
		res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(html);
	}
	if (url.pathname.startsWith('/api/') || url.pathname === '/render') log.push(req.method + ' ' + url.pathname);
	res.writeHead(404); res.end();
}).listen(0, '127.0.0.1', function () { process.stdout.write(String(this.address().port) + '\\n'); });
`;

test('Share saves the served HTML without exposing retired controls or probing a host', { timeout: 90000 }, async t => {
	const child = spawnInGroup(process.execPath, ['-e', SERVER, artifact, hostPage], { stdio: ['ignore', 'pipe', 'inherit'] }, { t });
	const port = await new Promise((resolve, reject) => {
		child.stdout.once('data', chunk => resolve(Number(String(chunk).trim())));
		child.once('exit', code => reject(new Error('stub host exited ' + code)));
	});
	const origin = 'http://127.0.0.1:' + port;
	run('set', 'viewport', '1440', '900');
	run('set', 'media', 'light');
	try {
		await t.test('a local file omits unavailable Share actions and leaves saved reader notes untouched', () => {
			run('open', 'file://' + artifact); ready();
			evaluate('localStorage.setItem("vpk-html:notes:preserved-test", "Saved reader note"); true');
			run('reload'); ready();
			const result = evaluate(`({
				modes: [...document.querySelectorAll('.story-bar button[data-story-mode]')].map(button => button.dataset.storyMode),
				retired: document.querySelectorAll('${forbidden}').length,
				shareHidden: document.querySelector('.story-share').hidden && document.querySelector('.story-share').inert,
				saved: localStorage.getItem('vpk-html:notes:preserved-test')
			})`);
			assert.deepEqual(result, { modes: ['page', 'carousel', 'theater'], retired: 0, shareHidden: true, saved: 'Saved reader note' });
		});

		for (const route of ['/plain/eu26-animation-explained.html', '/api/vpk-html/' + hostPage]) {
			await t.test(route + ' exposes Share and downloads source bytes with the render capability removed', () => {
				run('open', origin + route); ready();
				run('focus', '[data-story-doc="share"]');
				run('press', 'ArrowDown');
				assert.equal(evaluate('document.querySelector("#story-share-menu").contains(document.activeElement)'), true);
				run('press', 'Escape');
				assert.equal(evaluate('document.activeElement === document.querySelector("[data-story-doc=share]") && document.querySelector("#story-share-menu").inert'), true);
				const result = evaluate(`(async () => {
					const captured = [], original = HTMLAnchorElement.prototype.click;
					HTMLAnchorElement.prototype.click = function () { if (this.download) captured.push({ name: this.download, href: this.href }); else original.call(this); };
					try {
						document.querySelector('[data-share-html]').click();
						const deadline = performance.now() + 4000;
						while (!captured.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
						const text = await (await fetch(captured[0].href)).text();
						return {
							retired: document.querySelectorAll('${forbidden}').length,
							visible: !document.querySelector('.story-share').hidden,
							html: !document.querySelector('[data-share-html]').hidden,
							mp4: !document.querySelector('[data-share-mp4]').hidden,
							name: captured[0].name,
							island: /data-vpk-video-export>\\{\\}<\\/script>/.test(text),
							key: text.includes('stub-render-key'),
							length: text.length,
							steps: (text.match(/<article id="/g) || []).length,
							live: text.includes('<figure class="story-print-still"') || text.includes('data-story-actions-mounted="true"')
						};
					} finally { HTMLAnchorElement.prototype.click = original; }
				})()`);
				assert.deepEqual(result, {
					retired: 0, visible: true, html: true, mp4: true, name: 'eu26-animation-explained.html',
					island: true, key: false, length: fs.readFileSync(artifact, 'utf8').length, steps: 12, live: false
				});
				assert.equal(run('errors').trim(), '');
				assert.deepEqual(JSON.parse(run('console', '--json')).data.messages.filter(message => message.type === 'error').map(message => message.text), []);
			});
		}
		assert.deepEqual(await (await fetch(origin + '/__log')).json(), [], 'reading, opening Share and downloading make no host, notes, publishing or render request');
	} finally { run('close'); }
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
		for (const mode of ['carousel', 'theater', 'page']) {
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
