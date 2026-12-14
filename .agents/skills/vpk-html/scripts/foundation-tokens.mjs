import { ACCENT_FACES, NEUTRAL_LINES, SHADOW } from './iso/accent.mjs';

export const codeTokens = Object.freeze({
	'--code-accent': 'color-mix(in srgb, var(--ill-accent) 50%, var(--ink))',
	'--code-mark-accent': 'color-mix(in srgb, var(--ill-accent) 40%, var(--ink))',
	'--sh-identifier': 'var(--ink)',
	'--sh-keyword': 'var(--code-accent)',
	'--sh-jsxliterals': 'var(--code-accent)',
	'--sh-class': 'var(--ink)',
	'--sh-entity': 'var(--ink)',
	'--sh-property': 'var(--body-text)',
	'--sh-string': 'var(--muted-text)',
	'--sh-space': 'var(--ink)',
	'--sh-sign': 'var(--subtlest-text)',
	'--sh-comment': 'var(--subtlest-text)',
	'--code-highlight': 'color-mix(in oklab, var(--ill-accent) 14%, transparent)',
});

// Foundations owns the scales used by the stylesheet, specimens and drawing engines.
// Keep numeric drawing units available for geometry calculated before a DOM exists.
export const strokes = Object.freeze({
	guide: 0.5, figure: 0.6, thumbnail: 0.65, rule: 1, connector: 1.5,
	focus: 2, series: 2.5, casing: 4.5, hit: 14,
	detail: 1.1, ring: 1.2, fine: 1.35, glyph: 1.4, field: 1.6, cursor: 1.8,
	emphasis: 2.4, sample: 3, halo: 4, quote: 4,
	arc: 1.3, medium: 1.7, heavy: 1.9,
});

export const sizes = Object.freeze({
	micro: 10, caption: 11, small: 12, label: 13, body: 14, control: 15, base: 16,
	summary: 17, lead: 18, subtitle: 20, tile: 21, compact: 22, heading: 24, section: 28,
	subhead: 30, display: 32, title: 36, cover: 42, alphabet: 44, slide: 48, hero: 64,
});
export const weights = Object.freeze({
	light: 300, regular: 400, index: 420, prose: 460, medium: 500, emphasis: 550,
	semibold: 600, strong: 650, bold: 700,
});
export const leading = Object.freeze({
	flat: 1, display: 1.04, alphabet: 1.06, hero: 1.1, title: 1.14, chapter: 1.16, dense: 1.18, heading: 1.2, number: 1.22,
	tight: 1.25, compact: 1.28, label: 1.3, control: 1.35, meta: 1.4, description: 1.45, body: 1.5,
	relaxed: 1.55, copy: 1.6, summary: 1.65, code: 1.7, lead: 1.75, explanation: 1.8,
});
export const radii = Object.freeze({
	hairline: '1px', edge: '2px', mark: '3px', control: '4px', tag: '5px', tooltip: '6px',
	popover: '8px', slide: '10px', card: '12px', figure: '14px', picker: '20px',
	capsule: '22px', pill: '24px', circle: '50%', round: '9999px',
});

const scale = (name, values, unit = '') => Object.fromEntries(Object.entries(values)
	.map(([key, value]) => ['--' + name + '-' + key, value + unit]));
