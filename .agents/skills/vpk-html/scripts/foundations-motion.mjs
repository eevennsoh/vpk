import { MOTION_TOKENS } from './motion-tokens.mjs';
import { ENTRY, REST_MOTION } from './iso/accent.mjs';
import { spring, tween, SELECT_MS, selectDelay, LIVE_CLEAR_MS } from './iso/runtime.mjs';

const token = name => `${name} · ${MOTION_TOKENS[name]}`;
const purposes = {
	'--vpk-ui-out': 'UI entrance and exit curve', '--vpk-ui-move': 'In-place movement curve',
	'--vpk-dur-fast': 'Small feedback and docnav arc', '--vpk-dur-slide-out': 'Surface exit',
	'--vpk-dur-pop': 'Tooltip, preview and incoming panel', '--vpk-dur-menu': 'Menu and compact Contents entrance',
	'--vpk-dur-switch': 'Step figure crossfade and tab underline', '--vpk-dur-chapter': 'Continuous chapter seek',
	'--vpk-dur-press': 'Press acknowledgement', '--vpk-dur-release': 'Press release',
	'--vpk-dur-hover': 'Hover color and opacity, with ease', '--vpk-dur-panel': 'Lightbox entrance',
	'--ease-out': 'Authored artwork entrance curve', '--ease-in-out': 'Authored artwork movement curve',
	'--vpk-dur-enter': 'Illustrative text and chart reveal', '--vpk-stagger': 'Illustrative stagger per item, capped at five for document text',
	'--vpk-chart-draw-duration': 'Chart line draw', '--vpk-chart-grow-duration': 'Chart bar growth',
	'--vpk-chart-pulse-duration': 'Single focal pulse', '--vpk-enter-y': 'Illustrative text entrance distance',
	'--vpk-enter-blur': 'Optional text focus entrance, never on figures',
};

export const samplerRecipes = [
	{ id: 'menu', name: 'Share menu entrance', kind: 'menu', duration: '--vpk-dur-menu', curve: '--vpk-ui-out', from: 'scale(.97)', to: 'scale(1)', detail: `Watch the menu settle from scale .97 to 1 in ${MOTION_TOKENS['--vpk-dur-menu']}. Compare the quick start with linear motion.`, compare: 'Same menu · linear', compareCurve: 'linear' },
	{ id: 'move', name: 'In-place movement', kind: 'move', duration: '--vpk-dur-switch', curve: '--vpk-ui-move', detail: `Both shapes travel the same distance in ${MOTION_TOKENS['--vpk-dur-switch']}. Compare a balanced move with an entrance curve.`, compare: 'Same path · UI out', compareCurve: '--vpk-ui-out' },
	{ id: 'press', name: 'Press and release', kind: 'press', duration: '--vpk-dur-press', curve: '--vpk-ui-out', from: 'scale(1)', to: 'scale(.97)', detail: `Press takes ${MOTION_TOKENS['--vpk-dur-press']} to scale to .97. Release returns to 1 in ${MOTION_TOKENS['--vpk-dur-release']}.`, compare: 'Release', compareDuration: '--vpk-dur-release' },
	{ id: 'draw', name: 'Chart line draw', kind: 'draw', duration: '--vpk-chart-draw-duration', curve: '--ease-out', detail: `Trace a line in ${MOTION_TOKENS['--vpk-chart-draw-duration']} beside a bar growing in ${MOTION_TOKENS['--vpk-chart-grow-duration']}. These are illustrative timings.`, compare: 'Chart bar grow', compareDuration: '--vpk-chart-grow-duration' },
	{ id: 'chapter', name: 'Continuous chapter playhead', kind: 'chapter', duration: '--vpk-dur-chapter', curve: '--vpk-ui-move', detail: 'Continuous model seek versus step figure opacity crossfade', compare: 'Step figure crossfade', compareDuration: '--vpk-dur-switch', compareCurve: '--vpk-ui-out' },
];

