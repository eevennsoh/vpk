// The story kit’s one entry point: buildStory() writes a complete, offline, single-file story document from nothing.
// It owns the base document (embedded fonts, shared tokens, theme, favicons, page base), the reading shell, the four
// reading modes and, when a player is supplied, the chapter timeline, the figure player and the coded Video view.
// A story supplies only its content, its figure and a short build file; see README.md beside this file.
// Repo-only by design: the timeline inlines VPK’s shared magnetic normalisation from components/ui-custom.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHeroFile } from '../anatomy/build-hero.mjs';
import { CSS_MARKERS, frameLoopSource } from '../anatomy/runtime.mjs';
import { CODE_BLOCK_CSS } from '../code/highlight.mjs';
import { inlineIcon } from '../icons.mjs';
import { ACCENT_TOKENS_CSS } from '../iso/accent.mjs';
import { runRuntimePipeline } from '../runtime/pipeline.mjs';
import { buildChartInteractionScriptBlock } from '../chart-runtime.mjs';
import { buildFaviconLinkBlock, buildSharedCssBlock } from '../shared.mjs';
import { buildStepFigures, stepFiguresPlayer } from './story-figures.mjs';
import { jsonIsland, renderStoryShell } from './story-shell.mjs';
import { createTimelineMotion } from './timeline-motion.mjs';
import { resolveMagneticAxisOffset } from '../../../../../components/ui-custom/hooks/magnetic-proximity-model.ts';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const kitFile = name => fs.readFileSync(path.join(KIT, name), 'utf8');
const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const icons = names => Object.fromEntries(Object.entries(names).map(([key, name]) => [key, inlineIcon(name)]));

export const MODE_ICONS = Object.freeze({ page: 'page', slides: 'screen', threads: 'comment', video: 'video', sources: 'link-external' });
// The rail's document actions (story-actions.js) and the close glyph its panels share.
export const DOCUMENT_ICONS = Object.freeze({ notes: 'note', print: 'printer', download: 'download', publish: 'share', close: 'cross' });
export const TIMELINE_ICONS = Object.freeze({ previous: 'arrow-up', next: 'arrow-down', play: 'video-play', pause: 'video-pause', replay: 'retry', frames: 'grid' });
// Mount points the player fills: the chapter timeline (controls slot) and one button per figure variant (appearance slot).
export const PLAYER_CONTROLS = '<div id="story-player-controls" data-vpkh-no-lightbox></div>';
export const VARIANT_CONTROLS = '<div id="story-variant-controls" data-vpkh-no-lightbox></div>';

const script = (attributes, code) => `<script ${attributes}>${code}</script>`;

function baseDocument({ lang, title, description, keywords, skipLabel, shell }) {
	return `<!doctype html>
<html lang="${escape(lang)}">
<head>
<meta charset="utf-8">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${keywords ? `<meta name="keywords" content="${escape(keywords)}">\n` : ''}<meta name="generator" content="vpk-html">
${buildFaviconLinkBlock()}
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${buildSharedCssBlock()}
${kitFile('story-base.css')}</style>
${CSS_MARKERS.start}
${CSS_MARKERS.end}
</head>
<body data-vpk-layout="story" data-vpk-docnav="off" data-vpk-enhancements="off">
<a class="skip-link" href="#content">${escape(skipLabel)}</a><div class="page">${shell}</div>
</body>
</html>
`;
}

/**
 * Build one story document.
 * @param {object} story
 * @param {string} story.output        Absolute path of the HTML file to write (replaced atomically).
 * @param {string} story.title         Page title and h1.
 * @param {string} story.description   Meta description and intro deck.
 * @param {string} story.eyebrow       Kicker above the title.
 * @param {Array<{id: string, title: string, description: string, body: string, time: number, seconds?: number, href?: string, source?: string, code?: string, notes?: string, figure?: string|{asset?: string, svg?: string, label?: string, replace?: Record<string, string>}}>} story.steps
 *        One entry per chapter; `time` is the figure’s authored position (it need not be a clock second). `notes` is the
 *        step’s speaker notes: shown in the Notes panel, never on the page or in print. `figure` is the step’s own drawing
 *        (story-figures.mjs): inline SVG, or `{ asset: 'diagrams/<name>.html' | 'illustrations/<name>.html' }` read from
 *        the skill’s asset file; a step without one keeps the previous drawing. Figures replace `hero` and get a default
 *        `player`.
 * @param {string} [story.hero]        Figure markup placed in #story-hero, unless the steps carry figures. An anatomy
 *        hero is an empty `<!-- vpk-anatomy-hero:start id="…" src="_figures/….hero.mjs" -->` … `end` region, which the
 *        hero builder fills.
 * @param {string} [story.heroLabel]   Accessible name of the figure region.
 * @param {object} [story.player]      `{ figure, states, duration, playbackRate, variants, loop: { from, label } }`; mounts
 *        the chapter timeline, the figure player and the coded Video view. Omit it for a figure that only follows scroll.
 *        With step figures it defaults to one state per step; fields given here override that default.
 * @param {string} [story.controls]    Controls slot markup (defaults to the player’s timeline mount when a player is set).
 * @param {string} [story.appearance]  Appearance slot markup (defaults to the player’s variant mount when a player is set).
 * @param {string} [story.sourcesHref] Sources link in the reading bar; `sourcesLabel` is its accessible name.
 * @param {string} [story.css]         Document CSS, after the kit’s tokens and before the layout CSS.
 * @param {Array<string|{attributes: string, code: string}>} [story.scripts] Extra runtime, after the kit’s.
 * @param {boolean} [story.audit]      Audit anatomy heroes; a failed audit throws and writes nothing.
 * @returns {Promise<{file: string, bytes: number}>}
 */
