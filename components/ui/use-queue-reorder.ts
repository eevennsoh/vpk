"use client";

import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
} from "react";

import { useReducedMotion } from "motion/react";

import { motionDuration } from "@/lib/motion";

export type QueueReorderSource = "pointer" | "keyboard";

export interface QueueReorderEvent {
	id: string;
	fromIndex: number;
	toIndex: number;
	source: QueueReorderSource;
}

export interface QueueSlotMetrics {
	id: string;
	top: number;
	height: number;
}

interface ActiveDragSession {
	pointerId: number;
	id: string;
	fromHandle: boolean;
	startClientY: number;
	lastClientY: number;
	activated: boolean;
	fromIndex: number;
	overIndex: number;
	clampedDy: number;
	startScrollTop: number;
	draggedStride: number;
	isScrollable: boolean;
	listRectTop: number;
	listRectBottom: number;
	slots: QueueSlotMetrics[];
	rows: HTMLElement[];
}

interface PendingDropSettle {
	id: string;
	offset: number;
	rows: HTMLElement[];
}

interface PendingKeyboardFlip {
	movedId: string;
	restoreFocus: boolean;
	previousTops: Map<string, number>;
}

const HANDLE_DRAG_THRESHOLD_PX = 2;
const ROW_DRAG_THRESHOLD_PX = 4;
const AUTOSCROLL_EDGE_PX = 28;
const AUTOSCROLL_MAX_STEP_PX = 6;
const INTERACTIVE_NON_HANDLE_SELECTOR =
	'[data-slot="queue-item-actions"], button:not([data-slot="queue-item-drag-handle"]), a, input, textarea, select, [role="button"]:not([data-slot="queue-item-drag-handle"])';

export function computeQueueDragClampedDy({
	slots,
	fromIndex,
	rawDy,
}: Readonly<{
	slots: ReadonlyArray<QueueSlotMetrics>;
	fromIndex: number;
	rawDy: number;
}>): number {
	const first = slots[0];
	const last = slots[slots.length - 1];
	const dragged = slots[fromIndex];
	if (!first || !last || !dragged) {
		return 0;
	}
	const minDy = first.top - dragged.top;
	const maxDy = last.top + last.height - (dragged.top + dragged.height);
	return Math.max(minDy, Math.min(maxDy, rawDy));
}

export function computeQueueDropTargetIndex({
	slots,
	fromIndex,
	dy,
}: Readonly<{
	slots: ReadonlyArray<QueueSlotMetrics>;
	fromIndex: number;
	dy: number;
}>): number {
	const dragged = slots[fromIndex];
	if (!dragged) {
		return fromIndex;
	}
	let targetIndex = fromIndex;

	if (dy > 0) {
		const draggedBottomY = dragged.top + dragged.height + dy;
		for (let i = fromIndex + 1; i < slots.length; i += 1) {
			const slot = slots[i];
			if (slot && draggedBottomY >= slot.top + slot.height / 2) {
				targetIndex = i;
			}
		}
	} else if (dy < 0) {
		const draggedTopY = dragged.top + dy;
		for (let i = fromIndex - 1; i >= 0; i -= 1) {
			const slot = slots[i];
			if (slot && draggedTopY <= slot.top + slot.height / 2) {
				targetIndex = i;
			}
		}
	}

	return targetIndex;
}

export function computeQueueSiblingShift({
	index,
	fromIndex,
	overIndex,
	draggedStride,
}: Readonly<{
	index: number;
	fromIndex: number;
	overIndex: number;
	draggedStride: number;
}>): number {
	if (index === fromIndex || overIndex === fromIndex) {
		return 0;
	}
	if (overIndex > fromIndex && index > fromIndex && index <= overIndex) {
		return -draggedStride;
	}
	if (overIndex < fromIndex && index >= overIndex && index < fromIndex) {
		return draggedStride;
	}
	return 0;
}

export function computeQueueDropSettleOffset({
	slots,
	fromIndex,
	overIndex,
	clampedDy,
}: Readonly<{
	slots: ReadonlyArray<QueueSlotMetrics>;
	fromIndex: number;
	overIndex: number;
	clampedDy: number;
}>): number {
	const dragged = slots[fromIndex];
	const target = slots[overIndex];
	if (!dragged || !target) {
		return 0;
	}
	const targetSlotTop = overIndex > fromIndex ? target.top + target.height - dragged.height : target.top;
	const currentVisualTop = dragged.top + clampedDy;
	return currentVisualTop - targetSlotTop;
}

