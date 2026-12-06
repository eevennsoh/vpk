(() => {
	// Document actions in the rail: Notes, Export to PDF, Download and Publish to GitHub Gist. Everything works offline;
	// Download needs an http(s) origin and Publish a VPK host, so both stay hidden and inert until the document knows
	// where it is served from. A file:// document makes no request at all.
	const API = '/api/vpk-html';
	const SAVE_DELAY = 600;
	function mountActions(root) {
		if (root.dataset.storyActionsMounted) return;
		const bar = root.querySelector('.story-bar');
		const buttons = Object.fromEntries([...root.querySelectorAll('button[data-story-doc]')].map(button => [button.dataset.storyDoc, button]));
		if (!bar || !buttons.notes || !buttons.print) return;
		root.dataset.storyActionsMounted = 'true';
		const announcer = root.querySelector('[data-story-doc-status]');
		const articles = [...root.querySelectorAll('[data-story-step]')];
		const show = (element, shown) => { if (element) element.hidden = element.inert = !shown; };
		const announce = message => { if (announcer) { announcer.textContent = ''; announcer.textContent = message; } };
		const served = location.protocol === 'http:' || location.protocol === 'https:';
		// A VPK host serves documents at /api/vpk-html/<page>; the page path keys its notes and its gist publish.
		const hostPage = (() => {
			if (!served) return null;
			const match = /^\/api\/vpk-html\/(.+\.html)$/.exec(location.pathname);
			if (!match) return null;
			try { return match[1].split('/').map(decodeURIComponent).join('/'); } catch { return null; }
		})();
		const readJson = async (response, fallback) => {
			const text = await response.text();
			let payload = {};
			try { payload = text ? JSON.parse(text) : {}; } catch { payload = {}; }
			if (!response.ok) throw new Error(typeof payload.error === 'string' && payload.error.trim() ? payload.error.trim() : fallback);
			return payload;
		};

		// Export to PDF prints the document; the print layer (story-actions.css) needs a still of the figure per step.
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
		buttons.print.addEventListener('click', () => { buildStills(); window.print(); });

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
		if (buttons.download) {
			show(buttons.download, served);
			buttons.download.addEventListener('click', async () => {
				buttons.download.disabled = true;
				try { announce(`Downloaded ${await download()}`); }
				catch (error) { announce(`Download failed. ${error.message}`); }
				finally { buttons.download.disabled = false; }
			});
		}

		// Notes: the current step's authored notes, and the reader's own notes for the document. The reader's notes are
		// always kept in localStorage and, when a VPK host answers, synced through its notes route.
		const panel = root.querySelector('[data-story-notes]');
		const stepLabel = panel?.querySelector('[data-story-notes-step]');
		const authored = panel?.querySelector('[data-story-notes-authored]');
		const mine = panel?.querySelector('[data-story-notes-mine]');
		const notesStatus = panel?.querySelector('[data-story-notes-status]');
		const storageKey = `vpk-html:notes:${hostPage ?? location.pathname}`;
		// The reader's text lives in localStorage as { text, revision, synced }. Each edit takes the next revision, which
		// only increases for this document in this browser (it survives reloads), and every PUT carries it: the host keeps
		// the highest revision, so a save still in flight when the page unloaded cannot replace the keepalive save sent
		// after it. Saves within a page also run one at a time. `synced` is set only when the host answered that it holds
		// exactly the text in the box.
		let host = false, saveTimer = null, saving = null, editedSinceLoad = false, stepIndex = 0;
		let draft = { text: '', revision: 0, synced: false };
		const readLocal = () => {
			try {
				const value = JSON.parse(localStorage.getItem(storageKey) || 'null');
				if (!value || typeof value.text !== 'string') return null;
				return { text: value.text, revision: Number.isSafeInteger(value.revision) && value.revision > 0 ? value.revision : 0, synced: value.synced === true };
			} catch { return null; }
		};
		const keep = next => {
			draft = next;
			try { localStorage.setItem(storageKey, JSON.stringify(draft)); return true; }
			catch { return false; }
		};
		// Another tab of the same document may have taken revisions since this one last read them.
		const nextRevision = (floor = 0) => Math.max(draft.revision, readLocal()?.revision ?? 0, floor) + 1;
		const setNotesStatus = message => { if (notesStatus) notesStatus.textContent = message; };
		const notesUrl = () => `${API}/notes?page=${encodeURIComponent(hostPage)}`;
		const putNotes = (save, init = {}) => fetch(notesUrl(), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: save.text, revision: save.revision }), ...init });
		function pushNotes() {
			saveTimer = null;
			if (!host || !mine) return saving;
			setNotesStatus('Saving…');
			if (saving) return saving;
			saving = (async () => {
				let resends = 0;
				while (!draft.synced) {
					const save = draft;
					try {
						const answer = await readJson(await putNotes(save), 'The notes could not be saved.');
						const stored = answer.notes === save.text && answer.revision === save.revision;
						// The reader typed since: a pending debounce sends the newer text, otherwise it goes now.
						if (draft !== save) { if (saveTimer !== null) break; continue; }
						if (stored) {
							keep({ ...save, synced: true });
							if (saveTimer === null) setNotesStatus('Saved to VPK and this browser');
						} else if (Number.isSafeInteger(answer.revision) && resends < 2) {
							// Another browser or tab saved a higher revision; the text in this box is the reader's latest, so it
							// goes again above it.
							resends += 1;
							keep({ text: save.text, revision: nextRevision(answer.revision), synced: false });
						} else throw new Error('The host kept a newer save.');
					} catch (error) {
						if (draft === save) { setNotesStatus(`Saved in this browser only. ${error.message}`); break; }
						if (saveTimer !== null) break;
					}
				}
			})().finally(() => { saving = null; });
			return saving;
		}
		function renderStep(index) {
			stepIndex = index;
			if (!panel || panel.hidden) return;
			const article = articles[index];
			const title = article?.querySelector('h2')?.textContent.trim() || '';
			stepLabel.textContent = `${String(index + 1).padStart(2, '0')} / ${String(articles.length).padStart(2, '0')} · ${title}`;
			const text = article?.querySelector(':scope > .speaker-notes')?.textContent.trim() || '';
			authored.textContent = text || 'No speaker notes for this step.';
			authored.toggleAttribute('data-empty', !text);
		}
		function setNotesOpen(open, { restoreFocus = false } = {}) {
			if (!panel) return;
			if (!open && restoreFocus && panel.contains(document.activeElement)) buttons.notes.focus({ preventScroll: true });
			show(panel, open);
			buttons.notes.setAttribute('aria-expanded', String(open));
			if (open) renderStep(root.story?.getState().index ?? stepIndex);
			else if (saveTimer !== null) { clearTimeout(saveTimer); pushNotes(); }
		}
		if (panel && mine) {
			const local = readLocal();
			if (local) draft = local;
			mine.value = draft.text;
			setNotesStatus(local ? 'Saved in this browser' : '');
			buttons.notes.addEventListener('click', () => setNotesOpen(panel.hidden));
			panel.querySelector('[data-story-notes-close]')?.addEventListener('click', () => setNotesOpen(false, { restoreFocus: true }));
			mine.addEventListener('input', () => {
				editedSinceLoad = true;
				const kept = keep({ text: mine.value, revision: nextRevision(), synced: false });
				if (host) {
					if (saveTimer !== null) clearTimeout(saveTimer);
					saveTimer = setTimeout(pushNotes, SAVE_DELAY);
					setNotesStatus('Saving…');
				} else setNotesStatus(kept ? 'Saved in this browser' : 'This browser cannot keep notes.');
			});
			mine.addEventListener('blur', () => { if (saveTimer !== null) { clearTimeout(saveTimer); pushNotes(); } });
			// The page cannot wait for a save in flight, so the keepalive PUT may reach the host before it; its higher
			// revision keeps the late save from replacing it. The text stays unsynced in localStorage until the host
			// confirms it, and the next load pushes it again if needed.
			window.addEventListener('pagehide', () => {
				if (!host) return;
				if (saveTimer !== null) { clearTimeout(saveTimer); saveTimer = null; }
				if (draft.synced) return;
				putNotes(draft, { keepalive: true }).catch(() => {});
			});
			root.addEventListener('vpk:story-step', event => { if (Number.isInteger(event.detail?.index)) renderStep(event.detail.index); });
			document.addEventListener('keydown', event => {
				if (event.key !== 'Escape' || panel.hidden) return;
				if (!panel.contains(event.target) && event.target !== buttons.notes) return;
				event.preventDefault();
				event.stopPropagation();
				setNotesOpen(false, { restoreFocus: true });
				buttons.notes.focus({ preventScroll: true });
			}, true);
		}

		// Publish to GitHub Gist: confirm, post, then show the link or the refusal in place.
		const dialog = root.querySelector('[data-story-publish]');
		const publish = dialog && {
			body: dialog.querySelector('[data-story-publish-body]'),
			error: dialog.querySelector('[data-story-publish-error]'),
			result: dialog.querySelector('[data-story-publish-result]'),
			url: dialog.querySelector('[data-story-publish-url]'),
			copy: dialog.querySelector('[data-story-publish-copy]'),
			status: dialog.querySelector('[data-story-publish-status]'),
			confirm: dialog.querySelector('[data-story-publish-confirm]'),
			cancels: [...dialog.querySelectorAll('[data-story-publish-cancel]')],
		};
		let publishing = false;
		function resetPublish() {
			show(publish.error, false); publish.error.textContent = '';
			show(publish.result, false); publish.url.value = '';
			show(publish.body, true); show(publish.confirm, true);
			publish.status.textContent = '';
			publish.confirm.disabled = false; publish.confirm.textContent = 'Publish';
			publish.cancels.at(-1).textContent = 'Cancel';
		}
		function closePublish() {
			if (publishing) return;
			if (dialog.open) dialog.close();
		}
		if (publish && buttons.publish) {
			buttons.publish.addEventListener('click', () => {
				resetPublish();
				dialog.showModal();
				publish.confirm.focus();
			});
			dialog.addEventListener('close', () => buttons.publish.focus({ preventScroll: true }));
			dialog.addEventListener('cancel', event => { if (publishing) event.preventDefault(); });
			for (const cancel of publish.cancels) cancel.addEventListener('click', closePublish);
			publish.confirm.addEventListener('click', async () => {
				if (publishing || !host) return;
				publishing = true;
				show(publish.error, false);
				publish.confirm.disabled = true; publish.confirm.textContent = 'Publishing…';
				publish.status.textContent = 'Running the preflight scan and publishing…';
				try {
					const payload = await readJson(await fetch(`${API}/publish-gist`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page: hostPage }) }), 'The gist could not be published.');
					if (typeof payload.url !== 'string') throw new Error('The host answered without a gist link.');
					publish.url.value = payload.url;
					show(publish.body, false); show(publish.confirm, false); show(publish.result, true);
					publish.cancels.at(-1).textContent = 'Done';
					publish.status.textContent = 'Published a secret gist.';
					publish.url.focus(); publish.url.select();
				} catch (error) {
					publish.error.textContent = error.message;
					show(publish.error, true);
					publish.status.textContent = '';
					publish.confirm.textContent = 'Try again';
				} finally {
					publishing = false;
					publish.confirm.disabled = false;
				}
			});
			publish.copy.addEventListener('click', async () => {
				try { await navigator.clipboard.writeText(publish.url.value); publish.status.textContent = 'Copied the gist link.'; }
				catch { publish.url.focus(); publish.url.select(); publish.status.textContent = 'Press Command or Control and C to copy the selected link.'; }
			});
		}

		// A VPK host answers its notes route for this page; nothing else counts as a host.
		if (hostPage) {
			fetch(notesUrl(), { cache: 'no-store', headers: { Accept: 'application/json' } })
				.then(response => readJson(response, 'No VPK host.'))
				.then(payload => {
					if (typeof payload.notes !== 'string') return;
					host = true;
					show(buttons.publish, Boolean(publish));
					if (!mine) return;
					const held = { text: payload.notes, revision: Number.isSafeInteger(payload.revision) && payload.revision > 0 ? payload.revision : 0 };
					if (editedSinceLoad || (readLocal() && !draft.synced)) {
						// Text typed in this browser that the host has not confirmed: it is the reader's latest, so it is sent
						// (above the host's revision if another browser saved since), unless the host already holds it.
						if (draft.text === held.text) {
							keep({ text: held.text, revision: Math.max(draft.revision, held.revision), synced: true });
							if (saveTimer === null) setNotesStatus(held.text ? 'Saved to VPK and this browser' : '');
							return;
						}
						if (draft.revision <= held.revision) keep({ ...draft, revision: nextRevision(held.revision) });
						pushNotes();
						return;
					}
					mine.value = held.text;
					keep({ ...held, synced: true });
					setNotesStatus(held.text ? 'Saved to VPK and this browser' : '');
				})
				.catch(() => {});
		}
	}
	const mount = () => document.querySelectorAll('[data-vpk-story]').forEach(mountActions);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
	else mount();
})();
