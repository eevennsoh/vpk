"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import Blockify from "./shaders/blockify";

export default function BlockifyDemo() {
	const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
	const [gridMode, setGridMode] = useState<"0" | "1">("0");
	const [quantize, setQuantize] = useState(16);
	const [studFactor, setStudFactor] = useState(3);
	const [lightIntensity, setLightIntensity] = useState(1.4);
	const [lightAngle, setLightAngle] = useState(90);
	const [enableQuantization, setEnableQuantization] = useState(false);
	const [colorLevels, setColorLevels] = useState(4);
	const [hueShift, setHueShift] = useState(0);


	return (
		<div className="flex flex-col w-full max-w-2xl" style={{ gap: token("space.400") }}>
			<div
				className="w-full aspect-video rounded-lg overflow-hidden border border-border"
			>
				<Blockify
					imageSrc={imageSrc}
					gridMode={Number(gridMode)}
					quantize={quantize}
					studFactor={studFactor}
					lightIntensity={lightIntensity}
					lightAngle={lightAngle}
					enableQuantization={enableQuantization}
					colorLevels={colorLevels}
					hueShift={hueShift}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.image({ label: "Image", value: imageSrc, onChange: setImageSrc }),
				dial.select({ label: "Grid", value: gridMode, options: [
						{ value: "0", label: "Square" },
						{ value: "1", label: "Hex" },
					], onChange: setGridMode }),
				dial.slider({ label: "Tiles", value: quantize, defaultValue: 16, min: 8, max: 64, step: 1, onChange: setQuantize }),
				dial.slider({ label: "Rounding", value: studFactor, defaultValue: 3, min: 0, max: 4, step: 0.01, onChange: setStudFactor }),
				dial.slider({ label: "Light", value: lightIntensity, defaultValue: 1.4, min: 0.5, max: 2, step: 0.1, onChange: setLightIntensity }),
				dial.slider({ label: "Light Angle", value: lightAngle, defaultValue: 90, min: 0, max: 360, step: 15, onChange: setLightAngle }),
				dial.folder("Filters", [
					dial.toggle({ label: "Posterize", checked: enableQuantization, onChange: setEnableQuantization }),
					enableQuantization ? (
						dial.slider({ label: "Colors", value: colorLevels, defaultValue: 4, min: 2, max: 16, step: 1, onChange: setColorLevels })
					) : null,
					dial.slider({ label: "Hue Shift", value: hueShift, defaultValue: 0, min: 0, max: 0.1, step: 0.005, onChange: setHueShift }),
				]),
			]} />
		</div>
	);
}