const recipes = [
	['Press / release', `${token('--vpk-dur-press')} / ${token('--vpk-dur-release')}`, token('--vpk-ui-out'), 'Scale 1 → .97 → 1, glyph or decorative child only', 'shared.mjs, pointer press', 'Keyboard immediate, reduced motion keeps color'],
	['Hover / search', token('--vpk-dur-hover'), 'ease', 'Color / opacity only, search filtering is immediate', 'shared.mjs, chart-css.mjs, gallery, fine pointer', 'Keys and reduced motion immediate'],
	['Tooltip', `${token('--vpk-dur-pop')} in / ${token('--vpk-dur-slide-out')} out`, token('--vpk-ui-out'), 'Opacity + 8px from trigger, zero opening delay', 'story-timeline.css, pointer hover', 'Focus immediate, next tooltip skips animation within 120ms'],
	['Share menu', `${token('--vpk-dur-menu')} in / ${token('--vpk-dur-slide-out')} out`, token('--vpk-ui-out'), 'Opacity + scale .97 → 1, bottom right origin wide and top right compact', 'story-actions.css, pointer / touch', 'Keys immediate, reduced motion opacity only over 120ms, click or tap to toggle'],
	['Chapter preview', `${token('--vpk-dur-pop')} in / ${token('--vpk-dur-slide-out')} out`, token('--vpk-ui-out'), 'Page translateX 4px + scale .97 from right center, Video ±4px Y from center bottom / top', 'story-timeline.css, hover', 'Focus, scrubbing and reduced motion immediate'],
	['Chapter picker', `${token('--vpk-dur-menu')} in / ${token('--vpk-dur-slide-out')} out`, token('--vpk-ui-out'), 'Keep the right edge beside the grid button. Fade and scale together from 94% to full size, then reverse on close.', 'story-timeline.css #story-chapters, grid button beneath the vertical ruler', 'Keyboard and reduced motion settle immediately. Escape returns focus to the grid button.'],
	['Butter index links', token('--vpk-dur-switch'), 'ease-in', 'Underline the title on hover. Keep the number and text stationary.', 'Butter opening.css, fine pointer', 'Focus and reduced motion are immediate.'],
	['Step figure switch', token('--vpk-dur-switch'), token('--vpk-ui-out'), 'Opacity crossfade, no positional travel', 'story-player.js, story-figures.js, pointer chapter jump', 'Keys, filtering and reduced motion immediate'],
	['Continuous chapter seek', token('--vpk-dur-chapter'), token('--vpk-ui-move'), 'Interpolate the model playhead from its displayed pose', 'story-player.js, pointer chapter jump', 'Keys and reduced motion seek directly'],
	['Reading mode bridge', token('--vpk-dur-pop'), token('--vpk-ui-out'), 'Incoming preview opacity + translateY 4px → 0', 'story-layout.js, pointer mode change', 'Keys and reduced motion immediate'],
	['Lightbox', `${token('--vpk-dur-panel')} in / ${token('--vpk-dur-fast')} out`, token('--vpk-ui-out'), 'Opacity + scale .97 → 1', 'inject-enhancements.mjs, pointer open / close', 'Keys and reduced motion immediate'],
	['Docnav arc', token('--vpk-dur-fast'), token('--vpk-ui-move'), 'Stroke dash offset to selected section, scroll jump is immediate', 'docnav.mjs, pointer navigation', 'Keys and reduced motion immediate'],
	['Foundation tab', `${token('--vpk-dur-switch')} underline / ${token('--vpk-dur-pop')} panel`, '--vpk-ui-move underline / --vpk-ui-out panel', 'Underline retargets within one row, incoming panel opacity + 4px', 'foundation-gallery.mjs, pointer / touch', 'Keys, fragment links, resize and reduced motion immediate'],
	['Compact Contents', `${token('--vpk-dur-menu')} open / ${token('--vpk-dur-slide-out')} close`, token('--vpk-ui-out'), 'One measured height, retarget from current height', 'foundation-gallery.mjs, pointer / touch', 'Keys, resize and reduced motion immediate'],
	['Disclosure / search', token('--vpk-dur-fast'), token('--vpk-ui-out'), 'Chevron only, tables and filter results stay still', 'foundation-gallery.css, pointer / touch', 'Keys and reduced motion immediate'],
	['Mode schematic', token('--vpk-dur-switch'), token('--vpk-ui-move'), 'Transform + opacity on internal shapes, fixed 158px frame', 'foundation-gallery.css, pointer / touch', 'Keys and reduced motion immediate, reverse from current pose'],
	['Swatch copy', token('--vpk-dur-hover'), 'ease', 'Color confirmation, status includes copied variable', 'foundation-gallery.mjs, click / tap / keys', 'Keyboard and reduced motion immediate, clipboard fallback remains selectable'],
	['Chart draw / grow / pulse', `${token('--vpk-chart-draw-duration')} / ${token('--vpk-chart-grow-duration')} / ${token('--vpk-chart-pulse-duration')}`, '--ease-out draw/grow, --ease-in-out pulse', 'Stroke dash / scaleY 0 → 1 / opacity pulse, 20ms stagger', 'chart-css.mjs, authored entrance', 'Reduced motion shows settled values, keyboard state changes immediate'],
	['Illustrative text entrance', `${token('--vpk-dur-enter')} + ${token('--vpk-stagger')}`, token('--ease-out'), `${token('--vpk-enter-y')} → 0, opacity, optional ${token('--vpk-enter-blur')} → 0 separately`, 'shared.mjs, document/view entry 0% → 40%', 'Reduced motion fades at 140ms without travel, blur or stagger'],
];

