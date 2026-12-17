import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStory } from '../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs';
import { data } from './eu26-hero.hero.mjs';
import { storySteps } from './story-content.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = name => fs.readFileSync(path.resolve(dir, name), 'utf8');
const file = path.resolve(dir, '../eu26-animation-explained.html');
const contractFile = path.resolve(dir, '../eu26-animation-explained.content.json');

await buildStory({
	output: file,
	title: 'From Done to an endless wall.',
	description: 'How one card drop becomes a celebration, a 3D field, and a world of moving work.',
	eyebrow: 'Jira / Team ’26 Europe / Motion study',
	// The Butter story's cover: the kicker and chip from the eyebrow, a still of each of the first four states and a
	// ruled index in three acts. The page is reached from the vpk-html gallery's local host, so the back button opens it.
	cover: { back: '../../../../index.html', groups: [{ title: 'From drop to completion', from: 'board' }, { title: 'The celebration', from: 'big-burst' }, { title: 'Into an endless wall', from: 'field' }] },
	keywords: 'Team 26 EU, animation, WebGL, confetti, bento',
	skipLabel: 'Skip to animation walkthrough',
	steps: storySteps(data),
	heroLabel: 'Interactive animation study',
	hero: `<!-- vpk-anatomy-hero:start id="eu26-hero" src="_figures/eu26-hero.hero.mjs" -->
<!-- vpk-anatomy-hero:end id="eu26-hero" -->`,
	// After 27 the wall keeps scrolling on its own clock until paused (the motion model’s wall start).
	player: { figure: 'eu26-hero', states: data.states, duration: data.duration, playbackRate: data.playbackRate, variants: data.variants.map(variant => ({ ...variant, title: variant.title.replace(' model', '') })), loop: { from: data.motion.wall.start, label: 'Wall scrolling' } },
	sourcesHref: 'https://bitbucket.org/atlassian/jira-team-eu26-motion/src/8588b00ff81cb5e8341a462158c747c6d990667c/components/projects/jira-team-eu26-end/finale/',
	sourcesLabel: 'Sources (opens the finale source)',
	css: `:root{--eu26-light-core:var(--paper)}[data-theme="dark"]{--eu26-light-core:var(--body-text)}
#story-hero [data-vpk-engine="anatomy-hero"] .iso-plate-corners,#story-hero [data-vpk-engine="anatomy-hero"] figcaption{display:none!important}
#story-hero svg *{transition:none!important;animation:none!important}
@media print{[data-eu26-cursor-layer]{display:none!important}}
${read('eu26-figure.css')}`,
});

const contract = JSON.parse(read('../eu26-animation-explained.content.json'));
contract.brief.figure_engine = 'anatomy-hero';
contract.brief.figure_engine_source = 'user';
contract.brief.figures = [{ id: 'eu26-hero', kind: 'explainer', engine: 'anatomy-hero', tier: 'hero', job: 'One anchored animation follows the reader through twelve states in Page, Slides and Video views.' }];
contract.brief.length_target = 'Two-column Page (stacked below 1024px), Slides and Video; twelve states and a chapter rail.';
contract.brief.size_budget_kb = 5000;
contract.brief.explicit_deviations = [
	'User asked for two columns: text left, the figure right on a paper card with a live readout; stacked on narrow screens. Paper is the only style. Each step quotes real source.',
	'The user requested orange accents, border light and a directional gradient. These override fixed-camera and grayscale anatomy defaults; all cover artwork and diagram labels are omitted.',
	'Authored camera shots coordinate focus, zoom and angles. Navigation blends poses directly; scrolling and scrubbing seek exact time. Reduced motion selects still states.',
	'Play runs a 20-second sequence, then one irregular masonry field continues until paused. A bounded pool recycles individual cards without cloning neighboring layouts.',
	'The new reading layout omits optional floating enhancement chrome and owns its navigation. Shared embedded fonts, theme, figure runtime and offline delivery remain.',
	'The user requested a right-side chapter navigator with one-pixel ticks anchored at their right edge and expanding toward the left. Navigation shows chapter names without timestamps; Chapters opens the full chapter list.',
	'The supplied marks.mov reference guides the ruler interaction. The orange indicator occupies a real tick; a magnetic approach and local proximity wave use a stationary native input, exact authored time and reduced-motion stillness.',
	'A single chapter image follows scrolling. Video remains a coded HTML preview; only Share → Generate MP4 requests a Hyperframes render.',
];
contract.brief.assumptions = ['This artifact is the first document built on the vpk-html story kit (.agents/skills/vpk-html/scripts/story/).', 'Page, Slides and Video share one continuous hero and state model because each chapter builds on the preceding motion; switching modes preserves the selected step.'];
contract.brief.evidence = [...new Set([...(contract.brief.evidence || []), 'Heerich interactive guide inspected 31 October 2026 for generous diagram framing and editorial reading rhythm: https://meodai.github.io/heerich/', 'Supplied timeline.mp4: 13.056 seconds, 1280x720 at 60fps. Its graduated ruler and large filmstrip inform the vertical adaptation. https://www.pengzhe.ng/#timeline'])];
contract.brief.acceptance_checks = ['check-placeholders', 'verify', 'check-html', 'check-content', 'buildStory audits the hero during the build (audit: true)', 'build-hero.mjs --audit-only _figures/eu26-hero.hero.mjs', 'check-figures --strict', 'check-layout --strict', 'seven browser/model suites', 'deferred export service tests with a fake runner', 'light and dark desktop/mobile review', 'pnpm run lint', 'pnpm run typecheck'];
fs.writeFileSync(contractFile, JSON.stringify(contract, null, 2) + '\n');
console.log(`Built the anchored story: ${file}`);
