"use client";

import {
	createContext,
	memo,
	use,
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type ComponentProps,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
	type Ref,
} from "react";

import ChevronDownIcon from "@atlaskit/icon/core/chevron-down";
import DragHandleVerticalIcon from "@atlaskit/icon/core/drag-handle-vertical";
import { AnimatePresence, motion, type Variants } from "motion/react";

import { Icon } from "@/components/ui/icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
	useQueueReorder,
	type QueueReorderEvent,
} from "@/components/ui/use-queue-reorder";
import TextMorphing from "@/components/visual/text-morphing";
import type { TextMorphConfig } from "@/components/visual/text-morphing/data";
import { motionDuration, motionEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface QueueReorderContextValue {
	draggingId: string | null;
	isListDragging: boolean;
	isReorderable: boolean;
	startItemPointerDown: (event: ReactPointerEvent<HTMLElement>, id: string, fromHandle: boolean) => void;
	handleItemKeyDown: (event: ReactKeyboardEvent<HTMLElement>, id: string) => void;
}

const NOOP_REORDER_CONTEXT: QueueReorderContextValue = {
	draggingId: null,
	isListDragging: false,
	isReorderable: false,
	startItemPointerDown: () => {},
	handleItemKeyDown: () => {},
};

const QueueReorderContext = createContext<QueueReorderContextValue>(NOOP_REORDER_CONTEXT);
const QueueItemIdContext = createContext<string | undefined>(undefined);

export const queueDragHandleVariants: Variants = {
	rest: {
		marginRight: -8,
		opacity: 0,
		transform: "translateX(-4px) scale(0.92)",
		width: 0,
		transition: { duration: motionDuration.fast, ease: motionEase.out },
	},
	hover: {
		marginRight: 0,
		opacity: 1,
		transform: "translateX(0px) scale(1)",
		width: 12,
		transition: { type: "spring", stiffness: 420, damping: 32, mass: 0.7 },
	},
};

const PROJECT_BUTTER_COUNT_MORPH: TextMorphConfig = {
	variant: "slots",
	animation: "snappy",
	driftX: 0,
	driftY: 0,
	trend: 0,
	stagger: 0.02,
	initial: false,
	autoSize: true,
};

const PROJECT_BUTTER_REMOVING_ANIMATE = {
	marginBottom: -2,
	maxHeight: 0,
	opacity: 0,
	paddingBottom: 0,
	paddingTop: 0,
	x: -8,
};

function getProjectButterItemAnimate(isRemoving: boolean, isDragging: boolean) {
	if (isRemoving) {
		return PROJECT_BUTTER_REMOVING_ANIMATE;
	}
	return isDragging ? "hover" : "rest";
}

function getProjectButterItemClassName({
	isEditing,
	isDragging,
	isRemoving,
	isArriving,
	isReorderable,
	className,
}: {
	isEditing: boolean;
	isDragging: boolean;
	isRemoving: boolean;
	isArriving: boolean;
	isReorderable: boolean;
	className?: string;
}) {
	return cn(
		"group/queue-row group relative flex h-8 w-full flex-col justify-center gap-1 rounded-lg bg-transparent pr-1 pl-2 text-xs leading-4 font-normal text-text-subtle transition-[background-color,box-shadow] duration-xxshort ease-out-practical",
		"hover:bg-muted has-[:focus-visible]:bg-muted",
		"group-data-[dragging=true]/queue-list:hover:bg-transparent",
		isReorderable && !isRemoving ? "cursor-grab" : null,
		isEditing ? "bg-muted" : null,
		isDragging ? "cursor-grabbing! bg-surface! shadow-2xl!" : null,
		isRemoving ? "pointer-events-none min-h-0 overflow-hidden" : null,
		isArriving ? "opacity-0" : null,
		className,
	);
}

export interface ProjectButterQueueItemProps extends ComponentProps<typeof motion.li> {
	itemId?: string;
	isDragging?: boolean;
	isEditing?: boolean;
	isRemoving?: boolean;
	isArriving?: boolean;
}

export function ProjectButterQueueItem({
	className,
	itemId,
	isDragging = false,
	isEditing = false,
	isRemoving = false,
	isArriving = false,
	children,
	onPointerDown,
	...props
}: Readonly<ProjectButterQueueItemProps>) {
	const reorder = use(QueueReorderContext);
	const dataQueueId = (props as Record<string, unknown>)["data-queue-id"];
	const resolvedId = itemId ?? (typeof dataQueueId === "string" ? dataQueueId : undefined);
	const itemIsDragging = isDragging || (resolvedId !== undefined && reorder.draggingId === resolvedId);
	const suppressHover = isRemoving || (reorder.isListDragging && !itemIsDragging);

	const handleRowPointerDown = useCallback(
		(event: ReactPointerEvent<HTMLLIElement>) => {
			onPointerDown?.(event);
			if (event.defaultPrevented || isRemoving || !resolvedId || !reorder.isReorderable) {
				return;
			}
			reorder.startItemPointerDown(event, resolvedId, false);
		},
		[isRemoving, onPointerDown, reorder, resolvedId],
	);

	// Omit data-queue-id from the inner motion.div so only the sortable <li> carries it.
	const innerProps = { ...props } as Record<string, unknown>;
	delete innerProps["data-queue-id"];

	return (
		<li
			className={cn(
				"relative list-none rounded-lg",
				itemIsDragging ? "z-20" : null,
				isRemoving ? "pointer-events-none overflow-hidden" : null,
			)}
			data-arriving={isArriving ? "true" : undefined}
			data-dragging={itemIsDragging ? "true" : undefined}
			data-editing={isEditing ? "true" : undefined}
			data-queue-id={resolvedId}
			data-removing={isRemoving ? "true" : undefined}
			data-slot="queue-item"
			onPointerDown={handleRowPointerDown}
		>
			<QueueItemIdContext value={resolvedId}>
				<motion.div
					animate={getProjectButterItemAnimate(isRemoving, itemIsDragging)}
					className={getProjectButterItemClassName({
						isEditing,
						isDragging: itemIsDragging,
						isRemoving,
						isArriving,
						isReorderable: reorder.isReorderable,
						className,
					})}
					initial="rest"
					transition={isRemoving ? { duration: motionDuration.normal, ease: motionEase.in } : undefined}
					whileHover={suppressHover ? "rest" : "hover"}
					{...(innerProps as ComponentProps<typeof motion.div>)}
				>
					{children}
				</motion.div>
			</QueueItemIdContext>
		</li>
	);
}

export function ProjectButterQueueItemDragHandle({
	className,
	style,
	onKeyDown,
	onPointerDown,
	...props
}: Readonly<ComponentProps<typeof motion.button>>) {
	const itemId = use(QueueItemIdContext);
	const reorder = use(QueueReorderContext);

	const handlePointerDown = useCallback(
		(event: ReactPointerEvent<HTMLButtonElement>) => {
			onPointerDown?.(event);
			if (event.defaultPrevented || !itemId || !reorder.isReorderable) {
				return;
			}
			event.stopPropagation();
			reorder.startItemPointerDown(event, itemId, true);
		},
		[itemId, onPointerDown, reorder],
	);

	const handleKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLButtonElement>) => {
			onKeyDown?.(event);
			if (event.defaultPrevented || !itemId || !reorder.isReorderable) {
				return;
			}
			reorder.handleItemKeyDown(event, itemId);
		},
		[itemId, onKeyDown, reorder],
	);

	return (
		<motion.button
			className={cn(
				"inline-flex h-6 shrink-0 cursor-grab touch-none items-center justify-center overflow-hidden rounded-sm border-0 bg-transparent p-0 text-icon-subtlest hover:text-icon focus-visible:mr-0! focus-visible:w-3! focus-visible:opacity-100! focus-visible:outline-2 focus-visible:outline-border-focused active:cursor-grabbing disabled:pointer-events-none disabled:opacity-50 [&_svg]:text-current",
				className,
			)}
			data-slot="queue-item-drag-handle"
			onKeyDown={handleKeyDown}
			onPointerDown={handlePointerDown}
			style={{ willChange: "width, margin-right, transform, opacity", ...style }}
			type="button"
			variants={queueDragHandleVariants}
			{...props}
		>
			<Icon aria-hidden render={<DragHandleVerticalIcon label="" size="small" />} />
		</motion.button>
	);
}

