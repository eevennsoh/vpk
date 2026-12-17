// Carry the actual faces in the library artwork. Other marks retire or
// arrive around them, with the arrows following their endpoints.
const box = name => '[aria-label^="' + name + '"] > rect[data-vpk-face]';
const face = (part, tone = 'top') => '[data-vpk-iso-part="' + part + '"] > [data-vpk-iso-tone="' + tone + '"]:nth-child(3)';
const nodes = (key, from, to, at) => ({ key, from: box(from), to: box(to), labels: true, at });
const arrows = [
	{ select: 'polyline', effect: 'draw', at: [.57, .89], spread: .56 },
	{ select: 'polygon', at: [.68, .92], spread: .68 },
];
const card = face('surface:back');
const rail = face('rail');
const labels = '[data-vpk-iso-labels] > g';

export const story = {
	title: 'How a published page reaches a reader',
	description: 'Follow a request from the browser to the database and back, then see how the page is built and published.',
	eyebrow: 'System explainer / Content site',
	keywords: 'vpk-html, story kit, architecture, swimlane, layer stack, state machine, isometric illustration',
	skipLabel: 'Skip to the explainer',
	heroLabel: 'Figure for the current step',
	cover: { back: '../../../index.html', groups: [{ title: 'One read, end to end', from: 'system' }, { title: 'Behind the page', from: 'components' }] },
	steps: [
		{
			id: 'system',
			title: 'A cache miss sends the request to the app server',
			description: 'The browser asks the CDN for a page over HTTPS. If the CDN has no cached copy, the app server renders one.',
			body: 'The two branches from the server show what it reads. The published bundle holds the *.mdx files and assets. Postgres stores records and vectors. The CDN handles SSL at the edge.',
			time: 0,
			figure: {
				asset: 'diagrams/architecture.html',
				label: 'The reader reaches the app server through the CDN. The server reads content and queries the database.',
				compact: {
					Reader: [0, 11], CDN: [0, 11], 'App Server': [0, 11], Content: [0, 11], Database: [0, 11],
					browser: false, 'cache · SSL': false, 'render · route': false, '*.mdx · assets': false, 'postgres · vectors': false,
					HTTPS: [0, -28], SSR: [0, -28],
				},
			},
		},
		{
			id: 'request',
			title: 'One request crosses three lanes and comes back',
			description: 'The client sends a request, the server validates and routes it, the database answers a query, and the response returns to the client.',
			body: 'Validation happens in the server lane. A bad request stops there. A valid one reaches the route handler, which queries the database and sends the rendered page back to the browser.',
			time: 4,
			figure: {
				asset: 'diagrams/swimlane.html',
				compact: { Request: [0, 4], Validate: [0, 4], Route: [0, 4], Query: [0, 4], Response: [0, 4] },
				label: 'A page request passes from client to server, through validation and routing, to a database query and back.',
				replace: {
					'the client posts the review form': 'the browser requests the page',
					'an HTTPS POST with the form as JSON': 'the page request over HTTPS',
					'checks the form': 'checks the page request',
					'one SQL read of the review table': 'a SQL read for the page',
					'reads the matching review rows': 'reads the matching records',
					'the rows travel back to the client': 'the server uses the records to render the response',
					'the client shows the returned rows': 'the browser displays the page',
				},
			},
			motion: {
				carry: [
					nodes('client', 'Reader browser', 'Request:', [.14, .56]),
					nodes('server', 'App Server render', 'Validate:', [.18, .62]),
					nodes('database', 'Database postgres', 'Query:', [.24, .66]),
				],
				exit: [{ select: 'polyline', effect: 'draw', at: [0, .25], spread: -.42 }],
				enter: [
					{ select: 'rect:not([data-vpk-face]), line', at: [.32, .58], spread: .4 },
					{ select: box('Route:') + ', ' + box('Response:'), at: [.53, .82], spread: .5, scale: .84 },
					...arrows,
				],
			},
		},
		{
			id: 'layers',
			title: 'Business logic sits between presentation and data',
			description: 'Requests travel down from presentation through business logic, data access and storage to infrastructure. Responses travel back up.',
			body: 'Validation belongs to business logic. That layer applies the rules before data access issues a query. Storage keeps the records, and infrastructure runs the whole stack.',
			time: 8,
			figure: {
				asset: 'diagrams/layer-stack.html',
				label: 'Business logic sits below presentation and above data access, storage and infrastructure.',
				compact: {
					'UI · views · routing': [54, 0], 'rules · validation · orchestration': [54, 0],
					'repositories · queries · cache': [54, 0], 'database · object store · search index': [-8, 0],
					'cloud · network · runtime': [54, 0], request: [28, 0, -90], response: [-28, 0, 90],
				},
			},
			motion: {
				carry: [
					nodes('presentation', 'Response:', 'Presentation UI', [.16, .62]),
					nodes('validation', 'Validate:', 'Business Logic rules', [.2, .66]),
					nodes('query', 'Query:', 'Data Access repositories', [.24, .7]),
				],
				enter: [
					{ select: box('Storage ') + ', ' + box('Infrastructure '), offset: [0, -26], at: [.61, .86], spread: .4 },
					...arrows,
				],
			},
		},
		{
			id: 'components',
			title: 'The presentation layer builds each page from parts',
			description: 'A card pulled apart shows its layers: surface, media, heading, body text and a primary button inside its focus ring.',
			body: 'The exploded view separates parts that sit flat on the page. The accent marks the primary button, and the dashed ring around it is its focus ring.',
			time: 12,
			figure: {
				asset: 'illustrations/iso-card-stack-ui.html',
				label: 'A card surface with separate media, heading, text and primary button layers. A dashed ring marks keyboard focus.',
				compact: { Media: [14, -14], 'Card surface': [-40, 26], 'Body text': [-10, -10] },
			},
			motion: {
				carry: [{ key: 'presentation', from: box('Presentation UI'), to: card, at: [.2, .6] }],
				exit: [{ select: 'rect:not(' + box('Presentation UI') + ')', at: [.04, .31], spread: -.55, offset: [0, -18] }],
				enter: [
					{ select: '[data-vpk-iso-enter="0"] path:not(' + card + '), [data-vpk-iso-shadows]', at: [.53, .68] },
					{ select: '[data-vpk-iso-enter]:not([data-vpk-iso-enter="0"])', at: [.55, .88], spread: -.52, offset: [0, 54] },
					{ select: labels, at: [.81, 1], spread: -.38 },
				],
			},
		},
		{
			id: 'pipeline',
			title: 'Content passes three stages before it is served',
			description: 'Source files are transformed, then delivered as the content bundle that the app server reads.',
			body: 'The stack of files enters on the left. The middle module transforms those files. The packed bundle on the right is what the server reads.',
			time: 16,
			figure: {
				asset: 'illustrations/isometric-pipeline.html',
				label: 'Files enter the source module, pass through transform and leave as a delivered bundle.',
				compact: { Source: [20, -14], Deliver: [-16, -14] },
			},
			motion: {
				carry: [{ key: 'surface', from: card, to: rail, at: [.26, .62] }],
				exit: [
					{ select: labels, at: [0, .14] },
					{ select: '[data-vpk-iso-enter]:not([data-vpk-iso-enter="0"])', at: [.04, .29], spread: .39, offset: [0, 48] },
				],
				enter: [
					{ select: '[data-vpk-iso-enter="0"] path:not(' + rail + '), [data-vpk-iso-shadows]', at: [.5, .66] },
					{ select: '[data-vpk-iso-enter]:not([data-vpk-iso-enter="0"])', at: [.54, .89], spread: .54, offset: [0, -40] },
					{ select: labels, at: [.74, 1], spread: .5 },
				],
			},
		},
		{
			id: 'lifecycle',
			title: 'A page stays editable until it is submitted',
			description: 'A page moves from idle to active when an edit starts, to processing on submit and to done on complete. A reset or timeout sends it back to idle.',
			body: 'Editing happens in Active. Submitting locks the page while it publishes. The dashed arc shows what happens if publishing fails or times out. The page returns to Idle.',
			time: 20,
			figure: {
				asset: 'diagrams/state-machine.html',
				label: 'Edit moves an idle page to active, submit starts processing, and successful publishing ends in done. Reset and timeout return to idle.',
				compact: {
					Idle: [0, 11], Active: [0, 11], Processing: [0, 11], Done: [0, 11],
					waiting: false, editing: false, publishing: false, live: false, complete: [0, 62],
				},
			},
			motion: {
				carry: [
					{ key: 'source', from: face('files'), to: box('Idle waiting'), at: [.17, .54] },
					{ key: 'work', from: face('transform', 'accent'), to: box('Processing publishing'), at: [.2, .61] },
					{ key: 'published', from: face('bundle'), to: box('Done live'), at: [.24, .66] },
				],
				enter: [
					{ select: box('Active editing'), at: [.46, .67], offset: [0, 56], scale: .86 },
					{ select: 'polyline', effect: 'draw', at: [.56, .84], spread: .58 },
					{ select: 'polygon', at: [.64, .96], spread: .72 },
					{ select: 'path', at: [.76, .97], offset: [0, -12] },
				],
			},
		},
	],
};
