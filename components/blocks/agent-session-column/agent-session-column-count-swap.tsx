"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion, type Transition } from "motion/react";

import { MonitorIcon } from "@/components/ui/vpk-icons";
import TextMorphing from "@/components/visual/text-morphing";
import type { TextMorphConfig } from "@/components/visual/text-morphing/data";
import { motionEase } from "@/lib/motion";

// Keep the number visible through brief gaps between arrival batches.
// Each increase restarts this window before the local icon returns.
const COUNT_SETTLE_MS = 4_000;

const SWAP_ENTER: Transition = { duration: 0.15, ease: motionEase.outPractical }; // duration-normal + ease-out-practical
const SWAP_EXIT: Transition = { duration: 0.1, ease: motionEase.in }; // duration-fast + ease-in
const SWAP_REDUCED: Transition = { duration: 0 };

/** Both column presentations roll the same digit slots when the session total changes. */
const HEAD_COUNT_MORPH: TextMorphConfig = {
	variant: "slots",
	animation: "snappy",
	driftX: 0,
	driftY: 0,
	trend: 0,
	stagger: 0.02,
	initial: false,
	autoSize: true,
};

export function AgentSessionColumnCountMorph({
	count,
	initialCount = count,
}: Readonly<{ count: number; initialCount?: number }>) {
	const [startCount, setStartCount] = useState(initialCount === count ? null : initialCount);

	useEffect(() => {
		if (startCount === null) return;
		// A rebuilt header mounts at the previous value so the same slots can roll to the new one.
		const frame = window.requestAnimationFrame(() => setStartCount(null));
		return () => window.cancelAnimationFrame(frame);
	}, [startCount]);

	return <TextMorphing className="tabular-nums" config={HEAD_COUNT_MORPH} text={String(startCount ?? count)} />;
}

export function useSessionCountMotion(count: number, presentation: string) {
	const [change, setChange] = useState({ count, presentation, initialCount: count, risingCount: false });
	if (count !== change.count || presentation !== change.presentation) {
		setChange({
			count,
			presentation,
			initialCount: presentation === change.presentation ? count : change.count,
			risingCount: count === change.count ? change.risingCount : count > change.count,
		});
	}
	const { initialCount, risingCount } = change;

	useEffect(() => {
		if (!risingCount) return;
		const timeoutId = window.setTimeout(() => {
			setChange((current) => current.count === count ? { ...current, risingCount: false } : current);
		}, COUNT_SETTLE_MS);
		return () => window.clearTimeout(timeoutId);
	}, [count, risingCount]);

	return { initialCount, risingCount };
}

export function AgentSessionColumnCountSwap({
	children,
	reducedMotion,
	rising,
}: Readonly<{
	children: ReactNode;
	reducedMotion: boolean | null;
	rising: boolean;
}>) {
	return (
		<span className="grid h-full w-full place-items-center">
			<motion.span
				animate={{
					opacity: rising ? 1 : 0,
					transform: reducedMotion ? "none" : rising ? "translateY(0px)" : "translateY(-4px)",
				}}
				className="col-start-1 row-start-1 flex items-center justify-center"
				data-agent-session-column-number=""
				initial={false}
				transition={reducedMotion ? SWAP_REDUCED : rising ? SWAP_ENTER : SWAP_EXIT}
			>
				{children}
			</motion.span>
			<motion.span
				animate={{
					opacity: rising ? 0 : 1,
					transform: reducedMotion ? "none" : rising ? "translateY(4px)" : "translateY(0px)",
				}}
				className="col-start-1 row-start-1 flex items-center justify-center"
				data-agent-session-column-local-icon=""
				initial={false}
				transition={reducedMotion ? SWAP_REDUCED : rising ? SWAP_EXIT : SWAP_ENTER}
			>
				<MonitorIcon className="text-icon-subtle" label="" size="small" />
			</motion.span>
		</span>
	);
}
