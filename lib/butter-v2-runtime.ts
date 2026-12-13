import { BUTTER_CLONE_ENTRY } from "./butter-v2-preview-build.mjs";
import { isLoopbackOrigin } from "./local-request";
import { isProtoboxCloneSlug } from "./protobox-clones.mjs";

const runtimeBase = "/prototypes/butter";
const cloneRuntimeBase = "/prototypes/butter-clone";
const localHostname = String.raw`(?:localhost|127\.0\.0\.1|(?:[a-z0-9-]+\.)+localhost)`;
const localAuthority = String.raw`${localHostname}(?::\d+)?`;
const localOrigin = `https?://${localAuthority}`;
const authorityPattern = new RegExp(`^${localAuthority}$`, "u");
const originPattern = new RegExp(`^${localOrigin}$`, "u");

const FULL_BUTTER_PATH = "/teamwork/jira/full-butter";
const BUTTER_V2_RUNTIME_ENTRY = `${runtimeBase}/index.html`;
const BUTTER_V2_GALLERY_ENTRY = `${runtimeBase}${FULL_BUTTER_PATH}`;
export const BUTTER_V2_LIVE_BASE = `${runtimeBase}/`;

/** What a VPK route shows from a clone: the whole project or one of its components. */
export const BUTTER_CLONE_SURFACES = ["project", "work-item", "board", "list"] as const;
export type ButterCloneSurface = (typeof BUTTER_CLONE_SURFACES)[number];

export function isButterV2GalleryPath(pathname: string): boolean {
	return pathname.replace(/\/$/u, "") === BUTTER_V2_GALLERY_ENTRY;
}

export interface ButterV2SearchParams {
	item?: string | string[];
	role?: string | string[];
	previewRuntime?: string | string[];
	/** The clone a VPK route shows in place of the connected checkout. */
	clone?: string | string[];
}

export function getButterV2QueryString({ item, role }: Readonly<ButterV2SearchParams>): string {
	const params = new URLSearchParams();
	if (typeof item === "string") params.set("item", item);
	if (typeof role === "string") params.set("role", role);
	return params.size ? `?${params}` : "";
}

/** The query a link to another VPK route keeps: Butter's own parameters and the clone being shown. */
export function getButterV2PageQueryString(searchParams: Readonly<ButterV2SearchParams>): string {
	const params = new URLSearchParams(getButterV2QueryString(searchParams));
	if (typeof searchParams.clone === "string") params.set("clone", searchParams.clone);
	return params.size ? `?${params}` : "";
}

export function getButterV2WorkItemQueryString({ item, role }: Readonly<ButterV2SearchParams>): string {
	const key = typeof item === "string" ? item.trim() : "";
	return `${getButterV2QueryString({ item: key || "R1S-14", role })}&preview=work-item`;
}

export function resolveButterV2LivePort(value: string | undefined): number | undefined {
	if (!value || !/^\d+$/u.test(value)) return undefined;
	const port = Number(value);
	return port > 0 && port <= 65535 ? port : undefined;
}

/**
 * Parses `VPK_BUTTER_CLONE_LIVE_PORTS` (comma-separated `<slug>=<port>` pairs) into a validated
 * map of clone slugs to loopback ports. Malformed entries are ignored.
 */
export function resolveButterCloneLivePorts(value: string | undefined): ReadonlyMap<string, number> {
	const ports = new Map<string, number>();
	if (!value) return ports;
	for (const entry of value.split(",")) {
		const trimmed = entry.trim();
		if (!trimmed) continue;
		const separator = trimmed.indexOf("=");
		if (separator <= 0 || trimmed.indexOf("=", separator + 1) !== -1) continue;
		const slug = trimmed.slice(0, separator).trim();
		const port = resolveButterV2LivePort(trimmed.slice(separator + 1).trim());
		if (isProtoboxCloneSlug(slug) && port !== undefined) {
			ports.set(slug, port);
		}
	}
	return ports;
}

export function getButterCloneLiveBase(slug: string): string {
	return `${cloneRuntimeBase}/${slug}/`;
}

export function getButterCloneLiveSrc(
	slug: string,
	surface: ButterCloneSurface,
	searchParams: Readonly<ButterV2SearchParams>,
): string {
	const entry = `${cloneRuntimeBase}/${slug}${FULL_BUTTER_PATH}`;
	switch (surface) {
		case "project": {
			const params = new URLSearchParams(getButterV2QueryString(searchParams));
			params.set("feedback", "off");
			return `${entry}?${params}`;
		}
		case "work-item":
			return `${entry}${getButterV2WorkItemQueryString(searchParams)}`;
		case "board":
		case "list":
			return `${entry}${getButterV2BoardListQueryString(surface, searchParams)}`;
		default: {
			const exhaustive: never = surface;
			return exhaustive;
		}
	}
}

