"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import {
	ROVO_P5_DEFAULTS,
	ROVO_P5_SECTIONS,
	type RovoP5Control,
	type RovoP5Params,
} from "@/components/arts/rovo-p5/data/rovo-p5-params";
import type { RovoP5ParamsController } from "@/components/arts/rovo-p5/hooks/use-rovo-p5-params";

interface RovoP5ControlsProps {
	readonly controller: RovoP5ParamsController;
	readonly reducedMotion: boolean;
	readonly onReset: () => void;
}

function isDisabled(control: RovoP5Control, params: RovoP5Params, reducedMotion: boolean): boolean {
	if (control.motionOnly && reducedMotion) return true;
	if (control.dependsOn && !params[control.dependsOn]) return true;
	// The timeline writes these every frame, so leaving them live would show a
	// value the sketch is not using.
	if (control.directed && params.timeline) return true;
	return false;
}

function renderControl(
	control: RovoP5Control,
	{ params, setNumber, setToggle }: RovoP5ParamsController,
	reducedMotion: boolean,
) {
	const id = `rovo-p5-${control.key}`;
	const disabled = isDisabled(control, params, reducedMotion);

	if (control.kind === "toggle") {
		return (
			dial.toggle({ checked: params[control.key], disabled: disabled, label: control.label, onChange: (next) => setToggle(control.key, next) })
		);
	}

	const shared = {
		description: control.description,
		disabled,
		id,
		label: control.label,
		onChange: (next: number) => setNumber(control.key, next),
		valueKeys: control.key,
	};

	if (control.percent) {
		return (
			dial.percent({ ...shared, defaultValue: ROVO_P5_DEFAULTS[control.key], max: control.max, min: control.min, step: control.step, value: params[control.key] })
		);
	}

	return (
		dial.slider({ ...shared, defaultValue: ROVO_P5_DEFAULTS[control.key], max: control.max, min: control.min, step: control.step, value: params[control.key] })
	);
}

export default function RovoP5Controls({
	controller,
	reducedMotion,
	onReset,
}: RovoP5ControlsProps) {
	return (
		<ControlledDialKit title={"Rovo p5"} dials={[ROVO_P5_SECTIONS.map((section, _index) => (
				dial.folder(section.title, [section.controls.map((control) => renderControl(control, controller, reducedMotion))])
			))]} replay={onReset} replayLabel={"Reset all"} />
	);
}
