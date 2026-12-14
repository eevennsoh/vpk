// iso/runtime-css — the <style data-vpk-iso-css> text of the iso block (ws3 §4.8, C-iso-7).
// Tokens only, no raw colours; every rule sits under :where([data-vpk-engine="iso-kit"] …) or a
// .vpk-iso-* class, except the one legacy cursor rule for pre-R6 enhancement runtimes. The plate
// rule is the first deliberate exception: host figure rules (styles.css `figure { display: flex;
// align-items: center; text-align: center }`, and the templates' unlayered vpk-algebrica-v2
// `figure { display: flex !important; align-items: center !important; … }`) would otherwise shrink
// the stage to the SVG's 300 px intrinsic width. `!important` at (0,2,0) beats both, and the
// stretched children keep the stage full width even if a stronger host rule keeps the plate a
// flex column. The SVG rule stays at zero specificity, so a host may cap it, and `margin-inline:
// auto` centres it when a cap makes it narrower than the stage. The reduced-motion rule is the other deliberate
// exception: styles.css sets `body[data-vpk-motion] * { transition-duration: 200ms !important }`
// under reduce, and with the initial `transition-property: all` that would glide every SMIL landing
// and runtime transform/d write for 200 ms. Same specificity, also !important, later in the
// document, so the iso figure lands in one step (R13). The rule must cover the plate and the whole
// subtree, not just the svg: this block sits at the end of <body>, so the plate's own box rules (padding,
// border, background) arrive after the first style pass, and under reduce styles.css would glide them
// in over 200 ms. At 390 px that narrowed the figure from 343 to 293 px for a moment (G2 J2). Both
// selectors have specificity (0,2,0), above styles.css's `body[data-vpk-motion] *` (0,1,1). Plate text (the Gap label
// inherits the plate colour; the readout is --ink) must clear WCAG 1.4.3's 4.5:1 on --paper:
// --muted-text alone is 4.44:1 in light, so the plate colour is --muted-text pulled 20% towards
// --ink (5.4:1 light, 9.8:1 dark). That is the anatomy plate's muted colour: ws4b tokens.mjs mixes
// towards --body-text, which has the same value as --ink in both themes.
// Narrow stages (G2 J4): the SVG scales with its box, so the 11-unit callout text renders under 11 px once the stage is
// narrower than the viewBox width. The runtime (runtime.mjs fit, from emit.mjs narrowAttr) marks such a stage `data-vpk-iso-fit` and writes the
// sizes on it: the callouts hide (the labels, the dimension notes and the scale bar, whose text moves to the legend; arrow
// annotations stay), the numbered tags and the HTML legend show, the svg takes `--vpk-iso-fw` and `--vpk-iso-fx` inside
// the clipped stage (the crop the emitter wrote, so the empty label gutters fall outside it, held at the scale where the labels
// just fit), and the tag discs scale by `--vpk-iso-ftag` so their 16-unit numerals render at 11.5 px (a mark disc's 11-unit
// numeral 16/11 times more). The rules are scoped to the stage (the lightbox clone keeps its labels) and gated on `screen` (print keeps them).
// The stage's width, not the viewport's, decides, so the swap follows the label floor in any document layout. The kit's one style draws no chrome corners: the frame holds the
// drawing, its labels and the readout only (illustrations.md § Style, rule 12).
// The figcaption keeps the house figcaption style. Author CSS
// beats presentation attributes, so the dark tone overrides and the active stroke win over the
// emitted fill/stroke attributes (integration K13: tops lightest in both themes). The stroke rule
// and the dark tone overrides also match a bare svg[data-vpk-iso]: the house lightbox shows a
// static figure's SVG outside its plate, and without them the zoom inverted the dark tone order
// (top darker than both sides) and lost the non-scaling strokes (round-4 verifier).
// Accent (iso/accent.mjs, shared with the 3D prototype): the hovered or selected part (.is-active) keeps its faces and takes a
// 2 px accent outline only (a faceless part, the ring or a gap, takes the accent on its stroke too): filling a whole part made
// large parts flood orange as the pointer crossed part boundaries; labels stay ink. An accent outline is drawn only here: at
// rest the focal part has its accent faces and neutral line work, and once hovered or selected its edge, creases and marks take
// the darker accent (ACCENT_FACES.edge), which still draws the silhouette against its own orange faces. The rules are (0,2,0)
// or more, so they beat the dark tone overrides (0,1,0) and the presentation attributes.
// Cast shadows (SHADOW): the emitted fill is the light tone (ink 12% into the paper); a dark page takes DARK_TONE, below the paper.
// A shadow received on a top is RECEIVED (DARK_RECEIVED in dark); on an accented top (the focal, .is-active, the dropping layer)
// it is RECEIVED_ACCENT, a deeper orange.
// Motion at rest (REST_MOTION): only while the runtime sets data-vpk-iso-rest on a stage (idle 3 s after the entrance or the last
// input, on screen, tab shown, entrance done, not reduced, not printing). The svg drifts DRIFT_PX on a Lissajous path (x through the
// `translate` property, y through `transform`, two periods) and the focal part bobs BOB_PX through `translate`, which composes
// with the runtime's transform attribute. Pure CSS animations: no frame callback runs. Screen and no-preference only.

