import { strokes, sizes } from "../foundation-tokens.mjs";
// iso/palette — role → token map for the kit's one style (manual), the grayscale allowlist, and the
// dark-theme tone overrides (illustrations.md § Tone map; integration K13/R5: tops lightest in
// both themes, top > near side > far side by luminance).
//
// Every paint value the kit emits comes from here. ALLOWED_ISO_TOKENS is a strict subset of
// check-html's ALLOWED_FIGURE_TOKENS with no status, heat, selected or code token (Decision 2). The accent pair
// (iso/accent.mjs) is kept apart in ACCENT_ISO_TOKENS: only the focal part, the hovered part, the active label chip and the
// focal leader dot may paint it (audit A3).

import { ACCENT_FACES, ACCENT_TOKENS, NEUTRAL_LINES, RAY_TOKENS, SHADOW } from "./accent.mjs";

export const ALLOWED_ISO_TOKENS = Object.freeze(new Set([
	"--paper",
	"--surface-raised",
	"--surface-sunken",
	"--ill-tone1",
	"--ill-tone2",
	"--ill-tone3",
	"--ill-line",
	"--ill-guide",
	"--ill-guide-dashed",
	"--ill-ink50",
	"--focal",
]));

export const ACCENT_ISO_TOKENS = Object.freeze(new Set(ACCENT_TOKENS));

// The spectrum ray tokens (iso/accent.mjs RAY): only a `line` annotation with `spectrum` paints them, as the stroke of a path (and
// the fill of its end dots) in data-vpk-iso-role="ray", on a root marked data-vpk-iso-spectrum (audit A1). Never a face or a mix.
export const RAY_ISO_TOKENS = Object.freeze(new Set(Object.values(RAY_TOKENS)));
export const rayPaint = key => `var(${RAY_TOKENS[key]})`;

// Glow (plan § 2 W): radial gradients, the only gradients the kit emits, each from the accent towards the raised surface (a glowing
// part's faces: opaque, so the part still covers what stands behind it) or towards transparent (a `glow` part, a soft flat halo).
// Their stops are the accent pair and grey tokens only (audit A1), so a glow reads as heat or light in the figure's one accent, not as
// a new hue. Ids are vpk-iso-<figure>-glow-<k>: check-html accepts an iso root's gradients only when every id matches that.
export const GLOW_STOPS = Object.freeze({
	body: Object.freeze([
		[0, "var(--ill-accent)"],
		[0.55, "color-mix(in srgb, var(--ill-accent) 60%, var(--surface-raised))"],
		[1, "color-mix(in srgb, var(--ill-accent) 22%, var(--surface-raised))"],
	]),
	halo: Object.freeze([
		[0, "color-mix(in srgb, var(--ill-accent) 90%, transparent)"],
		[0.45, "color-mix(in srgb, var(--ill-accent) 45%, transparent)"],
		// 1%, not 0%: the outer stop keeps the accent's hue at near-zero alpha, so the gradient (interpolated unpremultiplied) never
		// passes through transparent black, which drew a grey fringe round the halo.
		[1, "color-mix(in srgb, var(--ill-accent) 1%, transparent)"],
	]),
});

// CSS-only overrides under [data-theme="dark"], keyed by data-vpk-iso-tone. Light values are the
// presentation attributes; author CSS beats them, so dark tops stay the lightest face.
// The dark far side (the away side of a box, a prism or a turned part, and a turned part's end) is tone 1 pulled half into the
// raised surface (#2a2b2e): above the page (#1f1f21, 1.16:1), one step below the near side (tone 1, #303134), so a solid standing on
// the page reads as a solid in dark, with its three faces in the light order (top > near > far). It was the sunken surface
// (#18191a), below the page, which read as a hole cut in it. Below the page stay only what is below the surface: cast shadows
// (SHADOW.DARK_TONE) and a hollow's deep inner wall (CAVITY_STEPS.deep). Anatomy's dark sideFar is the same string (K13).
export const DARK_SIDE_FAR = "color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-raised))";
export const DARK_TONE_OVERRIDES = Object.freeze({
	top: "var(--ill-tone2)",
	dark: DARK_SIDE_FAR,
});

