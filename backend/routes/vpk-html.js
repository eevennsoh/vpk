"use strict";

const express = require("express");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createRequireLocalDevRequest } = require("../middleware/local-only");

const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..", "..");
const DEFAULT_VPK_HTML_ROOT = path.resolve(__dirname, "..", "..", ".agents", "skills", "vpk-html");
const DEFAULT_NOTES_PATH = path.join(DEFAULT_REPO_ROOT, "output", "vpk-html", "notes.json");
const MAX_NOTES_BYTES = 32 * 1024;
const CATALOG_ROOT_FILES = new Set([
	"CHEATSHEET.md",
	"README.md",
	"SKILL.md",
	"index.html",
]);

function getWildcardRouteValue(value) {
	if (Array.isArray(value)) {
		return value.join("/");
	}

	return typeof value === "string" && value.length > 0 ? value : null;
}

function isPathInside(root, file, pathModule) {
	const relativePath = pathModule.relative(root, file);
	return relativePath !== "" && relativePath !== ".." && !relativePath.startsWith(`..${pathModule.sep}`) && !pathModule.isAbsolute(relativePath);
}

function isMissingPathError(error) {
	return error?.code === "ENOENT" || error?.code === "ENOTDIR";
}

function resolveDeepestExistingPath(filePath, fsModule, pathModule) {
	let candidate = filePath;
	while (true) {
		try {
			return { realPath: fsModule.realpathSync(candidate), missing: candidate !== filePath };
		} catch (error) {
			if (!isMissingPathError(error)) {
				return null;
			}
		}
		try {
			// A dangling symlink exists but its destination cannot be proven to be inside the root.
			fsModule.lstatSync(candidate);
			return null;
		} catch (error) {
			if (!isMissingPathError(error)) {
				return null;
			}
		}
		const parent = pathModule.dirname(candidate);
		if (parent === candidate) {
			return null;
		}
		candidate = parent;
	}
}

function isResolvedPathInside(root, { realPath, missing }, pathModule) {
	return realPath === root ? missing : isPathInside(root, realPath, pathModule);
}

function resolveContainedFile(filePath, rootPath, { fsModule, pathModule, repoRoot, isAllowedRealPath }) {
	const root = resolveDeepestExistingPath(rootPath, fsModule, pathModule);
	if (!root) {
		return null;
	}
	if (repoRoot) {
		const repo = resolveDeepestExistingPath(repoRoot, fsModule, pathModule);
		if (!repo || repo.missing || !isResolvedPathInside(repo.realPath, root, pathModule)) {
			return null;
		}
	}
	if (root.missing) {
		return { filePath, missing: true };
	}

	const file = resolveDeepestExistingPath(filePath, fsModule, pathModule);
	if (!file || !isResolvedPathInside(root.realPath, file, pathModule)) {
		return null;
	}
	if (file.missing) {
		return { filePath, missing: true };
	}
	const relativePath = pathModule.relative(root.realPath, file.realPath).split(pathModule.sep).join("/");
	return isAllowedRealPath(relativePath) ? { filePath: file.realPath } : null;
}

function resolveCatalogAsset(assetPath, {
	fsModule = fs,
	pathModule = path,
	rootDir = DEFAULT_VPK_HTML_ROOT,
} = {}) {
	const normalizedAssetPath = assetPath && assetPath !== "/" ? assetPath : "index.html";
	if (normalizedAssetPath.includes("\0") || normalizedAssetPath.includes("\\")) {
		return null;
	}

	const resolvedRoot = pathModule.resolve(rootDir);
	const resolvedPath = pathModule.resolve(resolvedRoot, normalizedAssetPath);
	if (!isPathInside(resolvedRoot, resolvedPath, pathModule)) {
		return null;
	}

	const pagePath = pathModule.relative(resolvedRoot, resolvedPath).split(pathModule.sep).join("/");
	if (!isAllowedVpkHtmlAssetPath(pagePath)) {
		return null;
	}

	const file = resolveContainedFile(resolvedPath, resolvedRoot, { fsModule, pathModule, isAllowedRealPath: isAllowedVpkHtmlAssetPath });
	return file ? { ...file, pagePath } : null;
}

function resolveVpkHtmlFilePath(assetPath, options) {
	return resolveCatalogAsset(assetPath, options)?.filePath ?? null;
}

// The gallery's pages besides assets/demos/: example documents (their build and content sources stay private) and the
// asset files a story step names as its figure.
const GALLERY_PAGE_PATTERN = /^assets\/(?:examples\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*|diagrams\/[a-z0-9][a-z0-9-]*|illustrations\/[a-z0-9][a-z0-9-]*)\.html$/u;

function isProduction(env) {
	return env.NODE_ENV === "production";
}

