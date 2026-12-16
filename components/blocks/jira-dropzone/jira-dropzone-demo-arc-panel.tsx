"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import type { ReactElement } from "react";


import {
	JIRA_DROPZONE_DEMO_ARC_DEFAULTS,
	JIRA_DROPZONE_DEMO_DURATION_OPTIONS,
	type JiraDropzoneDemoArc,
} from "./lib/jira-dropzone-demo-arc";
import type { JiraDropzoneArcDirection } from "./lib/jira-dropzone-types";

const DIRECTION_OPTIONS = [
	{ value: "automatic", label: "Auto" },
	{ value: "cw", label: "CW" },
	{ value: "ccw", label: "CCW" },
] as const satisfies readonly {
	value: JiraDropzoneArcDirection;
	label: string;
}[];

export function JiraDropzoneDemoArcPanel({
	arc,
	onArcChange,
	onPlay,
}: Readonly<{
	arc: JiraDropzoneDemoArc;
	onArcChange: (next: JiraDropzoneDemoArc) => void;
	onPlay: () => void;
}>): ReactElement {
	function patch<K extends keyof JiraDropzoneDemoArc>(
		key: K,
		value: JiraDropzoneDemoArc[K],
	) {
		onArcChange({ ...arc, [key]: value });
	}

	return (
		<div
			className="w-full rounded-lg border border-border bg-surface-raised p-4"
			data-jira-dropzone-arc-controls=""
		>
			<ControlledDialKit title={"Motion arc"} dials={[
				dial.slider({ defaultValue: JIRA_DROPZONE_DEMO_ARC_DEFAULTS.strength, label: "Strength", max: 2, min: 0, onChange: (strength) => patch("strength", strength), step: 0.01, value: arc.strength }),
				dial.slider({ defaultValue: JIRA_DROPZONE_DEMO_ARC_DEFAULTS.peak, label: "Peak", max: 1, min: 0, onChange: (peak) => patch("peak", peak), step: 0.01, value: arc.peak }),
				dial.slider({ defaultValue: JIRA_DROPZONE_DEMO_ARC_DEFAULTS.rotate, label: "Rotate", max: 1, min: 0, onChange: (rotate) => patch("rotate", rotate), step: 0.01, value: arc.rotate }),
				dial.select({ label: "Direction", onChange: (direction) => patch("direction", direction), options: DIRECTION_OPTIONS, value: arc.direction }),
				dial.select({ label: "Duration", onChange: (duration) => patch("duration", duration), options: JIRA_DROPZONE_DEMO_DURATION_OPTIONS, value: arc.duration }),
			]} replay={onPlay} replayLabel={"Replay drop"} />
		</div>
	);
}
