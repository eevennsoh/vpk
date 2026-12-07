import type { GlassenSource } from "@/components/visual/glassen";

export const GLASSEN_FONTS = {
	sans: "system-ui, sans-serif",
	serif: "Georgia, serif",
	mono: "ui-monospace, monospace",
};

export interface GlassenTypography {
	text: string;
	font: keyof typeof GLASSEN_FONTS;
	fontSize: number;
	weight: number;
	leading: number;
	tracking: number;
	opacity: number;
}

type TextSourceSettings = GlassenTypography & { color: string };

export function createGlassenTextSource() {
	const listeners = new Set<() => void>();
	let settings: TextSourceSettings | undefined;
	let paintedSettings: TextSourceSettings | undefined;
	let image: HTMLCanvasElement | undefined;
	let version = 0;

	const source: GlassenSource = {
		subscribe(notify) {
			listeners.add(notify);
			return () => { listeners.delete(notify); };
		},
		sample({ pixelWidth, pixelHeight }) {
			if (!settings) return null;
			image ??= document.createElement("canvas");
			if (image.width !== pixelWidth || image.height !== pixelHeight || paintedSettings !== settings) {
				if (image.width !== pixelWidth) image.width = pixelWidth;
				if (image.height !== pixelHeight) image.height = pixelHeight;
				const pen = image.getContext("2d");
				if (!pen) return null;
				const { text, font, fontSize, weight, leading, tracking, opacity, color } = settings;
				const size = fontSize * Math.min(pixelWidth / 800, pixelHeight / 400);
				pen.clearRect(0, 0, pixelWidth, pixelHeight);
				pen.fillStyle = color;
				pen.globalAlpha = opacity;
				pen.font = `${weight} ${size}px ${GLASSEN_FONTS[font]}`;
				pen.textAlign = "center";
				pen.textBaseline = "middle";
				pen.letterSpacing = `${tracking * size}px`;
				const lines = text.split("\n");
				lines.forEach((line, index) => {
					const y = pixelHeight / 2 + (index - (lines.length - 1) / 2) * size * leading;
					pen.fillText(line, pixelWidth / 2, y, pixelWidth * 0.94);
				});
				paintedSettings = settings;
				version += 1;
			}
			return { image, version };
		},
	};

	return {
		source,
		update(next: TextSourceSettings) {
			settings = next;
			for (const notify of listeners) notify();
		},
	};
}
