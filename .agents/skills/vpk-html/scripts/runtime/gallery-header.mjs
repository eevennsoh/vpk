/*
 * runtime/gallery-header — the gallery's top navigation on every diagram, illustration and demo page: the ruled
 * `vpk-html` kicker Foundations opens with, linking back to the index, set just above the page's eyebrow (or its h1),
 * with its CSS in the head. Documents copy a primitive's drawing, never this header (story-figures.mjs reads the SVG).
 */
import { KICKER_CSS } from "../gallery-kicker.mjs";
import { markerPair, replaceMarkedBlock, upsertMarkedHeadBlock } from "./blocks.mjs";

const HEADER = markerPair("gallery-header");
const STYLE = markerPair("gallery-header-css");
const header = `${HEADER.start}<p class="cover-kicker"><a href="../../index.html">vpk-html</a></p>${HEADER.end}`;
const style = `${STYLE.start}<style data-vpk-gallery-header>\n${KICKER_CSS}\n</style>${STYLE.end}`;

export const galleryHeaderStep = Object.freeze({
	id: "gallery-header",
	kinds: Object.freeze(["demo", "diagram", "illustration"]),
	apply(html) {
		let out = replaceMarkedBlock(html, HEADER.start, HEADER.end, header);
		if (out === null) {
			const at = [/<p class="eyebrow"[\s>]/, /<h1[\s>]/].map(pattern => html.search(pattern)).find(index => index >= 0);
			if (at === undefined) return html;
			const indent = /[\t ]*$/.exec(html.slice(0, at))[0];
			out = `${html.slice(0, at)}${header}\n${indent}${html.slice(at)}`;
		}
		return upsertMarkedHeadBlock(out, { start: STYLE.start, end: STYLE.end, block: style });
	},
});
