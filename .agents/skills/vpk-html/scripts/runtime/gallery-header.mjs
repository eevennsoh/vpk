/*
 * runtime/gallery-header — the gallery's top navigation on every diagram, illustration and demo page: the ruled
 * `vpk-html` kicker Foundations opens with, linking back to the index, set just above the page's eyebrow (or its h1),
 * and a round back button hung beside the eyebrow pill, with their CSS in the head. Documents copy a primitive's
 * drawing, never this header (story-figures.mjs reads the SVG), so the back arrow is drawn in CSS, not an <svg>.
 */
import { BACK_CSS, KICKER_CSS, galleryBack } from "../gallery-kicker.mjs";
import { markerPair, replaceMarkedBlock, upsertMarkedHeadBlock } from "./blocks.mjs";

const HEADER = markerPair("gallery-header");
const BACK = markerPair("gallery-back");
const STYLE = markerPair("gallery-header-css");
const INDEX = "../../index.html";
const header = `${HEADER.start}<p class="cover-kicker"><a href="${INDEX}">vpk-html</a></p>${HEADER.end}`;
const back = `${BACK.start}${galleryBack(INDEX)}${BACK.end}`;

const style = `${STYLE.start}<style data-vpk-gallery-header>\n${KICKER_CSS}\n${BACK_CSS}\n</style>${STYLE.end}`;

function withHeader(html) {
	const replaced = replaceMarkedBlock(html, HEADER.start, HEADER.end, header);
	if (replaced !== null) return replaced;
	const at = [/<p class="eyebrow"[\s>]/, /<h1[\s>]/].map(pattern => html.search(pattern)).find(index => index >= 0);
	if (at === undefined) return null;
	const indent = /[\t ]*$/.exec(html.slice(0, at))[0];
	return `${html.slice(0, at)}${header}\n${indent}${html.slice(at)}`;
}

// The back button opens the eyebrow, the pill under the kicker.
function withBack(html) {
	const replaced = replaceMarkedBlock(html, BACK.start, BACK.end, back);
	if (replaced !== null) return replaced;
	const eyebrow = /<p class="eyebrow"[^>]*>/.exec(html);
	if (!eyebrow) return html;
	const at = eyebrow.index + eyebrow[0].length;
	return `${html.slice(0, at)}${back}${html.slice(at)}`;
}

export const galleryHeaderStep = Object.freeze({
	id: "gallery-header",
	kinds: Object.freeze(["demo", "diagram", "illustration"]),
	apply(html) {
		const out = withHeader(html);
		if (out === null) return html;
		return upsertMarkedHeadBlock(withBack(out), { start: STYLE.start, end: STYLE.end, block: style });
	},
});
