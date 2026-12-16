"use client";

import { useDialKit, type DialConfig } from "dialkit";

import { parseGUIColorToRgba, rgbaUnitToRgbHex } from "@/lib/color-values";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import { NoisePreviewSurface } from "./noise-preview-surface";
import { BLEND_MODE_TYPES } from "./shaders/noise";

const DEFAULT_COLOR = "#FFFFFF";
const DEFAULT_BLEND_MODE = "overlay";

const noiseDials = {
	texture: {
		opacity: [0.36, 0, 1, 0.01],
		grainSize: [96, 24, 320, 1],
		seed: { type: "seed", default: 7, min: 0, max: 100 },
		color: { type: "color", default: DEFAULT_COLOR, allowGradient: false },
		blendMode: { type: "select", default: DEFAULT_BLEND_MODE, options: [...BLEND_MODE_TYPES] },
	},
} satisfies DialConfig;

export default function NoiseDemo() {
	const { actualTheme } = useTheme();
	const { texture: { opacity, grainSize, seed, color, blendMode } } = useDialKit("Noise", noiseDials);
	const rgb = parseGUIColorToRgba(color);
	const blend = BLEND_MODE_TYPES.find(({ value }) => value === blendMode)?.value ?? DEFAULT_BLEND_MODE;

	return (
		<div className="w-full max-w-2xl">
			<div className="w-full overflow-hidden rounded-lg border border-border">
				<NoisePreviewSurface
					opacity={opacity}
					grainSize={grainSize}
					seed={seed}
					color={rgb ? rgbaUnitToRgbHex(rgb) : DEFAULT_COLOR}
					blendMode={blend}
				/>
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
