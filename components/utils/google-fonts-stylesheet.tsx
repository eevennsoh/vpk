"use client";

import { useEffect } from "react";

export const AWAKE_GOOGLE_FONTS_HREF =
	"https://fonts.googleapis.com/css2?family=BBH+Bartle&family=Bitcount+Grid+Single:wght@100..900&family=DotGothic16&family=JetBrains+Mono:wght@400;500;600&display=swap";

export const DOTGOTHIC16_GOOGLE_FONT_HREF =
	"https://fonts.googleapis.com/css2?family=DotGothic16&display=swap";

export const JETBRAINS_MONO_GOOGLE_FONT_HREF =
	"https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap";

const GOOGLE_FONTS_PRECONNECT_ORIGINS = [
	{ href: "https://fonts.googleapis.com", crossOrigin: false },
	{ href: "https://fonts.gstatic.com", crossOrigin: true },
] as const;

const injectedHrefs = new Set<string>();

export function ensureGoogleFontsStylesheet(href: string): void {
	if (typeof document === "undefined" || !document.head || injectedHrefs.has(href)) {
		return;
	}
	injectedHrefs.add(href);

	for (const origin of GOOGLE_FONTS_PRECONNECT_ORIGINS) {
		if (!document.head.querySelector(`link[rel="preconnect"][href="${origin.href}"]`)) {
			const preconnect = document.createElement("link");
			preconnect.rel = "preconnect";
			preconnect.href = origin.href;
			if (origin.crossOrigin) {
				preconnect.crossOrigin = "anonymous";
			}
			document.head.appendChild(preconnect);
		}
	}

	if (!document.head.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		link.crossOrigin = "anonymous";
		document.head.appendChild(link);
	}
}

export function useGoogleFontsStylesheet(href: string): void {
	useEffect(() => {
		ensureGoogleFontsStylesheet(href);
	}, [href]);
}

export function GoogleFontsStylesheet({ href }: Readonly<{ href: string }>) {
	useGoogleFontsStylesheet(href);
	return null;
}
