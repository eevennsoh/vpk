"use client";

import { DialTimeline, useDialTimeline, type TimelineConfig } from "dialkit";
import { useEffect, useEffectEvent, useMemo, useState } from "react";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";
import TextEffects from "@/components/visual/text-effects";
import {
	configForEffect,
	DEFAULT_CONFIG,
	EFFECT_OPTIONS,
	RAINBOW_COLOR_STOPS,
	SAMPLE_TEXT,
	TEXT_EFFECTS,
	type ColorStops,
	type EffectId,
	type TextEffectConfig,
} from "@/components/visual/text-effects/data";
import { buildPlan, effectDurationMs } from "@/components/visual/text-effects/lib";
import { useMediaQuery } from "@/hooks/use-media-query";
import { motionEase } from "@/lib/motion";
import { token } from "@/lib/tokens";

type SplitOption = "char" | "word" | "line";

const SPLIT_OPTIONS: readonly { value: SplitOption; label: string }[] = [
	{ value: "char", label: "Character" },
	{ value: "word", label: "Word" },
	{ value: "line", label: "Line" },
];

const TIMELINE_EASE: [...typeof motionEase.linear] = [...motionEase.linear];

function TextEffectsTimelinePreview({ config, colorStops }: Readonly<{ config: TextEffectConfig; colorStops?: ColorStops }>) {
	const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
	const { autoLoop, effect, loopDelay, splitBy } = config;
	const { target, staggerMode } = TEXT_EFFECTS[effect];
	const unitCount = useMemo(
		() => target === "whole" ? 1 : buildPlan(SAMPLE_TEXT, splitBy, staggerMode).count,
		[target, splitBy, staggerMode],
	);
	const durationMs = effectDurationMs(config, unitCount);
	const duration = durationMs / 1000;
	const timelineConfig = useMemo(() => ({
		duration: duration + (autoLoop ? loopDelay : 0),
		"Text reveal": {
			at: 0,
			duration,
			from: { progress: 0 },
			to: { progress: 1 },
			transition: { type: "easing", duration, ease: TIMELINE_EASE },
		},
	} satisfies TimelineConfig), [autoLoop, duration, loopDelay]);
	const timeline = useDialTimeline("Text effects", timelineConfig, { autoplay: false, loop: autoLoop && !reducedMotion });
	const restart = useEffectEvent(() => {
		if (reducedMotion) {
			timeline.pause();
			timeline.seek(timeline.duration);
		} else timeline.replay();
	});
	useEffect(() => {
		restart();
	}, [config, reducedMotion]);

	return (
		<>
			<TextEffects
				config={config}
				colorStops={colorStops}
				playhead={{ timeMs: timeline["Text reveal"].current.progress * durationMs, replay: timeline.replay }}
			/>
			<DialTimeline theme="system" defaultVisible={false} productionEnabled />
		</>
	);
}

export default function TextEffectsDemo() {
	const [effect, setEffect] = useState<EffectId>(DEFAULT_CONFIG.effect);
	const [splitBy, setSplitBy] = useState<SplitOption>(DEFAULT_CONFIG.splitBy as SplitOption);
	const [durationMs, setDurationMs] = useState(DEFAULT_CONFIG.durationMs);
	const [staggerMs, setStaggerMs] = useState(DEFAULT_CONFIG.staggerMs);
	const [autoLoop, setAutoLoop] = useState(DEFAULT_CONFIG.autoLoop);
	const [loopDelay, setLoopDelay] = useState(DEFAULT_CONFIG.loopDelay);
	const [rainbow, setRainbow] = useState(false);
	const colorStops = rainbow ? RAINBOW_COLOR_STOPS : undefined;

	const isWhole = TEXT_EFFECTS[effect].target === "whole";

	// Selecting an effect seeds its native duration, stagger, and split so the
	// controls start from the skill's specced values, then stay tweakable.
	const applyEffect = (value: EffectId) => {
		const next = configForEffect(value);
		setEffect(value);
		setDurationMs(next.durationMs);
		setStaggerMs(next.staggerMs);
		if (next.splitBy !== "whole") setSplitBy(next.splitBy);
		setAutoLoop(next.autoLoop);
		setLoopDelay(next.loopDelay);
	};

	const config = useMemo<TextEffectConfig>(
		() => ({ effect, splitBy, durationMs, staggerMs, autoLoop, loopDelay }),
		[effect, splitBy, durationMs, staggerMs, autoLoop, loopDelay],
	);

	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="relative overflow-hidden border border-border"
				style={{ borderRadius: 28 }}
			>
				<div
					className="relative flex w-full items-center justify-center overflow-hidden px-8 py-12"
					style={{ minHeight: 360 }}
				>
					<TextEffectsTimelinePreview config={config} colorStops={colorStops} />
				</div>
			</div>

			<ControlledDialKit title={"Text effect controls"} dials={[
				dial.folder("Effect", [
					dial.select({ label: "Effect", value: effect, options: EFFECT_OPTIONS, onChange: applyEffect }),
					dial.toggle({ label: "Rainbow", checked: rainbow, onChange: setRainbow }),
				]),
				dial.folder("Animation", [
					isWhole ? null : (
						dial.select({ label: "Split by", value: splitBy, options: SPLIT_OPTIONS, onChange: setSplitBy })
					),
					dial.slider({ label: "Duration", value: durationMs, min: 100, max: 1600, step: 10, onChange: setDurationMs }),
					dial.slider({ label: "Stagger", value: staggerMs, min: 0, max: 160, step: 1, disabled: isWhole, onChange: setStaggerMs }),
					dial.toggle({ label: "Auto-loop", checked: autoLoop, onChange: setAutoLoop }),
					dial.slider({ label: "Loop delay", value: loopDelay, min: 0.25, max: 4, step: 0.25, disabled: !autoLoop, onChange: setLoopDelay }),
				]),
			]} />
		</div>
	);
}