// The pale fill of a part in state "new" or "active" is a light step, not a grey one (rule 4). Tone 3 pulled towards the
// raised surface is that step in the light theme; in dark the same mix lands on the tops, so the dark theme takes tone 3
// itself (the CSS rule in runtime-css, keyed on data-vpk-iso-tone="pale", the tone name only pale faces carry).
export const DARK_MANUAL_OVERRIDES = Object.freeze({ pale: "var(--ill-tone3)" });

// An `ink` part (part.tone "ink": black pins, dark slats, keys) is drawn in the ink: three mixes of --ill-line into the raised
// surface, so the top stays the lightest face (62%, 78%, 90% ink). The three faces count as one fill for A2 ("ink"). In dark
// --ill-line is the light ink, so the same mixes run the other way; DARK_INK_OVERRIDES swaps the top and the far side so the top
// is still the lightest face there (runtime-css, keyed on data-vpk-iso-tone).
const inkMix = percent => `color-mix(in srgb, var(--ill-line) ${percent}%, var(--surface-raised))`;
export const INK_TONES = Object.freeze({ top: inkMix(62), light: inkMix(78), dark: inkMix(90) });
export const INK_TONE_NAMES = Object.freeze({ top: "ink-top", light: "ink-light", dark: "ink-dark" });
export const DARK_INK_OVERRIDES = Object.freeze({ "ink-top": INK_TONES.dark, "ink-dark": INK_TONES.top });
// A recess (a well, slot or vent: detail type "recess") is one tone darker than the face it is cut into, never the shade: tone 3
// pulled 55% into the raised surface. In dark the same mix lands near the tops, so DARK_RECESS_OVERRIDES takes tone 1 pulled into
// the sunken surface (runtime-css, keyed on data-vpk-iso-tone="recess"). It counts as one fill for A2 ("recess"). A hollow's deep
// inner wall (CAVITY_STEPS.deep, tone `deep`) is the sunken surface in dark: the inside of a hollow, below the page.
export const RECESS_TONE = "color-mix(in srgb, var(--ill-tone3) 55%, var(--surface-raised))";
export const DARK_RECESS_OVERRIDES = Object.freeze({ recess: "color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-sunken))", deep: "var(--surface-sunken)" });
// Detail on an ink part is drawn lighter than its faces; face text on an ink part is the raised surface.
const INK_MARK = "color-mix(in srgb, var(--ill-line) 35%, var(--surface-raised))";
export const isInkFace = value => Object.values(INK_TONES).includes(String(value).trim().replace(/\s+/g, " "));
// A cutaway's section faces (detail role "cut", plan § 2 C): the cut material, flat, darker than every face of the shell (tone 3
// pulled 20% towards the ink). In dark the same mix lands near the light ink, so DARK_CUT_OVERRIDES takes the sunken surface pulled
// towards tone 3 (runtime-css, keyed on data-vpk-iso-tone="cut"). Counts as one fill for A2 ("cut").
export const CUT_TONE = "color-mix(in srgb, var(--ill-tone3) 80%, var(--ill-line))";
export const DARK_CUT_OVERRIDES = Object.freeze({ cut: "color-mix(in srgb, var(--ill-tone3) 40%, var(--surface-sunken))" });

// A cutaway's inner wall (hollow.mjs), seen from inside: three flat steps, all darker than the shell's outside in light. `lit` faces
// the light, `mid` turns from it, `deep` faces away from it or is occluded by a part inside. The dark theme shows three steps too,
// with no CSS of its own: `lit` carries a tone name no override matches ("lit"), so its own mix resolves against the dark tokens
// (tone 3 55% into the paper: #d7d9db in light, the recess tone's value; #37393c in dark, between the dark tone 1 and tone 2), `mid`
// rides the recess override (tone 1 into the sunken surface, #242527) and `deep` its own (`deep`: the sunken surface, #18191a, the
// inside of a hollow, below the page; it rode the far side's until that rose above the page). They count as one fill for A2 ("recess").
export const CAVITY_STEPS = Object.freeze({
	lit: Object.freeze({ fill: "color-mix(in srgb, var(--ill-tone3) 55%, var(--paper))", tone: "lit" }),
	mid: Object.freeze({ fill: "color-mix(in srgb, var(--ill-tone3) 80%, var(--surface-raised))", tone: "recess" }),
	deep: Object.freeze({ fill: "var(--ill-tone3)", tone: "deep" }),
});
export const isCavityFill = value => Object.values(CAVITY_STEPS).some(step => step.fill === String(value).trim().replace(/\s+/g, " "));

