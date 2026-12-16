"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";
import { ROVO_SHADER_COLOR_HEX } from "@/lib/rovo-colors";

import WaveGradient from "./shaders/wave-gradient";

const DEFAULT_COLORS: [string, string, string, string] = [...ROVO_SHADER_COLOR_HEX];

const waveDials = {
	palette: {
		color1: { type: "color", default: DEFAULT_COLORS[0], allowGradient: false },
		color2: { type: "color", default: DEFAULT_COLORS[1], allowGradient: false },
		color3: { type: "color", default: DEFAULT_COLORS[2], allowGradient: false },
		color4: { type: "color", default: DEFAULT_COLORS[3], allowGradient: false },
	},
	seed: { type: "seed", default: 26, min: 0, max: 100, step: 1 },
	speed: [1.8, 0, 3, 0.01],
	freqX: [0.9, 0.1, 6, 0.1],
	freqY: [6, 0.1, 6, 0.1],
	angle: { type: "stepper", default: 105, min: -180, max: 180, step: 1, unit: "°" },
	amplitude: [1.6, 0.5, 3, 0.01],
	softness: [1.4, 0.01, 2, 0.01],
	blend: [0.5, 0, 1, 0.01],
} satisfies DialConfig;

export default function WaveGradientDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { palette, ...values } } = useDialKit("Wave Gradient", { settings: waveDials }, { id: panelId });
	const colors: [string, string, string, string] = [palette.color1, palette.color2, palette.color3, palette.color4];
	const shaderValues = { ...values, colors };

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<WaveGradient {...shaderValues} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
