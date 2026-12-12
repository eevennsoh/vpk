import { readFile, realpath } from "node:fs/promises";
import { extname, isAbsolute, join, relative } from "node:path";

import { isProtoboxCloneSlug, protoboxCloneBuildDirectory } from "./protobox-clones.mjs";

export const BUTTER_PREVIEW_BUILD_ROOT = "output/protobox/butter-v2";

/** @typedef {"work-item" | "board" | "list"} ButterPreviewBuild */

/** @param {string | undefined} value @returns {value is ButterPreviewBuild} */
export function isButterPreviewBuild(value) {
	return value === "work-item" || value === "board" || value === "list";
}

/**
 * A clone's saved build: one build of the whole branch, kept and served like a
 * component build under the clone's own directory.
 * @typedef {`clone-${string}`} ButterCloneBuild
 */

/** Opens the latest saved build of the clone named by its `clone` query parameter. */
export const BUTTER_CLONE_ENTRY = "/api/butter-v2/clone/latest/index.html";

/** @param {unknown} slug @returns {ButterCloneBuild | undefined} */
export function butterCloneBuild(slug) {
	return isProtoboxCloneSlug(slug) ? /** @type {ButterCloneBuild} */ (protoboxCloneBuildDirectory(slug)) : undefined;
}

/** The clone a build directory belongs to, when it is a clone's. @param {string | undefined} value */
export function butterCloneSlug(value) {
	const slug = value?.startsWith("clone-") ? value.slice("clone-".length) : undefined;
	return butterCloneBuild(slug) === value ? slug : undefined;
}

const CONTENT_TYPES = {
	".css": "text/css; charset=utf-8",
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".avif": "image/avif",
	".ico": "image/x-icon",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".mp3": "audio/mpeg",
	".mp4": "video/mp4",
	".webm": "video/webm",
	".pdf": "application/pdf",
	".wasm": "application/wasm",
};

/** @param {unknown} value */
function isBuildId(value) {
	return typeof value === "string" && /^[a-f0-9]{11}-[a-z0-9]+$/u.test(value);
}

/** @param {ButterPreviewBuild | ButterCloneBuild} preview @param {string} buildId */
export function butterPreviewBuildBase(preview, buildId) {
	return `/api/butter-v2/${preview}/${buildId}/`;
}

/** @param {ButterPreviewBuild | ButterCloneBuild} preview */
export async function readActiveButterPreviewBuild(preview, root = process.cwd()) {
	try {
		const { buildId, entryPath } = JSON.parse(await readFile(join(root, BUTTER_PREVIEW_BUILD_ROOT, preview, "latest.json"), "utf8"));
		if (!isBuildId(buildId)) return undefined;
		if (!await readButterPreviewAsset(preview, buildId, ["index.html"], root)) return undefined;
		return {
			buildId,
			base: butterPreviewBuildBase(preview, buildId),
			entryPath: entryPath === "/teamwork/jira/full-butter" ? entryPath : "/prototypes/butter/teamwork/jira/full-butter",
		};
	} catch {
		return undefined;
	}
}

/** @param {string} directory @param {string} entry */
function contains(directory, entry) {
	const rel = relative(directory, entry);
	return Boolean(rel) && !isAbsolute(rel) && rel !== ".." && !rel.startsWith("../");
}

/** @param {ButterPreviewBuild | ButterCloneBuild} preview @param {string} buildId @param {string[]} asset */
export async function readButterPreviewAsset(preview, buildId, asset, root = process.cwd()) {
	if (!isBuildId(buildId) || !asset.length || asset.some((name) => name.startsWith(".") || /[\/\\\u0000]/u.test(name))) return undefined;
	const extension = extname(asset.at(-1) ?? "").toLowerCase();
	const contentType = /** @type {Record<string, string | undefined>} */ (CONTENT_TYPES)[extension];
	if (!contentType) return undefined;
	try {
		const builds = await realpath(join(root, BUTTER_PREVIEW_BUILD_ROOT, preview, "builds"));
		const directory = await realpath(join(builds, buildId));
		if (!contains(builds, directory)) return undefined;
		const file = await realpath(join(directory, ...asset));
		if (!contains(directory, file)) return undefined;
		return { body: new Uint8Array(await readFile(file)), contentType };
	} catch {
		return undefined;
	}
}
