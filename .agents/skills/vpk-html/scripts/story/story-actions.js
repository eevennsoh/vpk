(() => {
	function mountActions(root) {
		if (root.dataset.storyActionsMounted) return;
		const bar = root.querySelector('.story-bar');
		const share = root.querySelector('.story-share');
		if (!bar) return;
		root.dataset.storyActionsMounted = 'true';
		const announcer = root.querySelector('[data-story-doc-status]');
		const articles = [...root.querySelectorAll('[data-story-step]')];
		const announce = message => { if (announcer) { announcer.textContent = ''; announcer.textContent = message; } };
		const served = location.protocol === 'http:' || location.protocol === 'https:';
		// Native browser printing needs one still per step.
		let stillsDirty = true;
		const buildStills = () => {
			if (!stillsDirty) return;
			const images = window.__vpkStoryPlayer?.snapshots?.('print');
			if (!images || images.length !== articles.length) return;
			stillsDirty = false;
			articles.forEach((article, index) => {
				let still = article.querySelector(':scope > .story-print-still');
				if (!still) {
					still = document.createElement('figure');
					still.className = 'story-print-still';
					still.setAttribute('aria-hidden', 'true');
					const anchor = article.querySelector(':scope > .story-step-summary') || article.querySelector(':scope > h2');
					if (anchor) anchor.after(still);
					else article.prepend(still);
				}
				const frame = document.createElement('span');
				frame.className = 'story-state-thumb';
				if (images[index].dataset.heroVariant) frame.dataset.heroVariant = images[index].dataset.heroVariant;
				frame.append(images[index]);
				still.replaceChildren(frame);
			});
		};
		const figure = root.querySelector('#story-hero [data-vpk-figure]');
		figure?.addEventListener('vpk:figure-variant', () => { stillsDirty = true; });
		figure?.addEventListener('vpk:figure-resized', () => { stillsDirty = true; });
		window.addEventListener('beforeprint', buildStills);

		// Download saves the file as served, not the live DOM. A local exporter may have filled the Video export island
		// with a render key in the copy it serves; the download blanks it so a saved file never carries a credential.
		const fileName = () => {
			const last = decodeURIComponent(location.pathname.split('/').filter(Boolean).at(-1) || '');
			if (/\.html?$/i.test(last)) return last.replace(/[^\w.-]+/g, '-');
			const slug = document.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
			return `${slug || 'story'}.html`;
		};
		const exportIsland = /(<script type="application\/json" data-vpk-video-export>)([\s\S]*?)(<\/script>)/;
		async function download() {
			const response = await fetch(location.href.split('#')[0], { cache: 'force-cache' });
			if (!response.ok) throw new Error(`The server answered ${response.status}.`);
			let blob = await response.blob();
			const text = await blob.text();
			const island = exportIsland.exec(text);
			if (island && island[2].trim() !== '{}') blob = new Blob([text.replace(exportIsland, '$1{}$3')], { type: 'text/html' });
			else blob = new Blob([blob], { type: 'text/html' });
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = fileName();
			link.hidden = true;
			document.body.append(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			return link.download;
		}
		if (!share) return;
		const button = share.querySelector('[data-story-doc="share"]');
		const menu = share.querySelector('[role="menu"]');
		const html = menu.querySelector('[data-share-html]');
		const mp4 = menu.querySelector('[data-share-mp4]');
		const message = menu.querySelector('[data-share-message]');
		html.hidden = !served;
		const updateAvailability = () => {
			share.hidden = share.inert = html.hidden && mp4.hidden;
		};
		updateAvailability();
		root.addEventListener('vpk:video-export-ready', () => {
			mp4.hidden = false;
			updateAvailability();
		});
		let hideTimer;
		let pointerInput = false;
		const items = () => [...menu.querySelectorAll('[role="menuitem"]:not([hidden])')];
		const open = ({ animate = pointerInput } = {}) => {
			clearTimeout(hideTimer);
			menu.dataset.motion = animate ? 'pointer' : 'none';
			const wasHidden = menu.hidden;
			menu.hidden = false;
			menu.inert = false;
			menu.removeAttribute('aria-hidden');
			button.setAttribute('aria-expanded', 'true');
			if (wasHidden && animate) getComputedStyle(menu).getPropertyValue('opacity');
			menu.dataset.state = 'open';
		};
		const close = ({ animate = pointerInput } = {}) => {
			clearTimeout(hideTimer);
			if (menu.contains(document.activeElement)) button.focus({ preventScroll: true });
			button.setAttribute('aria-expanded', 'false');
			menu.inert = true;
			menu.setAttribute('aria-hidden', 'true');
			menu.dataset.motion = animate ? 'pointer' : 'none';
			menu.dataset.state = 'closed';
			if (!animate) menu.hidden = true;
			else {
				const duration = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vpk-dur-slide-out')) || 120;
				hideTimer = setTimeout(() => { if (menu.dataset.state === 'closed') menu.hidden = true; }, duration);
			}
		};
		close({ animate: false });
		button.addEventListener('click', event => {
			pointerInput = event.detail > 0;
			if (!menu.inert) return close();
			open();
			if (!pointerInput) items()[0].focus();
		});
		share.addEventListener('focusout', event => { if (!share.contains(event.relatedTarget)) close(); });
		document.addEventListener('pointerdown', event => {
			pointerInput = true;
			if (!menu.inert && !share.contains(event.target)) close();
		});
		document.addEventListener('keydown', event => {
			pointerInput = false;
			if (event.key === 'Escape' && !menu.inert) { event.preventDefault(); close({ animate: false }); }
		});
		share.addEventListener('keydown', event => {
			const entries = items();
			const i = entries.indexOf(event.target);
			const next = { ArrowDown: i + 1, ArrowUp: i < 0 ? -1 : i - 1, Home: 0, End: -1 }[event.key];
			if (next === undefined) return;
			event.preventDefault();
			open({ animate: false });
			entries[(next + entries.length) % entries.length].focus();
		});
		root.addEventListener('vpk:story-mode', () => close({ animate: false }));
		document.addEventListener('fullscreenchange', () => close({ animate: false }));
		const run = async (item, action) => {
			if (item.getAttribute('aria-busy') === 'true') return;
			message.hidden = true;
			item.setAttribute('aria-busy', 'true');
			if (item === mp4) mp4.querySelector('span').textContent = 'Generating…';
			try {
				const name = await action();
				announce(`Downloaded ${name}`);
				close();
			} catch (error) {
				message.textContent = error.message;
				message.hidden = false;
				announce(error.message);
				open();
			} finally {
				item.removeAttribute('aria-busy');
				if (item === mp4) mp4.querySelector('span').textContent = 'Generate MP4';
			}
		};
		html.addEventListener('click', () => run(html, download));
		mp4.addEventListener('click', () => run(mp4, async () => {
			const name = fileName().replace(/\.html?$/i, '.mp4');
			await window.__vpkVideoPreview.downloadMP4(name);
			return name;
		}));
	}
	const mount = () => document.querySelectorAll('[data-vpk-story]').forEach(mountActions);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
	else mount();
})();
