const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const jsonIsland = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export const STORY_MODES = Object.freeze([['page', 'Page', 'page'], ['carousel', 'Slides', 'slides'], ['lifeline', 'X Threads', 'threads'], ['theater', 'Video', 'video']]);

// Document actions in the rail's tools group. Download needs an http(s) origin and Publish a VPK host, so both start
// hidden and inert; story-actions.js reveals them once the document knows where it is served from.
export const DOCUMENT_ACTIONS = Object.freeze([
	['notes', 'Notes', 'Notes', ' aria-expanded="false" aria-controls="story-notes"'],
	['print', 'Export to PDF', 'Export to PDF', ''],
	['download', 'Download HTML', 'Download', ' hidden inert'],
	['publish', 'Publish to GitHub Gist', 'Publish to Gist', ' aria-haspopup="dialog" hidden inert'],
]);

// The notes panel floats over the page (position: fixed), so opening it never moves the figure or the reading line.
function renderNotesPanel(icons) {
	return `<section id="story-notes" class="story-notes story-panel" data-story-notes aria-labelledby="story-notes-title" hidden inert>
		<div class="story-panel-head"><p id="story-notes-title" class="story-panel-title">Notes</p><button type="button" class="story-panel-close" data-story-notes-close aria-label="Close notes" data-tip="Close">${icons.close || 'Close'}</button></div>
		<p class="story-notes-step" data-story-notes-step></p>
		<div class="story-notes-authored" data-story-notes-authored></div>
		<label class="story-notes-label" for="story-notes-mine">Your notes for this document</label>
		<textarea id="story-notes-mine" class="story-notes-mine" data-story-notes-mine rows="5" spellcheck="true"></textarea>
		<p class="story-notes-status" data-story-notes-status role="status"></p>
	</section>`;
}

// Publishing is outward-facing, so the dialog confirms first and shows the result or the refusal in place.
function renderPublishDialog(icons) {
	return `<dialog class="story-dialog story-panel" data-story-publish aria-labelledby="story-publish-title" aria-describedby="story-publish-body">
		<div class="story-panel-head"><p id="story-publish-title" class="story-panel-title">Publish to GitHub Gist</p><button type="button" class="story-panel-close" data-story-publish-cancel aria-label="Close" data-tip="Close">${icons.close || 'Close'}</button></div>
		<p id="story-publish-body" class="story-dialog-body" data-story-publish-body>This creates a secret gist from this document’s file. Anyone with the link can read it. The publish preflight scan runs first and stops the publish if it finds a problem.</p>
		<p class="story-dialog-error" data-story-publish-error role="alert" hidden></p>
		<div class="story-dialog-result" data-story-publish-result hidden inert><label class="story-notes-label" for="story-publish-url">Gist link</label><div class="story-dialog-url"><input id="story-publish-url" data-story-publish-url type="text" readonly><button type="button" class="story-dialog-button" data-story-publish-copy>Copy link</button></div></div>
		<p class="story-dialog-status" data-story-publish-status role="status"></p>
		<div class="story-dialog-actions"><button type="button" class="story-dialog-button" data-story-publish-cancel>Cancel</button><button type="button" class="story-dialog-button story-dialog-primary" data-story-publish-confirm>Publish</button></div>
	</dialog>`;
}

export function renderStoryShell({ title, description, eyebrow, steps, hero, heroLabel = 'Interactive figure', controls = '', appearance = '', sourcesHref = '', sourcesLabel = 'Sources (opens in a new tab)', readingHint = `One drawing. ${steps.length} moments. Scroll to follow the work.`, icons = {} }) {
	// The reading controls live in the rail column above the chapter ticks: view modes, sources, theme. Icon buttons carry
	// their names in aria-label and a hover title, so the stack stays one tick-rail wide.
	const modes = STORY_MODES.map(([id, label, icon]) => [id, label, icons[icon]]);
	return `<main id="content" tabindex="-1" data-vpk-story data-story-mode="page">
	<nav class="story-bar" aria-label="Reading controls">
		<div class="story-modes" role="group" aria-label="View mode">${modes.map(([id, label, icon]) => `<button type="button" data-story-mode="${id}" aria-pressed="${id === 'page'}" aria-label="${label}" data-tip="${label}">${icon || escape(label)}</button>`).join('')}</div>
		<div class="story-tools">${sourcesHref ? `<a class="story-sources" href="${escape(sourcesHref)}" target="_blank" rel="noopener" aria-label="${escape(sourcesLabel)}" data-tip="Sources">${icons.sources || 'Sources'}</a>` : ''}${DOCUMENT_ACTIONS.map(([id, label, tip, extra]) => `<button type="button" class="story-doc-action" data-story-doc="${id}" aria-label="${label}" data-tip="${tip}"${extra}>${icons[id] || escape(tip)}</button>`).join('')}<div data-story-theme data-tip="Theme"></div></div>
		<p class="story-doc-status" data-story-doc-status role="status"></p>
	</nav>
	${renderNotesPanel(icons)}
	${renderPublishDialog(icons)}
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
		<div class="story-reading" data-story-steps>
			<div class="story-thread-labels" aria-hidden="true"><span>Step</span><span></span><span>Time</span></div>
			<header class="story-intro"><p class="story-kicker">${escape(eyebrow)}</p><h1>${escape(title)}</h1><p class="story-deck">${escape(description)}</p><p class="story-reading-hint">${escape(readingHint)}</p><a class="story-start" href="#${escape(steps[0].id)}" data-story-jump="0">Begin the story <span aria-hidden="true">↓</span></a></header>
			${steps.map((step, index) => `<article id="${escape(step.id)}" class="story-step" data-story-step data-story-index="${index}" aria-labelledby="${escape(step.id)}-heading">
				<p class="story-step-kicker"><span class="story-step-index">${String(index + 1).padStart(2, '0')}</span> / ${String(steps.length).padStart(2, '0')} <span class="story-step-time">${(step.seconds ?? step.time).toFixed(1)}s</span></p>
				<h2 id="${escape(step.id)}-heading">${escape(step.title)}</h2><p class="story-step-summary">${escape(step.description)}</p>
				<details class="story-step-detail" open><summary>How it works</summary><div class="story-step-body"><p>${escape(step.body)}</p>${step.code || ''}${step.href && !step.code ? `<a class="story-step-link" href="${escape(step.href)}">${escape(step.source)} <span aria-hidden="true">↗</span></a>` : ''}</div></details>
				<a class="story-step-play" href="#${escape(step.id)}" data-story-jump="${index}">View this moment <span aria-hidden="true">↗</span></a>${step.notes ? `
				<aside class="speaker-notes" aria-hidden="true" hidden>${escape(step.notes)}</aside>` : ''}
			</article>`).join('')}
		</div>
	</div>
	${controls}
	<script type="application/json" data-vpk-story-model>${jsonIsland({ mode: 'page', steps: steps.map(({ id, title, time }) => ({ id, title, time })) })}</script>
</main>`;
}
