"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useMemo, useState } from "react";
import RefreshIcon from "@atlaskit/icon/core/refresh";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AnimatedRovo, type AnimatedRovoPreset, type AnimatedRovoShapeTransition } from "@/components/ui-custom/animated-rovo";

const PRESET_OPTIONS = [
	{
		value: "full-cycle" as const,
		label: "Full cycle",
		description: "One expressive pass through all four colors.",
		meta: "2.5s",
	},
	{
		value: "short-cycle" as const,
		label: "Short cycle",
		description: "Brief feedback sweep across half of the gradient.",
		meta: "0.6s",
	},
	{
		value: "custom" as const,
		label: "Custom",
		description: "Original AnimatedRovo motion with configurable dance and wheel settings.",
		meta: "legacy",
	},
] as const;

const EASE_OPTIONS = [
	{ value: "linear" as const, label: "linear" },
	{ value: "easeInOut" as const, label: "easeInOut" },
	{ value: "circIn" as const, label: "circIn" },
	{ value: "circOut" as const, label: "circOut" },
] as const;

const TYPE_OPTIONS = [
	{ value: "tween" as const, label: "tween" },
	{ value: "spring" as const, label: "spring" },
] as const;

export default function AnimatedRovoDemo() {
	const [size, setSize] = useState(64);
	const [preset, setPreset] = useState<AnimatedRovoPreset>("full-cycle");
	const [cycleDurationS, setCycleDurationS] = useState(2.5);
	const [streaming, setStreaming] = useState(false);
	const [fullSpinProbability, setFullSpinProbability] = useState(0.35);
	const [danceDistancePercent, setDanceDistancePercent] = useState(8);
	const [type, setType] = useState<"spring" | "tween">("tween");
	const [duration, setDuration] = useState(2);
	const [ease, setEase] = useState<"linear" | "easeInOut" | "circIn" | "circOut">("linear");
	const [bounce, setBounce] = useState(0.3);
	const [replayKey, setReplayKey] = useState(0);

	const transition = useMemo<AnimatedRovoShapeTransition>(
		() =>
			type === "spring"
				? { type, duration, bounce }
				: { type, duration, ease },
		[type, duration, ease, bounce],
	);


	return (
		<div className="grid h-full w-full gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
			<div className="flex h-full min-h-[350px] w-full flex-col items-center justify-center gap-8 rounded-lg bg-surface p-12">
				<AnimatedRovo.Root
					key={`${preset}-${cycleDurationS}-${replayKey}`}
					size={size}
					preset={preset}
					cycleDurationS={cycleDurationS}
					streaming={streaming}
					fullSpinProbability={fullSpinProbability}
					danceDistancePercent={danceDistancePercent}
					transition={preset === "custom" ? transition : undefined}
				/>
				<Button
					type="button"
					variant="outline"
					size="default"
					className="gap-2"
					onClick={() => setReplayKey((current) => current + 1)}
				>
					<Icon render={<RefreshIcon label="" size="small" />} aria-hidden />
					Replay
				</Button>
			</div>
			<div className="pt-6 pr-6">
				<ControlledDialKit title={"Animated Rovo controls"} dials={[
					dial.select({ label: "Preset", value: preset, defaultValue: "full-cycle", options: PRESET_OPTIONS, onChange: setPreset }),
					dial.slider({ label: "Size", value: size, defaultValue: 64, min: 16, max: 192, step: 1, onChange: setSize }),
					preset === "full-cycle" ? (
						dial.slider({ label: "Full cycle duration", value: cycleDurationS, defaultValue: 2.5, min: 0.6, max: 5, step: 0.1, onChange: setCycleDurationS })
					) : null,
					preset === "custom" ? (
						[
							dial.toggle({ label: "Streaming", checked: streaming, onChange: setStreaming }),
							!streaming ? (
								[
									dial.slider({ label: "Full spin probability", value: fullSpinProbability, defaultValue: 0.35, min: 0, max: 1, step: 0.01, onChange: setFullSpinProbability }),
									dial.slider({ label: "Dance distance", value: danceDistancePercent, defaultValue: 8, min: 0, max: 100, step: 1, onChange: setDanceDistancePercent }),
								]
							) : null,
							dial.select({ label: "Transition type", value: type, options: TYPE_OPTIONS, onChange: setType }),
							dial.slider({ label: "Duration", value: duration, defaultValue: 2, min: 0.3, max: 6, step: 0.1, onChange: setDuration }),
							type === "tween" ? (
								dial.select({ label: "Ease", value: ease, options: EASE_OPTIONS, onChange: setEase })
							) : (
								dial.slider({ label: "Bounce", value: bounce, defaultValue: 0.3, min: 0, max: 1, step: 0.01, onChange: setBounce })
							),
						]
					) : null,
				]} />
			</div>
		</div>
	);
}
