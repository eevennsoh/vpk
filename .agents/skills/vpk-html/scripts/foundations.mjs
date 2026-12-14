import { stateColors, stateTable, neutralStateTable } from './interaction-states.mjs';
import { foundationTokens, typography, radii, codeTokens } from './foundation-tokens.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { ROOT, cssVarName, loadTokens, buildStylesCssFromTokens } from './shared.mjs';
import { ADS_TOKEN_MAP, ADS_ACCENT_MAP, ADS_RAY_MAP } from './ads-tokens.mjs';
import { ANATOMY_TOKEN_MAP, ANATOMY_DARK_TOKEN_MAP } from './anatomy/tokens.mjs';
import { iconTable, patternTable, templateTable } from './foundation-specimens.mjs';
import { motionTables } from './foundations-motion.mjs';

const { semantic, dark } = loadTokens();
const ads = theme => ({
	...Object.fromEntries(Object.entries(ADS_TOKEN_MAP).map(([key, entry]) => [key, entry[theme] ?? entry])),
	illAccent: ADS_ACCENT_MAP[theme].accent, illAccentInk: ADS_ACCENT_MAP[theme].ink,
	illRayR: ADS_RAY_MAP.r, illRayG: ADS_RAY_MAP.g, illRayB: ADS_RAY_MAP.b,
});
const derived = stateColors(semantic, false);
const lightAds = ads('light'), darkAds = ads('dark');
export const colors = Object.keys(semantic).filter(key => key !== 'shadow').map(key => [
	cssVarName(key), semantic[key], dark[key], key.startsWith('neutral') ? 'Neutral paper and ink' : key in derived ? 'Derived from --ill-accent' : [...new Set([lightAds[key], darkAds[key]])].join(' → '),
]);

function variables(css, skip = new Set()) {
	const rows = new Map();
	postcss.parse(css).walkDecls(/^--/, declaration => {
		if (skip.has(declaration.prop)) return;
		const values = rows.get(declaration.prop) ?? new Map();
		const media = declaration.parent.parent;
		const scope = declaration.parent.selector;
		const condition = media?.type === 'atrule' ? media.params + (scope === 'body[data-vpk-layout="story"]' ? '' : ' ' + scope) : scope;
		values.set(condition, declaration.value);
		rows.set(declaration.prop, values);
	});
	return Array.from(rows, ([name, values]) => [
		name, Array.from(values).filter(([scope, value]) => scope !== '[data-theme="dark"]' || value !== values.get(':root'))
			.map(([condition, value], index) => (index || condition.startsWith('(') ? condition + ' → ' : '') + value).join(' · '),
	]);
}

const story = variables(['layout', 'timeline', 'player', 'actions', 'figures'].map(name =>
	fs.readFileSync(path.join(ROOT, 'scripts/story/story-' + name + '.css'), 'utf8')
).join('\n'));
const anatomy = Object.entries(ANATOMY_TOKEN_MAP).map(([name, value]) =>
	['--anatomy-' + name, value, ANATOMY_DARK_TOKEN_MAP[name] ?? value]
);

// Roles with dedicated reference tables are already documented there.
const documented = [...colors, ...anatomy, ...motionTables.motionTokens[2], ...Object.entries(codeTokens)];
const shared = variables(buildStylesCssFromTokens(), new Set(documented.map(([name]) => name)));

export const typeStyles = typography.map(style => style.row);