// A turned part's faces (light.mjs; kinds.mjs latheSolid, tubes, balls, a cutaway's outside): beside the box faces it has a `shine`
// (the highlight stripe of a surface that turns along its axis, role top), an `end` (a flat face turned from the light, role shade)
// and a `face` (a flat face in the light, role fill). A neutral part paints them as its top, its away side and its near side, so the
// light theme does not change; their own tone names carry the dark values (DARK_TURNED_OVERRIDES). A dark end is the dark far side
// (DARK_SIDE_FAR, #2a2b2e): above the page, one step below the light flank, as in light, and the same tone as a box's far side and a
// turned part's shade turned the same way.
// The accent part's box faces put the saturated accent on top and a paler tint on the near side, and in dark its far side (pulled
// towards the light ink) is paler than its top too; so on a turned accent part the stripe was the darkest band on the lit side.
// TURNED_ACCENT orders them as a white part's are: the stripe a paler tint (the near side's mix in light, the accent pulled towards
// --focal in dark), the flanks the saturated accent (the tone that covers most of what shows, so it reads as the accent at a glance),
// the shade and the end the deeper accent (the far side's mix in light, the accent pulled towards the raised surface in dark). A flat
// top (a top-facing row's band 4: an upright part's cap, a shallow cone) is lit above the flank and below the stripe, as a white
// part's top is the lightest of its three faces: the accent 80% into the raised surface (#fdb933; dark 80% into --focal, #f7b32e),
// one step off the lit side under it (1.14:1; a white part's top is 1.13:1 off tone 1), so its rim is carried by tone as well as by
// the hairline, and a large top (a platter) still reads as amber. A lit flat face keeps the box's near side tint, so a key's turned
// bow and its box blade agree.
export const TURNED_ACCENT = Object.freeze({ shine: ACCENT_FACES.light, top: "color-mix(in srgb, var(--ill-accent) 80%, var(--surface-raised))", flank: ACCENT_FACES.top, shade: ACCENT_FACES.dark });
export const DARK_TURNED_OVERRIDES = Object.freeze({
	shine: "var(--ill-tone2)",
	end: DARK_SIDE_FAR,
	"accent-shine": "color-mix(in srgb, var(--ill-accent) 55%, var(--focal))",
	"accent-top": "color-mix(in srgb, var(--ill-accent) 80%, var(--focal))",
	"accent-end": "color-mix(in srgb, var(--ill-accent) 70%, var(--surface-raised))",
});

// The accent box faces in dark. ACCENT_FACES pulls the near side towards the raised surface and the far side towards the ink; in dark
// the raised surface is near black and the ink light, so the near side came out deep (#aa760f) and the far side pale (#eeb33f), the
// palest face of the box: lit from the right, against every neutral box beside it and against the same box in light. The near side
// (tone `accent-face`, also a turned part's lit flat face) is the accent 85% into the raised surface (#dc9406) and the far side
// (`accent-shade`: a box's far side, a turned part's shade, and an accent recess, cut or inner wall) 70% (#bb800c, the turned end's
// value), so in dark too the top is the saturated accent and the far side the darkest face: top 8.36:1 on the page, near 6.49:1,
// far 4.86:1. The drop and the tour step paint the same two (runtime-css).
export const DARK_ACCENT_OVERRIDES = Object.freeze({
	"accent-face": "color-mix(in srgb, var(--ill-accent) 85%, var(--surface-raised))",
	"accent-shade": "color-mix(in srgb, var(--ill-accent) 70%, var(--surface-raised))",
});
// The tone name of each accent face (rolesFor): the dark rules above key on it, so it names the paint, as a turned part's do.
const ACCENT_TONE_NAMES = Object.freeze({ top: "accent", light: "accent-face", dark: "accent-shade" });

