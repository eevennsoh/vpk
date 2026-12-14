// Orange states start at the illustration accent. Mix in sRGB so
// the HTML, GSAP and exported frames receive the very same opaque colors.
const channels = hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
const hex = values => '#' + values.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
function mix(base, tint, fraction) {
	const target = channels(tint);
	return hex(channels(base).map((value, i) => value + (target[i] - value) * fraction));
}

export function stateColors(base, dark) {
	const { illAccent: gold, illAccentInk: black, paper, ink, surfaceRaised } = base;
	const wash = (p, q = p) => mix(paper, gold, dark ? q : p);
	const tone = (p, q) => dark ? mix(gold, ink, q) : mix(black, gold, p);
	const [r, g, b] = channels(gold);
	// Give validation states distinct hues on either side of amber.
	const rust = hex([r, g * .38, b]);
	const olive = hex([r * .55, g, b]);
	const status = shade => dark ? mix(shade, ink, .52) : mix(black, shade, .39);
	const feedback = shade => mix(paper, shade, dark ? .135 : .09);
	const focus = tone(.52, .12);
	const label = tone(.28, .46);
	return {
		uiRest: wash(.045, .055),
		uiInk: mix(ink, gold, .05),
		uiMuted: mix(base.mutedText, gold, .10),
		uiHover: wash(.15, .14),
		uiPressed: wash(.34, .29),
		uiPreview: wash(.225, .21),
		uiStrong: label,
		uiStroke: tone(.48, .08),
		uiBorder: mix(base.rule, gold, .23),
		uiBadge: mix(wash(.08), ink, .075),
		uiLift: mix(surfaceRaised, gold, dark ? .06 : .018),
		uiVisited: mix(base.mutedText, gold, .12),
		uiDisabled: mix(wash(.025), ink, .05),
		uiDisabledInk: mix(wash(.035), ink, dark ? .69 : .71),
		uiSelection: wash(.49, .34),
		uiSelectedHover: mix(gold, dark ? ink : base.inverseText, .16),
		uiSelectedPressed: mix(gold, black, .13),
		selected: wash(.27, .23),
		dropTarget: tone(.40, .20),
		focusRing: focus,
		searchFocus: focus,
		linkPressed: label,
		chipSelected: label,
		accentSoft: wash(.11, .12),
		accentSoftStrong: wash(.22, .21),
		success: status(olive), successTint: feedback(olive),
		warning: label, warningTint: wash(.20, .18),
		danger: status(rust), dangerTint: feedback(rust),
		info: tone(.205, .55), infoTint: wash(.085, .095),
	};
}

// Grey is independent of the illustration accent. Both themes mix toward
// their own ink so a stronger state always stands out against the page.
export function neutralColors({ paper, ink, mutedText, surfaceRaised, rule, inverseText }, dark) {
	const shade = (light, night = light) => mix(paper, ink, dark ? night : light);
	return {
		neutralRest: paper,
		neutralInk: ink,
		neutralMuted: mutedText,
		neutralBorder: rule,
		neutralHover: shade(.06, .085),
		neutralPressed: shade(.17, .18),
		neutralPreview: shade(.10, .12),
		neutralSelected: shade(.135, .15),
		neutralSolid: ink,
		neutralOnSolid: inverseText,
		neutralSelectedHover: shade(.89),
		neutralSelectedPressed: shade(.80),
		neutralFocus: shade(.82),
		neutralDisabled: shade(.045),
		neutralDisabledInk: shade(.73),
		neutralSelection: shade(.24),
		neutralLift: surfaceRaised,
		neutralSuccessTint: shade(.07),
		neutralWarningTint: shade(.12),
		neutralDangerTint: shade(.16),
		neutralInfoTint: shade(.05),
	};
}

// A single mapping drives the shared controls, specimens and documentation.
export const neutralRoles = {
	'ui-rest': 'neutral-rest', 'ui-ink': 'neutral-ink', 'ui-muted': 'neutral-muted',
	'ui-border': 'neutral-border', 'ui-stroke': 'neutral-muted', 'ui-strong': 'neutral-ink',
	'ui-hover': 'neutral-hover', 'ui-pressed': 'neutral-pressed', 'ui-preview': 'neutral-preview',
	'ui-lift': 'neutral-lift', 'ui-visited': 'neutral-muted', 'ui-selection': 'neutral-selection',
	'ui-disabled': 'neutral-disabled', 'ui-disabled-ink': 'neutral-disabled-ink',
	'ui-selected-hover': 'neutral-selected-hover', 'ui-selected-pressed': 'neutral-selected-pressed',
	'ill-accent': 'neutral-solid', 'ill-accent-ink': 'neutral-on-solid', selected: 'neutral-selected',
	'focus-ring': 'neutral-focus', 'drop-target': 'neutral-focus',
	'success-tint': 'neutral-success-tint', success: 'neutral-ink',
	'danger-tint': 'neutral-danger-tint', danger: 'neutral-ink',
	'warning-tint': 'neutral-warning-tint', warning: 'neutral-ink',
	'info-tint': 'neutral-info-tint', info: 'neutral-ink',
	paper: 'paper', ink: 'ink',
};

