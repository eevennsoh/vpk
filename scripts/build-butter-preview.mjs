import { execFileSync } from "node:child_process";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { BUTTER_PREVIEW_BUILD_ROOT, butterCloneBuild, butterPreviewBuildBase, isButterPreviewBuild } from "../lib/butter-v2-preview-build.mjs";
import { readProtoboxClones } from "../lib/protobox-clones.mjs";

const vpkRoot = resolve(import.meta.dirname, "..");
// `clone <slug>` builds a registered clone; a build name builds that component.
const [first, ...rest] = process.argv.slice(2);
const cloneSlug = first === "clone" ? rest.shift() : undefined;
const preview = first === "clone" ? butterCloneBuild(cloneSlug) : first;
const [checkoutArgument] = rest;
if (!preview || (!cloneSlug && !isButterPreviewBuild(preview))) {
	throw new Error("Specify a Butter preview build: work-item, board, list, or clone <slug>.");
}
const previewRoot = join(vpkRoot, BUTTER_PREVIEW_BUILD_ROOT, preview);

async function personalCheckout() {
	const connectionFile = process.env.VPK_BUTTER_V2_CONNECTION_FILE ?? join(vpkRoot, "output/protobox/butter-v2/connection.json");
	const connection = await readFile(connectionFile, "utf8").then(JSON.parse).catch(() => undefined);
	return connection?.personal?.worktree;
}

async function cloneCheckout() {
	const clone = (await readProtoboxClones(vpkRoot, "butter-v2")).find(({ slug }) => slug === cloneSlug);
	if (!clone) throw new Error(`No clone named ${cloneSlug} is registered here. Create it with pnpm run protobox:clone create butter-v2 ${cloneSlug}.`);
	return clone.worktree;
}

const nativePath = checkoutArgument ?? await (cloneSlug ? cloneCheckout() : personalCheckout());
if (!nativePath) throw new Error("Pass the personal Butter checkout path or connect Butter to this VPK worktree first.");
const checkout = resolve(nativePath);
const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
const branch = git("branch", "--show-current");
const revision = git("rev-parse", "HEAD");
const buildIncludesUncommittedEdits = Boolean(git("status", "--porcelain"));
const buildId = `${revision.slice(0, 11)}-${Date.now().toString(36)}`;
const base = butterPreviewBuildBase(preview, buildId);
const outDir = join(previewRoot, "builds", buildId);

console.log(`Building Butter ${preview} from ${branch || "detached HEAD"} at ${revision.slice(0, 11)}${buildIncludesUncommittedEdits ? " with saved local edits" : ""}.`);
await mkdir(outDir, { recursive: true });
const viewPlugin = new URL("./butter-view-preview-plugin.mjs", import.meta.url);
const buildView = `
	import { build, loadConfigFromFile } from "vite";
	import { butterCloneViewPreviewPlugin, butterViewPreviewPlugin } from ${JSON.stringify(viewPlugin.href)};
	const [base, outDir, view, clone] = process.argv.slice(1);
	process.env.NODE_ENV = "production";
	const native = await loadConfigFromFile({ command: "build", mode: "production" }, "vite.config.ts");
	if (!native) throw new Error("Butter's native Vite configuration is missing.");
	// A view build enters past the Jira for Slack document; a clone keeps the native entry.
	const plugins = (native.config.plugins ?? []).filter((plugin) => view === "clone" || plugin?.name !== "butter-jira-slack-document");
	await build({
		...native.config,
		configFile: false,
		base,
		build: { ...native.config.build, outDir, emptyOutDir: true },
		logLevel: "warn",
		plugins: [...plugins, view === "clone" ? butterCloneViewPreviewPlugin(clone) : butterViewPreviewPlugin(view)],
	});
`;
// Board and List are separate builds of Full Butter, each fixed to its view.
// A clone is one build that shows every surface, picked by the page's query.
const command = preview === "work-item"
	? ["vite", "build", "--base", base, "--outDir", outDir, "--logLevel", "warn"]
	: ["node", "--input-type=module", "--eval", buildView, "--", base, outDir, ...(cloneSlug ? ["clone", cloneSlug] : [preview])];
execFileSync("yarn", ["workspace", "@prototyping/proto-butter", "exec", ...command], {
	cwd: checkout,
	env: { ...process.env, NODE_OPTIONS: "--max-old-space-size=12288", VITE_BIFROST_VERSION: revision, VITE_TELEMETRY_DISABLED: "true" },
	stdio: "inherit",
});

const entry = await readFile(join(outDir, "index.html"), "utf8");
if (!entry.includes(base)) throw new Error("The built Butter preview has an unexpected asset base.");
if (git("rev-parse", "HEAD") !== revision) throw new Error("The Butter checkout advanced during the build. Rebuild to preview the new revision.");
const pending = join(previewRoot, `${buildId}.json`);
await writeFile(pending, `${JSON.stringify({ buildId, branch, revision, buildIncludesUncommittedEdits, entryPath: "/teamwork/jira/full-butter" })}\n`);
await rename(pending, join(previewRoot, "latest.json"));
console.log(`Saved the Butter ${preview} build at ${outDir}.`);
