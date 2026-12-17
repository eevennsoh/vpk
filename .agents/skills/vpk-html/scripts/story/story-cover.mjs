// The story cover: the Butter story's opening as a kit option. buildStory({ cover }) sets the kicker over a rule, an
// optional label chip, the title, one tile per opening chapter (a still of its figure), the deck and a ruled chapter
// index grouped like a story cover: "1. Group" headings over a dotted rule, the title left and its number right.
import { galleryBack } from '../gallery-kicker.mjs';

const escape = value => String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

// `cover` is `true` or `{ label?, back?, groups?: [{ title, from }] }`: each group starts at the step whose id is `from`,
// the first at the first step. Without groups the index is one group, Chapters. `back` is a URL for the round back button
// beside the label chip, as on the gallery's pages; a gallery example passes the index's path.
export function storyCoverModel(steps, cover) {
	const options = cover === true ? {} : cover;
	if (!options || typeof options !== 'object') throw new Error('buildStory: cover is true or { label?, back?, groups? }');
	if (options.back !== undefined && (typeof options.back !== 'string' || !options.back)) throw new Error('buildStory: cover.back is the URL the back button opens');
	const groups = options.groups ?? [{ title: 'Chapters', from: steps[0].id }];
	const starts = groups.map(group => {
		const index = steps.findIndex(step => step.id === group.from);
		if (!group.title || index < 0) throw new Error(`buildStory: cover group ${JSON.stringify(group)} needs a title and a step id in from`);
		return index;
	});
	if (starts[0] !== 0 || starts.some((start, g) => g && start <= starts[g - 1])) throw new Error('buildStory: cover groups start at the first step and follow the step order');
	const tiles = Math.min(4, steps.length);
	const markup = `<div class="story-cover-overview">
<div class="story-cover-grid" aria-hidden="true">${Array.from({ length: tiles }, (_, i) => `<div class="story-cover-tile"><span class="story-state-thumb story-cover-picture" data-cover-tile="${i}"></span></div>`).join('')}</div>
<nav class="story-cover-index" aria-label="Chapters">${groups.map((group, g) => {
		const from = starts[g];
		const to = starts[g + 1] ?? steps.length;
		return `<section class="story-cover-group" aria-labelledby="story-cover-group-${g}"><h2 id="story-cover-group-${g}">${g + 1}. <span class="story-cover-group-label">${escape(group.title)}</span></h2>${steps.slice(from, to).map((step, j) =>
			`<a class="story-cover-link" href="#${escape(step.id)}" data-cover-index="${from + j}"><span class="story-cover-title">${escape(step.title)}</span><span class="story-cover-folio">${g + 1}.${j + 1}</span></a>`).join('')}</section>`;
	}).join('')}</nav></div>`;
	return { markup, ...(options.label ? { label: options.label } : {}), ...(options.back ? { back: galleryBack(escape(options.back)) } : {}) };
}
