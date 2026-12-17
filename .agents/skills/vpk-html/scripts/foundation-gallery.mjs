import { stateSpecimens } from './state-specimens.mjs';
import { typography as typeRoles, radii } from './foundation-tokens.mjs';
import { tables, colors } from './foundations.mjs';
import { inlineIcon } from './icons.mjs';
import { chapterSpecimen, paletteProfile, readerIcon, readingModes, renderTemplateGallery, typeSpecimens } from './foundation-specimens.mjs';
import { renderStoryQuote } from './story/story-shell.mjs';
import { samplerRecipes } from './foundations-motion.mjs';

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('#', '&#35;');
// The Foundations tabs, in order: [key, label, lede, specimens]. The gallery index lists them (build-index.mjs).
export const FOUNDATION_TABS = [
	['colors', 'Color', 'Choose a role, then switch themes to see its value. Select a swatch to copy the CSS variable.', ['colors', 'anatomy']],
	['states', 'States', 'Try the controls, then switch palettes to compare the same states. Use orange for primary actions and neutral grey for Smart Links. Both follow the page theme.', ['states', 'neutralStates']],
	['type', 'Typography', 'Geist carries the explanation. Geist Mono identifies chapters, values and time. Tile numbers get lighter as they grow so the title keeps the emphasis.', ['type', 'code']],
	['geometry', 'Shape and space', 'Use fine strokes for structure, a stronger outline for focus and generous targets around small icons.', ['geometry', 'story']],
	['effects', 'Effects', 'Keep the page flat. Give floating previews enough depth to stay distinct over artwork.', ['effects', 'shared']],
	['motion', 'Motion', 'Compare two animations side by side. Slow them down or drag the slider to see where their timing differs.', ['motionTokens', 'motionRecipes', 'motionRail', 'motionIso', 'motionExamples', 'motionClocks']],
	['components', 'Components', 'The same chapter can be read, presented or played. The controls follow the task.', ['components', 'icons', 'patterns']],
	['templates', 'Templates', 'Choose a chapter to preview. Copy the story to start a document, or add the chapter to an existing one. The examples use illustrative data.', ['templates']],
];

function table(key) {
	const [name, columns, rows] = tables[key];
	const cell = (value, index, row) => {
		const content = key === 'icons' && index === 0
			? `<span class="fd-icon-name">${readerIcon(row[1])}${escape(value)}</span>` : escape(value);
		const marker = key === 'colors' && index === 0 ? '<i aria-hidden="true" style="background:var(' + value + ')"></i>' : '';
		const tag = index ? 'td' : 'th';
		return '<' + tag + (index ? '' : ' scope="row"') + ' data-column="' + columns[index] + '">' + marker + content + '</' + tag + '>';
	};
	const filter = key === 'colors' ? '<input class="fd-filter" type="search" placeholder="Filter by name, value or source" aria-label="Filter color roles"><span class="fd-matches" role="status"></span>' : '';
	const palette = key === 'states' ? ' data-palette-table="orange"' : key === 'neutralStates' ? ' data-palette-table="neutral" hidden' : '';
	return `<details class="fd-details"${palette}><summary>${name}<span>${rows.length}</span></summary>${filter}
		<table aria-label="${name}"><thead><tr>${columns.map(col => '<th scope="col">' + col + '</th>').join('')}</tr></thead>
		<tbody>${rows.map(row => '<tr>' + row.map((value, index) => cell(value, index, row)).join('') + '</tr>').join('')}</tbody></table>
	</details>`;
}

function palette() {
	const keys = ['--paper', '--ui-rest', '--ui-hover', '--selected', '--ill-accent', '--ink'];
	return paletteProfile() + '<div class="fd-colors">' + keys.map(name => {
		const [, light, dark] = colors.find(row => row[0] === name);
		return `<button type="button" data-copy="${name}">
			<span class="fd-copy-prefix">Copy CSS variable </span>
			<span class="fd-swatch" style="background:var(${name})"></span>
			<span class="fd-name">${name}</span><span><span class="fd-light">${escape(light.toUpperCase())}</span><span class="fd-dark">${escape(dark.toUpperCase())}</span></span>
		</button>`;
	}).join('') + '</div><div class="fd-status" role="status"></div>';
}

function typography() {
	return typeSpecimens(typeRoles);
}

function geometry() {
	const samples = tables.geometry[2].filter(([kind]) => kind === 'Radius');
	return `<div class="fd-corners">${samples.map(([, size, role]) => `<div><i aria-hidden="true" style="border-top-left-radius:var(--radius-${Object.keys(radii).find(key => radii[key] === size)})"></i><b>${size}</b><span>${role}</span></div>`).join('')}</div>
		<div class="fd-lines">${[1, 2].map(size => `<div><i aria-hidden="true" style="height:${size}px"></i>${size}px ${size === 1 ? 'rule' : 'focus outline'}</div>`).join('')}</div>`;
}

