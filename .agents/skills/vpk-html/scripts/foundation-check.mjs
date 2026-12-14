import postcss from 'postcss';

const rawPaint = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark)\s*\(/i;
const paintProperty = /^(?:color|background(?:-color)?|fill|stroke|stop-color|.*-color|border(?:-.+)?|outline|box-shadow|text-shadow)$/i;
const inherited = /^(?:none|inherit|initial|unset|transparent|currentcolor|freeze|remove|context-fill|context-stroke)$/i;
const typeProperty = /^(?:font|font-(?:size|weight|family)|line-height|letter-spacing|border(?:-[\w-]+)?-radius)$/;
const reservedRole = /^--(?:ui|neutral|ill|font|radius|size|type|weight|leading|line|stroke|tracking|space|opacity|anatomy|shadow|hairline|vpk-dur)-/;
const variable = /var\(\s*(--[\w-]+)/g;

const spacingProperty = /^(?:(?:scroll-)?(?:margin|padding)|(?:row-|column-)?gap|border-spacing|outline-offset|text-underline-offset|inset|top|right|bottom|left)(?:-[\w-]+)?$/;
const spacingAlias = /^--(?:space-|page-pad-|(?:[\w-]+-)?(?:gap|gutter|padding|margin|inset|rail-room)(?:-|$))/;

function spacingIssue(prop, value) {
	const number = /^--space-(\d+)$/.exec(prop);
	if (number && (Number(number[1]) % 2 || value !== number[1] + 'px')) return 'spacing tokens must match an even pixel value';
	if (!spacingProperty.test(prop) && !spacingAlias.test(prop)) return;
	for (const [, pixels] of value.matchAll(/(\d*\.?\d+)px\b/gi)) {
		if (Number(pixels) % 2) return 'use a multiple of 2px, 4px or 6px';
	}
	if (/(?:clamp\(|\d(?:s|d|l)?v[wh]\b|\dcq[wh]\b)/.test(value)
		&& !/round\((?:nearest|down|up|to-zero),.+,\s*var\(--space-(?:2|4|6)\)\)/.test(value)) {
		return 'round responsive spacing with --space-2, --space-4 or --space-6';
	}
}

// The embedded sheet must match byte for byte. Parse everything outside it,
// including later rules, shadow-root templates, SVG styles and inline styles.
export function foundationIssues(html, expected) {
	const issues = new Set();
	const names = new Set(Array.from(expected.matchAll(/^\s*(--[\w-]+)\s*:/gm), m => m[1]));
	const declared = new Set(names);
	const paints = new Set(Array.from(expected.matchAll(/^\s*--[\w-]+:\s*(color-mix\([^;]+\));/gm), match => match[1]));
	const styleRefs = new Set();
	const used = new Set();
	const report = message => { if (issues.size < 12) issues.add(message); };
	function check(prop, value, context) {
		const error = reason => report(context + ' ' + prop + ': ' + value.slice(0, 105) + ' — ' + reason);
		if (names.has(prop) || reservedRole.test(prop)) error('cannot redefine a Foundations token');
		if (prop.startsWith('--')) declared.add(prop);
		else prop = prop.toLowerCase();
		for (const [, name] of value.matchAll(/var\(\s*(--[\w-]+)\s*,/g)) {
			if (names.has(name)) error('Foundations tokens do not need fallbacks');
		}
		if (paintProperty.test(prop) || typeProperty.test(prop)) {
			for (const [, name] of value.matchAll(variable)) styleRefs.add(name);
		}
		for (const [, name] of value.matchAll(variable)) used.add(name);
		const clean = value.replace(/url\([^)]*\)/gi, '').trim();
		if (inherited.test(clean)) return;
		const spacing = spacingIssue(prop, clean);
		if (spacing) error(spacing);
		if (/^(?:padding|margin|gap|column-gap|row-gap|border-spacing)(?:-[\w-]+)?$/.test(prop)
			&& /(?:^|\s)[1-9]\d*(?:\.\d+)?(?:px|rem|em|mm)(?:\s|$)/.test(clean)) error('use a spacing token');
		if (/^(?:stroke-width|opacity)$/.test(prop) && !/^(?:[01]$|var\(|calc\()/.test(clean)) error('use a Foundations token');
		if (/^(?:border(?!-spacing)(?:-[\w-]+)?|outline)$/.test(prop) && /^[1-9][\d.]*px/.test(clean)) error('use a stroke token');
		if (clean.includes('color-mix(') && !paints.has(clean) && !/^color-mix\(in oklab, var\(--[\w-]+\) var\(--[\w-]+,\s*0%\), var\(--[\w-]+\)\)$/.test(clean)) {
			error('use a Foundations paint recipe');
		}
		if (prop === 'background' && /^[a-z]+$/i.test(clean)) error('use a Foundations background');
		if ((paintProperty.test(prop) || prop.startsWith('--')) && (rawPaint.test(clean)
			|| /^(?:black|white|red|green|blue|orange|purple|yellow|pink|gr[ae]y)$/i.test(clean))) error('use a Foundations color');
		if (/^(?:color|fill|stroke|stop-color|background-color)$/.test(prop) && clean && !/^(?:var|color-mix)\(/.test(clean)) error('use a Foundations paint');
		if (typeProperty.test(prop) && clean !== 'normal' && !/^0(?:px|em)?$/.test(clean)
			&& !/^(?:var|calc|clamp|min|max)\(/.test(clean)) error('use the Foundations scale');
	}
	function inspect(css, inline = false) {
		try {
			const tree = postcss.parse(inline ? 'element{' + css + '}' : css);
			tree.walkAtRules(rule => {
				if (rule.name === 'property' && names.has(rule.params.trim())) report('Cannot register ' + rule.params);
				if (rule.name === 'import') report('External CSS is outside Foundations');
			});
			tree.walkDecls(d => {
				if (d.important && /^(?:color|fill|stroke|background-color)$/.test(d.prop) && !inherited.test(d.value)) {
					report('Cannot force ' + d.prop + ' with !important on ' + d.parent.selector);
				}
				if (d.parent.name === 'font-face' && !d.prop.startsWith('--')) return;
				check(d.prop, d.value, d.parent.selector ?? 'style');
			});
		} catch (error) {
			report('Invalid CSS: ' + (error.reason ?? error.message));
		}
	}

	// Only the two generated theme blocks can introduce roles. Check the
	// component CSS in that sheet too, even if every page is up to date.
	const baseEnd = expected.indexOf('@media');
	if (baseEnd < 0) throw new Error('Missing Foundations component styles');
	inspect(expected.slice(baseEnd));
	const defined = new Set();
	const themeBlocks = postcss.parse(expected.slice(0, baseEnd));
	themeBlocks.walkDecls(/^--/, d => {
		const key = d.parent.selector + ':' + d.prop;
		const spacing = spacingIssue(d.prop, d.value);
		if (spacing) report(d.prop + ' — ' + spacing);
		if (defined.has(key) || d.important) report('Duplicate Foundations declaration ' + key);
		defined.add(key);
		if (d.parent.selector !== ':root' && !defined.has(':root:' + d.prop)) report('Missing light role ' + d.prop);
		for (const [, name] of d.value.matchAll(variable)) {
			if (!names.has(name)) report('Unknown Foundations dependency ' + name);
		}
	});

	let sheets = 0;
	const markup = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>([\s\S]*?)<\/script\s*>|<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi, (_, script, css) => {
		if (script !== undefined) {
			for (const [, name] of script.matchAll(/\b(?:setProperty|removeProperty)\s*\(\s*['"\x60](--[\w-]+)['"\x60]/g)) {
				if (names.has(name) || reservedRole.test(name)) report('Runtime cannot redefine ' + name);
				else declared.add(name);
			}
			for (const [, name] of script.matchAll(/\b(?:cssText\s*=|setAttribute\(\s*['"]style['"]\s*,)\s*['"][^'"\n]*?(--[\w-]+)\s*:/g)) {
				if (names.has(name) || reservedRole.test(name)) report('Runtime cannot redefine ' + name);
			}
		}
		if (css !== undefined) {
			css = css.replace(/\/\* vpk-shared:start \*\/[\s\S]*?\/\* vpk-shared:end \*\//g, block => {
				sheets++;
				if (block !== expected) report('Stale or modified Foundations sheet. Rebuild the document.');
				return '';
			});
			inspect(css);
		}
		return '';
	});
	if (sheets !== 1) report('Expected one current Foundations sheet, found ' + sheets);
	for (const [chart] of markup.matchAll(/<svg\b(?=[^>]*\bdata-vpk-chart(?:\s|=|>))[^>]*>[\s\S]*?<\/svg>/gi)) {
		for (const [, prop, , value] of chart.matchAll(/\s(font-size|font-weight|stroke-width)\s*=\s*(["'])([^"']+)\2/gi)) {
			if (!/^var\(--(?:size|weight|stroke)-[\w-]+\)$/.test(value)) report('Chart ' + prop + ' needs a Foundations token, got ' + value);
			check(prop, value, 'chart');
		}
	}
	for (const [tag] of markup.matchAll(/<[a-z][\w:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
		if (/^<link\b/i.test(tag) && /\brel=["']?stylesheet/i.test(tag)) report('External stylesheets are outside Foundations');
		for (const [, attr, , quoted, plain] of tag.matchAll(/\s(style|fill|stroke|stop-color|color|font-family)\s*=\s*(?:(["'])(.*?)\2|([^\s>]+))/gis)) {
			const value = quoted ?? plain;
			if (attr.toLowerCase() === 'style') inspect(value, true);
			else check(attr.toLowerCase(), value, 'SVG');
		}
	}
	for (const name of used) {
		if (!declared.has(name) && (styleRefs.has(name) || reservedRole.test(name))) report('Unknown Foundations token ' + name);
	}
	return [...issues];
}
