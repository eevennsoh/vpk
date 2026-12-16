"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import LogoGradient, {
	LOGO_GRADIENT_DEFAULT_BACKGROUND,
} from "./shaders/logo-gradient";

const DEMO_DEFAULT_COLORS = [
	"#000000",
	"#1868DB",
	"#FCA700",
	"#AF59E1",
	"#6A9A23",
];
const DEMO_DEFAULT_ANGLE = 100;

export default function LogoGradientDemo() {
	const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
	const [colors, setColors] = useState<string[]>(DEMO_DEFAULT_COLORS);
	const [colorBack, setColorBack] = useState(LOGO_GRADIENT_DEFAULT_BACKGROUND);
	const [seed, setSeed] = useState(6);
	const [speed, setSpeed] = useState(0.6);
	const [motionMode, setMotionMode] = useState<"0" | "1">("0");
	const [angle, setAngle] = useState(DEMO_DEFAULT_ANGLE);
	const [scale, setScale] = useState(1.2);
	const [turbAmp, setTurbAmp] = useState(0.21);
	const [turbFreq, setTurbFreq] = useState(1.15);
	const [turbIter, setTurbIter] = useState(7);
	const [waveFreq, setWaveFreq] = useState(2.4);
	const [bend, setBend] = useState(0.24);
	const [contour, setContour] = useState(0.8);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="mx-auto aspect-square w-full max-w-[25rem] overflow-hidden bg-black"
			>
				<LogoGradient
					imageSrc={imageSrc}
					colors={colors}
					colorBack={colorBack}
					seed={seed}
					speed={speed}
					motionMode={Number(motionMode)}
					angle={angle}
					scale={scale}
					turbAmp={turbAmp}
					turbFreq={turbFreq}
					turbIter={turbIter}
					waveFreq={waveFreq}
					bend={bend}
					contour={contour}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.image({ label: "Image", value: imageSrc, onChange: setImageSrc }),
				dial.palette({ label: "Colors", value: colors, defaultValue: DEMO_DEFAULT_COLORS, onChange: setColors, allowAddRemove: true, maxColors: 8 }),
				dial.color({ label: "Background", value: colorBack, defaultValue: LOGO_GRADIENT_DEFAULT_BACKGROUND, onChange: setColorBack }),
				dial.slider({ label: "Seed", value: seed, defaultValue: 6, min: 0, max: 1000, step: 1, onChange: setSeed }),
				dial.slider({ label: "Speed", value: speed, defaultValue: 0.6, min: 0, max: 2, step: 0.01, onChange: setSpeed }),
				dial.select({ label: "Motion", value: motionMode, options: [
						{ value: "0", label: "Random" },
						{ value: "1", label: "Directional" },
					], onChange: (value) => setMotionMode(value as "0" | "1") }),
				dial.slider({ label: "Angle", value: angle, defaultValue: DEMO_DEFAULT_ANGLE, min: 0, max: 360, step: 1, onChange: setAngle }),
				dial.slider({ label: "Scale", value: scale, defaultValue: 1.2, min: 0.1, max: 2, step: 0.01, onChange: setScale }),
				dial.slider({ label: "Amplitude", value: turbAmp, defaultValue: 0.21, min: 0, max: 1, step: 0.01, onChange: setTurbAmp }),
				dial.slider({ label: "Frequency", value: turbFreq, defaultValue: 1.15, min: 0.1, max: 2, step: 0.01, onChange: setTurbFreq }),
				dial.slider({ label: "Definition", value: turbIter, defaultValue: 7, min: 3, max: 8, step: 1, onChange: setTurbIter }),
				dial.slider({ label: "Bands", value: waveFreq, defaultValue: 2.4, min: 0.1, max: 5, step: 0.1, onChange: setWaveFreq }),
				dial.slider({ label: "Bevel", value: bend, defaultValue: 0.24, min: 0, max: 1, step: 0.01, onChange: setBend }),
				dial.slider({ label: "Contour", value: contour, defaultValue: 0.8, min: 0, max: 1, step: 0.1, onChange: setContour }),
			]} />
		</div>
	);
}
