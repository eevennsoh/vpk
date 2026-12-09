"use client";

import AiAgentIcon from "@atlaskit/icon/core/ai-agent";
import CrossIcon from "@atlaskit/icon/core/cross";
import { type ComponentProps, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, usePresence } from "motion/react";
import { IconTile } from "@/components/ui/icon-tile";
import { motionDuration, motionEase } from "@/lib/motion";
import { token } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import { resolveFloatingRovoButtonPlacement } from "./geometry";
import { FLOATING_ROVO_BUTTON_MORPH_SPRING } from "./motion";
import type {
	FloatingRovoButtonPlacement,
	FloatingRovoButtonPositioning,
	FloatingRovoButtonSuggestion,
} from "./types";

const SONNER_STACK_EASING = [0.25, 0.1, 0.25, 1] as const;
const SONNER_EXIT_MS = 200;
const SONNER_FRONT_EXIT = { duration: motionDuration.slower, ease: SONNER_STACK_EASING };
const SONNER_BACK_EXIT = {
	transform: { duration: 0.5, ease: SONNER_STACK_EASING },
	opacity: { duration: motionDuration.medium, ease: SONNER_STACK_EASING },
};
const NUDGE_CARD_HEIGHT = 40;
const NUDGE_LAUNCHER_TRAVEL = 52;
const NUDGE_REST_TRANSFORM = "translateX(0px) scaleX(1)";
const NUDGE_HIDDEN_TRANSFORM = `translateX(${NUDGE_LAUNCHER_TRAVEL}px) scaleX(0.24)`;
const NUDGE_ENTER_FADE = { duration: 0.12, ease: [0, 0, 0.2, 1] } as const;
const NUDGE_LAUNCHER_EXIT = {
	opacity: 0,
	transform: NUDGE_HIDDEN_TRANSFORM,
	transition: {
		transform: { duration: motionDuration.slow, ease: motionEase.in },
		// Finish the fade before the returning pill reaches the launcher.
		opacity: {
			duration: NUDGE_ENTER_FADE.duration,
			ease: [0.8, 0, 1, 1] as const,
		},
	},
};

function cardTransform(x: number, y: number, scaleX = 1, scaleY = 1) {
	return `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})`;
}

function NudgeCard({ behind, sonnerExitMs, animate, exit, ...props }: ComponentProps<typeof motion.div> & {
	behind: boolean;
	sonnerExitMs?: number;
}) {
	const usesSonnerExit = sonnerExitMs !== undefined;
	const [present, safeToRemove] = usePresence(usesSonnerExit);
	const remove = useEffectEvent(() => safeToRemove?.());
	useEffect(() => {
		if (present || sonnerExitMs === undefined) return;
		if (sonnerExitMs === 0) {
			remove();
			return;
		}
		const timer = window.setTimeout(() => remove(), sonnerExitMs);
		return () => window.clearTimeout(timer);
	}, [present, sonnerExitMs]);
	const hidden = behind || !present;
	return (
		<motion.div
			{...props}
			animate={usesSonnerExit && !present ? exit : animate}
			exit={usesSonnerExit ? undefined : exit}
			inert={hidden || undefined}
			aria-hidden={hidden || undefined}
		/>
	);
}

/**
 * Sonner-style countdown for one suggestion: paused while the stack is
 * expanded, resumed with the remaining time, and cancelled on unmount.
 */
function NudgeAutoDismiss({ delayMs, onDismiss, paused }: Readonly<{ delayMs: number; onDismiss: () => void; paused: boolean }>) {
	const remainingRef = useRef(delayMs);
	const dismiss = useEffectEvent(onDismiss);
	useEffect(() => {
		if (paused) return;
		const startedAt = Date.now();
		const timer = window.setTimeout(() => dismiss(), remainingRef.current);
		return () => {
			window.clearTimeout(timer);
			remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
		};
	}, [paused]);
	return null;
}

