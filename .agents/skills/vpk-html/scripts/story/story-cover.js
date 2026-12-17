(() => {
	const model = JSON.parse(document.querySelector('script[data-story-cover-model]').textContent);
	const root = document.querySelector('[data-vpk-story]');
	const layout = document.querySelector('.story-layout');
	const intro = document.querySelector('.story-intro');
	if (!root || !layout || !intro) return;
	intro.querySelector('.story-reading-hint')?.remove();
	intro.querySelector('.story-start')?.remove();
	const cover = document.createElement('div');
	cover.className = 'story-cover';
	cover.insertAdjacentHTML('beforeend', model.markup);
	layout.before(cover);
	cover.querySelector('.story-cover-overview').prepend(intro);
	// "Project / Label": the project reads as the ruled kicker, the rest as the chip over the title.
	const kicker = intro.querySelector('.story-kicker');
	const [project, ...rest] = (kicker?.textContent ?? '').split(' / ');
	if (kicker) {
		const span = document.createElement('span');
		span.textContent = project;
		kicker.replaceChildren(span);
	}
	const title = intro.querySelector('h1');
	const labelText = model.label ?? rest.join(' / ');
	if (labelText || model.back) {
		const label = document.createElement('p');
		label.className = 'story-cover-label';
		label.textContent = labelText;
		if (model.back) label.insertAdjacentHTML('afterbegin', model.back);
		title.before(label);
	}
	// The cover sets the title on two lines, breaking after its first sentence or comma.
	const lines = /^(.+?[.,])\s+(\S.*)$/.exec(title.textContent);
	if (lines) title.replaceChildren(document.createTextNode(lines[1] + ' '), document.createElement('br'), document.createTextNode(lines[2]));
	const reference = intro.querySelector('.story-reference');
	if (reference) {
		const first = layout.querySelector('[data-story-step]');
		const sources = first?.querySelector('.story-reference ul');
		if (sources) {
			sources.append(...reference.querySelectorAll('li'));
			reference.remove();
		} else first?.append(reference);
	}
	const deck = intro.querySelector('.story-deck');
	if (deck) cover.querySelector('.story-cover-index').before(deck);
	// The chapter grid takes the cover's groups as headings and its folios as numbers.
	const picker = root.querySelector('#story-chapters .story-chapter-list');
	if (picker) {
		const chapters = picker.querySelectorAll('[data-story-jump]');
		picker.querySelector('strong')?.remove();
		for (const group of cover.querySelectorAll('.story-cover-group')) {
			const heading = document.createElement('strong');
			heading.textContent = group.querySelector('.story-cover-group-label').textContent;
			const links = group.querySelectorAll('[data-cover-index]');
			chapters[links[0].dataset.coverIndex]?.before(heading);
			for (const link of links) {
				const number = chapters[link.dataset.coverIndex]?.firstElementChild;
				if (number) number.textContent = link.querySelector('.story-cover-folio').textContent;
			}
		}
	}
	cover.addEventListener('click', event => {
		const link = event.target.closest('[data-cover-index]');
		if (!link || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !window.__vpkStory) return;
		event.preventDefault();
		const index = Number(link.dataset.coverIndex);
		const keyboard = event.detail === 0;
		window.__vpkStory.select(index, { animate: !keyboard });
		if (keyboard || root.dataset.storyMode === 'carousel') {
			const heading = root.querySelectorAll('[data-story-step]')[index]?.querySelector('h2');
			heading?.setAttribute('tabindex', '-1');
			heading?.focus({ preventScroll: true });
		}
	});
	// Each tile is a still of its chapter's figure, taken by the player once it runs.
	const fill = () => {
		const images = window.__vpkStoryPlayer?.snapshots?.('cover');
		if (!images) return false;
		for (const picture of cover.querySelectorAll('[data-cover-tile]')) {
			const image = images[Number(picture.dataset.coverTile)];
			// A still, not the stage: it gives up the live figure's hooks so only #story-hero answers to them.
			if (image) {
				image.removeAttribute('data-story-figures');
				for (const point of image.querySelectorAll('[data-vpk-point]')) point.removeAttribute('data-vpk-point');
				picture.replaceChildren(image);
			}
		}
		return true;
	};
	if (!fill()) window.addEventListener('load', fill, { once: true });
})();
