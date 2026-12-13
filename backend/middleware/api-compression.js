"use strict";

const zlib = require("node:zlib");

const DEFAULT_COMPRESSION_THRESHOLD_BYTES = 1024;
const DYNAMIC_BROTLI_QUALITY = 4;
const DYNAMIC_GZIP_LEVEL = 6;

const COMPRESSIBLE_CONTENT_TYPE =
	/^(?:application\/(?:json|javascript|xml|[^;\s]+\+(?:json|xml))|text\/(?!event-stream\b)[^;\s]+|image\/svg\+xml)(?:\s*;|$)/iu;

function isNoTransform(cacheControl) {
	return /(?:^|,)\s*no-transform\s*(?:,|$)/iu.test(String(cacheControl || ""));
}

function isEventStream(contentType) {
	return /\btext\/event-stream\b/iu.test(String(contentType || ""));
}

function isCompressibleContentType(contentType) {
	return COMPRESSIBLE_CONTENT_TYPE.test(String(contentType || "").trim());
}

function parseEncodingQuality(acceptEncodingHeader, target) {
	let matched = null;
	let wildcard = null;
	for (const part of String(acceptEncodingHeader || "").split(",")) {
		const segments = part.trim().split(";").map((segment) => segment.trim());
		const name = segments[0]?.toLowerCase();
		if (!name) continue;
		let q = 1;
		for (const param of segments.slice(1)) {
			const match = /^q\s*=\s*(\d+(?:\.\d+)?)$/iu.exec(param);
			if (match) {
				const parsed = Number(match[1]);
				q = Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0;
			}
		}
		if (name === target) matched = q;
		else if (name === "*") wildcard = q;
	}
	return matched ?? wildcard ?? 0;
}

function negotiateCompressionEncoding(acceptEncodingHeader) {
	const brQuality = parseEncodingQuality(acceptEncodingHeader, "br");
	const gzipQuality = parseEncodingQuality(acceptEncodingHeader, "gzip");
	if (brQuality === 0 && gzipQuality === 0) {
		return null;
	}
	return brQuality >= gzipQuality ? "br" : "gzip";
}

function compressPayload(buffer, encoding) {
	if (encoding === "br") {
		return zlib.brotliCompressSync(buffer, {
			params: {
				[zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
				[zlib.constants.BROTLI_PARAM_QUALITY]: DYNAMIC_BROTLI_QUALITY,
				[zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length,
			},
		});
	}
	return zlib.gzipSync(buffer, { level: DYNAMIC_GZIP_LEVEL });
}

function createApiCompressionMiddleware({
	threshold = DEFAULT_COMPRESSION_THRESHOLD_BYTES,
} = {}) {
	return function apiCompressionMiddleware(req, res, next) {
		if (req.method === "HEAD" || !req.headers["accept-encoding"]) {
			return next();
		}

		const originalSend = res.send;
		let delegationDepth = 0;

		res.send = function compressedSend(body) {
			if (typeof body !== "string" && !Buffer.isBuffer(body)) {
				if (body === undefined || body === null || delegationDepth >= 1) {
					res.send = originalSend;
					return originalSend.call(this, body);
				}
				delegationDepth += 1;
				return originalSend.call(this, body);
			}

			res.send = originalSend;

			if (
				res.headersSent ||
				res.statusCode < 200 ||
				res.statusCode === 204 ||
				res.statusCode === 304 ||
				Boolean(res.getHeader("Content-Encoding")) ||
				isNoTransform(res.getHeader("Cache-Control"))
			) {
				return originalSend.call(this, body);
			}

			const existingContentType = res.getHeader("Content-Type");
			if (isEventStream(existingContentType)) {
				return originalSend.call(this, body);
			}
			if (existingContentType) {
				if (!isCompressibleContentType(existingContentType)) {
					return originalSend.call(this, body);
				}
			} else if (Buffer.isBuffer(body)) {
				// Express defaults raw Buffers to application/octet-stream (non-compressible).
				return originalSend.call(this, body);
			}

			const rawBuffer = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
			if (rawBuffer.length < threshold) {
				return originalSend.call(this, body);
			}

			const encoding = negotiateCompressionEncoding(req.headers["accept-encoding"]);
			if (!encoding) {
				return originalSend.call(this, body);
			}

			const compressed = compressPayload(rawBuffer, encoding);
			if (compressed.length >= rawBuffer.length) {
				return originalSend.call(this, body);
			}

			if (!existingContentType && typeof body === "string") {
				res.type("html");
			}
			res.removeHeader("Content-Length");
			res.setHeader("Content-Encoding", encoding);
			res.vary("Accept-Encoding");
			return originalSend.call(this, compressed);
		};

		return next();
	};
}

function registerApiCompressionMiddleware(app, options = {}) {
	if (!app || typeof app.use !== "function") {
		throw new Error("registerApiCompressionMiddleware requires an Express app");
	}
	app.use("/api", createApiCompressionMiddleware(options));
}

module.exports = {
	DEFAULT_COMPRESSION_THRESHOLD_BYTES,
	createApiCompressionMiddleware,
	isCompressibleContentType,
	registerApiCompressionMiddleware,
};
