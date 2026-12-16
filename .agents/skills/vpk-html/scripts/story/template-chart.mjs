// A value column gives a zero-based bar. Two columns share an axis with a round
// start and a square end, so direction remains visible in a monochrome print.
const edge = 'var(--ill-edge)';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const label = (x, y, value, anchor = 'start', ink = 'ill-line') =>
	`<text x="${x}" y="${y}" font-family="var(--font-mono)" font-size="var(--size-small)" fill="var(--${ink})" text-anchor="${anchor}">${escape(value)}</text>`;

function barOutline(start, end, centerY) {
	const width = end - start;
	if (width === 0) return `M${start} ${centerY - 9} V${centerY + 9}`;
	const radius = Math.min(3, width / 2);
	const top = centerY - 9;
	const bottom = centerY + 9;
	return `M${start} ${top} H${end - radius} a${radius} ${radius} 0 0 1 ${radius} ${radius} V${bottom - radius} a${radius} ${radius} 0 0 1 -${radius} ${radius} H${start}`;
}

export function valueChart({ values, unit, focus, label: title }) {
	if (!Array.isArray(values) || !values.length) throw new Error('figure.values needs at least one row');
	if (typeof unit !== 'string' || !unit.trim()) throw new Error('figure.unit must name the measurement');
	const columns = values[0]?.length;
	const paired = columns === 3;
	const names = new Set();
	for (const [i, row] of values.entries()) {
		if (!Array.isArray(row) || row.length !== columns || ![2, 3].includes(columns)
			|| typeof row[0] !== 'string' || !row[0].trim() || row.slice(1).some(n => !Number.isFinite(n) || n < 0)) {
			throw new Error(`figure.values[${i}] needs [label, value] or [label, before, after] with consistent columns and finite non-negative numbers`);
		}
		if (names.has(row[0])) throw new Error('Give each figure.values row a unique label');
		names.add(row[0]);
	}
	if (focus !== undefined && !names.has(focus)) throw new Error('figure.focus must match a row label');
	const numbers = values.flatMap(row => row.slice(1));
	const maximum = Math.max(...numbers);
	const measure = text => Array.from(String(text)).reduce((n, char) => n + (char.codePointAt(0) > 0x2ff ? 13 : 7.5), 0);
	// At the reader’s 11px label floor, 376 × 232 fits a 350px phone stage.
	// Grow the drawing for longer labels or additional rows instead of clipping.
	const start = 24 + Math.max(48, ...[...names].map(measure));
	const column = Math.max(64, ...numbers.map(n => measure(n) + 24));
	const reserved = start + column * (columns - 1) + 12;
	const length = Math.max(164, 376 - reserved, measure(unit) + 12, measure(maximum) * 2 + 20);
	const end = start + length;
	const width = length + reserved;
	const height = 80 + values.length * 38;
	const x = value => start + (maximum ? value / maximum * length : 0);
	const grid = (maximum ? [0, 0.25, 0.5, 0.75, 1] : [0]).filter(t => paired || t > 0).map(t =>
		`<line x1="${start + t * length}" y1="38" x2="${start + t * length}" y2="${height - 35}" stroke="var(--ill-guide)" stroke-width="var(--stroke-${t ? "guide" : "rule"})"/>`
	).join('');
	const marks = values.map(([name, first, last], i) => {
		const y = 56 + i * 38;
		const active = name === focus;
		const fill = active ? 'fill="var(--ill-accent)" data-vpk-focal="value"' : 'fill="var(--ill-tone1)"';
		const a = x(first), b = paired ? x(last) : a;
		const text = escape(paired ? `${name} · Before ${first} ${unit} · After ${last} ${unit}` : `${name} · ${first} ${unit}`);
		const mark = paired
			? `<line data-vpk-line x1="${a}" y1="${y}" x2="${b}" y2="${y}" stroke="${edge}" stroke-width="var(--stroke-connector)"/>
				<circle data-vpk-face cx="${a}" cy="${y}" r="7" stroke="${edge}" fill="var(--paper)"/>
				<rect data-vpk-face x="${b - 5}" y="${y - 5}" width="10" height="10" rx="2" stroke="${edge}" ${fill}/>`
			: `<path data-vpk-face d="${barOutline(start, a, y)}" stroke="${edge}"${first === 0 ? ' style="stroke: none"' : ''} ${fill}/>`;
		return `<g data-vpk-point aria-label="${text}" data-tooltip="${text}">${mark}</g>
			<g aria-hidden="true">
			${label(12, y + 4, name)}${label(end + column, y + 4, first, 'end')}
			${paired ? label(end + column * 2, y + 4, last, 'end') : ''}</g>`;
	}).join('');
	return `<svg class="vpk-chart" data-vpk-chart data-vpk-chart-look="flat" role="group" aria-label="${escape(title)}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">
		<g aria-hidden="true">${grid}${label(start, 26, unit, 'start', 'ill-ink50')}
			${paired ? `<circle cx="${end + column - 54}" cy="22" r="5" stroke="${edge}" fill="var(--paper)"/>${label(end + column, 26, 'Before', 'end')}
				<rect x="${end + column * 2 - 51}" y="17" width="10" height="10" rx="2" fill="var(--ill-tone1)" stroke="${edge}"/>${label(end + column * 2, 26, 'After', 'end')}` : label(end + column, 26, 'Value', 'end')}
			${label(start, height - 12, 0, 'middle', 'ill-ink50')}${maximum ? label(end, height - 12, maximum, 'end', 'ill-ink50') : ''}</g>
		${marks}
		${paired ? '' : `<line data-vpk-axis aria-hidden="true" pointer-events="none" x1="${start}" y1="38" x2="${start}" y2="${height - 35}" stroke="var(--ill-guide)" stroke-width="var(--stroke-rule)"/>`}
	</svg>`;
}
