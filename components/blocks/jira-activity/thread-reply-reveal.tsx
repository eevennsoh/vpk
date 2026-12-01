"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";

import { motionDuration, motionEase } from "@/lib/motion";

const REVEAL = { duration: motionDuration.slow, ease: motionEase.inOut } as const;

/**
 * One stable wrapper for every threaded reply, so a reply can ease between shown and folded without
 * remounting. When a new reply arrives, the previous latest reply folds into the earlier replies as the
 * new one opens below it, both growing from the top edge. Clipping applies only while moving or folded,
 * so a settled reply's focus ring and hover chrome are never cut off.
 */
export function ThreadReplyReveal({ arriving, children, earlier, reduceMotion, shown }: Readonly<{
	arriving: boolean;
	children: ReactNode;
	earlier: boolean;
	reduceMotion: boolean;
	shown: boolean;
}>) {
	const [settled, setSettled] = useState({ shown, moving: arriving });
	let { moving } = settled;
	if (settled.shown !== shown) {
		moving = !reduceMotion;
		setSettled({ shown, moving });
	}
	const folded = !shown && !moving;
	return <motion.div
		animate={{ height: shown ? "auto" : 0, opacity: shown ? 1 : 0 }}
		aria-hidden={!shown || undefined}
		className={moving || !shown ? "-ml-6 overflow-hidden pl-6" : undefined}
		data-jira-activity-earlier-reply={earlier ? "" : undefined}
		data-jira-activity-reply-arrival={arriving ? "" : undefined}
		hidden={folded || undefined}
		inert={!shown || undefined}
		initial={arriving && !reduceMotion ? { height: 0, opacity: 0 } : false}
		onAnimationComplete={() => setSettled((current) => current.moving ? { ...current, moving: false } : current)}
		transition={reduceMotion ? { duration: 0 } : REVEAL}
	>{children}</motion.div>;
}
