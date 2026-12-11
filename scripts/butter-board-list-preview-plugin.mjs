const shell = "/packages/prototypes/butter/butter-app.tsx";
const viewStorage = "/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts";
const gallery = "/services/gallery/src/app/App.tsx";

function replace(source, pattern, replacement, file) {
	if (!pattern.test(source)) throw new Error(`The Butter catalog preview adapter no longer matches ${file}.`);
	return source.replace(pattern, replacement);
}

export function butterBoardListPreviewPlugin({ live = false } = {}) {
	const adapted = new Set();
	return {
		name: "vpk-butter-board-list-preview",
		enforce: "pre",
		transformIndexHtml: {
			order: "pre",
			handler(html) {
				if (live) return;
				return replace(html, /\bsrc="\/main\.tsx"/u, 'src="/butter-main.tsx"', "index.html");
			},
		},
		transform(source, id) {
			const file = id.split("?")[0];
			if (live && file.endsWith(gallery)) {
				return replace(
					source,
					/\bconst showFeedbackLayer =\s*/u,
					[
						"const vpkCatalogSearch = new URLSearchParams(window.location.search);",
						'\tconst vpkCatalogView = vpkCatalogSearch.get("vpk-view");',
						'\tconst showFeedbackLayer = vpkCatalogSearch.get("preview") !== "work-item" && vpkCatalogView !== "board" && vpkCatalogView !== "list" && ',
					].join("\n"),
					gallery,
				);
			}
			if (file.endsWith(shell)) {
				adapted.add(shell);
				const hideChrome = live
					? 'const hideChrome = (isFullButter && (search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || '
					: "const hideChrome = isFullButter || ";
				return replace(source, /\bconst hideChrome = /u, hideChrome, shell);
			}
			if (!file.endsWith(viewStorage)) return;
			adapted.add(viewStorage);

			const scoped = replace(
				source,
				/^(export const FULL_BUTTER_VIEWS_STORAGE_KEY = [^;\n]+);$/mu,
				[
					'const vpkView = new URLSearchParams(globalThis.location?.search).get("vpk-view");',
					`const vpkInitialView = vpkView === "list" || vpkView === "board" ? vpkView : ${live ? "null" : '"board"'};`,
					'$1 + (vpkInitialView ? ":vpk:" + vpkInitialView : "");',
				].join("\n"),
				viewStorage,
			);
			const withInitialView = replace(scoped, /\bdefaultViewId: null,/u, "defaultViewId: vpkInitialView,", viewStorage);
			return replace(
				withInitialView,
				/(\bdefaultViewId: typeof parsed\.defaultViewId === [^\n]+ : )null,/u,
				"$1vpkInitialView,",
				viewStorage,
			);
		},
		generateBundle() {
			for (const file of [shell, viewStorage]) {
				if (!adapted.has(file)) throw new Error(`The Butter catalog build did not include ${file}.`);
			}
		},
	};
}