export const geometry = [
	['Stroke', foundationTokens['--stroke-thumbnail'], 'Isometric edges in thumbnails, independent of scale'],
	['Stroke', foundationTokens['--stroke-rule'], 'Rules, chapter ticks, Smart Link borders and inset image edges'],
	['Stroke', foundationTokens['--stroke-focus'], 'Focus outline, current slide ring and Video playhead'],
	['Stroke', foundationTokens['--stroke-series'], 'Highlighted chart marks and series lines'],
	['Stroke', foundationTokens['--stroke-casing'], 'Ink casing behind an active chart line or cell'],
	['Radius', radii.edge, 'Gallery link focus edge'],
	['Radius', radii.control, 'Smart Links and compact controls'],
	['Radius', radii.tooltip, 'Tooltips and slide images'],
	['Radius', radii.popover, 'Floating preview image and chart tooltip'],
	['Radius', radii.slide, 'Slide button around its image and caption'],
	['Radius', radii.card, 'Code card'],
	['Radius', radii.figure, 'Main figure, chapter preview, chapter index and Share menu'],
	['Radius', radii.pill, 'Shared pill buttons'],
	['Radius', radii.circle, 'Circular mode, theme and share buttons'],
	['Radius', radii.round, 'Round chart keys'],
	['Spacing increments', [2, 4, 6].map(step => foundationTokens[`--space-${step}`]).join(' · '), 'Use any multiple of the chosen increment for gaps, padding, margins and insets. Five steps give 10px, 20px or 30px. Round fluid values to the chosen increment.'],
	['Spacing', '4–6px', 'Smart Link contents, slide inset and caption gap'],
	['Spacing', foundationTokens['--space-8'], 'Padding on all sides of the chapter preview, chapter index and Share menu'],
	['Spacing', foundationTokens['--space-10'], 'Page and Video preview artwork padding and caption gap'],
	['Spacing', '12–16px', 'Preview offset, link spacing and desktop figure inset'],
	['Spacing', '18–22px', 'Desktop figure padding and text rhythm'],
	['Layout', foundationTokens['--target-reader'], 'Minimum toolbar target. Centre the 15px glyph inside it.'],
	['Layout', foundationTokens['--width-copy'], 'Maximum width of desktop reading copy'],
	['Layout', '760px', 'Compact controls at or below this width'],
	['Layout', '1024px', 'Place the figure beside the reading column from this width'],
	['Layout', foundationTokens['--width-reader'], 'Maximum story width'],
];

export const effects = [
	['Paper', 'Flat', 'No shadow on the page or gallery. Use space to group related items.'],
	['Figure', '1px ring', '7% ink on the raised surface. Remove the frame on narrow screens.'],
	['Thumbnail', '8:5 inset', '4% ink on paper with a 9% ink inner edge. Use 76% drawing opacity when idle.'],
	['Preview', 'Two shadows', '0 2px 5px and 0 10px 28px. Use 12% black in light mode and 32% in dark.'],
	['Keyboard focus', '2px outline', 'Use the contrast-adjusted --focus-ring in both themes. Leave a gap between the outline and the control.'],
	['Illustration edges', 'Neutral mix', 'Mix --ill-line into paper at 60% for edges and 38% for creases.'],
	['Tooltip', '8px travel', 'Keep the pointer target still. See Component motion recipes for timing and input behavior.'],
	['Chart series', 'Opacity', 'Mute a series to 18% and its inactive legend button to 55%. See Component motion recipes for pointer feedback.'],
	['Chapter picker shadow', '--shadow-preview', 'Match the chapter preview in both themes without adding a border.'],
	['Chapter rail', 'Proximity', 'Centre the tick group on the viewport. Grow nearby marks up to 32px without moving hit targets.'],
	['Chapter index', 'Expand and fade', 'Grow leftward from the centre of the right edge. Keyboard and reduced-motion navigation settle immediately.'],
	['Reduced motion', 'Settled pose', 'Skip interpolation, blur, stagger and automatic playback. Retain manual navigation.'],
];