// The entry hand-off (iso/accent.mjs ENTRY; motion.mjs layerClassAnimation): each layer group (g[data-vpk-iso-enter], and each
// g[data-vpk-iso-shadow-enter]) steps its own class with one discrete SMIL animation: vpk-iso-wait hides it until its layer
// starts dropping, vpk-iso-drop paints a dropping part group with the three accent faces and the darker accent line work (the
// current step) for ENTRY.ACCENT_HOLD_MS from its start, the same for every layer, and the rest value vpk-iso-set paints nothing,
// so each layer fades back to the neutral tone map over ENTRY.HANDOFF_MS at the same point of its own drop. One rule set serves
// any number of layers. The classes exist only while SMIL plays or after it landed: a static, reduced-motion or print render
// never gains one, and a landed or printed figure is the neutral art.

import { ACCENT_FACES, ENTRY, REST_MOTION as R, SHADOW } from "./accent.mjs";
import { DARK_ACCENT_OVERRIDES, DARK_CUT_OVERRIDES, DARK_INK_OVERRIDES, DARK_RECESS_OVERRIDES, DARK_TONE_OVERRIDES, DARK_TURNED_OVERRIDES, ISO_PRESET, TURNED_ACCENT } from "./palette.mjs";

// The sine in-out curve, so the drift and the bob read as a slow pendulum (the 3D sway is a sine too).
const SINE = "cubic-bezier(0.37, 0, 0.63, 1)";

const restCss = [
	`@keyframes vpk-iso-drift-x { 0%, 100% { translate: 0 0; } 25% { translate: ${R.DRIFT_PX}px 0; } 75% { translate: -${R.DRIFT_PX}px 0; } }`,
	`@keyframes vpk-iso-drift-y { 0%, 100% { transform: none; } 25% { transform: translateY(${R.DRIFT_PX}px); } 75% { transform: translateY(-${R.DRIFT_PX}px); } }`,
	`@keyframes vpk-iso-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -${R.BOB_PX}px; } }`,
	"@media screen and (prefers-reduced-motion: no-preference) {",
	`.vpk-iso-stage[data-vpk-iso-rest] > svg { animation: vpk-iso-drift-x ${R.DRIFT_X_MS}ms ${SINE} infinite, vpk-iso-drift-y ${R.DRIFT_Y_MS}ms ${SINE} infinite; }`,
	`.vpk-iso-stage[data-vpk-iso-rest] > svg [data-vpk-iso-focal] { animation: vpk-iso-bob ${R.BOB_PERIOD_MS}ms ${SINE} infinite; }`,
	`.vpk-iso-stage[data-vpk-iso-rest="paused"] > svg, .vpk-iso-stage[data-vpk-iso-rest="paused"] > svg [data-vpk-iso-focal] { animation-play-state: paused; }`,
	"}",
].join("\n");