export const stateGroups = [
	['Interaction', [
		['Default', ':enabled', 'ui-rest', 'ui-ink', 'A quiet surface keeps the label prominent.'],
		['Hover', ':hover', 'ui-hover', 'ui-strong', 'Use on precise pointers. Keep the target still.'],
		['Pressed', ':active', 'ui-pressed', 'ui-strong', 'Hold only while the pointer or key is down.'],
		['Focused', ':focus-visible', 'paper', 'ui-ink', 'Draw a two-pixel focus ring with a clear gap.'],
		['Focus within', ':focus-within', 'ui-rest', 'ui-ink', 'Highlight the group while a child has focus.'],
		['Visited', ':visited', 'paper', 'ui-visited', 'Change link text only. Keep the underline.'],
		['Disabled', ':disabled, [aria-disabled="true"]', 'ui-disabled', 'ui-disabled-ink', 'Block activation and suppress hover and press.'],
	]],
	['Selection', [
		['Preview', '[data-preview]', 'ui-preview', 'ui-strong', 'Temporary selection, sometimes called pseudo-select. Keep the current choice until confirmed.'],
		['Selected', '[aria-selected="true"], [aria-pressed="true"]', 'ill-accent', 'ill-accent-ink', 'Keep the fill and check mark after release.'],
		['Selected hover', '[aria-pressed="true"]:hover', 'ui-selected-hover', 'ill-accent-ink', 'Keep selection visible while pointing.'],
		['Selected press', '[aria-pressed="true"]:active', 'ui-selected-pressed', 'ill-accent-ink', 'Shift the selected surface while pressing.'],
		['Current', '[aria-current]', 'selected', 'ui-strong', 'Mark the current page or chapter with a persistent indicator.'],
		['Expanded', '[aria-expanded="true"]', 'selected', 'ui-strong', 'Pair the open state with the visible panel.'],
		['Checked', ':checked', 'ill-accent', 'ill-accent-ink', 'Show a tick or a radio dot.'],
		['Mixed', ':indeterminate, [aria-checked="mixed"]', 'ill-accent', 'ill-accent-ink', 'Use a dash when only some items are checked.'],
		['Initial choice', ':default', 'selected', 'ui-strong', 'Identify the initial form option independently of its current value.'],
		['Text selection', '::selection', 'ui-selection', 'ink', 'Keep selected text legible, including in code.'],
		['Dragging', '[data-dragging]', 'ui-lift', 'ui-ink', 'Lift the carried row above its siblings.'],
		['Drop target', '[data-drop-target]', 'ui-preview', 'ui-strong', 'Outline the destination with a dashed edge.'],
	]],
	['Fields', [
		['Editable', ':read-write', 'paper', 'ui-ink', 'Use a distinct border and a visible caret.'],
		['Read-only', ':read-only', 'ui-rest', 'ui-muted', 'Allow reading and copying. Prevent edits.'],
		['Required', ':required', 'paper', 'ui-strong', 'Include the word required in the label.'],
		['Optional', ':optional', 'paper', 'ui-muted', 'Keep optional fields unmarked or label them optional.'],
		['Placeholder', ':placeholder-shown', 'paper', 'ui-muted', 'Show a hint below a persistent label.'],
		['Valid', ':user-valid', 'success-tint', 'success', 'Show a tick and a confirmation after input.'],
		['Invalid', ':user-invalid, [aria-invalid="true"]', 'danger-tint', 'danger', 'Name the issue and explain how to fix it.'],
	]],
	['System', [
		['Loading', '[aria-busy="true"]', 'ui-rest', 'ui-strong', 'Keep the label and announce progress.'],
		['Empty', '[data-state="empty"]', 'ui-rest', 'ui-muted', 'Explain what is missing and offer a next step.'],
		['Info', '[data-state="info"]', 'info-tint', 'info', 'Pair an information icon with context.'],
		['Success', '[data-state="success"]', 'success-tint', 'success', 'Confirm the completed action with a tick.'],
		['Warning', '[data-state="warning"]', 'warning-tint', 'warning', 'Explain the consequence before continuing.'],
		['Error', '[data-state="error"]', 'danger-tint', 'danger', 'Use an alert icon, a reason and a recovery action.'],
	]],
];
function stateTableFor(title, roles) {
	const rows = stateGroups.flatMap(([, group]) => group.map(([name, selector, surface, text, usage]) => {
		const fill = roles ? roles[surface] : surface;
		const foreground = roles ? roles[text] : text;
		if (!fill || !foreground) throw new Error('Missing state colors for ' + name);
		return [name, selector, '--' + fill, '--' + foreground, usage];
	}));
	return [title, ['State', 'Selector', 'Surface', 'Foreground', 'Behavior'], rows];
}

export const stateTable = stateTableFor('Orange accent states');
export const neutralStateTable = stateTableFor('Neutral grey states', neutralRoles);