export interface ProjectButterQueueItemContentProps extends ComponentProps<"span"> {
	completed?: boolean;
	isEditing?: boolean;
	isTooltipDisabled?: boolean;
}

export function ProjectButterQueueItemContent({
	completed = false,
	isEditing = false,
	isTooltipDisabled = false,
	className,
	children,
	ref,
	...props
}: Readonly<ProjectButterQueueItemContentProps>) {
	const [textElement, setTextElement] = useState<HTMLSpanElement | null>(null);
	const [isTruncated, setIsTruncated] = useState(false);

	const handleTextRef = useCallback(
		(node: HTMLSpanElement | null) => {
			setTextElement(node);
			if (typeof ref === "function") {
				ref(node);
			} else if (ref) {
				ref.current = node;
			}
		},
		[ref],
	);

	useLayoutEffect(() => {
		if (!textElement) {
			return undefined;
		}
		const measure = () => {
			if (!textElement.isConnected) {
				return;
			}
			const nextTruncated = textElement.scrollWidth > textElement.clientWidth + 1;
			setIsTruncated((prev) => (prev === nextTruncated ? prev : nextTruncated));
		};
		measure();
		if (typeof ResizeObserver === "undefined") {
			return undefined;
		}
		const observer = new ResizeObserver(measure);
		observer.observe(textElement);
		return () => observer.disconnect();
	}, [children, textElement]);

	const textClasses = cn(
		"min-w-0 flex-1 truncate text-xs leading-4",
		isEditing || completed ? "text-text-subtlest" : "text-text-subtle",
		completed ? "line-through" : null,
		className,
	);

	const reorder = use(QueueReorderContext);
	const tooltipText = typeof children === "string" ? children : null;
	const showTooltip = Boolean(isTruncated && !isTooltipDisabled && !reorder.isListDragging && tooltipText);

	if (showTooltip && tooltipText) {
		return (
			<Tooltip>
				<TooltipTrigger
					render={
						<span ref={handleTextRef} className={textClasses} data-slot="queue-item-content" {...props}>
							{children}
						</span>
					}
				/>
				<TooltipContent side="top">{tooltipText}</TooltipContent>
			</Tooltip>
		);
	}

	return (
		<span ref={handleTextRef} className={textClasses} data-slot="queue-item-content" {...props}>
			{children}
		</span>
	);
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
	if (typeof ref === "function") {
		ref(value);
	} else if (ref) {
		(ref as { current: T | null }).current = value;
	}
}

