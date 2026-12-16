// The gallery landing's cover, set like the Butter story cover: a ruled kicker, a label, the title, four illustration
// tiles, the description and a ruled two-group index into the sections below. Styles: gallery-cover.css.
import * as kit from "./anatomy/vendor/kit/iso-kit.mjs";

const camera = { origin: [0, 0], scale: Math.sqrt(1.25), azimuth: 45, elevation: 30 };
const group = (cls, body, x = 0, y = 0) => `<g transform="translate(${x} ${y})"${cls ? ` class="${cls}"` : ""}>${body}</g>`;
const path = (d, cls) => (d ? `<path class="${cls}" d="${d}"/>` : "");
const plane = (height, body) => `<g transform="${kit.topMatrix([0, 0], height, camera)}">${body}</g>`;
const rect = (x, y, w, h, r, cls) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;

function solid(shape) {
	return path(shape.fill, "cover-side") + shape.shades.map((d, i) => path(d, `cover-shade-${i}`)).join("") + path(shape.top, "cover-face") + path(shape.outline + shape.crease, "cover-edge");
}
const plate = (w, d, h, r = 6, z = 0) => solid(kit.slabOf({ x: -w / 2, y: -d / 2, w, d, r }, z, h, camera, 5));

// Stories: a stack of pages, the top one set with a figure beside its lines.
function stories() {
	const page = (i, cls, body = "") => group(cls, plate(150, 104, 4, 8) + plane(4, body), 22 * i, -11 * i);
	const lines = [64, 48, 56, 40].map((w, i) => rect(-6, -30 + 16 * i, w, 6, 3, "cover-rule")).join("");
	const figure = rect(-62, -34, 46, 68, 6, "cover-mark-fill");
	return page(-2, "") + page(-1, "") + page(0, "", lines + group("cover-accent", figure));
}

// Illustrations: an exploded stack of plates, the middle one lifted out in the accent.
function illustrations() {
	const layer = (z, cls, body = "") => group(cls, plate(120, 120, 8, 12) + plane(8, body), 0, -z);
	const keys = [0, 1, 2, 3].map(i => rect(-36 + 20 * (i % 2) * 2, -36 + 20 * Math.floor(i / 2) * 2, 32, 32, 6, "cover-stroke")).join("");
	return layer(0, "") + layer(44, "cover-accent") + layer(88, "", keys);
}

// Diagrams: one node branching to two, one branch in the accent.
function diagrams() {
	const node = (cls, x, y, body = "") => group(cls, plate(74, 56, 9, 9) + plane(9, body), x, y);
	const box = rect(-10, -10, 20, 20, 4, "cover-stroke");
	return path("M0-43V-14L-90 31V48M0-14L90 31V48", "cover-branch") + path("M0-43V-14L90 31V48", "cover-connect") +
		node("", 0, -52, box) + node("", -90, 52, box) + node("cover-accent", 90, 52, box);
}

// Charts: a bar chart on a base plate, its tallest bar in the accent.
function charts() {
	const heights = [36, 60, 48, 92];
	// Bars stand on the plate's top face along its long axis, drawn back to front.
	const bar = (h, i) => group(i === 3 ? "cover-accent" : "", solid(kit.slabOf({ x: -84 + 48 * i, y: -14, w: 28, d: 28, r: 4 }, 6, h, camera, 5)));
	return plate(220, 92, 6, 12) + heights.map(bar).join("");
}

const TILES = [
	["-136 -100 272 184", stories()],
	["-104 -168 208 248", illustrations()],
	["-148 -108 296 204", diagrams()],
	["-150 -176 300 252", charts()],
];

function escapeHtml(value) {
	return String(value).replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
}

// One index row: the title, then its number at the right edge. `row` marks the section lists' rows (the gallery's
// entries), as opposed to the cover's own index; `local` rows stay hidden until a development host serves them.
function indexLink({ href, title, folio, local = false, row = false }) {
	return `<a class="cover-index-link" href="${escapeHtml(href)}"${row ? " data-gallery-row" : ""}${local ? " data-gallery-local hidden" : ""}><span class="cover-index-title">${escapeHtml(title)}</span><span class="cover-folio">${escapeHtml(folio)}</span></a>`;
}

/** A ruled index group, shared by the cover's index and the section lists below it. */
export function indexGroup({ heading, headingId, links, id = "", className = "" }) {
	return `<section class="cover-index-group${className ? ` ${className}` : ""}"${id ? ` id="${id}"` : ""} aria-labelledby="${headingId}">
			<h2 id="${headingId}">${escapeHtml(heading)}</h2>
			${links.map(indexLink).join("\n\t\t\t")}
		</section>`;
}

/**
 * @param {{ title: string, description: string, examples: { href: string, title: string, local?: boolean }[], groups: { id: string, title: string }[] }} options
 * `groups` are the asset sections in page order; they take section numbers from 3, after Foundations (1) and Examples (2).
 */
export function renderGalleryCover({ title, description, examples, groups }) {
	const read = [
		{ href: "foundations.html", title: "Foundations", folio: "1" },
		...examples.map((example, i) => ({ ...example, folio: `2.${i + 1}` })),
	];
	const assets = groups.map((section, i) => ({ href: `#${section.id}`, title: section.title, folio: String(i + 3) }));
	return `<header class="gallery-cover">
	<div class="cover-overview">
		<div class="cover-intro">
			<p class="cover-kicker"><span>vpk-html</span></p>
			<p class="cover-label">Story design library</p>
			<h1 class="cover-title" id="gallery-title">${escapeHtml(title)}</h1>
		</div>
		<div class="cover-grid" aria-hidden="true">
			${TILES.map(([view, svg]) => `<div class="cover-tile"><div class="cover-picture"><svg viewBox="${view}" aria-hidden="true">${svg}</svg></div></div>`).join("\n\t\t\t")}
		</div>
		<p class="cover-deck">${escapeHtml(description)}</p>
		<nav class="cover-index" aria-label="Contents">
		${indexGroup({ heading: "I. Read", headingId: "cover-group-read", links: read })}
		${indexGroup({ heading: "II. Assets", headingId: "cover-group-assets", links: assets })}
		</nav>
	</div>
</header>`;
}
