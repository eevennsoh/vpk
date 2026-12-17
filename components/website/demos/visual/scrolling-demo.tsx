"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import {
	Scrolling,
	type ScrollingDepth,
	type ScrollingEntranceOrigin,
	type ScrollingStackOrder,
} from "@/components/visual/scrolling";
import { SCROLLING_VIEWPORT_PX } from "@/components/visual/scrolling/data";
import { token } from "@/lib/tokens";

// Mirrors the component's own default so the docs, the reset button and the
// first paint can never disagree.
const DEFAULT_VIEWPORT_HEIGHT = SCROLLING_VIEWPORT_PX;

const ENTRANCE_ORIGIN_OPTIONS: readonly { value: ScrollingEntranceOrigin; label: string }[] = [
	{ label: "Centre", value: "centre" },
	{ label: "Top", value: "top" },
	{ label: "Bottom", value: "bottom" },
];

const STACK_ORDER_OPTIONS: readonly { value: ScrollingStackOrder; label: string }[] = [
	{ label: "Last on top", value: "last-on-top" },
	{ label: "First on top", value: "first-on-top" },
];

const DEPTH_OPTIONS: readonly { value: ScrollingDepth; label: string }[] = [
	{ label: "None", value: "none" },
	{ label: "Bottom", value: "bottom" },
	{ label: "Both", value: "both" },
];

export default function ScrollingDemo() {
	const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT);
	const [wheel, setWheel] = useState(true);
	const [entranceOrigin, setEntranceOrigin] = useState<ScrollingEntranceOrigin>("bottom");
	const [stackOrder, setStackOrder] = useState<ScrollingStackOrder>("first-on-top");
	const [depth, setDepth] = useState<ScrollingDepth>("bottom");
	const [replayKey, setReplayKey] = useState(0);

	return (
		<div
			className="mx-auto flex w-full flex-col items-center"
			style={{
				gap: token("space.300"),
				maxWidth: `calc(${token("space.600")} * 7)`,
			}}
		>
			<Scrolling
				key={replayKey}
				className="w-full"
				depth={depth}
				entranceOrigin={entranceOrigin}
				stackOrder={stackOrder}
				viewportHeight={viewportHeight}
				wheel={wheel}
			/>

			<ControlledDialKit title={"Scrolling controls"} dials={[
				dial.folder("Viewport", [dial.slider({ label: "Viewport height", value: viewportHeight, defaultValue: DEFAULT_VIEWPORT_HEIGHT, min: 280, max: 720, step: 20, onChange: setViewportHeight })]),
				dial.folder("Entrance", [
					dial.select({ label: "Grow from", value: entranceOrigin, options: ENTRANCE_ORIGIN_OPTIONS, onChange: setEntranceOrigin }),
					dial.select({ label: "Stacking order", value: stackOrder, options: STACK_ORDER_OPTIONS, onChange: setStackOrder }),
				]),
				dial.folder("Depth", [dial.select({ label: "Scale and tuck", value: depth, options: DEPTH_OPTIONS, onChange: setDepth })]),
				dial.folder("Input", [dial.toggle({ label: "Wheel and trackpad", checked: wheel, onChange: setWheel })]),
			]} replay={() => setReplayKey((current) => current + 1)} />
		</div>
	);
}
