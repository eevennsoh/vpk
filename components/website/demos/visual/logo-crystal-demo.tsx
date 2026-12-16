"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import LogoCrystal, { LOGO_CRYSTAL_DEFAULT_BACKGROUND } from "./shaders/logo-crystal";

const DEMO_DEFAULTS = {
	colorBack: LOGO_CRYSTAL_DEFAULT_BACKGROUND,
	bgScale: 1.2,
	bgOffsetX: -0.2,
	bgOffsetY: 1,
	bgAngle: 0,
	bgWarp: 16,
	noiseSeed: 0,
	bgSpeed: 2,
	noiseScale: 0.5,
	bgSweep: 1,
	clipBackground: true,
	falloff: 3,
	contour: 0.5,
	strength: 0.3,
	dispersion: 0,
	convex: false,
	rimStrength: 2,
	borderStrength: 1,
	brightness: 1,
	contrast: 1,
	saturation: 1,
} as const;

export default function LogoCrystalDemo() {
	const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
	const [bgTextureSrc, setBgTextureSrc] = useState<string | undefined>(undefined);
	const [colorBack, setColorBack] = useState<string>(DEMO_DEFAULTS.colorBack);
	const [bgScale, setBgScale] = useState<number>(DEMO_DEFAULTS.bgScale);
	const [bgOffsetX, setBgOffsetX] = useState<number>(DEMO_DEFAULTS.bgOffsetX);
	const [bgOffsetY, setBgOffsetY] = useState<number>(DEMO_DEFAULTS.bgOffsetY);
	const [bgAngle, setBgAngle] = useState<number>(DEMO_DEFAULTS.bgAngle);
	const [bgWarp, setBgWarp] = useState<number>(DEMO_DEFAULTS.bgWarp);
	const [noiseSeed, setNoiseSeed] = useState<number>(DEMO_DEFAULTS.noiseSeed);
	const [bgSpeed, setBgSpeed] = useState<number>(DEMO_DEFAULTS.bgSpeed);
	const [noiseScale, setNoiseScale] = useState<number>(DEMO_DEFAULTS.noiseScale);
	const [bgSweep, setBgSweep] = useState<number>(DEMO_DEFAULTS.bgSweep);
	const [clipBackground, setClipBackground] = useState<boolean>(
		DEMO_DEFAULTS.clipBackground,
	);
	const [falloff, setFalloff] = useState<number>(DEMO_DEFAULTS.falloff);
	const [contour, setContour] = useState<number>(DEMO_DEFAULTS.contour);
	const [strength, setStrength] = useState<number>(DEMO_DEFAULTS.strength);
	const [dispersion, setDispersion] = useState<number>(DEMO_DEFAULTS.dispersion);
	const [convex, setConvex] = useState<boolean>(DEMO_DEFAULTS.convex);
	const [rimStrength, setRimStrength] = useState<number>(DEMO_DEFAULTS.rimStrength);
	const [borderStrength, setBorderStrength] = useState<number>(
		DEMO_DEFAULTS.borderStrength,
	);
	const [brightness, setBrightness] = useState<number>(DEMO_DEFAULTS.brightness);
	const [contrast, setContrast] = useState<number>(DEMO_DEFAULTS.contrast);
	const [saturation, setSaturation] = useState<number>(DEMO_DEFAULTS.saturation);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div className="mx-auto aspect-square w-full max-w-[25rem] overflow-hidden bg-black">
				<LogoCrystal
					imageSrc={imageSrc}
					bgTextureSrc={bgTextureSrc}
					colorBack={colorBack}
					bgScale={bgScale}
					bgOffsetX={bgOffsetX}
					bgOffsetY={bgOffsetY}
					bgAngle={bgAngle}
					bgWarp={bgWarp}
					noiseSeed={noiseSeed}
					bgSpeed={bgSpeed}
					noiseScale={noiseScale}
					bgSweep={bgSweep}
					clipBackground={clipBackground}
					falloff={falloff}
					contour={contour}
					strength={strength}
					dispersion={dispersion}
					convex={convex}
					rimStrength={rimStrength}
					borderStrength={borderStrength}
					brightness={brightness}
					contrast={contrast}
					saturation={saturation}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.image({ label: "Logo", value: imageSrc, onChange: setImageSrc }),
				dial.image({ label: "Image", value: bgTextureSrc, onChange: setBgTextureSrc }),
				dial.color({ label: "Background", value: colorBack, defaultValue: DEMO_DEFAULTS.colorBack, onChange: setColorBack }),
				dial.toggle({ label: "Clip background", checked: clipBackground, onChange: setClipBackground }),
				dial.slider({ label: "Scale", value: bgScale, defaultValue: DEMO_DEFAULTS.bgScale, min: 1, max: 5, step: 0.01, onChange: setBgScale }),
				dial.slider({ label: "Offset X", value: bgOffsetX, defaultValue: DEMO_DEFAULTS.bgOffsetX, min: -1, max: 1, step: 0.01, onChange: setBgOffsetX }),
				dial.slider({ label: "Offset Y", value: bgOffsetY, defaultValue: DEMO_DEFAULTS.bgOffsetY, min: -1, max: 1, step: 0.01, onChange: setBgOffsetY }),
				dial.slider({ label: "Angle", value: bgAngle, defaultValue: DEMO_DEFAULTS.bgAngle, min: 0, max: 360, step: 1, onChange: setBgAngle }),
				dial.folder("Distort", [
					dial.slider({ label: "Amount", value: bgWarp, defaultValue: DEMO_DEFAULTS.bgWarp, min: 0, max: 20, step: 0.5, onChange: setBgWarp }),
					dial.slider({ label: "Seed", value: noiseSeed, defaultValue: DEMO_DEFAULTS.noiseSeed, min: 0, max: 100, step: 1, onChange: setNoiseSeed }),
					dial.slider({ label: "Speed", value: bgSpeed, defaultValue: DEMO_DEFAULTS.bgSpeed, min: 0, max: 3, step: 0.1, onChange: setBgSpeed }),
					dial.slider({ label: "Scale", value: noiseScale, defaultValue: DEMO_DEFAULTS.noiseScale, min: 0.5, max: 12, step: 0.1, onChange: setNoiseScale }),
					dial.slider({ label: "Sweep", value: bgSweep, defaultValue: DEMO_DEFAULTS.bgSweep, min: -1, max: 1, step: 0.1, onChange: setBgSweep }),
				]),
				dial.folder("Glass", [
					dial.slider({ label: "Bevel", value: falloff, defaultValue: DEMO_DEFAULTS.falloff, min: 0, max: 20, step: 0.1, onChange: setFalloff }),
					dial.slider({ label: "Contour", value: contour, defaultValue: DEMO_DEFAULTS.contour, min: 0, max: 1, step: 0.01, onChange: setContour }),
					dial.slider({ label: "Refraction", value: strength, defaultValue: DEMO_DEFAULTS.strength, min: 0, max: 8, step: 0.01, onChange: setStrength }),
					dial.slider({ label: "Dispersion", value: dispersion, defaultValue: DEMO_DEFAULTS.dispersion, min: 0, max: 1, step: 0.01, onChange: setDispersion }),
					dial.toggle({ label: "Convex", checked: convex, onChange: setConvex }),
					dial.slider({ label: "Rim", value: rimStrength, defaultValue: DEMO_DEFAULTS.rimStrength, min: 0, max: 4, step: 0.01, onChange: setRimStrength }),
					dial.slider({ label: "Outline", value: borderStrength, defaultValue: DEMO_DEFAULTS.borderStrength, min: 0, max: 1, step: 0.01, onChange: setBorderStrength }),
				]),
				dial.folder("Filters", [
					dial.slider({ label: "Brightness", value: brightness, defaultValue: DEMO_DEFAULTS.brightness, min: 0.5, max: 2, step: 0.01, onChange: setBrightness }),
					dial.slider({ label: "Contrast", value: contrast, defaultValue: DEMO_DEFAULTS.contrast, min: 0, max: 3, step: 0.01, onChange: setContrast }),
					dial.slider({ label: "Saturation", value: saturation, defaultValue: DEMO_DEFAULTS.saturation, min: 0, max: 3, step: 0.01, onChange: setSaturation }),
				]),
			]} />
		</div>
	);
}
