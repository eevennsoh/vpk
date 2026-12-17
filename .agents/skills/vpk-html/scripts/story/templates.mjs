import { codeBlock } from '../code/highlight.mjs';
import { valueChart } from './template-chart.mjs';

// Each starter is input for the ordinary story builder. Nothing in this catalogue
// is mixed into a reader’s content at build time.
export const templates = [
	{
		id: 'comparison', name: 'Before and after',
		use: 'Compare the same measure twice. The circle marks the starting value and the square marks the result.',
		fields: 'figure.values → [label, before, after] · unit · optional focus',
		match: ({ figure }) => figure?.values?.[0]?.length === 3,
		title: 'Where did packing get faster?',
		description: 'Compare time per parcel before and after a change to the packing station.',
		step: {
			title: 'Packing time fell by half',
			description: 'Packing a parcel took 18 seconds in the new setup, down from 36.',
			body: 'Read each row from the circle to the square. Packing saved 18 seconds. The time spent weighing a parcel stayed the same.',
			figure: { unit: 'Seconds per parcel', values: [['Scan', 16, 12], ['Weigh', 8, 8], ['Pack', 36, 18], ['Label', 22, 14]], focus: 'Pack' },
		},
	},
	{
		id: 'bars', name: 'Category values',
		use: 'Compare categories on one scale. Name the unit and choose a focal row only when it supports the claim.',
		fields: 'figure.values → [label, value] · unit · optional focus',
		match: ({ figure }) => figure?.values !== undefined,
		title: 'What did the morning shift pack?',
		description: 'A count of parcels by packaging type.',
		step: {
			title: 'Most orders fit in a mailer',
			description: 'The team packed 68 of 100 orders in mailers.',
			body: 'Small boxes accounted for 21 orders. Only 11 needed a large box. Every bar starts at zero.',
			figure: { unit: 'Orders', values: [['Mailer', 68], ['Small box', 21], ['Large box', 11]], focus: 'Mailer' },
		},
	},
	{
		id: 'decision', name: 'Decision',
		use: 'Trace one question to two outcomes. Keep the four labels short enough to fit their nodes.',
		fields: 'figure.decision → input · question · yes · no',
		match: ({ figure }) => figure?.decision !== undefined,
		title: 'Which tray takes this parcel?',
		description: 'One scan determines which collection a parcel joins.',
		step: {
			title: 'Priority orders go to the express tray',
			description: 'The scanner reads the service level from the parcel label.',
			body: 'Follow Yes to the express tray. Every other parcel takes the standard route. Both paths finish at collection.',
			figure: { decision: { input: 'Scan parcel', question: 'Priority?', yes: 'Express tray', no: 'Standard tray' } },
		},
	},
	{
		id: 'illustration', name: 'Illustration',
		use: 'Show parts, layers or spatial relationships. Pick a library drawing whose labels match the subject.',
		fields: 'figure.asset → illustrations/… · label',
		match: ({ figure }) => figure?.asset?.startsWith('illustrations/'),
		title: 'What belongs in the sorting tray?',
		description: 'A guide to the objects at a packing station.',
		step: {
			title: 'One parcel needs an earlier collection',
			description: 'The orange parcel has priority over the two unmarked parcels.',
			body: 'Find the urgent parcel first. The large and small parcels share the tray with a roll of tape.',
			figure: { asset: 'illustrations/iso-parcel-tray.html', label: 'Sorting tray with an urgent parcel, two standard parcels and tape' },
		},
	},
	{
		id: 'diagram', name: 'System diagram',
		use: 'Explain a system with an existing drawing. Check every label and relationship against the source.',
		fields: 'figure.asset → diagrams/… · label',
		match: ({ figure }) => figure?.asset?.startsWith('diagrams/'),
		title: 'What happens to a request?',
		description: 'Follow a request through five layers of an application.',
		step: {
			title: 'Business rules sit above data access',
			description: 'The application validates the request before reading stored data.',
			body: 'Read down the stack from presentation to infrastructure. The response follows the return arrow back up to the view.',
			figure: { asset: 'diagrams/layer-stack.html', label: 'Five application layers with business logic between presentation and data access' },
		},
	},
	{
		id: 'code', name: 'Code excerpt',
		use: 'Show the implementation behind a step. Add an excerpt to any figure and mark the lines that matter.',
		fields: 'excerpt → code · lang · file · optional start and mark',
		title: 'When can a draft go live?',
		description: 'A small state machine separates editing from publishing.',
		step: {
			title: 'Submit starts publication',
			description: 'The editor enters the processing state when the author submits a draft.',
			body: 'The draft goes live only after processing completes. Until then, the editor still has a pending change.',
			figure: { asset: 'diagrams/state-machine.html', label: 'A draft moves from idle to active, processing and done' },
			excerpt: { file: 'editor.ts', lang: 'ts', code: 'if (event === "submit") {\n\treturn "processing"\n}', mark: [2] },
		},
	},
];

