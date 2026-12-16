"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createPrecompressedMiddleware, sendPrecompressedFile, setStaticCacheHeaders } = require("./static-asset-delivery");

const FALLBACK_HTML = `<!DOCTYPE html>
<html>
<head>
<title>VPK</title>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body>
<div id="root">
<h1>VPK Service</h1>
<p>Service is running and ready to serve content.</p>
<p><a href="/healthcheck">Health Check</a></p>
<p><a href="/api/health">API Health Check</a></p>
</div>
</body>
</html>`;

function requireFunction(name, value) {
	if (typeof value !== "function") {
		throw new Error(`registerStaticExportServing requires ${name}`);
	}
	return value;
}

function requirePublicPath(publicPath) {
	if (typeof publicPath !== "string" || publicPath.length === 0) {
		throw new Error("registerStaticExportServing requires publicPath");
	}
	return publicPath;
}

function extractRootStylesheetHrefs(html) {
	const hrefs = [];
	const seen = new Set();
	for (const match of html.matchAll(/<link\b[^>]*>/giu)) {
		const tag = match[0];
		const relMatch = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/iu.exec(tag);
		const relValue = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? "").toLowerCase();
		if (!relValue.split(/\s+/u).includes("stylesheet")) {
			continue;
		}
		const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/iu.exec(tag);
		const href = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "";
		if (!href.startsWith("/_next/static/") || /[\s,;<>"']/u.test(href) || seen.has(href)) {
			continue;
		}
		seen.add(href);
		hrefs.push(href);
	}
	return hrefs;
}

function buildPreloadLinkHeader({
	fsModule = fs,
	logger = console,
	pathModule = path,
	publicPath,
} = {}) {
	requirePublicPath(publicPath);
	try {
		const root = pathModule.resolve(publicPath);
		const indexPath = pathModule.join(root, "index.html");
		if (!fsModule.existsSync(indexPath)) {
			return "";
		}

		const html = fsModule.readFileSync(indexPath, "utf8");
		const entries = [];
		for (const href of extractRootStylesheetHrefs(html)) {
			let pathname;
			try {
				pathname = decodeURIComponent(new URL(href, "https://export.invalid").pathname);
			} catch {
				continue;
			}
			const resolved = pathModule.resolve(root, `.${pathname}`);
			if (!isFileInside(root, resolved, { fsModule, pathModule })) {
				continue;
			}
			entries.push(`<${href}>; rel=preload; as=style`);
		}

		return entries.join(", ");
	} catch (error) {
		logger.warn?.("[STARTUP] Failed to build preload Link header:", error?.message);
		return "";
	}
}

function isRetiredControlPlanePath(requestPath) {
	try {
		requestPath = decodeURIComponent(requestPath);
	} catch {
		return true;
	}
	return /^\/(?:rovo|studio)\/(?:jobs|memories|skills|settings)(?:\/|$)/u.test(requestPath)
		|| /^\/(?:memories|jobs|settings)(?:\/|$)/u.test(requestPath);
}

function rejectRetiredControlPlaneRoute(req, res, next) {
	if (isRetiredControlPlanePath(req.path)) {
		return res.status(404).send("Not found");
	}
	return next();
}

// An optional catch-all such as `app/rovo/[[...id]]` exports only its root page (`rovo.html`) and
// marks the route with a segment file named `rovo/__next.rovo.$oc$id.__PAGE__.txt`. Read those
// markers from the export so a new catch-all route needs no list kept by hand. Longest first, so
// a nested catch-all wins over its parent.
const CATCH_ALL_SEGMENT_FILE = /^__next\..+\.\$o?c\$[^.]+\.__PAGE__\.txt$/u;