// The line work of a hovered or selected focal part with faces: its creases, marks and dots take the darker accent (its edge
// takes the accent outline above), so no grey line sits on its orange faces while it is outlined.
const FOCAL_ON = '[data-vpk-engine="iso-kit"] svg:not([data-vpk-iso-emphasis]) [data-vpk-iso-focal].is-active:has(> [data-vpk-iso-role="top"], > [data-vpk-iso-role="fill"])';
// A faceless part (a ring, a wire, a gap) has only its stroke to show the accent.
const FACELESS = ':not(:has(> [data-vpk-iso-role="top"], > [data-vpk-iso-role="fill"]))';
const accentCss = [
	`:where([data-vpk-engine="iso-kit"]) .is-active > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); stroke-width: var(--stroke-focus); }`,
	`:where([data-vpk-engine="iso-kit"]) .is-active${FACELESS} > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); }`,
	`${FOCAL_ON} > :is([data-vpk-iso-role="crease"], [data-vpk-iso-role="mark"]) { stroke: ${ACCENT_FACES.edge}; }`,
	`${FOCAL_ON} > [data-vpk-iso-role="dot"] { fill: ${ACCENT_FACES.edge}; }`,
	"[data-vpk-iso-arrow-for].is-active > path { stroke: var(--ill-accent); fill: var(--ill-accent); }",
].join("\n");

// Ink parts in dark (palette DARK_INK_OVERRIDES): the top and the far side swap, so the top stays the lightest face. Recesses in
// dark (DARK_RECESS_OVERRIDES) take tone 1 pulled into the sunken surface, so a well still reads darker than its face; a cutaway's
// section faces (DARK_CUT_OVERRIDES) the sunken surface pulled towards tone 3; a turned part's shine, end and turned accent faces
// (DARK_TURNED_OVERRIDES) their own dark values; an accent part's near and far sides (DARK_ACCENT_OVERRIDES) a step and two below
// its top. Glow gradients and spectrum rays need no override: their stops and strokes are
// tokens that the theme switch already repaints.
const inkCss = Object.entries({ ...DARK_INK_OVERRIDES, ...DARK_RECESS_OVERRIDES, ...DARK_CUT_OVERRIDES, ...DARK_TURNED_OVERRIDES, ...DARK_ACCENT_OVERRIDES }).map(([tone, fill]) => `[data-theme="dark"] :where([data-vpk-engine="iso-kit"], svg[data-vpk-iso]) :where([data-vpk-iso-tone="${tone}"]) { fill: ${fill}; }`).join("\n");

// A figure with emphasis "ink" or "none" (data-vpk-iso-emphasis on the root) paints no accent: the hovered or selected part and
// an owned arrow take the ink instead. (0,4,1) and later, so they beat the accent rules above and the blink rule.
const emphasisCss = [
	'[data-vpk-engine="iso-kit"] svg[data-vpk-iso-emphasis] .is-active > [data-vpk-iso-role="edge"] { stroke: var(--ill-line); }',
	'[data-vpk-engine="iso-kit"] svg[data-vpk-iso-emphasis] [data-vpk-iso-arrow-for].is-active > path { stroke: var(--ill-line); fill: var(--ill-line); }',
].join("\n");