// How a figure emphasises its focal parts (brief.emphasis, rule 4): "accent" (default) paints them with the three accent faces
// and the same neutral line work as every other part (the darker-accent outline is hover only, runtime-css); "ink" keeps their faces and draws a 2 px ink outline, with no accent anywhere in the figure
// (rest art, entry hand-off or hover); "none" has no focal part and no accent.
export const EMPHASES = Object.freeze(["accent", "ink", "none"]);

const mix = (token, percent) => `color-mix(in srgb, var(${token}) ${percent}%, var(--paper))`;

// The kit's one style. Briefs may omit `style` or say "manual"; anything else is an error (presetFor).
export const KIT_STYLE = "manual";

export const ISO_PRESET = Object.freeze({
	stroke: strokes.rule,
	activeStroke: strokes.focus,
	focalStroke: strokes.focus,
	radius: 2,
	bevel: 0,
	labels: true,
	placement: "near",
	shading: true,
	// Tops lightest in both themes (the dark overrides are keyed by the same tone names). `pale` (a part in state new or
	// active) is one light step from the tops (1.3:1 in light, 1.2:1 in dark through DARK_MANUAL_OVERRIDES). The focal part
	// takes the accent faces (`accent`, iso/accent.mjs ACCENT_FACES, shared with the 3D prototype) and, at rest, the same receded
	// edges and creases as every other part (NEUTRAL_LINES), so the faces alone lead; the darker-accent outline (ACCENT_FACES.edge)
	// is drawn only while the part is hovered or selected (runtime-css).
	tones: Object.freeze({ top: "var(--surface-raised)", light: "var(--ill-tone1)", dark: "var(--ill-tone2)", pale: "color-mix(in srgb, var(--ill-tone3) 60%, var(--surface-raised))" }),
	accent: ACCENT_FACES,
	// A flat ring (the Done-flash disc) is drawn as a stroked arc, never as a filled wedge.
	ringFill: false,
	edge: NEUTRAL_LINES.edge,
	crease: NEUTRAL_LINES.crease,
	// Cast shadows (SHADOW): one flat fill, no stroke, under every part.
	shadow: SHADOW.TONE,
	// A shadow on a part's top face (SHADOW.RECEIVED), clipped to the face; runtime-css repaints it on an accented top.
	received: SHADOW.RECEIVED,
	mark: mix("--ill-line", 45),
	guide: Object.freeze({ stroke: mix("--ill-line", 72), dash: "3 3" }),
	leader: mix("--ill-line", 72),
	// Labels are sentence case as the brief writes them (never forced to capitals), so mono needs no extra tracking.
	label: Object.freeze({ fill: "var(--ill-line)", size: sizes.caption, spacingEm: 0, family: "var(--font-mono)" }),
	ink: "var(--ill-line)",
	paper: "var(--paper)",
	texture: null,
});

// `style` from a brief or CLI flag: absent or "manual" is the one style; anything else throws.
export function presetFor(style) {
	if (style === undefined || style === KIT_STYLE) return ISO_PRESET;
	throw new RangeError(`style ${JSON.stringify(style)} is not supported; the iso kit has one style: "${KIT_STYLE}"`);
}