const steps = values => Object.fromEntries(values.map(value => [value, value]));
export const foundationTokens = Object.freeze({
	...codeTokens,
	'--ill-accent-edge': ACCENT_FACES.edge,
	'--ill-accent-side': ACCENT_FACES.dark,
	'--ill-accent-near': ACCENT_FACES.light,
	'--ill-detail-ink': 'color-mix(in oklab, var(--ill-accent) 50%, var(--ill-accent-ink))',
	'--ill-detail-line': 'color-mix(in oklab, var(--ill-accent) 55%, var(--ill-accent-ink))',
	'--ill-detail-faint': 'color-mix(in oklab, var(--ill-accent) 75%, var(--ill-accent-ink))',
	'--ill-detail-panel': 'color-mix(in oklab, var(--ill-accent) 82%, var(--paper))',
	'--ill-detail-paper': 'color-mix(in oklab, var(--ill-accent) 62%, var(--paper))',
	'--ill-grid': 'color-mix(in srgb, var(--ink) 8%, var(--paper))',
	'--ill-grid-major': 'color-mix(in srgb, var(--ink) 15%, var(--paper))',
	'--ill-wire': 'color-mix(in srgb, var(--ink) 21%, var(--paper))',
	'--ill-wire-strong': 'color-mix(in srgb, var(--ink) 24%, var(--paper))',
	'--ill-tile': 'var(--ui-rest)',
	'--ill-lift': 'color-mix(in srgb, var(--ink) 10%, var(--paper))',
	'--rule-subtle': 'color-mix(in srgb, var(--ink) 10%, transparent)',
	'--track-muted': 'color-mix(in srgb, var(--ink) 17%, transparent)',
	'--index-ink': 'var(--neutral-ink)',
	'--space-diagram': 'round(nearest, clamp(2rem, 4vw, 4rem), var(--space-2))',
	'--width-diagram': '1080px',
	'--width-chart-min': '560px',
	'--space-print': '18mm',
	'--hairline-plate': 'var(--surface-raised)',
	'--hairline-hi': 'var(--ill-accent-edge)',
	'--hairline-edge': 'var(--ill-edge)',
	'--hairline-mid': 'var(--ill-edge)',
	'--hairline-lo': 'var(--ill-crease)',
	'--hairline-stroke': 'var(--stroke-rule)',
	'--hairline-transition': '260ms cubic-bezier(0.5,0,0.1,1)',
	'--ill-dot-off': 'color-mix(in srgb, var(--ill-line) 25%, var(--paper))',
	'--ill-mid-face': 'color-mix(in srgb, var(--surface-raised) 50%, var(--ill-tone3))',
	'--ill-mid-accent': 'color-mix(in srgb, var(--ill-accent) 50%, var(--ill-accent-side))',
	'--ill-faint': 'color-mix(in srgb, var(--ill-line) 20%, var(--paper))',
	'--ill-gl-face': 'var(--surface-raised)',
	'--ill-gl-top': 'var(--surface-raised)',
	'--ill-gl-shade-0': 'var(--ill-tone2)',
	'--ill-gl-shade-1': 'color-mix(in srgb, var(--ill-tone2) 50%, var(--ill-tone1))',
	'--ill-gl-shade-2': 'var(--ill-tone1)',
	'--ill-gl-shade-3': 'var(--ill-night-far)',
	'--ill-gl-lit-shade': 'var(--ill-accent-near)',
	'--ill-edge': NEUTRAL_LINES.edge,
	'--ill-crease': NEUTRAL_LINES.crease,
	'--ill-caption': 'color-mix(in srgb, var(--muted-text) 80%, var(--ink))',
	'--ill-shadow-accent': SHADOW.RECEIVED_ACCENT,
	'--ill-shadow-top': SHADOW.RECEIVED,
	'--mask-paper': 'color-mix(in srgb, var(--paper-background) 46%, transparent)',
	'--scrim-lightbox': 'color-mix(in srgb, var(--ink) 72%, transparent)',
	...scale('stroke', strokes, 'px'),
	...scale('size', sizes, 'px'),
	...scale('weight', weights),
	...scale('leading', leading),
	...scale('line', steps([10, 14, 16, 18, 20, 22, 23, 24, 28, 32, 36, 40, 48, 64]), 'px'),
	...scale('radius', radii),
	...scale('space', steps([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 40, 42, 44, 48, 50, 52, 54, 56, 60, 64, 70, 72, 80, 96, 100, 148]), 'px'),
	'--tracking-wide': '0.1em',
	'--tracking-meta': '0.04em',
	'--tracking-subtle': '0.01em',
	'--tracking-tight': '-0.02em',
	'--tracking-heading': '-0.025em',
	'--tracking-title': '-0.03em',
	'--tracking-display': '-0.04em',
	'--tracking-gallery': '-.3px',
	'--tracking-spaced': '2px',
	'--scrim': 'color-mix(in srgb, black 55%, transparent)',
	'--font-reading': '"Geist Mono Numeric", var(--font-body)',
	'--size-opening': 'clamp(36px, 3.5vw, 52px)',
	'--size-chapter': 'clamp(27px, 2.6vw, 36px)',
	'--size-opening-compact': 'clamp(32px, 9vw, 42px)',
	'--size-print': '10.5pt',
	'--tracking-opening': '-0.055em',
	'--tracking-chapter': '-0.035em',
	'--tracking-cover': '-0.046em',
	'--tracking-count': '0.12em',
	'--tracking-label': '0.08em',
	'--target-reader': '44px',
	'--target-theme': '34px',
	'--width-reader': '1560px',
	'--width-copy': '540px',
	'--vpk-control-surface': 'color-mix(in srgb, var(--surface-raised) 92%, transparent)',
	'--vpk-control-surface-hover': 'var(--neutral-hover)',
	'--vpk-control-border': 'var(--rule)',
	'--vpk-control-text': 'var(--ink)',
	'--vpk-control-text-strong': 'var(--ink)',
	'--vpk-control-focus': 'var(--neutral-focus)',
	'--figure-edge': 'color-mix(in oklab, var(--ink) 7%, transparent)',
	'--figure-ring': '0 0 0 var(--stroke-rule) var(--figure-edge)',
	'--story-preview-surface': 'color-mix(in oklab, var(--ink) 4%, var(--paper))',
	'--story-preview-edge': 'color-mix(in oklab, var(--ink) 9%, transparent)',
	'--story-preview-shadow': 'color-mix(in srgb, black 12%, transparent)',
	'--shadow-preview': '0 2px 5px var(--story-preview-shadow), 0 10px 28px var(--story-preview-shadow)',
	'--opacity-faint': '0.35',
	'--opacity-disabled': '0.38',
	'--opacity-idle': '0.46',
	'--opacity-secondary': '0.5',
	'--opacity-busy': '0.6',
	'--opacity-line-number': '0.7',
	'--opacity-pulse': '0.72',
	'--opacity-chart-muted': '0.18',
	'--opacity-legend-muted': '0.55',
	'--opacity-thumbnail': '0.76',
});