// A turned piece (data-vpk-iso-turned) painted in the accent while it drops or is the tour's step takes the turned accent
// (palette TURNED_ACCENT), as its focal rest art does: the stripe the paler tint, a flat top a step below it, the flank the accent,
// the shade and the end the deeper accent, each with its dark value. One set serves the drop and the tour step (an :is() of the
// two, in tourCss); its turned attribute out-ranks the three face rules wherever it sits. A stripe (tone `shine` or
// `accent-shine`) out-ranks the flat top rule by its tone; a lit flat face (`face`, `accent-face`) is left to the box rule.
const turnedAccentCss = on => [
	`${on} > [data-vpk-iso-role="fill"]:not([data-vpk-iso-tone$=face]) { fill: ${TURNED_ACCENT.flank}; }`,
	`${on} > [data-vpk-iso-role="shade"] { fill: ${TURNED_ACCENT.shade}; }`,
	`${on} > [data-vpk-iso-role="top"] { fill: ${TURNED_ACCENT.top}; }`,
	`${on} > [data-vpk-iso-role="top"][data-vpk-iso-tone$=shine] { fill: ${TURNED_ACCENT.shine}; }`,
	`[data-theme="dark"] ${on} > [data-vpk-iso-role="top"] { fill: ${DARK_TURNED_OVERRIDES["accent-top"]}; }`,
	`[data-theme="dark"] ${on} > [data-vpk-iso-role="top"][data-vpk-iso-tone$=shine] { fill: ${DARK_TURNED_OVERRIDES["accent-shine"]}; }`,
];
const DROP = ".vpk-iso-drop[data-vpk-iso-enter] > *";
const entryCss = [
	// A layer that has not started dropping is hidden, with its shadows.
	":is([data-vpk-iso-enter], [data-vpk-iso-shadow-enter]).vpk-iso-wait { visibility: hidden; }",
	// The dropping layer takes the three accent faces (one rule per face role).
	...[["top", ACCENT_FACES.top], ["fill", ACCENT_FACES.light], ["shade", ACCENT_FACES.dark]].map(([role, fill]) => `${DROP} > [data-vpk-iso-role="${role}"] { fill: ${fill}; }`),
	// A shadow on its top darkens the accent (SHADOW.RECEIVED_ACCENT), never grey on orange. Its line work stays neutral: the
	// accent outline is hover only.
	`${DROP} > [data-vpk-iso-received] { fill: var(--ill-shadow-accent); }`,
	`.vpk-iso-drop[data-vpk-iso-enter] > *${FACELESS} > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); }`,
	// A layer hands its accent back to the tone map over HANDOFF_MS, ACCENT_HOLD_MS after it starts (motion.mjs layerClassFrames).
	`[data-vpk-iso-enter][class] [data-vpk-iso-part] > * { transition: fill ${ENTRY.HANDOFF_MS}ms var(--ease-out); }`,
].join("\n");

