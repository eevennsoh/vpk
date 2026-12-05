"use client";

import { HtmlGallery } from "@/components/projects/html/components/html-gallery";

// /html is the vpk-html gallery. /html?page=<page> deep-links an example (assets/examples/<slug>/<slug>.html), a figure
// asset (assets/diagrams|illustrations/<name>.html) or an iso-kit collection (assets/demos/…); in development also
// local/<artifacts/vpk-html|output/vpk-html*>/…html, which only a development host serves.
export default function HtmlDemo() {
	return <HtmlGallery allowLocal={process.env.NODE_ENV === "development"} />;
}