/**
 * The frame address for `?clone=<slug>` on a VPK route. It opens the clone's live
 * dev server when configured (unless `previewRuntime=saved`), or its latest saved build.
 */
export function getButterCloneFrameSrc(
	clone: string,
	surface: ButterCloneSurface,
	{ item, role, previewRuntime }: Readonly<ButterV2SearchParams>,
): string {
	const query = new URLSearchParams({ clone, surface });
	if (typeof item === "string") query.set("item", item);
	if (typeof role === "string") query.set("role", role);
	if (previewRuntime === "saved") query.set("previewRuntime", "saved");
	return `${BUTTER_CLONE_ENTRY}?${query}`;
}

export function getButterV2LiveWorkItemSrc(searchParams: Readonly<ButterV2SearchParams>): string {
	return `${BUTTER_V2_GALLERY_ENTRY}${getButterV2WorkItemQueryString(searchParams)}`;
}

export function getButterV2BoardListQueryString(view: "board" | "list", searchParams: Readonly<ButterV2SearchParams>): string {
	const query = new URLSearchParams(getButterV2QueryString({ role: searchParams.role }));
	query.set("vpk-view", view);
	return `?${query}`;
}

export function getButterV2LiveBoardListSrc(view: "board" | "list", searchParams: Readonly<ButterV2SearchParams>): string {
	return `${BUTTER_V2_GALLERY_ENTRY}${getButterV2BoardListQueryString(view, searchParams)}`;
}

export function getButterV2LiveRuntime(port: number): string {
	return `http://127.0.0.1:${port}${BUTTER_V2_GALLERY_ENTRY}`;
}

export function resolveButterV2RuntimeOrigin(value: string | undefined): string | undefined {
	if (!value || !URL.canParse(value)) return undefined;
	const { origin, protocol } = new URL(value);
	return (protocol === "http:" || protocol === "https:") && isLoopbackOrigin(origin) ? origin : undefined;
}

export async function resolveButterV2FrameSrc(setting: string, searchParams: Readonly<ButterV2SearchParams>): Promise<string | undefined> {
	const origin = resolveButterV2RuntimeOrigin(setting);
	if (!origin) return undefined;

	const usesGalleryRoute = isButterV2GalleryPath(new URL(setting).pathname);
	const entry = usesGalleryRoute ? BUTTER_V2_GALLERY_ENTRY : BUTTER_V2_RUNTIME_ENTRY;
	const ready = await fetch(new URL(entry, origin), {
		method: "HEAD",
		cache: "no-store",
		redirect: "error",
		signal: AbortSignal.timeout(1500),
	}).then((response) => response.ok, () => false);
	if (!ready) return undefined;

	const params = new URLSearchParams(getButterV2QueryString(searchParams));
	if (usesGalleryRoute) params.set("feedback", "off");
	const query = params.size ? `?${params}` : "";
	const framePath = usesGalleryRoute ? entry : `${entry}#${FULL_BUTTER_PATH}`;
	return `${framePath}${query}`;
}

export function isLocalButterV2Request(headers: Pick<Headers, "get">): boolean {
	const host = headers.get("host")?.toLowerCase() ?? "";
	const forwardedHost = headers.get("x-forwarded-host");
	const origin = headers.get("origin");
	return authorityPattern.test(host)
		&& (!forwardedHost || authorityPattern.test(forwardedHost))
		&& (!origin || originPattern.test(origin));
}

const loopbackRewriteBoundary = {
	has: [{ type: "host" as const, value: localHostname }],
	missing: [
		{ type: "header" as const, key: "x-forwarded-host", value: `(?!${localAuthority}$).+` },
		{ type: "header" as const, key: "origin", value: `(?!${localOrigin}$).+` },
	],
};

export function createButterV2RuntimeRewrites(origin: string) {
	const pickerAssets = "/__butter-deliver-agent-picker/:path*";
	return [
		{ ...loopbackRewriteBoundary, source: runtimeBase, destination: `${origin}${runtimeBase}/index.html` },
		{ ...loopbackRewriteBoundary, source: `${runtimeBase}/:path*`, destination: `${origin}${runtimeBase}/:path*` },
		{ ...loopbackRewriteBoundary, source: pickerAssets, destination: `${origin}${pickerAssets}` },
	];
}

export function createButterCloneRuntimeRewrites(clones: ReadonlyMap<string, number>) {
	const rewrites = [];
	for (const [slug, port] of clones) {
		if (!isProtoboxCloneSlug(slug) || !Number.isInteger(port) || port <= 0 || port > 65535) continue;
		const base = `${cloneRuntimeBase}/${slug}`;
		const origin = `http://127.0.0.1:${port}`;
		rewrites.push(
			{ ...loopbackRewriteBoundary, source: base, destination: `${origin}${base}/index.html` },
			{ ...loopbackRewriteBoundary, source: `${base}/:path*`, destination: `${origin}${base}/:path*` },
		);
	}
	return rewrites;
}