export function ProjectButterQueueList({
	children,
	className,
	isDragging = false,
	listRef,
	onReorder,
	onDraggingChange,
}: Readonly<{
	children: ReactNode;
	className?: string;
	isDragging?: boolean;
	listRef?: Ref<HTMLDivElement>;
	onReorder?: (event: QueueReorderEvent) => void;
	onDraggingChange?: (draggingId: string | null) => void;
}>) {
	const internalListRef = useRef<HTMLDivElement | null>(null);
	const mergedListRef = useCallback(
		(node: HTMLDivElement | null) => {
			internalListRef.current = node;
			assignRef(listRef, node);
		},
		[listRef],
	);

	const reorder = useQueueReorder({
		listRef: internalListRef,
		onReorder,
		onDraggingChange,
	});

	const effectiveIsDragging = isDragging || Boolean(reorder.draggingId);
	const contextValue = useMemo<QueueReorderContextValue>(
		() => ({
			draggingId: reorder.draggingId,
			isListDragging: effectiveIsDragging,
			isReorderable: reorder.isReorderable,
			startItemPointerDown: reorder.startItemPointerDown,
			handleItemKeyDown: reorder.handleItemKeyDown,
		}),
		[
			effectiveIsDragging,
			reorder.draggingId,
			reorder.handleItemKeyDown,
			reorder.isReorderable,
			reorder.startItemPointerDown,
		],
	);

	return (
		<QueueReorderContext value={contextValue}>
			<div
				ref={mergedListRef}
				className={cn(
					"group/queue-list relative max-h-[170px] px-1 pb-1 [scrollbar-width:thin]",
					effectiveIsDragging && !reorder.isScrollable ? "overflow-visible" : "overflow-y-auto",
					effectiveIsDragging ? "cursor-grabbing select-none [&_*]:cursor-grabbing" : null,
					className,
				)}
				data-dragging={effectiveIsDragging ? "true" : undefined}
				data-slot="queue-list"
			>
				<ul className="relative flex w-full flex-col gap-0.5">{children}</ul>
			</div>
		</QueueReorderContext>
	);
}

