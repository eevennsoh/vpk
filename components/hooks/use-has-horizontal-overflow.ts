"use client";

import { useCallback, useEffect, useRef, useState, type RefCallback } from "react";

const HORIZONTAL_OVERFLOW_EDGE_THRESHOLD = 2;
// Matches the bento carousel `gap-3` (0.75rem) between cards.
const BENTO_CAROUSEL_GAP_PX = 12;

export interface HasHorizontalOverflowResult<T extends HTMLElement> {
	/** Attach to the horizontally scrolling element. */
	ref: RefCallback<T>;
	canScrollLeft: boolean;
	canScrollRight: boolean;
	/** Scroll by ~one card (measured at runtime) in the given direction. */
	scrollByDir: (direction: -1 | 1) => void;
	/** Jump back to the start (e.g. when the deck swaps). */
	scrollToStart: () => void;
}

interface HorizontalOverflowState {
	canScrollLeft: boolean;
	canScrollRight: boolean;
}

const INITIAL_OVERFLOW_STATE: HorizontalOverflowState = {
	canScrollLeft: false,
	canScrollRight: false,
};

/**
 * Tracks horizontal scroll position of an overflow-x element and reports whether
 * it can scroll further left/right. Uses a passive scroll listener, ResizeObserver
 * on the container and its direct children, and rAF-coalesced measurements without
 * per-render layout reads. Shared by the studio and agent-config bento carousels.
 */
export function useHasHorizontalOverflow<T extends HTMLElement>(
	options?: Readonly<{ edgeThreshold?: number; reduceMotion?: boolean }>,
): HasHorizontalOverflowResult<T> {
	const edgeThreshold = options?.edgeThreshold ?? HORIZONTAL_OVERFLOW_EDGE_THRESHOLD;
	const reduceMotion = options?.reduceMotion ?? false;
	const elementRef = useRef<T | null>(null);
	const frameRef = useRef<number | null>(null);
	const [element, setElement] = useState<T | null>(null);
	const [scrollState, setScrollState] = useState<HorizontalOverflowState>(INITIAL_OVERFLOW_STATE);

	const updateScrollState = useCallback(() => {
		const node = elementRef.current;
		if (!node) {
			setScrollState((prev) =>
				!prev.canScrollLeft && !prev.canScrollRight ? prev : INITIAL_OVERFLOW_STATE,
			);
			return;
		}

		const maxScrollLeft = node.scrollWidth - node.clientWidth;
		const nextCanScrollLeft = node.scrollLeft > edgeThreshold;
		const nextCanScrollRight = node.scrollLeft < maxScrollLeft - edgeThreshold;

		setScrollState((prev) =>
			prev.canScrollLeft === nextCanScrollLeft && prev.canScrollRight === nextCanScrollRight
				? prev
				: { canScrollLeft: nextCanScrollLeft, canScrollRight: nextCanScrollRight },
		);
	}, [edgeThreshold]);

	const scheduleUpdate = useCallback(() => {
		if (typeof window === "undefined") {
			return;
		}
		if (frameRef.current !== null) {
			return;
		}
		frameRef.current = window.requestAnimationFrame(() => {
			frameRef.current = null;
			updateScrollState();
		});
	}, [updateScrollState]);

	const ref = useCallback<RefCallback<T>>((node) => {
		elementRef.current = node;
		setElement(node);
	}, []);

	useEffect(() => {
		if (!element) {
			return undefined;
		}

		element.addEventListener("scroll", scheduleUpdate, { passive: true });
		scheduleUpdate();

		if (typeof ResizeObserver === "undefined") {
			window.addEventListener("resize", scheduleUpdate, { passive: true });

			return () => {
				element.removeEventListener("scroll", scheduleUpdate);
				window.removeEventListener("resize", scheduleUpdate);
				if (frameRef.current !== null) {
					window.cancelAnimationFrame(frameRef.current);
					frameRef.current = null;
				}
			};
		}

		const observedChildren = new Set<Element>();
		const resizeObserver = new ResizeObserver(scheduleUpdate);
		resizeObserver.observe(element);

		const syncChildObservers = () => {
			const currentChildren = new Set<Element>(Array.from(element.children));
			for (const tracked of observedChildren) {
				if (!currentChildren.has(tracked)) {
					resizeObserver.unobserve(tracked);
					observedChildren.delete(tracked);
				}
			}
			for (const child of currentChildren) {
				if (!observedChildren.has(child)) {
					resizeObserver.observe(child);
					observedChildren.add(child);
				}
			}
		};

		syncChildObservers();

		const mutationObserver =
			typeof MutationObserver === "undefined"
				? null
				: new MutationObserver(() => {
					syncChildObservers();
					scheduleUpdate();
				});
		mutationObserver?.observe(element, { childList: true });

		return () => {
			element.removeEventListener("scroll", scheduleUpdate);
			resizeObserver.disconnect();
			mutationObserver?.disconnect();
			observedChildren.clear();
			if (frameRef.current !== null) {
				window.cancelAnimationFrame(frameRef.current);
				frameRef.current = null;
			}
		};
	}, [element, scheduleUpdate]);

	const scrollByDir = useCallback(
		(direction: -1 | 1) => {
			const node = elementRef.current;
			if (!node) return;

			const firstCard = node.firstElementChild as HTMLElement | null;
			const step = firstCard ? firstCard.offsetWidth + BENTO_CAROUSEL_GAP_PX : node.clientWidth;
			const previousScrollLeft = node.scrollLeft;

			node.scrollBy({ left: step * direction, behavior: reduceMotion ? "auto" : "smooth" });

			if (reduceMotion) {
				updateScrollState();
				return;
			}

			// Fallback: if smooth scroll was a no-op (interrupted/unsupported), jump instantly.
			window.setTimeout(() => {
				if (node.scrollLeft !== previousScrollLeft) return;
				node.scrollBy({ left: step * direction });
				updateScrollState();
			}, 150);
		},
		[reduceMotion, updateScrollState],
	);

	const scrollToStart = useCallback(() => {
		const node = elementRef.current;
		if (!node) return;
		node.scrollLeft = 0;
		updateScrollState();
	}, [updateScrollState]);

	return {
		ref,
		canScrollLeft: element !== null && scrollState.canScrollLeft,
		canScrollRight: element !== null && scrollState.canScrollRight,
		scrollByDir,
		scrollToStart,
	};
}
