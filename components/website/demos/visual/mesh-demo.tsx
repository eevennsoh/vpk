"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { parseGUIColorToRgbHex } from "@/lib/color-values";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Mesh from "./shaders/mesh";

const DEFAULT_BACKGROUND_COLOR = "#000000";
const DEFAULT_LINE_COLOR = "#FFFFFF";

const meshDials = {
	fill: { type: "color", default: DEFAULT_BACKGROUND_COLOR, allowGradient: false },
	lineColor: { type: "color", default: DEFAULT_LINE_COLOR, allowGradient: false },
	lineWidth: [0.1, 0.1, 4, 0.1],
	lineBlur: [2, 1, 4, 0.1],
	seed: { type: "seed", default: 200, min: 0, max: 1000, step: 1 },
	speed: [0.5, 0, 5, 0.1],
	amplitude: [0.2, 0, 1, 0.01],
	tilt: { type: "stepper", default: -32, min: -180, max: 180, step: 1, unit: "°" },
	zoom: [0.35, 0.1, 1, 0.01],
	height: [2, 0, 3.5, 0.1],
	brightness: [3, 0.1, 10, 0.1],
} satisfies DialConfig;

export default function MeshDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { fill, lineColor, height, brightness, ...values } } = useDialKit("Mesh", { settings: meshDials }, { id: panelId });
	const shaderValues = {
		...values,
		backgroundColor: parseGUIColorToRgbHex(fill) ?? DEFAULT_BACKGROUND_COLOR,
		lineColor: parseGUIColorToRgbHex(lineColor) ?? DEFAULT_LINE_COLOR,
		cameraHeight: height,
		lightIntensity: brightness,
	};

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<Mesh {...shaderValues} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
