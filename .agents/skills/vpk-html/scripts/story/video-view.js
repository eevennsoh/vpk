(() => {
	function mountPreview() {
		const root = document.querySelector('[data-vpk-story]');
		const panel = root?.querySelector('[data-story-video]');
		const explorer = window.__vpkStoryPlayer;
		const island = document.querySelector('[data-story-player-model]');
		if (!root || !panel || !explorer || !island || root.dataset.videoMounted) return;
		let model = null;
		try { model = JSON.parse(island.textContent || ''); } catch { return; }
		const duration = Number(model?.duration);
		if (!(duration > 0)) return;
		const active = () => root.dataset.storyMode === 'theater';
		const generateButton = panel.querySelector('[data-video-action="generate"]');
		const status = panel.querySelector('[data-video-status]');
		const download = panel.querySelector('[data-video-download]');
		const show = (element, shown) => { if (element) element.hidden = element.inert = !shown; };
		let exportStatus = 'idle', pollTimer = null;
		// The timeline's own aria-valuetext names the chapter, so Video shows no separate chapter line.
		const sync = () => {};
		// Export messages are announced through the screen-reader status and shown on Generate itself (label while busy,
		// tooltip otherwise), so the player keeps no status line under the timeline.
		const renderState = (message, busy = false) => {
			status.textContent = message;
			generateButton.disabled = busy;
			generateButton.setAttribute('aria-busy', String(busy));
			generateButton.textContent = busy ? 'Generating…' : 'Generate video';
			if (message && !busy) generateButton.dataset.tip = message;
			else delete generateButton.dataset.tip;
		};
		const readConfig = () => {
			try { return JSON.parse(document.querySelector('[data-vpk-video-export]')?.textContent || '{}') || {}; } catch { return {}; }
		};
		// The file on disk ships an empty export island, so Generate, its status and its download stay hidden and inert;
		// only a copy served by a local exporter, with an endpoint in the island, can generate a video.
		const exportable = typeof readConfig().endpoint === 'string' && readConfig().endpoint !== '';
		show(generateButton, exportable);
		show(status, exportable);
		const embedded = document.querySelector('[data-story-mp4]');
		const generate = async () => {
			if (exportStatus === 'running') throw new Error('Video generation is already in progress.');
			const config = readConfig();
			exportStatus = 'running'; show(download, false);
			renderState('Preparing your video…', true);
			try {
				const result = await fetch(config.endpoint, {
					method: 'POST', headers: { 'Content-Type': 'application/json', 'X-VPK-Render-Key': config.token || '' },
					body: JSON.stringify({ variant: explorer.getState().variant, theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' }),
				});
				if (!result.ok) throw new Error('The video could not be started.');
				const job = await result.json();
				const endpoint = new URL(config.endpoint, location.href);
				const statusUrl = new URL(job.statusUrl, endpoint).href;
				while (exportStatus === 'running') {
					const response = await fetch(statusUrl, { headers: { 'X-VPK-Render-Key': config.token || '' } });
					if (!response.ok) throw new Error('The video status is unavailable.');
					const current = await response.json();
					if (current.status === 'complete') {
						exportStatus = 'complete';
						download.href = new URL(current.downloadUrl, endpoint).href;
						show(download, true);
						renderState('Your video is ready.');
						return download.href;
					}
					if (current.status === 'failed') throw new Error(current.error || 'Video generation failed.');
					renderState('Generating your video…', true);
					await new Promise(resolve => { pollTimer = window.setTimeout(resolve, 1000); });
				}
			} catch (error) {
				exportStatus = 'failed';
				renderState(error.message);
				throw error;
			}
		};
		const downloadMP4 = async name => {
			const link = document.createElement('a');
			link.download = name;
			link.href = exportable ? await generate() : 'data:video/mp4;base64,' + embedded.textContent;
			document.body.append(link);
			link.click();
			link.remove();
		};
		root.querySelector('[data-video-action="fullscreen"]').addEventListener('click', () => {
			const stage = root.querySelector('.story-layout');
			if (document.fullscreenElement) document.exitFullscreen?.();
			else stage.requestFullscreen?.();
		});
		generateButton.addEventListener('click', () => generate().catch(error => renderState(error.message)));
		// Generate lives in the timeline's action row, after Fullscreen, so the player has no separate title bar.
		const fullscreenButton = root.querySelector('[data-video-action="fullscreen"]');
		if (fullscreenButton) fullscreenButton.after(generateButton, download);
		root.addEventListener('vpk:story-player-state', sync);
		root.addEventListener('vpk:story-mode', event => {
			if (event.detail.mode !== 'theater') return;
			if (explorer.getState().time > duration) explorer.seek(0);
			sync();
		});
		root.dataset.videoMounted = 'true';
		window.__vpkVideoPreview = { getState: () => ({ kind: 'html', active: active(), ...explorer.getState(), exportStatus }), sync, downloadMP4 };
		if (exportable || embedded) root.dispatchEvent(new CustomEvent('vpk:video-export-ready'));
		window.addEventListener('pagehide', () => { if (pollTimer !== null) window.clearTimeout(pollTimer); });
		sync();
	}
	if (document.readyState === 'complete') mountPreview();
	else window.addEventListener('load', mountPreview, { once: true });
})();
