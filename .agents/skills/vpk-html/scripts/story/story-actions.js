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
		// The reader's text is a draft { text, revision, synced }, mirrored to localStorage, which every tab of this
		// document in this browser shares. The host keeps the highest revision it is sent and answers what it holds;
		// hostRevision is the highest it has reported on this page. The rules (README, Document actions):
		// R1 an edit takes a revision above the draft's, storage's and the host's; R2 a PUT sends the draft as it is, and
		// only a draft above hostRevision is sent, so a draft is never renumbered without an edit (R5a excepted);
		// R3 an answer holding exactly the save marks the draft synced if it is still that save, without overwriting a
		// newer entry in storage; R4 any other answer leaves the draft unsynced and unsent until the next edit;
		// R5 the GET answer decides from the load-time snapshot; R6 pagehide sends an unsynced draft as a keepalive PUT;
		// R7 a page restored from the back/forward cache sends it again; R8 a status claims only saves that happened;
		// R9 a flush with nothing to send shows where the draft is saved.
		let host = false, saveTimer = null, saving = null, editedSinceLoad = false, stepIndex = 0, hostRevision = 0;
		let draft = { text: '', revision: 0, synced: false };
		const positive = value => (Number.isSafeInteger(value) && value > 0 ? value : 0);
		const readStored = () => {
			try {
				const value = JSON.parse(localStorage.getItem(storageKey) || 'null');
				if (!value || typeof value.text !== 'string') return null;
				return { text: value.text, revision: positive(value.revision), synced: value.synced === true };
			} catch { return null; }
		};
		const snapshot = readStored();
		const write = next => {
			draft = next;
			try { localStorage.setItem(storageKey, JSON.stringify(draft)); return true; }
			catch { return false; }
		};
		// R3: synced at the host's revision, unless another tab has stored a newer edit since.
		const acknowledge = held => {
			const next = { text: held.text, revision: held.revision, synced: true };
			if ((readStored()?.revision ?? 0) > next.revision) draft = next;
			else write(next);
		};
		const nextRevision = () => Math.max(draft.revision, readStored()?.revision ?? 0, hostRevision) + 1;
		const sendable = () => !draft.synced && draft.revision > hostRevision;
		const keptHere = () => { const stored = readStored(); return stored?.text === draft.text && stored.revision === draft.revision; };
		const heldNotes = payload => (typeof payload.notes === 'string' ? { text: payload.notes, revision: positive(payload.revision) } : null);
		const setNotesStatus = message => { if (notesStatus) notesStatus.textContent = message; };
		const savedStatus = () => (!draft.text && !draft.revision ? '' : keptHere() ? 'Saved to VPK and this browser' : 'Saved to VPK');
		const settledStatus = () => setNotesStatus(draft.synced ? savedStatus() : `The host has newer notes. ${keptHere() ? 'Yours are kept in this browser only.' : 'Yours are only in this box.'}`);
		const unsavedStatus = message => setNotesStatus(keptHere() ? `Saved in this browser only. ${message}` : `Not saved: this browser cannot keep notes. ${message}`);
		const notesUrl = () => `${API}/notes?page=${encodeURIComponent(hostPage)}`;
		const putNotes = (save, init = {}) => fetch(notesUrl(), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: save.text, revision: save.revision }), ...init });
		// R3 and R4: one PUT answer.
		function settle(save, payload) {
			const held = heldNotes(payload);
			if (!held) throw new Error('The host answered without its notes.');
			hostRevision = Math.max(hostRevision, held.revision);
			if (draft === save && held.text === save.text && held.revision === save.revision) acknowledge(save);
		}
		// Saves run one at a time; each draft goes once, and a newer one follows unless its debounce will send it.
		async function sendDrafts() {
			while (saveTimer === null && sendable()) {
				const save = draft;
				try { settle(save, await readJson(await putNotes(save), 'The notes could not be saved.')); }
				catch (error) { if (draft === save) { unsavedStatus(error.message); return; } }
				if (draft === save) break;
			}
			if (saveTimer === null) settledStatus();
		}
		function pushNotes() {
			clearTimeout(saveTimer);
			saveTimer = null;
			if (!host) return saving;
			if (!sendable()) { if (!saving) settledStatus(); return saving; }
			setNotesStatus('Saving…');
			saving ??= sendDrafts().finally(() => { saving = null; });
			return saving;
		}
		// R5: the GET answer, decided from the load-time snapshot.
		function settleLoad(held) {
			hostRevision = Math.max(hostRevision, held.revision);
			if (editedSinceLoad) {
				if (draft.revision <= held.revision) write({ ...draft, revision: nextRevision() });
				pushNotes();
			} else if (snapshot && !snapshot.synced && snapshot.revision > held.revision) pushNotes();
			else {
				const fromHost = !snapshot || snapshot.synced;
				if (fromHost) mine.value = held.text;
				if (fromHost || snapshot.text === held.text) acknowledge(held);
				settledStatus();
			}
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
			else pushNotes();
		}
		if (panel && mine) {
			if (snapshot) draft = snapshot;
			mine.value = draft.text;
			setNotesStatus(snapshot ? 'Saved in this browser' : '');
			buttons.notes.addEventListener('click', () => setNotesOpen(panel.hidden));
			panel.querySelector('[data-story-notes-close]')?.addEventListener('click', () => setNotesOpen(false, { restoreFocus: true }));
			mine.addEventListener('input', () => {
				editedSinceLoad = true;
				const kept = write({ text: mine.value, revision: nextRevision(), synced: false });
				if (host) {
					clearTimeout(saveTimer);
					saveTimer = setTimeout(pushNotes, SAVE_DELAY);
					setNotesStatus('Saving…');
				} else setNotesStatus(kept ? 'Saved in this browser' : 'This browser cannot keep notes.');
			});
			mine.addEventListener('blur', pushNotes);
			// The page cannot wait for a save in flight, so the keepalive PUT may reach the host before it; its higher
			// revision keeps the late save from replacing it. The draft stays unsynced until a host answer says otherwise.
			window.addEventListener('pagehide', () => {
				clearTimeout(saveTimer);
				saveTimer = null;
				if (host && sendable()) putNotes(draft, { keepalive: true }).catch(() => {});
			});
			window.addEventListener('pageshow', event => { if (event.persisted) pushNotes(); });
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
					const held = heldNotes(payload);
					if (!held) return;
					host = true;
					show(buttons.publish, Boolean(publish));
					if (mine) settleLoad(held);
				})
				.catch(() => {});
		}
	}
	const mount = () => document.querySelectorAll('[data-vpk-story]').forEach(mountActions);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
	else mount();
})();
