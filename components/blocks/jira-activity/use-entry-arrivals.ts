"use client";

import { useState } from "react";

import { motionDuration, motionEase } from "@/lib/motion";

/**
 * Entries created after the feed mounted, so only genuinely new activity
 * (a posted comment, an agent update) enters — not entries revealed by a
 * filter, sort or "show more", which existed all along. `untimed` counts any
 * entry that joins after mount, for projected items whose timestamps are synthetic.
 */
export function useEntryArrivals(entries: readonly Readonly<{ id: string; createdAtMs?: number }>[], { untimed = false }: Readonly<{ untimed?: boolean }> = {}): readonly [ReadonlySet<string>, (id: string) => void] {
	const [mountedAtMs] = useState(() => Date.now());
	const [seen, setSeen] = useState(() => ({ ids: new Set(entries.map((entry) => entry.id)), arrivals: new Set<string>() }));
	const fresh = entries.filter((entry) => !seen.ids.has(entry.id));
	if (fresh.length > 0) {
		const arrivals = new Set(seen.arrivals);
		for (const entry of fresh) if (untimed || (entry.createdAtMs !== undefined && entry.createdAtMs >= mountedAtMs)) arrivals.add(entry.id);
		setSeen({ ids: new Set([...seen.ids, ...fresh.map((entry) => entry.id)]), arrivals });
		return [arrivals, settle];
	}
	return [seen.arrivals, settle];

	/** An arrived entry drops its clipping once it has opened, so hover plates and focus rings can overflow again. */
	function settle(id: string) {
		setSeen((current) => current.arrivals.has(id) ? { ...current, arrivals: new Set([...current.arrivals].filter((candidate) => candidate !== id)) } : current);
	}
}

/**
 * The timeline grows downward: a new entry opens its gap from the top, pushing
 * the entries below it down, then its content fades in once there is room.
 */
export const ENTRY_ARRIVAL = {
	initial: { height: 0, opacity: 0 },
	animate: { height: "auto", opacity: 1 },
	transition: {
		height: { duration: motionDuration.slow, ease: motionEase.inOut },
		opacity: { duration: motionDuration.medium, ease: motionEase.outPractical, delay: motionDuration.fast },
	},
} as const;
