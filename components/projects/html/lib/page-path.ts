const VPK_HTML_PREFIX = "/api/vpk-html/";
export const VPK_HTML_INDEX_URL = "/api/vpk-html/index.html";
const LOCAL_PAGE_PREFIX = "local/";
// The pages backend/routes/vpk-html.js serves: example documents and figure assets (GALLERY_PAGE_PATTERN), the iso
// kit's collection pages under assets/demos/, and, from a development host only, local artifacts (LOCAL_ARTIFACT_PATTERN).
const GALLERY_PAGE_PATTERN = /^assets\/(?:examples\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*|diagrams\/[a-z0-9][a-z0-9-]*|illustrations\/[a-z0-9][a-z0-9-]*)\.html$/u;
const DEMO_PAGE_PATTERN = /^assets\/demos\/[A-Za-z0-9][A-Za-z0-9._-]*\.html$/u;
const LOCAL_ARTIFACT_PATTERN = /^(?:artifacts\/vpk-html|output\/vpk-html[a-z0-9-]*)\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.html$/u;

type GalleryPageOptions = Readonly<{ allowLocal?: boolean }>;

function isGalleryPage(page: string, { allowLocal = false }: GalleryPageOptions): boolean {
	if (page === "foundations.html" || GALLERY_PAGE_PATTERN.test(page) || DEMO_PAGE_PATTERN.test(page)) {
		return true;
	}
	return allowLocal && page.startsWith(LOCAL_PAGE_PREFIX) && LOCAL_ARTIFACT_PATTERN.test(page.slice(LOCAL_PAGE_PREFIX.length));
}

// The frame src for /html?page=<page>: a gallery page, or the gallery index for anything else.
export function resolveGalleryPageSrc(param: string | null | undefined, options: GalleryPageOptions = {}): string {
	const page = typeof param === "string" ? param.trim() : "";
	return isGalleryPage(page, options)
		? `${VPK_HTML_PREFIX}${page.split("/").map((part) => encodeURIComponent(part)).join("/")}`
		: VPK_HTML_INDEX_URL;
}

// The ?page= value for a page the frame has navigated to; null for the index or anything outside the gallery.
export function galleryPageFromFramePath(pathname: string, options: GalleryPageOptions = {}): string | null {
	if (!pathname.startsWith(VPK_HTML_PREFIX)) {
		return null;
	}
	let page: string;
	try {
		page = decodeURIComponent(pathname.slice(VPK_HTML_PREFIX.length));
	} catch {
		return null;
	}
	return isGalleryPage(page, options) ? page : null;
}

// The host URL that deep-links the frame's current page, keeping every other query parameter and the hash.
export function galleryHostUrl(hostHref: string, page: string | null): string {
	const url = new URL(hostHref);
	if (page) {
		url.searchParams.set("page", page);
	} else {
		url.searchParams.delete("page");
	}
	return `${url.pathname}${url.search}${url.hash}`;
}
