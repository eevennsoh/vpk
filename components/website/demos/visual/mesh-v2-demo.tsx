"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";
import { ROVO_SHADER_TRIAD_HEX } from "@/lib/rovo-colors";

import MeshV2 from "./shaders/mesh-v2";

const [DEFAULT_COLOR_A, DEFAULT_COLOR_B, DEFAULT_COLOR_C] = ROVO_SHADER_TRIAD_HEX;

const meshDials = {
	colorA: { type: "color", default: DEFAULT_COLOR_A, allowGradient: false },
	colorB: { type: "color", default: DEFAULT_COLOR_B, allowGradient: false },
	colorC: { type: "color", default: DEFAULT_COLOR_C, allowGradient: false },
	duration: { type: "stepper", default: 20, min: 1, max: 60, step: 1, unit: "s" },
} satisfies DialConfig;

export default function MeshV2Demo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: values } = useDialKit("Mesh v2", { settings: meshDials }, { id: panelId });

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<MeshV2 {...values} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
