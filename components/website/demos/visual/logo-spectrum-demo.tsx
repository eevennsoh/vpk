"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import LogoSpectrum, {
	LOGO_SPECTRUM_DEFAULT_BACKGROUND,
	LOGO_SPECTRUM_DEFAULT_BASE_COLOR,
} from "./shaders/logo-spectrum";

const DEMO_DEFAULTS = {
	colorBack: LOGO_SPECTRUM_DEFAULT_BACKGROUND,
	baseColor: LOGO_SPECTRUM_DEFAULT_BASE_COLOR,
	speed: 0.3,
	offset: 0.21,
	angle: 225,
	sweepSpeed: 0,
	glow: 0.7,
	bend: 0.34,
	edge: 1,
	contour: 1,
	density: 0.08,
	viscosity: 0.5,
	deflection: 3,
	distort: false,
	noiseAmount: 0.5,
	distortSpeed: 1,
	noiseScale: 1.5,
	dispersion: 0,
	lineFade: 0,
	grain: 0,
	ambient: 0,
	saturation: 1.2,
	exposure: 1.4,
} as const;

export default function LogoSpectrumDemo() {
	const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
	const [colorBack, setColorBack] = useState<string>(DEMO_DEFAULTS.colorBack);
	const [baseColor, setBaseColor] = useState<string>(DEMO_DEFAULTS.baseColor);
	const [speed, setSpeed] = useState<number>(DEMO_DEFAULTS.speed);
	const [offset, setOffset] = useState<number>(DEMO_DEFAULTS.offset);
	const [angle, setAngle] = useState<number>(DEMO_DEFAULTS.angle);
	const [sweepSpeed, setSweepSpeed] = useState<number>(DEMO_DEFAULTS.sweepSpeed);
	const [glow, setGlow] = useState<number>(DEMO_DEFAULTS.glow);
	const [bend, setBend] = useState<number>(DEMO_DEFAULTS.bend);
	const [edge, setEdge] = useState<number>(DEMO_DEFAULTS.edge);
	const [contour, setContour] = useState<number>(DEMO_DEFAULTS.contour);
	const [density, setDensity] = useState<number>(DEMO_DEFAULTS.density);
	const [viscosity, setViscosity] = useState<number>(DEMO_DEFAULTS.viscosity);
	const [deflection, setDeflection] = useState<number>(DEMO_DEFAULTS.deflection);
	const [distort, setDistort] = useState<boolean>(DEMO_DEFAULTS.distort);
	const [noiseAmount, setNoiseAmount] = useState<number>(DEMO_DEFAULTS.noiseAmount);
	const [distortSpeed, setDistortSpeed] = useState<number>(DEMO_DEFAULTS.distortSpeed);
	const [noiseScale, setNoiseScale] = useState<number>(DEMO_DEFAULTS.noiseScale);
	const [dispersion, setDispersion] = useState<number>(DEMO_DEFAULTS.dispersion);
	const [lineFade, setLineFade] = useState<number>(DEMO_DEFAULTS.lineFade);
	const [grain, setGrain] = useState<number>(DEMO_DEFAULTS.grain);
	const [ambient, setAmbient] = useState<number>(DEMO_DEFAULTS.ambient);
	const [saturation, setSaturation] = useState<number>(DEMO_DEFAULTS.saturation);
	const [exposure, setExposure] = useState<number>(DEMO_DEFAULTS.exposure);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div className="mx-auto aspect-square w-full max-w-[25rem] overflow-hidden bg-black">
				<LogoSpectrum
					imageSrc={imageSrc}
					colorBack={colorBack}
					baseColor={baseColor}
					speed={speed}
					offset={offset}
					angle={angle}
					sweepSpeed={sweepSpeed}
					glow={glow}
					bend={bend}
					edge={edge}
					contour={contour}
					density={density}
					viscosity={viscosity}
					deflection={deflection}
					distort={distort}
					noiseAmount={noiseAmount}
					distortSpeed={distortSpeed}
					noiseScale={noiseScale}
					dispersion={dispersion}
					lineFade={lineFade}
					grain={grain}
					ambient={ambient}
					saturation={saturation}
					exposure={exposure}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.image({ label: "Image", value: imageSrc, onChange: setImageSrc }),
				dial.color({ label: "Background", value: colorBack, defaultValue: DEMO_DEFAULTS.colorBack, onChange: setColorBack }),
				dial.color({ label: "Surface", value: baseColor, defaultValue: DEMO_DEFAULTS.baseColor, onChange: setBaseColor }),
				dial.slider({ label: "Speed", value: speed, defaultValue: DEMO_DEFAULTS.speed, min: 0, max: 2, step: 0.1, onChange: setSpeed }),
				dial.slider({ label: "Offset", value: offset, defaultValue: DEMO_DEFAULTS.offset, min: 0, max: 1, step: 0.01, onChange: setOffset }),
				dial.slider({ label: "Angle", value: angle, defaultValue: DEMO_DEFAULTS.angle, min: 0, max: 360, step: 1, onChange: setAngle }),
				dial.slider({ label: "Sweep", value: sweepSpeed, defaultValue: DEMO_DEFAULTS.sweepSpeed, min: -1, max: 1, step: 0.1, onChange: setSweepSpeed }),
				dial.slider({ label: "Glow", value: glow, defaultValue: DEMO_DEFAULTS.glow, min: 0, max: 2, step: 0.01, onChange: setGlow }),
				dial.slider({ label: "Density", value: density, defaultValue: DEMO_DEFAULTS.density, min: 0.01, max: 0.2, step: 0.01, onChange: setDensity }),
				dial.slider({ label: "Viscosity", value: viscosity, defaultValue: DEMO_DEFAULTS.viscosity, min: 0, max: 2, step: 0.01, onChange: setViscosity }),
				dial.slider({ label: "Deflection", value: deflection, defaultValue: DEMO_DEFAULTS.deflection, min: 0, max: 3, step: 0.05, onChange: setDeflection }),
				dial.folder("Shape", [
					dial.slider({ label: "Bevel", value: bend, defaultValue: DEMO_DEFAULTS.bend, min: 0, max: 1, step: 0.01, onChange: setBend }),
					dial.slider({ label: "Edge", value: edge, defaultValue: DEMO_DEFAULTS.edge, min: 0, max: 1, step: 0.01, onChange: setEdge }),
					dial.slider({ label: "Contour", value: contour, defaultValue: DEMO_DEFAULTS.contour, min: 0, max: 3, step: 0.01, onChange: setContour }),
				]),
				dial.folder("Distort", [
					dial.toggle({ label: "Enable distort", checked: distort, onChange: setDistort }),
					dial.slider({ label: "Amount", value: noiseAmount, defaultValue: DEMO_DEFAULTS.noiseAmount, min: 0, max: 4, step: 0.1, onChange: setNoiseAmount }),
					dial.slider({ label: "Speed", value: distortSpeed, defaultValue: DEMO_DEFAULTS.distortSpeed, min: 0, max: 2, step: 0.1, onChange: setDistortSpeed }),
					dial.slider({ label: "Scale", value: noiseScale, defaultValue: DEMO_DEFAULTS.noiseScale, min: 0.1, max: 8, step: 0.1, onChange: setNoiseScale }),
					dial.slider({ label: "Ephemeral", value: dispersion, defaultValue: DEMO_DEFAULTS.dispersion, min: 0, max: 1, step: 0.01, onChange: setDispersion }),
				]),
				dial.folder("Filters", [
					dial.slider({ label: "Line fade", value: lineFade, defaultValue: DEMO_DEFAULTS.lineFade, min: 0, max: 1, step: 0.01, onChange: setLineFade }),
					dial.slider({ label: "Grain", value: grain, defaultValue: DEMO_DEFAULTS.grain, min: 0, max: 1, step: 0.01, onChange: setGrain }),
					dial.slider({ label: "Ambient", value: ambient, defaultValue: DEMO_DEFAULTS.ambient, min: 0, max: 0.2, step: 0.01, onChange: setAmbient }),
					dial.slider({ label: "Saturation", value: saturation, defaultValue: DEMO_DEFAULTS.saturation, min: 0, max: 3, step: 0.01, onChange: setSaturation }),
					dial.slider({ label: "Exposure", value: exposure, defaultValue: DEMO_DEFAULTS.exposure, min: 0.2, max: 4, step: 0.05, onChange: setExposure }),
				]),
			]} />
		</div>
	);
}
