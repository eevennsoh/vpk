import { spawn, type ChildProcess } from "node:child_process";
import { access, mkdir, open, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";

import {
	BUTTER_V2_LIVE_BASE, getButterCloneFrameSrc, getButterCloneLiveBase, getButterV2LiveRuntime,
	isButterV2GalleryPath, isLocalButterV2Request, resolveButterV2FrameSrc, resolveButterV2LivePort,
	type ButterV2SearchParams,
} from "@/lib/butter-v2-runtime";
import { isProtoboxCloneSlug } from "@/lib/protobox-clones.mjs";

const checkoutSchema = z.object({ branch: z.string().min(1), worktree: z.string().refine(isAbsolute) });
const connectionSchema = z.object({
	personal: checkoutSchema,
	team: checkoutSchema,
	selectedCheckout: z.enum(["personal", "team"]),
	nativeEntryUrl: z.string(),
	runtimeMode: z.string(),
	buildDirectory: z.string().min(1).optional(),
});

interface GalleryPreview {
	runtimeSetting: string;
	port: string;
	galleryDirectory: string;
	buildDirectory: string;
	vite: string;
}

async function resolveGalleryPreview(
	root: string,
	connection: z.infer<typeof connectionSchema> | undefined,
	runtimeSetting: string | undefined,
): Promise<GalleryPreview | undefined> {
	if (!connection?.buildDirectory || connection.runtimeMode !== "gallery-build" || !runtimeSetting
		|| connection.nativeEntryUrl !== runtimeSetting || !URL.canParse(runtimeSetting)) return;

	const url = new URL(runtimeSetting);
	if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || !isButterV2GalleryPath(url.pathname)) return;

	const buildDirectory = resolve(root, connection.buildDirectory);
	const galleryDirectory = join(connection[connection.selectedCheckout].worktree, "services/gallery");
	try {
		const vitePackage = createRequire(join(galleryDirectory, "package.json")).resolve("vite/package.json");
		const vite = join(dirname(vitePackage), "bin/vite.js");
		await Promise.all([access(join(buildDirectory, "index.html")), access(vite)]);
		return { runtimeSetting, port: url.port, galleryDirectory, buildDirectory, vite };
	} catch {
		return undefined;
	}
}

async function readConnection(root: string) {
	const connectionFile = process.env.VPK_BUTTER_V2_CONNECTION_FILE ?? join(root, "output/protobox/butter-v2/connection.json");
	return readFile(connectionFile, "utf8")
		.then((source) => connectionSchema.safeParse(JSON.parse(source)).data)
		.catch(() => undefined);
}

export async function readButterV2Preview(runtimeSetting: string | undefined, root = process.cwd()) {
	const connection = await readConnection(root);
	const branch = connection?.[connection.selectedCheckout].branch ?? "jira/butter/main";
	const protoboxUrl = new URL("protobox://open-preview");
	protoboxUrl.searchParams.set("branch", branch);

	return {
		protoboxHref: protoboxUrl.href,
		gallery: await resolveGalleryPreview(root, connection, runtimeSetting),
	};
}

export interface ButterLivePreview {
	directory: string;
	port: number;
	root: string;
	base: string;
	readyFile: string;
	logFile: string;
}

export function withLivePreviewHeapLimit(env: Readonly<Record<string, string | undefined>> = process.env): Record<string, string | undefined> {
	const existing = env.NODE_OPTIONS?.trim() ?? "";
	if (/(?:^|\s)--max-old-space-size(?:=|\s|$)/u.test(existing)) return { ...env };
	const nodeOptions = existing ? `${existing} --max-old-space-size=8192` : "--max-old-space-size=8192";
	return { ...env, NODE_OPTIONS: nodeOptions };
}

async function resolveGalleryLivePreview(
	worktree: string,
	port: number | undefined,
	base: string,
	stateDirectory: string,
	root: string,
): Promise<ButterLivePreview | undefined> {
	if (!port) return undefined;
	try {
		const directory = await realpath(join(worktree, "services/gallery"));
		await access(join(directory, "vite.config.ts"));
		return {
			directory,
			port,
			root,
			base,
			readyFile: join(stateDirectory, "live-preview.json"),
			logFile: join(stateDirectory, "live-preview.log"),
		};
	} catch {
		return undefined;
	}
}

export async function readButterV2LivePreview(port: number | undefined, root = process.cwd()): Promise<ButterLivePreview | undefined> {
	if (!port) return undefined;
	const connection = await readConnection(root);
	if (!connection) return undefined;
	return resolveGalleryLivePreview(
		connection.personal.worktree,
		port,
		BUTTER_V2_LIVE_BASE,
		join(root, "output/protobox/butter-v2"),
		root,
	);
}

export async function readButterCloneLivePreview(
	slug: string,
	worktree: string,
	port: number | undefined,
	root = process.cwd(),
): Promise<ButterLivePreview | undefined> {
	if (!isProtoboxCloneSlug(slug) || !port) return undefined;
	return resolveGalleryLivePreview(
		worktree,
		port,
		getButterCloneLiveBase(slug),
		join(root, "output/protobox/butter-v2", `clone-${slug}`),
		root,
	);
}

type WorkspacePreview =
	| { frameSrc: string }
	| { canStartPreview: boolean; protoboxHref?: string; teamPreview?: string; personalPreview?: string };

