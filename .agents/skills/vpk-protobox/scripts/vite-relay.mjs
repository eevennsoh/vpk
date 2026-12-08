import { existsSync, realpathSync } from "node:fs";
import { createServer, request } from "node:http";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const loopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
const mountPattern = /^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/iu;
const usage = "Usage: node vite-relay.mjs --upstream http://127.0.0.1:<port> --prefix /<project-mount> [--prefix /<asset-mount>] [--port <port>]";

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

	return createServer((incoming, outgoing) => {
		const rawTarget = incoming.url ?? "";
		if (!rawTarget.startsWith("/") || !URL.canParse(rawTarget, origin)) {
			outgoing.writeHead(400).end();
			return;
		}
		const target = new URL(rawTarget, origin);
		if (target.origin !== origin.origin || !mounts.some((prefix) => target.pathname === prefix || target.pathname.startsWith(prefix + "/"))) {
			outgoing.writeHead(404).end();
			return;
		}

		const forwarded = request(origin, {
			method: incoming.method,
			path: restoreViteFlags(rawTarget),
			headers: { ...incoming.headers, host: origin.host },
		}, (response) => {
			outgoing.writeHead(response.statusCode, response.headers);
			response.on("error", () => outgoing.destroy());
			response.pipe(outgoing);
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
