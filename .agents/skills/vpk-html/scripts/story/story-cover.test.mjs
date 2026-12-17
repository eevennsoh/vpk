import assert from 'node:assert/strict';
import test from 'node:test';
import { storyCoverModel } from './story-cover.mjs';

const steps = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, title: `Step ${id}` }));

test('the story cover groups its chapter index from each group’s first step and numbers rows within the group', () => {
	const { markup } = storyCoverModel(steps, { groups: [{ title: 'First', from: 'a' }, { title: 'Second', from: 'd' }] });
	assert.deepEqual([...markup.matchAll(/<h2[^>]*>([^<]+)<span[^>]*>([^<]+)</g)].map(match => match[1] + match[2]), ['1. First', '2. Second']);
	assert.deepEqual([...markup.matchAll(/data-cover-index="(\d)"><span class="story-cover-title">[^<]+<\/span><span class="story-cover-folio">([^<]+)</g)].map(match => match.slice(1).join(' ')), ['0 1.1', '1 1.2', '2 1.3', '3 2.1', '4 2.2']);
	assert.equal([...markup.matchAll(/data-cover-tile=/g)].length, 4, 'four tiles at most');
});

test('the story cover defaults to one Chapters group and rejects groups out of step order', () => {
	assert.match(storyCoverModel(steps, true).markup, /1\. <span class="story-cover-group-label">Chapters</);
	assert.equal(storyCoverModel(steps, { label: 'Chip' }).label, 'Chip');
	assert.throws(() => storyCoverModel(steps, { groups: [{ title: 'Late', from: 'b' }] }), /first step/);
	assert.throws(() => storyCoverModel(steps, { groups: [{ title: 'A', from: 'a' }, { title: 'Missing', from: 'z' }] }), /step id/);
});