function isAllowedVpkHtmlAssetPath(relativePath) {
	if (CATALOG_ROOT_FILES.has(relativePath) || GALLERY_PAGE_PATTERN.test(relativePath)) {
		return true;
	}

	return relativePath.startsWith("assets/demos/") && relativePath.endsWith(".html");
}

// Dev-only, read-only artifact pages for the gallery (ws1 §4.14): `local/<rel>` serves
// repo-relative .html files under artifacts/vpk-html/** or output/vpk-html*/** only. No dot or
// underscore segments (so no traversal and no _src/ sources), and the realpath must stay under
// the matched root (no symlink escape). A missing file resolves so the caller can return 404.
const LOCAL_PAGE_PREFIX = "local/";
const LOCAL_ARTIFACT_PATTERN = /^(artifacts\/vpk-html|output\/vpk-html[a-z0-9-]*)\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.html$/u;

function isLocalPagePath(pagePath) {
	return typeof pagePath === "string" && pagePath.startsWith(LOCAL_PAGE_PREFIX);
}

function resolveLocalArtifact(localPath, {
	fsModule = fs,
	pathModule = path,
	repoRoot = DEFAULT_REPO_ROOT,
} = {}) {
	if (typeof localPath !== "string" || localPath.includes("\0") || localPath.includes("\\")) {
		return null;
	}
	const match = LOCAL_ARTIFACT_PATTERN.exec(localPath);
	if (!match) {
		return null;
	}

	const resolvedRepoRoot = pathModule.resolve(repoRoot);
	const filePath = pathModule.resolve(resolvedRepoRoot, localPath);
	const rootPath = pathModule.resolve(resolvedRepoRoot, match[1]);
	if (!isPathInside(rootPath, filePath, pathModule)) {
		return null;
	}

	const file = resolveContainedFile(filePath, rootPath, {
		fsModule,
		pathModule,
		repoRoot: resolvedRepoRoot,
		isAllowedRealPath: (relativePath) => LOCAL_ARTIFACT_PATTERN.test(`${match[1]}/${relativePath}`),
	});
	return file ? { ...file, pagePath: `${LOCAL_PAGE_PREFIX}${localPath}` } : null;
}

function resolveLocalArtifactFilePath(localPath, options) {
	return resolveLocalArtifact(localPath, options)?.filePath ?? null;
}

function getVpkHtmlPageReference(assetPath, {
	allowLocal = false,
	fsModule = fs,
	pathModule = path,
	repoRoot = DEFAULT_REPO_ROOT,
	rootDir = DEFAULT_VPK_HTML_ROOT,
} = {}) {
	if (isLocalPagePath(assetPath)) {
		if (!allowLocal) {
			return null;
		}
		return resolveLocalArtifact(assetPath.slice(LOCAL_PAGE_PREFIX.length), { fsModule, pathModule, repoRoot });
	}

	return resolveCatalogAsset(assetPath, { fsModule, pathModule, rootDir });
}

