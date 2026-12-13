import { existsSync, realpathSync } from "node:fs";
import { createServer, request, STATUS_CODES } from "node:http";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const loopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
const mountPattern = /^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/iu;
const usage = "Usage: node vite-relay.mjs --upstream http://127.0.0.1:<port> --prefix /<project-mount> [--prefix /<asset-mount>] [--port <port>]";

// The host that embeds the prototype can redirect a path that ends in a slash
// (Next does), and a WebSocket handshake cannot follow a redirect. Vite's
// hot-reload client connects to the mount itself, which ends in one, so the
// relay points the client at a slash-free path and maps it back for Vite.
const hotReloadSegment = "__vite-relay-hmr";
const viteClientPath = "/@vite/client";
const viteClientSocketPath = /(\bconst socketHost = `[^`\n]*\$\{")([^"\n]*\/)("\}`;)/u;
const galleryAppPath = "/src/app/App.tsx";
const galleryFeedbackLayer = /\bconst showFeedbackLayer =\s*/u;

/** Leaves the module untouched when a Vite release changes that line; hot reload then needs a manual reload. */
export function moveHotReloadSocket(viteClient) {
	return viteClient.replace(viteClientSocketPath, `$1$2${hotReloadSegment}$3`);
}

/** Suppresses the gallery's floating feedback overlay when a prototype is hosted inside VPK. */
export function disableGalleryFeedbackLayer(galleryApp) {
	return galleryApp.replace(galleryFeedbackLayer, "const showFeedbackLayer = false && ");
}

function restoreViteFlags(requestTarget) {
	const queryIndex = requestTarget.indexOf("?");
	if (queryIndex < 0) {
		return requestTarget;
	}

	const path = requestTarget.slice(0, queryIndex + 1);
	const query = requestTarget.slice(queryIndex + 1);
	return path + query.replace(/(^|&)(import|raw|url)=(?=&|$)/gu, "$1$2");
}

export function createViteRelay({ upstream, prefixes }) {
	const origin = new URL(upstream);
	if (origin.protocol !== "http:" || !loopbackHosts.has(origin.hostname) || origin.pathname !== "/"
		|| origin.username || origin.password || origin.search || origin.hash) {
		throw new Error("The upstream must be a loopback HTTP origin without credentials, path, query, or fragment.");
	}
	const mounts = prefixes.map((prefix) => prefix.replace(/\/$/u, ""));
	if (!mounts.length || mounts.some((prefix) => !mountPattern.test(prefix))) {
		throw new Error("Provide at least one project or asset path prefix.");
	}

	/** Returns the upstream request options, or the status that rejects the request. */
	function route(incoming) {
		const rawTarget = incoming.url ?? "";
		if (!rawTarget.startsWith("/") || !URL.canParse(rawTarget, origin)) {
			return { status: 400 };
		}
		const target = new URL(rawTarget, origin);
		if (target.origin !== origin.origin || !mounts.some((prefix) => target.pathname === prefix || target.pathname.startsWith(prefix + "/"))) {
			return { status: 404 };
		}
		const headers = { ...incoming.headers, host: origin.host };
		if (target.pathname.endsWith("/" + hotReloadSegment)) {
			// Vite accepts its socket only on the mount itself, slash included.
			return { options: { method: incoming.method, path: target.pathname.slice(0, -hotReloadSegment.length) + target.search, headers } };
		}
		const servesViteClient = incoming.method === "GET" && target.pathname.endsWith(viteClientPath);
		const servesGalleryApp = incoming.method === "GET" && target.pathname.endsWith(galleryAppPath);
		const rewriteBody = servesViteClient
			? moveHotReloadSocket
			: servesGalleryApp
				? disableGalleryFeedbackLayer
				: null;
		if (rewriteBody) {
			// The rewritten module needs a full, uncompressed body on every request.
			delete headers["if-none-match"];
			delete headers["if-modified-since"];
			headers["accept-encoding"] = "identity";
		}
		return { options: { method: incoming.method, path: restoreViteFlags(rawTarget), headers }, rewriteBody };
	}

	const relay = createServer((incoming, outgoing) => {
		const { options, status, rewriteBody } = route(incoming);
		if (!options) {
			outgoing.writeHead(status).end();
			return;
		}

		const forwarded = request(origin, options, (response) => {
			response.on("error", () => outgoing.destroy());
			if (!rewriteBody || response.statusCode !== 200) {
				outgoing.writeHead(response.statusCode, response.headers);
				response.pipe(outgoing);
				return;
			}
			const chunks = [];
			response.on("data", (chunk) => chunks.push(chunk));
			response.on("end", () => {
				const body = Buffer.from(rewriteBody(Buffer.concat(chunks).toString("utf8")));
				const { etag: _etag, "last-modified": _lastModified, "transfer-encoding": _encoding, ...headers } = response.headers;
				outgoing.writeHead(200, { ...headers, "content-length": body.length }).end(body);
			});
		});

		forwarded.on("error", () => {
			if (outgoing.headersSent) {
				outgoing.destroy();
			} else {
				outgoing.writeHead(502).end("The native prototype preview is unavailable.");
			}
		});
		incoming.on("error", () => forwarded.destroy());
		outgoing.on("close", () => {
			if (!outgoing.writableFinished) {
				forwarded.destroy();
			}
		});
		incoming.pipe(forwarded);
	});

	// Vite's hot-reload client connects a WebSocket under the same mount. Without
	// this the handshake hangs and the embedded prototype never updates on save.
	// The same client pings this path to learn when a restarted server is back.
	relay.on("upgrade", (incoming, socket, head) => {
		const { options, status } = route(incoming);
		const refuse = (code, message) => {
			socket.write(`HTTP/1.1 ${code} ${message}\r\nConnection: close\r\n\r\n`);
			socket.destroySoon();
		};
		if (!options) {
			refuse(status, STATUS_CODES[status]);
			return;
		}

		const forwarded = request(origin, options);
		forwarded.on("upgrade", (response, upstream, upstreamHead) => {
			const lines = [`HTTP/1.1 ${response.statusCode} ${response.statusMessage}`];
			for (let index = 0; index < response.rawHeaders.length; index += 2) {
				lines.push(`${response.rawHeaders[index]}: ${response.rawHeaders[index + 1]}`);
			}
			socket.write(lines.join("\r\n") + "\r\n\r\n");
			if (upstreamHead.length) socket.write(upstreamHead);
			if (head.length) upstream.write(head);
			// A WebSocket has no half-open state, and server sockets stay writable
			// after the peer ends, so either side finishing closes both.
			const close = () => {
				socket.destroy();
				upstream.destroy();
			};
			for (const side of [socket, upstream]) {
				side.on("end", close);
				side.on("close", close);
				side.on("error", close);
			}
			upstream.pipe(socket);
			socket.pipe(upstream);
		});
		forwarded.on("response", (response) => {
			response.resume();
			refuse(response.statusCode, response.statusMessage);
		});
		forwarded.on("error", () => socket.destroy());
		socket.on("error", () => forwarded.destroy());
		forwarded.end();
	});

	return relay;
}

function main() {
	const { values } = parseArgs({
		options: {
			upstream: { type: "string" },
			prefix: { type: "string", multiple: true, default: [] },
			port: { type: "string", default: "0" },
			help: { type: "boolean", short: "h" },
		},
	});
	if (values.help) {
		console.log(usage);
		return;
	}
	if (!values.upstream || !values.prefix.length || !/^\d+$/u.test(values.port) || Number(values.port) > 65535) {
		throw new Error(usage);
	}

	const relay = createViteRelay({ upstream: values.upstream, prefixes: values.prefix });
	relay.on("error", (error) => {
		console.error(error.message);
		process.exitCode = 1;
	});
	relay.listen(Number(values.port), "127.0.0.1", () => {
		console.log("http://127.0.0.1:" + relay.address().port);
	});
}

const entry = process.argv[1];
if (entry && existsSync(entry) && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
	try {
		main();
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
