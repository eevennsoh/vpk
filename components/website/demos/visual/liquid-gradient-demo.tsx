"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { ROVO_SHADER_COLOR_HEX } from "@/lib/rovo-colors";
import { token } from "@/lib/tokens";

import LiquidGradient from "@/components/visual/liquid-gradient";

const DEFAULT_COLORS = [...ROVO_SHADER_COLOR_HEX];
const MAX_COLORS = 8;

export default function LiquidGradientDemo() {
	const [colors, setColors] = useState<string[]>(DEFAULT_COLORS);
	const [seed, setSeed] = useState(648);
	const [speed, setSpeed] = useState(0.3);
	const [loop, setLoop] = useState(0);
	const [scale, setScale] = useState(0.42);
	const [turbAmp, setTurbAmp] = useState(0.6);
	const [turbFreq, setTurbFreq] = useState(0.1);
	const [turbIter, setTurbIter] = useState(7);
	const [waveFreq, setWaveFreq] = useState(3.8);
	const [distBias, setDistBias] = useState(0);
	const [jellify, setJellify] = useState(false);
	const [ditherMode, setDitherMode] = useState<"0" | "1" | "2">("0");
	const [dither, setDither] = useState(0.05);
	const [exposure, setExposure] = useState(1.1);
	const [contrast, setContrast] = useState(1.1);
	const [saturation, setSaturation] = useState(1);


	return (
		<div className="flex flex-col w-full max-w-2xl" style={{ gap: token("space.400") }}>
			<div
				className="w-full aspect-video rounded-lg overflow-hidden border border-border"
			>
				<LiquidGradient
					colors={colors}
					seed={seed}
					speed={speed}
					loop={loop}
					scale={scale}
					turbAmp={turbAmp}
					turbFreq={turbFreq}
					turbIter={turbIter}
					waveFreq={waveFreq}
					distBias={distBias}
					jellify={jellify}
					ditherMode={Number(ditherMode)}
					dither={dither}
					exposure={exposure}
					contrast={contrast}
					saturation={saturation}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.palette({ label: "Colors", value: colors, defaultValue: DEFAULT_COLORS, onChange: setColors, allowAddRemove: true, maxColors: MAX_COLORS }),
				dial.slider({ label: "Seed", value: seed, defaultValue: 648, min: 0, max: 1000, step: 1, onChange: setSeed }),
				dial.slider({ label: "Speed", value: speed, defaultValue: 0.3, min: 0, max: 2, step: 0.01, onChange: setSpeed }),
				dial.slider({ label: "Loop", value: loop, defaultValue: 0, min: 0, max: 60, step: 0.5, onChange: setLoop }),
				dial.slider({ label: "Scale", value: scale, defaultValue: 0.42, min: 0.1, max: 2, step: 0.01, onChange: setScale }),
				dial.slider({ label: "Amplitude", value: turbAmp, defaultValue: 0.6, min: 0, max: 1, step: 0.01, onChange: setTurbAmp }),
				dial.slider({ label: "Frequency", value: turbFreq, defaultValue: 0.1, min: 0.1, max: 2, step: 0.01, onChange: setTurbFreq }),
				dial.slider({ label: "Definition", value: turbIter, defaultValue: 7, min: 3, max: 10, step: 1, onChange: setTurbIter }),
				dial.slider({ label: "Bands", value: waveFreq, defaultValue: 3.8, min: 0.1, max: 5, step: 0.1, onChange: setWaveFreq }),
				dial.select({ label: "Noise", value: ditherMode, options: [
						{ value: "0", label: "Off" },
						{ value: "1", label: "Smooth" },
						{ value: "2", label: "Grain" },
					], onChange: setDitherMode }),
				Number(ditherMode) !== 0 ? (
					dial.slider({ label: "Noise amount", value: dither, defaultValue: 0.05, min: 0, max: 0.2, step: 0.01, onChange: setDither })
				) : null,
				dial.slider({ label: "Bias", value: distBias, defaultValue: 0, min: -1, max: 1, step: 0.1, onChange: setDistBias }),
				dial.toggle({ label: "Jellify", checked: jellify, onChange: setJellify }),
				dial.folder("Filters", [
					dial.slider({ label: "Exposure", value: exposure, defaultValue: 1.1, min: 0.5, max: 2, step: 0.1, onChange: setExposure }),
					dial.slider({ label: "Contrast", value: contrast, defaultValue: 1.1, min: 0.5, max: 2, step: 0.1, onChange: setContrast }),
					dial.slider({ label: "Saturation", value: saturation, defaultValue: 1, min: 0, max: 2, step: 0.1, onChange: setSaturation }),
				]),
			]} />
		</div>
	);
}
