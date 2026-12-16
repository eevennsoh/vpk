import { shortcutHints } from './story-keycaps.mjs';
import { inlineIcon, inlineProductIcon, inlineThirdPartyIcon } from '../icons.mjs';

const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const jsonIsland = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export const STORY_MODES = Object.freeze([['page', 'Page', 'page'], ['carousel', 'Slides', 'slides'], ['lifeline', 'X Threads', 'threads'], ['theater', 'Video', 'video']]);
export const MODE_ICONS = Object.freeze({ page: 'page', slides: 'screen', threads: 'comment', video: 'video', sources: 'link-external' });
// The rail's document actions (story-actions.js).
export const DOCUMENT_ICONS = Object.freeze({ share: 'share', download: 'download', chapters: 'grid' });
export const TIMELINE_ICONS = Object.freeze({ previous: 'arrow-up', next: 'arrow-down', play: 'video-play', pause: 'video-pause', replay: 'retry', fullscreen: 'fullscreen-enter', exitFullscreen: 'fullscreen-exit' });

function loomTimestamp(url) {
	const seconds = url?.searchParams.get('t');
	if (!/^(?:www\.)?loom\.com$/.test(url?.hostname) || !/^\d+$/.test(seconds)) return '';
	return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

// A quote follows the key point pattern: the ADS quotation mark in the 12px icon column, the words and then the
// attribution in the label column. The attribution reads like a key point's meta line: the speaker (as a user tag when
// the story has their avatar), a dot, then the source and Loom moment as the link.
export function renderStoryQuote({ text, author, href, source }, people = {}) {
	const stamp = href && loomTimestamp(URL.parse(href));
	const caption = [source, stamp].filter(Boolean).join(' · ');
	const by = people[author] ? mentionTag(author, author, people[author]) : `<span class="story-quote-author">${escape(author)}</span>`;
	const origin = href
		? `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape([author, caption, 'opens in a new tab'].filter(Boolean).join(', '))}">${escape(caption || 'Source')}</a>`
		: caption ? `<span>${escape(caption)}</span>` : '';
	return `<figure class="story-quote" data-vpkh-no-lightbox>${QUOTE_ICON}
		<blockquote${href ? ` cite="${escape(href)}"` : ''}>${escape(text)}</blockquote>
		<figcaption>${[by, origin].filter(Boolean).join('<span aria-hidden="true">·</span>')}</figcaption>
	</figure>`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PROVIDERS = [[/(^|\.)slack\.com$/, 'Slack'], [/(^|\.)loom\.com$/, 'Loom'], [/(^|\.)bitbucket\.org$/, 'Bitbucket'], [/(^|\.)github\.com$/, 'GitHub'], [/(^|\.)figma\.com$/, 'Figma']];

// The provider a link points at, for an update whose author named no source; an unknown provider reads as its host, so
// the evidence link still shows.
export function linkProvider(href) {
	const url = URL.parse(href ?? '');
	if (!url) return '';
	const host = url.hostname.replace(/^www\./, '');
	if (/\.atlassian\.net$/.test(host)) return url.pathname.startsWith('/wiki') ? 'Confluence' : 'Jira';
	return PROVIDERS.find(([pattern]) => pattern.test(host))?.[1] ?? host;
}

// An ISO day (2026-12-14) reads as 14 Dec 2026 and keeps its machine value.
function renderDay(date) {
	const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '') ?? [];
	return year ? `<time datetime="${date}">${Number(day)} ${MONTHS[month - 1]} ${year}</time>` : '';
}

// ADS glyphs mark each kind: an open task for a suggested step, a decision for a recorded decision or update.
const STEP_ICON = inlineIcon('task-to-do', { className: 'story-key-point-icon' });
const UPDATE_ICON = inlineIcon('node', { className: 'story-key-point-icon' });
const QUOTE_ICON = inlineIcon('quotation-mark', { className: 'story-quote-icon' });

// A person as a VPK user tag: their avatar (or initial) in a pill, the name as written, the full name for assistive tech.
function mentionTag(label, name, person) {
	const face = person?.avatar ? `<img src="${escape(person.avatar)}" alt="" width="16" height="16">` : `<span class="story-mention-initial" aria-hidden="true">${escape(name.charAt(0))}</span>`;
	return `<span class="story-mention" data-slot="tag" data-type="user"${label === name ? '' : ` title="${escape(name)}" aria-label="${escape(name)}"`}>${face}<span>${escape(label)}</span></span>`;
}

// Every known person in escaped text becomes a user tag, by full name or by the name before their surname. Markup that
// shortcutHints added is left alone.
export function mentionPeople(html, people = {}) {
	const names = Object.keys(people).flatMap(name => {
		const given = name.split(' ').slice(0, -1).join(' ');
		return given ? [[name, name], [given, name]] : [[name, name]];
	}).sort((a, b) => b[0].length - a[0].length);
	if (!names.length) return html;
	const pattern = new RegExp(`(?<![\\w@])(${names.map(([label]) => escape(label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w])`, 'g');
	const full = Object.fromEntries(names.map(([label, name]) => [escape(label), name]));
	return html.split(/(<[^>]+>)/).map(part => (part.startsWith('<') ? part : part.replace(pattern, label => mentionTag(full[label] === label ? full[label] : label.replaceAll('&amp;', '&'), full[label], people[full[label]])))).join('');
}

// Suggested steps and Decisions and updates: what the reader does next and what changed, each linked to its evidence.
export function renderKeyPoints({ suggestedSteps = [], updates = [] } = {}, heading = 'h3', people = {}) {
	if (!suggestedSteps.length && !updates.length) return '';
	const next = suggestedSteps.length ? `<div class="story-key-points" data-key-points="steps"><${heading}>Suggested steps</${heading}>
			<ul role="list">${suggestedSteps.map(step => `<li>${STEP_ICON}<p>${mentionPeople(shortcutHints(escape(step)), people)}</p></li>`).join('')}</ul></div>` : '';
	const log = updates.length ? `<div class="story-key-points" data-key-points="updates"><${heading}>Decisions and updates</${heading}>
			<ul role="list">${updates.map(({ text, author, date, source, href }) => {
		const origin = source || linkProvider(href);
		// When the line already tags its author, the meta line does not repeat them.
		const body = mentionPeople(shortcutHints(escape(text)), people);
		const tagged = people[author] && body.includes(`title="${escape(author)}"`) || body.includes(`<span>${escape(author)}</span>`);
		const by = !author || tagged ? '' : people[author] ? mentionTag(author, author, people[author]) : `<span class="story-update-author">${escape(author)}</span>`;
		const link = origin && href ? `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(origin + ', opens in a new tab')}">${escape(origin)}</a>` : escape(origin);
		const meta = [by, renderDay(date), link].filter(Boolean).join('<span aria-hidden="true"> · </span>');
		return `<li>${UPDATE_ICON}<p>${body}</p>${meta ? `<p class="story-update-meta">${meta}</p>` : ''}</li>`;
	}).join('')}</ul></div>` : '';
	return next + log;
}

// Sources lists the main link first, then any `sources` entries ({ href, label, detail }), such as the thread a decision
// came from, so every place an update links to also appears here.
function citationRenderer(fallbackIcon) {
	const link = ({ href, label, detail }) => {
		const url = URL.parse(href);
		const host = url?.hostname.replace(/^www\./, '');
		const provider = host === 'loom.com' ? 'Loom' : host === 'bitbucket.org' ? 'Bitbucket' : /(^|\.)slack\.com$/.test(host) ? 'Slack' : host;
		const logo = provider === 'Loom' || provider === 'Bitbucket' ? inlineProductIcon(provider.toLowerCase()) : provider === 'Slack' ? inlineThirdPartyIcon('slack') : '';
		const timestamp = loomTimestamp(url);
		const revision = provider === 'Bitbucket' ? url.pathname.match(/\/src\/([a-f0-9]{7,40})(?:\/|$)/i)?.[1].slice(0, 7) : '';
		const metadata = detail || timestamp || revision;
		const title = label || provider || href;
		const name = [provider !== title && provider, title, metadata, 'opens in a new tab'].filter(Boolean).join(', ');
		return `<li><a class="story-smart-link" href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(name)}">${logo || fallbackIcon}<span>${escape(title)}</span>${metadata ? ` <small>${escape(metadata)}</small>` : ''}</a></li>`;
	};
	return (href, label, detail, heading = 'h3', more = []) => {
		const links = [href && { href, label, detail }, ...more].filter(entry => entry?.href);
		if (!links.length) return '';
		return `<div class="story-reference"><${heading}>Sources</${heading}>
			<ul role="list">${links.map(link).join('')}</ul>
		</div>`;
	};
}