export function FloatingRovoButtonNudge({
	suggestions,
	placement,
	opensDialog = false,
	positioning = "viewport",
	shouldReduceMotion = false,
	stacked = true,
}: Readonly<{
	suggestions: readonly FloatingRovoButtonSuggestion[];
	placement?: FloatingRovoButtonPlacement;
	opensDialog?: boolean;
	positioning?: FloatingRovoButtonPositioning;
	shouldReduceMotion?: boolean;
	stacked?: boolean;
}>) {
	const resolvedPlacement = resolveFloatingRovoButtonPlacement(placement);
	const stackPresent = useIsPresent();
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const stackRef = useRef<HTMLDivElement>(null);
	const lastArrivalLayer = useRef(0);
	const [cardWidths, setCardWidths] = useState<Record<string, number>>({});
	const expanded = hovered || focused;
	const stackHeight = stacked && expanded ? NUDGE_CARD_HEIGHT + (suggestions.length - 1) * 54 : NUDGE_CARD_HEIGHT;
	const contentTransition = shouldReduceMotion ? "none" : "color var(--duration-normal) var(--ease-out), background-color var(--duration-normal) var(--ease-out), opacity var(--duration-slow) ease";
	const frontWidth = stacked ? cardWidths[suggestions.at(-1)?.id ?? ""] : undefined;

	useLayoutEffect(() => {
		if (!stacked) return;
		const cards = stackRef.current?.querySelectorAll<HTMLElement>("[data-nudge-id]");
		if (!cards) return;
		for (const card of Array.from(cards).reverse()) {
			if (!card.style.zIndex) card.style.zIndex = String(++lastArrivalLayer.current);
		}
		const measure = () => {
			const widths: Record<string, number> = {};
			cards.forEach((card) => { if (card.dataset.nudgeId) widths[card.dataset.nudgeId] = card.offsetWidth; });
			setCardWidths((current) => Object.keys(widths).length === Object.keys(current).length
				&& Object.keys(widths).every((id) => widths[id] === current[id]) ? current : widths);
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		cards.forEach((card) => observer.observe(card));
		return () => observer.disconnect();
	}, [stacked, suggestions]);

	return (
		<motion.div
			aria-label="Rovo suggestions"
			role="region"
			inert={!stackPresent || undefined}
			aria-hidden={!stackPresent || undefined}
			className={cn(
				"z-[510] w-fit max-w-[calc(100vw-112px)] origin-right",
				positioning === "container" ? "absolute" : "fixed",
				placement ? null : "right-[84px] bottom-7",
			)}
			initial={shouldReduceMotion ? false : { opacity: 0, transform: NUDGE_HIDDEN_TRANSFORM }}
			animate={{ opacity: 1, transform: NUDGE_REST_TRANSFORM }}
			exit={shouldReduceMotion ? { opacity: 0, transition: { duration: 0 } } : stacked ? NUDGE_LAUNCHER_EXIT : { opacity: 0, transform: NUDGE_HIDDEN_TRANSFORM }}
			transition={{
				opacity: NUDGE_ENTER_FADE,
				// Shares the button's morph spring so the pill reads as being pushed
				// out of the button rather than animating on its own clock.
				transform: FLOATING_ROVO_BUTTON_MORPH_SPRING,
			}}
			onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(true); }}
			onPointerLeave={() => setHovered(false)}
			onPointerDownCapture={() => setFocused(false)}
			onFocusCapture={(event) => setFocused(event.target.matches(":focus-visible"))}
			onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
			style={{
				...(placement
					? {
							right: `calc(${resolvedPlacement.right} + 60px)`,
							bottom: `calc(${resolvedPlacement.bottom} + 4px)`,
						}
					: {}),
				transformOrigin: "right center",
				willChange: "transform, opacity",
				backfaceVisibility: "hidden",
			}}
		>
			{suggestions.map((suggestion) => suggestion.autoDismissMs !== undefined && suggestion.onDismiss
				? <NudgeAutoDismiss delayMs={suggestion.autoDismissMs} key={suggestion.id} onDismiss={suggestion.onDismiss} paused={expanded} />
				: null)}
			<div ref={stackRef} className="relative grid w-max max-w-full grid-cols-[minmax(0,1fr)] items-end" style={{ width: expanded ? undefined : frontWidth }}>
				<div aria-hidden className="col-start-1 row-start-1" style={{ height: stackHeight }} />
				<AnimatePresence initial={false} mode="sync">
					{[...suggestions].reverse().map((suggestion, index) => {
						const depth = Math.min(index, 2);
						const behind = !expanded && index > 0;
						const width = cardWidths[suggestion.id];
						const scale = expanded ? 1 : 1 - depth * 0.05;
						const scaleX = behind && frontWidth && width ? frontWidth / width * scale : 1;
						const x = behind && frontWidth ? -frontWidth * depth * 0.025 : 0;
						const y = expanded ? -index * 54 : -depth * 14;
						const exitY = behind ? NUDGE_CARD_HEIGHT * 0.4 : y + NUDGE_CARD_HEIGHT;
						const exitTransition = shouldReduceMotion ? { duration: 0 } : behind ? SONNER_BACK_EXIT : SONNER_FRONT_EXIT;
						return (
							<NudgeCard
								key={suggestion.id}
								data-nudge-id={suggestion.id}
								initial={shouldReduceMotion ? false : { opacity: 0, transform: cardTransform(0, 40) }}
								animate={{ opacity: expanded || index < 3 ? 1 : 0, transform: cardTransform(x, y, scaleX, scale) }}
								exit={stacked
									? { opacity: 0, transform: cardTransform(x, shouldReduceMotion ? y : exitY, scaleX, scale), transition: exitTransition }
									: { opacity: 0, transform: cardTransform(x, shouldReduceMotion ? y : y - NUDGE_CARD_HEIGHT, scaleX, scale) }}
								transition={{ duration: shouldReduceMotion ? 0 : motionDuration.slow, ease: SONNER_STACK_EASING }}
								behind={behind}
								sonnerExitMs={stacked ? shouldReduceMotion ? 0 : SONNER_EXIT_MS : undefined}
								className={cn(
									"relative col-start-1 row-start-1 flex w-max max-w-[calc(100vw-112px)] origin-right items-center justify-self-end gap-1 rounded-lg p-1 text-text-inverse",
									behind ? "pointer-events-none" : null,
								)}
							>
								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-0 rounded-lg"
									style={{
										backgroundColor: behind
											? token(index === 1 ? "color.background.neutral.bold.hovered" : "color.background.neutral.bold.pressed")
											: token("color.background.neutral.bold"),
										boxShadow: token("elevation.shadow.overlay"),
									}}
								/>
								<button
									aria-haspopup={opensDialog ? "dialog" : undefined}
									aria-label={suggestion.ariaLabel ?? suggestion.label}
									className={cn("relative flex min-h-8 min-w-0 items-center gap-1.5 rounded-md px-2 text-left text-sm leading-5 font-medium text-text-inverse hover:bg-white/10 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none active:bg-white/15", behind ? "opacity-0" : null)}
									style={{ transition: contentTransition }}
									onClick={suggestion.onSelect}
									type="button"
								>
									{suggestion.icon ?? <IconTile as="span" aria-hidden className="text-icon-inverse" icon={<AiAgentIcon color={token("color.icon.inverse")} label="" size="small" />} label="" size="xxsmall" variant="transparent" />}
									<span className="min-w-0 truncate">{suggestion.label}</span>
								</button>
								{suggestion.onDismiss ? (
									<button
										aria-label={`Dismiss ${suggestion.label}`}
										className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-md text-icon-inverse hover:bg-white/10 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none active:bg-white/15", behind ? "opacity-0" : null)}
										style={{ transition: contentTransition }}
										onClick={(event) => {
											event.stopPropagation();
											suggestion.onDismiss?.();
										}}
										type="button"
									>
										<CrossIcon color={token("color.icon.inverse")} label="" size="small" />
									</button>
								) : null}
							</NudgeCard>
						);
					})}
				</AnimatePresence>
			</div>
		</motion.div>
	);
}
