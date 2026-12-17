"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";
import { ROVO_SHADER_COLOR_HEX } from "@/lib/rovo-colors";

import Rings from "./shaders/rings";

const DEFAULT_COLORS = [...ROVO_SHADER_COLOR_HEX];
const MAX_COLORS = 8;

const ringDials = {
	colorCount: { type: "stepper", default: DEFAULT_COLORS.length, min: 1, max: MAX_COLORS, step: 1 },
	palette: Object.fromEntries(Array.from({ length: MAX_COLORS }, (_, index) => [
		`color ${index + 1}`,
		{ type: "color" as const, default: DEFAULT_COLORS[index] ?? "#FFFFFF", allowGradient: false },
	])),
	seed: { type: "seed", default: 47, min: 0, max: 1000, step: 1 },
	speed: [0.5, 0, 2, 0.01],
	ephemeral: [0.12, 0, 0.5, 0.01],
	scale: [10, 0.1, 10, 0.1],
	spacing: [1.5, 0.1, 5, 0.1],
	radius: [1, 0.1, 2, 0.01],
	warp: [4, 0, 5, 0.1],
	dispersion: [0.4, 0, 1, 0.01],
	edges: [1.3, 0, 5, 0.1],
} satisfies DialConfig;

export default function RingsDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { colorCount, palette, ephemeral, scale, spacing, radius, warp, dispersion, edges, ...values } } = useDialKit("Rings", { settings: ringDials }, { id: panelId });
	const colors = Object.values(palette).slice(0, colorCount);
	const shaderValues = {
		...values,
		colors,
		ephemeralAmp: ephemeral,
		lensScale: scale,
		ringSpacing: spacing,
		ringRadius: radius,
		ringWarpStrength: warp,
		ringDispersion: dispersion,
		edgeDisp: edges,
	};

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<Rings {...shaderValues} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
