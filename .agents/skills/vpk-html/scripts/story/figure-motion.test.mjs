import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStepFigures } from './story-figures.mjs';
import { readStory } from './templates.mjs';
import { createFigurePose } from './figure-pose.mjs';
import { story as page } from '../../assets/examples/page-read-path/content.mjs';
import { story as support } from '../../assets/examples/support-automation-review/content.mjs';

const rect = (w, id = 'mark') => '<svg viewBox="0 0 100 80" aria-label="Box"><rect id="' + id + '" x="10" y="12" rx="3" width="' + w + '" height="16" fill="var(--paper)" stroke="var(--ill-edge)"/><text x="12" y="20">Node</text></svg>';
const carry = { key: 'subject', from: 'rect', to: 'rect', labels: true };
const build = (motion, figure = { svg: rect(78) }) => buildStepFigures([
	{ id: 'a', time: 0, title: 'A', figure: rect(19) },
	{ id: 'b', time: 4, title: 'B', figure, motion },
]);

test('a box stays rectangular as the same corners widen', () => {
	const { model } = build({ carry: [carry] });
	const pose = createFigurePose(model);
	const { carry: [move] } = model.motions[1];
	const at = move.a.points.length - 14;
	assert.equal(move.a.points[at + 1], move.b.points[at + 1]);
	assert.equal(move.a.labels.length, 1);
	assert.equal(move.b.labels.length, 1);
	assert.equal(pose.path(move, .5), pose.path(move, 1 - .5));
	const numbers = pose.path(move, .5).match(/-?[\d.]+/g).map(Number);
	assert.equal(numbers.length, 56);
	assert.equal(numbers[13], numbers[15], 'the top edge stays flat between the corresponding rounded corners');
});

test('motion binds before playback and reports broken or ambiguous recipes', () => {
	assert.throws(() => build({ carry: [{ ...carry, from: '.missing' }] }), /b\.motion:.*one carried mark/);
	assert.throws(() => build({ carry: [{ ...carry, at: [.6, .2] }] }), /at needs increasing/);
	assert.throws(() => build({ carry: [carry], exit: [{ select: 'rect', at: [0, .2] }] }), /overlapping motion tracks/);
	assert.throws(() => build({ carry: [carry, carry] }), /unique key/);
	assert.throws(() => build({ start: 1, carry: [carry] }), /start must be/);
	assert.throws(() => build({ carry: [carry] }, { svg: rect(78), compact: { Wrong: false } }), /no matching label/);
	assert.throws(() => build({ carry: [carry] }, '<svg viewBox="0 0 100 80"><rect transform="translate(2 2)" width="40" height="40"/></svg>'), /without nested transforms/);
});

test('carried strokes use stage units on each side of the move', () => {
	const svg = (view, width) => rect(19).replace('0 0 100 80', view).replace('stroke="var(--ill-edge)"', 'stroke="var(--ill-edge)" stroke-width="' + width + '"');
	const { model } = buildStepFigures([
		{ id: 'a', time: 0, figure: svg('0 0 100 80', '2') },
		{ id: 'b', time: 4, figure: svg('0 0 400 400', '10%'), motion: { carry: [carry] } },
		{ id: 'c', time: 8, figure: svg('0 0 400 250', 'var(--stroke-focus)'), motion: { carry: [carry] } },
	]);
	const [ab, bc] = model.motions.slice(1).map(move => move.carry[0]);
	assert.equal(ab.a.width, '12.5px');
	assert.equal(ab.b.width, '50px');
	assert.equal(bc.a.width, ab.b.width);
	assert.equal(bc.b.width, 'calc((var(--stroke-focus)) * 2)');
});

test('JSON accepts a motion recipe alongside a standard chart template', () => {
	const source = readStory({ title: 'Run counts', description: 'Two compatible series.', steps: [
		{ title: 'Before', description: 'Before rollout.', body: 'Two runs.', figure: { unit: 'Runs', values: [['A', 2]] } },
		{ title: 'After', description: 'After rollout.', body: 'Four runs.', figure: { unit: 'Runs', values: [['A', 4]] }, motion: { carry: [{ key: 'baseline', from: '[data-vpk-axis]', to: '[data-vpk-axis]' }] } },
	] });
	assert.equal(source.steps[1].motion.carry[0].key, 'baseline');
});

for (const story of [page, support]) {
	test(story.title + ' has a deterministic pose across the full timeline', () => {
		const { model } = buildStepFigures(story.steps);
		const pose = createFigurePose(model);
		const inspect = t => {
			const frame = pose.frame(t);
			const tracks = model.motions[frame.next]?.carry ?? [];
			const paths = tracks.map(track => pose.path(track, pose.phase(frame.progress, track.start, track.end)));
			for (const d of paths) assert.doesNotMatch(d, /NaN|Infinity|undefined/);
			return { frame, paths };
		};
		const samples = Array.from({ length: 1 + model.times.at(-1) * 40 }, (_, i) => i / 40);
		const forward = samples.map(inspect);
		assert.deepEqual(samples.slice().reverse().map(inspect).reverse(), forward);
		assert.equal(model.motions.slice(1).filter(Boolean).length, story.steps.length - 1);
		for (const [i, t] of model.times.entries()) {
			assert.deepEqual(pose.frame(t), { figure: model.figures[i] });
			assert.deepEqual(pose.frame(t + .2, true), { figure: model.figures[i] });
			if (!i) continue;
			const middle = t - .8;
			assert.equal(pose.travel(middle, i - 1).from, middle);
			assert.equal(pose.travel(middle, i).from, middle);
		}
		assert.equal(pose.travel(model.times[0], model.times.length - 1), null);
	});
}
