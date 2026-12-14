import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

// Render the real VPK components once per build process. The offline reader ships only HTML and token CSS.
function loadKeycaps() {
	const { buildSync } = require('esbuild');
	const { loadCjsModuleFromText } = require('../../../../../scripts/lib/esbuild-cjs-loader.js');
	const { createElement: h } = require('react');
	const { renderToStaticMarkup } = require('react-dom/server');
	const entry = fileURLToPath(new URL('../../../../../components/ui/kbd.tsx', import.meta.url));
	const bundle = buildSync({
		entryPoints: [entry], platform: 'node', format: 'cjs', jsx: 'automatic',
		bundle: true, external: ['react'], loader: { '.css': 'empty' }, write: false,
	});
	const { Kbd, KbdGroup } = loadCjsModuleFromText(bundle.outputFiles[0].text, entry);
	return keys => {
		const labels = { '⌘': 'Command', '⇧': 'Shift', '⌥': 'Option', '⌃': 'Control', Esc: 'Escape' };
		const caps = keys.map((key, index) => h(Kbd, { key: index, 'aria-label': labels[key] ?? key },
			key === 'Esc' ? h('span', null, key) : key));
		return renderToStaticMarkup(caps.length === 1 ? caps[0] : h(KbdGroup, null, caps));
	};
}

let keycaps;
export function shortcutHints(escapedText) {
	return escapedText.replace(/(?<![\p{L}\p{N}_])(?:Esc|[⌘⇧⌥⌃]+[ \t]?[A-Za-z0-9]|(?:(?:Cmd|Command|Ctrl|Control|Shift|Alt|Option)[ \t]*\+[ \t]*)+[A-Za-z0-9])(?![\p{L}\p{N}_])/gu, match => {
		keycaps ??= loadKeycaps();
		if (match.includes('+')) return keycaps(match.split('+').map(key => key.trim()));
		return keycaps(match === 'Esc' ? [match] : Array.from(match.replace(/\s/g, '')));
	});
}

export const KEYCAP_CSS = `[data-vpk-story] kbd[data-slot] {
	display: inline-flex;
	align-items: center;
	vertical-align: middle;
	white-space: nowrap;
	gap: var(--space-2);
}
[data-vpk-story] kbd[data-slot="kbd"] {
	justify-content: center;
	box-sizing: border-box;
	height: var(--space-16);
	min-width: var(--space-16);
	padding-inline: var(--space-4);
	border-radius: var(--radius-control);
	background: var(--neutral-selected);
	color: var(--neutral-ink);
	font: var(--weight-regular) var(--size-small)/var(--line-16) var(--font-body);
	letter-spacing: normal;
	pointer-events: none;
	user-select: none;
}
[data-vpk-story] kbd[data-slot="kbd"].size-4 {
	width: var(--space-16);
	padding-inline: 0;
}`;
