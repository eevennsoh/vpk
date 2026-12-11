const shell = "/packages/prototypes/butter/butter-app.tsx";
const viewStorage = "/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts";
const gallery = "/services/gallery/src/app/App.tsx";

export const BUTTER_PREVIEW_VIEWS = ["board", "list"];

function replace(source, pattern, replacement, file) {
	if (!pattern.test(source)) throw new Error(`The Butter catalog preview adapter no longer matches ${file}.`);
	return source.replace(pattern, replacement);
}

/** Gives the saved views their own storage key and makes `initialView` the view they open on. */
function scopeSavedViews(source, storageKey, initialView) {
	const scoped = replace(source, /^(export const FULL_BUTTER_VIEWS_STORAGE_KEY = [^;\n]+);$/mu, storageKey, viewStorage);
	const withInitialView = replace(scoped, /\bdefaultViewId: null,/u, `defaultViewId: ${initialView},`, viewStorage);
	return replace(
		withInitialView,
		/(\bdefaultViewId: typeof parsed\.defaultViewId === [^\n]+ : )null,/u,
		`$1${initialView},`,
		viewStorage,
	);
}

/**
 * Builds Full Butter as one catalog component: without the product chrome and
 * opening on `view`. Each view is its own build with its own saved-views key,
 * so the Board and List catalog pages never change each other's state.
 */
export function butterViewPreviewPlugin(view) {
	if (!BUTTER_PREVIEW_VIEWS.includes(view)) throw new Error(`Specify the Butter view to build: ${BUTTER_PREVIEW_VIEWS.join(" or ")}.`);
	const initialView = JSON.stringify(view);
	const adapted = new Set();
	return {
		name: "vpk-butter-view-preview",
		enforce: "pre",
		transformIndexHtml: {
			order: "pre",
			handler(html) {
				return replace(html, /\bsrc="\/main\.tsx"/u, 'src="/butter-main.tsx"', "index.html");
			},
		},
		transform(source, id) {
			const file = id.split("?")[0];
			if (file.endsWith(shell)) {
				adapted.add(shell);
				return replace(source, /\bconst hideChrome = /u, "const hideChrome = isFullButter || ", shell);
			}
			if (!file.endsWith(viewStorage)) return;
			adapted.add(viewStorage);
			return scopeSavedViews(source, `$1 + ${JSON.stringify(`:vpk:${view}`)};`, initialView);
		},
		generateBundle() {
			for (const file of [shell, viewStorage]) {
				if (!adapted.has(file)) throw new Error(`The Butter catalog build did not include ${file}.`);
			}
		},
	};
}

/**
 * Adapts the live gallery server, which serves every Butter route from one
 * process. The page's `vpk-view` query parameter picks Board or List there;
 * without it Full Butter keeps its own chrome and saved views.
 */
export function butterLiveViewPreviewPlugin() {
	return {
		name: "vpk-butter-live-view-preview",
		enforce: "pre",
		transform(source, id) {
			const file = id.split("?")[0];
			if (file.endsWith(gallery)) {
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
				return replace(
					source,
					/\bconst hideChrome = /u,
					'const hideChrome = (isFullButter && (search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || ',
					shell,
				);
			}
			if (!file.endsWith(viewStorage)) return;
			return scopeSavedViews(
				source,
				[
					'const vpkView = new URLSearchParams(globalThis.location?.search).get("vpk-view");',
					'const vpkInitialView = vpkView === "list" || vpkView === "board" ? vpkView : null;',
					'$1 + (vpkInitialView ? ":vpk:" + vpkInitialView : "");',
				].join("\n"),
				"vpkInitialView",
			);
		},
	};
}