export const components = [
	['Reading modes', 'Page · Slides · Video', 'Scroll with a pinned figure, present a chapter at a time or scrub a timeline. Only --twitter adds X Threads.'],
	['Opening', 'Title · summary · overview', 'Lead with the question. Equal-sized bento tiles can preview each chapter.'],
	['Chapter', 'Count · title · summary · body', 'Show the two-digit index and total. Keep playback time off the heading.'],
	['Mode button', 'Idle · hover · current · focus', 'Use --neutral-muted at rest and --neutral-ink on --neutral-hover under the pointer. Mark the current mode with aria-pressed and --neutral-on-solid on --neutral-solid. Keep the icon color on --neutral-selected-hover and --neutral-selected-pressed.'],
	['Theme', 'System · light · dark', 'Keep one switch across modes. On wide screens it sits at bottom right, and on compact screens it joins the toolbar.'],
	['Share', 'Download HTML · Generate MP4', 'Click, tap or use the keyboard. HTML requires HTTP(S). MP4 requires a rendered film or a Video exporter.'],
	['Sources', 'Opening · per chapter', 'List Smart Links below Sources. Preserve provider icons, timestamps and revisions.'],
	['Link metadata', 'Loom · Bitbucket · other', 'Use a timestamp for a video moment, a short revision for a source file and a link glyph for an unknown provider.'],
	['Smart Link', 'Rest · hover · keyboard', 'Keep provider colors. Use --neutral-rest and --neutral-border at rest, --neutral-hover and an ink edge on hover, --neutral-pressed on press and --neutral-focus on keyboard focus.'],
	['Chapter link', 'Rest · hover · focus', 'Place View this moment above Sources. Underline only the label, leaving the arrow clear.'],
	['Chapter preview', 'Hover · focus · scrub', 'Show a numbered title and one still. Allow up to 272px in Page and Video.'],
	['Chapter index', 'Closed · open · current', 'Centre the index beside the grid button below the vertical ticks. Fit the content up to 380px wide. Scroll long lists inside the panel. Use --selected for the current chapter, --ui-hover on hover and --ui-pressed on press.'],
	['Butter cover', 'Page · Slides', 'Follow the question with a 2×2 illustration grid, the description and two ruled chapter groups. Use 32px rows with right-aligned decimal numbers. The index ends the cover.'],
	['Status badges', 'Butter List', 'Use --neutral-rest with --neutral-muted for Backlog and To do. Use --neutral-pressed with --neutral-ink for Planning and In review. Reserve the warm tint for the drop target and selected row.'],
	['Butter List rows', 'Before · After', 'Use --ill-tone1 for resting rows and restore it after Undo. Use --ui-hover on hover and --ui-lift while dragging. Keep badges and icons grey. The dragged task icon turns orange from pickup to release, including the destination preview.'],
	['Inset quotation', 'Quotation · testimonial', 'Set the quote in upright Geist Mono beside an orange rule. End the rule before the attribution. Align the author, source and timestamp with the surrounding paragraph in 12/16 Geist Sans Medium. Link to the exact moment when available. Underline the full attribution only on hover and keep its text color unchanged.'],
	['Slides', 'Idle · preview · current', 'Use 120px items or 96px on compact screens. Leave 6px around each caption, including the gap below the image. Use --neutral-hover on hover and --neutral-preview for a pending choice. Use --ui-strong on --selected and keep the 2px orange ring on the current slide.'],
	['Timeline', 'Vertical · horizontal', 'Page has one tick per chapter. Video uses five-second stamps and a moving playhead.'],
	['Playback', 'Play · pause · replay · fullscreen', 'Keep one shared clock for continuous scenes. Give independent demonstrations their own progress. Use --neutral-solid with --neutral-on-solid on play and pause. Keep the progress fill neutral and the thumb and playhead orange.'],
	['Artwork', 'Static · live · time-driven', 'Use still illustrations, inspectable charts and diagrams, or a hero driven by the playhead.'],
	['Data marks', 'Rest · pointed · muted', 'Pair color with labels, geometry or markers. Expose values on focus as well as hover.'],
	['Code', 'Source · highlighted · diff', 'Keep identifiers legible. Pair addition and deletion tints with explicit signs.'],
	['Gallery', 'Examples · illustrations · diagrams · charts', 'Use one link per asset. Group illustrations by purpose regardless of drawing engine.'],
	['Foundation tabs', 'Rest · selected · keyboard focus', 'Select a category with a click, Left or Right. Home and End move to the first and last tabs.'],
	['Color swatch', 'Light · dark · copied', 'Show the active theme value and copy the CSS variable on activation. Keep the variable readable if clipboard access is unavailable.'],
	['Reference table', 'Collapsed · expanded · filtered', 'Expand the table to compare values. On small screens show field labels alongside each value.'],
	['Open chapter detail', 'Expanded · collapsed', 'Keep the explanation with its heading. Expose How it works when a compact view folds the body.'],
	['Tooltip', 'Pointer · keyboard · dismissed', 'Use the accessible button label as the hint. Close on Escape without moving the target.'],
	['Figure options', 'Current · available', 'Offer variants only when the source has multiple views of the same scene. Keep the current time on selection.'],
	['Chart viewport', 'Fits · start · middle · end', 'Keep the text legible. A narrow chart scrolls within its own named region and indicates which way to move.'],
	['Gallery navigation', 'Sidebar · compact Contents', 'Group the asset links by purpose. Close compact Contents after a choice or Escape.'],
	['Motion sampler', 'Ready · playing · paused · replay', 'Choose a recipe, compare both specimens and scrub to inspect a shared frame.'],
	['Template chooser', 'Selected · available', 'Match the input fields to the evidence. Show a live example and a complete JSON starter for every choice.'],
	['Copy template', 'Whole story · chapter · manual copy', 'Copy a complete input or append a chapter to steps. If clipboard access fails, select the same JSON for manual copying.'],
	['Print', 'Chapter stills', 'Pair each chapter with its settled image. Omit interactive controls.'],
];

