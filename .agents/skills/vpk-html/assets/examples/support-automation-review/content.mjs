// Each chart measures something different. Withdraw the units, carry the
// unlabelled stroke or face, then expose the next scale and its values.
const assistant = 'polyline[data-vpk-focal="ai-support"]';
const band = 'path[data-series="automations"]';
const cell = '[data-series="automated"] rect:first-child';
const peers = 'polyline:not([data-vpk-focal])';
const baseline = 'line[y1="316"]';
const guide = { key: 'baseline', from: baseline, to: baseline, at: [.17, .63] };

export const story = {
	title: 'Automation handles routine work. People own handoffs.',
	description: 'Five illustrative charts show which support tasks run automatically and where teams still pass work to one another.',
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
			figure: {
				asset: 'diagrams/connected-scatter.html',
				label: 'Resolution rose from 42% to 82% as cost per resolved contact fell from $5.20 to $2.10 between 2021 and 2026.',
				compact: {
					'2024 → 2025: +12 pts resolved': [-302, 90], 'and −$1.20 per contact': [-302, 104], '0': [-10, -8],
					'Contacts resolved by the assistant, %': [0, 8],
				},
			},
		},
		{
			id: 'adoption',
			title: 'Assistant use grew faster than every other support channel',
			description: 'Six quarters after launch, assistant use stands at 148 on an index where launch is 100. Search traffic reached 121, self-serve docs 119, and the email queue fell to 78.',
			body: 'An index chart starts every series at the same value, so the lines compare growth rather than size. The email queue is the only channel below its launch level, and it fell in every quarter.',
			time: 4,
			figure: {
				asset: 'diagrams/index-chart.html',
				label: 'From 100 at launch, the assistant reached 148, search 121, docs 119 and email 78 in quarter six.',
				compact: { 'Self-serve docs 119': [-74, 20], 'Search traffic 121': [-46, -12], 'Email queue 78': [-24, 22], 'AI support 148': [-18, -12], Launch: [10, 12] },
			},
			motion: {
				carry: [
					guide,
					{ key: 'assistant', from: 'path[data-vpk-focal="step-2025"]', to: assistant, at: [.2, .63] },
					{ key: 'tip', from: 'circle[aria-label^="2025:"]', to: 'circle[data-vpk-focal]', at: [.2, .63] },
				],
				exit: [
					{ select: '[data-series="years"] circle:not([aria-label^="2025:"])', scale: .32, at: [.04, .26], spread: -.48 },
					{ select: 'path:not([data-vpk-focal])', effect: 'draw', at: [.02, .24], spread: -.45 },
				],
				enter: [
					{ select: 'line:not(' + baseline + ')', at: [.46, .71], spread: .36 },
					{ select: peers, effect: 'draw', at: [.56, .88], spread: -.34 },
					{ select: 'circle:not([data-vpk-focal])', at: [.72, .9], scale: .35, spread: -.6 },
				],
			},
		},
		{
			id: 'volume',
			title: 'Automations grew more than any other layer of assisted work',
			description: 'Weekly automation runs went from 12k in January to 46k in November, a gain of 34k against 10k for the next layer.',
			body: 'The layers stack, so each band’s thickness is its own volume. Core workflow is still the largest layer at 52k weekly runs. The label on the automations band gives its gain, +34k.',
			time: 8,
			figure: {
				asset: 'diagrams/stacked-area.html',
				label: 'Weekly automation runs rose from 12,000 to 46,000. Core workflow grew from 42,000 to 52,000.',
				compact: { Reporting: [0, 4, -11], Integrations: [0, 4, -10], 'Automations +34k': [0, 4, -6], '0': [-10, -8] },
			},
			motion: {
				carry: [guide, { key: 'automation', from: assistant, to: band, via: 'level', at: [.22, .68] }],
				exit: [{ select: peers, effect: 'draw', at: [.03, .28], spread: .38 }],
				enter: [
					{ select: 'line:not(' + baseline + ')', at: [.47, .72], spread: .4 },
					{ select: 'path:not([data-vpk-focal])', effect: 'wipe', at: [.56, .86], spread: .48 },
					{ select: 'text[data-vpk-focal]', at: [.82, 1], offset: [0, 4] },
				],
			},
		},
		{
			id: 'alerts',
			title: 'Automation closed 62 of every 100 resolved alerts',
			description: 'Of resolved alerts, 62% closed automatically, 23% were guided and 15% were manual.',
			body: 'Each square stands for one percent of resolved alerts. The first six rows and two more squares closed automatically. People guided or completed the remaining 38.',
			time: 12,
			figure: { asset: 'diagrams/waffle.html', compact: true, label: 'Of 100 resolved alerts, 62 closed automatically, 23 with guidance and 15 manually.' },
			motion: {
				carry: [{ key: 'automatic', from: band, to: cell, at: [.21, .58], bow: -26 }],
				exit: [{ select: 'path:not([data-vpk-focal])', effect: 'wipe', at: [.03, .3], spread: -.46 }],
				enter: [
					{ select: 'rect:not(' + cell + ')', at: [.38, .9], scale: .3, offset: [-12, -8], spread: .72 },
					{ select: 'text', at: [.77, 1], spread: .44 },
				],
			},
		},
		{
			id: 'handoffs',
			title: 'Support sent the most tickets to engineering',
			description: 'Support handed 42 tickets to engineering, more than any other pair of teams. Engineering to product was next at 31.',
			body: 'Ribbons join the teams that passed tickets, and a ribbon’s width is its handoff count. Product receives from three teams: 31 from engineering, 24 from sales and 18 from legal. A smaller loop of 12 handoffs runs between engineering and support.',
			time: 16,
			figure: {
				asset: 'diagrams/chord-diagram.html',
				label: 'Support sent 42 tickets to engineering and received 12 back. Product received 31 from engineering, 24 from sales and 18 from legal.',
				compact: { Sales: [0, 12], '12': [-4, -2] },
			},
			motion: {
				// The circumference is a construction guide, not a mapping of alerts to tickets.
				exit: [{ select: 'rect', at: [.06, .61], ring: [320, 156, 139], scale: .32, spread: .1 }],
				enter: [
					{ select: 'path[data-vpk-point]', at: [.39, .64], spread: .5, scale: .96 },
					{ select: 'g[data-vpk-point] path', effect: 'wipe', at: [.55, .89], spread: -.52 },
					{ select: 'text', at: [.8, 1], spread: -.4 },
				],
			},
		},
	],
};
