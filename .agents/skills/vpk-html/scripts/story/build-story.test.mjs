import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectStoryExplainerIssues } from '../check-html-story.mjs';
import { buildStory } from './build-story.mjs';
import { STORY_MODES } from './story-shell.mjs';

const hero = '<svg viewBox="0 0 120 80" role="img" aria-label="Two squares"><rect x="10" y="20" width="40" height="40" fill="currentColor"/><rect x="70" y="20" width="40" height="40" fill="none" stroke="currentColor"/></svg>';
const steps = [
	{ id: 'first', title: 'The first square', description: 'A filled square starts the story.', body: 'One shape is enough to anchor the reader.', time: 0 },
	{ id: 'second', title: 'The second square', description: 'An outlined square answers it.', body: 'The figure follows the reader’s scroll.', time: 1 },
];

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
		assert.deepEqual([...html.matchAll(/<button type="button" data-story-mode="([a-z]+)"/g)].map(match => match[1]), ['page', 'carousel', 'lifeline', 'theater']);
		assert.deepEqual(STORY_MODES.map(([, label]) => label), ['Page', 'Slides', 'X Threads', 'Video']);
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
		assert.deepEqual(Object.keys(model.timelineIcons), ['previous', 'next', 'play', 'pause', 'replay', 'frames']);
		assert.deepEqual(collectStoryExplainerIssues(html), []);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('every story carries its document actions, and authored notes stay out of the page', { timeout: 60000 }, async () => {
	const { dir, output, done } = buildTiny({ steps: [{ ...steps[0], notes: 'Pause on the filled square.' }, steps[1]] });
	try {
		await done;
		const html = fs.readFileSync(output, 'utf8');
		const actions = [...html.matchAll(/<button type="button" class="story-doc-action" data-story-doc="([a-z]+)" aria-label="([^"]+)" data-tip="([^"]+)"([^>]*)>/g)].map(([, id, label, tip, rest]) => ({ id, label, tip, hidden: / hidden inert/.test(rest) }));
		assert.deepEqual(actions, [
			{ id: 'notes', label: 'Notes', tip: 'Notes', hidden: false },
			{ id: 'print', label: 'Export to PDF', tip: 'Export to PDF', hidden: false },
			{ id: 'download', label: 'Download HTML', tip: 'Download', hidden: true },
			{ id: 'publish', label: 'Publish to GitHub Gist', tip: 'Publish to Gist', hidden: true },
		]);
		assert.ok(html.indexOf('data-story-doc="publish"') < html.indexOf('<div data-story-theme'), 'the actions sit before the theme toggle');
		assert.match(html, /<section id="story-notes" class="story-notes story-panel" data-story-notes aria-labelledby="story-notes-title" hidden inert>/);
		assert.match(html, /<dialog class="story-dialog story-panel" data-story-publish /);
		assert.match(html, /<script data-vpk-story-actions>/);
		assert.equal((html.match(/<aside class="speaker-notes" aria-hidden="true" hidden>/g) || []).length, 1, 'one step has notes');
		assert.ok(html.includes('<aside class="speaker-notes" aria-hidden="true" hidden>Pause on the filled square.</aside>'));
		assert.doesNotMatch(html, /fetch\(\s*['"]https?:/, 'no network dependency');
		assert.deepEqual(collectStoryExplainerIssues(html), []);
	} finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('buildStory rejects a relative output path and steps without a time', async () => {
	await assert.rejects(buildStory({ output: 'tiny.html', steps, hero }), /absolute path/);
	await assert.rejects(buildStory({ output: path.join(os.tmpdir(), 'never.html'), steps: [{ id: 'a' }], hero }), /finite time/);
	await assert.rejects(buildStory({ output: path.join(os.tmpdir(), 'never.html'), steps: [{ id: 'a', time: 0, notes: 3 }], hero }), /notes must be a string/);
});
