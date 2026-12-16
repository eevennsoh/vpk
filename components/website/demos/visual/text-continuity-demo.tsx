"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

/**
 * The Text Continuity gallery — every example from https://torph.lochie.me/examples,
 * selected one at a time over a panel that retunes the shared morph.
 */

import { useMemo, useState } from "react";

import { TextContinuityProvider } from "@/components/visual/text-continuity";
import {
	DEFAULT_CONFIG,
	EASE_OPTIONS,
	EXAMPLES,
	SETTLE_SPRING,
	type EasePreset,
	type ExampleId,
	type TextContinuityConfig,
} from "@/components/visual/text-continuity/data";
import { EXAMPLE_COMPONENTS } from "@/components/visual/text-continuity/examples";
import { token } from "@/lib/tokens";

const EASE_LABELS: Readonly<Record<EasePreset, string>> = {
	signature: "Signature",
	overshoot: "Overshoot",
	linear: "Linear",
	spring: "Spring",
};

const EASE_SELECT_OPTIONS = EASE_OPTIONS.map((value) => ({ value, label: EASE_LABELS[value] }));
const DEFAULT_EXAMPLE = EXAMPLES[0]!;
const EXAMPLE_SELECT_OPTIONS = EXAMPLES.map((example) => ({
	value: example.id,
	label: example.label,
	description: example.blurb,
}));

export default function TextContinuityDemo() {
	const [selectedExampleId, setSelectedExampleId] = useState<ExampleId>(DEFAULT_EXAMPLE.id);
	const [duration, setDuration] = useState(DEFAULT_CONFIG.duration);
	const [ease, setEase] = useState<EasePreset>(DEFAULT_CONFIG.ease);
	const [stiffness, setStiffness] = useState(SETTLE_SPRING.stiffness ?? 150);
	const [damping, setDamping] = useState(SETTLE_SPRING.damping ?? 19);
	const [scale, setScale] = useState(DEFAULT_CONFIG.scale);
	const [numbers, setNumbers] = useState(DEFAULT_CONFIG.numbers);
	const [debug, setDebug] = useState(DEFAULT_CONFIG.debug);
	const [disabled, setDisabled] = useState(DEFAULT_CONFIG.disabled);

	const isSpring = ease === "spring";
	const selectedExample = EXAMPLES.find((example) => example.id === selectedExampleId) ?? DEFAULT_EXAMPLE;
	const ActiveExample = EXAMPLE_COMPONENTS[selectedExample.id];

	const config = useMemo<TextContinuityConfig>(
		() => ({
			duration,
			ease,
			spring: { ...SETTLE_SPRING, stiffness, damping },
			scale,
			numbers,
			debug,
			disabled,
		}),
		[duration, ease, stiffness, damping, scale, numbers, debug, disabled],
	);

	return (
		<div className="flex w-full max-w-5xl flex-col" style={{ gap: token("space.400") }}>

			<TextContinuityProvider config={config}>
				<figure className="m-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
					<div className="flex min-h-56 flex-1 items-center justify-center overflow-hidden p-5">
						<ActiveExample key={selectedExample.id} />
					</div>

					<figcaption
						className="flex flex-col gap-0.5 border-t border-border px-4 py-3"
						style={{ background: token("elevation.surface.sunken") }}
					>
						<span className="text-sm font-semibold text-text">{selectedExample.label}</span>
						<span className="text-xs leading-snug text-text-subtlest">{selectedExample.blurb}</span>
					</figcaption>
				</figure>
			</TextContinuityProvider>

			<ControlledDialKit title={"Text continuity controls"} dials={[
				dial.select({ label: "Demo", value: selectedExampleId, options: EXAMPLE_SELECT_OPTIONS, onChange: setSelectedExampleId }),
				dial.select({ label: "Easing", value: ease, defaultValue: DEFAULT_CONFIG.ease, options: EASE_SELECT_OPTIONS, onChange: setEase }),
				dial.slider({ label: "Duration", value: duration, defaultValue: DEFAULT_CONFIG.duration, min: 80, max: 1200, step: 20, disabled: isSpring, onChange: setDuration }),
				isSpring ? (
					[
						dial.slider({ label: "Stiffness", value: stiffness, defaultValue: SETTLE_SPRING.stiffness ?? 150, min: 20, max: 400, step: 5, onChange: setStiffness }),
						dial.slider({ label: "Damping", value: damping, defaultValue: SETTLE_SPRING.damping ?? 19, min: 4, max: 60, step: 1, onChange: setDamping }),
					]
				) : null,
				dial.toggle({ label: "Place-value numbers", checked: numbers, onChange: setNumbers }),
				dial.toggle({ label: "Scale on exit", checked: scale, onChange: setScale }),
				dial.toggle({ label: "Debug boxes", checked: debug, onChange: setDebug }),
				dial.toggle({ label: "Disable morphing", checked: disabled, onChange: setDisabled }),
			]} />
		</div>
	);
}
