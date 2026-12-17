// A data story told with five charts from the vpk-html library. Every figure is read out of its asset file
// (assets/diagrams/<name>.html) by the story kit; the numbers below are the charts’ own illustrative data.
export const story = {
	title: 'Automation now does the routine work. People still own the handoffs.',
	description: 'Five charts read in order: what the assistant resolves, how fast its use grew, what automations run, which alerts close themselves and where work still changes hands. All figures are illustrative.',
	eyebrow: 'Operations review / Illustrative data',
	keywords: 'vpk-html, story kit, charts, connected scatter, index chart, stacked area, waffle, chord diagram',
	skipLabel: 'Skip to the review',
	heroLabel: 'Chart for the current step',
	cover: { back: '../../../index.html', groups: [{ title: 'What automation does', from: 'resolution' }, { title: 'What people still own', from: 'handoffs' }] },
	steps: [
		{
			id: 'resolution',
			title: 'The assistant now resolves 82% of the contacts it handles',
			description: 'Resolution rose from 42% in 2021 to 82% in 2026, while the cost per resolved contact fell from $5.20 to $2.10.',
			body: 'Each point is one year. Read left to right for the resolved share and top to bottom for cost. The longest segment, 2024 to 2025, is the step change the chart labels: 12 more points resolved and $1.20 less per contact.',
			time: 0,
			figure: { asset: 'diagrams/connected-scatter.html' },

		},
		{
			id: 'adoption',
			title: 'Assistant use grew faster than every other support channel',
			description: 'Six quarters after launch, assistant use stands at 148 on an index where launch is 100. Search traffic reached 121, self-serve docs 119, and the email queue fell to 78.',
			body: 'An index chart starts every series at the same value, so the lines compare growth rather than size. The email queue is the only channel below its launch level, and it fell in every quarter.',
			time: 4,
			figure: { asset: 'diagrams/index-chart.html' },
		},
		{
			id: 'volume',
			title: 'Automations grew more than any other layer of assisted work',
			description: 'Weekly automation runs went from 12k in January to 46k in November, a gain of 34k against 10k for the next layer.',
			body: 'The layers stack, so each band’s thickness is its own volume. Core workflow is still the largest layer at 52k weekly runs. The label on the automations band gives its gain, +34k.',
			time: 8,
			figure: { asset: 'diagrams/stacked-area.html' },

		},
		{
			id: 'alerts',
			title: 'Automated remediation closes 62 of every 100 alerts',
			description: 'Of resolved alerts, 62% closed automatically, 23% were guided and 15% were manual.',
			body: 'Each square is one percent of resolved alerts. The automated block reads first because it is the only category in amber. Guided alerts are light grey and manual alerts white.',
			time: 12,
			figure: { asset: 'diagrams/waffle.html' },
		},
		{
			id: 'handoffs',
			title: 'What remains concentrates in support-to-engineering handoffs',
			description: 'Support handed 42 tickets to engineering, more than any other pair of teams. Engineering to product was next at 31.',
			body: 'Ribbons join the teams that passed tickets, and a ribbon’s width is its handoff count. Product receives from three teams: 31 from engineering, 24 from sales and 18 from legal. A smaller loop of 12 handoffs runs between engineering and support.',
			time: 16,
			figure: { asset: 'diagrams/chord-diagram.html' },

		},
	],
};
