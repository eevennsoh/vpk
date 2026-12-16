"use client";

import { useDialKit, type DialConfig } from "dialkit";

import { parseGUIColorToRgba, rgbaUnitToCss } from "@/lib/color-values";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Squircle from "./shaders/squircle";
import { SQUIRCLE_DEFAULT_SMOOTHNESS } from "./shaders/squircle-shape";

const squircleDials = {
	shape: {
		width: [280, 140, 520, 1],
		height: [280, 140, 520, 1],
		smoothness: [SQUIRCLE_DEFAULT_SMOOTHNESS, 0, 100, 1],
	},
	stroke: {
		enabled: true,
		color: { type: "color", default: "#FFFFFF", allowGradient: false },
		opacity: [0.42, 0.05, 1, 0.01],
		width: [1.5, 0.5, 10, 0.1],
	},
} satisfies DialConfig;

export default function SquircleDemo() {
	const { actualTheme } = useTheme();
	const { shape, stroke } = useDialKit("Squircle", squircleDials);
	const [red, green, blue] = parseGUIColorToRgba(stroke.color) ?? [1, 1, 1];

	return (
		<div className="w-full max-w-2xl">
			<div className="relative overflow-hidden border border-border" style={{ borderRadius: 28 }}>
				<div className="relative flex w-full items-center justify-center overflow-hidden px-6 py-8" style={{ minHeight: 460 }}>
					<Squircle
						{...shape}
						strokeWidth={stroke.enabled ? stroke.width : 0}
						strokeColor={rgbaUnitToCss([red, green, blue, stroke.opacity])}
					/>
				</div>
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
