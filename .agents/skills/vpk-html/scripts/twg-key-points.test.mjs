import assert from 'node:assert/strict';
import test from 'node:test';
import { chapterAt, citedLinks, slackDay } from './twg-key-points.mjs';

const loom = 'https://www.loom.com/share/0123456789abcdef0123456789abcdef';
const story = {
	sourcesHref: loom,
	steps: [
		{ id: 'lift', href: loom + '?t=24', quote: { href: loom + '?t=41' } },
		{ id: 'hover', href: 'https://bitbucket.org/team/repo/src/94cc7d9/list.ts', quote: { href: loom + '?t=138' } },
		{ id: 'undo', href: loom + '?t=179' },
	],
};

test('every cited link keeps its chapter and Loom moment', () => {
	const links = citedLinks(story);
	assert.equal(links.length, 6);
	assert.deepEqual(links[0], { href: loom, step: null, loom: '0123456789abcdef0123456789abcdef', seconds: null });
	assert.deepEqual(links.filter(link => link.seconds !== null).map(link => [link.step, link.seconds]), [['lift', 24], ['lift', 41], ['hover', 138], ['undo', 179]]);
});

test('a Loom comment goes to the chapter citing the nearest moment, else the opening', () => {
	const links = citedLinks(story);
	const id = '0123456789abcdef0123456789abcdef';
	assert.equal(chapterAt(links, id, 106), 'hover');
	assert.equal(chapterAt(links, id, 60), 'lift');
	assert.equal(chapterAt(links, id, 175), 'undo');
	assert.equal(chapterAt(links, 'other', 106), null);
	assert.equal(chapterAt(links, id, undefined), null);
});

test('a Slack permalink dates its post', () => {
	assert.equal(slackDay('https://example.slack.com/archives/C000/p1797222484452569?thread_ts=1797205608.841919'), new Date(1797222484000).toLocaleDateString('en-CA'));
	assert.equal(slackDay('https://example.com/no-time'), undefined);
});