export async function readButterV2WorkspacePreview(
	requestHeaders: Pick<Headers, "get"> | null,
	searchParams: Promise<ButterV2SearchParams>,
): Promise<WorkspacePreview> {
	if (!requestHeaders || !isLocalButterV2Request(requestHeaders)) return { canStartPreview: false };

	const params = await searchParams;
	if (typeof params.clone === "string") return { frameSrc: getButterCloneFrameSrc(params.clone, "project", params) };

	const livePort = resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT);
	const runtimeSetting = livePort ? getButterV2LiveRuntime(livePort) : process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN;
	if (runtimeSetting) {
		const frameSrc = await resolveButterV2FrameSrc(runtimeSetting, params);
		if (frameSrc) return { frameSrc };
	}

	const [preview, live] = await Promise.all([
		readButterV2Preview(runtimeSetting),
		readButterV2LivePreview(livePort),
	]);
	const canStartPreview = Boolean(livePort ? live : preview.gallery)
		&& (requestHeaders.get("sec-fetch-site") !== "cross-site" || requestHeaders.get("sec-fetch-user") === "?1");
	return {
		canStartPreview,
		protoboxHref: preview.protoboxHref,
		teamPreview: process.env.VPK_BUTTER_V2_TEAM_PREVIEW_URL,
		personalPreview: process.env.VPK_BUTTER_V2_PERSONAL_PREVIEW_URL,
	};
}

const pendingLiveStarts = new Map<string, Promise<boolean>>();

export function startButterV2LivePreview(preview: Readonly<ButterLivePreview>): Promise<boolean> {
	const key = `${preview.port}:${preview.base}`;
	const existing = pendingLiveStarts.get(key);
	if (existing) return existing;
	const started = launchLivePreview(preview).catch(() => false).finally(() => {
		pendingLiveStarts.delete(key);
	});
	pendingLiveStarts.set(key, started);
	return started;
}

async function launchLivePreview({ directory, port, root, base, readyFile, logFile }: Readonly<ButterLivePreview>) {
	const readyUrl = `http://127.0.0.1:${port}${base}ready`;
	const ready = async () => {
		if (await hasLiveProcess(readyFile, directory, port) && await livePortIsListening(port)) return true;
		try {
			const response = await fetch(readyUrl, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(1000) });
			return response.ok && await response.text() === directory;
		} catch {
			return false;
		}
	};
	if (await ready()) return true;
	if (await hasLiveProcess(readyFile, directory, port)) return waitForReady(ready, undefined, 30_000);
	if (await livePortIsListening(port)) return waitForReady(ready);

	await mkdir(dirname(readyFile), { recursive: true });
	const log = await open(logFile, "a");
	try {
		const child = spawn(process.execPath, [
			join(root, "scripts/butter-live-preview.mjs"), directory, String(port), base, readyFile,
		], {
			cwd: directory,
			detached: true,
			env: { ...process.env, NODE_OPTIONS: withLivePreviewHeapLimit(process.env).NODE_OPTIONS },
			stdio: ["ignore", log.fd, log.fd],
		});
		return waitForPreview(child, ready, 30_000);
	} finally {
		await log.close();
	}
}

async function hasLiveProcess(file: string, directory: string, port: number) {
	try {
		const ready = JSON.parse(await readFile(file, "utf8"));
		if (ready.directory !== directory || ready.port !== port || !Number.isInteger(ready.pid) || ready.pid <= 1) return false;
		return process.kill(ready.pid, 0);
	} catch {
		return false;
	}
}

function livePortIsListening(port: number) {
	return new Promise<boolean>((resolveListening) => {
		const socket = connect({ host: "127.0.0.1", port });
		const finish = (listening: boolean) => {
			socket.destroy();
			resolveListening(listening);
		};
		socket.once("connect", () => finish(true));
		socket.once("error", () => finish(false));
		socket.setTimeout(250, () => finish(false));
	});
}

let pendingStart: Promise<boolean> | undefined;

export function startButterV2Preview(preview: Readonly<GalleryPreview>): Promise<boolean> {
	pendingStart ??= launchGallery(preview).finally(() => { pendingStart = undefined; });
	return pendingStart;
}

async function launchGallery({ runtimeSetting, galleryDirectory, buildDirectory, port, vite }: Readonly<GalleryPreview>) {
	if (await resolveButterV2FrameSrc(runtimeSetting, {})) return true;

	const child = spawn(process.execPath, [
		vite, "preview", "--base", "/prototypes/butter/", "--outDir", buildDirectory,
		"--host", "127.0.0.1", "--port", port, "--strictPort",
	], { cwd: galleryDirectory, detached: true, stdio: "ignore" });
	return waitForPreview(child, async () => Boolean(await resolveButterV2FrameSrc(runtimeSetting, {})));
}

async function waitForPreview(child: ChildProcess, ready: () => Promise<boolean>, timeoutMs = 12_000) {
	let exited = false;
	child.once("exit", () => { exited = true; });
	child.once("error", () => { exited = true; });
	child.unref();

	const started = await waitForReady(ready, () => exited, timeoutMs);
	if (!started && !exited) child.kill();
	return started;
}

async function waitForReady(ready: () => Promise<boolean>, exited = () => false, timeoutMs = 12_000) {
	const deadline = Date.now() + timeoutMs;
	while (!exited() && Date.now() < deadline) {
		if (await ready()) return true;
		await wait(200);
	}
	return false;
}