function effects() {
	return `<div class="fd-depth">${['Figure ring', 'Preview shadow', 'Keyboard focus'].map(label => `<div><i aria-hidden="true"></i>${label}</div>`).join('')}</div>`;
}

function motion() {
	return `<div class="fd-sampler">
		<div class="fd-sampler-head"><label>Specimen<select aria-label="Motion specimen">${samplerRecipes.map(recipe => `<option value="${recipe.id}">${recipe.name}</option>`).join('')}</select></label>
			<div class="fd-speeds" role="group" aria-label="Playback speed">${[['1', '1×'], ['.25', '0.25×'], ['.1', '0.1×']].map(([rate, label], index) => `<button type="button" data-speed="${rate}" aria-pressed="${!index}">${label}</button>`).join('')}</div>
		</div>
		<p class="fd-sampler-detail"></p>
		<div class="fd-comparison">${[0, 1].map(() => `<div class="fd-sample"><span class="fd-sample-label"></span><div class="fd-stage" aria-hidden="true"><div class="fd-track"></div><div class="fd-subject"><div class="fd-bars"><i></i><i></i><i></i></div><div class="fd-menu-items"><span>${inlineIcon('download')}Download HTML</span><span>${inlineIcon('video')}Generate MP4</span></div></div><div class="fd-bar"></div><svg class="fd-chart-line" aria-hidden="true" viewBox="0 0 240 64" preserveAspectRatio="none"><path d="M 2 56 L 48 38 L 96 44 L 144 17 L 192 27 L 238 4" pathLength="1"/></svg></div><code class="fd-sample-timing"></code></div>`).join('')}</div>
		<div class="fd-playback"><button type="button" data-pause aria-pressed="false">${inlineIcon('retry')}Replay</button><output class="fd-time">Ready</output></div>
		${[['Play', 'video-play'], ['Pause', 'video-pause'], ['Resume', 'video-play'], ['Replay', 'retry']].map(([label, icon]) => `<template data-transport="${label}">${inlineIcon(icon)}${label}</template>`).join('')}
		<label class="fd-progress-label">Inspect progress<input type="range" min="0" max="100" step=".1" value="0" aria-label="Inspect motion progress"></label>
		<p class="fd-sampler-status" role="status">Replay to compare, or drag the progress control to inspect a frame.</p>
		<script type="application/json" data-motion-recipes>${JSON.stringify(samplerRecipes)}</script>
	</div>`;
}

function components() {
	const modes = readingModes;
	return `<div class="fd-modes">${modes.map(([icon, name], i) => `<button type="button" aria-pressed="${!i}" data-example="${i}">${inlineIcon(icon, { size: 15 })}${name}</button>`).join('')}</div>
		<div class="fd-component" aria-live="polite">
			<div class="fd-model" aria-hidden="true" data-mode="0"><div class="fd-copy"><span>01 / 04</span><b>Drag to reorder</b></div>
			<div class="fd-figure"><i></i><i></i><i></i></div><div class="fd-nav"><i class="fd-nav-page"></i><i class="fd-nav-slides"></i><i class="fd-nav-video"></i></div></div>
			<div><strong>Page</strong><p>Scroll through the chapters while the figure stays in view.</p><a href="assets/examples/page-read-path/page-read-path.html">Open example ↗</a></div>
		</div>${chapterSpecimen()}
		<details class="fd-details"><summary>Inset quotation</summary>
			${renderStoryQuote({
				text: 'Start with one workflow, or one team. See if it works for you. Then go from there.',
				author: 'Notion', source: 'A new shape for work',
				href: 'https://www.notion.com/a-new-shape-for-work#what-is-the-new-shape-for-work',
			})}
		</details>`;
}

export function renderFoundations() {
	const specimens = { colors: palette, states: stateSpecimens, type: typography, geometry, effects, motion, components, templates: renderTemplateGallery };
	return `<div class="fd" data-foundations>
		<div class="fd-tabs" role="tablist" aria-label="Design foundations">${FOUNDATION_TABS.map(([key, label], i) =>
			`<button type="button" role="tab" id="fd-${key}" aria-controls="fd-${key}-panel" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${label}</button>`
		).join('')}<span class="fd-tab-indicator" aria-hidden="true"></span></div>
		${FOUNDATION_TABS.map(([key, , description, sections], i) =>
			`<div id="fd-${key}-panel"${key === 'states' ? ' data-palette="orange"' : ''} role="tabpanel" aria-labelledby="fd-${key}" tabindex="0"${i ? ' hidden' : ''}>
				<p class="fd-description">${description}</p>${specimens[key]()}${sections.map(table).join('')}
			</div>`
		).join('')}
	</div>`;
}