const rail = [
	['Rail spring', 'stiffness 260 · damping 22 · mass .55', 'Dynamic, velocity-preserving spring, no fixed duration', 'story/timeline-motion.mjs advance(), fine pointer', 'Reduced motion and keyboard skip proximity'],
	['Spring integration', '.05s frame cap · 1/240s slices', 'Rest at position error ≤.001 and velocity ≤.01', 'story/timeline-motion.mjs advance()', 'No idle frame loop after settling'],
	['Proximity field', '20px engagement + 26px approach, 8px right inset', 'Smoothstep amount, magnetic axis normalization strength 3', 'story/timeline-motion.mjs target()', 'Pointer only, hit regions remain still'],
	['Tick response', '32px peak · 14px default base · 16px spread', 'Radius clamp(height × .14, 56, 100), falloff power 1.5, Gaussian divisor .65, 4px halo', 'story/timeline-motion.mjs pose()', 'Active opacity 1, idle .46 + .4 × engagement × glow'],
];
const iso = [
	['ISO continuous spring', Object.entries(spring(0)).filter(([name]) => ['k', 'c', 'm', 'eps'].includes(name)).map(([name, value]) => `${name} ${value}`).join(', ') + ', 240Hz substeps', 'Dynamic clock for continuous input, preserves velocity when retargeted', 'iso/runtime.mjs spring() / stepS()', 'Reduced motion goes straight to target'],
	['ISO discrete tween', `${tween(0).dur}ms`, 'EASE_LIFT cubic-bezier(.32, .72, 0, 1), retargets from current value', 'iso/runtime.mjs tween() / tset()', 'Reduced motion goes straight to target'],
	['ISO selection', `${SELECT_MS}ms, ${selectDelay(1, 0)}ms per rank delay`, 'Selection tween and distance-based neighbor stagger', 'iso/runtime.mjs SELECT_MS / selectDelay()', 'Reduced motion skips tween and stagger'],
	['ISO drift / bob curve', 'cubic-bezier(.37, 0, .63, 1)', 'Authored sine-like oscillation, independent from UI curves', 'iso/runtime-css.mjs SINE', 'Pause offscreen and under reduced motion'],
	...Object.entries(ENTRY).map(([name, value]) => [`ENTRY.${name}`, `${value}${name === 'DROP_Z' ? ' world units' : 'ms'}`, ({ PART_MS: 'Layer drop, authored ease-out', STAGGER_MS: 'Gap between starts, drops overlap', DROP_Z: 'Drop height, not screen pixels', ACCENT_HOLD_MS: 'Accent dwell before neutral handoff', HANDOFF_MS: 'Accent fades to neutral', TITLE_FADE_MS: '3D tour title grey → ink', STEP_CAMERA_MS: '3D camera frames the new step' })[name], 'iso/accent.mjs → SVG and 3D engines', 'Manual playback only under reduced motion, settled pose']),
	...Object.entries(REST_MOTION).map(([name, value]) => [`REST_MOTION.${name}`, `${value}${name.endsWith('_MS') ? 'ms' : name.endsWith('_DEG') ? 'deg' : 'px'}`, name === 'IDLE_RESUME_MS' ? 'Idle dwell timer after last input, not an animation' : 'Authored idle movement / period, any input stops it immediately', 'iso/accent.mjs → SVG drift / bob and 3D sway', 'Pause offscreen and under reduced motion']),
];
const examples = [
	['Butter opening overview (example)', '16s shared art period', '--ease-in-out movement, --ease-out highlight / connector', 'Four staggered tiles: reorder, hover, nest, undo, pause offscreen, reduced motion settled', 'artifacts/vpk-html/butter-list-drag/_figures/opening.css, reference only, no library dependency'],
	['Reorder tile', '0 / .4 / .8 / 1.2 / 1.6 / 2 / 2.6 / 3.6 / 16s', 'bo-carry / bo-slide', 'Carry (0,0) → (0,−24) → (72,−60) → (72,−36), neighbors start at 1.2s and hold (−36,18) at 2–2.6s, return by 3.6s', 'Offsets are SVG units, .4–3.6s active window'],
	['Hover tile', '4.4 / 4.8 / 5.2 / 5.6 / 6.6 / 7.6s', 'bo-hover / bo-highlight', 'Hand (21,13) → (−3,−2) at 5.2–6.6s, highlight .15 → 1 at 5.6–6.6s', '4.4–7.6s active window'],
	['Nest tile', '8.4 / 9.2 / 10 / 10.6 / 11.6s', 'bo-drop / bo-flow', 'Join via (−12,−46), land at 10s, connector dash offset 171 → 0 at 10–10.6s', '8.4–11.6s active window'],
	['Undo tile', '12.4 / 12.56 / 12.8 / 12.96 / 13.2 / 13.36 / 13.6 / 13.76s', 'bo-command / bo-z', 'Keys translateY 12px, Z starts .16s later, both return before next period', '12.4–13.76s active window, seamless reset'],
	['Butter dialog (example)', '240ms enter / 140ms exit', '--vpk-ui-out', 'Opacity + scale .97 → 1, centered origin, keyboard and reduced motion immediate', 'Butter local dialog, component transition independent from cover loop'],
	['Butter narrative (example)', '39s media, chapter marks 0 / 14 / 24 / 32s', 'Media clock, not UI easing', 'Independent chapter loops 4.3–13.55s / 11.95–21.8s / 21.7–29.7s / 31–38.5s', 'A recording may back independent loops, before/after stay synchronized'],
];
const clocks = [
	['ISO live announcement', `${LIVE_CLEAR_MS}ms`, 'Clears the committed live message so it does not remain in copied content', 'iso/runtime.mjs LIVE_CLEAR_MS'],
	['Tooltip continuity', '120ms', 'Dwell window for the next tooltip to appear instantly', 'story-timeline.js'],
	['Copy confirmation', '3200ms', 'Status lifetime, does not delay input or animate the interface', 'foundation-gallery.mjs'],
	['Chart resize', '150ms', 'Debounce before rebuilding hit geometry after a scale change >10%', 'chart-runtime.mjs'],
	['Scroll context', '1000ms', 'Context refresh timeout, not a scroll animation', 'story-timeline.js'],
	['ISO idle resume', `${REST_MOTION.IDLE_RESUME_MS}ms`, 'Dwell after input before idle art resumes', 'iso/accent.mjs'],
];

export const motionTables = {
	motionTokens: ['Motion tokens', ['CSS variable', 'Value', 'Purpose'], Object.entries(MOTION_TOKENS).map(([name, value]) => [name, value, purposes[name] || 'Shared motion role'])],
	motionRecipes: ['Component motion recipes', ['Component', 'Duration / delay', 'Curve', 'Properties / distance', 'Owner / input', 'Keyboard / reduced motion'], recipes],
	motionRail: ['Dynamic chapter rail', ['Recipe', 'Parameters', 'Behavior', 'Owner / input', 'Accessibility / rest'], rail],
	motionIso: ['Isometric entrance and rest', ['Constant', 'Value', 'Purpose', 'Owner', 'Reduced motion'], iso],
	motionExamples: ['Authored cover and media examples', ['Example', 'Clock / timing', 'Curve / sequence', 'Visible change', 'Scope'], examples],
	motionClocks: ['Delays and timeouts', ['Clock', 'Time', 'Purpose', 'Owner'], clocks],
};
