"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { token } from "@/lib/tokens";

import LiquidGlass, {
	type LiquidGlassPointerInput,
	type LiquidGlassProps,
} from "./shaders/liquid-glass";
import {
	LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS,
	LiquidGlassButton,
} from "./shaders/liquid-glass-button";
import WaveGradient from "./shaders/wave-gradient";

const StableBackground = memo(function StableBackground() {
	return <WaveGradient className="absolute inset-0 h-full w-full" />;
});

const DEFAULT_WIDTH = 300;
const DEFAULT_HEIGHT = 190;
const DEFAULT_BORDER_RADIUS = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.borderRadius;
const DEFAULT_BORDER_WIDTH = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.borderWidth;
const DEFAULT_BRIGHTNESS = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.brightness;
const DEFAULT_OPACITY = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.opacity;
const DEFAULT_BLUR = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.blur;
const DEFAULT_DISPLACE = 5;
const DEFAULT_BG_OPACITY = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.backgroundOpacity;
const DEFAULT_SATURATION = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.saturation;
const DEFAULT_DISTORTION_SCALE = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.distortionScale;
const DEFAULT_DISPERSION = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.dispersion;
const DEFAULT_RED_OFFSET = 0;
const DEFAULT_GREEN_OFFSET = 0;
const DEFAULT_BLUE_OFFSET = 0;
const DEFAULT_BORDER_OPACITY = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.borderOpacity;
const DEFAULT_POINTER_LAYERS = true;
const DEFAULT_POINTER_CONTAINER_TRACKING = true;
const DEFAULT_POINTER_ACTIVATION_RADIUS = 180;
const DEFAULT_POINTER_SMOOTHING = 0.2;
const DEFAULT_BUTTON_ELASTICITY = 0.35;
const DEFAULT_BUTTON_MAGNET_DISTANCE = 10;
const DEFAULT_BUTTON_HOVER_AREA = 24;
const DEFAULT_BUTTON_PRESS_SCALE = 0.92;
const SHARED_GLASS_BORDER_COLOR = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.borderColor;
const SHARED_GLASS_DROP_SHADOW = LIQUID_GLASS_BUTTON_DEFAULT_GLASS_PROPS.dropShadow;

type DragTarget = "surface" | "button";

interface DragPosition {
	x: number;
	y: number;
}

interface DragState extends DragPosition {
	target: DragTarget;
	startX: number;
	startY: number;
}