export const darkFoundationTokens = Object.freeze({
	'--ill-gl-face': 'var(--ill-tone1)',
	'--ill-gl-top': 'var(--ill-tone2)',
	'--ill-gl-shade-0': 'var(--surface-raised)',
	'--ill-gl-shade-1': 'var(--anatomy-shade-1)',
	'--ill-gl-shade-2': 'var(--ill-night-far)',
	'--ill-gl-shade-3': 'var(--ill-tone1)',
	'--ill-gl-lit-shade': 'var(--ill-night-face)',
	'--hairline-plate': 'var(--ill-tone2)',
	'--hairline-hi': 'var(--ill-accent)',
	'--ill-mid-face': 'color-mix(in srgb, var(--ill-tone2) 50%, var(--ill-tone1))',
	'--ill-detail-panel': 'color-mix(in oklab, var(--ill-accent) 78%, var(--ink))',
	'--ill-detail-paper': 'color-mix(in oklab, var(--ill-accent) 62%, var(--ink))',
	'--story-preview-shadow': 'color-mix(in srgb, black 32%, transparent)',
});

// Each specimen and its reference row are projections of the same scale.
const typeRoles = {
	'opening': ['Opening title', 'body', 'opening', 'regular', 'display', 'opening'],
	'chapter': ['Chapter title', 'body', 'chapter', 'regular', 'chapter', 'chapter'],
	'opening-summary': ['Opening summary', 'reading', 'lead', 'regular', 'summary'],
	'chapter-summary': ['Chapter summary', 'reading', 'summary', 'regular', 'lead'],
	'explanation': ['Explanation', 'reading', 'body', 'regular', 'explanation'],
	'smart-link': ['Smart Link', 'body', 'body', 'regular', 20],
	'preview-title': ['Sources and preview title', 'body', 'label', 'emphasis', 18],
	'hint': ['Reading hint', 'reading', 'small', 'regular', 'summary'],
	'tooltip': ['Tooltip', 'body', 'small', 'regular', 16],
	'chapter-count': ['Chapter count', 'body', 'small', 'regular', 'body'],
	'tile-small': ['Tile number (compact)', 'mono', 'summary', 'regular', 'number'],
	'tile-large': ['Tile number (large)', 'mono', 'heading', 'light', 'number'],
	'slide-caption': ['Slide caption', 'body', 'caption', 'regular', 16],
	'timestamp': ['Video timestamp', 'mono', 'micro', 'regular', 'meta'],
	'code-header': ['Code header', 'mono', 'caption', 'regular', 'meta'],
	'code': ['Code excerpt', 'mono', 'small', 'regular', 'code'],
	'diagram': ['Diagram page', 'reading', 'summary', 'regular', 23],
	'diagram-title': ['Diagram title', 'body', 'title', 'medium', 'meta'],
	'diagram-source': ['Diagram source', 'body', 'label', 'regular', 'meta'],
	'gallery-title': ['Gallery title', 'body', 'title', 'medium', 'heading'],
	'gallery-section': ['Gallery section', 'body', 'control', 'semibold', 32],
	'gallery-description': ['Gallery description', 'body', 'control', 'regular', 'body'],
	'gallery-meta': ['Gallery metadata', 'mono', 'small', 'regular', 'meta'],
	'cover-kicker': ['Butter cover kicker (example)', 'body', 'base', 'prose', 24],
	'cover-title': ['Butter cover title (example)', 'body', 'hero', 'regular', 64, 'cover'],
	'cover-prose': ['Butter cover prose (example)', 'body', 'lead', 'prose', 28],
	'index-heading': ['Butter index heading (example)', 'body', 'base', 'regular', 24],
	'index-link': ['Butter index link (example)', 'body', 'control', 'index', 20],
	'folio': ['Butter decimal folio (example)', 'body', 'control', 'index', 20],
};
const families = { reading: 'Geist', body: 'Geist', mono: 'Geist Mono' };
export const typography = Object.entries(typeRoles).map(([key, [role, family, size, weight, line, tracking]]) => {
	const names = ['--size-' + size, '--weight-' + weight, (typeof line === 'number' ? '--line-' : '--leading-') + line];
	if (tracking) names.push('--tracking-' + tracking);
	const values = names.map(name => {
		if (!foundationTokens[name]) throw new Error('Missing type token ' + name);
		return foundationTokens[name];
	});
	const [fontSize, fontWeight, lineHeight, letterSpacing = 'normal'] = names.map(name => 'var(' + name + ')');
	return {
		row: [role, families[family], values[0], values[1], values[2], values[3] ?? 'Normal'],
		font: 'var(--type-' + key + ')',
		name: '--type-' + key,
		value: fontWeight + ' ' + fontSize + '/' + lineHeight + ' var(--font-' + family + ')',
		fontWeight, letterSpacing,
	};
});

export const typeTokens = Object.freeze(Object.fromEntries(typography.map(({ name, value }) => [name, value])));
