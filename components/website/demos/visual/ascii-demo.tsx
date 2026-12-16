"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

// oxlint-disable react-doctor/prefer-tag-over-role -- This file uses ARIA roles for custom generated visuals or composite widgets where the suggested native tag would change semantics or behavior.

import { useCallback, useEffect, useState } from "react";
import VideoPlayIcon from "@atlaskit/icon/core/video-play";
import VideoStopIcon from "@atlaskit/icon/core/video-stop";

import { token } from "@/lib/tokens";

import {
	ANIMATION_STYLE_OPTIONS,
	BACKGROUND_MODE_OPTIONS,
	BLEND_MODE_OPTIONS,
	CHARSET_OPTIONS,
	COLOR_MODE_OPTIONS,
	COLOR_OVERLAY_BLEND_OPTIONS,
	COLOR_SOURCE_OPTIONS,
	COMPOSITE_MODE_OPTIONS,
	DEFAULT_ANIMATION_INTENSITY,
	DEFAULT_ANIMATION_RANDOMNESS,
	DEFAULT_ANIMATION_SPEED_SECONDS,
	DEFAULT_BLUR_RADIUS,
	DEFAULT_BLOOM_INTENSITY,
	DEFAULT_BLOOM_RADIUS,
	DEFAULT_BLOOM_SOFTNESS,
	DEFAULT_BLOOM_THRESHOLD,
	DEFAULT_CHARACTER_BLOOM_INTENSITY,
	DEFAULT_CHARACTER_CHROMATIC_OFFSET,
	DEFAULT_CHARSET_VALUES,
	DEFAULT_CHROMATIC_OFFSET,
	DEFAULT_COLOR_OVERLAY_OPACITY,
	DEFAULT_CRT_CURVATURE_INTENSITY,
	DEFAULT_DENSITY,
	DEFAULT_FILM_DUST_DENSITY,
	DEFAULT_FILM_GRAIN_INTENSITY,
	DEFAULT_GLITCH_INTENSITY,
	DEFAULT_HALFTONE_SIZE,
	DEFAULT_PIXELATE_SIZE,
	DEFAULT_RGB_SPLIT_OFFSET,
	DEFAULT_SCAN_LINES_INTENSITY,
	DEFAULT_VIGNETTE_INTENSITY,
	FONT_WEIGHT_OPTIONS,
	IMAGE_BACKGROUND_BLUR_RADIUS,
	IMAGE_BACKGROUND_OPACITY,
	MASK_MODE_OPTIONS,
	MASK_SOURCE_OPTIONS,
	SIGNAL_MODE_OPTIONS,
	SOURCE_MODE_OPTIONS,
	TONE_MAPPING_OPTIONS,
	animationDurationToCycleSpeed,
	getPreviewAspectRatio,
	resolveImageBackgroundDefaults,
} from "./ascii-control-model";
import Ascii from "./shaders/ascii";
import {
	ASCII_DEFAULT_CHARACTERS,
	ASCII_DEFAULT_SOURCE_COLORS,
	ASCII_MAX_SOURCE_COLORS,
	type AsciiBackgroundMode,
	type AsciiBlendMode,
	type AsciiCharset,
	type AsciiAnimationStyle,
	type AsciiColorMode,
	type AsciiColorSourceMode,
	type AsciiCompositeMode,
	type AsciiFontWeight,
	type AsciiMaskMode,
	type AsciiMaskSource,
	type AsciiSignalMode,
	type AsciiSourceMode,
	type AsciiToneMappingMode,
} from "./shaders/ascii-core";

interface UploadedImage {
	src: string;
	width: number;
	height: number;
}

function loadUploadedImageDimensions(src: string): Promise<Pick<UploadedImage, "width" | "height">> {
	return new Promise((resolve, reject) => {
		const image = new window.Image();
		image.onload = () => {
			resolve({
				width: Math.max(image.naturalWidth, 1),
				height: Math.max(image.naturalHeight, 1),
			});
		};
		image.onerror = () => reject(new Error("Unable to read uploaded image dimensions."));
		image.src = src;
	});
}

