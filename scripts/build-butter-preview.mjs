import { execFileSync } from "node:child_process";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { BUTTER_PREVIEW_BUILD_ROOT, butterPreviewBuildBase, isButterPreviewBuild } from "../lib/butter-v2-preview-build.mjs";

const vpkRoot = resolve(import.meta.dirname, "..");
const [preview, checkoutArgument] = process.argv.slice(2);
if (!isButterPreviewBuild(preview)) throw new Error("Specify a Butter preview build: work-item, board, or list.");
const previewRoot = join(vpkRoot, BUTTER_PREVIEW_BUILD_ROOT, preview);

async function personalCheckout() {
	const connectionFile = process.env.VPK_BUTTER_V2_CONNECTION_FILE ?? join(vpkRoot, "output/protobox/butter-v2/connection.json");
	const connection = await readFile(connectionFile, "utf8").then(JSON.parse).catch(() => undefined);
	return connection?.personal?.worktree;
}

const nativePath = checkoutArgument ?? await personalCheckout();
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
	import { butterViewPreviewPlugin } from ${JSON.stringify(viewPlugin.href)};
	const [base, outDir, view] = process.argv.slice(1);
	process.env.NODE_ENV = "production";
	const native = await loadConfigFromFile({ command: "build", mode: "production" }, "vite.config.ts");
	if (!native) throw new Error("Butter's native Vite configuration is missing.");
	const plugins = (native.config.plugins ?? []).filter((plugin) => plugin?.name !== "butter-jira-slack-document");
	await build({
		...native.config,
		configFile: false,
		base,
		build: { ...native.config.build, outDir, emptyOutDir: true },
		logLevel: "warn",
		plugins: [...plugins, butterViewPreviewPlugin(view)],
	});
`;
// Board and List are separate builds of Full Butter, each fixed to its view.
const command = preview === "work-item"
	? ["vite", "build", "--base", base, "--outDir", outDir, "--logLevel", "warn"]
	: ["node", "--input-type=module", "--eval", buildView, "--", base, outDir, preview];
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
