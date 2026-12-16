"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { token } from "@/lib/tokens";

import LogoGlass, { DEFAULT_LOGO_GLASS_IMAGE_SRC } from "./shaders/logo-glass";

type MotionModeOption = "free" | "melt";

const DEFAULT_BACKGROUND = "#000000";
const DEFAULT_COLOR_LOW = "#000000";
const DEFAULT_TINT = "#C9C9C9";
const DEFAULT_HIGHLIGHT = "#FFFFFF";
const DEFAULT_SHADOW = "#333333";
const DEFAULT_SEED = 55;
const DEFAULT_SPEED = 1.15;
const DEFAULT_SCALE = 0.19;
const DEFAULT_DIRECTION = 0;
const DEFAULT_OCTAVES = 3;
const DEFAULT_PERSISTENCE = 0.6;
const DEFAULT_LACUNARITY = 1.4;
const DEFAULT_WARP_DEPTH = 2;
const DEFAULT_WARP = 0.5;
const DEFAULT_IOR = 0.5;
const DEFAULT_DISPERSION = 0;
const DEFAULT_CONTOUR = 0.05;
const DEFAULT_BEVEL = 0;
const DEFAULT_SHAPE_CONTOUR = 0.7;
const DEFAULT_BEND = 0.65;
const DEFAULT_NOISE = 0;
const DEFAULT_LIGHTS = 0.7;
const DEFAULT_DETAILS = 6;
const DEFAULT_ANGLE = 200;
const DEFAULT_AMBIENT = 0;
const DEFAULT_BRIGHTNESS = 0.8;
const DEFAULT_CONTRAST = 2.8;
const DEFAULT_SATURATION = 1;

function resolveMotionModeValue(option: MotionModeOption): 0 | 1 {
	return option === "melt" ? 1 : 0;
}

