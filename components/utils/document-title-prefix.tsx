"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { formatDocumentTitleForPath, getDocumentTitlePrefix } from "@/lib/document-title-prefix";

interface DocumentTitlePrefixProps {
	projectNamesBySlug: Readonly<Record<string, string>>;
}

function isTitleElement(node: Node): node is HTMLTitleElement {
	return node.nodeType === 1 && (node as Element).tagName === "TITLE";
}

export function DocumentTitlePrefix({ projectNamesBySlug }: Readonly<DocumentTitlePrefixProps>) {
	const pathname = usePathname();

	useEffect(() => {
		const titlePrefix = getDocumentTitlePrefix(window.location);

		if (!titlePrefix) {
			return;
		}

		const applyTitlePrefix = () => {
			const nextTitle = formatDocumentTitleForPath(
				document.title,
				titlePrefix,
				pathname,
				projectNamesBySlug,
			);

			if (document.title !== nextTitle) {
				document.title = nextTitle;
			}
		};

		applyTitlePrefix();

		if (typeof MutationObserver === "undefined" || !document.head) {
			return;
		}

		let observedTitle: HTMLTitleElement | null = null;
		const titleObserver = new MutationObserver(() => {
			applyTitlePrefix();
		});

		const attachTitleObserver = () => {
			const nextTitleElement = document.head.querySelector("title");
			if (nextTitleElement === observedTitle) {
				return;
			}
			titleObserver.disconnect();
			observedTitle = nextTitleElement;
			if (nextTitleElement) {
				titleObserver.observe(nextTitleElement, {
					childList: true,
					characterData: true,
					subtree: true,
				});
			}
		};

		attachTitleObserver();

		// Observe only direct childList mutations on <head> so script/link/style
		// injections never re-run title formatting unless a <title> node itself
		// is added or replaced.
		const headObserver = new MutationObserver((records) => {
			for (const record of records) {
				for (const node of record.addedNodes) {
					if (isTitleElement(node)) {
						attachTitleObserver();
						applyTitlePrefix();
						return;
					}
				}
				for (const node of record.removedNodes) {
					if (node === observedTitle || isTitleElement(node)) {
						attachTitleObserver();
						return;
					}
				}
			}
		});

		headObserver.observe(document.head, {
			childList: true,
		});

		return () => {
			titleObserver.disconnect();
			headObserver.disconnect();
		};
	}, [pathname, projectNamesBySlug]);

	return null;
}
