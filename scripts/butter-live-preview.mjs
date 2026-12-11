import { rename, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { butterBoardListPreviewPlugin } from "./butter-board-list-preview-plugin.mjs";

const [directory, port, base, readyFile] = process.argv.slice(2);
const requireFromGallery = createRequire(join(directory, "package.json"));
const viteRoot = dirname(requireFromGallery.resolve("vite/package.json"));
const { createServer } = await import(pathToFileURL(join(viteRoot, "dist/node/index.js")).href);

process.env.VITE_BIFROST_VERSION = "";
process.env.VITE_TELEMETRY_DISABLED = "true";

const server = await createServer({
	root: directory,
	base,
	// Keep VPK's cache separate and retain the path expected by the native Portal adapter.
	cacheDir: join(directory, "node_modules", `.vpk-butter-${port}`, "node_modules", ".vite"),
	// The native portal adapter reads Vite's optimized entry during the first load.
	optimizeDeps: { include: ["@atlaskit/portal", "@atlaskit/logo/atlassian-icon"] },
	server: {
		host: "127.0.0.1",
		port: Number(port),
		strictPort: true,
		open: false,
		hmr: { path: "updates" },
		fs: { strict: true, allow: [resolve(directory, "../..")] },
	},
	plugins: [butterBoardListPreviewPlugin({ live: true }), {
		name: "vpk-live-butter",
		config(config) {
			config.server.warmup = {
				...config.server.warmup,
				clientFiles: ["./src/app/main.tsx", "../../packages/prototypes/butter/App.tsx"],
			};
		},
		configureServer(vite) {
			vite.middlewares.use((request, response, next) => {
				if (request.url === `${base}ready`) {
					response.setHeader("Content-Type", "text/plain; charset=utf-8");
					response.end(directory);
					return;
				}
				// Next's rewrites serialize bare Vite query flags as empty values.
				request.url = request.url?.replace(/([?&](?:import|raw|url))=(?=&|$)/gu, "$1");
				next();
			});
		},
	}],
});

await server.listen();
const pending = readyFile + "." + process.pid;
await writeFile(pending, JSON.stringify({ directory, port: Number(port), pid: process.pid }));
await rename(pending, readyFile);
server.printUrls();