export default function AsciiDemo() {
	const [sourceMode, setSourceMode] = useState<AsciiSourceMode>("field");
	const [sourceColors, setSourceColors] = useState<string[]>([...ASCII_DEFAULT_SOURCE_COLORS]);
	const [uploadedImage, setUploadedImage] = useState<UploadedImage | undefined>(undefined);
	const [opacity, setOpacity] = useState(1);
	const [blendMode, setBlendMode] = useState<AsciiBlendMode>("normal");
	const [compositeMode, setCompositeMode] = useState<AsciiCompositeMode>("filter");
	const [hue, setHue] = useState(0);
	const [saturation, setSaturation] = useState(1);
	const [brightness, setBrightness] = useState(0);
	const [contrast, setContrast] = useState(1);
	const [density, setDensity] = useState(DEFAULT_DENSITY);
	const [charset, setCharset] = useState<AsciiCharset>("light");
	const [charsetCharacters, setCharsetCharacters] = useState<Record<AsciiCharset, string>>(DEFAULT_CHARSET_VALUES);
	const [characterOpacity, setCharacterOpacity] = useState(1);
	const [randomizeCharacters, setRandomizeCharacters] = useState(0);
	const [randomSeed, setRandomSeed] = useState(0);
	const [animatedCharacters, setAnimatedCharacters] = useState(false);
	const [animationPlaying, setAnimationPlaying] = useState(true);
	const [animationStyle, setAnimationStyle] = useState<AsciiAnimationStyle>("wave");
	const [animationSpeedSeconds, setAnimationSpeedSeconds] = useState(DEFAULT_ANIMATION_SPEED_SECONDS);
	const [animationIntensity, setAnimationIntensity] = useState(DEFAULT_ANIMATION_INTENSITY);
	const [animationRandomness, setAnimationRandomness] = useState(DEFAULT_ANIMATION_RANDOMNESS);
	const [dotGridOverlay, setDotGridOverlay] = useState(0);
	const [fontWeight, setFontWeight] = useState<AsciiFontWeight>("regular");
	const [colorMode, setColorMode] = useState<AsciiColorMode>("monochrome");
	const [colorSourceMode, setColorSourceMode] = useState<AsciiColorSourceMode>("source");
	const [monoColor, setMonoColor] = useState("#F5F5F0");
	const [backgroundColor, setBackgroundColor] = useState("#000000");
	const [backgroundMode, setBackgroundMode] = useState<AsciiBackgroundMode>("solid-black");
	const [backgroundOpacity, setBackgroundOpacity] = useState(IMAGE_BACKGROUND_OPACITY);
	const [backgroundBlurRadius, setBackgroundBlurRadius] = useState(IMAGE_BACKGROUND_BLUR_RADIUS);
	const [invert, setInvert] = useState(false);
	const [edgeEmphasis, setEdgeEmphasis] = useState(0);
	const [bgOpacity, setBgOpacity] = useState(0);
	const [maskSource, setMaskSource] = useState<AsciiMaskSource>("luminance");
	const [maskMode, setMaskMode] = useState<AsciiMaskMode>("multiply");
	const [maskInvert, setMaskInvert] = useState(false);
	const [toneMapping, setToneMapping] = useState<AsciiToneMappingMode>("none");
	const [glyphSignalMode, setGlyphSignalMode] = useState<AsciiSignalMode>("luminance");
	const [colorSignalMode, setColorSignalMode] = useState<AsciiSignalMode>("luminance");
	const [signalBlackPoint, setSignalBlackPoint] = useState(0);
	const [signalWhitePoint, setSignalWhitePoint] = useState(1);
	const [signalGamma, setSignalGamma] = useState(1);
	const [coverage, setCoverage] = useState(1);
	const [presenceSoftness, setPresenceSoftness] = useState(0);
	const [shimmerAmount, setShimmerAmount] = useState(0);
	const [shimmerSpeed, setShimmerSpeed] = useState(1);
	const [bloomEnabled, setBloomEnabled] = useState(false);
	const [bloomIntensity, setBloomIntensity] = useState(DEFAULT_BLOOM_INTENSITY);
	const [colorOverlay, setColorOverlay] = useState(false);
	const [colorOverlayColor, setColorOverlayColor] = useState("#F5F5F0");
	const [colorOverlayOpacity, setColorOverlayOpacity] = useState(DEFAULT_COLOR_OVERLAY_OPACITY);
	const [colorOverlayBlendMode, setColorOverlayBlendMode] = useState<AsciiBlendMode>("multiply");
	const [vignette, setVignette] = useState(false);
	const [vignetteIntensity, setVignetteIntensity] = useState(DEFAULT_VIGNETTE_INTENSITY);
	const [scanLines, setScanLines] = useState(false);
	const [scanLinesIntensity, setScanLinesIntensity] = useState(DEFAULT_SCAN_LINES_INTENSITY);
	const [crtCurvature, setCrtCurvature] = useState(false);
	const [crtCurvatureIntensity, setCrtCurvatureIntensity] = useState(DEFAULT_CRT_CURVATURE_INTENSITY);
	const [chromatic, setChromatic] = useState(false);
	const [chromaticOffset, setChromaticOffset] = useState(DEFAULT_CHROMATIC_OFFSET);
	const [characterBloom, setCharacterBloom] = useState(false);
	const [characterBloomIntensity, setCharacterBloomIntensity] = useState(DEFAULT_CHARACTER_BLOOM_INTENSITY);
	const [characterChromatic, setCharacterChromatic] = useState(false);
	const [characterChromaticOffset, setCharacterChromaticOffset] = useState(DEFAULT_CHARACTER_CHROMATIC_OFFSET);
	const [filmGrain, setFilmGrain] = useState(false);
	const [filmGrainIntensity, setFilmGrainIntensity] = useState(DEFAULT_FILM_GRAIN_INTENSITY);
	const [glitch, setGlitch] = useState(false);
	const [glitchIntensity, setGlitchIntensity] = useState(DEFAULT_GLITCH_INTENSITY);
	const [rgbSplit, setRgbSplit] = useState(false);
	const [rgbSplitOffset, setRgbSplitOffset] = useState(DEFAULT_RGB_SPLIT_OFFSET);
	const [blur, setBlur] = useState(false);
	const [blurRadius, setBlurRadius] = useState(DEFAULT_BLUR_RADIUS);
	const [pixelate, setPixelate] = useState(false);
	const [pixelateSize, setPixelateSize] = useState(DEFAULT_PIXELATE_SIZE);
	const [halftone, setHalftone] = useState(false);
	const [halftoneSize, setHalftoneSize] = useState(DEFAULT_HALFTONE_SIZE);
	const [filmDust, setFilmDust] = useState(false);
	const [filmDustDensity, setFilmDustDensity] = useState(DEFAULT_FILM_DUST_DENSITY);
	const [speed, setSpeed] = useState(1);
	const uploadedImageSrc = uploadedImage?.src;
	const [selectedImageSrc, setSelectedImageSrc] = useState<string>();
	const activeCharsetCharacters = charsetCharacters[charset] ?? ASCII_DEFAULT_CHARACTERS;
	const resolvedCharacterCycleSpeed = animationDurationToCycleSpeed(animationSpeedSeconds, activeCharsetCharacters.length);
	const previewAspectRatio = getPreviewAspectRatio(uploadedImage);

	const setActiveCharsetCharacters = useCallback(
		(next: string) => {
			setCharsetCharacters((prev) => ({
				...prev,
				[charset]: next,
			}));
		},
		[charset],
	);

	const applyImageBackgroundDefaults = useCallback(() => {
		const defaults = resolveImageBackgroundDefaults();
		setBackgroundMode(defaults.backgroundMode);
		setBackgroundOpacity(defaults.backgroundOpacity);
		setBackgroundBlurRadius(defaults.backgroundBlurRadius);
	}, []);

	const handleSourceModeChange = useCallback(
		(next: AsciiSourceMode) => {
			setSourceMode(next);
			if (next === "image") {
				applyImageBackgroundDefaults();
				return;
			}
			setBackgroundMode("solid-black");
		},
		[applyImageBackgroundDefaults],
	);

	const handleImageChange = useCallback(
		(next: UploadedImage | undefined) => {
			setUploadedImage(next);
			if (next) {
				setSourceMode("image");
				applyImageBackgroundDefaults();
				return;
			}
			setBackgroundMode("solid-black");
		},
		[applyImageBackgroundDefaults],
	);

	useEffect(() => {
		if (!selectedImageSrc) return;
		let active = true;
		void loadUploadedImageDimensions(selectedImageSrc).then((dimensions) => {
			if (active) handleImageChange({ src: selectedImageSrc, ...dimensions });
		}, () => {
			if (active) {
				setSelectedImageSrc(undefined);
				handleImageChange(undefined);
			}
		});
		return () => { active = false; };
	}, [handleImageChange, selectedImageSrc]);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="w-full overflow-hidden rounded-lg border border-border"
				style={{ aspectRatio: previewAspectRatio }}
			>
				<Ascii
					sourceMode={sourceMode}
					sourceColors={sourceColors}
					imageSrc={uploadedImageSrc}
					opacity={opacity}
					blendMode={blendMode}
					compositeMode={compositeMode}
					hue={hue}
					saturation={saturation}
					brightness={brightness}
					contrast={contrast}
					density={density}
					charset={charset}
					characters={activeCharsetCharacters}
					customChars={charsetCharacters.custom}
					characterOpacity={characterOpacity}
					randomizeCharacters={randomizeCharacters}
					randomSeed={randomSeed}
					animatedCharacters={animatedCharacters}
					animationPlaying={animationPlaying}
					animationStyle={animationStyle}
					animationIntensity={animationIntensity}
					animationRandomness={animationRandomness}
					characterCycleSpeed={resolvedCharacterCycleSpeed}
					dotGridOverlay={dotGridOverlay}
					fontWeight={fontWeight}
					colorMode={colorMode}
					colorSourceMode={colorSourceMode}
					monoColor={monoColor}
					backgroundColor={backgroundColor}
					backgroundMode={backgroundMode}
					backgroundOpacity={backgroundOpacity}
					backgroundBlurRadius={backgroundBlurRadius}
					invert={invert}
					edgeEmphasis={edgeEmphasis}
					bgOpacity={bgOpacity}
					maskSource={maskSource}
					maskMode={maskMode}
					maskInvert={maskInvert}
					toneMapping={toneMapping}
					glyphSignalMode={glyphSignalMode}
					colorSignalMode={colorSignalMode}
					signalBlackPoint={signalBlackPoint}
					signalWhitePoint={signalWhitePoint}
					signalGamma={signalGamma}
					coverage={coverage}
					presenceSoftness={presenceSoftness}
					shimmerAmount={shimmerAmount}
					shimmerSpeed={shimmerSpeed}
					bloomEnabled={bloomEnabled}
					bloomIntensity={bloomIntensity}
					bloomThreshold={DEFAULT_BLOOM_THRESHOLD}
					bloomRadius={DEFAULT_BLOOM_RADIUS}
					bloomSoftness={DEFAULT_BLOOM_SOFTNESS}
					colorOverlay={colorOverlay ? colorOverlayOpacity : 0}
					colorOverlayColor={colorOverlayColor}
					colorOverlayBlendMode={colorOverlayBlendMode}
					vignette={vignette ? vignetteIntensity : 0}
					scanLines={scanLines ? scanLinesIntensity : 0}
					crtCurvature={crtCurvature ? crtCurvatureIntensity : 0}
					chromatic={chromatic}
					chromaticOffset={chromaticOffset}
					characterBloom={characterBloom ? characterBloomIntensity : 0}
					characterChromatic={characterChromatic}
					characterChromaticOffset={characterChromaticOffset}
					filmGrain={filmGrain ? filmGrainIntensity : 0}
					glitch={glitch ? glitchIntensity : 0}
					rgbSplit={rgbSplit}
					rgbSplitOffset={rgbSplitOffset}
					blur={blur}
					blurRadius={blurRadius}
					pixelate={pixelate}
					pixelateSize={pixelateSize}
					halftone={halftone}
					halftoneSize={halftoneSize}
					filmDust={filmDust ? filmDustDensity : 0}
					speed={speed}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[[
					dial.folder("Input", [
						dial.select({ label: "Source", value: sourceMode, options: SOURCE_MODE_OPTIONS, onChange: handleSourceModeChange }),
						sourceMode === "image" ? dial.image({ label: "Image", value: selectedImageSrc, onChange: (src) => {
							setSelectedImageSrc(src);
							if (!src) handleImageChange(undefined);
						} }) : null,
						sourceMode === "field" ? (
							dial.palette({ label: "Colors", value: sourceColors, defaultValue: ASCII_DEFAULT_SOURCE_COLORS, onChange: setSourceColors, allowAddRemove: true, maxColors: ASCII_MAX_SOURCE_COLORS })
						) : null,
					]),
					dial.folder("General", [
						dial.slider({ label: "Opacity", value: opacity, defaultValue: 1, min: 0, max: 1, step: 0.01, onChange: setOpacity }),
						dial.select({ label: "Blend", value: blendMode, options: BLEND_MODE_OPTIONS, onChange: (next) => setBlendMode(next as AsciiBlendMode) }),
						dial.select({ label: "Mode", value: compositeMode, options: COMPOSITE_MODE_OPTIONS, onChange: (next) => setCompositeMode(next as AsciiCompositeMode) }),
						compositeMode === "mask" ? (
							[
								dial.select({ label: "Source", value: maskSource, options: MASK_SOURCE_OPTIONS, onChange: (next) => setMaskSource(next as AsciiMaskSource) }),
								dial.select({ label: "Mask Mode", value: maskMode, options: MASK_MODE_OPTIONS, onChange: (next) => setMaskMode(next as AsciiMaskMode) }),
								dial.toggle({ label: "Mask Invert", checked: maskInvert, onChange: setMaskInvert }),
							]
						) : null,
						dial.slider({ label: "Hue", value: hue, defaultValue: 0, min: -180, max: 180, step: 1, onChange: setHue }),
						dial.slider({ label: "Saturation", value: saturation, defaultValue: 1, min: 0, max: 2, step: 0.01, onChange: setSaturation }),
						dial.percent({ label: "Brightness", value: brightness, defaultValue: 0, min: -1, max: 1, step: 0.01, onChange: setBrightness }),
						dial.percent({ label: "Contrast", value: contrast, defaultValue: 1, min: 0, max: 3, step: 0.01, onChange: setContrast }),
					]),
					dial.folder("Settings", [
						dial.percent({ label: "Density", value: density, defaultValue: DEFAULT_DENSITY, min: 0, max: 1, step: 0.01, onChange: setDensity }),
						dial.select({ label: "Charset", value: charset, options: CHARSET_OPTIONS, onChange: (next) => setCharset(next as AsciiCharset) }),
						dial.text({ label: "Characters", value: activeCharsetCharacters, placeholder: ASCII_DEFAULT_CHARACTERS, onChange: setActiveCharsetCharacters }),
						dial.select({ label: "Font Weight", value: fontWeight, options: FONT_WEIGHT_OPTIONS, onChange: (next) => setFontWeight(next as AsciiFontWeight) }),
						dial.slider({ label: "Character Opacity", value: characterOpacity, defaultValue: 1, min: 0, max: 1, step: 0.01, onChange: setCharacterOpacity }),
						dial.slider({ label: "Dot Grid Overlay", value: dotGridOverlay, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setDotGridOverlay }),
						dial.slider({ label: "Randomize Characters", value: randomizeCharacters, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setRandomizeCharacters }),
						randomizeCharacters > 0 ? (
							dial.slider({ label: "Random Seed", value: randomSeed, defaultValue: 0, min: 0, max: 100, step: 1, onChange: setRandomSeed })
						) : null,
						dial.select({ label: "Color Mode", value: colorMode, options: COLOR_MODE_OPTIONS, onChange: (next) => setColorMode(next as AsciiColorMode) }),
						colorMode === "source" ? (
							dial.select({ label: "Source Channel", value: colorSourceMode, options: COLOR_SOURCE_OPTIONS, onChange: (next) => setColorSourceMode(next as AsciiColorSourceMode) })
						) : null,
						colorMode === "monochrome" ? (
							dial.color({ label: "Tint", value: monoColor, defaultValue: "#F5F5F0", onChange: setMonoColor })
						) : null,
						dial.color({ label: "Background Color", value: backgroundColor, defaultValue: "#000000", onChange: setBackgroundColor }),
						dial.select({ label: "Background Mode", value: backgroundMode, options: BACKGROUND_MODE_OPTIONS, onChange: (next) => setBackgroundMode(next as AsciiBackgroundMode) }),
						backgroundMode === "blurred-image" || backgroundMode === "original-image" ? (
							dial.slider({ label: "Background Opacity", value: backgroundOpacity, defaultValue: IMAGE_BACKGROUND_OPACITY, min: 0, max: 1, step: 0.01, onChange: setBackgroundOpacity })
						) : null,
						backgroundMode === "blurred-image" ? (
							dial.slider({ label: "Blur Radius", value: backgroundBlurRadius, defaultValue: IMAGE_BACKGROUND_BLUR_RADIUS, min: 0, max: 100, step: 1, onChange: setBackgroundBlurRadius })
						) : null,
						dial.toggle({ label: "Invert", checked: invert, onChange: setInvert }),
						dial.percent({ label: "Edge Emphasis", value: edgeEmphasis, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setEdgeEmphasis }),
						colorMode === "source" ? (
							dial.slider({ label: "Source Background", value: bgOpacity, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setBgOpacity })
						) : null,
					]),
					dial.folder("Animation", [
						dial.toggle({ label: "Animated ASCII", checked: animatedCharacters, onChange: setAnimatedCharacters }),
						dial.select({ label: "Playback", value: animationPlaying, options: [
								{ value: true, label: "Play", icon: VideoPlayIcon },
								{ value: false, label: "Stop", icon: VideoStopIcon },
							], onChange: setAnimationPlaying }),
						dial.select({ label: "Animation Style", value: animationStyle, options: ANIMATION_STYLE_OPTIONS, onChange: (next) => {
								setAnimationStyle(next as AsciiAnimationStyle);
								setAnimatedCharacters(true);
							} }),
						dial.slider({ label: "Speed", value: animationSpeedSeconds, defaultValue: DEFAULT_ANIMATION_SPEED_SECONDS, min: 0.5, max: 10, step: 0.1, onChange: (next) => {
								setAnimationSpeedSeconds(next);
								setAnimatedCharacters(true);
							} }),
						dial.percent({ label: "Intensity", value: animationIntensity, defaultValue: DEFAULT_ANIMATION_INTENSITY, min: 0, max: 1, step: 0.01, onChange: (next) => {
								setAnimationIntensity(next);
								setAnimatedCharacters(true);
							} }),
						dial.percent({ label: "Randomness", value: animationRandomness, defaultValue: DEFAULT_ANIMATION_RANDOMNESS, min: 0, max: 1, step: 0.01, onChange: (next) => {
								setAnimationRandomness(next);
								setAnimatedCharacters(true);
							} }),
						sourceMode === "field" ? (
							dial.slider({ label: "Source Speed", value: speed, defaultValue: 1, min: 0, max: 3, step: 0.05, onChange: setSpeed })
						) : null,
						dial.slider({ label: "Shimmer Amount", value: shimmerAmount, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setShimmerAmount }),
						shimmerAmount > 0 ? (
							dial.slider({ label: "Shimmer Speed", value: shimmerSpeed, defaultValue: 1, min: 0, max: 10, step: 0.1, onChange: setShimmerSpeed })
						) : null,
					]),
					dial.folder("Signal", [
						dial.select({ label: "Tone Mapping", value: toneMapping, options: TONE_MAPPING_OPTIONS, onChange: (next) => setToneMapping(next as AsciiToneMappingMode) }),
						dial.select({ label: "Glyph Signal", value: glyphSignalMode, options: SIGNAL_MODE_OPTIONS, onChange: (next) => setGlyphSignalMode(next as AsciiSignalMode) }),
						colorMode === "source" ? null : (
							dial.select({ label: "Color Signal", value: colorSignalMode, options: SIGNAL_MODE_OPTIONS, onChange: (next) => setColorSignalMode(next as AsciiSignalMode) })
						),
						dial.slider({ label: "Black Point", value: signalBlackPoint, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setSignalBlackPoint }),
						dial.slider({ label: "White Point", value: signalWhitePoint, defaultValue: 1, min: 0, max: 1, step: 0.01, onChange: setSignalWhitePoint }),
						dial.slider({ label: "Gamma", value: signalGamma, defaultValue: 1, min: 0.1, max: 5, step: 0.01, onChange: setSignalGamma }),
					]),
					dial.folder("Presence", [
						dial.percent({ label: "Coverage", value: coverage, defaultValue: 1, min: 0, max: 1, step: 0.01, onChange: setCoverage }),
						dial.slider({ label: "Softness", value: presenceSoftness, defaultValue: 0, min: 0, max: 1, step: 0.01, onChange: setPresenceSoftness }),
					]),
					dial.folder("Post-Processing", [
						dial.toggle({ label: "Color Overlay", checked: colorOverlay, onChange: setColorOverlay }),
						colorOverlay ? (
							[
								dial.color({ label: "Color", value: colorOverlayColor, defaultValue: "#F5F5F0", onChange: setColorOverlayColor }),
								dial.percent({ label: "Opacity", value: colorOverlayOpacity, defaultValue: DEFAULT_COLOR_OVERLAY_OPACITY, min: 0, max: 1, step: 0.01, onChange: setColorOverlayOpacity }),
								dial.select({ label: "Blend", value: colorOverlayBlendMode, options: COLOR_OVERLAY_BLEND_OPTIONS, onChange: (next) => setColorOverlayBlendMode(next as AsciiBlendMode) }),
							]
						) : null,
						dial.toggle({ label: "Vignette", checked: vignette, onChange: setVignette }),
						vignette ? (
							dial.percent({ label: "Intensity", value: vignetteIntensity, defaultValue: DEFAULT_VIGNETTE_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setVignetteIntensity })
						) : null,
						dial.toggle({ label: "Scan Lines", checked: scanLines, onChange: setScanLines }),
						scanLines ? (
							dial.percent({ label: "Intensity", value: scanLinesIntensity, defaultValue: DEFAULT_SCAN_LINES_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setScanLinesIntensity })
						) : null,
						dial.toggle({ label: "CRT Curvature", checked: crtCurvature, onChange: setCrtCurvature }),
						crtCurvature ? (
							dial.percent({ label: "Intensity", value: crtCurvatureIntensity, defaultValue: DEFAULT_CRT_CURVATURE_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setCrtCurvatureIntensity })
						) : null,
						dial.toggle({ label: "Chromatic", checked: chromatic, onChange: setChromatic }),
						chromatic ? (
							dial.slider({ label: "RGB Offset", value: chromaticOffset, defaultValue: DEFAULT_CHROMATIC_OFFSET, min: 1, max: 20, step: 1, onChange: setChromaticOffset })
						) : null,
						dial.toggle({ label: "Bloom", checked: bloomEnabled, onChange: setBloomEnabled }),
						bloomEnabled ? (
							dial.percent({ label: "Intensity", value: bloomIntensity, defaultValue: DEFAULT_BLOOM_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setBloomIntensity })
						) : null,
						dial.toggle({ label: "Character Bloom", checked: characterBloom, onChange: setCharacterBloom }),
						characterBloom ? (
							dial.percent({ label: "Intensity", value: characterBloomIntensity, defaultValue: DEFAULT_CHARACTER_BLOOM_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setCharacterBloomIntensity })
						) : null,
						dial.toggle({ label: "Character Chromatic", checked: characterChromatic, onChange: setCharacterChromatic }),
						characterChromatic ? (
							dial.slider({ label: "RGB Offset", value: characterChromaticOffset, defaultValue: DEFAULT_CHARACTER_CHROMATIC_OFFSET, min: 1, max: 20, step: 1, onChange: setCharacterChromaticOffset })
						) : null,
						dial.toggle({ label: "Film Grain", checked: filmGrain, onChange: setFilmGrain }),
						filmGrain ? (
							dial.percent({ label: "Intensity", value: filmGrainIntensity, defaultValue: DEFAULT_FILM_GRAIN_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setFilmGrainIntensity })
						) : null,
						dial.toggle({ label: "Glitch", checked: glitch, onChange: setGlitch }),
						glitch ? (
							dial.percent({ label: "Intensity", value: glitchIntensity, defaultValue: DEFAULT_GLITCH_INTENSITY, min: 0, max: 1, step: 0.01, onChange: setGlitchIntensity })
						) : null,
						dial.toggle({ label: "RGB Split", checked: rgbSplit, onChange: setRgbSplit }),
						rgbSplit ? (
							dial.slider({ label: "RGB Offset", value: rgbSplitOffset, defaultValue: DEFAULT_RGB_SPLIT_OFFSET, min: 1, max: 20, step: 1, onChange: setRgbSplitOffset })
						) : null,
						dial.toggle({ label: "Blur", checked: blur, onChange: setBlur }),
						blur ? (
							dial.slider({ label: "Radius", value: blurRadius, defaultValue: DEFAULT_BLUR_RADIUS, min: 1, max: 20, step: 1, onChange: setBlurRadius })
						) : null,
						dial.toggle({ label: "Pixelate", checked: pixelate, onChange: setPixelate }),
						pixelate ? (
							dial.slider({ label: "Size", value: pixelateSize, defaultValue: DEFAULT_PIXELATE_SIZE, min: 2, max: 30, step: 1, onChange: setPixelateSize })
						) : null,
						dial.toggle({ label: "Halftone", checked: halftone, onChange: setHalftone }),
						halftone ? (
							dial.slider({ label: "Size", value: halftoneSize, defaultValue: DEFAULT_HALFTONE_SIZE, min: 2, max: 20, step: 1, onChange: setHalftoneSize })
						) : null,
						dial.toggle({ label: "Film Dust", checked: filmDust, onChange: setFilmDust }),
						filmDust ? (
							dial.percent({ label: "Density", value: filmDustDensity, defaultValue: DEFAULT_FILM_DUST_DENSITY, min: 0, max: 1, step: 0.01, onChange: setFilmDustDensity })
						) : null,
					]),
				]]} />
		</div>
	);
}
