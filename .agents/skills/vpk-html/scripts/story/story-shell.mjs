const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const jsonIsland = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export const STORY_MODES = Object.freeze([['page', 'Page', 'page'], ['carousel', 'Slides', 'slides'], ['lifeline', 'X Threads', 'threads'], ['theater', 'Video', 'video']]);

export function renderStoryShell({ title, description, eyebrow, steps, hero, heroLabel = 'Interactive figure', controls = '', appearance = '', sourcesHref = '', sourcesLabel = 'Sources (opens in a new tab)', readingHint = `One drawing. ${steps.length} moments. Scroll to follow the work.`, icons = {} }) {
	// The reading controls live in the rail column above the chapter ticks: view modes, sources, theme. Icon buttons carry
	// their names in aria-label and a hover title, so the stack stays one tick-rail wide.
	const modes = STORY_MODES.map(([id, label, icon]) => [id, label, icons[icon]]);
	return `<main id="content" tabindex="-1" data-vpk-story data-story-mode="page">
	<nav class="story-bar" aria-label="Reading controls">
		<div class="story-modes" role="group" aria-label="View mode">${modes.map(([id, label, icon]) => `<button type="button" data-story-mode="${id}" aria-pressed="${id === 'page'}" aria-label="${label}" data-tip="${label}">${icon || escape(label)}</button>`).join('')}</div>
		<div class="story-tools">${sourcesHref ? `<a class="story-sources" href="${escape(sourcesHref)}" target="_blank" rel="noopener" aria-label="${escape(sourcesLabel)}" data-tip="Sources">${icons.sources || 'Sources'}</a>` : ''}<div data-story-theme data-tip="Theme"></div></div>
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
		<section class="story-video" data-story-video hidden inert aria-label="Video preview">
			<button type="button" data-video-action="generate" class="story-video-generate">Generate video</button>
			<div class="story-video-timeline" data-video-timeline></div>
			<p class="story-video-status" data-video-status role="status"></p><a class="story-video-download" data-video-download hidden download>Download video</a>
		</section>
		<div class="story-reading" data-story-steps>
			<div class="story-thread-labels" aria-hidden="true"><span>Step</span><span></span><span>Time</span></div>
			<header class="story-intro"><p class="story-kicker">${escape(eyebrow)}</p><h1>${escape(title)}</h1><p class="story-deck">${escape(description)}</p><p class="story-reading-hint">${escape(readingHint)}</p><a class="story-start" href="#${escape(steps[0].id)}" data-story-jump="0">Begin the story <span aria-hidden="true">↓</span></a></header>
			${steps.map((step, index) => `<article id="${escape(step.id)}" class="story-step" data-story-step data-story-index="${index}" aria-labelledby="${escape(step.id)}-heading">
				<p class="story-step-kicker"><span class="story-step-index">${String(index + 1).padStart(2, '0')}</span> / ${String(steps.length).padStart(2, '0')} <span class="story-step-time">${(step.seconds ?? step.time).toFixed(1)}s</span></p>
				<h2 id="${escape(step.id)}-heading">${escape(step.title)}</h2><p class="story-step-summary">${escape(step.description)}</p>
				<details class="story-step-detail" open><summary>How it works</summary><div class="story-step-body"><p>${escape(step.body)}</p>${step.code || ''}${step.href && !step.code ? `<a class="story-step-link" href="${escape(step.href)}">${escape(step.source)} <span aria-hidden="true">↗</span></a>` : ''}</div></details>
				<a class="story-step-play" href="#${escape(step.id)}" data-story-jump="${index}">View this moment <span aria-hidden="true">↗</span></a>
			</article>`).join('')}
		</div>
	</div>
	${controls}
	<script type="application/json" data-vpk-story-model>${jsonIsland({ mode: 'page', steps: steps.map(({ id, title, time }) => ({ id, title, time })) })}</script>
</main>`;
}
