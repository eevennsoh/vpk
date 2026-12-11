"use client";

import type { ReactNode } from "react";

import { Avatar, AvatarFallback, AvatarImage, type AvatarProps, type AvatarStatus } from "@/components/ui/avatar";
import { AtlassianLogo, RovoColorIcon, type AtlassianLogoName, type LogoProps } from "@/components/ui/logo";
import { LogoThirdParty } from "@/components/ui/logo-third-party";
import { ROVO_LOGO_DATA_URI } from "@/components/ui/data/rovo-logo";
import { getCodingAgentLogoFrame, getCodingAgentVisual } from "@/components/ui-custom/agent-avatar-coding-appearance";
import type { ThirdPartyLogoName } from "@/components/ui/data/logo-third-party-data";
import { cn } from "@/lib/utils";
import { JIRA_CODING_AGENT_GLYPH, SOFTWARE_AGENT_COLOR, THIRD_PARTY_AGENT_AVATAR_SRC } from "@/lib/agent-avatar-visuals";

const THIRD_PARTY_AVATAR_IMAGES: Partial<Record<ThirdPartyLogoName, string>> = THIRD_PARTY_AGENT_AVATAR_SRC;
const SOLID_AVATAR_SOURCES = new Set<string>(Object.values(THIRD_PARTY_AGENT_AVATAR_SRC));

/** Maps a square pixel size to the nearest ADS logo size token. */
const PX_TO_LOGO_SIZE: Record<number, LogoProps["size"]> = {
	16: "xxsmall",
	20: "xsmall",
	24: "small",
	32: "medium",
	40: "large",
	48: "xlarge",
};

/** Maps a square pixel size to the nearest Avatar size token. */
const PX_TO_AVATAR_SIZE: Record<number, NonNullable<AvatarProps["size"]>> = {
	12: "xxs",
	16: "xs",
	20: "sm",
	24: "sm",
	30: "default",
	32: "default",
	40: "lg",
	48: "xl",
};

/** Agent brand marks stay inset while the hexagon owns the visible frame. */
const PX_TO_INSET_LOGO_SIZE: Record<number, LogoProps["size"]> = {
	16: "xxsmall",
	20: "xxsmall",
	24: "xsmall",
	30: "xsmall",
	32: "xsmall",
	40: "xsmall",
	48: "small",
};

/** Third-party marks use a larger 24px glyph in directory and docs avatars. */
const PX_TO_EXTERNAL_LOGO_SIZE: Record<number, LogoProps["size"]> = {
	16: "xxsmall",
	20: "xxsmall",
	24: "small",
	30: "small",
	32: "small",
	40: "small",
	48: "small",
};

const PX_TO_INSET_IMAGE_CLASS_NAME: Record<number, string> = {
	12: "size-2",
	16: "size-3",
	20: "size-3",
	24: "size-5",
	30: "size-5",
	32: "size-5",
	40: "size-5",
	48: "size-5",
};

/** Pixel footprints between Avatar tokens retain their exact outer frame. */
const PX_TO_AVATAR_FRAME_CLASS_NAME: Partial<Record<number, string>> = {
	20: "size-5",
	30: "size-7.5",
};

const avatarSizeFromPx = (px: number): NonNullable<AvatarProps["size"]> => PX_TO_AVATAR_SIZE[px] ?? "sm";

export interface AgentAvatarVisualProps {
	avatarSrc?: string;
	/** Disable the shared avatar enter and hover motion for instant surfaces. */
	animate?: boolean;
	/** Render a full-color VPK product mark instead of image-backed agent art. */
	vpkLogo?: "rovo";
	/** When set, renders the ADS brand logo instead of an `avatarSrc` image. */
	logoName?: AtlassianLogoName;
	/** Renders the agent’s brand artwork. */
	brandName?: ThirdPartyLogoName;
	/** Override the third-party logo footprint within the avatar frame. */
	thirdPartyLogoSize?: LogoProps["size"];
	/** Opt into coding-brand canvases and the local Codex/Cursor artwork. */
	appearance?: "default" | "coding";
	label?: string;
	/** Square pixel size for both the image and the logo. */
	sizePx: number;
	/** Frame shape; coding app tiles can reuse the same artwork in a square. */
	shape?: "hexagon" | "square";
	/** Inset an image mark instead of rendering it full-bleed. `/2p/` assets are inset automatically. */
	inset?: boolean;
	/** Initials shown when no visual source is available. */
	fallbackText?: string;
	/** Agent status overlay. Use `needs-input` or `finished`. */
	status?: AvatarStatus;
	/** Avatar overlays such as company or project badges. */
	children?: ReactNode;
	avatarClassName?: string;
	className?: string;
	loading?: "eager" | "lazy";
}

/**
 * Renders every agent identity through the shared hexagon avatar. 1P agent art
 * stays full-bleed, 2P partner marks sit inset, and 3P agents use their own
 * avatar artwork where available or a borderless brand glyph.
 *
 * External marks sit on a themed `--ds-surface` backdrop rather than a hardcoded
 * white one, so the hexagon follows light/dark. Monochrome near-black glyphs are
 * inverted for contrast by the logo components themselves — this file must NOT
 * add a wrapper inversion, because nested filters compose. The coding appearance
 * paints fixed brand canvases and recolors only glyph leaves when white is needed.
 */
