// A system explainer told with four diagrams and two illustrations from the vpk-html library. Every figure is read
// out of its asset file (assets/diagrams/ or assets/illustrations/) by the story kit, labels included.
export const story = {
	title: 'How a published page reaches a reader',
	description: 'One read, from the reader’s browser to the database and back, then the parts, pipeline and lifecycle behind the page.',
	eyebrow: 'System explainer / Content site',
	keywords: 'vpk-html, story kit, architecture, swimlane, layer stack, state machine, isometric illustration',
	skipLabel: 'Skip to the explainer',
	heroLabel: 'Figure for the current step',
	cover: { back: '../../../index.html', groups: [{ title: 'One read, end to end', from: 'system' }, { title: 'Behind the page', from: 'components' }] },
	steps: [
		{
			id: 'system',
			title: 'Five parts serve every page',
			description: 'The browser connects to a CDN over HTTPS. The CDN sends server-rendered requests to the app server, which reads the content bundle and queries the database.',
			body: 'The app server is the focal node: it renders and routes. The CDN handles caching and SSL at the edge. The content bundle holds the *.mdx files and assets, and the database is Postgres with vectors.',
			time: 0,
			figure: { asset: 'diagrams/architecture.html' },

		},
		{
			id: 'request',
			title: 'One request crosses three lanes and comes back',
			description: 'The client sends a request, the server validates and routes it, the database answers a query, and the response returns to the client.',
			body: 'Each lane is one owner: client, server and database. Validate, in the server lane, is the focal step because it carries the business logic.',
			time: 4,
			figure: { asset: 'diagrams/swimlane.html' },

		},
		{
			id: 'layers',
			title: 'Business logic sits between presentation and data',
			description: 'Requests travel down from presentation through business logic, data access and storage to infrastructure. Responses travel back up.',
			body: 'The focal layer is business logic, where the most domain-specific code lives. The layers above it carry what the reader sees, and the layers below carry infrastructure.',
			time: 8,
			figure: { asset: 'diagrams/layer-stack.html' },
		},
		{
			id: 'components',
			title: 'The presentation layer builds each page from parts',
			description: 'A card pulled apart shows its layers: surface, media, heading, body text and a primary button inside its focus ring.',
			body: 'The exploded view separates parts that sit flat on the page. The accent marks the primary button, and the dashed ring around it is its focus ring.',
			time: 12,
			figure: { asset: 'illustrations/iso-card-stack-ui.html' },
		},
		{
			id: 'pipeline',
			title: 'Content passes three stages before it is served',
			description: 'Source files are transformed, then delivered as the content bundle that the app server reads.',
			body: 'Each module is one stage: source, transform and deliver. The arrows mark the handoff from one stage to the next.',
			time: 16,
			figure: { asset: 'illustrations/isometric-pipeline.html' },
		},
		{
			id: 'lifecycle',
			title: 'A page stays editable until it is submitted',
			description: 'A page moves from idle to active when an edit starts, to processing on submit and to done on complete. A reset or timeout sends it back to idle.',
			body: 'Active is the focal state: it is where a page spends most of its time. The dashed arc is the exceptional path, from processing back to idle.',
			time: 20,
			figure: { asset: 'diagrams/state-machine.html' },

		},
	],
};
