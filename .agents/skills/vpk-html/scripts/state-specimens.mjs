import { neutralRoles, stateGroups } from './interaction-states.mjs';

const marks = {
	Checked: '✓', Mixed: '−', Selected: '✓', Current: '●', Expanded: '⌄',
	Valid: '✓', Invalid: '!', Loading: '…', Empty: '∅', Info: 'ⓘ',
	Success: '✓', Warning: '⚠', Error: '!', Preview: '◌', Dragging: '↕', Required: '*',
};

// Bind only the specimen roles. Switching palettes preserves the form's
// live state and leaves all document tokens and the surrounding UI intact.
export function paletteStyles() {
	return ['orange', 'neutral'].map(palette => {
		const roles = Object.entries(neutralRoles).map(([name, grey]) =>
			'--sample-' + name + ':var(--' + (palette === 'neutral' ? grey : name) + ');');
		return '#fd-states-panel[data-palette="' + palette + '"] {' + roles.join(' ') + '}';
	}).join('\n');
}

export function stateSpecimens() {
	const samples = stateGroups.map(([title, rows]) => {
		const list = rows.map(([name, , surface, ink, usage]) => {
			const mark = marks[name] ? '<b aria-hidden="true">' + marks[name] + '</b>' : '';
			return `<li><span data-sample="${name}" style="background:var(--sample-${surface});color:var(--sample-${ink})">${mark}${name}</span>
				<code data-orange="--${surface}" data-neutral="--${neutralRoles[surface]}">--${surface}</code><small>${usage}</small></li>`;
		}).join('');
		return '<section class="fd-state-group"><h2>' + title + '</h2><ul>' + list + '</ul></section>';
	}).join('');
	return `<div class="fd-palette-switch" role="group" aria-label="State palette">
		<button type="button" data-palette-choice="orange" aria-pressed="true">Orange accent</button>
		<button type="button" data-palette-choice="neutral" aria-pressed="false">Neutral grey</button>
	</div>
	<div class="fd-state-demo">
		<div class="fd-state-buttons" role="group" aria-label="Try selection states">
			<button type="button" data-pin aria-pressed="false">Pin chapter</button>
			<label><input type="checkbox" data-mixed> All steps</label>
			<label><input type="checkbox" data-step checked> Before</label>
			<label><input type="checkbox" data-step> After</label>
			<button type="button" data-clear disabled>Reset</button>
		</div>
		<form novalidate>
			<label for="fd-title">Chapter title (required)</label>
			<div><input id="fd-title" required minlength="3" placeholder="Enter at least three characters" aria-describedby="fd-result">
				<button type="submit">Check title</button></div>
			<output id="fd-result" for="fd-title" aria-live="polite">Try a short title, then correct it.</output>
		</form>
	</div>${samples}`;
}

export function mountStates() {
	const demo = document.querySelector('.fd-state-demo');
	const panel = demo.closest('[role="tabpanel"]');
	const choices = panel.querySelectorAll('[data-palette-choice]');
	for (const button of choices) {
		button.onclick = () => {
			const palette = button.dataset.paletteChoice;
			panel.dataset.palette = palette;
			for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === button));
			for (const code of panel.querySelectorAll('code[data-neutral]')) code.textContent = code.dataset[palette];
			for (const table of panel.querySelectorAll('[data-palette-table]')) table.hidden = table.dataset.paletteTable !== palette;
		};
	}
	const pin = demo.querySelector('[data-pin]');
	const all = demo.querySelector('[data-mixed]');
	const boxes = [...demo.querySelectorAll('[data-step]')];
	const clear = demo.querySelector('[data-clear]');
	const field = demo.querySelector('input[required]');
	const result = demo.querySelector('output');
	const form = demo.querySelector('form');
	const hint = result.textContent;
	function update() {
		all.checked = boxes.every(box => box.checked);
		all.indeterminate = !all.checked && boxes.some(box => box.checked);
		const pinned = pin.getAttribute('aria-pressed') === 'true';
		pin.textContent = pinned ? '✓ Pinned' : 'Pin chapter';
		clear.disabled = !pinned && !field.value && !result.dataset.state && boxes.every(box => box.defaultChecked === box.checked);
	}
	pin.onclick = () => {
		pin.setAttribute('aria-pressed', String(pin.getAttribute('aria-pressed') !== 'true'));
		update();
	};
	all.onchange = () => {
		for (const box of boxes) box.checked = all.checked;
		update();
	};
	for (const box of boxes) box.onchange = update;
	function validate() {
		const valid = field.value.trim().length >= 3;
		result.dataset.state = valid ? 'success' : 'error';
		field.setAttribute('aria-invalid', String(!valid));
		result.textContent = valid ? '✓ Title is ready.' : '! Enter at least three characters.';
		update();
	}
	form.onsubmit = event => {
		event.preventDefault();
		validate();
	};
	field.oninput = () => result.dataset.state ? validate() : update();
	clear.onclick = () => {
		form.reset();
		field.removeAttribute('aria-invalid');
		delete result.dataset.state;
		result.textContent = hint;
		for (const box of boxes) box.checked = box.defaultChecked;
		pin.setAttribute('aria-pressed', 'false');
		update();
		pin.focus();
	};
	update();
}
