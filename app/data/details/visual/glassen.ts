import type { ComponentDetail } from "@/app/data/component-detail-types";

export const GLASSEN_DETAIL: ComponentDetail = {
	description: "Elastic glass lenses that refract a backdrop. Stretch a lens by dragging or using the arrow keys, or adjust its optics and typography in the GUI.",
	importStatement: `import { Glassen, GlassenContent, GlassenSurface } from "@/components/visual/glassen";`,
	usage: `<GlassenSurface style={{ width: 360, height: 320 }}>
	<GlassenContent style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
		<span style={{ fontSize: 60, fontWeight: 900 }}>Glassen</span>
	</GlassenContent>
	<Glassen size={300} refraction={190} style={{ marginInline: "auto" }} />
</GlassenSurface>`,
	demoLayout: { previewContentWidth: "full", previewHeight: "fit" },
	adsLinks: [
		{ label: "Glassen docs", url: "https://glassen.mintlify.site/" },
		{ label: "Upstream source", url: "https://github.com/OutThisLife/glassen" },
	],
	props: [
		{ name: "size", type: "number", default: "480", description: "Size of the lens's layout box in CSS pixels." },
		{ name: "appearance", type: '"light" | "dark" | "system"', default: '"system"', description: "Lighting and color treatment for the glass." },
		{ name: "refraction", type: "number", description: "How far the lens bends the source pixels." },
		{ name: "dispersion", type: "number", description: "Strength of the color separation near the rim." },
		{ name: "shadow", type: "number", description: "Strength of the shadow around the glass." },
		{ name: "highlights", type: "number", description: "Intensity of the reflected highlights." },
		{ name: "interactive", type: "boolean", default: "true", description: "Enables pointer and keyboard stretching." },
		{ name: "children", type: "ReactNode", description: "Content to capture and refract in a standalone lens." },
		{ name: "source", type: "GlassenSource", description: "Explicit image, canvas, or GPU source for this lens." },
		{ name: "shape", type: "GlassShape", description: "Optional outline created with Glassen's path or mask factory." },
		{ name: "onMove", type: "(delta: { x: number; y: number }, element: HTMLElement) => void", description: "Provides incremental offsets in CSS pixels when moving a lens with Command held." },
		{ name: "label", type: "string", description: "Accessible name for the lens." },
		{ name: "style", type: "CSSProperties", description: "Positions and sizes the lens in its host." },
		{ name: "zIndex", type: "number", default: "0", description: "Paint order on a shared surface. Place overlapping input targets in the same order." },
		{ name: "liveChildren", type: "boolean", default: "false", description: "Requests repeated DOM capture for changing children." },
	],
	subComponents: [
		{ name: "GlassenSurface", description: "Shares one WebGL canvas and animation clock across a group of lenses." },
		{ name: "GlassenContent", description: "Places a stationary DOM snapshot or explicit source underneath lenses on a shared surface." },
	],
};