export default function LogoGlassDemo() {
	const [imageSrc, setImageSrc] = useState<string | undefined>(DEFAULT_LOGO_GLASS_IMAGE_SRC);
	const [colorBack, setColorBack] = useState(DEFAULT_BACKGROUND);
	const [colorA, setColorA] = useState(DEFAULT_COLOR_LOW);
	const [colorB, setColorB] = useState(DEFAULT_TINT);
	const [colorHighlight, setColorHighlight] = useState(DEFAULT_HIGHLIGHT);
	const [colorShadow, setColorShadow] = useState(DEFAULT_SHADOW);
	const [seed, setSeed] = useState(DEFAULT_SEED);
	const [speed, setSpeed] = useState(DEFAULT_SPEED);
	const [scale, setScale] = useState(DEFAULT_SCALE);
	const [motionMode, setMotionMode] = useState<MotionModeOption>("free");
	const [direction, setDirection] = useState(DEFAULT_DIRECTION);
	const [octaves, setOctaves] = useState(DEFAULT_OCTAVES);
	const [persistence, setPersistence] = useState(DEFAULT_PERSISTENCE);
	const [lacunarity, setLacunarity] = useState(DEFAULT_LACUNARITY);
	const [warpDepth, setWarpDepth] = useState(DEFAULT_WARP_DEPTH);
	const [warp, setWarp] = useState(DEFAULT_WARP);
	const [ior, setIor] = useState(DEFAULT_IOR);
	const [dispersion, setDispersion] = useState(DEFAULT_DISPERSION);
	const [contour, setContour] = useState(DEFAULT_CONTOUR);
	const [falloff, setFalloff] = useState(DEFAULT_BEVEL);
	const [shapeContour, setShapeContour] = useState(DEFAULT_SHAPE_CONTOUR);
	const [bend, setBend] = useState(DEFAULT_BEND);
	const [noise, setNoise] = useState(DEFAULT_NOISE);
	const [bumpStrength, setBumpStrength] = useState(DEFAULT_LIGHTS);
	const [bumpDist, setBumpDist] = useState(DEFAULT_DETAILS);
	const [lightAngle, setLightAngle] = useState(DEFAULT_ANGLE);
	const [ambient, setAmbient] = useState(DEFAULT_AMBIENT);
	const [brightness, setBrightness] = useState(DEFAULT_BRIGHTNESS);
	const [contrast, setContrast] = useState(DEFAULT_CONTRAST);
	const [saturation, setSaturation] = useState(DEFAULT_SATURATION);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="mx-auto aspect-square w-full max-w-[25rem] overflow-hidden bg-black"
			>
				<LogoGlass
					className="h-full w-full"
					imageSrc={imageSrc}
					colorBack={colorBack}
					colorA={colorA}
					colorB={colorB}
					colorHighlight={colorHighlight}
					colorShadow={colorShadow}
					seed={seed}
					speed={speed}
					scale={scale}
					motionMode={resolveMotionModeValue(motionMode)}
					direction={direction}
					octaves={octaves}
					persistence={persistence}
					lacunarity={lacunarity}
					warpDepth={warpDepth}
					warp={warp}
					ior={ior}
					dispersion={dispersion}
					contour={contour}
					falloff={falloff}
					shapeContour={shapeContour}
					bend={bend}
					noise={noise}
					bumpStrength={bumpStrength}
					bumpDist={bumpDist}
					lightAngle={lightAngle}
					ambient={ambient}
					brightness={brightness}
					contrast={contrast}
					saturation={saturation}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[
				dial.image({ label: "Image", value: imageSrc, onChange: setImageSrc }),
				dial.color({ label: "Background", value: colorBack, defaultValue: DEFAULT_BACKGROUND, onChange: setColorBack }),
				dial.color({ label: "Color Low", value: colorA, defaultValue: DEFAULT_COLOR_LOW, onChange: setColorA }),
				dial.color({ label: "Tint", value: colorB, defaultValue: DEFAULT_TINT, onChange: setColorB }),
				dial.color({ label: "Highlight", value: colorHighlight, defaultValue: DEFAULT_HIGHLIGHT, onChange: setColorHighlight }),
				dial.color({ label: "Shadow", value: colorShadow, defaultValue: DEFAULT_SHADOW, onChange: setColorShadow }),
				dial.slider({ label: "Seed", value: seed, defaultValue: DEFAULT_SEED, min: 0, max: 100, step: 1, onChange: setSeed }),
				dial.slider({ label: "Speed", value: speed, defaultValue: DEFAULT_SPEED, min: 0, max: 2, step: 0.01, onChange: setSpeed }),
				dial.slider({ label: "Scale", value: scale, defaultValue: DEFAULT_SCALE, min: 0.1, max: 1, step: 0.01, onChange: setScale }),
				dial.select({ label: "Motion", value: motionMode, options: [
						{ value: "free", label: "Free" },
						{ value: "melt", label: "Melt" },
					], onChange: setMotionMode }),
				dial.slider({ label: "Direction", value: direction, defaultValue: DEFAULT_DIRECTION, min: 0, max: 360, step: 1, onChange: setDirection }),
				dial.slider({ label: "Octaves", value: octaves, defaultValue: DEFAULT_OCTAVES, min: 1, max: 6, step: 1, onChange: setOctaves }),
				dial.slider({ label: "Persistence", value: persistence, defaultValue: DEFAULT_PERSISTENCE, min: 0, max: 1, step: 0.01, onChange: setPersistence }),
				dial.slider({ label: "Lacunarity", value: lacunarity, defaultValue: DEFAULT_LACUNARITY, min: 1.2, max: 3, step: 0.1, onChange: setLacunarity }),
				dial.slider({ label: "Warp Depth", value: warpDepth, defaultValue: DEFAULT_WARP_DEPTH, min: 1, max: 2, step: 1, onChange: setWarpDepth }),
				dial.folder("Glass", [
					dial.slider({ label: "Lens Warp", value: warp, defaultValue: DEFAULT_WARP, min: 0, max: 1, step: 0.01, onChange: setWarp }),
					dial.slider({ label: "IOR", value: ior, defaultValue: DEFAULT_IOR, min: 0, max: 1, step: 0.01, onChange: setIor }),
					dial.slider({ label: "Dispersion", value: dispersion, defaultValue: DEFAULT_DISPERSION, min: 0, max: 2, step: 0.01, onChange: setDispersion }),
					dial.slider({ label: "Contour", value: contour, defaultValue: DEFAULT_CONTOUR, min: 0, max: 1, step: 0.01, onChange: setContour }),
					dial.slider({ label: "Bevel", value: falloff, defaultValue: DEFAULT_BEVEL, min: 0, max: 20, step: 0.01, onChange: setFalloff }),
					dial.slider({ label: "Shape Contour", value: shapeContour, defaultValue: DEFAULT_SHAPE_CONTOUR, min: 0, max: 1, step: 0.01, onChange: setShapeContour }),
					dial.slider({ label: "Bend", value: bend, defaultValue: DEFAULT_BEND, min: 0, max: 1, step: 0.01, onChange: setBend }),
					dial.slider({ label: "Noise", value: noise, defaultValue: DEFAULT_NOISE, min: 0, max: 0.5, step: 0.01, onChange: setNoise }),
				]),
				dial.folder("Lighting", [
					dial.slider({ label: "Lights", value: bumpStrength, defaultValue: DEFAULT_LIGHTS, min: 0, max: 1, step: 0.01, onChange: setBumpStrength }),
					dial.slider({ label: "Details", value: bumpDist, defaultValue: DEFAULT_DETAILS, min: 0.5, max: 20, step: 0.1, onChange: setBumpDist }),
					dial.slider({ label: "Angle", value: lightAngle, defaultValue: DEFAULT_ANGLE, min: 0, max: 360, step: 1, onChange: setLightAngle }),
				]),
				dial.folder("Filters", [
					dial.slider({ label: "Ambient", value: ambient, defaultValue: DEFAULT_AMBIENT, min: 0, max: 0.2, step: 0.01, onChange: setAmbient }),
					dial.slider({ label: "Brightness", value: brightness, defaultValue: DEFAULT_BRIGHTNESS, min: 0.1, max: 2, step: 0.01, onChange: setBrightness }),
					dial.slider({ label: "Contrast", value: contrast, defaultValue: DEFAULT_CONTRAST, min: 0.5, max: 4, step: 0.01, onChange: setContrast }),
					dial.slider({ label: "Saturation", value: saturation, defaultValue: DEFAULT_SATURATION, min: 0, max: 4, step: 0.01, onChange: setSaturation }),
				]),
			]} />
		</div>
	);
}
