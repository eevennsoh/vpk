"use strict";

const fsSync = require("node:fs");
const fs = require("node:fs/promises");
const path = require("node:path");

const PRECOMPRESSIBLE_EXTENSION = /\.(?:html|css|m?js|json|svg|txt|xml)$/iu;
const CACHEABLE_PUBLIC_MEDIA_EXTENSION = /\.(?:woff2?|ttf|otf|svg|png|jpe?g|webp|avif|gif|ico|mp4|webm)$/iu;

const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const PUBLIC_MEDIA_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";
const REVALIDATE_CACHE_CONTROL = "public, max-age=0";

function isImmutableNextAssetPath(relative) {
	// Next export assets have content-hashed or build-scoped URLs. Fixed root
	// manifests and development assets must still revalidate.
	return relative.startsWith("_next/static/")
		&& !relative.startsWith("_next/static/development/")
		&& !/^_next\/static\/(?:_buildManifest|_ssgManifest)\.js$/u.test(relative);
}

function getStaticCacheControl(relative) {
	if (isImmutableNextAssetPath(relative)) {
		return IMMUTABLE_CACHE_CONTROL;
	}
	if (!relative.startsWith("_next/static/") && CACHEABLE_PUBLIC_MEDIA_EXTENSION.test(relative)) {
		return PUBLIC_MEDIA_CACHE_CONTROL;
	}
	return REVALIDATE_CACHE_CONTROL;
}

function setStaticCacheHeaders(res, filePath, publicPath) {
	const relative = path.relative(publicPath, filePath).split(path.sep).join("/").replace(/\.(?:gz|br)$/u, "");
	res.setHeader("Cache-Control", getStaticCacheControl(relative));
}

async function statFile(file) {
	try {
		const stat = await fs.stat(file);
		return stat.isFile() ? stat : null;
	} catch (error) {
		if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
		throw error;
	}
}

function indexPrecompressedFiles(root, { fsModule = fsSync, pathModule = path } = {}) {
	const index = new Map();
	const walk = (directory) => {
		let entries;
		try {
			entries = fsModule.readdirSync(directory, { withFileTypes: true });
		} catch {
			return;
		}
		const fileNames = new Set();
		for (const entry of entries) {
			if (entry.name.startsWith(".")) continue;
			if (entry.isDirectory()) {
				walk(pathModule.join(directory, entry.name));
			} else if (entry.isFile()) {
				fileNames.add(entry.name);
			}
		}
		for (const name of fileNames) {
			if (!PRECOMPRESSIBLE_EXTENSION.test(name)) continue;
			const hasBr = fileNames.has(`${name}.br`);
			const hasGz = fileNames.has(`${name}.gz`);
			if (!hasBr && !hasGz) continue;
			const file = pathModule.join(directory, name);
			let original;
			try {
				original = fsModule.statSync(file);
			} catch {
				continue;
			}
			if (!original.isFile()) continue;
			const entry = {};
			if (hasBr) {
				const sibling = `${file}.br`;
				try {
					const stat = fsModule.statSync(sibling);
					if (stat.isFile() && stat.size < original.size && stat.mtimeMs >= original.mtimeMs) {
						entry.br = sibling;
					}
				} catch {
					/* ignore sibling stat failures */
				}
			}
			if (hasGz) {
				const sibling = `${file}.gz`;
				try {
					const stat = fsModule.statSync(sibling);
					if (stat.isFile() && stat.size < original.size && stat.mtimeMs >= original.mtimeMs) {
						entry.gz = sibling;
					}
				} catch {
					/* ignore sibling stat failures */
				}
			}
			if (entry.br || entry.gz) {
				index.set(file, entry);
			}
		}
	};
	walk(root);
	return index;
}

async function sendNegotiatedVariants(req, res, file, publicPath, variants) {
	res.vary("Accept-Encoding");
	// Byte ranges refer to the original representation.
	if (req.headers.range || !req.headers["accept-encoding"]) return false;
	const encoding = req.acceptsEncodings(...variants.map((variant) => variant.encoding), "identity");
	if (!encoding) {
		res.sendStatus(406);
		return true;
	}
	if (encoding === "identity") return false;
	const selected = variants.find((variant) => variant.encoding === encoding);
	res.type(path.extname(file));
	res.setHeader("Content-Encoding", encoding);
	setStaticCacheHeaders(res, file, publicPath);
	try {
		await new Promise((resolve, reject) => {
			// Relative to the public root, so a dot-named parent directory is not treated as a dotfile.
			res.sendFile(path.relative(publicPath, selected.sibling), { cacheControl: false, root: publicPath }, (error) => error ? reject(error) : resolve());
		});
	} catch (error) {
		if (!res.headersSent) {
			res.removeHeader("Content-Encoding");
			res.removeHeader("Cache-Control");
		}
		throw error;
	}
	return true;
}

async function sendPrecompressedFile(req, res, file, publicPath) {
	if (!["GET", "HEAD"].includes(req.method) || !PRECOMPRESSIBLE_EXTENSION.test(file)) return false;
	const original = await statFile(file);
	if (!original) return false;
	const variants = [];
	for (const [encoding, extension] of [["br", "br"], ["gzip", "gz"]]) {
		const sibling = `${file}.${extension}`;
		const stat = await statFile(sibling);
		if (stat && stat.size < original.size && stat.mtimeMs >= original.mtimeMs) variants.push({ encoding, sibling });
	}
	return sendNegotiatedVariants(req, res, file, publicPath, variants);
}

function createPrecompressedMiddleware(publicPath, { fsModule = fsSync, pathModule = path } = {}) {
	const root = pathModule.resolve(publicPath);
	const precompressedIndex = indexPrecompressedFiles(root, { fsModule, pathModule });
	return async function precompressedMiddleware(req, res, next) {
		if (!["GET", "HEAD"].includes(req.method) || req.path.startsWith("/api/")) return next();
		try {
			const decoded = decodeURIComponent(req.path);
			if (decoded.split("/").some((segment) => segment.startsWith("."))) return next();
			const file = pathModule.resolve(root, `.${decoded.endsWith("/") ? `${decoded}index.html` : decoded}`);
			if (!file.startsWith(`${root}${pathModule.sep}`)) return next();
			const entry = precompressedIndex.get(file);
			if (!entry) return next();
			const variants = [];
			if (entry.br) variants.push({ encoding: "br", sibling: entry.br });
			if (entry.gz) variants.push({ encoding: "gzip", sibling: entry.gz });
			if (!await sendNegotiatedVariants(req, res, file, root, variants)) next();
		} catch (error) {
			// Let express.static handle malformed URLs with its established status.
			if (error instanceof URIError) next();
			else next(error);
		}
	};
}

module.exports = {
	createPrecompressedMiddleware,
	getStaticCacheControl,
	indexPrecompressedFiles,
	isImmutableNextAssetPath,
	sendPrecompressedFile,
	setStaticCacheHeaders,
};