// The camera tour (iso/tour.mjs, tour-runtime.mjs; illustrations.md § Camera tour). The runtime eases the viewBox, so the CSS only
// paints: the current step's pieces (.is-tour) take the three accent faces and keep their neutral line work, like the dropping
// entry layer (the accent outline is hover only); while a step shows (data-vpk-iso-touring on the stage) every other part is neutral, the brief's focal part
// included (its emitted accent faces go back to the tone map), and the leader labels, tags and dimension notes hide (zoomed up to
// TOUR_MAX_ZOOM they would crowd the frame; arrows and lines stay). Faces hand over on a TITLE_FADE_MS fill transition;
// the step title restarts a grey-to-ink fade over the same time (two keyframe names, so the runtime never forces a reflow). An
// emphasis "ink" or "none" figure, which has no accent faces, outlines the step's parts in ink instead. The focal part's rest bob stops while a
// step shows (that rule follows restCss, so it wins). Overview and print carry none of it.
const TOUR = "[data-vpk-iso-touring] > svg";
const ON = `${TOUR}:not([data-vpk-iso-emphasis]) .is-tour`;
const OFF = `${TOUR}:not([data-vpk-iso-emphasis]) [data-vpk-iso-focal]:not(.is-tour)`;
const FACES = [["top", "top"], ["fill", "light"], ["shade", "dark"]];
const tourCss = [
	...FACES.map(([role, face]) => `${ON} > [data-vpk-iso-role="${role}"] { fill: ${ACCENT_FACES[face]}; }`),
	// In dark the accent's near side and far side take their dark values (DARK_ACCENT_OVERRIDES), boxes and turned parts alike: a
	// turned flank out-ranks the near side rule by its turned attribute and tone.
	...[["fill", "accent-face"], ["shade", "accent-shade"]].map(([role, tone]) => `[data-theme="dark"] :is(${DROP}, ${ON}) > [data-vpk-iso-role="${role}"] { fill: ${DARK_ACCENT_OVERRIDES[tone]}; }`),
	...turnedAccentCss(`:is(${DROP}, ${ON})[data-vpk-iso-turned]`),
	`${ON} > [data-vpk-iso-received] { fill: var(--ill-shadow-accent); }`,
	`${ON}${FACELESS} > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); stroke-width: var(--stroke-focus); }`,
	`${TOUR} [data-vpk-iso-arrow-for].is-tour > path { stroke: var(--ill-accent); fill: var(--ill-accent); }`,
	`${TOUR}[data-vpk-iso-emphasis] .is-tour > [data-vpk-iso-role="edge"] { stroke: var(--ill-line); stroke-width: var(--stroke-focus); }`,
	...FACES.map(([role, face]) => `${OFF} > [data-vpk-iso-role="${role}"] { fill: ${ISO_PRESET.tones[face]}; }`),
	...FACES.filter(([, face]) => DARK_TONE_OVERRIDES[face]).map(([role, face]) => `[data-theme="dark"] ${OFF} > [data-vpk-iso-role="${role}"] { fill: ${DARK_TONE_OVERRIDES[face]}; }`),
	`${OFF} > [data-vpk-iso-received] { fill: var(--ill-shadow-top); }`,
	`[data-theme="dark"] ${OFF} > [data-vpk-iso-received] { fill: ${SHADOW.DARK_RECEIVED}; }`,
	`${OFF}${FACELESS} > [data-vpk-iso-role="edge"] { stroke: var(--ill-edge); stroke-width: var(--stroke-rule); }`,
	`${TOUR} [data-vpk-iso-arrow-for][data-vpk-iso-accent]:not(.is-tour) > path { stroke: ${ISO_PRESET.edge}; fill: ${ISO_PRESET.edge}; }`,
	`${TOUR} :is([data-vpk-iso-label-for], [data-vpk-iso-tag], [data-vpk-iso-annotation="dimension"], [data-vpk-iso-annotation="scale"]) { visibility: hidden; }`,
	`[data-vpk-iso-tour] [data-vpk-iso-part] > * { transition: fill ${ENTRY.TITLE_FADE_MS}ms var(--ease-out); }`,
	...[1, 2].map(k => `@keyframes vpk-iso-tour-fade-${k} { from { color: var(--muted-text); } to { color: var(--ink); } }`),
	...[1, 2].map(k => `.vpk-iso-tour__title[data-vpk-iso-tour-fade="${k}"] { animation: vpk-iso-tour-fade-${k} ${ENTRY.TITLE_FADE_MS}ms var(--ease-out) both; }`),
	":where(.vpk-iso-tour__caption) { flex: 1 1 100%; min-width: 0; }",
	":where(.vpk-iso-tour__title) { margin: 0; font: var(--weight-medium) var(--size-label)/var(--leading-meta) var(--font-sans); color: var(--ink); }",
	":where(.vpk-iso-tour__text) { margin: var(--space-2) 0 0; max-width: 72ch; font: var(--size-label)/var(--leading-body) var(--font-body); color: var(--ill-caption); }",
	":where(.vpk-iso-tour) { display: inline-flex; align-items: center; gap: var(--space-4); padding: var(--space-2); border: var(--stroke-rule) solid var(--rule); border-radius: var(--radius-round); }",
	":where(.vpk-iso-tour__go) { padding: var(--space-4) var(--space-12); border: 0; border-radius: var(--radius-round); background: none; color: var(--ink); font: var(--size-small)/var(--leading-meta) var(--font-mono); cursor: pointer; }",
	":where(.vpk-iso-tour__go:hover) { background: var(--surface-sunken); }",
	":where(.vpk-iso-tour__go[aria-disabled=\"true\"]) { color: var(--muted-text); background: none; cursor: default; }",
	":where(.vpk-iso-tour__go:focus-visible) { outline: var(--stroke-connector) solid var(--focus-ring); outline-offset: var(--space-2); }",
	":where(.vpk-iso-tour__count) { min-width: 6ch; text-align: center; font: var(--size-small)/var(--leading-meta) var(--font-numeric); font-variant-numeric: tabular-nums; color: var(--muted-text); }",
].join("\n");