export function AgentAvatarVisual({
	avatarSrc: providedAvatarSrc,
	animate,
	vpkLogo,
	logoName,
	brandName,
	thirdPartyLogoSize,
	appearance = "default",
	label,
	sizePx,
	shape = "hexagon",
	inset = false,
	fallbackText,
	status,
	children,
	avatarClassName,
	className,
	loading,
}: Readonly<AgentAvatarVisualProps>) {
	const thirdPartyAvatarSrc = brandName && !vpkLogo && !logoName && providedAvatarSrc !== ROVO_LOGO_DATA_URI
		? THIRD_PARTY_AVATAR_IMAGES[brandName]
		: undefined;
	const avatarSrc = thirdPartyAvatarSrc ?? providedAvatarSrc;
	if (!avatarSrc && !vpkLogo && !logoName && !brandName && !fallbackText) return null;

	const isRovoAvatar = vpkLogo === "rovo" || avatarSrc === ROVO_LOGO_DATA_URI;
	const isSolidArtwork = Boolean(avatarSrc && SOLID_AVATAR_SOURCES.has(avatarSrc));
	const isJiraCodingAgent = avatarSrc === JIRA_CODING_AGENT_GLYPH;
	const isSecondPartyAgent = avatarSrc?.startsWith("/2p/") ?? false;
	const isExternalAgent = isSecondPartyAgent || Boolean(brandName && !thirdPartyAvatarSrc);
	const hasWhiteBackdrop = isExternalAgent || logoName === "atlassian" || isRovoAvatar || isJiraCodingAgent;
	const shouldInsetImage = inset || isExternalAgent;
	// Keep partner marks at the previous 50% ratio when the avatar is 32px.
	const insetImageClassName = isSecondPartyAgent && sizePx === 32 ? "size-4" : PX_TO_INSET_IMAGE_CLASS_NAME[sizePx] ?? "size-4";
	const insetLogoSize = PX_TO_INSET_LOGO_SIZE[sizePx] ?? PX_TO_LOGO_SIZE[sizePx] ?? "xxsmall";
	const codingVisual = appearance === "coding" ? getCodingAgentVisual(brandName, sizePx, shape) : undefined;
	const codingLogoFrame = codingVisual ? getCodingAgentLogoFrame(sizePx) : undefined;
	const externalLogoSize = thirdPartyLogoSize ?? codingLogoFrame?.size ?? PX_TO_EXTERNAL_LOGO_SIZE[sizePx] ?? insetLogoSize;
	// Both explicit and data-backed Rovo identities keep the gem inset so the
	// shared avatar hexagon, rather than the logo silhouette, owns the frame.
	const visual = isRovoAvatar ? (
		<RovoColorIcon label="" size="xxsmall" className="size-5/8" />
	) : logoName ? (
		<AtlassianLogo label="" name={logoName} size={insetLogoSize} themeAware />
	) : brandName && !thirdPartyAvatarSrc ? (
		<LogoThirdParty borderless label="" name={brandName} size={externalLogoSize}
			artwork={codingVisual?.artwork} sizePx={codingVisual?.logoFrameSizePx}
			className={sizePx >= 30 ? codingVisual?.logoClassName : undefined} />
	) : avatarSrc ? (
		<>
			<AvatarImage
				alt=""
				className={cn(
					isSolidArtwork ? "size-full" : isJiraCodingAgent ? "size-3/4" : shouldInsetImage ? insetImageClassName : "size-full",
					isSolidArtwork ? "object-cover" : "object-contain",
					className,
				)}
				loading={loading}
				src={avatarSrc}
			/>
			{fallbackText ? <AvatarFallback aria-hidden={label ? true : undefined}>{fallbackText}</AvatarFallback> : null}
		</>
	) : (
		<AvatarFallback aria-hidden={label ? true : undefined}>{fallbackText}</AvatarFallback>
	);

	return (
		<Avatar
			animate={animate}
			className={cn(PX_TO_AVATAR_FRAME_CLASS_NAME[sizePx], avatarClassName)}
			label={label}
			shape={shape}
			size={avatarSizeFromPx(sizePx)}
			status={status}
		>
			{hasWhiteBackdrop ? (
				<span
					aria-hidden="true"
					// ADS color-scheme inherits from the nearest global or subtree theme.
					// Inline light-dark avoids the CSS compiler's global-theme fallback.
					style={{ backgroundColor: isRovoAvatar ? "light-dark(var(--ds-surface), #292A2E)" : isJiraCodingAgent ? SOFTWARE_AGENT_COLOR : codingVisual?.backgroundColor ?? (brandName === "claude" ? "#d97757" : undefined) }}
					className={cn("flex size-full items-center justify-center bg-surface", shape === "square" && "overflow-hidden rounded-[inherit]",
						brandName === "claude" || codingVisual?.whiteGlyph ? "[&_svg]:brightness-0 [&_svg]:invert [&_img]:brightness-0 [&_img]:invert" : undefined)}>{visual}</span>
			) : (
				visual
			)}
			{children}
		</Avatar>
	);
}