function isPlainObject(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readNotesStore(fsModule, notesPath) {
	try {
		const parsed = JSON.parse(fsModule.readFileSync(notesPath, "utf8"));
		return isPlainObject(parsed) ? parsed : {};
	} catch (error) {
		if (error && error.code === "ENOENT") {
			return {};
		}
		throw error;
	}
}

// A page's entry is { notes, revision }. Entries written before revisions existed are plain strings and read as the
// lowest revision, so the first revisioned save replaces them.
function readNotesEntry(store, pagePath) {
	const entry = store[pagePath];
	if (typeof entry === "string") {
		return { notes: entry, revision: 0 };
	}
	if (isPlainObject(entry) && typeof entry.notes === "string" && Number.isSafeInteger(entry.revision) && entry.revision >= 0) {
		return { notes: entry.notes, revision: entry.revision };
	}
	return { notes: "", revision: 0 };
}

function writeNotesStore(fsModule, pathModule, notesPath, store) {
	fsModule.mkdirSync(pathModule.dirname(notesPath), { recursive: true });
	fsModule.writeFileSync(notesPath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
}

function statFile(fsModule, filePath) {
	try {
		const stats = fsModule.statSync(filePath);
		return stats.isFile();
	} catch {
		return false;
	}
}

function execFileAsync(execFileImpl, file, args) {
	return new Promise((resolve, reject) => {
		execFileImpl(file, args, (error, stdout = "", stderr = "") => {
			if (error) {
				const detail = String(stderr || "").trim();
				reject(detail ? new Error(detail) : error);
				return;
			}

			resolve(String(stdout || ""));
		});
	});
}

function parseGistUrl(stdout) {
	return stdout.match(/https?:\/\/\S+/u)?.[0] ?? null;
}

// The publish preflight scan (P1 secrets, P2 local paths, P4 review data, and its warnings) is the skill's own
// prepublishScan, the same one `build.mjs --publish` runs; the route never carries a second scanner.
let publishModulePromise = null;
function loadPrepublishScan() {
	publishModulePromise ??= import(pathToFileURL(path.join(DEFAULT_VPK_HTML_ROOT, "scripts", "publish.mjs")).href);
	return publishModulePromise.then((module) => module.prepublishScan);
}

const FINDING_LABELS = new Map([
	["secret", "Potential credential detected"],
	["local-path", "Local filesystem path detected"],
	["local-url", "Local URL detected"],
	["review-data", "Embedded review data detected"],
	["data-needed", "Unresolved data marker detected"],
	["size", "Document size warning"],
]);

// The scanner embeds offsets and aggregate counts in its messages. Extract only those digits.
function describeFinding({ id, rule, severity, message }) {
	let offset;
	let count;
	if (rule === "secret") {
		offset = / at offset (\d+) \(/u.exec(message)?.[1];
	} else if (rule === "local-path" || rule === "local-url") {
		const match = / at offset (\d+)(?: \((\d+) occurrences\))?(?=;|$)/u.exec(message);
		offset = match?.[1];
		count = match?.[2];
	} else if (rule === "review-data") {
		count = /^(?:publishing )?(\d+) embedded review comments?\b/u.exec(message)?.[1];
	} else if (rule === "data-needed") {
		count = /^(\d+) \[DATA NEEDED:/u.exec(message)?.[1];
	}
	const label = FINDING_LABELS.get(rule) ?? "Preflight issue detected";
	const matches = count && count !== "1" ? `${count} matches` : "1 match";
	const finding = { id, rule, severity, message: `${label} (${matches})` };
	const numericOffset = Number(offset);
	if (Number.isSafeInteger(numericOffset)) {
		finding.offset = numericOffset;
	}
	return finding;
}

function decodePublishHtml(bytes) {
	try {
		const html = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
		// BOM-less UTF-16 with ASCII content can decode as UTF-8 with interleaved NULs.
		return html.includes("\0") ? null : html;
	} catch {
		return null;
	}
}

function createVpkHtmlRouter({
	env = process.env,
	execFileImpl = execFile,
	fsModule = fs,
	prepublishScanImpl = null,
	notesPath = DEFAULT_NOTES_PATH,
	pathModule = path,
	repoRoot = DEFAULT_REPO_ROOT,
	rootDir = DEFAULT_VPK_HTML_ROOT,
} = {}) {
	const router = express.Router();
	const requireLocalDevRequest = createRequireLocalDevRequest({ env });

	function sendVpkHtmlAsset(req, res) {
		const assetPath = getWildcardRouteValue(req.params.assetPath) ?? "index.html";
		const isLocal = isLocalPagePath(assetPath);
		if (isLocal && isProduction(env)) {
			return res.status(404).json({ error: "Not available" });
		}
		const reference = getVpkHtmlPageReference(assetPath, { allowLocal: true, fsModule, pathModule, repoRoot, rootDir });

		if (!reference) {
			return res.status(400).json({ error: "Invalid vpk-html asset path" });
		}
		if (isLocal) {
			res.set("Cache-Control", "no-store");
			res.set("X-Content-Type-Options", "nosniff");
		}
		if (reference.missing) {
			return res.status(404).json({ error: "vpk-html asset not found" });
		}

		const { filePath } = reference;
		return fsModule.stat(filePath, (statError, stats) => {
			if (statError || !stats.isFile()) {
				return res.status(404).json({ error: "vpk-html asset not found" });
			}
			return res.sendFile(filePath, { dotfiles: "allow" }, (sendError) => {
				if (!sendError || res.headersSent) {
					return;
				}

				return res.status(500).json({
					error: "Failed to serve vpk-html asset",
					details: sendError instanceof Error ? sendError.message : String(sendError),
				});
			});
		});
	}

	function resolvePageRequest(req, res) {
		const page = typeof req.query.page === "string" ? req.query.page : "";
		const reference = getVpkHtmlPageReference(page, { allowLocal: true, fsModule, pathModule, repoRoot, rootDir });
		if (!reference) {
			res.status(400).json({ error: "Invalid vpk-html asset path" });
			return null;
		}
		if (reference.missing || !statFile(fsModule, reference.filePath)) {
			res.status(404).json({ error: "vpk-html asset not found" });
			return null;
		}
		return reference;
	}

	router.get("/notes", (req, res) => {
		if (isProduction(env)) {
			return res.status(404).json({ error: "Not available" });
		}

		const reference = resolvePageRequest(req, res);
		if (!reference) {
			return undefined;
		}

		try {
			return res.json(readNotesEntry(readNotesStore(fsModule, notesPath), reference.pagePath));
		} catch (error) {
			return res.status(500).json({
				error: error instanceof Error ? error.message : String(error),
			});
		}
	});

	router.put("/notes", requireLocalDevRequest, (req, res) => {
		const reference = resolvePageRequest(req, res);
		if (!reference) {
			return undefined;
		}

		const notes = req.body && typeof req.body.notes === "string" ? req.body.notes : null;
		if (notes === null || Buffer.byteLength(notes, "utf8") > MAX_NOTES_BYTES) {
			return res.status(400).json({ error: "notes must be a string up to 32KB" });
		}
		// The revision orders a browser's saves across reloads: a save that arrives late (a PUT still in flight when the
		// page unloaded) carries a lower revision than the keepalive save sent after it, and must not replace it.
		const revision = req.body.revision;
		if (!Number.isSafeInteger(revision) || revision < 1) {
			return res.status(400).json({ error: "revision must be a positive integer" });
		}

		try {
			const store = readNotesStore(fsModule, notesPath);
			const held = readNotesEntry(store, reference.pagePath);
			// A repeat of the held save (same revision, same text) is acknowledged; any other save at or below the held
			// revision is superseded, and the answer says what the server holds.
			if (revision < held.revision || (revision === held.revision && notes !== held.notes)) {
				return res.json({ stored: false, ...held });
			}
			if (revision > held.revision) {
				store[reference.pagePath] = { notes, revision };
				writeNotesStore(fsModule, pathModule, notesPath, store);
			}
			return res.json({ stored: true, notes, revision });
		} catch (error) {
			return res.status(500).json({
				error: error instanceof Error ? error.message : String(error),
			});
		}
	});

	// Catalog pages and local artifacts (local/artifacts/vpk-html/**, local/output/vpk-html*/**) publish only after the
	// preflight scan passes; a failed scan answers 422 with its findings and gh never runs.
	router.post("/publish-gist", requireLocalDevRequest, async (req, res) => {
		const page = req.body && typeof req.body.page === "string" ? req.body.page : "";
		const reference = getVpkHtmlPageReference(page, { allowLocal: true, fsModule, pathModule, repoRoot, rootDir });
		if (!reference) {
			return res.status(400).json({ error: "Invalid vpk-html asset path" });
		}
		if (reference.missing || !statFile(fsModule, reference.filePath)) {
			return res.status(404).json({ error: "vpk-html asset not found" });
		}

		let bytes;
		let findings;
		try {
			bytes = fsModule.readFileSync(reference.filePath);
			const html = decodePublishHtml(bytes);
			if (html === null) {
				return res.status(422).json({ error: "Publish preflight requires UTF-8 text without NUL characters" });
			}
			const scan = prepublishScanImpl ?? await loadPrepublishScan();
			findings = scan(html, { label: reference.pagePath }).map(describeFinding);
		} catch (error) {
			return res.status(500).json({ error: `Publish preflight could not run: ${error instanceof Error ? error.message : String(error)}` });
		}
		const errors = findings.filter((finding) => finding.severity === "error");
		if (errors.length > 0) {
			return res.status(422).json({
				error: `Publish preflight failed (${errors.length} ${errors.length === 1 ? "error" : "errors"}). ${errors.map((finding) => finding.message).join(". ")}`,
				findings,
			});
		}

		try {
			const snapshotDir = fsModule.mkdtempSync(pathModule.join(os.tmpdir(), "vpk-html-gist-"));
			let stdout;
			try {
				const snapshotPath = pathModule.join(snapshotDir, pathModule.basename(reference.pagePath));
				fsModule.writeFileSync(snapshotPath, bytes, { flag: "wx", mode: 0o400 });
				stdout = await execFileAsync(execFileImpl, "gh", [
					"gist",
					"create",
					snapshotPath,
					"--desc",
					`vpk-html: ${reference.pagePath}`,
				]);
			} finally {
				try {
					fsModule.rmSync(snapshotDir, { recursive: true, force: true });
				} catch {
					// Preserve the result of the publish attempt even when cleanup fails.
				}
			}
			const url = parseGistUrl(stdout);
			if (!url) {
				return res.status(500).json({ error: "Failed to parse gist URL" });
			}
			return res.json({ ok: true, url });
		} catch (error) {
			return res.status(500).json({ error: error instanceof Error ? error.message : String(error) });
		}
	});

	router.get("/", sendVpkHtmlAsset);
	router.get("/*assetPath", sendVpkHtmlAsset);

	return router;
}

function registerVpkHtmlRoutes(app, dependencies = {}) {
	app.use("/api/vpk-html", createVpkHtmlRouter(dependencies));
}

module.exports = {
	createVpkHtmlRouter,
	getWildcardRouteValue,
	getVpkHtmlPageReference,
	isAllowedVpkHtmlAssetPath,
	isLocalPagePath,
	registerVpkHtmlRoutes,
	resolveLocalArtifactFilePath,
	resolveVpkHtmlFilePath,
};
