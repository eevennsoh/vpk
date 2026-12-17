"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useCallback, useState } from "react";

import { RovoGeneration } from "@/components/ui-custom/rovo-generation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function RovoGenerationExampleStage({
	glow = false,
	border = false,
	animated = true,
}: Readonly<{
	glow?: boolean;
	border?: boolean;
	animated?: boolean;
}>) {
	return (
		<div className="flex min-h-[180px] w-full items-center justify-center rounded-lg bg-surface p-10">
			<RovoGeneration.Root
				animated={animated}
				border={border}
				generating={glow || border}
				glow={glow}
			/>
		</div>
	);
}

export default function RovoGenerationDemo() {
	const [glow, setGlow] = useState(true);
	const [border, setBorder] = useState(true);
	const [animated, setAnimated] = useState(true);
	const [generating, setGenerating] = useState(false);
	const [generationRunId, setGenerationRunId] = useState(0);
	const [size, setSize] = useState(100);
	const [duration, setDuration] = useState(4);
	const [borderWidth, setBorderWidth] = useState(1);
	const [glowBlur, setGlowBlur] = useState(16);
	const [glowOpacity, setGlowOpacity] = useState(0.35);


	const handleRunGeneration = useCallback(() => {
		setGenerationRunId((currentRunId) => currentRunId + 1);
		setGenerating(true);
	}, []);

	const handleGenerationComplete = useCallback(() => {
		setGenerating(false);
	}, []);

	return (
		<div className="grid h-full w-full gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
			<div className="flex h-full min-h-[390px] w-full flex-col items-center justify-center gap-8 rounded-lg bg-surface p-8">
				<RovoGeneration.Root
					animated={animated}
					border={border}
					borderWidth={borderWidth}
					data-rovo-generation-demo-main="true"
					duration={duration}
					generating={generating}
					glow={glow}
					glowBlur={glowBlur}
					glowOpacity={glowOpacity}
					key={generationRunId}
					onGenerationComplete={handleGenerationComplete}
					size={size}
				/>
				<div className="grid grid-cols-2 gap-5">
					<RovoGeneration.Root animated={false} duration={duration} size={64} />
					<RovoGeneration.Root animated={false} duration={duration} glow size={64} />
					<RovoGeneration.Root animated={false} border duration={duration} size={64} />
					<RovoGeneration.Root animated={false} border duration={duration} glow size={64} />
				</div>
			</div>
			<ControlledDialKit title={"Rovo Generation controls"} dials={[
				dial.action(generating ? "Restart" : "Run", handleRunGeneration),
				dial.toggle({ label: "Rainbow glow", checked: glow, onChange: setGlow }),
				dial.toggle({ label: "Rainbow border", checked: border, onChange: setBorder }),
				dial.toggle({ label: "Animate", checked: animated, onChange: setAnimated }),
				dial.slider({ label: "Size", value: size, defaultValue: 100, min: 56, max: 180, step: 1, onChange: setSize }),
				dial.slider({ label: "Duration", value: duration, defaultValue: 4, min: 1, max: 12, step: 0.1, onChange: setDuration }),
				dial.slider({ label: "Border width", value: borderWidth, defaultValue: 1, min: 1, max: 6, step: 0.5, onChange: setBorderWidth }),
				dial.slider({ label: "Glow blur", value: glowBlur, defaultValue: 16, min: 0, max: 40, step: 1, onChange: setGlowBlur }),
				dial.slider({ label: "Glow opacity", value: glowOpacity, defaultValue: 0.35, min: 0, max: 1, step: 0.05, onChange: setGlowOpacity }),
			]} />
		</div>
	);
}

export function RovoGenerationDemoDefault() {
	return <RovoGenerationExampleStage />;
}

export function RovoGenerationDemoRainbowGlow() {
	return <RovoGenerationExampleStage glow />;
}

export function RovoGenerationDemoRainbowBorder() {
	return <RovoGenerationExampleStage border />;
}

export function RovoGenerationDemoRainbowGlowAndBorder() {
	return <RovoGenerationExampleStage border glow />;
}

export function RovoGenerationDemoHighlight() {
	const [runId, setRunId] = useState(0);
	const handleReplay = useCallback(() => {
		setRunId((currentRunId) => currentRunId + 1);
	}, []);

	return (
		<div className="flex min-h-[180px] w-full flex-col items-center justify-center gap-5 rounded-lg bg-surface p-10">
			<RovoGeneration.Highlight className="w-full max-w-sm" key={runId}>
				<div className="rounded-lg border border-border bg-surface-raised p-4">
					<p className="text-sm font-medium text-text">Draft an email about the Q3 launch</p>
					<p className="mt-1 text-xs text-text-subtlest">
						Rovo sweeps a perimeter shimmer to show it&apos;s available here.
					</p>
				</div>
			</RovoGeneration.Highlight>
			<button
				type="button"
				className={cn(buttonVariants({ variant: "outline", size: "default" }))}
				onClick={handleReplay}
			>
				Replay
			</button>
		</div>
	);
}
