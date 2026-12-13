import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
	createButterCloneRuntimeRewrites,
	createButterV2RuntimeRewrites,
	getButterV2LiveRuntime,
	resolveButterCloneLivePorts,
	resolveButterV2LivePort,
	resolveButterV2RuntimeOrigin,
} from "./lib/butter-v2-runtime";
import packageMetadata from "./package.json";
import { DEV_STALE_OUTPUT_MAX_AGE_MS } from "./scripts/lib/next-dev-output.js";
import { assertStaticExportThroughWrapper } from "./scripts/lib/static-export-guard.js";

assertStaticExportThroughWrapper();

const projectRoot = process.cwd();
const projectName = packageMetadata.name.replace(/^@[^/]+\//, "");
const localDevelopment = process.env.NODE_ENV === "development" && process.env.NEXT_OUTPUT !== "export";
const butterV2LivePort = localDevelopment ? resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT) : undefined;
const butterV2RuntimeOrigin = localDevelopment
	? resolveButterV2RuntimeOrigin(butterV2LivePort ? getButterV2LiveRuntime(butterV2LivePort) : process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN)
	: undefined;
const butterCloneLivePorts = localDevelopment ? resolveButterCloneLivePorts(process.env.VPK_BUTTER_CLONE_LIVE_PORTS) : new Map<string, number>();
const butterRuntimeRewrites = [
	...(butterV2RuntimeOrigin ? createButterV2RuntimeRewrites(butterV2RuntimeOrigin) : []),
	...createButterCloneRuntimeRewrites(butterCloneLivePorts),
];
const hasButterLiveProxy = Boolean(butterV2LivePort || butterCloneLivePorts.size > 0);
const motionPlusAvailable = process.env.VPK_DISABLE_MOTION_PLUS !== "1"
	&& existsSync(join(projectRoot, "node_modules/motion-plus/dist/react-entry.d.ts"));
const motionFallbackAliases: Record<string, string> = motionPlusAvailable ? {} : {
	"motion-plus/react": "./components/visual/motion-plus-fallback.tsx",
	"@/components/visual/scrolling/scrolling-viewport": "./components/visual/scrolling/scrolling-viewport-fallback.tsx",
};

function shareClientEntryModules(name: string, entries: readonly string[], test: RegExp) {
	return {
		chunks: (chunk: { name?: string }) => chunk.name !== undefined && entries.includes(chunk.name),
		enforce: true,
		minChunks: 2,
		name,
		priority: 29,
		test,
	};
}

const visualDocEntry = "app/visual/[slug]/page";

