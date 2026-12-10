const shell = "/packages/prototypes/butter/butter-app.tsx";
const viewStorage = "/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts";

function replace(source, pattern, replacement, file) {
	if (!pattern.test(source)) throw new Error(`The Butter catalog preview adapter no longer matches ${file}.`);
	return source.replace(pattern, replacement);
}

export function butterBoardListPreviewPlugin() {
	const adapted = new Set();
	return {
		name: "vpk-butter-board-list-preview",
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
				[
					'const vpkInitialView = new URLSearchParams(globalThis.location?.search).get("vpk-view") === "list" ? "list" : "board";',
					'$1 + ":vpk:" + vpkInitialView;',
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
