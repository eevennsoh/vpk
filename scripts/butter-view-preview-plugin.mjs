import { isProtoboxCloneSlug } from "../lib/protobox-clones.mjs";

const shell = "/packages/prototypes/butter/butter-app.tsx";
const experience = "/packages/prototypes/butter/components/full-butter-experience.tsx";
const viewStorage = "/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts";
const gallery = "/services/gallery/src/app/App.tsx";
const DELIVER_PICKER_VIRTUAL_ID = "\0virtual:butter-deliver-agent-picker";
export const DELIVER_PICKER_DEV_BASE = "/__butter-deliver-agent-picker";
const CLONE_LIVE_BASE_PATTERN = /^\/prototypes\/butter-clone\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/u;

export const BUTTER_PREVIEW_VIEWS = ["board", "list"];

/** Extracts the clone slug, router basename, and scoped picker prefix from a clone live Vite base. */
export function parseButterCloneLiveBase(base) {
	if (typeof base !== "string") return undefined;
	const match = CLONE_LIVE_BASE_PATTERN.exec(base);
	if (!match || !isProtoboxCloneSlug(match[1])) return undefined;
	const basename = base.slice(0, -1);
	return {
		slug: match[1],
		basename,
		scopedPickerBase: `${basename}${DELIVER_PICKER_DEV_BASE}`,
	};
}

/**
 * Rewrites a clone-scoped Deliver agent picker request (`<scopedPickerBase>/...`) to the root
 * dev prefix expected by `deliverAgentPickerPlugin`, and rewrites embedded `/__butter-deliver-agent-picker/`
 * asset URLs inside `island.js` and `island.css` back to `<scopedPickerBase>/` so clones never
 * collide with the personal checkout's picker.
 */
export function rewriteScopedDeliverPickerRequest(request, response, scopedPickerBase) {
	if (!scopedPickerBase || !request.url) return false;
	const [rawPathname, ...queryParts] = request.url.split("?");
	const prefix = `${scopedPickerBase}/`;
	if (!rawPathname.startsWith(prefix)) return false;
	const relative = rawPathname.slice(prefix.length);
	const query = queryParts.length > 0 ? `?${queryParts.join("?")}` : "";
	request.url = `${DELIVER_PICKER_DEV_BASE}/${relative}${query}`;

	if (relative !== "island.js" && relative !== "island.css") return true;

	const chunks = [];
	const originalEnd = response.end.bind(response);
	response.write = (chunk, encoding, callback) => {
		if (chunk) {
			chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === "string" ? encoding : "utf8"));
		}
		if (typeof encoding === "function") encoding();
		else if (typeof callback === "function") callback();
		return true;
	};
	response.end = (chunk, encoding, callback) => {
		const done = typeof chunk === "function" ? chunk : typeof encoding === "function" ? encoding : callback;
		if (chunk && typeof chunk !== "function") {
			chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === "string" ? encoding : "utf8"));
		}
		const body = Buffer.concat(chunks);
		if (response.statusCode && response.statusCode >= 400) {
			return originalEnd(body, done);
		}
		const rewritten = body
			.toString("utf8")
			.replaceAll(`${DELIVER_PICKER_DEV_BASE}/`, `${scopedPickerBase}/`);
		response.removeHeader?.("content-length");
		return originalEnd(Buffer.from(rewritten, "utf8"), done);
	};
	return true;
}

