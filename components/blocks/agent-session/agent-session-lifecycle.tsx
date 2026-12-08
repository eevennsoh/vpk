"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import StrokeWeightLargeIcon from "@atlaskit/icon/core/stroke-weight-large";
import StatusSuccessIcon from "@atlaskit/icon/core/status-success";
import StatusWarningIcon from "@atlaskit/icon/core/status-warning";

import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { Spinner } from "@/components/ui/spinner";
import { Shimmer } from "@/components/ui/shimmer";
import { cn } from "@/lib/utils";

import type { AgentSessionItem } from "./agent-session-types";
import type { AgentSessionLifecycleEntrance } from "./use-agent-session-tool-call-handoff";
import { AGENT_SESSION_STATUS_LABEL as LIFECYCLE_LABELS } from "./agent-session-long-metadata";
import { motionDuration, motionEase } from "@/lib/motion";

/**
 * Enter is the attention-getting beat, exit gets out of the way. Resolved token
 * values because Motion cannot read `var()` — `duration-normal` +
 * `ease-out-practical` in, `duration-fast` + `ease-in` out. The exit timing
 * lives in the exit variant's own transition; a lone `transition` prop would
 * silently run the exit at the enter timing.
 */
const INDICATOR_ENTER = { duration: 0.15, ease: motionEase.outPractical } as const;
const INDICATOR_EXIT = { duration: 0.1, ease: motionEase.in } as const;
const LABEL_ENTER = { duration: motionDuration.slowest, ease: motionEase.outPractical } as const;
const LABEL_EXIT = { duration: motionDuration.slower, ease: motionEase.in } as const;
const LABEL_BLURRED = { filter: "blur(4px)", opacity: 0 } as const;
/** The long row's glyph re-enters with its label, once the slower label exit has finished. */
const GLYPH_ENTER_AFTER_LABEL = { ...INDICATOR_ENTER, delay: LABEL_EXIT.duration - INDICATOR_EXIT.duration } as const;

/** States that paint the same glyph share a key, so moving between them keeps the glyph still. */
function lifecycleGlyphKey(state: AgentSessionItem["state"]) {
	return state === "ready-for-review" ? "needs-input" : state;
}

/**
 * Completes a transition that has no glyph swap to animate (Needs input ↔ Ready for review),
 * since the glyph's onAnimationComplete never fires when it stays mounted.
 */
function useCompleteUnchangedGlyph(state: AgentSessionItem["state"], complete: (() => void) | undefined) {
	const previousState = useRef(state);
	useEffect(() => {
		const previous = previousState.current;
		previousState.current = state;
		if (previous !== state && lifecycleGlyphKey(previous) === lifecycleGlyphKey(state)) complete?.();
	}, [complete, state]);
}

function IndicatorGlyph({
	compact = false,
	uncontained = false,
	state,
}: Readonly<{ compact?: boolean; uncontained?: boolean; state: AgentSessionItem["state"] }>) {
	switch (state) {
		case "running":
			if (uncontained) return <Spinner className="group-aria-pressed/button:text-icon-selected!" label="" pulse size="default" variant="bloom-avatar" />;
			// Pulse and rotation extend the orb beyond its still-ring bounds.
			// A 16.75px SVG box caps the short row's animated orbit at 12px.
			return (
				<Spinner
					className={cn("group-aria-pressed/button:text-icon-selected!", compact && "size-[16.75px]")}
					label=""
					pulse
					size="xl"
					variant="bloom-avatar"
				/>
			);
		case "needs-input":
		case "ready-for-review":
			if (uncontained) return <span className="inline-flex size-4 items-center justify-center text-icon-information"><StrokeWeightLargeIcon color="currentColor" label="" size="small" /></span>;
			return (
				<IconTile
					aria-hidden="true"
					className="text-icon-information"
					icon={<StrokeWeightLargeIcon color="currentColor" label="" size="small" />}
					iconSize={compact ? "small" : "medium"}
					label=""
					size="small"
					title={LIFECYCLE_LABELS[state]}
					variant="transparent"
				/>
			);
		case "attention":
			if (uncontained) return <span className="inline-flex size-4 items-center justify-center text-icon-warning"><StatusWarningIcon color="currentColor" label="" size="small" /></span>;
			return (
				<IconTile
					aria-hidden="true"
					className="text-icon-warning"
					icon={<StatusWarningIcon color="currentColor" label="" size="small" />}
					iconSize={compact ? "small" : "medium"}
					label=""
					size="small"
					title="Needs attention"
					variant="transparent"
				/>
			);
		case "complete":
			if (uncontained) return <span className="inline-flex size-4 items-center justify-center text-icon-success"><StatusSuccessIcon color="currentColor" label="" size="small" /></span>;
			return (
				<IconTile
					aria-hidden="true"
					className="text-icon-success"
					icon={<StatusSuccessIcon color="currentColor" label="" size="small" />}
					iconSize={compact ? "small" : "medium"}
					label=""
					size="small"
					title={LIFECYCLE_LABELS.complete}
					variant="transparent"
				/>
			);
		default: {
			const exhaustiveState: never = state;
			return exhaustiveState;
		}
	}
}