export const tables = {
	states: stateTable,
	neutralStates: neutralStateTable,
	colors: ['Color roles', ['CSS variable', 'Light', 'Dark', 'Source'], colors],
	type: ['Type styles', ['Role', 'Family', 'Size', 'Weight', 'Leading', 'Tracking'], typeStyles],
	code: ['Code highlighting', ['Variable', 'Value'], Object.entries(codeTokens)],
	geometry: ['Stroke, radius and spacing', ['Property', 'Value', 'Where to use it'], geometry],
	effects: ['Effects', ['Effect', 'Treatment', 'Application'], effects],
	...motionTables,
	components: ['Components and variants', ['Component', 'Variants', 'Behavior'], components],
	icons: iconTable,
	patterns: patternTable,
	templates: templateTable,
	shared: ['Shared variables and aliases', ['Variable', 'Value'], shared],
	story: ['Story variables', ['Variable', 'Value and responsive states'], story],
	anatomy: ['Anatomy illustration variables', ['Variable', 'Light', 'Dark'], anatomy],
};

const start = '<!-- begin vpk-html foundations -->';
const end = '<!-- end vpk-html foundations -->';
export function reference() {
	const sections = Object.values(tables).map(([title, columns, rows]) => {
		const line = cells => '| ' + cells.join(' | ') + ' |';
		return ['### ' + title, '', line(columns), line(columns.map(() => '---')),
			...rows.map(row => line(row.map(value => value.startsWith('--') || value.startsWith('#') ? '`' + value + '`' : value)))
		].join('\n');
	});
	return [start, ...sections, end].join('\n\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const file = path.join(ROOT, 'design.md');
	const source = fs.readFileSync(file, 'utf8');
	const a = source.indexOf(start), b = source.indexOf(end);
	if (a < 0 || b < a) throw new Error('Missing design.md foundations markers');
	const next = source.slice(0, a) + reference() + source.slice(b + end.length);
	if (process.argv.includes('--write')) fs.writeFileSync(file, next);
	else if (next !== source) throw new Error('Refresh design.md with node .agents/skills/vpk-html/scripts/foundations.mjs --write');
}