const nextConfig: NextConfig = {
	...(process.env.VPK_DISABLE_MOTION_PLUS === "1" && { distDir: "output/next-motion-fallback" }),
	...(butterRuntimeRewrites.length > 0 && {
		rewrites: () => Promise.resolve(butterRuntimeRewrites),
	}),
	devIndicators: false,
	allowedDevOrigins: [
		// control-vpk and Playwright fall back to the IPv4 loopback when Portless is off;
		// without it Next blocks dev chunks and the page never hydrates.
		"127.0.0.1",
		`${projectName}.localhost`,
		`*.${projectName}.localhost`,
		// Atlas Tunnel public hosts are ephemeral (`<id>.public.atlastunnel.com`).
		"*.public.atlastunnel.com",
		"*.atlastunnel.com",
	],
	...(process.env.NODE_ENV === "development" && {
		env: {
			NEXT_PUBLIC_VPK_REPO_ROOT: projectRoot,
		},
	}),

	experimental: {
		// The live native server can spend longer transforming a module on its first load.
		...(hasButterLiveProxy && { proxyTimeout: 120_000 }),
		// VPK typechecks with native TypeScript 7, while Next uses the official
		// TypeScript 6 compatibility API for tsconfig paths and plugin support.
		useTypeScriptCli: false,
		// Rewrite named barrel imports to deep paths at build time so only the
		// used symbols ship to the client. recharts (~86 files), the motion
		// packages (~175 files), d3 submodules, @dnd-kit, and @atlaskit/tokens
		// are NOT in Next's default optimizePackageImports list; date-fns
		// benefits too. Preserves types and autocomplete with zero source changes.
		optimizePackageImports: [
			"recharts",
			"motion/react",
			"motion",
			"date-fns",
			"d3-shape",
			"d3-scale",
			"d3-array",
			"d3-geo",
			"d3-sankey",
			"@dnd-kit/core",
			"@dnd-kit/sortable",
			"@atlaskit/tokens",
		],
		// The custom `webpack` hook below would otherwise switch the build to the main process;
		// the build worker keeps webpack's memory out of it, as before the hook existed.
		webpackBuildWorker: true,
		// next dev keeps its output across restarts and prunes only files older than this, only at
		// start (default 7 days); an active stack writes about a GiB an hour. `dev:tmux:stop` removes
		// the output itself; this bounds every other start. The Turbopack cache is not affected.
		turbopackStaleOutputMaxAge: DEV_STALE_OUTPUT_MAX_AGE_MS,
	},

	turbopack: {
		// 16.3 Turbopack memory eviction is default-on; disable with experimental.turbopackMemoryEviction: false if it regresses.
		// Prevent Turbopack from inferring the wrong workspace root.
		root: projectRoot,
		resolveAlias: motionFallbackAliases,
	},

	images: {
		unoptimized: true,
	},

	// Static export for production deployment
	// Enabled when NEXT_OUTPUT=export is set (during Docker build)
	...(process.env.NEXT_OUTPUT === "export" && {
		output: "export",
	}),
	// App layouts and error boundaries load the same primitives and helpers. One named
	// chunk avoids repeating them in the entry files that load together. The logo registry and per-logo
	// loaders also share one named chunk to avoid duplication across route layouts.
	webpack: (config, { isServer }) => {
		if (!motionPlusAvailable) {
			config.resolve.alias = {
				...config.resolve.alias,
				"motion-plus/react$": join(projectRoot, "components/visual/motion-plus-fallback.tsx"),
				"@/components/visual/scrolling/scrolling-viewport$": join(projectRoot, "components/visual/scrolling/scrolling-viewport-fallback.tsx"),
			};
		}
		if (!isServer && config.optimization?.splitChunks && typeof config.optimization.splitChunks === "object") {
			const splitChunks = config.optimization.splitChunks as { cacheGroups?: Record<string, unknown> };
			splitChunks.cacheGroups = {
				...splitChunks.cacheGroups,
				uiPrimitives: {
					chunks: "all",
					enforce: true,
					name: "ui-primitives",
					priority: 30,
					test: /[\\/](?:components[\\/]ui[\\/](?:button|empty|spinner(?:-bloom)?|select(?:-tags)?|tag|tooltip)\.tsx|node_modules[\\/](?:class-variance-authority[\\/]dist[\\/]index|clsx[\\/]dist[\\/]clsx)\.mjs)$/,
				},
				logoMaps: { chunks: "all", enforce: true, name: "logo-maps", priority: 30, test: /[\\/]components[\\/]ui[\\/](data[\\/]logo-data\.ts|data[\\/]logo-third-party-(?:data|icons)\.ts|lazy-glyph\.tsx)$/ },
				// Share modules only across the entries that already use them.
				componentDocs: shareClientEntryModules(
					"component-docs",
					["app/components/[category]/[slug]/page", visualDocEntry],
					/[\\/](?:components[\\/](?:website[\\/]component-doc[\\/]components[\\/][^\\/]+|ui[\\/]code-block)|lib[\\/]highlighter)\.tsx?$/,
				),
				visualStatus: shareClientEntryModules(
					"visual-status",
					[visualDocEntry, "app/preview/blocks/code-review/page"],
					/[\\/]components[\\/]ui[\\/](?:badge|lozenge)\.tsx$/,
				),
			};
		}
		return config;
	},
};

export default nextConfig;