function readEasingToken(tokenName: string, fallback: string): string {
	if (typeof window === "undefined") {
		return fallback;
	}
	const value = window.getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
	return value || fallback;
}

function getQueueRows(list: HTMLElement | null): HTMLElement[] {
	if (!list) {
		return [];
	}
	return Array.from(list.querySelectorAll<HTMLElement>("[data-queue-id]"));
}

function findQueueRow(list: HTMLElement | null, id: string): HTMLElement | null {
	return getQueueRows(list).find((row) => row.dataset.queueId === id) ?? null;
}

function computeDraggedStride(slots: ReadonlyArray<QueueSlotMetrics>, fromIndex: number): number {
	const dragged = slots[fromIndex];
	if (!dragged) {
		return 0;
	}
	const next = slots[fromIndex + 1];
	if (next) {
		return next.top - dragged.top;
	}
	const prev = slots[fromIndex - 1];
	if (prev) {
		const gap = dragged.top - (prev.top + prev.height);
		return dragged.height + Math.max(0, gap);
	}
	return dragged.height;
}

function clearRowInlineStyles(rows: ReadonlyArray<HTMLElement>): void {
	for (const row of rows) {
		row.style.transform = "";
		row.style.transition = "";
		row.style.willChange = "";
	}
}

export interface UseQueueReorderOptions {
	listRef: RefObject<HTMLDivElement | null>;
	onReorder?: (event: QueueReorderEvent) => void;
	onDraggingChange?: (draggingId: string | null) => void;
}

export interface UseQueueReorderResult {
	draggingId: string | null;
	isScrollable: boolean;
	isReorderable: boolean;
	startItemPointerDown: (event: ReactPointerEvent<HTMLElement>, id: string, fromHandle: boolean) => void;
	handleItemKeyDown: (event: ReactKeyboardEvent<HTMLElement>, id: string) => void;
}