function chapterPicker(title, steps, icon) {
	return `<div class="story-chapter-picker" data-vpkh-no-lightbox>
		<button type="button" class="story-chapter-trigger" popovertarget="story-chapters" aria-label="Chapters" aria-controls="story-chapters" aria-expanded="false" data-tip="Chapters">${icon}</button>
		<nav id="story-chapters" popover="auto" aria-label="Chapter index">
			<div class="story-chapter-list" inert>
				<strong>${escape(title)}</strong>
				${steps.map((step, index) => `<button type="button" data-story-jump="${index}"><span>1.${index + 1}</span><span>${escape(step.title)}</span></button>`).join('\n\t\t\t\t')}
			</div>
		</nav>
	</div>`;
}

export function renderStoryChapter(step, index, total, { twitter = false, sourceIcon, people } = {}) {
	const cite = citationRenderer(sourceIcon || '↗');
	return `<article id="${escape(step.id)}" class="story-step" data-story-step data-story-index="${index}" aria-labelledby="${escape(step.id)}-heading">
				<p class="story-step-kicker"><span class="story-step-index">${String(index + 1).padStart(2, '0')}</span> / ${String(total).padStart(2, '0')}${twitter ? `<span class="story-step-time">${(step.seconds ?? step.time).toFixed(1)}s</span>` : ''}</p>
				<h2 id="${escape(step.id)}-heading">${escape(step.title)}</h2><p class="story-step-summary">${shortcutHints(escape(step.description))}</p>
				<details class="story-step-detail" open><summary>How it works</summary><div class="story-step-body"><p>${shortcutHints(escape(step.body))}</p>${step.quote ? renderStoryQuote(step.quote, people) : ''}${step.code || ''}</div></details>
				${renderKeyPoints(step, 'h3', people)}${cite(step.href, step.source, step.sourceDetail, 'h3', step.sources)}
			</article>`;
}

