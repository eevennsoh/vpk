"use client";

import { useState } from "react";
import type { SyntheticEvent } from "react";
import { galleryHostUrl, galleryPageFromFramePath, resolveGalleryPageSrc } from "../lib/page-path";

interface HtmlGalleryProps {
	allowLocal?: boolean;
}

// After each frame navigation, mirror the frame's page into ?page= so the address is a deep link. The frame keeps its
// own history, so Back steps back through gallery pages; replacing the host entry adds no extra stop.
function mirrorFramePage(frame: HTMLIFrameElement, allowLocal: boolean): void {
	let pathname: string;
	try {
		pathname = frame.contentWindow?.location.pathname ?? "";
	} catch {
		return;
	}
	const next = galleryHostUrl(window.location.href, galleryPageFromFramePath(pathname, { allowLocal }));
	if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
		window.history.replaceState(null, "", next);
	}
}

// The vpk-html gallery in one frame: no host toolbar, since every gallery document carries its own actions and theme.
export function HtmlGallery({ allowLocal = false }: Readonly<HtmlGalleryProps>) {
	// Read once: later ?page= changes only mirror the frame, and re-reading them would reload it.
	const [src] = useState(() => resolveGalleryPageSrc(new URLSearchParams(window.location.search).get("page"), { allowLocal }));
	return (
		<iframe
			src={src}
			title="vpk-html gallery"
			className="block h-dvh min-h-0 w-full border-0 bg-surface"
			onLoad={(event: SyntheticEvent<HTMLIFrameElement>) => mirrorFramePage(event.currentTarget, allowLocal)}
		/>
	);
}
