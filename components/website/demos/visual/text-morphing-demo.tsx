"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";

import TextMorphing from "@/components/visual/text-morphing";
import {
	DEFAULT_DRIFT_X,
	VALUE_SETS,
	defaultAnimationForVariant,
	type MorphAnimation,
	type MorphVariant,
	type TextMorphConfig,
} from "@/components/visual/text-morphing/data";
import { token } from "@/lib/tokens";

// The morph only fires when the value changes, so the demo advances through the
// editable value set on a timer. Holds steady under reduced motion.
const CYCLE_MS = 2200;

const VARIANT_OPTIONS: readonly { value: MorphVariant; label: string }[] = [
	{ value: "text", label: "Text" },
	{ value: "number", label: "Number" },
	{ value: "slots", label: "Slots" },
];

const ANIMATION_OPTIONS: readonly { value: MorphAnimation; label: string }[] = [
	{ value: "default", label: "Default" },
	{ value: "smooth", label: "Smooth" },
	{ value: "snappy", label: "Snappy" },
	{ value: "bouncy", label: "Bouncy" },
];

type TrendOption = "up" | "none" | "down";
const TREND_OPTIONS: readonly { value: TrendOption; label: string }[] = [
	{ value: "up", label: "Up" },
	{ value: "none", label: "None" },
	{ value: "down", label: "Down" },
];
const TREND_TO_NUMBER: Record<TrendOption, -1 | 0 | 1> = { up: 1, none: 0, down: -1 };

export default function TextMorphingDemo() {
	const reduced = useReducedMotion();

	const [variant, setVariant] = useState<MorphVariant>("text");
	const [animation, setAnimation] = useState<MorphAnimation>("default");
	const [valuesList, setValuesList] = useState<string[]>(() => [...VALUE_SETS.text]);
	const [stagger, setStagger] = useState(0.02);
	const [driftX, setDriftX] = useState(DEFAULT_DRIFT_X);
	const [trend, setTrend] = useState<TrendOption>("none");
	const [autoSize, setAutoSize] = useState(true);
	const [animateInitial, setAnimateInitial] = useState(false);
	const [valueIndex, setValueIndex] = useState(0);

	// Cycle through the non-empty entries; keep all fields editable regardless.
	const values = useMemo(() => {
		const parsed = valuesList.map((value) => value.trim()).filter(Boolean);
		return parsed.length > 0 ? parsed : [" "];
	}, [valuesList]);
	const current = values[valueIndex % values.length];

	// Edit a single value field by index.
	const setValueAt = (index: number, next: string) => {
		setValuesList((list) => list.map((value, i) => (i === index ? next : value)));
	};

	// Drift and trend only apply to the per-character text variant.
	const isText = variant === "text";

	// Switching variant reseeds the matching default preset and value set.
	const changeVariant = (next: MorphVariant) => {
		setVariant(next);
		setAnimation(defaultAnimationForVariant(next));
		setValuesList([...VALUE_SETS[next]]);
		setValueIndex(0);
	};

	useEffect(() => {
		if (reduced) return;
		const timer = setInterval(() => setValueIndex((index) => index + 1), CYCLE_MS);
		return () => clearInterval(timer);
	}, [reduced]);

	const config = useMemo<TextMorphConfig>(
		() => ({
			variant,
			animation,
			driftX: isText ? driftX : 0,
			driftY: 0,
			trend: TREND_TO_NUMBER[trend],
			stagger,
			initial: animateInitial,
			autoSize,
		}),
		[variant, animation, isText, driftX, trend, stagger, animateInitial, autoSize],
	);

	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="flex w-full items-center justify-center bg-surface-sunken px-8 py-16"
				style={{ borderRadius: 16, minHeight: 220 }}
			>
				<span className="text-5xl font-bold tracking-tight text-text sm:text-6xl">
					<TextMorphing text={current} config={config} />
				</span>
			</div>

			<ControlledDialKit title={"Text morphing controls"} dials={[
				dial.folder("Content", [
					dial.select({ label: "Variant", value: variant, options: VARIANT_OPTIONS, onChange: changeVariant }),
					valuesList.map((value, index) => (
						dial.text({ label: `Value ${index + 1}`, value: value, onChange: (next) => setValueAt(index, next) })
					)),
				]),
				dial.folder("Animation", [
					dial.select({ label: "Animation", value: animation, options: ANIMATION_OPTIONS, onChange: setAnimation }),
					dial.slider({ label: "Stagger", value: stagger, defaultValue: 0.02, min: 0, max: 0.1, step: 0.005, onChange: setStagger }),
					dial.slider({ label: "Drift", value: driftX, defaultValue: DEFAULT_DRIFT_X, min: 0, max: 60, step: 1, disabled: !isText, onChange: setDriftX }),
					dial.select({ label: "Trend", value: trend, options: TREND_OPTIONS, onChange: setTrend }),
					dial.toggle({ label: "Auto-size", checked: autoSize, onChange: setAutoSize }),
					dial.toggle({ label: "Animate on mount", checked: animateInitial, onChange: setAnimateInitial }),
				]),
			]} />
		</div>
	);
}
