"use client";

import { useEffect, useState, type RefObject } from "react";

const WORKING_REVEAL_DELAY_MS = 600;

type ToolCallPhase = "idle" | "waiting" | "revealing" | "tool-calls";

export type AgentSessionLifecycleEntrance = Readonly<{
	phase: "waiting" | "revealing";
	onComplete: () => void;
}>;

export type ToolCallHandoff = Readonly<{
	showToolCalls: boolean;
	reducedMotion: boolean;
	lifecycleEntrance?: AgentSessionLifecycleEntrance;
	onWorkingActivityComplete?: () => void;
}>;

export function useAgentSessionToolCallHandoff({ cardRef, onWorkingActivityComplete, reducedMotion, revealLifecycle, sessionId, working }: Readonly<{
	cardRef: RefObject<HTMLElement | null>;
	onWorkingActivityComplete?: (itemId: string) => void;
	reducedMotion: boolean;
	revealLifecycle: boolean;
	sessionId: string | undefined;
	working: boolean;
}>): ToolCallHandoff | undefined {
	const [handoff, setHandoff] = useState<{ sessionId: string | undefined; working: boolean; phase: ToolCallPhase }>({
		sessionId,
		working,
		phase: working ? "waiting" : "idle",
	});
	const { phase } = handoff;
	if (handoff.sessionId !== sessionId || handoff.working !== working) {
		setHandoff({ sessionId, working, phase: working ? "waiting" : "idle" });
	} else if (phase === "revealing" && (reducedMotion || !revealLifecycle)) {
		setHandoff({ ...handoff, phase: "tool-calls" });
	}

	useEffect(() => {
		const card = cardRef.current;
		if (sessionId === undefined || phase !== "waiting" || !card) return;

		const nextPhase = !reducedMotion && revealLifecycle ? "revealing" : "tool-calls";
		let timeout: number | undefined;
		const observer = new IntersectionObserver(([entry]) => {
			window.clearTimeout(timeout);
			if (!entry?.isIntersecting) return;
			timeout = window.setTimeout(() => {
				setHandoff((current) => current.sessionId === sessionId && current.phase === "waiting"
					? { ...current, phase: nextPhase }
					: current);
			}, WORKING_REVEAL_DELAY_MS);
		});
		observer.observe(card);
		return () => {
			observer.disconnect();
			window.clearTimeout(timeout);
		};
	}, [cardRef, phase, reducedMotion, revealLifecycle, sessionId]);

	if (sessionId === undefined || phase === "idle") return undefined;
	return {
		showToolCalls: phase === "tool-calls",
		reducedMotion,
		lifecycleEntrance: revealLifecycle && (phase === "waiting" || phase === "revealing")
			? {
				phase,
				onComplete: () => setHandoff((current) => current.sessionId === sessionId && current.phase === "revealing"
					? { ...current, phase: "tool-calls" }
					: current),
			}
			: undefined,
		onWorkingActivityComplete: onWorkingActivityComplete ? () => onWorkingActivityComplete(sessionId) : undefined,
	};
}
