import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";

import { BUTTER_V2_GALLERY_ENTRY, resolveButterV2FrameSrc } from "@/lib/butter-v2-runtime";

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
	if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || url.pathname !== BUTTER_V2_GALLERY_ENTRY) return;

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

export async function readButterV2Preview(runtimeSetting: string | undefined, root = process.cwd()) {
	const connectionFile = process.env.VPK_BUTTER_V2_CONNECTION_FILE ?? join(root, "output/protobox/butter-v2/connection.json");
	const connection = await readFile(connectionFile, "utf8")
		.then((source) => connectionSchema.safeParse(JSON.parse(source)).data)
		.catch(() => undefined);
	const branch = connection?.[connection.selectedCheckout].branch ?? "jira/butter/main";
	const protoboxUrl = new URL("protobox://open-preview");
	protoboxUrl.searchParams.set("branch", branch);

	return {
		protoboxHref: protoboxUrl.href,
		gallery: await resolveGalleryPreview(root, connection, runtimeSetting),
	};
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
	let exited = false;
	child.once("exit", () => { exited = true; });
	child.once("error", () => { exited = true; });
	child.unref();

	const deadline = Date.now() + 12_000;
	while (!exited && Date.now() < deadline) {
		if (await resolveButterV2FrameSrc(runtimeSetting, {})) return true;
		await wait(200);
	}
	if (!exited) child.kill();
	return false;
}
