import { isProtoboxCloneSlug } from "../lib/protobox-clones.mjs";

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
 * Adapts one copy of Butter that shows every surface. The `vpk-view` query
 * parameter picks Board or List; without it Full Butter keeps its own chrome
 * and saved views. `documentQuery` is the expression that reads the query of
 * the page as the router sees it. `savedViewsScope` is added to the saved-views
 * key, so copies served from one origin keep their own saved views.
 */
function queryViewPlugin(name, documentQuery, savedViewsScope = "") {
	const adapted = new Set();
	return {
		name,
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
				adapted.add(shell);
				return replace(
					source,
					/\bconst hideChrome = /u,
					'const hideChrome = (isFullButter && (search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || ',
					shell,
				);
			}
			if (!file.endsWith(viewStorage)) return;
			adapted.add(viewStorage);
			return scopeSavedViews(
				source,
				[
					`const vpkView = ${documentQuery}.get("vpk-view");`,
					'const vpkInitialView = vpkView === "list" || vpkView === "board" ? vpkView : null;',
					`$1${savedViewsScope ? ` + ${JSON.stringify(savedViewsScope)}` : ""} + (vpkInitialView ? ":vpk:" + vpkInitialView : "");`,
				].join("\n"),
				"vpkInitialView",
			);
		},
		// Runs for builds only. The dev server adapts files as the page asks for them.
		generateBundle() {
			for (const file of [shell, viewStorage]) {
				if (!adapted.has(file)) throw new Error(`The Butter build did not include ${file}.`);
			}
		},
	};
}

/** The live gallery server, which serves every Butter route from one process. */
export function butterLiveViewPreviewPlugin() {
	return queryViewPlugin("vpk-butter-live-view-preview", "new URLSearchParams(globalThis.location?.search)");
}

/**
 * A clone's saved build: one build of the whole branch that shows the project
 * and each of its components. A built Butter routes by URL hash, so the query
 * is the part of the hash after its path. Every clone is served from the VPK
 * origin, so its saved views are kept under the clone's own name.
 */
export function butterCloneViewPreviewPlugin(clone) {
	if (!isProtoboxCloneSlug(clone)) throw new Error("Specify the clone this Butter build is for.");
	return queryViewPlugin("vpk-butter-clone-view-preview", 'new URLSearchParams(globalThis.location?.hash.split("?")[1] ?? "")', `:vpk:clone:${clone}`);
}
