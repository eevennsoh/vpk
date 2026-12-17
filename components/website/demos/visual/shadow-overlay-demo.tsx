"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import ShadowOverlay, {
	SHADOW_OVERLAY_PRESET_IDS,
	type ShadowOverlaySizing,
	type ShadowOverlayType,
} from "./shadow-overlay";

const DEFAULT_TYPE: ShadowOverlayType = "preset";
const DEFAULT_PRESET_INDEX = 1;
const DEFAULT_SIZING: ShadowOverlaySizing = "fill";
const DEFAULT_COLOR = "#424240";
const DEFAULT_ANIMATION_ENABLED = true;
const DEFAULT_ANIMATION_SCALE = 50;
const DEFAULT_ANIMATION_SPEED = 30;
const DEFAULT_NOISE_ENABLED = false;
const DEFAULT_NOISE_OPACITY = 0.5;
const DEFAULT_NOISE_SCALE = 1;

export default function ShadowOverlayDemo() {
	const [type, setType] = useState<ShadowOverlayType>(DEFAULT_TYPE);
	const [presetIndex, setPresetIndex] = useState(DEFAULT_PRESET_INDEX);
	const [customImageSrc, setCustomImageSrc] = useState<string | undefined>(undefined);
	const [sizing, setSizing] = useState<ShadowOverlaySizing>(DEFAULT_SIZING);
	const [color, setColor] = useState(DEFAULT_COLOR);
	const [animationEnabled, setAnimationEnabled] = useState(DEFAULT_ANIMATION_ENABLED);
	const [animationScale, setAnimationScale] = useState(DEFAULT_ANIMATION_SCALE);
	const [animationSpeed, setAnimationSpeed] = useState(DEFAULT_ANIMATION_SPEED);
	const [noiseEnabled, setNoiseEnabled] = useState(DEFAULT_NOISE_ENABLED);
	const [noiseOpacity, setNoiseOpacity] = useState(DEFAULT_NOISE_OPACITY);
	const [noiseScale, setNoiseScale] = useState(DEFAULT_NOISE_SCALE);


	return (
			<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
				<div className="relative overflow-hidden rounded-lg border border-border bg-surface">
					<div
						className="relative min-h-[28rem] overflow-hidden rounded-lg"
						style={{
							height: "min(72vh, 560px)",
							backgroundColor: "#ffffff",
					}}
				>
					<ShadowOverlay
						className="pointer-events-none absolute inset-0"
						type={type}
						presetIndex={presetIndex}
						customImageSrc={customImageSrc}
						customImageAlt="Custom shadow overlay"
						sizing={sizing}
						color={color}
						animation={{
							enabled: animationEnabled,
							scale: animationScale,
							speed: animationSpeed,
						}}
						noise={{
							enabled: noiseEnabled,
							opacity: noiseOpacity,
							scale: noiseScale,
						}}
					/>
				</div>
			</div>

			<ControlledDialKit title={"Overlay controls"} dials={[[
					dial.select({ label: "Source", value: type, options: [
							{ value: "preset", label: "Preset" },
							{ value: "custom", label: "Custom" },
						], onChange: setType }),
					type === "preset" ? (
						dial.slider({ label: "Preset", value: presetIndex, defaultValue: DEFAULT_PRESET_INDEX, min: 1, max: SHADOW_OVERLAY_PRESET_IDS.length, step: 1, onChange: setPresetIndex })
					) : (
						dial.image({ label: "Custom mask", value: customImageSrc, onChange: setCustomImageSrc })
					),
					dial.select({ label: "Sizing", value: sizing, options: [
							{ value: "fill", label: "Fill" },
							{ value: "stretch", label: "Stretch" },
						], onChange: setSizing }),
					dial.color({ label: "Color", value: color, onChange: setColor }),
					dial.folder("Animation", [
						dial.toggle({ label: "Enabled", checked: animationEnabled, onChange: setAnimationEnabled }),
						dial.slider({ label: "Scale", value: animationScale, defaultValue: DEFAULT_ANIMATION_SCALE, min: 1, max: 100, step: 1, onChange: setAnimationScale }),
						dial.slider({ label: "Speed", value: animationSpeed, defaultValue: DEFAULT_ANIMATION_SPEED, min: 1, max: 100, step: 1, onChange: setAnimationSpeed }),
					]),
					dial.folder("Noise", [
						dial.toggle({ label: "Enabled", checked: noiseEnabled, onChange: setNoiseEnabled }),
						dial.slider({ label: "Opacity", value: noiseOpacity, defaultValue: DEFAULT_NOISE_OPACITY, min: 0, max: 1, step: 0.01, onChange: setNoiseOpacity }),
						dial.slider({ label: "Scale", value: noiseScale, defaultValue: DEFAULT_NOISE_SCALE, min: 0.2, max: 2, step: 0.1, onChange: setNoiseScale }),
					]),
				]]} />
		</div>
	);
}