function findCatchAllRoots(publicPath, { fsModule = fs, pathModule = path } = {}) {
	const roots = [];
	const walk = (relativeDir) => {
		let entries;
		try {
			entries = fsModule.readdirSync(pathModule.join(publicPath, relativeDir), { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			if (entry.isDirectory()) {
				if (!entry.name.startsWith(".") && !(relativeDir === "" && entry.name === "_next")) walk(pathModule.join(relativeDir, entry.name));
			} else if (relativeDir !== "" && CATCH_ALL_SEGMENT_FILE.test(entry.name)) {
				try {
					if (fsModule.statSync(pathModule.join(publicPath, `${relativeDir}.html`)).isFile()) roots.push(relativeDir.split(pathModule.sep));
				} catch {
					/* a catch-all without a root page has nothing to serve */
				}
			}
		}
	};
	walk("");
	return roots.sort((left, right) => right.length - left.length);
}

function isFileInside(root, file, { fsModule = fs, pathModule = path } = {}) {
	if (!file.startsWith(`${root}${pathModule.sep}`)) return false;
	try {
		return fsModule.statSync(file).isFile();
	} catch {
		return false;
	}
}

function indexHtmlPages(publicPath, { fsModule = fs, pathModule = path } = {}) {
	if (typeof fsModule.readdirSync !== "function") {
		return null;
	}
	const htmlFiles = new Set();
	const walk = (relativeDir) => {
		let entries;
		try {
			entries = fsModule.readdirSync(pathModule.join(publicPath, relativeDir), { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			if (entry.name.startsWith(".")) continue;
			if (entry.isDirectory()) {
				if (!(relativeDir === "" && entry.name === "_next")) {
					walk(pathModule.join(relativeDir, entry.name));
				}
			} else if (entry.isFile() && entry.name.endsWith(".html")) {
				htmlFiles.add(pathModule.resolve(publicPath, relativeDir, entry.name));
			}
		}
	};
	walk("");
	return htmlFiles;
}

// Next.js export writes `a/b.html` beside an `a/b/` directory of RSC segment files, while links
// address the page as `/a/b`. express.static would redirect that to the directory, so point an
// extensionless page path (with or without a trailing slash) at its `.html` file first. A path
// under an exported catch-all with no file of its own (`/rovo/<thread-id>`) gets the catch-all's
// root page. Only a file inside the public directory is used; anything else falls through.
function createCleanUrlMiddleware(publicPath, { catchAllRoots, fsModule = fs, pathModule = path } = {}) {
	const root = pathModule.resolve(requirePublicPath(publicPath));
	const roots = catchAllRoots ?? findCatchAllRoots(root, { fsModule, pathModule });
	const htmlFiles = indexHtmlPages(root, { fsModule, pathModule });
	return function cleanUrlMiddleware(req, res, next) {
		if (!["GET", "HEAD"].includes(req.method) || req.path === "/" || req.path.startsWith("/api/")) return next();
		let decoded;
		try {
			decoded = decodeURIComponent(req.path);
		} catch {
			return next();
		}
		const pagePath = decoded.replace(/\/$/u, "");
		const segments = pagePath.split("/").slice(1);
		if (segments.some((segment) => segment.startsWith(".")) || pathModule.extname(segments.at(-1)) !== "") return next();
		const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
		// An encoded separator is not a path separator, so it never names a page file.
		const resolved = pathModule.resolve(root, `.${pagePath}.html`);
		const hasHtmlPage = htmlFiles
			? resolved.startsWith(`${root}${pathModule.sep}`) && htmlFiles.has(resolved)
			: isFileInside(root, resolved, { fsModule, pathModule });
		if (!/%(?:2f|5c)/iu.test(req.path) && hasHtmlPage) {
			req.url = `${encodeURI(pagePath)}.html${query}`;
			return next();
		}
		const catchAll = roots.find((rootSegments) => segments.length > rootSegments.length && rootSegments.every((segment, index) => segments[index] === segment));
		if (catchAll) req.url = `/${catchAll.map(encodeURIComponent).join("/")}.html${query}`;
		return next();
	};
}

function createStaticExportFallbackHandler({
	logger = console,
	pathModule = path,
	preloadLinkHeader = "",
	publicPath,
} = {}) {
	requirePublicPath(publicPath);
	return async function staticExportFallbackHandler(req, res, next) {
		logger.log?.(`[STATIC] Request for route: ${req.path}`);

		if (isRetiredControlPlanePath(req.path)) {
			return res.status(404).send("Not found");
		}

		if (req.path.startsWith("/api/")) {
			return res.status(404).json({
				error: `API route not found: ${req.path}`,
			});
		}

		if (preloadLinkHeader) {
			res.setHeader("Link", preloadLinkHeader);
		}

		const indexPath = pathModule.join(publicPath, "index.html");
		setStaticCacheHeaders(res, indexPath, pathModule.resolve(publicPath));
		try {
			if (await sendPrecompressedFile(req, res, indexPath, pathModule.resolve(publicPath))) return;
		} catch (error) {
			return next(error);
		}
		// Relative to the public root, so a dot-named parent directory (an agent worktree under
		// `.claude/`) is not mistaken for a dotfile.
		res.sendFile("index.html", { root: pathModule.resolve(publicPath) }, (err) => {
			if (err) {
				logger.log?.(`[STATIC] index.html not found at ${indexPath}`);
				res.status(200).send(FALLBACK_HTML);
			}
		});
	};
}

/**
 * @param {Pick<import("express").Express, "get" | "use">} app
 * @param {{
 *   expressImpl: Pick<typeof import("express"), "static">,
 *   publicPath: string,
 *   fsModule?: typeof fs,
 *   logger?: Partial<Pick<Console, "log" | "warn">>,
 *   pathModule?: typeof path,
 * }} options
 */
function registerStaticExportServing(app, options) {
	requireFunction("app.use", app?.use);
	requireFunction("app.get", app?.get);
	requireFunction("expressImpl.static", options?.expressImpl?.static);
	requirePublicPath(options?.publicPath);
	const { expressImpl, fsModule = fs, logger = console, pathModule = path, publicPath } = options;

	logger.log?.(`[STARTUP] Serving static files from: ${publicPath}`);
	const preloadLinkHeader = buildPreloadLinkHeader({
		fsModule,
		logger,
		pathModule,
		publicPath,
	});
	if (preloadLinkHeader) {
		logger.log?.(`[STARTUP] Preload Link header: ${preloadLinkHeader}`);
	}

	app.use(rejectRetiredControlPlaneRoute);
	app.use(createCleanUrlMiddleware(publicPath, { fsModule, pathModule }));
	app.use(createPrecompressedMiddleware(publicPath, { fsModule, pathModule }));
	app.use(expressImpl.static(publicPath, {
		setHeaders: (res, filePath) => setStaticCacheHeaders(res, filePath, pathModule.resolve(publicPath)),
	}));
	app.get("/{*splat}", createStaticExportFallbackHandler({
		logger,
		pathModule,
		preloadLinkHeader,
		publicPath,
	}));

	return { preloadLinkHeader };
}

module.exports = {
	FALLBACK_HTML,
	createCleanUrlMiddleware,
	findCatchAllRoots,
	indexHtmlPages,
	isRetiredControlPlanePath,
	rejectRetiredControlPlaneRoute,
	buildPreloadLinkHeader,
	createStaticExportFallbackHandler,
	registerStaticExportServing,
};