export default function LiquidGlassDemo() {
	const [width, setWidth] = useState(DEFAULT_WIDTH);
	const [height, setHeight] = useState(DEFAULT_HEIGHT);
	const [borderRadius, setBorderRadius] = useState(DEFAULT_BORDER_RADIUS);
	const [borderWidth, setBorderWidth] = useState(DEFAULT_BORDER_WIDTH);
	const [brightness, setBrightness] = useState(DEFAULT_BRIGHTNESS);
	const [opacity, setOpacity] = useState(DEFAULT_OPACITY);
	const [blur, setBlur] = useState(DEFAULT_BLUR);
	const [displace, setDisplace] = useState(DEFAULT_DISPLACE);
	const [backgroundOpacity, setBackgroundOpacity] = useState(DEFAULT_BG_OPACITY);
	const [saturation, setSaturation] = useState(DEFAULT_SATURATION);
	const [distortionScale, setDistortionScale] = useState(DEFAULT_DISTORTION_SCALE);
	const [dispersion, setDispersion] = useState(DEFAULT_DISPERSION);
	const [redOffset, setRedOffset] = useState(DEFAULT_RED_OFFSET);
	const [greenOffset, setGreenOffset] = useState(DEFAULT_GREEN_OFFSET);
	const [blueOffset, setBlueOffset] = useState(DEFAULT_BLUE_OFFSET);
	const [borderOpacity, setBorderOpacity] = useState(DEFAULT_BORDER_OPACITY);
	const [pointerLayers, setPointerLayers] = useState(DEFAULT_POINTER_LAYERS);
	const [pointerContainerTracking, setPointerContainerTracking] = useState(
		DEFAULT_POINTER_CONTAINER_TRACKING,
	);
	const [pointerActivationRadius, setPointerActivationRadius] = useState(
		DEFAULT_POINTER_ACTIVATION_RADIUS,
	);
	const [pointerSmoothing, setPointerSmoothing] = useState(DEFAULT_POINTER_SMOOTHING);
	const [buttonElasticity, setButtonElasticity] = useState(DEFAULT_BUTTON_ELASTICITY);
	const [buttonMagnetDistance, setButtonMagnetDistance] = useState(
		DEFAULT_BUTTON_MAGNET_DISTANCE,
	);
	const [buttonHoverArea, setButtonHoverArea] = useState(DEFAULT_BUTTON_HOVER_AREA);
	const [buttonPressScale, setButtonPressScale] = useState(DEFAULT_BUTTON_PRESS_SCALE);
	const [surfacePosition, setSurfacePosition] = useState<DragPosition>({
		x: -90,
		y: 0,
	});
	const [buttonPosition, setButtonPosition] = useState<DragPosition>({
		x: 190,
		y: 0,
	});
	const [surfacePointerInput, setSurfacePointerInput] =
		useState<LiquidGlassPointerInput | null>(null);
	const [buttonPointerInput, setButtonPointerInput] =
		useState<LiquidGlassPointerInput | null>(null);

	const previewRef = useRef<HTMLDivElement>(null);
	const surfaceRef = useRef<HTMLDivElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const dragRef = useRef<DragState | null>(null);
	const lastClientPointerRef = useRef<DragPosition | null>(null);
	const resolvedPointerActivationRadius = pointerContainerTracking
		? Number.POSITIVE_INFINITY
		: pointerActivationRadius;

	const getGlassPointerInput = useCallback((
		localElement: HTMLElement | null,
		clientX: number,
		clientY: number,
	): LiquidGlassPointerInput | null => {
		if (pointerContainerTracking) {
			const viewportWidth = window.innerWidth;
			const viewportHeight = window.innerHeight;
			return {
				kind: "client",
				x: clientX,
				y: clientY,
				active:
					clientX >= 0 &&
					clientX <= viewportWidth &&
					clientY >= 0 &&
					clientY <= viewportHeight,
			};
		}
		const activeElement = localElement;
		if (!activeElement) return null;
		const rect = activeElement.getBoundingClientRect();
		return {
			kind: "client",
			x: clientX,
			y: clientY,
			active:
				clientX >= rect.left &&
				clientX <= rect.right &&
				clientY >= rect.top &&
				clientY <= rect.bottom,
		};
	}, [pointerContainerTracking]);

	const startDrag = useCallback((
		target: DragTarget,
		event: React.PointerEvent<HTMLElement>,
	) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		const origin = target === "surface" ? surfacePosition : buttonPosition;
		dragRef.current = {
			target,
			startX: event.clientX,
			startY: event.clientY,
			x: origin.x,
			y: origin.y,
		};
	}, [buttonPosition, surfacePosition]);

	const moveDrag = useCallback((event: React.PointerEvent<HTMLElement>) => {
		const drag = dragRef.current;
		if (!drag) return;
		const nextPosition = {
			x: drag.x + event.clientX - drag.startX,
			y: drag.y + event.clientY - drag.startY,
		};
		if (drag.target === "surface") {
			setSurfacePosition(nextPosition);
		} else {
			setButtonPosition(nextPosition);
		}
	}, []);

	const stopDrag = useCallback(() => {
		dragRef.current = null;
	}, []);

	const handlePointerLayersChange = useCallback((nextPointerLayers: boolean) => {
		setPointerLayers(nextPointerLayers);
		if (!nextPointerLayers) {
			setPointerContainerTracking(false);
		}
	}, []);

	useEffect(() => {
		const deactivateGlassPointers = () => {
			const previous = lastClientPointerRef.current;
			const inactivePointerInput = previous
				? {
						kind: "client" as const,
						x: previous.x,
						y: previous.y,
						active: false,
					}
				: null;
			setSurfacePointerInput(inactivePointerInput);
			setButtonPointerInput(inactivePointerInput);
		};
		const handlePointerMove = (event: PointerEvent) => {
			lastClientPointerRef.current = {
				x: event.clientX,
				y: event.clientY,
			};
			if (pointerLayers) {
				setSurfacePointerInput(
					getGlassPointerInput(surfaceRef.current, event.clientX, event.clientY),
				);
				setButtonPointerInput(
					getGlassPointerInput(buttonRef.current, event.clientX, event.clientY),
				);
			}
		};

		window.addEventListener("pointermove", handlePointerMove, { passive: true });
		window.addEventListener("pointercancel", deactivateGlassPointers);
		window.addEventListener("blur", deactivateGlassPointers);
		return () => {
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointercancel", deactivateGlassPointers);
			window.removeEventListener("blur", deactivateGlassPointers);
		};
	}, [getGlassPointerInput, pointerLayers]);

	useEffect(() => {
		if (!pointerLayers) {
			setSurfacePointerInput(null);
			setButtonPointerInput(null);
			return;
		}
		const lastClientPointer = lastClientPointerRef.current;
		setSurfacePointerInput(
			lastClientPointer
				? getGlassPointerInput(
						surfaceRef.current,
						lastClientPointer.x,
						lastClientPointer.y,
					)
				: null,
		);
		setButtonPointerInput(
			lastClientPointer
				? getGlassPointerInput(
						buttonRef.current,
						lastClientPointer.x,
						lastClientPointer.y,
					)
				: null,
		);
	}, [getGlassPointerInput, pointerLayers]);

	const sharedGlassVisualProps = useMemo<Partial<LiquidGlassProps>>(
		() => ({
			borderWidth,
			brightness,
			opacity,
			blur,
			displace,
			backgroundOpacity,
			saturation,
			distortionScale,
			dispersion,
			redOffset,
			greenOffset,
			blueOffset,
			xChannel: "R",
			yChannel: "G",
			borderColor: SHARED_GLASS_BORDER_COLOR,
			borderOpacity,
			dropShadow: SHARED_GLASS_DROP_SHADOW,
		}),
		[backgroundOpacity, blueOffset, blur, borderOpacity, borderWidth, brightness, displace, dispersion, distortionScale, greenOffset, opacity, redOffset, saturation],
	);
	const buttonGlassProps = useMemo<Partial<LiquidGlassProps>>(
		() => ({
			...sharedGlassVisualProps,
			borderRadius,
			pointerInput: pointerLayers ? buttonPointerInput : null,
			pointerActivationRadius: resolvedPointerActivationRadius,
			pointerLayers,
			pointerSmoothing,
		}),
		[borderRadius, buttonPointerInput, pointerLayers, pointerSmoothing, resolvedPointerActivationRadius, sharedGlassVisualProps],
	);

	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="relative overflow-hidden border border-border"
				style={{
					borderRadius: 28,
					backgroundColor: token("elevation.surface"),
				}}
			>
				<div
					ref={previewRef}
					className="relative flex w-full items-center justify-center overflow-hidden px-6 py-8"
					style={{
						minHeight: 420,
						height: "min(72vh, 560px)",
					}}
				>
					<div className="absolute inset-0 flex items-center justify-center">
						<div className="relative h-3/4 w-3/4 overflow-hidden rounded-2xl">
							<StableBackground />
						</div>
					</div>
					<div
						ref={surfaceRef}
						className="absolute z-10 cursor-grab select-none active:cursor-grabbing"
						style={{
							left: `calc(50% - ${width / 2}px + ${surfacePosition.x}px)`,
							top: `calc(50% - ${height / 2}px + ${surfacePosition.y}px)`,
							touchAction: "none",
						}}
						onPointerDown={(event) => startDrag("surface", event)}
						onPointerMove={moveDrag}
						onPointerUp={stopDrag}
						onPointerCancel={stopDrag}
					>
						<LiquidGlass
							{...sharedGlassVisualProps}
							width={width}
							height={height}
							borderRadius={borderRadius}
							pointerLayers={pointerLayers}
							pointerInput={pointerLayers ? surfacePointerInput : null}
							pointerActivationRadius={resolvedPointerActivationRadius}
							pointerSmoothing={pointerSmoothing}
						/>
					</div>
					<div
						className="absolute z-20 w-max cursor-grab select-none active:cursor-grabbing"
						style={{
							left: `calc(50% + ${buttonPosition.x}px)`,
							top: `calc(50% + ${buttonPosition.y}px)`,
							transform: "translate(-50%, -50%)",
							touchAction: "none",
						}}
					>
						<LiquidGlassButton
							ref={buttonRef}
							aria-label="Interactive glass button"
							elasticity={buttonElasticity}
							magnetDistance={buttonMagnetDistance}
							hoverArea={buttonHoverArea}
							pressScale={buttonPressScale}
							className="w-28"
							glassProps={buttonGlassProps}
							onPointerDown={(event) => startDrag("button", event)}
							onPointerMove={moveDrag}
							onPointerUp={stopDrag}
							onPointerCancel={stopDrag}
						/>
					</div>
				</div>
			</div>

			<ControlledDialKit title={"Glass controls"} dials={[
				dial.slider({ label: "Width", value: width, defaultValue: DEFAULT_WIDTH, min: 80, max: 400, step: 1, onChange: setWidth }),
				dial.slider({ label: "Height", value: height, defaultValue: DEFAULT_HEIGHT, min: 80, max: 600, step: 1, onChange: setHeight }),
				dial.slider({ label: "Radius", value: borderRadius, defaultValue: DEFAULT_BORDER_RADIUS, min: 0, max: 9999, step: 1, onChange: setBorderRadius }),
				dial.slider({ label: "Distortion scale", value: distortionScale, defaultValue: DEFAULT_DISTORTION_SCALE, min: -360, max: 360, step: 1, onChange: setDistortionScale }),
				dial.slider({ label: "Dispersion", value: dispersion, defaultValue: DEFAULT_DISPERSION, min: 0, max: 100, step: 1, onChange: setDispersion }),
				dial.slider({ label: "Red offset", value: redOffset, defaultValue: DEFAULT_RED_OFFSET, min: -50, max: 50, step: 1, onChange: setRedOffset }),
				dial.slider({ label: "Green offset", value: greenOffset, defaultValue: DEFAULT_GREEN_OFFSET, min: -50, max: 50, step: 1, onChange: setGreenOffset }),
				dial.slider({ label: "Blue offset", value: blueOffset, defaultValue: DEFAULT_BLUE_OFFSET, min: -50, max: 50, step: 1, onChange: setBlueOffset }),
				dial.slider({ label: "Border width", value: borderWidth, defaultValue: DEFAULT_BORDER_WIDTH, min: 0, max: 0.5, step: 0.01, onChange: setBorderWidth }),
				dial.slider({ label: "Brightness", value: brightness, defaultValue: DEFAULT_BRIGHTNESS, min: 0, max: 100, step: 1, onChange: setBrightness }),
				dial.slider({ label: "Opacity", value: opacity, defaultValue: DEFAULT_OPACITY, min: 0, max: 1, step: 0.01, onChange: setOpacity }),
				dial.slider({ label: "Blur", value: blur, defaultValue: DEFAULT_BLUR, min: 0, max: 30, step: 0.1, onChange: setBlur }),
				dial.slider({ label: "Displace", value: displace, defaultValue: DEFAULT_DISPLACE, min: 0, max: 100, step: 0.1, onChange: setDisplace }),
				dial.slider({ label: "Frost", value: backgroundOpacity, defaultValue: DEFAULT_BG_OPACITY, min: 0, max: 1, step: 0.01, onChange: setBackgroundOpacity }),
				dial.slider({ label: "Saturation", value: saturation, defaultValue: DEFAULT_SATURATION, min: 0, max: 3, step: 0.1, onChange: setSaturation }),
				dial.slider({ label: "Border opacity", value: borderOpacity, defaultValue: DEFAULT_BORDER_OPACITY, min: 0, max: 1, step: 0.01, onChange: setBorderOpacity }),
				dial.folder("Pointer layers", [
					dial.toggle({ label: "Advanced edge layer", checked: pointerLayers, onChange: handlePointerLayersChange }),
					dial.toggle({ label: "Stage tracking", checked: pointerLayers && pointerContainerTracking, disabled: !pointerLayers, onChange: setPointerContainerTracking }),
					dial.slider({ label: "Pointer radius", value: pointerActivationRadius, defaultValue: DEFAULT_POINTER_ACTIVATION_RADIUS, min: 0, max: 360, step: 1, disabled: pointerContainerTracking, onChange: setPointerActivationRadius }),
					dial.slider({ label: "Pointer smoothing", value: pointerSmoothing, defaultValue: DEFAULT_POINTER_SMOOTHING, min: 0.01, max: 1, step: 0.01, onChange: setPointerSmoothing }),
				]),
				dial.folder("Button controls", [
					dial.slider({ label: "Elasticity", value: buttonElasticity, defaultValue: DEFAULT_BUTTON_ELASTICITY, min: 0, max: 1, step: 0.01, onChange: setButtonElasticity }),
					dial.slider({ label: "Magnet distance", value: buttonMagnetDistance, defaultValue: DEFAULT_BUTTON_MAGNET_DISTANCE, min: 0, max: 40, step: 1, onChange: setButtonMagnetDistance }),
					dial.slider({ label: "Hover area", value: buttonHoverArea, defaultValue: DEFAULT_BUTTON_HOVER_AREA, min: 0, max: 96, step: 1, onChange: setButtonHoverArea }),
					dial.slider({ label: "Press scale", value: buttonPressScale, defaultValue: DEFAULT_BUTTON_PRESS_SCALE, min: 0.75, max: 1, step: 0.01, onChange: setButtonPressScale }),
				]),
			]} />
		</div>
	);
}