export function renderStoryShell({ title, description, eyebrow, steps, hero, heroLabel = 'Interactive figure', controls = '', appearance = '', sourcesHref = '', sourcesLabel, sourcesDetail, sources = [], suggestedSteps, updates, people = {}, readingHint = `One drawing. ${steps.length} moments. Scroll to follow the work.`, twitter = false, icons = {} }) {
	const cite = citationRenderer(icons.sources || '↗');
	const modes = STORY_MODES.filter(([id]) => id !== 'lifeline' || twitter).map(([id, label, icon]) => [id, label, icons[icon]]);
	return `<main id="content" tabindex="-1" data-vpk-story data-story-mode="page">
	<nav class="story-bar" aria-label="Reading controls">
		<div class="story-modes" role="group" aria-label="View mode">${modes.map(([id, label, icon]) => `<button type="button" data-story-mode="${id}" aria-pressed="${id === 'page'}" aria-label="${label}" data-tip="${label}">${icon || escape(label)}</button>`).join('')}</div>
		<div class="story-tools">
			<div data-story-theme data-tip="Theme"></div>
			<div class="story-share" hidden inert>
				<button type="button" class="story-doc-action" data-story-doc="share" aria-label="Share" aria-haspopup="menu" aria-expanded="false" aria-controls="story-share-menu">${icons.share || 'Share'}</button>
				<div id="story-share-menu" role="menu" aria-label="Share" hidden>
					<button type="button" role="menuitem" tabindex="-1" data-share-html>${icons.download || ''}Download HTML</button>
					<button type="button" role="menuitem" tabindex="-1" data-share-mp4 hidden>${icons.video || ''}<span>Generate MP4</span></button>
					<span data-share-message hidden></span>
				</div>
			</div>
		</div>
		<p class="story-doc-status" data-story-doc-status role="status"></p>
	</nav>
	<div class="story-layout">
		<aside class="story-stage" data-story-stage aria-label="Anchored animation">
			<div class="story-figure">
				${appearance ? `<div class="story-stage-heading">${appearance}</div>` : ""}
				<section id="story-hero" class="story-hero" aria-label="${escape(heroLabel)}">
${hero}
</section>
			</div>
		</aside>
		<!-- Generate video, its status and its download only work with a local exporter, so they start hidden and inert;
		video-view.js reveals Generate when the served copy fills the data-vpk-video-export island with an endpoint. -->
		<section class="story-video" data-story-video hidden inert aria-label="Video preview">
			<button type="button" data-video-action="generate" class="story-video-generate" hidden inert>Generate video</button>
			<div class="story-video-timeline" data-video-timeline></div>
			<p class="story-video-status" data-video-status role="status" hidden inert></p><a class="story-video-download" data-video-download hidden inert download>Download video</a>
		</section>
		<div class="story-reading" data-story-steps>${twitter ? `
			<div class="story-thread-labels" aria-hidden="true"><span>Step</span><span></span><span>Time</span></div>` : ''}
			<header class="story-intro"><p class="story-kicker">${escape(eyebrow)}</p><h1>${escape(title)}</h1><p class="story-deck">${shortcutHints(escape(description))}</p><p class="story-reading-hint">${shortcutHints(escape(readingHint))}</p>${renderKeyPoints({ suggestedSteps, updates }, 'h2', people)}${cite(sourcesHref, sourcesLabel, sourcesDetail, 'h2', sources)}<a class="story-start" href="#${escape(steps[0].id)}" data-story-jump="0">Begin the story <span aria-hidden="true">↓</span></a></header>
			${steps.map((step, index) => renderStoryChapter(step, index, steps.length, { twitter, sourceIcon: icons.sources, people })).join('')}
		</div>
	</div>
	${controls}
	${controls && steps.length > 1 ? chapterPicker(title, steps, icons.chapters) : ''}
	<script type="application/json" data-vpk-story-model>${jsonIsland({ mode: 'page', steps: steps.map(({ id, title, time }) => ({ id, title, time })) })}</script>
</main>`;
}