/**
 * Resting status mark for short rows. Settled states occupy the shared trailing
 * slot so the hover/focus more-actions button can replace them in place.
 */
export function AgentSessionShortLifecycleIcon({
	state,
	accessibleState = state,
	animateTransition = false,
	onTransitionComplete,
	showWorkingSpinner = false,
	showAllStates = false,
	uncontained = false,
	renderGlyph,
}: Readonly<{
	accessibleState?: AgentSessionItem["state"];
	animateTransition?: boolean;
	onTransitionComplete?: () => void;
	showWorkingSpinner?: boolean;
	showAllStates?: boolean;
	/** Use a 16px glyph footprint when no action-swap slot is needed. */
	uncontained?: boolean;
	/** Preserve a consumer's glyph sizes while sharing the exact lifecycle swap. */
	renderGlyph?: (state: AgentSessionItem["state"]) => ReactNode;
	state: AgentSessionItem["state"];
}>) {
	const shouldReduceMotion = useReducedMotion();
	const playMotion = animateTransition && shouldReduceMotion !== true;
	useCompleteUnchangedGlyph(state, playMotion && state === accessibleState ? onTransitionComplete : undefined);
	if (state === "attention" && !animateTransition && !showAllStates) return null;
	if (state === "running" && !animateTransition && !showWorkingSpinner && !showAllStates) return null;

	return (
		<span
			aria-label={LIFECYCLE_LABELS[accessibleState]}
			className={cn("relative grid shrink-0 place-items-center", uncontained ? "size-4" : "size-6")}
			data-agent-session-lifecycle-current={accessibleState}
			data-agent-session-lifecycle-shown={state}
			role="img"
		>
			<AnimatePresence initial={false} mode={playMotion ? "wait" : "sync"}>
				<motion.span
					animate={playMotion ? { opacity: 1, scale: 1 } : undefined}
					aria-hidden="true"
					className="absolute inset-0 grid place-items-center"
					exit={playMotion ? { opacity: 0, scale: 0.6, transition: INDICATOR_EXIT } : undefined}
					initial={playMotion ? { opacity: 0, scale: 0.6 } : false}
					key={lifecycleGlyphKey(state)}
					onAnimationComplete={playMotion && state === accessibleState ? onTransitionComplete : undefined}
					style={playMotion ? { willChange: "opacity, transform" } : undefined}
					transition={playMotion ? INDICATOR_ENTER : { duration: 0 }}
				>
					{renderGlyph ? renderGlyph(state) : <IndicatorGlyph compact state={state} uncontained={uncontained} />}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

export function AgentSessionLifecycleLabel({ state }: Readonly<{ state: AgentSessionItem["state"] }>) {
	const label = LIFECYCLE_LABELS[state];
	return state === "running"
		? <Shimmer as="span" className="text-xs text-text-subtle" duration={1.4} spread={2}>{label}</Shimmer>
		: <span>{label}</span>;
}

export function AgentSessionLifecycleLabelTransition({
	"aria-hidden": ariaHidden,
	animateOnMount = false,
	children,
	className,
	labelKey,
	onEnterComplete,
	reservedLabel,
	shouldReduceMotion,
	visible = true,
}: Readonly<{
	"aria-hidden"?: true;
	animateOnMount?: boolean;
	children: ReactNode;
	className?: string;
	labelKey: string;
	onEnterComplete?: () => void;
	reservedLabel?: string;
	shouldReduceMotion: boolean | null;
	visible?: boolean;
}>) {
	const spanProps = { "aria-hidden": ariaHidden, className, "data-agent-session-lifecycle-label": labelKey };
	const reservation = reservedLabel === undefined ? null : (
		<span aria-hidden="true" className={cn(className, "invisible")} key="reserved-label">{reservedLabel}</span>
	);
	if (shouldReduceMotion) return visible ? <span {...spanProps}>{children}</span> : reservation;

	return (
		<AnimatePresence initial={animateOnMount} mode="wait">
			{visible ? (
				<motion.span
					{...spanProps}
					animate={{ filter: "blur(0px)", opacity: 1 }}
					exit={{ ...LABEL_BLURRED, transition: LABEL_EXIT }}
					initial={LABEL_BLURRED}
					key={labelKey}
					onAnimationComplete={onEnterComplete}
					style={{ willChange: "filter, opacity" }}
					transition={LABEL_ENTER}
				>
					{children}
				</motion.span>
			) : reservation}
		</AnimatePresence>
	);
}

function LifecycleGlyphSlot({ delayEntrance, onAnimationComplete, reducedMotion, state, visible }: Readonly<{
	delayEntrance: boolean;
	onAnimationComplete?: () => void;
	reducedMotion: boolean | null;
	state: AgentSessionItem["state"];
	visible: boolean;
}>) {
	const glyph = <IndicatorGlyph compact state={state} />;
	return (
		<div className="pointer-events-none relative z-10 grid size-6 shrink-0 place-items-center" data-agent-session-lifecycle-glyph={visible && reducedMotion ? true : undefined} data-slot="lifecycle-glyph">
			{reducedMotion ? (visible ? glyph : null) : (
				<AnimatePresence initial={false} mode="wait">
					{visible ? (
						<motion.div
							animate={{ opacity: 1, scale: 1 }}
							data-agent-session-lifecycle-glyph
							exit={{ opacity: 0, scale: 0.6, transition: INDICATOR_EXIT }}
							initial={{ opacity: 0, scale: 0.6 }}
							key={lifecycleGlyphKey(state)}
							onAnimationComplete={onAnimationComplete}
							style={{ willChange: "opacity, transform" }}
							transition={delayEntrance ? GLYPH_ENTER_AFTER_LABEL : INDICATOR_ENTER}
						>
							{glyph}
						</motion.div>
					) : null}
				</AnimatePresence>
			)}
		</div>
	);
}

function resolveLifecycleAppearance({ entrance, label, reducedMotion, visible }: Readonly<{
	entrance?: AgentSessionLifecycleEntrance;
	label: string;
	reducedMotion: boolean | null;
	visible?: boolean;
}>) {
	const waiting = entrance?.phase === "waiting";
	const entering = entrance?.phase === "revealing";
	return {
		entering,
		onEnterComplete: entering ? entrance.onComplete : undefined,
		reservedLabel: waiting ? label : undefined,
		shouldReduceMotion: entering ? false : reducedMotion,
		statusVisible: visible !== false && !waiting,
	};
}

/**
 * Trailing lifecycle indicator for a long-form session row.
 *
 * Unlike Agent List's built-in indicator this one covers `complete` too, with a
 * success check — a title-led row has no other place to say the work landed.
 * The icon scales and the label blurs as each state leaves and enters; Needs input and
 * Ready for review share one glyph, so only the label changes between them.
 *
 * The glyph is a ghost icon button so a click gets the shared selected chrome
 * (blue border, selected background, selected icon) instead of falling through
 * to the row.
 */
export function AgentSessionLifecycle({
	state,
	accessibleState = state,
	entrance,
	onTransitionComplete,
	readOnly = false,
	showLabel = true,
	visible,
}: Readonly<{
	accessibleState?: AgentSessionItem["state"];
	entrance?: AgentSessionLifecycleEntrance;
	onTransitionComplete?: () => void;
	readOnly?: boolean;
	showLabel?: boolean;
	state: AgentSessionItem["state"];
	visible?: boolean;
}>) {
	const reducedMotion = useReducedMotion();
	const [pressed, setPressed] = useState(false);
	const label = LIFECYCLE_LABELS[accessibleState];
	const { entering, onEnterComplete, reservedLabel, shouldReduceMotion, statusVisible } = resolveLifecycleAppearance({ entrance, label, reducedMotion, visible });
	const onGlyphAnimationComplete = showLabel ? onTransitionComplete : (onEnterComplete ?? onTransitionComplete);
	useCompleteUnchangedGlyph(state, !shouldReduceMotion && state === accessibleState ? onTransitionComplete : undefined);
	const content = (
		<div className="relative flex shrink-0 items-center gap-1 text-xs text-text-subtle [&_svg:not([class*='size-'])]:size-3! [&:has([aria-pressed=true])_[data-agent-session-lifecycle-glyph]_svg]:text-icon-selected!">
			<div className="flex shrink-0 items-center gap-1" data-agent-session-lifecycle-state={state}>
				{showLabel ? (
					<AgentSessionLifecycleLabelTransition
						animateOnMount={entering}
						labelKey={state}
						onEnterComplete={onEnterComplete}
						reservedLabel={reservedLabel}
						shouldReduceMotion={shouldReduceMotion}
						visible={statusVisible}
					>
						<AgentSessionLifecycleLabel state={state} />
					</AgentSessionLifecycleLabelTransition>
				) : null}
				<LifecycleGlyphSlot
					delayEntrance={showLabel && !entering}
					onAnimationComplete={state === accessibleState ? onGlyphAnimationComplete : undefined}
					reducedMotion={shouldReduceMotion}
					state={state}
					visible={statusVisible}
				/>
			</div>
			{readOnly || !statusVisible ? null : <Button
				aria-label={label}
				aria-pressed={pressed}
				className="absolute right-0 top-0 size-6 p-0 text-xs shadow-none focus-visible:ring-0"
				data-slot="lifecycle-glyph"
				onClick={(event) => {
					event.stopPropagation();
					setPressed((current) => !current);
				}}
				onPointerDown={(event) => event.stopPropagation()}
				size="icon-compact"
				type="button"
				variant="ghost"
			/>}
		</div>
	);

	if (readOnly) {
		const accessibility = statusVisible ? { "aria-label": label, role: "img" } as const : { "aria-hidden": true } as const;
		return <div {...accessibility} className="flex min-h-6 min-w-6 items-center justify-center">{content}</div>;
	}

	return content;
}