function addBrowserRouterBasename(source, basename, file) {
	const value = JSON.stringify(basename);
	if (/<BrowserRouter\b[^>]*>\{galleryShell\}<\/BrowserRouter>/u.test(source)) {
		return source.replace(
			/(<BrowserRouter\b[^>]*)(>\{galleryShell\}<\/BrowserRouter>)/u,
			`$1 basename=${value}$2`,
		);
	}
	if (/(\bcreateElement\(\s*BrowserRouter\s*,\s*)null(\s*,\s*galleryShell\s*\))/u.test(source)) {
		return source.replace(
			/(\bcreateElement\(\s*BrowserRouter\s*,\s*)null(\s*,\s*galleryShell\s*\))/u,
			`$1{ basename: ${value} }$2`,
		);
	}
	if (/(\b_?(?:jsxDEV|jsxs|jsx)\(\s*BrowserRouter\s*,\s*\{)(\s*children:\s*galleryShell\b)/u.test(source)) {
		return source.replace(
			/(\b_?(?:jsxDEV|jsxs|jsx)\(\s*BrowserRouter\s*,\s*\{)(\s*children:\s*galleryShell\b)/u,
			`$1 basename: ${value},$2`,
		);
	}
	throw new Error(`The Butter catalog preview adapter no longer matches ${file}.`);
}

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

/** Keeps `?preview=work-item` locked to the isolated Work Item component and never reveals the Board. */
function isolateWorkItemPreview(source) {
	const withItemKey = replace(
		source,
		/\bconst itemKey = new URLSearchParams\(location\.search\)\.get\(['"]item['"]\);/u,
		'const isWorkItemPreview = new URLSearchParams(location.search).get("preview") === "work-item";\n\tconst itemKey = new URLSearchParams(location.search).get("item") || (isWorkItemPreview ? "R1S-14" : null);',
		experience,
	);
	const withHiddenBoard = replace(
		withItemKey,
		/\bconst boardHidden = /u,
		"const boardHidden = isWorkItemPreview || ",
		experience,
	);
	const withGuardedSelect = replace(
		withHiddenBoard,
		/(\bconst selectItem = React\.useCallback\(\s*\(key(?::\s*string\s*\|\s*null)?\)\s*=>\s*\{)/u,
		'$1 if (!key && new URLSearchParams(route.current.search).get("preview") === "work-item") return;',
		experience,
	);
	return replace(
		withGuardedSelect,
		/\bconst returnToBoard = React\.useCallback\(\(\) => selectItem\(null\), \[selectItem\]\);/u,
		"const returnToBoard = React.useCallback(() => { if (!isWorkItemPreview) selectItem(null); }, [isWorkItemPreview, selectItem]);",
		experience,
	);
}

/**
 * Adapts one copy of Butter that shows every surface. The `vpk-view` query
 * parameter picks Board or List; without it Full Butter keeps its own chrome
 * and saved views. `documentQuery` is the expression that reads the query of
 * the page as the router sees it. `savedViewsScope` is added to the saved-views
 * key, so copies served from one origin keep their own saved views.
 */
function queryViewPlugin(name, documentQuery, savedViewsScope = "", options = {}) {
	const adapted = new Set();
	return {
		name,
		enforce: "pre",
		transform(source, id) {
			if (options.scopedPickerBase && id === DELIVER_PICKER_VIRTUAL_ID) {
				return replace(
					source,
					/"\/__butter-deliver-agent-picker\/"/u,
					JSON.stringify(`${options.scopedPickerBase}/`),
					DELIVER_PICKER_VIRTUAL_ID,
				);
			}
			const file = id.split("?")[0];
			if (file.endsWith(gallery)) {
				let next = replace(
					source,
					/\bconst showFeedbackLayer =\s*/u,
					"const showFeedbackLayer = false && ",
					gallery,
				);
				if (options.basename) {
					next = addBrowserRouterBasename(next, options.basename, gallery);
				}
				return next;
			}
			if (file.endsWith(shell)) {
				adapted.add(shell);
				return replace(
					source,
					/\bconst hideChrome = /u,
					'const hideChrome = (isFullButter && (search.get("preview") === "work-item" || search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || ',
					shell,
				);
			}
			if (file.endsWith(experience)) {
				adapted.add(experience);
				return isolateWorkItemPreview(source);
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
			for (const file of [shell, experience, viewStorage]) {
				if (!adapted.has(file)) throw new Error(`The Butter build did not include ${file}.`);
			}
		},
	};
}

/** The live gallery server, which serves every Butter route from one process. */
export function butterLiveViewPreviewPlugin({ base } = {}) {
	const clone = parseButterCloneLiveBase(base);
	return queryViewPlugin(
		"vpk-butter-live-view-preview",
		"new URLSearchParams(globalThis.location?.search)",
		clone ? `:vpk:clone:${clone.slug}` : "",
		clone ? { basename: clone.basename, scopedPickerBase: clone.scopedPickerBase } : undefined,
	);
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