export function useQueueReorder({
	listRef,
	onReorder,
	onDraggingChange,
}: Readonly<UseQueueReorderOptions>): UseQueueReorderResult {
	const shouldReduceMotion = useReducedMotion();
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [isScrollable, setIsScrollable] = useState(false);
	const [keyboardMoveTick, setKeyboardMoveTick] = useState(0);

	const onReorderRef = useRef(onReorder);
	const onDraggingChangeRef = useRef(onDraggingChange);
	const shouldReduceMotionRef = useRef(shouldReduceMotion);
	const sessionRef = useRef<ActiveDragSession | null>(null);
	const pendingSettleRef = useRef<PendingDropSettle | null>(null);
	const pendingKeyboardFlipRef = useRef<PendingKeyboardFlip | null>(null);
	const activeAnimationsRef = useRef<Animation[]>([]);
	const autoScrollRafRef = useRef<number | null>(null);
	const cleanupListenersRef = useRef<(() => void) | null>(null);

	useEffect(() => {
		onReorderRef.current = onReorder;
		onDraggingChangeRef.current = onDraggingChange;
		shouldReduceMotionRef.current = shouldReduceMotion;
	});

	const cancelActiveAnimations = useCallback(() => {
		for (const animation of activeAnimationsRef.current) {
			animation.cancel();
		}
		activeAnimationsRef.current = [];
	}, []);

	const stopAutoScroll = useCallback(() => {
		if (autoScrollRafRef.current !== null) {
			window.cancelAnimationFrame(autoScrollRafRef.current);
			autoScrollRafRef.current = null;
		}
	}, []);

	const applySessionTransforms = useCallback((session: ActiveDragSession, siblingTransition: boolean) => {
		const draggedRow = session.rows[session.fromIndex];
		if (draggedRow) {
			draggedRow.style.transition = "none";
			draggedRow.style.willChange = "transform";
			draggedRow.style.transform = `translate3d(0, ${session.clampedDy}px, 0)`;
		}

		const transitionValue =
			siblingTransition && !shouldReduceMotionRef.current
				? "transform var(--duration-normal) var(--ease-out-practical)"
				: "none";

		for (let i = 0; i < session.rows.length; i += 1) {
			if (i === session.fromIndex) {
				continue;
			}
			const row = session.rows[i];
			if (!row) {
				continue;
			}
			const shift = computeQueueSiblingShift({
				index: i,
				fromIndex: session.fromIndex,
				overIndex: session.overIndex,
				draggedStride: session.draggedStride,
			});
			row.style.willChange = "transform";
			row.style.transition = transitionValue;
			row.style.transform = shift === 0 ? "translate3d(0, 0, 0)" : `translate3d(0, ${shift}px, 0)`;
		}
	}, []);

	const updateDragForClientY = useCallback(
		(session: ActiveDragSession, clientY: number) => {
			const list = listRef.current;
			if (!list) {
				return;
			}
			session.lastClientY = clientY;
			const scrollDelta = list.scrollTop - session.startScrollTop;
			const rawDy = clientY - session.startClientY + scrollDelta;
			session.clampedDy = computeQueueDragClampedDy({
				slots: session.slots,
				fromIndex: session.fromIndex,
				rawDy,
			});
			const nextOverIndex = computeQueueDropTargetIndex({
				slots: session.slots,
				fromIndex: session.fromIndex,
				dy: session.clampedDy,
			});
			const overChanged = nextOverIndex !== session.overIndex;
			session.overIndex = nextOverIndex;

			const draggedRow = session.rows[session.fromIndex];
			if (draggedRow) {
				draggedRow.style.transform = `translate3d(0, ${session.clampedDy}px, 0)`;
			}

			if (overChanged) {
				applySessionTransforms(session, true);
			}
		},
		[applySessionTransforms, listRef],
	);

	const ensureAutoScroll = useCallback(
		(session: ActiveDragSession) => {
			if (!session.isScrollable || autoScrollRafRef.current !== null) {
				return;
			}

			const step = () => {
				const active = sessionRef.current;
				const list = listRef.current;
				if (!active || !active.activated || !list) {
					autoScrollRafRef.current = null;
					return;
				}

				const topDistance = active.lastClientY - active.listRectTop;
				const bottomDistance = active.listRectBottom - active.lastClientY;
				let delta = 0;

				if (topDistance < AUTOSCROLL_EDGE_PX && list.scrollTop > 0) {
					const ratio = Math.min(1, Math.max(0, (AUTOSCROLL_EDGE_PX - topDistance) / AUTOSCROLL_EDGE_PX));
					delta = -Math.max(1, Math.round(ratio * AUTOSCROLL_MAX_STEP_PX));
				} else if (bottomDistance < AUTOSCROLL_EDGE_PX && list.scrollTop < list.scrollHeight - list.clientHeight) {
					const ratio = Math.min(1, Math.max(0, (AUTOSCROLL_EDGE_PX - bottomDistance) / AUTOSCROLL_EDGE_PX));
					delta = Math.max(1, Math.round(ratio * AUTOSCROLL_MAX_STEP_PX));
				}

				if (delta === 0) {
					autoScrollRafRef.current = null;
					return;
				}

				const previousScrollTop = list.scrollTop;
				list.scrollTop = previousScrollTop + delta;
				if (list.scrollTop === previousScrollTop) {
					autoScrollRafRef.current = null;
					return;
				}

				updateDragForClientY(active, active.lastClientY);
				autoScrollRafRef.current = window.requestAnimationFrame(step);
			};

			autoScrollRafRef.current = window.requestAnimationFrame(step);
		},
		[listRef, updateDragForClientY],
	);

	const finishDrag = useCallback(
		(commit: boolean) => {
			stopAutoScroll();
			cleanupListenersRef.current?.();
			cleanupListenersRef.current = null;

			const session = sessionRef.current;
			sessionRef.current = null;
			if (!session || !session.activated) {
				return;
			}

			cancelActiveAnimations();

			const targetIndex = commit ? session.overIndex : session.fromIndex;
			const settleOffset = computeQueueDropSettleOffset({
				slots: session.slots,
				fromIndex: session.fromIndex,
				overIndex: targetIndex,
				clampedDy: session.clampedDy,
			});

			pendingSettleRef.current = {
				id: session.id,
				offset: settleOffset,
				rows: session.rows,
			};

			if (commit && targetIndex !== session.fromIndex) {
				onReorderRef.current?.({
					id: session.id,
					fromIndex: session.fromIndex,
					toIndex: targetIndex,
					source: "pointer",
				});
			}

			setDraggingId(null);
			setIsScrollable(false);
			onDraggingChangeRef.current?.(null);
		},
		[cancelActiveAnimations, stopAutoScroll],
	);

	useEffect(() => {
		return () => {
			stopAutoScroll();
			cleanupListenersRef.current?.();
			cleanupListenersRef.current = null;
			cancelActiveAnimations();
			if (sessionRef.current?.rows) {
				clearRowInlineStyles(sessionRef.current.rows);
			}
			sessionRef.current = null;
		};
	}, [cancelActiveAnimations, stopAutoScroll]);

	useLayoutEffect(() => {
		const list = listRef.current;
		const pendingSettle = pendingSettleRef.current;
		if (pendingSettle && draggingId === null) {
			pendingSettleRef.current = null;
			clearRowInlineStyles(pendingSettle.rows);
			clearRowInlineStyles(getQueueRows(list));

			if (!shouldReduceMotion && Math.abs(pendingSettle.offset) >= 0.5) {
				const settledRow = findQueueRow(list, pendingSettle.id);
				if (settledRow && typeof settledRow.animate === "function") {
					const animation = settledRow.animate(
						[
							{ transform: `translate3d(0, ${pendingSettle.offset}px, 0)` },
							{ transform: "translate3d(0, 0, 0)" },
						],
						{
							duration: motionDuration.normal * 1000,
							easing: readEasingToken("--ease-out-practical", "ease-out"),
						},
					);
					activeAnimationsRef.current.push(animation);
				}
			}
		}

		const pendingKeyboardFlip = pendingKeyboardFlipRef.current;
		if (pendingKeyboardFlip) {
			pendingKeyboardFlipRef.current = null;
			const rows = getQueueRows(list);
			if (!shouldReduceMotion) {
				const easing = readEasingToken("--ease-out-practical", "ease-out");
				for (const row of rows) {
					const id = row.dataset.queueId ?? "";
					const previousTop = pendingKeyboardFlip.previousTops.get(id);
					const nextTop = row.offsetTop;
					if (previousTop === undefined || previousTop === nextTop || typeof row.animate !== "function") {
						continue;
					}
					const animation = row.animate(
						[{ transform: `translate3d(0, ${previousTop - nextTop}px, 0)` }, { transform: "translate3d(0, 0, 0)" }],
						{
							duration: motionDuration.normal * 1000,
							easing,
						},
					);
					activeAnimationsRef.current.push(animation);
				}
			}

			if (pendingKeyboardFlip.restoreFocus) {
				const movedRow = findQueueRow(list, pendingKeyboardFlip.movedId);
				const handle = movedRow?.querySelector<HTMLElement>('[data-slot="queue-item-drag-handle"]');
				if (handle && document.activeElement !== handle) {
					handle.focus({ preventScroll: true });
				}
			}
		}
	}, [draggingId, keyboardMoveTick, listRef, shouldReduceMotion]);

	const startItemPointerDown = useCallback(
		(event: ReactPointerEvent<HTMLElement>, id: string, fromHandle: boolean) => {
			if (!onReorderRef.current) {
				return;
			}
			if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey) {
				return;
			}
			if (event.pointerType === "touch" && !fromHandle) {
				return;
			}
			if (!fromHandle && event.target instanceof Element && event.target.closest(INTERACTIVE_NON_HANDLE_SELECTOR)) {
				return;
			}

			const list = listRef.current;
			if (!list) {
				return;
			}
			const rows = getQueueRows(list);
			if (rows.length < 2) {
				return;
			}
			const fromIndex = rows.findIndex((row) => row.dataset.queueId === id);
			if (fromIndex === -1) {
				return;
			}

			// Cancel any previous incomplete listener set before starting a new gesture.
			cleanupListenersRef.current?.();
			cleanupListenersRef.current = null;
			stopAutoScroll();
			cancelActiveAnimations();
			clearRowInlineStyles(rows);

			if (fromHandle) {
				event.preventDefault();
			}

			const slots: QueueSlotMetrics[] = rows.map((row) => ({
				id: row.dataset.queueId ?? "",
				top: row.offsetTop,
				height: row.offsetHeight,
			}));
			const listRect = list.getBoundingClientRect();
			const scrollable = list.scrollHeight > list.clientHeight + 1;

			const session: ActiveDragSession = {
				pointerId: event.pointerId,
				id,
				fromHandle,
				startClientY: event.clientY,
				lastClientY: event.clientY,
				activated: false,
				fromIndex,
				overIndex: fromIndex,
				clampedDy: 0,
				startScrollTop: list.scrollTop,
				draggedStride: computeDraggedStride(slots, fromIndex),
				isScrollable: scrollable,
				listRectTop: listRect.top,
				listRectBottom: listRect.bottom,
				slots,
				rows,
			};
			sessionRef.current = session;

			const threshold = fromHandle ? HANDLE_DRAG_THRESHOLD_PX : ROW_DRAG_THRESHOLD_PX;

			const handleWindowPointerMove = (moveEvent: PointerEvent) => {
				const active = sessionRef.current;
				if (!active || moveEvent.pointerId !== active.pointerId) {
					return;
				}
				if (!active.activated) {
					if (Math.abs(moveEvent.clientY - active.startClientY) < threshold) {
						return;
					}
					active.activated = true;
					if (typeof window !== "undefined") {
						window.getSelection?.()?.removeAllRanges();
					}
					setIsScrollable(active.isScrollable);
					setDraggingId(active.id);
					onDraggingChangeRef.current?.(active.id);
					applySessionTransforms(active, false);
				}

				moveEvent.preventDefault();
				updateDragForClientY(active, moveEvent.clientY);

				if (active.isScrollable) {
					const nearTop = moveEvent.clientY < active.listRectTop + AUTOSCROLL_EDGE_PX;
					const nearBottom = moveEvent.clientY > active.listRectBottom - AUTOSCROLL_EDGE_PX;
					if (nearTop || nearBottom) {
						ensureAutoScroll(active);
					}
				}
			};

			const handleWindowPointerUp = (upEvent: PointerEvent) => {
				const active = sessionRef.current;
				if (!active || upEvent.pointerId !== active.pointerId) {
					return;
				}
				finishDrag(true);
			};

			const handleWindowPointerCancel = (cancelEvent: PointerEvent) => {
				const active = sessionRef.current;
				if (!active || cancelEvent.pointerId !== active.pointerId) {
					return;
				}
				finishDrag(false);
			};

			const handleWindowKeyDown = (keyEvent: KeyboardEvent) => {
				if (keyEvent.key !== "Escape") {
					return;
				}
				const active = sessionRef.current;
				if (!active || !active.activated) {
					return;
				}
				keyEvent.preventDefault();
				finishDrag(false);
			};

			const handleWindowBlur = () => {
				if (sessionRef.current) {
					finishDrag(false);
				}
			};

			window.addEventListener("pointermove", handleWindowPointerMove, { passive: false });
			window.addEventListener("pointerup", handleWindowPointerUp);
			window.addEventListener("pointercancel", handleWindowPointerCancel);
			window.addEventListener("keydown", handleWindowKeyDown);
			window.addEventListener("blur", handleWindowBlur);

			cleanupListenersRef.current = () => {
				window.removeEventListener("pointermove", handleWindowPointerMove);
				window.removeEventListener("pointerup", handleWindowPointerUp);
				window.removeEventListener("pointercancel", handleWindowPointerCancel);
				window.removeEventListener("keydown", handleWindowKeyDown);
				window.removeEventListener("blur", handleWindowBlur);
			};
		},
		[applySessionTransforms, cancelActiveAnimations, ensureAutoScroll, finishDrag, listRef, stopAutoScroll, updateDragForClientY],
	);

	const handleItemKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLElement>, id: string) => {
			if (!onReorderRef.current) {
				return;
			}
			if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
				return;
			}

			const list = listRef.current;
			const rows = getQueueRows(list);
			const fromIndex = rows.findIndex((row) => row.dataset.queueId === id);
			if (fromIndex === -1) {
				return;
			}

			const targetIndex = event.key === "ArrowUp" ? fromIndex - 1 : fromIndex + 1;
			if (targetIndex < 0 || targetIndex >= rows.length) {
				return;
			}

			event.preventDefault();
			cancelActiveAnimations();
			const previousTops = new Map<string, number>();
			for (const row of rows) {
				const rowId = row.dataset.queueId ?? "";
				previousTops.set(rowId, row.offsetTop);
			}

			pendingKeyboardFlipRef.current = {
				movedId: id,
				restoreFocus: true,
				previousTops,
			};

			onReorderRef.current({
				id,
				fromIndex,
				toIndex: targetIndex,
				source: "keyboard",
			});
			setKeyboardMoveTick((tick) => tick + 1);
		},
		[cancelActiveAnimations, listRef],
	);

	return {
		draggingId,
		isScrollable,
		isReorderable: Boolean(onReorder),
		startItemPointerDown,
		handleItemKeyDown,
	};
}