// Fill/stroke per data-vpk-iso-role for one part. Under the default emphasis ("accent") the focal part takes the accent faces
// (top, near side `light`, far side `dark`) and the neutral line work of any part (its accent outline is hover only); a
// faceless focal (a ring, a wire) gets its accent stroke in emit.mjs, since it has no face to carry it. Under "ink" a focal part
// keeps its faces and takes a 2 px ink outline. A part in state "new"/"active" takes the pale fill and no outline; an `ink` part
// (tone "ink") the three ink faces with an ink edge. A `glow` part (tone "glow") paints all three faces with its glow gradient
// (`glow` is its url(#…) paint); the accent focal treatment wins over it.
export function rolesFor({ focal = false, active = false, tone: partTone = null, emphasis = "accent", glow = null } = {}) {
	const p = ISO_PRESET;
	const accent = focal && emphasis === "accent";
	const inkFocal = focal && emphasis === "ink";
	const ink = partTone === "ink";
	const glowing = partTone === "glow" && Boolean(glow) && !accent;
	const face = tone => (accent ? p.accent[tone] : glowing ? glow : active ? p.tones.pale : ink ? INK_TONES[tone] : p.tones[tone]);
	// Accent, pale, ink and glow faces carry their own tone name, so the dark-theme overrides (keyed top/dark/pale) never repaint them;
	// the accent near and far sides have their own dark rules (DARK_ACCENT_OVERRIDES).
	const tone = name => (accent ? ACCENT_TONE_NAMES[name] : glowing ? "glow" : active ? "pale" : ink ? INK_TONE_NAMES[name] : name);
	const edge = inkFocal || ink ? p.ink : p.edge;
	const fill = { fill: face("light"), tone: tone("light") };
	const top = { fill: face("top"), tone: tone("top") };
	const shade = { fill: face("dark"), tone: tone("dark") };
	const plain = !accent && !glowing && !active && !ink;
	return Object.freeze({
		fill,
		top,
		shade,
		// The end face of a solid turned from the light (a prism's cap; a turned part's flat end, below): the away side's paint, with its
		// own tone name on a plain part so the dark theme lifts it off the page (DARK_TURNED_OVERRIDES).
		end: plain ? { fill: p.tones.dark, tone: "end" } : shade,
		// A turned solid's faces (TURNED_ACCENT): emit paints a solid marked `turned` with these instead of the three above.
		turned: accent
			? {
				fill: { fill: TURNED_ACCENT.flank, tone: "accent" },
				face: { fill: ACCENT_FACES.light, tone: "accent-face" },
				shade: { fill: TURNED_ACCENT.shade, tone: "accent-shade" },
				end: { fill: TURNED_ACCENT.shade, tone: "accent-end" },
				top: { fill: TURNED_ACCENT.top, tone: "accent-top" },
				shine: { fill: TURNED_ACCENT.shine, tone: "accent-shine" },
			}
			: { fill, face: plain ? { fill: p.tones.light, tone: "face" } : fill, shade, end: plain ? { fill: p.tones.dark, tone: "end" } : shade, top, shine: plain ? { fill: p.tones.top, tone: "shine" } : top },
		edge: { stroke: edge, width: inkFocal ? p.focalStroke : p.stroke },
		crease: { stroke: p.crease, width: p.stroke },
		mark: { stroke: ink ? INK_MARK : p.mark, width: p.stroke },
		// Detail (detail.mjs): dots take the mark's paint as a fill; a recess the recess tone (the darker accent face on an accent
		// focal, the ink far side on an ink part); face text the leader ink (the ink on an accent focal, the raised surface on ink).
		dot: { fill: ink ? INK_MARK : p.mark },
		recess: accent ? { fill: p.accent.dark, tone: ACCENT_TONE_NAMES.dark } : ink ? { fill: INK_TONES.dark, tone: INK_TONE_NAMES.dark } : { fill: RECESS_TONE, tone: "recess" },
		// A cutaway's inner wall: the three hollow steps, or the one recess paint of an accent or ink shell on every step.
		cavity: accent || ink ? Object.fromEntries(Object.keys(CAVITY_STEPS).map(step => [step, accent ? { fill: p.accent.dark, tone: ACCENT_TONE_NAMES.dark } : { fill: INK_TONES.dark, tone: INK_TONE_NAMES.dark }])) : CAVITY_STEPS,
		text: { fill: accent ? p.ink : ink ? "var(--surface-raised)" : p.leader },
		// A cutaway's section faces (role "cut"): one flat tone a step below the far side (the accent's far side on an accent focal).
		cut: accent ? { fill: p.accent.dark, tone: ACCENT_TONE_NAMES.dark } : { fill: CUT_TONE, tone: "cut" },
		guide: { stroke: p.guide.stroke, width: p.stroke, dash: p.guide.dash },
		leader: { stroke: p.leader, width: p.stroke },
	});
}