export function templateStory(id) {
	const template = templates.find(item => item.id === id);
	if (!template) throw new Error(`Unknown template ${id}. Choose ${templates.map(item => item.id).join(', ')}.`);
	return { eyebrow: 'Illustrative example', title: template.title, description: template.description, steps: [structuredClone(template.step)] };
}

export function templateForStep(step) {
	if (step.excerpt !== undefined) return 'code';
	return templates.find(template => template.match?.(step))?.id ?? (step.figure === undefined ? 'continue' : 'drawing');
}

function fields(value, names, path) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} must be an object`);
	for (const name of Object.keys(value)) if (!names.includes(name)) throw new Error(`Unknown field ${path}.${name}`);
}

function text(value, path) {
	if (typeof value !== 'string' || !value.trim()) throw new Error(`${path} needs text`);
	return value;
}

function link(href, path) {
	if (href !== undefined && !['https:', 'http:'].includes(URL.parse(text(href, path))?.protocol)) throw new Error(`${path} must be an HTTP(S) link`);
}

const branches = { input: 'Describe input', question: 'Decision', yes: 'Path taken', no: 'Alt path' };
function decisionFigure(decision, label) {
	fields(decision, Object.keys(branches), 'figure.decision');
	const replace = {};
	for (const [key, slot] of Object.entries(branches)) {
		const value = text(decision[key], 'figure.decision.' + key);
		const escaped = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
		// replace in the asset writes both text and quoted SVG attributes.
		replace['{{' + slot + '}}'] = escaped.replaceAll('$', '$$$$');
	}
	return { asset: 'diagrams/flowchart.html', replace, label };
}

function compileFigure(figure, title) {
	if (!figure || typeof figure !== 'object') return figure;
	const label = figure.label ?? title;
	const kind = templateForStep({ figure });
	if (kind === 'comparison' || kind === 'bars') {
		fields(figure, ['values', 'focus', 'unit', 'label', 'compact'], 'figure');
		return { label, compact: figure.compact, svg: valueChart({ ...figure, label }) };
	}
	if (kind === 'decision') {
		fields(figure, ['decision', 'label', 'compact'], 'figure');
		return { ...decisionFigure(figure.decision, label), compact: figure.compact };
	}
	return figure;
}

// Suggested steps are short imperatives; each decision or update names its evidence by link, date or source.
export function checkKeyPoints({ suggestedSteps, updates }, path) {
	if (suggestedSteps !== undefined) {
		if (!Array.isArray(suggestedSteps) || !suggestedSteps.length) throw new Error(`${path}suggestedSteps needs a list of steps`);
		suggestedSteps.forEach((step, i) => text(step, `${path}suggestedSteps[${i}]`));
	}
	if (updates !== undefined) {
		if (!Array.isArray(updates) || !updates.length) throw new Error(`${path}updates needs a list of updates`);
		updates.forEach((update, i) => {
			const at = `${path}updates[${i}]`;
			fields(update, ['text', 'author', 'date', 'source', 'href'], at);
			text(update.text, at + '.text');
			link(update.href, at + '.href');
			for (const key of ['author', 'source']) if (update[key] !== undefined) text(update[key], `${at}.${key}`);
			if (update.date !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(update.date) || Number.isNaN(Date.parse(update.date)))) throw new Error(`${at}.date must be an ISO day such as 2026-12-14`);
			if (update.href === undefined && update.date === undefined && update.source === undefined) throw new Error(`${at} needs an href, date or source`);
		});
	}
}

// Avatars must be inline images so the story stays one offline file.
export function checkPeople(people) {
	if (people === undefined) return;
	if (!people || typeof people !== 'object' || Array.isArray(people)) throw new Error('story.people must be an object');
	for (const [name, person] of Object.entries(people)) {
		text(name, 'story.people name');
		fields(person, ['avatar', 'accountId'], `story.people.${name}`);
		if (person.avatar !== undefined && !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(person.avatar)) throw new Error(`story.people.${name}.avatar must be an inline image data URI`);
	}
}

export function prepareStep(step) {
	const { excerpt, ...result } = step;
	checkKeyPoints(step, '');
	if (step.quote !== undefined) {
		const { quote } = step;
		fields(quote, ['text', 'author', 'href', 'source'], 'quote');
		text(quote.text, 'quote.text');
		text(quote.author, 'quote.author');
		link(quote.href, 'quote.href');
		if (quote.source !== undefined) text(quote.source, 'quote.source');
	}
	if (step.figure !== undefined) result.figure = compileFigure(step.figure, step.title);
	if (excerpt !== undefined) {
		if (step.code !== undefined) throw new Error('Use either excerpt or code in a step');
		fields(excerpt, ['code', 'lang', 'file', 'href', 'start', 'mark', 'caption'], 'excerpt');
		text(excerpt.code, 'excerpt.code');
		link(excerpt.href, 'excerpt.href');
		for (const key of ['lang', 'file', 'caption']) if (excerpt[key] !== undefined) text(excerpt[key], 'excerpt.' + key);
		const line = n => Number.isSafeInteger(n) && n >= 1;
		if (excerpt.start !== undefined && !line(excerpt.start)) throw new Error('excerpt.start needs a positive line number');
		if (excerpt.mark !== undefined && (!Array.isArray(excerpt.mark) || !excerpt.mark.every(line))) throw new Error('excerpt.mark needs a list of positive line numbers');
		result.code = codeBlock(excerpt);
	}
	return result;
}

// Plain data is the quick authoring path. Custom SVG, CSS and scripts stay in
// trusted buildStory modules. Use explicit times throughout or derive all of them.
export function readStory(input) {
	fields(input, ['title', 'description', 'eyebrow', 'steps', 'sourcesHref', 'sourcesLabel', 'sourcesDetail', 'suggestedSteps', 'updates', 'people', 'readingHint', 'lang', 'keywords', 'heroLabel', 'skipLabel'], 'story');
	text(input.title, 'story.title');
	text(input.description, 'story.description');
	checkKeyPoints(input, 'story.');
	checkPeople(input.people);
	link(input.sourcesHref, 'story.sourcesHref');
	for (const key of ['eyebrow', 'sourcesLabel', 'sourcesDetail', 'readingHint', 'lang', 'keywords', 'heroLabel', 'skipLabel']) {
		if (input[key] !== undefined) text(input[key], 'story.' + key);
	}
	if (!Array.isArray(input.steps) || !input.steps.length) throw new Error('story.steps needs at least one chapter');
	const authored = input.steps.some(step => step?.time !== undefined);
	const ids = new Set();
	const steps = input.steps.map((step, i) => {
		const at = `steps[${i}]`;
		fields(step, ['id', 'time', 'title', 'description', 'body', 'quote', 'figure', 'motion', 'excerpt', 'href', 'source', 'sourceDetail', 'suggestedSteps', 'updates'], at);
		for (const key of ['title', 'description', 'body']) text(step[key], at + '.' + key);
		link(step.href, at + '.href');
		for (const key of ['source', 'sourceDetail']) if (step[key] !== undefined) text(step[key], at + '.' + key);
		const id = step.id ?? 'step-' + (i + 1);
		if (typeof id !== 'string' || !/^[a-z][\w-]*$/i.test(id) || ids.has(id) || ids.has(id + '-heading')) throw new Error(at + '.id needs a unique fragment starting with a letter');
		ids.add(id);
		ids.add(id + '-heading');
		const time = authored ? step.time : i * 4;
		if (!Number.isFinite(time) || time < 0 || (authored && i > 0 && time <= input.steps[i - 1].time)) throw new Error(at + '.time must be finite and increasing. Set all times or omit them all.');
		if (step.figure === undefined && i === 0) throw new Error('The first step needs a figure');
		if (step.figure !== undefined) {
			fields(step.figure, ['asset', 'label', 'values', 'unit', 'focus', 'decision', 'compact'], at + '.figure');
			if (step.figure.label !== undefined) text(step.figure.label, at + '.figure.label');
			if (step.figure.asset !== undefined) {
				fields(step.figure, ['asset', 'label', 'compact'], at + '.figure');
				text(step.figure.asset, at + '.figure.asset');
			} else if (step.figure.values === undefined && step.figure.decision === undefined) {
				throw new Error(at + '.figure needs asset, values or decision');
			}
		}
		return { ...step, id, time };
	});
	return { ...input, steps };
}
