"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, type Transition, useReducedMotion } from "motion/react";
import RefreshIcon from "@atlaskit/icon/core/refresh";

import { Button } from "@/components/ui/button";
import { resolveWaveHighlightColor } from "@/components/ui-custom/lib/shimmer-colors";
import { cn } from "@/lib/utils";

import { SAMPLE_TEXT, TEXT_EFFECTS, type ColorStops, type TextEffectConfig } from "./data";
import { buildPlan, createFrameSampler, effectDurationMs, frameToProps, gradientTextStyle, willChangeFor } from "./lib";

type TextEffectsProps = Readonly<{
	className?: string;
	config: TextEffectConfig;
	/**
	 * Optional colour palette painted *over* the neutral text. Omit to render
	 * plain neutral text; supply two or more stops (e.g. `RAINBOW_COLOR_STOPS`)
	 * to paint a fully opaque gradient on top of the animated glyphs — an
	 * identical, in-sync overlay layer that completely covers the neutral base,
	 * so the glyphs read as vivid, full-saturation colour rather than a muted
	 * tint of the neutral text.
	 */
	colorStops?: ColorStops;
	playhead?: Readonly<{ timeMs: number; replay: () => void }>;
	presentation?: "showcase" | "inline";
	text?: string;
}>;

export default function TextEffects({
	className,
	config,
	colorStops,
	playhead,
	presentation = "showcase",
	text = SAMPLE_TEXT,
}: TextEffectsProps) {
	const spec = TEXT_EFFECTS[config.effect];
	const reduced = useReducedMotion();

	// Style for the gradient *overlay* layer. `whole` spans and the reduced-motion
	// fallback paint one continuous `background-clip` gradient; split units sample
	// a discrete colour per unit (see renderUnits). The overlay is fully opaque
	// and sits directly on top of the neutral base, covering it.
	const wholeGradientStyle = useMemo(
		() => (colorStops ? gradientTextStyle(colorStops) : null),
		[colorStops],
	);

	// Bumping the cycle remounts the animated subtree, replaying initial -> animate.
	const [cycle, setCycle] = useState(0);
	const replay = useCallback(() => setCycle((current) => current + 1), []);

	// `whole` effects animate the entire passage as one unit, ignoring splitBy.
	const isWhole = spec.target === "whole";
	const plan = useMemo(
		() => (isWhole ? null : buildPlan(text, config.splitBy, spec.staggerMode)),
		[isWhole, text, config.splitBy, spec.staggerMode],
	);

	const fromProps = useMemo(() => frameToProps(spec.from), [spec]);
	const toProps = useMemo(() => frameToProps(spec.to), [spec]);
	const willChange = useMemo(() => willChangeFor(spec.from, spec.to), [spec]);
	const sampleFrame = useMemo(() => createFrameSampler(spec), [spec]);
	const externallyTimed = playhead !== undefined;

	// `steps(1, end)` reveal: opacity holds, then snaps at the very end of the unit.
	const animateTo = useMemo(() => {
		if (!spec.stepped) return toProps;
		const start = spec.from.opacity ?? 0;
		const end = spec.to.opacity ?? 1;
		return { ...toProps, opacity: [start, start, end] };
	}, [spec, toProps]);

	const unitCount = isWhole ? 1 : (plan?.count ?? 1);
	const totalMs = effectDurationMs(config, unitCount);

	// Remounting the animated subtree replays initial -> animate. `cycle` covers
	// the Replay button and auto-loop; folding in the config makes any control
	// change (effect, split, duration, stagger, loop) replay immediately too.
	const animationKey = `${cycle}:${config.effect}:${config.splitBy}:${config.durationMs}:${config.staggerMs}:${config.autoLoop}:${config.loopDelay}`;

	useEffect(() => {
		if (externallyTimed || reduced || !config.autoLoop) return;
		const timer = setTimeout(replay, totalMs + config.loopDelay * 1000);
		return () => clearTimeout(timer);
	}, [cycle, externallyTimed, reduced, config.autoLoop, config.loopDelay, totalMs, replay]);

	const transitionFor = (slot: number): Transition => {
		const delay = Math.max(0, slot) * (config.staggerMs / 1000);
		const duration = config.durationMs / 1000;
		if (spec.stepped) {
			return { duration, delay, ease: "linear", times: [0, 0.99, 1] };
		}
		return { duration, delay, ease: [...spec.easing] as [number, number, number, number] };
	};

	const unitMotion = (slot: number) => playhead
		? { initial: false as const, style: frameToProps(sampleFrame(playhead.timeMs, config.durationMs, slot * config.staggerMs)) }
		: { initial: fromProps, animate: animateTo, transition: transitionFor(slot), style: undefined };

	// The animated glyph tree, rendered for one of two stacked layers. `base` is
	// the neutral text; `overlay` is an identical, in-sync copy that carries the
	// gradient (continuous for `whole`, per-unit for split) and paints fully
	// opaque on top of the base, completely covering it.
	const renderUnits = (variant: "base" | "overlay") => {
		if (isWhole) {
			const { style, ...animation } = unitMotion(0);
			return (
				<motion.span
					{...animation}
					style={{
						display: "inline-block",
						whiteSpace: "pre-line",
						willChange,
						...(variant === "overlay" ? wholeGradientStyle : null),
						...style,
					}}
				>
					{text}
				</motion.span>
			);
		}
		return plan?.lines.map((tokens, lineIndex) => (
			<span key={lineIndex} className="block">
				{tokens.map((token, tokenIndex) => {
					if (!token.animate) return <span key={tokenIndex} style={{ whiteSpace: "pre" }}>{token.text}</span>;

					const { style, ...animation } = unitMotion(token.slot);
					return (
						<motion.span
							key={tokenIndex}
							{...animation}
							style={{
								display: "inline-block",
								whiteSpace: "pre",
								willChange,
								// Overlay glyphs take a discrete colour sampled by reading
								// order; the base layer stays neutral. Colour is static —
								// only opacity/transform/filter animate.
								...(variant === "overlay" && colorStops
									? { color: resolveWaveHighlightColor(colorStops, token.colorIndex, plan?.count ?? 1) }
									: null),
								...style,
							}}
						>
							{token.text}
						</motion.span>
					);
				})}
			</span>
		));
	};

	// Establishes the positioning context the absolutely-positioned overlay layer
	// anchors to, so the opaque gradient copy lands exactly over the neutral base.
	const layerWrapperStyle = colorStops
		? ({ position: "relative", display: "inline-block" } as const)
		: undefined;

	const renderedText = (
		<>
			{/* Screen readers get the whole passage; the split/animated glyphs are decorative. */}
			<span className="sr-only">{text}</span>
			{reduced ? (
				colorStops ? (
					<span aria-hidden style={layerWrapperStyle}>
						<span style={{ whiteSpace: "pre-line" }}>{text}</span>
						<span
							aria-hidden
							className="absolute inset-0"
							style={{ whiteSpace: "pre-line", ...wholeGradientStyle }}
						>
							{text}
						</span>
					</span>
				) : (
					<span aria-hidden style={{ whiteSpace: "pre-line" }}>
						{text}
					</span>
				)
			) : (
				<span key={animationKey} aria-hidden style={layerWrapperStyle}>
					{renderUnits("base")}
					{colorStops ? (
						<span aria-hidden className="absolute inset-0">
							{renderUnits("overlay")}
						</span>
					) : null}
				</span>
			)}
		</>
	);

	if (presentation === "inline") {
		// Inline consumers can live inside an `AnimatePresence initial={false}`
		// boundary. Start a fresh presence context so this component's own entrance
		// is not inherited as blocked by the surrounding layout transition.
		return (
			<AnimatePresence initial>
				<span className={cn("inline-block", className)} lang="en">
					{renderedText}
				</span>
			</AnimatePresence>
		);
	}

	return (
		<div className="flex w-full flex-col items-center gap-8">
			<div
				className={cn("text-center text-3xl font-semibold leading-tight tracking-tight text-text sm:text-5xl", className)}
				style={{ maxWidth: "18ch" }}
				lang="en"
			>
				{renderedText}
			</div>
			<Button variant="secondary" onClick={playhead?.replay ?? replay} disabled={Boolean(reduced)}>
				<RefreshIcon label="" size="small" />
				Replay
			</Button>
		</div>
	);
}