// The stroke-width attribute values the kit may emit (A4): the 1 px edge, the numbered mark's paper ring (1.5) and the
// 2 px outline of an ink focal or a faceless accent focal. Hover/selection widths come only from CSS.
export const STROKE_SET = Object.freeze([ISO_PRESET.stroke, strokes.connector, ISO_PRESET.focalStroke]);

export function tokensOf(value) {
	return [...String(value).matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1]);
}

// A paint value the kit may emit: none, transparent, a local url(#…), var(--t) or a srgb mix of
// two allowed tokens (A1), where an accent token (ACCENT_ISO_TOKENS) may take the place of a grey token or lead a mix; a mix may
// also fade into `transparent` (the glow halo's stops). The ray tokens are not here: audit A1 admits them on rays only.
// Where accent may appear is audit A3's job. Stricter than check-html's isAllowedFigureColorValue.
export function isAllowedIsoPaint(value, { localIds = null } = {}) {
	const v = String(value).trim().replace(/\s+/g, " ");
	if (/^(none|transparent)$/i.test(v)) return true;
	const url = /^url\(#([\w-]+)\)$/.exec(v);
	if (url) return localIds ? localIds.has(url[1]) : true;
	const token = /^var\((--[\w-]+)\)$/.exec(v);
	if (token) return ALLOWED_ISO_TOKENS.has(token[1]) || ACCENT_ISO_TOKENS.has(token[1]);
	const blend = /^color-mix\(in srgb, var\((--[\w-]+)\) [\d.]+%, (?:var\((--[\w-]+)\)|transparent)\)$/i.exec(v);
	return Boolean(blend && (ALLOWED_ISO_TOKENS.has(blend[1]) || ACCENT_ISO_TOKENS.has(blend[1])) && (blend[2] === undefined || ALLOWED_ISO_TOKENS.has(blend[2])));
}

// True when a paint value uses an accent token (audit A3 limits where it may appear).
export function isAccentPaint(value) {
	return tokensOf(value).some(token => ACCENT_ISO_TOKENS.has(token));
}

// SVG export and the static paint audit use resolved mixes. Publish those same
// recipes in Foundations so a changed blend can never be local to one drawing.
export const illustrationTokens = Object.freeze({
	'--ill-mark': ISO_PRESET.mark,
	'--ill-leader': ISO_PRESET.leader,
	'--ill-pale': ISO_PRESET.tones.pale,
	'--ill-cast': SHADOW.TONE,
	'--ill-ink-top': INK_TONES.top,
	'--ill-ink-near': INK_TONES.light,
	'--ill-ink-far': INK_TONES.dark,
	'--ill-ink-mark': INK_MARK,
	'--ill-cut': CUT_TONE,
	'--ill-recess': RECESS_TONE,
	'--ill-cavity-lit': CAVITY_STEPS.lit.fill,
	'--ill-cavity-mid': CAVITY_STEPS.mid.fill,
	'--ill-turned-top': TURNED_ACCENT.top,
	'--ill-night-far': DARK_SIDE_FAR,
	'--ill-night-recess': DARK_RECESS_OVERRIDES.recess,
	'--ill-night-cut': DARK_CUT_OVERRIDES.cut,
	'--ill-night-shine': DARK_TURNED_OVERRIDES['accent-shine'],
	'--ill-night-top': DARK_TURNED_OVERRIDES['accent-top'],
	'--ill-night-face': DARK_ACCENT_OVERRIDES['accent-face'],
	'--ill-night-shade': DARK_ACCENT_OVERRIDES['accent-shade'],
	...Object.fromEntries(Object.entries(GLOW_STOPS).flatMap(([part, stops]) =>
		stops.map(([offset, paint]) => ['--ill-glow-' + part + '-' + Math.round(offset * 100), paint]))),
});
