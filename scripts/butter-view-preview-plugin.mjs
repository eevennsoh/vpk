const shell = "/packages/prototypes/butter/butter-app.tsx";
const viewStorage = "/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts";

export const BUTTER_PREVIEW_VIEWS = ["board", "list"];

function replace(source, pattern, replacement, file) {
	if (!pattern.test(source)) throw new Error(`The Butter catalog preview adapter no longer matches ${file}.`);
	return source.replace(pattern, replacement);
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
			if (id.endsWith(shell)) {
				adapted.add(shell);
				return replace(source, /\bconst hideChrome = /u, "const hideChrome = isFullButter || ", shell);
			}
			if (!id.endsWith(viewStorage)) return;
			adapted.add(viewStorage);

			const scoped = replace(
				source,
				/^(export const FULL_BUTTER_VIEWS_STORAGE_KEY = [^;\n]+);$/mu,
				`$1 + ${JSON.stringify(`:vpk:${view}`)};`,
				viewStorage,
			);
			const withInitialView = replace(scoped, /\bdefaultViewId: null,/u, `defaultViewId: ${initialView},`, viewStorage);
			return replace(
				withInitialView,
				/(\bdefaultViewId: typeof parsed\.defaultViewId === [^\n]+ : )null,/u,
				`$1${initialView},`,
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
