"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import {
	resolveHumanAgentAvatarMotion,
	resolveHumanAgentAvatarTargets,
	type HumanAgentAvatarMotionOptions,
} from "@/components/ui-custom/human-agent-avatar-motion-config";
import { humanAgentAvatarGeometry } from "@/components/ui-custom/human-agent-avatar-geometry";

type NumericKey =
	| "durationMs"
	| "initialDelayMs"
	| "betweenTurnsMs"
	| "repeatDelayMs"
	| "curvature"
	| "scaleAmount";
interface NumberControl {
	key: NumericKey;
	label: string;
	min: number;
	max: number;
	step: number;
	unit?: string;
	factor?: number;
}

const TIMING_CONTROLS: readonly NumberControl[] = [
	{
		key: "durationMs",
		label: "Turn duration",
		min: 50,
		max: 2_000,
		step: 10,
		unit: "ms",
	},
	{
		key: "initialDelayMs",
		label: "Initial delay",
		min: 0,
		max: 5_000,
		step: 50,
		unit: "ms",
	},
	{
		key: "betweenTurnsMs",
		label: "Pause between turns",
		min: 0,
		max: 5_000,
		step: 10,
		unit: "ms",
	},
	{
		key: "repeatDelayMs",
		label: "Pause after returning",
		min: 0,
		max: 5_000,
		step: 50,
		unit: "ms",
	},
];
const ORBIT_CONTROLS: readonly NumberControl[] = [
	{ key: "curvature", label: "Orbit curvature", min: 2, max: 8, step: 0.25 },
	{ key: "scaleAmount", label: "Size swap", min: 0, max: 100, step: 5, factor: 100, unit: "%" },
];
export function HumanAgentAvatarMotionControls({
	title = "Motion properties",
	config,
	onChange,
	onReplay,
	sizePx,
}: Readonly<{
	title?: string;
	config: HumanAgentAvatarMotionOptions;
	onChange: (patch: Partial<HumanAgentAvatarMotionOptions>) => void;
	onReplay: () => void;
	sizePx: 24 | 32;
}>) {
	const defaults = resolveHumanAgentAvatarMotion({ variant: config.variant });
	const geometry = humanAgentAvatarGeometry(sizePx);
	const targets = resolveHumanAgentAvatarTargets(geometry, config);
	const defaultTargets = resolveHumanAgentAvatarTargets(geometry);
	const [lastRepeatCount, setLastRepeatCount] = useState(0);
	const repeatCount =
		typeof config.repeat === "number" ? config.repeat : lastRepeatCount;
	const numbers = (controls: readonly NumberControl[]) =>
		controls.map((control) => (
			dial.slider({ label: control.label, value: config[control.key] * (control.factor ?? 1), defaultValue: defaults[control.key] * (control.factor ?? 1), min: control.min, max: control.max, step: control.step, onChange: (value) =>
					onChange({ [control.key]: value / (control.factor ?? 1) }), disabled: config.variant === "horizontal-group" &&
					ORBIT_CONTROLS.some((item) => item.key === control.key) })
		));

	return (
		<ControlledDialKit title={title} dials={[
			dial.select({ label: "Animation variation", value: config.variant, defaultValue: "orbit", options: [
					{ value: "orbit", label: "Orbit" },
					{ value: "horizontal-group", label: "Horizontal group" },
				], onChange: (variant) => onChange({ variant }) }),
			dial.folder("Timing", [numbers(TIMING_CONTROLS)]),
			dial.folder("Easing", [dial.easing({ label: "Easing curve", value: config.ease, defaultValue: defaults.ease, onChange: (ease) => onChange({ ease }) })]),
			config.variant === "orbit" ? (
				dial.folder("Orbit", [
					dial.select({ label: "Rotation direction", value: config.direction, defaultValue: "clockwise", options: [
							{ value: "clockwise", label: "Clockwise" },
							{ value: "counter-clockwise", label: "Counter-clockwise" },
						], onChange: (direction) => onChange({ direction }) }),
					numbers(ORBIT_CONTROLS),
					(["agent", "human"] as const).map((role) => {
						const key = role === "agent" ? "agentTargetSizePx" : "humanTargetSizePx";
						const sizeKey = role === "agent" ? "agentSize" : "humanSize";
						return (
							dial.slider({ label: role === "agent" ? "Agent target size" : "Human target size", value: targets[sizeKey], defaultValue: defaultTargets[sizeKey], min: 8, max: geometry.frameSize, step: 1, onChange: (value) => onChange({ [key]: value }) })
						);
					}),
				])
			) : null,
			dial.folder("Playback", [
				dial.toggle({ label: "Loop continuously", checked: config.repeat === "infinite", onChange: (checked) =>
						onChange({ repeat: checked ? "infinite" : lastRepeatCount }) }),
				config.repeat !== "infinite" ? (
					dial.slider({ label: "Repeat count", value: repeatCount, defaultValue: 0, min: 0, max: 12, step: 1, onChange: (repeat) => {
							setLastRepeatCount(repeat);
							onChange({ repeat });
						} })
				) : null,
				dial.toggle({ label: "Pause when offscreen", checked: config.pauseWhenOffscreen, onChange: (pauseWhenOffscreen) => onChange({ pauseWhenOffscreen }) }),
			]),
		]} replay={onReplay} replayLabel={"Replay avatar animation"} />
	);
}