export async function buildStory({ steps, hero, heroLabel, player = null, ...story }) {
	if (!story.output || !path.isAbsolute(story.output)) throw new Error('buildStory: output must be an absolute path');
	if (!Array.isArray(steps) || !steps.length || steps.some(step => !step?.id || !Number.isFinite(step.time))) throw new Error('buildStory: every step needs an id and a finite time');
	if (steps.some(step => step.notes !== undefined && typeof step.notes !== 'string')) throw new Error('buildStory: step notes must be a string');
	const figures = buildStepFigures(steps, { heroLabel });
	if (!figures) return writeStory({ ...story, steps, hero, heroLabel, player });
	if (hero !== undefined) throw new Error('buildStory: steps that carry figures replace hero; pass one or the other');
	return writeStory({
		...story, steps, hero: figures.hero, heroLabel: figures.label, player: stepFiguresPlayer(steps, player ?? {}),
		appearance: story.appearance ?? '', css: `${figures.css}\n${story.css ?? ''}`,
		readingHint: story.readingHint ?? `${steps.length} steps, ${figures.model.labels.length} figures. Scroll to follow the story.`,
		// The frame loop the player runs on (an anatomy hero would otherwise bring it), then the figure model and runtime, and
		// for a flat chart or diagram the shared chart runtime and the module that mounts it on the shown drawing (an iso
		// still brings them too: the runtime holds its labels at 11 px through the stage's scroll region).
		prelude: [
			script('data-story-frame-loop', `(() => {\n${frameLoopSource()}\ngetFrameLoop(self);\n})();`),
			script('type="application/json" data-story-figures-model', jsonIsland(figures.model)),
			script('data-story-figures-runtime', kitFile('story-figures.js')),
			...(figures.points || figures.iso ? [buildChartInteractionScriptBlock(), script('data-story-figure-points', kitFile('story-figure-points.js'))] : []),
		],
	});
}

async function writeStory({
	output, title, description, eyebrow, steps, hero, heroLabel, player = null,
	controls = player ? PLAYER_CONTROLS : '', appearance = player ? VARIANT_CONTROLS : '',
	sourcesHref = '', sourcesLabel, readingHint, skipLabel = 'Skip to the story', keywords = '', lang = 'en',
	css = '', scripts = [], audit = true, prelude = [],
}) {
	if (typeof hero !== 'string' || !hero.trim()) throw new Error('buildStory: hero markup is required');
	const shell = renderStoryShell({ title, description, eyebrow, steps, hero, heroLabel, controls, appearance, sourcesHref, sourcesLabel, readingHint, icons: icons({ ...MODE_ICONS, ...DOCUMENT_ICONS }) });
	const styles = `${ACCENT_TOKENS_CSS}
${CODE_BLOCK_CSS}
${kitFile('story-player.css')}
${css}
${kitFile('story-layout.css')}
${kitFile('story-timeline.css')}
${kitFile('story-actions.css')}`;
	const runtime = [...prelude, `<!-- vpk-story-runtime:begin -->${script('data-vpk-story-runtime', kitFile('story-layout.js'))}${script('data-vpk-story-actions', kitFile('story-actions.js'))}<!-- vpk-story-runtime:end -->`];
	if (player) {
		const model = { ...player, timelineIcons: icons(TIMELINE_ICONS) };
		runtime.push(`<!-- story-player-runtime:begin -->${[
			script('type="application/json" data-story-player-model', jsonIsland(model)),
			script('data-story-timeline-motion', `window.vpkTimelineMotion=(${createTimelineMotion.toString()})(${resolveMagneticAxisOffset.toString()});`),
			script('data-story-timeline-runtime', kitFile('story-timeline.js')),
			script('data-story-player-runtime', kitFile('story-player.js')),
			// The exporter fills this island in the copy it serves; the file on disk never carries a credential.
			script('type="application/json" data-vpk-video-export', jsonIsland({})),
			script('data-vpk-video-view', kitFile('video-view.js')),
		].join('')}<!-- story-player-runtime:end -->`);
	}
	for (const extra of scripts) runtime.push(typeof extra === 'string' ? extra : script(extra.attributes, extra.code));

	const staging = path.join(path.dirname(output), `.${path.basename(output, '.html')}.build.html`);
	let html = baseDocument({ lang, title, description, keywords, skipLabel, shell });
	html = html.replace('</head>', () => `<style data-vpk-story-css>${styles}</style></head>`);
	fs.writeFileSync(staging, html);
	try {
		const result = await buildHeroFile(staging, { audit });
		if (!result.ok) throw new Error(`Anatomy audit failed (${result.auditFailures} findings)`);
		html = runRuntimePipeline(fs.readFileSync(staging, 'utf8'), { filePath: output, kind: 'artifact' }).html;
		// The kit runtime follows the theme and figure runtimes the pipeline places, so the frame loop exists first.
		const bodyEnd = html.lastIndexOf('</body>');
		html = `${html.slice(0, bodyEnd)}${runtime.join('\n')}${html.slice(bodyEnd)}`;
		fs.writeFileSync(staging, html);
		fs.renameSync(staging, output);
	} finally {
		fs.rmSync(staging, { force: true });
	}
	return { file: output, bytes: Buffer.byteLength(html) };
}