const ProjectButterCountMorph = memo(function ProjectButterCountMorph({ count }: Readonly<{ count: number }>) {
	return <TextMorphing className="tabular-nums" config={PROJECT_BUTTER_COUNT_MORPH} text={String(count)} />;
});

export interface ProjectButterQueueSectionLabelProps extends ComponentProps<"span"> {
	count?: number;
	label: string;
	icon?: ReactNode;
	isOpen: boolean;
	nextPreview?: ReactNode;
	nextPreviewLabel?: string;
	countRef?: Ref<HTMLSpanElement>;
}

export function ProjectButterQueueSectionLabel({
	count,
	label,
	icon,
	isOpen,
	nextPreview,
	nextPreviewLabel = "Next:",
	countRef,
	className,
	...props
}: Readonly<ProjectButterQueueSectionLabelProps>) {
	return (
		<span className={cn("flex min-w-0 flex-1 items-center gap-2", className)} data-slot="queue-section-label" {...props}>
			<span className="inline-flex shrink-0 items-baseline whitespace-nowrap">
				{count !== undefined ? (
					<span ref={countRef} className="mr-1 inline-flex rounded-xs" data-slot="queue-section-count">
						<span aria-hidden="true" className="inline-flex">
							<ProjectButterCountMorph count={count} />
						</span>
						<span className="sr-only">{count}</span>
						{" "}
					</span>
				) : null}
				{icon}
				<span>{label}</span>
			</span>
			<AnimatePresence initial={false}>
				{!isOpen && nextPreview ? (
					<motion.span
						key="next-preview"
						animate={{
							opacity: 1,
							x: 0,
							transition: { duration: motionDuration.normal, ease: motionEase.outPractical },
						}}
						className="inline-flex min-w-0 flex-1 items-baseline gap-1 text-text-subtlest"
						data-slot="queue-next-preview"
						exit={{
							opacity: 0,
							x: -4,
							transition: { duration: motionDuration.fast, ease: motionEase.in },
						}}
						initial={{ opacity: 0, x: -4 }}
						style={{ willChange: "transform, opacity" }}
					>
						<span className="shrink-0">
							{" "}
							{nextPreviewLabel}
							{" "}
						</span>
						<span className="min-w-0 truncate">{nextPreview}</span>
					</motion.span>
				) : null}
			</AnimatePresence>
			<span
				aria-hidden
				className={cn(
					"ml-auto inline-flex size-4 shrink-0 items-center justify-center text-icon-subtlest transition-[opacity,transform] duration-normal ease-in-out",
					isOpen
						? "rotate-0 opacity-100"
						: "-rotate-90 opacity-0 group-hover/queue-head:opacity-100 group-focus-visible/queue-head:opacity-100",
				)}
				data-slot="queue-section-chevron"
			>
				<Icon className="size-3" render={<ChevronDownIcon label="" size="small" spacing="none" />} />
			</span>
		</span>
	);
}
