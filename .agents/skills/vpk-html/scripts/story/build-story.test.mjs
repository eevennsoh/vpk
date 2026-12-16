import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectStoryExplainerIssues } from '../check-html-story.mjs';
import { buildStory } from './build-story.mjs';
import { STORY_MODES, renderStoryShell } from './story-shell.mjs';
import { prepareStep, readStory } from './templates.mjs';

const hero = '<svg viewBox="0 0 120 80" role="img" aria-label="Two squares"><rect x="10" y="20" width="40" height="40" fill="currentColor"/><rect x="70" y="20" width="40" height="40" fill="none" stroke="currentColor"/></svg>';
const steps = [
	{ id: 'first', title: 'The first square', description: 'A filled square starts the story.', body: 'One shape is enough to anchor the reader.', time: 0 },
	{ id: 'second', title: 'The second square', description: 'An outlined square answers it.', body: 'The figure follows the reader’s scroll.', time: 1 },
];

test('sources render below the opening and step descriptions, including steps with code', () => {
	const href = 'https://www.loom.com/share/demo?t=179';
	const html = renderStoryShell({
		title: 'Drag a row', description: 'Overview', hero,
		sourcesHref: 'https://www.loom.com/share/demo', sourcesLabel: 'Walkthrough', sourcesDetail: '3:19',
		steps: [
			{ ...steps[0], href, source: 'Drag & drop', code: '<pre>sample</pre>' },
			{ ...steps[1], href: 'https://bitbucket.org/team/repo/src/94cc7d9cddce/list.ts', source: 'Earlier revision' },
			{ ...steps[1], id: 'repeat', href, source: 'Replay' },
		],
	});
	assert.doesNotMatch(html.split('</nav>')[0], /Sources|loom\.com|bitbucket\.org/);
	assert.match(html, /Overview[\s\S]*?<h2>Sources<\/h2>[\s\S]*?Walkthrough<\/span> <small>3:19<\/small>[\s\S]*?<\/header>/);
	assert.match(html, /<pre>sample<\/pre>[\s\S]*?<h3>Sources<\/h3>[\s\S]*?Drag &amp; drop<\/span> <small>2:59<\/small>/);
	assert.match(html, /Earlier revision<\/span> <small>94cc7d9<\/small>/);
	assert.equal(html.match(/<ul role="list"><li><a class="story-smart-link"/g)?.length, 4);
	assert.doesNotMatch(html, /story-step-play|View this moment/);
	assert.doesNotMatch(html, /\[\d+\]|Reference \d+|story-step-time/);
	assert.match(html, /class="story-step-index">01<\/span> \/ 03<\/p>/);
	const logos = [...html.matchAll(/<img [^>]*src="data:image\/svg\+xml;base64,([^"]+)"/g)];
	assert.equal(logos.length, 4);
	for (const [, data] of logos) {
		const svg = Buffer.from(data, 'base64').toString();
		assert.match(svg, /var\(--tile-color,/);
		assert.match(svg, /var\(--icon-color,/);
		assert.doesNotMatch(svg, /--ill-accent/);
	}
	assert.equal(html.split('href="' + href + '"').length - 1, 2);
	assert.doesNotMatch(renderStoryShell({ steps, hero }), /story-reference/);
});

test('sources list each cited place after the main link, naming Slack threads', () => {
	const thread = { href: 'https://team.enterprise.slack.com/archives/C1/p1', label: 'Team discussion', detail: '14 Dec 2026' };
	const html = renderStoryShell({
		title: 'Drag a row', description: 'Overview', hero, sources: [thread],
		steps: [{ ...steps[0], href: 'https://www.loom.com/share/demo?t=10', source: 'Lifting', sources: [thread] }, steps[1]],
	});
	assert.match(html, /<h2>Sources<\/h2>\s*<ul role="list"><li><a [^>]*aria-label="Slack, Team discussion, 14 Dec 2026, opens in a new tab"/);
	assert.match(html, /<h3>Sources<\/h3>\s*<ul role="list"><li>[^]*?Lifting<\/span>[^]*?<\/li><li><a [^>]*href="https:\/\/team\.enterprise\.slack\.com\/archives\/C1\/p1"/);
	assert.equal(html.match(/class="story-reference"/g)?.length, 2);
	// A Slack source carries the Slack logo, as VPK Smart Links do, not the generic link icon.
	const slack = html.match(/aria-label="Slack, Team discussion[^"]*">(<img [^>]*src="data:image\/svg\+xml;base64,([^"]+)")/);
	assert.ok(slack, 'the Slack source starts with a logo image');
	assert.match(Buffer.from(slack[2], 'base64').toString(), /fill="#e01e5a"[^]*fill="#36c5f0"[^]*fill="#2eb67d"[^]*fill="#ecb22e"/);
});

function buildTiny(options = {}) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-story-kit-'));
	const output = path.join(dir, 'tiny.html');
	return { dir, output, done: buildStory({ output, title: 'Two squares', description: 'A two-step story built from nothing.', eyebrow: 'Kit / Test', steps, hero, audit: false, ...options }) };
}

test('buildStory writes a complete offline single-file story from nothing', { timeout: 60000 }, async () => {
	const { dir, output, done } = buildTiny();
	try {
		await done;
		assert.deepEqual(fs.readdirSync(dir), ['tiny.html'], 'one file and no staging leftovers');
		const html = fs.readFileSync(output, 'utf8');
		assert.match(html, /^<!doctype html>/i);
		assert.match(html, /<body data-vpk-layout="story" data-vpk-docnav="off" data-vpk-enhancements="off">/);
		assert.deepEqual([...html.matchAll(/<button type="button" data-story-mode="([a-z]+)"/g)].map(match => match[1]), ['page', 'carousel', 'theater']);
		assert.doesNotMatch(html, /aria-label="X Threads"|class="story-thread-labels"/);
		assert.match(html, /<main id="content" tabindex="-1" data-vpk-story data-story-mode="page">/);
		assert.equal((html.match(/<main\b/g) || []).length, 1, 'one main landmark');
		for (const step of steps) assert.ok(html.includes(`<article id="${step.id}" class="story-step"`), `step ${step.id} is rendered`);
		assert.ok(html.includes('<section id="story-hero" class="story-hero" aria-label="Interactive figure">'), 'the hero slot wraps the figure');
		assert.ok(html.includes('aria-label="Two squares"'), 'the hero markup is inlined');
		// Offline: fonts are embedded, and nothing is fetched by a script, stylesheet, image or url().
		assert.match(html, /@font-face \{\n\tfont-family: "Geist";\n\tsrc: url\("data:font\/woff2;base64,/);
		assert.doesNotMatch(html, /<script\b[^>]*\ssrc=/i);
		assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"/i);
		assert.doesNotMatch(html, /<(?:img|iframe|video|audio|source)\b[^>]*\ssrc="(?!data:)/i);
		assert.doesNotMatch(html, /url\(\s*["']?(?:https?:)?\/\//i);
		assert.match(html, /<script data-vpk-story-runtime>/);
		assert.match(html, /<script data-vpk-theme-runtime>/, 'the shared theme runtime is placed by the pipeline');
		assert.doesNotMatch(html, /data-story-player-runtime/, 'no player without a player model');
		assert.doesNotMatch(html, /eu26/i, 'nothing from the first story leaks into the kit');
		assert.deepEqual(collectStoryExplainerIssues(html), []);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a player model adds the timeline, player and Video runtimes with a credential-free export island', { timeout: 60000 }, async () => {
	const player = { figure: 'squares', states: steps.map(({ id, title, time }) => ({ id, title, time })), duration: 1, playbackRate: 1, variants: [] };
	const { dir, output, done } = buildTiny({ player });
	try {
		await done;
		const html = fs.readFileSync(output, 'utf8');
		for (const marker of ['data-story-player-model', 'data-story-timeline-motion', 'data-story-timeline-runtime', 'data-story-player-runtime', 'data-vpk-video-view']) assert.ok(html.includes(`<script ${marker.startsWith('data-story-player-model') ? 'type="application/json" ' : ''}${marker}>`), marker);
		assert.ok(html.includes('<div id="story-player-controls" data-vpkh-no-lightbox></div>'), 'the controls slot defaults to the timeline mount');
		const island = html.match(/<script type="application\/json" data-vpk-video-export>([\s\S]*?)<\/script>/);
		assert.deepEqual(JSON.parse(island[1]), {});
		const model = JSON.parse(html.match(/<script type="application\/json" data-story-player-model>([\s\S]*?)<\/script>/)[1]);
		assert.equal(model.figure, 'squares');
		assert.deepEqual(Object.keys(model.timelineIcons), ['previous', 'next', 'play', 'pause', 'replay', 'fullscreen', 'exitFullscreen']);
		assert.deepEqual(collectStoryExplainerIssues(html), []);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a story build with --twitter includes X Threads between Slides and Video', { timeout: 60000 }, () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-twitter-'));
	try {
		const output = path.join(dir, 'story.html');
		const script = path.join(dir, 'build.mjs');
		const kit = new URL('./build-story.mjs', import.meta.url);
		const story = { output, title: 'Two squares', description: 'A comparison.', eyebrow: 'Test', steps, hero };
		fs.writeFileSync(script, `import { buildStory } from '${kit.href}'; await buildStory(${JSON.stringify(story)});`);
		execFileSync(process.execPath, [script, '--twitter']);
		const html = fs.readFileSync(output, 'utf8');
		assert.deepEqual([...html.matchAll(/<button type="button" data-story-mode="([a-z]+)"/g)].map(match => match[1]), STORY_MODES.map(([id]) => id));
		assert.match(html, /aria-label="X Threads"/);
		assert.match(html, /class="story-thread-labels"/);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('stories retain download without embedding publishing controls, legacy notes or a feedback panel', { timeout: 60000 }, async () => {
	const { dir, output, done } = buildTiny({ steps: [{ ...steps[0], notes: 'Pause on the filled square.' }, steps[1]] });
	try {
		await done;
		const html = fs.readFileSync(output, 'utf8');
		assert.match(html, /data-story-doc="share" aria-label="Share" aria-haspopup="menu"/);
		assert.match(html, /role="menuitem"[^>]*data-share-html>[\s\S]*?Download HTML[\s\S]*?data-share-mp4 hidden>[\s\S]*?Generate MP4/);
		assert.doesNotMatch(html, /data-story-doc="publish"|data-story-publish|publish-gist|Publish to GitHub Gist/);
		assert.match(html, /<script data-vpk-story-actions>/);
		assert.doesNotMatch(html, /Pause on the filled square|speaker-notes|data-story-notes|vpk-html:notes:|notesUrl/);
		assert.doesNotMatch(html, /fetch\(\s*['"]https?:/, 'no network dependency');
		assert.deepEqual(collectStoryExplainerIssues(html), []);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('buildStory rejects a relative output path and steps without a time', async () => {
	await assert.rejects(buildStory({ output: 'tiny.html', steps, hero }), /absolute path/);
	await assert.rejects(buildStory({ output: path.join(os.tmpdir(), 'never.html'), steps: [{ id: 'a' }], hero }), /finite time/);
});

test('offline shortcut hints retain VPK keycaps and leave code, escaped content and ordinary text alone', async () => {
	const { dir, output, done } = buildTiny({
		readingHint: 'Esc cancels.',
		steps: [{ ...steps[0], description: 'Undo with ⌘Z.', body: 'Esc & ⌘⇧Z <b>Escape</b>.', code: '<pre>Esc ⌘Z</pre>' }],
	});
	try {
		await done;
		const html = fs.readFileSync(output, 'utf8');
		const { GlobalRegistrator } = await import('@happy-dom/global-registrator');
		GlobalRegistrator.register({ settings: { disableJavaScriptEvaluation: true } });
		try {
			const doc = window.document;
			doc.body.innerHTML = html.slice(html.indexOf('<main '), html.indexOf('</main>') + 7);
			assert.equal(doc.querySelector('.story-reading-hint kbd').textContent, 'Esc');
			const keys = selector => [...doc.querySelectorAll(selector + ' [data-slot="kbd"]')].map(el => el.textContent);
			assert.deepEqual(keys('.story-step-summary [data-slot="kbd-group"]'), ['⌘', 'Z']);
			assert.deepEqual(keys('.story-step-body'), ['Esc', '⌘', '⇧', 'Z']);
			assert.equal(doc.querySelector('pre').textContent, 'Esc ⌘Z');
			assert.equal(doc.querySelector('pre kbd, .story-step-body b'), null);
			assert.match(doc.querySelector('.story-step-body p').textContent, /<b>Escape<\/b>/);
		} finally { await GlobalRegistrator.unregister(); }
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('shortcut keycaps keep their VPK dimensions and theme colors', { skip: process.env.VPK_HTML_BROWSER !== '1' }, async t => {
	const { chromium } = await import('@playwright/test');
	const { pathToFileURL } = await import('node:url');
	const { dir, output, done } = buildTiny({ steps: [{ ...steps[0], description: 'Esc cancels. ⌘Z undoes.' }] });
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	await done;
	const browser = await chromium.launch();
	t.after(() => browser.close());
	for (const colorScheme of ['light', 'dark']) {
		const page = await browser.newPage({ colorScheme, viewport: { width: 390, height: 844 } });
		await page.goto(pathToFileURL(output).href);
		await page.evaluate(() => document.fonts.ready);
		const surface = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.backgroundColor = 'var(--neutral-selected)';
			document.body.append(probe);
			return getComputedStyle(probe).backgroundColor;
		});
		assert.notEqual(surface, 'rgba(0, 0, 0, 0)');
		const caps = await page.locator('.story-step-summary [data-slot="kbd"]').evaluateAll(keys => keys.map(key => {
			const css = getComputedStyle(key);
			const { width, height } = key.getBoundingClientRect();
			return {
				width, height, radius: css.borderRadius, font: css.fontSize,
				surface: css.backgroundColor,
			};
		}));
		assert.equal(caps.length, 3);
		for (const [index, cap] of caps.entries()) {
			assert.equal(cap.height, 16);
			assert.ok(index === 0 ? cap.width > 16 : cap.width === 16);
			assert.equal(cap.radius, '4px');
			assert.equal(cap.font, '12px');
			assert.equal(cap.surface, surface);
		}
		await page.close();
	}
});

test('Smart Links keep neutral feedback and provider artwork in both themes', { skip: process.env.VPK_HTML_BROWSER !== '1' }, async t => {
	const { chromium } = await import('@playwright/test');
	const { pathToFileURL } = await import('node:url');
	const { dir, output, done } = buildTiny({ sourcesHref: 'https://www.loom.com/share/demo?t=41', sourcesLabel: 'Walkthrough' });
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	await done;
	const browser = await chromium.launch();
	t.after(() => browser.close());
	for (const colorScheme of ['light', 'dark']) {
		const page = await browser.newPage({ colorScheme, reducedMotion: 'reduce' });
		await page.goto(pathToFileURL(output).href);
		const link = page.locator('.story-smart-link');
		await link.scrollIntoViewIfNeeded();
		assert.ok(await link.locator('img').evaluate(image => image.naturalWidth > 0));
		const paint = (property, role) => page.waitForFunction(({ property, role }) => {
			const style = getComputedStyle(document.querySelector('.story-smart-link'));
			const hex = style.getPropertyValue('--neutral-' + role).trim();
			const channels = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
			return style[property] === 'rgb(' + channels.join(', ') + ')';
		}, { property, role }, { timeout: 2000 });
		await paint('backgroundColor', 'rest');
		await paint('borderColor', 'border');
		await link.hover();
		await paint('backgroundColor', 'hover');
		await paint('borderColor', 'ink');
		await page.mouse.down();
		await paint('backgroundColor', 'pressed');
		await page.mouse.move(0, 0);
		await page.mouse.up();
		await link.press('Tab');
		await page.keyboard.press('Shift+Tab');
		await paint('outlineColor', 'focus');
		assert.equal(await link.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
		await page.close();
	}
});

test('suggested steps and decisions render above Sources, each update linked to its evidence', () => {
	const slack = 'https://atlassian.slack.com/archives/C01/p1765700000';
	const html = renderStoryShell({
		title: 'Drag a row', description: 'Overview', hero,
		suggestedSteps: ['Agree whether main keeps the changes'],
		steps: [
			{ ...steps[0], href: 'https://www.loom.com/share/demo?t=41', source: 'Walkthrough',
				suggestedSteps: ['Draft the before-and-after spec', 'Press ⌘Z to check undo'],
				updates: [{ text: 'Design asked for a spec or a rollback', author: 'Sam Lee', date: '2026-12-14', href: slack }, { text: 'Spec drafted', source: 'Confluence' }, { text: 'Decision recorded', href: 'https://example.com/decision' }] },
			steps[1],
		],
	});
	assert.match(html, /<header class="story-intro">[\s\S]*?<h2>Suggested steps<\/h2>[\s\S]*?Agree whether main keeps the changes[\s\S]*?<\/header>/);
	assert.match(html, /<h3>Suggested steps<\/h3>[\s\S]*?Draft the before-and-after spec[\s\S]*?<kbd[\s\S]*?<h3>Decisions and updates<\/h3>[\s\S]*?<h3>Sources<\/h3>/);
	assert.match(html, /Sam Lee<\/span><span aria-hidden="true"> · <\/span><time datetime="2026-12-14">14 Dec 2026<\/time><span aria-hidden="true"> · <\/span><a href="https:\/\/atlassian\.slack\.com[^"]*" target="_blank" rel="noopener noreferrer" aria-label="Slack, opens in a new tab">Slack<\/a>/);
	assert.match(html, /<p class="story-update-meta">Confluence<\/p>/);
	// An unknown provider still links its evidence, named by its host.
	assert.match(html, /<a href="https:\/\/example\.com\/decision" target="_blank" rel="noopener noreferrer" aria-label="example\.com, opens in a new tab">example\.com<\/a>/);
	assert.equal(html.match(/class="story-key-points"/g).length, 3);
	assert.doesNotMatch(renderStoryShell({ steps, hero }), /story-key-points/);
});

test('key points are validated in JSON stories and buildStory modules', () => {
	assert.throws(() => prepareStep({ ...steps[0], suggestedSteps: [] }), /suggestedSteps needs a list/);
	assert.throws(() => prepareStep({ ...steps[0], updates: [{ text: 'No evidence' }] }), /needs an href, date or source/);
	assert.throws(() => prepareStep({ ...steps[0], updates: [{ text: 'x', date: '14 Dec' }] }), /ISO day/);
	assert.throws(() => prepareStep({ ...steps[0], updates: [{ text: 'x', href: 'javascript:alert(1)' }] }), /HTTP\(S\)/);
	assert.throws(() => prepareStep({ ...steps[0], updates: [{ text: 'x', source: 'Slack', when: 'today' }] }), /Unknown field/);
	assert.doesNotThrow(() => readStory({ title: 'T', description: 'D', suggestedSteps: ['Ship it'], updates: [{ text: 'Agreed', date: '2026-12-15' }], steps: [{ ...steps[0], figure: { asset: 'diagrams/flowchart.html' }, suggestedSteps: ['Check'] }] }));
});

test('known people in key points and quote credits render as VPK user tags with inline faces, once per line', () => {
	const face = 'data:image/jpeg;base64,AAAA';
	const html = renderStoryShell({
		title: 'T', description: 'D', hero, people: { 'Sam Lee': { avatar: face }, 'Ana Ruiz': {} },
		steps: [{ ...steps[0], suggestedSteps: ['Agree with Sam and Ana'], updates: [{ text: 'Sam asked for a spec', author: 'Sam Lee', date: '2026-12-14' }, { text: 'Spec drafted', author: 'Ana Ruiz', source: 'Confluence' }] }, steps[1]],
	});
	assert.match(html, /Agree with <span class="story-mention" data-slot="tag" data-type="user" title="Sam Lee" aria-label="Sam Lee"><img src="data:image\/jpeg;base64,AAAA" alt="" width="16" height="16"><span>Sam<\/span><\/span> and <span class="story-mention"[^>]*><span class="story-mention-initial" aria-hidden="true">A<\/span><span>Ana<\/span>/);
	assert.doesNotMatch(html, /Sam asked for a spec<\/p><p class="story-update-meta"><span class="story-mention"/, 'the author tagged in the line is not repeated');
	assert.match(html, /<p class="story-update-meta"><span class="story-mention" data-slot="tag" data-type="user"><span class="story-mention-initial" aria-hidden="true">A<\/span><span>Ana Ruiz<\/span><\/span>/);
	const quoted = renderStoryShell({ title: 'T', description: 'D', hero, people: { 'Sam Lee': { avatar: face } }, steps: [{ ...steps[0], quote: { text: 'Hold it.', author: 'Sam Lee', source: 'Walkthrough', href: 'https://www.loom.com/share/demo?t=41' } }, steps[1]] });
	assert.match(quoted, /<figcaption><span class="story-mention" data-slot="tag" data-type="user"><img src="data:image\/jpeg;base64,AAAA"[^>]*><span>Sam Lee<\/span><\/span><span aria-hidden="true">·<\/span><a [^>]*aria-label="Sam Lee, Walkthrough · 0:41, opens in a new tab">Walkthrough · 0:41<\/a><\/figcaption>/, 'a quote credits a known speaker with their tag, like an update');
	assert.throws(() => readStory({ title: 'T', description: 'D', people: { 'Sam Lee': { avatar: 'https://example.com/a.png' } }, steps: [{ ...steps[0], figure: { asset: 'diagrams/flowchart.html' } }] }), /inline image data URI/);
});
