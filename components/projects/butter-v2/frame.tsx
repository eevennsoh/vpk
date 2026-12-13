"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

const FEEDBACK_HIDE_STYLE_ATTR = "data-vpk-hide-feedback-layer";
const MAX_RELOAD_POLL_FRAMES = 300;
const FEEDBACK_HIDE_CSS = [
	"[data-feedback-layer],",
	'[data-component="ToolbarVisibilityNotice"],',
	'[role="toolbar"][aria-label="Feedback and annotation tools"],',
	"[data-ds-plugin-root],",
	"#ds-plugin-portal {",
	"\tdisplay: none !important;",
	"}",
].join("\n");

export function injectHideFeedbackStyle(doc: Document | null | undefined): boolean {
	if (!doc) return false;
	const container = doc.head ?? doc.documentElement;
	if (!container) return false;
	if (doc.querySelector(`style[${FEEDBACK_HIDE_STYLE_ATTR}]`)) return true;
	const style = doc.createElement("style");
	style.setAttribute(FEEDBACK_HIDE_STYLE_ATTR, "");
	style.textContent = FEEDBACK_HIDE_CSS;
	container.appendChild(style);
	return true;
}

function readSameOriginFrame(iframe: HTMLIFrameElement): { doc: Document | null; win: Window | null } | null {
	try {
		return { doc: iframe.contentDocument, win: iframe.contentWindow };
	} catch {
		return null;
	}
}

function attachFeedbackSuppression(iframe: HTMLIFrameElement): () => void {
	let activeCleanup: (() => void) | null = null;
	let disposed = false;

	const sync = () => {
		activeCleanup?.();
		activeCleanup = null;
		if (disposed || !iframe.isConnected) return;

		const sameOrigin = readSameOriginFrame(iframe);
		if (!sameOrigin) return;

		const { doc, win } = sameOrigin;
		injectHideFeedbackStyle(doc);

		let rafId: number | null = null;
		let domContentLoadedDoc: Document | null = null;
		let pageHideWin: Window | null = null;

		const stopPolling = () => {
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
				rafId = null;
			}
		};

		const onDomContentLoaded = () => {
			injectHideFeedbackStyle(doc);
		};

		const onPageHide = () => {
			stopPolling();
			let frames = 0;
			const pollNextDocument = () => {
				rafId = null;
				if (disposed || !iframe.isConnected) return;
				const next = readSameOriginFrame(iframe);
				if (!next) return;
				if (next.doc && next.doc !== doc) {
					sync();
					return;
				}
				frames += 1;
				if (frames < MAX_RELOAD_POLL_FRAMES) {
					rafId = requestAnimationFrame(pollNextDocument);
				}
			};
			if (typeof requestAnimationFrame === "function") {
				rafId = requestAnimationFrame(pollNextDocument);
			}
		};

		if (doc && doc.readyState === "loading") {
			domContentLoadedDoc = doc;
			doc.addEventListener("DOMContentLoaded", onDomContentLoaded, { once: true });
		}
		if (win) {
			try {
				win.addEventListener("pagehide", onPageHide, { once: true });
				pageHideWin = win;
			} catch {
				// Ignore cross-origin or torn-down window access.
			}
		}

		activeCleanup = () => {
			stopPolling();
			if (domContentLoadedDoc) {
				try {
					domContentLoadedDoc.removeEventListener("DOMContentLoaded", onDomContentLoaded);
				} catch {
					// Ignore torn-down document cleanup.
				}
			}
			if (pageHideWin) {
				try {
					pageHideWin.removeEventListener("pagehide", onPageHide);
				} catch {
					// Ignore cross-origin or torn-down window cleanup.
				}
			}
		};
	};

	sync();
	iframe.addEventListener("load", sync);

	return () => {
		disposed = true;
		iframe.removeEventListener("load", sync);
		activeCleanup?.();
		activeCleanup = null;
	};
}

export function ButterV2Frame({ src, label, className }: Readonly<{ src: string; label?: string; className?: string }>) {
	const iframeRef = useRef<HTMLIFrameElement>(null);

	useEffect(() => {
		const iframe = iframeRef.current;
		if (!iframe) return;
		return attachFeedbackSuppression(iframe);
	}, [src]);

	return (
		<iframe
			ref={iframeRef}
			allow="clipboard-write"
			aria-label={label}
			className={cn("block h-dvh w-full border-0", className)}
			referrerPolicy="no-referrer"
			sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
			src={src}
			suppressHydrationWarning
			title="Full Butter"
		/>
	);
}