export const ISO_CSS = `:where([data-vpk-engine="iso-kit"] svg, svg[data-vpk-iso]) :where(path, line, polyline, polygon, ellipse, circle, rect) { vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
:where([data-vpk-engine="iso-kit"] [data-vpk-iso-role="edge"]) { transition: stroke var(--vpk-dur-hover) var(--ease-out); }
[data-vpk-iso-weight="2"] path { stroke-width: var(--stroke-focus); }
[data-theme="dark"] :where([data-vpk-engine="iso-kit"], svg[data-vpk-iso]) :where([data-vpk-iso-tone="top"]) { fill: var(--ill-tone2); }
[data-theme="dark"] :where([data-vpk-engine="iso-kit"], svg[data-vpk-iso]) :where([data-vpk-iso-tone="dark"]) { fill: ${DARK_TONE_OVERRIDES.dark}; }
[data-theme="dark"] :where([data-vpk-engine="iso-kit"], svg[data-vpk-iso]) :where([data-vpk-iso-tone="pale"]) { fill: var(--ill-tone3); }
[data-theme="dark"] [data-vpk-iso-shadows] { fill: ${SHADOW.DARK_TONE}; }
[data-theme="dark"] :where([data-vpk-iso-received]) { fill: ${SHADOW.DARK_RECEIVED}; }
${inkCss}
svg:not([data-vpk-iso-emphasis]) [data-vpk-iso-focal] > [data-vpk-iso-received] { fill: var(--ill-shadow-accent); }
${accentCss}
${entryCss}
:where([data-vpk-engine="iso-kit"] .vpk-iso-stage) { position: relative; overflow: clip; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
:where([data-vpk-engine="iso-kit"] .vpk-iso-stage:focus-visible) { outline: var(--stroke-connector) solid var(--focus-ring); outline-offset: var(--space-4); }
[data-vpk-engine="iso-kit"] .vpk-iso-stage[data-vpk-iso-behavior], [data-vpk-engine="iso-kit"] .vpk-iso-stage[data-vpk-iso-behavior] * { cursor: default; }
.vpk-iso-plate[data-vpk-engine] { display: block !important; text-align: start !important; }
.vpk-iso-plate > * { align-self: stretch; }
:where(.vpk-iso-plate) { position: relative; color: var(--ill-caption); }
:where(.vpk-iso-plate svg[data-vpk-iso]) { display: block; width: 100%; height: auto; margin-inline: auto; }
:where(.vpk-iso-plate__foot) { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-8) var(--space-20); margin-top: var(--space-10); }
:where(.vpk-iso-readout) { min-width: 9ch; font: var(--size-small)/var(--leading-meta) var(--font-numeric); font-variant-numeric: tabular-nums; color: var(--ink); }
:where(.vpk-iso-control) { display: inline-flex; align-items: center; gap: var(--space-10); font: var(--size-small)/var(--leading-meta) var(--font-mono); }
:where(.vpk-iso-control input) { accent-color: var(--ink); }
svg[data-vpk-iso].vpk-iso-assembling :is([data-vpk-iso-label-for], [data-vpk-iso-tag], [data-vpk-iso-fade]) { visibility: hidden; }
:where(.vpk-iso-switch) { display: inline-flex; padding: var(--space-2); border: var(--stroke-rule) solid var(--rule); border-radius: var(--radius-round); }
:where(.vpk-iso-switch button) { padding: var(--space-4) var(--space-12); border: 0; border-radius: var(--radius-round); background: none; color: var(--muted-text); font: var(--size-small)/var(--leading-meta) var(--font-mono); cursor: pointer; }
:where(.vpk-iso-switch button[aria-pressed="true"]) { background: var(--surface-sunken); color: var(--ink); }
:where(.vpk-iso-switch button:focus-visible) { outline: var(--stroke-connector) solid var(--focus-ring); outline-offset: var(--space-2); }
:where(.vpk-iso-live) { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
[data-vpk-engine="iso-kit"] svg[data-vpk-iso-blink] .is-active > [data-vpk-iso-role="edge"] { stroke: var(--ill-accent); stroke-width: var(--stroke-focus); }
${emphasisCss}
:where(.vpk-iso-frame) { padding: var(--space-20) var(--space-16) var(--space-12); border: var(--stroke-rule) solid var(--rule); background: var(--paper); }
.vpk-iso-plate--manual svg[data-vpk-iso] { max-width: var(--vpk-iso-w, none); }
[data-vpk-iso].vpkh-lightbox__visual { width: min(var(--vpk-iso-w), 100% - 48px); }
:where(.vpk-iso-frame .vpk-iso-plate__foot) { margin-top: var(--space-8); padding-top: var(--space-8); border-top: var(--stroke-rule) solid var(--rule); }
@media print { :where(.vpk-iso-plate__foot) { display: none; } :where(.vpk-iso-plate) { break-inside: avoid; } :where(svg[data-vpk-iso]) .iso-face-text { display: none; } }
@media screen {
[data-vpk-iso-fit] :is([data-vpk-iso-label-for], [data-vpk-iso-annotation="dimension"], [data-vpk-iso-annotation="scale"]) { display: none; }
[data-vpk-iso-fit] [data-vpk-iso-tag] { display: inline; }
[data-vpk-iso-fit] :is([data-vpk-iso-tag-disc], [data-vpk-iso-mark-disc]) { transform: scale(var(--vpk-iso-ftag)); transform-box: fill-box; transform-origin: center; }
[data-vpk-iso-fit] [data-vpk-iso-mark-disc] { scale: 1.4545; }
[data-vpk-iso-fit] > svg[data-vpk-iso] { width: var(--vpk-iso-fw); max-width: none; margin-inline: var(--vpk-iso-fx) 0; }
[data-vpk-iso-fit] + .vpk-iso-legend { display: flex; flex-wrap: wrap; gap: var(--space-6) var(--space-16); margin: var(--space-12) 0 0; padding: 0; list-style: none; font: var(--size-caption)/var(--leading-meta) var(--font-mono); letter-spacing: var(--tracking-label); }
.vpk-iso-legend li { display: inline-flex; align-items: center; gap: var(--space-6); font: inherit !important; }
.vpk-iso-legend span { display: inline-grid; place-items: center; width: 20px; height: 20px; border: var(--stroke-rule) solid currentColor; border-radius: var(--radius-circle); letter-spacing: 0; line-height: var(--leading-flat) !important; }
}
${tourCss}
${restCss}
[data-vpk-iso-touring] > svg [data-vpk-iso-focal] { animation-name: none; }
@media (prefers-reduced-motion: reduce) { .vpk-iso-plate[data-vpk-engine="iso-kit"], .vpk-iso-plate[data-vpk-engine="iso-kit"] * { transition: none !important; } .vpk-iso-tour__title { animation-name: none !important; } }`;
