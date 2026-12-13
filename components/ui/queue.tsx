"use client";

/* eslint-disable @next/next/no-img-element -- These component primitives render arbitrary preview/avatar/image payloads where Next Image sizing/loading would change the public API. */
// oxlint-disable react-doctor/no-multi-comp -- Queue parts are one compound component with composer, inline, and project-butter variants.

import {
	createContext,
	memo,
	use,
	useCallback,
	useLayoutEffect,
	useState,
	type ComponentProps,
	type ReactNode,
	type Ref,
} from "react";

import AttachmentIcon from "@atlaskit/icon/core/attachment";
import CheckCircleIcon from "@atlaskit/icon/core/check-circle";
import ChevronDownIcon from "@atlaskit/icon/core/chevron-down";
import DragHandleVerticalIcon from "@atlaskit/icon/core/drag-handle-vertical";
import RadioUncheckedIcon from "@atlaskit/icon/core/radio-unchecked";
import StrokeWeightLargeIcon from "@atlaskit/icon/core/stroke-weight-large";
import { AnimatePresence, motion, type Variants } from "motion/react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Icon } from "@/components/ui/icon";
import { Lozenge, type LozengeProps } from "@/components/ui/lozenge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
	type TraceLineProps,
} from "@/components/ui/trace";
import TextMorphing from "@/components/visual/text-morphing";
import type { TextMorphConfig } from "@/components/visual/text-morphing/data";
import { motionDuration, motionEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface QueueMessagePart {
	type: string;
	text?: string;
	url?: string;
	filename?: string;
	mediaType?: string;
}

export interface QueueMessage {
	id: string;
	parts: QueueMessagePart[];
}

export interface QueueTodo {
	id: string;
	title: string;
	description?: string;
	status?: "pending" | "completed";
}

/**
 * `composer` (default) is VPK's prompt queue that sits on top of a prompt
 * input. `inline` is shadcn's Queue: a Trace inside the agent's reply.
 * `project-butter` is the separate collapsible sunken queue strip above the
 * composer that reuses the hover-action row experience and adds a collapsed
 * "Next:" preview, animated count feedback, and reorderable rows.
 */
export type QueueVariant = "composer" | "inline" | "project-butter";

const QueueVariantContext = createContext<QueueVariant>("composer");
const QueueSectionOpenContext = createContext<boolean>(true);

function useQueueVariant(): QueueVariant {
	return use(QueueVariantContext);
}

function assertNever(value: never): never {
	throw new Error(`Unhandled QueueVariant: ${String(value)}`);
}

const queueDragHandleVariants: Variants = {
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

const queueDescriptionVariants: Variants = {
	rest: {
		marginLeft: 20,
		transition: { duration: motionDuration.fast, ease: motionEase.out },
	},
	hover: {
		marginLeft: 40,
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

export type QueueItemProps = ComponentProps<typeof motion.li> & {
	/** Inline variant only: the TraceLine status, such as `running` for the current todo. */
	status?: TraceLineProps["status"];
	/** Project butter variant: elevates the row while being dragged to reorder. */
	isDragging?: boolean;
	/** Project butter variant: keeps the row highlighted while its prompt is being edited. */
	isEditing?: boolean;
	/** Project butter variant: collapses the row smoothly as it is removed. */
	isRemoving?: boolean;
	/** Project butter variant: reserves the row's slot while a queued prompt is flying in. */
	isArriving?: boolean;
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
	className,
}: {
	isEditing: boolean;
	isDragging: boolean;
	isRemoving: boolean;
	isArriving: boolean;
	className?: string;
}) {
	return cn(
		"group/queue-row group relative flex h-8 w-full flex-col justify-center gap-1 rounded-lg bg-transparent pr-1 pl-2 text-xs leading-4 font-normal text-text-subtle transition-[background-color,box-shadow] duration-xxshort ease-out-practical",
		"hover:bg-muted has-[:focus-visible]:bg-muted",
		"group-data-[dragging=true]/queue-list:hover:bg-transparent",
		isEditing ? "bg-muted" : null,
		isDragging ? "z-10 bg-surface! shadow-2xl!" : null,
		isRemoving ? "pointer-events-none min-h-0 overflow-hidden" : null,
		isArriving ? "opacity-0" : null,
		className,
	);
}

function ProjectButterQueueItem({
	className,
	isDragging = false,
	isEditing = false,
	isRemoving = false,
	isArriving = false,
	children,
	...props
}: Readonly<Omit<QueueItemProps, "status">>) {
	return (
		<motion.li
			animate={getProjectButterItemAnimate(isRemoving, isDragging)}
			className={getProjectButterItemClassName({
				isEditing,
				isDragging,
				isRemoving,
				isArriving,
				className,
			})}
			data-arriving={isArriving ? "true" : undefined}
			data-dragging={isDragging ? "true" : undefined}
			data-editing={isEditing ? "true" : undefined}
			data-removing={isRemoving ? "true" : undefined}
			data-slot="queue-item"
			initial="rest"
			transition={isRemoving ? { duration: motionDuration.normal, ease: motionEase.in } : undefined}
			whileHover={isRemoving ? undefined : "hover"}
			{...props}
		>
			{children}
		</motion.li>
	);
}

export const QueueItem = ({
	className,
	status,
	isDragging = false,
	isEditing = false,
	isRemoving = false,
	isArriving = false,
	children,
	...props
}: QueueItemProps) => {
	const variant = useQueueVariant();

	switch (variant) {
		case "inline":
			return (
				<TraceLine className={className} data-slot="queue-item" status={status}>
					{children as ReactNode}
				</TraceLine>
			);
		case "project-butter":
			return (
				<ProjectButterQueueItem
					className={className}
					isArriving={isArriving}
					isDragging={isDragging}
					isEditing={isEditing}
					isRemoving={isRemoving}
					{...props}
				>
					{children}
				</ProjectButterQueueItem>
			);
		case "composer":
			return (
				<motion.li
					animate="rest"
					className={cn(
						"group flex h-8 flex-col justify-center gap-1 rounded-2xl pr-0.5 pl-3 text-sm transition-colors hover:bg-muted",
						className,
					)}
					data-slot="queue-item"
					initial="rest"
					whileHover="hover"
					{...props}
				>
					{children}
				</motion.li>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueItemDragHandleProps = ComponentProps<typeof motion.button>;

export const QueueItemDragHandle = ({ className, style, ...props }: QueueItemDragHandleProps) => {
	const variant = useQueueVariant();

	if (variant === "project-butter") {
		return (
			<motion.button
				className={cn(
					"inline-flex shrink-0 cursor-grab touch-none items-center justify-center overflow-hidden rounded-sm border-0 bg-transparent p-0 text-icon-subtlest hover:text-icon focus-visible:mr-0! focus-visible:w-3! focus-visible:opacity-100! focus-visible:outline-2 focus-visible:outline-border-focused active:cursor-grabbing disabled:pointer-events-none disabled:opacity-50 [&_svg]:text-current",
					className,
				)}
				data-slot="queue-item-drag-handle"
				style={{ willChange: "width, margin-right, transform, opacity", ...style }}
				type="button"
				variants={queueDragHandleVariants}
				{...props}
			>
				<Icon aria-hidden render={<DragHandleVerticalIcon label="" size="small" />} />
			</motion.button>
		);
	}

	return (
		<motion.span
			aria-hidden
			className={cn(
				"inline-flex shrink-0 cursor-grab items-center justify-center overflow-hidden text-icon-subtlest active:cursor-grabbing [&_svg]:text-icon-subtlest",
				className,
			)}
			data-slot="queue-item-drag-handle"
			style={{ willChange: "width, margin-right, transform, opacity", ...style }}
			variants={queueDragHandleVariants}
		>
			<Icon aria-hidden render={<DragHandleVerticalIcon label="" size="small" />} />
		</motion.span>
	);
};

export type QueueItemIndicatorProps = ComponentProps<"span"> & {
	completed?: boolean;
};

export const QueueItemIndicator = ({ completed = false, className, children, ...props }: QueueItemIndicatorProps) => {
	const variant = useQueueVariant();

	if (variant === "inline") {
		return (
			<TraceIcon className={className} {...props}>
				{children ??
					(completed ? (
						<Icon className="shrink-0" render={<CheckCircleIcon label="" size="medium" spacing="none" />} />
					) : (
						<Icon className="shrink-0" render={<RadioUncheckedIcon label="" size="medium" spacing="none" />} />
					))}
			</TraceIcon>
		);
	}

	return (
		<Icon
			aria-hidden
			className={cn("mt-0.5 shrink-0", completed ? "text-icon-disabled" : "text-icon-subtle", className)}
			render={<StrokeWeightLargeIcon label="" size="small" />}
			{...props}
		/>
	);
};

export type QueueItemContentProps = ComponentProps<"span"> & {
	completed?: boolean;
	/** Project butter variant: dims the row copy while it is being edited. */
	isEditing?: boolean;
	/** Project butter variant: disables the truncation tooltip (e.g. while dragging). */
	isTooltipDisabled?: boolean;
};

function ProjectButterQueueItemContent({
	completed = false,
	isEditing = false,
	isTooltipDisabled = false,
	className,
	children,
	ref,
	...props
}: Readonly<QueueItemContentProps>) {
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

	const tooltipText = typeof children === "string" ? children : null;
	const showTooltip = Boolean(isTruncated && !isTooltipDisabled && tooltipText);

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

export const QueueItemContent = ({
	completed = false,
	isEditing = false,
	isTooltipDisabled = false,
	className,
	...props
}: QueueItemContentProps) => {
	const variant = useQueueVariant();

	switch (variant) {
		case "inline":
			return <TraceTitle className={className} {...props} />;
		case "project-butter":
			return (
				<ProjectButterQueueItemContent
					className={className}
					completed={completed}
					isEditing={isEditing}
					isTooltipDisabled={isTooltipDisabled}
					{...props}
				/>
			);
		case "composer":
			return (
				<span
					className={cn(
						"line-clamp-1 grow break-words",
						completed ? "text-muted-foreground/50 line-through" : "text-muted-foreground",
						className,
					)}
					data-slot="queue-item-content"
					{...props}
				/>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueItemDescriptionProps = ComponentProps<typeof motion.div> & {
	completed?: boolean;
};

export const QueueItemDescription = ({ completed = false, className, children, ...props }: QueueItemDescriptionProps) => {
	const variant = useQueueVariant();

	if (variant === "inline") {
		return <TraceDescription className={className}>{children as ReactNode}</TraceDescription>;
	}

	return (
		<motion.div
			className={cn("text-xs", completed ? "text-muted-foreground/40 line-through" : "text-muted-foreground", className)}
			variants={queueDescriptionVariants}
			{...props}
		>
			{children}
		</motion.div>
	);
};

export type QueueItemActionsProps = ComponentProps<"div">;

export const QueueItemActions = ({ className, ...props }: QueueItemActionsProps) => {
	const variant = useQueueVariant();

	if (variant === "project-butter") {
		return (
			<div
				className={cn(
					"ml-auto inline-flex shrink-0 items-center gap-0 opacity-0 transition-opacity duration-normal ease-out-practical",
					"group-hover/queue-row:opacity-100 group-has-[:focus-visible]/queue-row:opacity-100",
					"group-data-[dragging=true]/queue-list:pointer-events-none group-data-[dragging=true]/queue-list:opacity-0",
					className,
				)}
				data-slot="queue-item-actions"
				{...props}
			/>
		);
	}

	return <div className={cn("flex gap-0", className)} data-slot="queue-item-actions" {...props} />;
};

export type QueueItemActionProps = Omit<ComponentProps<typeof Button>, "variant" | "size" | "shape">;

export const QueueItemAction = ({ className, ...props }: QueueItemActionProps) => {
	const variant = useQueueVariant();

	if (variant === "project-butter") {
		return (
			<Button
				className={cn(
					"text-icon-subtlest hover:bg-bg-neutral-subtle-hovered hover:text-icon focus-visible:text-icon [&_svg]:text-current",
					className,
				)}
				shape="circle"
				size="icon-compact"
				type="button"
				variant="ghost"
				{...props}
			/>
		);
	}

	return (
		<Button
			className={cn(
				"text-icon-subtlest opacity-0 transition-opacity duration-normal group-hover:opacity-100 [&_svg]:text-icon-subtlest",
				className,
			)}
			shape="circle"
			size="icon-compact"
			type="button"
			variant="ghost"
			{...props}
		/>
	);
};

export type QueueItemEditingBadgeProps = Omit<LozengeProps, "variant">;

export const QueueItemEditingBadge = ({ className, children = "Editing", ...props }: QueueItemEditingBadgeProps) => (
	<Lozenge
		className={cn("ml-auto shrink-0", className)}
		data-slot="queue-item-editing-badge"
		variant="neutral"
		{...props}
	>
		{children}
	</Lozenge>
);

export type QueueItemAttachmentProps = ComponentProps<"div">;

export const QueueItemAttachment = ({ className, ...props }: QueueItemAttachmentProps) => (
	<div className={cn("mt-1 flex flex-wrap gap-2", className)} {...props} />
);

export type QueueItemImageProps = ComponentProps<"img">;

export const QueueItemImage = ({ className, ...props }: QueueItemImageProps) => (
	<img alt="" className={cn("h-8 w-8 rounded border object-cover", className)} height={32} width={32} {...props} />
);

export type QueueItemFileProps = ComponentProps<"span">;

export const QueueItemFile = ({ children, className, ...props }: QueueItemFileProps) => (
	<span className={cn("flex items-center gap-1 rounded border bg-muted px-2 py-1 text-xs", className)} {...props}>
		<Icon className="shrink-0" render={<AttachmentIcon label="" size="small" spacing="none" />} />
		<span className="max-w-[100px] truncate">{children}</span>
	</span>
);

export type QueueListProps = ComponentProps<typeof ScrollArea> & {
	/** Project butter variant: suppresses sibling row hover chrome while a row is dragged. */
	isDragging?: boolean;
	/** Project butter variant: ref to the scrollable list container for reorder/scroll measurement. */
	listRef?: Ref<HTMLDivElement>;
};

export const QueueList = ({ children, className, isDragging = false, listRef, ...props }: QueueListProps) => {
	const variant = useQueueVariant();

	switch (variant) {
		case "inline":
			return <Trace className={typeof className === "string" ? className : undefined}>{children}</Trace>;
		case "project-butter":
			return (
				<div
					ref={listRef}
					className={cn(
						"group/queue-list relative max-h-[170px] overflow-y-auto px-1 pb-1 [scrollbar-width:thin]",
						isDragging ? "cursor-grabbing select-none [&_*]:cursor-grabbing" : null,
						typeof className === "string" ? className : undefined,
					)}
					data-dragging={isDragging ? "true" : undefined}
					data-slot="queue-list"
				>
					<ul className="flex w-full flex-col gap-0.5">{children}</ul>
				</div>
			);
		case "composer":
			return (
				<ScrollArea className={cn("mt-2 -mb-1", className)} {...props}>
					<div className="max-h-40 pr-4">
						<ul>{children}</ul>
					</div>
				</ScrollArea>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueSectionProps = ComponentProps<typeof Collapsible>;

export const QueueSection = ({ className, defaultOpen = true, open, onOpenChange, ...props }: QueueSectionProps) => {
	const variant = useQueueVariant();
	const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
	const isOpen = open ?? uncontrolledOpen;

	const handleOpenChange = useCallback<NonNullable<QueueSectionProps["onOpenChange"]>>(
		(nextOpen, eventDetails) => {
			if (open === undefined) {
				setUncontrolledOpen(nextOpen);
			}
			onOpenChange?.(nextOpen, eventDetails);
		},
		[onOpenChange, open],
	);

	switch (variant) {
		case "inline":
			return open === undefined ? (
				<TraceCollapsible className={className} defaultOpen={defaultOpen} {...props} />
			) : (
				<TraceCollapsible className={className} onOpenChange={onOpenChange ?? (() => {})} open={open} {...props} />
			);
		case "project-butter":
			return (
				<QueueSectionOpenContext value={isOpen}>
					<Collapsible
						className={cn("flex w-full flex-col", className)}
						data-open={isOpen ? "true" : undefined}
						onOpenChange={handleOpenChange}
						open={isOpen}
						{...props}
					/>
				</QueueSectionOpenContext>
			);
		case "composer":
			return (
				<QueueSectionOpenContext value={isOpen}>
					<Collapsible className={cn(className)} onOpenChange={handleOpenChange} open={isOpen} {...props} />
				</QueueSectionOpenContext>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueSectionTriggerProps = ComponentProps<"button">;

export const QueueSectionTrigger = ({ children, className, ...props }: QueueSectionTriggerProps) => {
	const variant = useQueueVariant();
	const isOpen = use(QueueSectionOpenContext);

	switch (variant) {
		case "inline":
			return (
				<TraceCollapsibleTrigger className={className} {...props}>
					{children}
				</TraceCollapsibleTrigger>
			);
		case "project-butter":
			return (
				<CollapsibleTrigger
					render={
						<button
							className={cn(
								"group/queue-head flex min-h-7 w-full cursor-pointer items-center gap-2 bg-transparent px-3 py-1.5 text-left text-xs leading-4 font-normal text-text-subtle transition-colors duration-fast ease-out-practical hover:bg-bg-neutral-subtle-hovered focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focused",
								isOpen ? "rounded-t-xl rounded-b-none" : "rounded-xl",
								className,
							)}
							data-slot="queue-section-trigger"
							type="button"
							{...props}
						/>
					}
				>
					{children}
				</CollapsibleTrigger>
			);
		case "composer":
			return (
				<CollapsibleTrigger
					render={
						<button
							className={cn(
								"group flex w-full items-center justify-between rounded-2xl bg-muted/40 px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted",
								className,
							)}
							type="button"
							{...props}
						/>
					}
				>
					{children}
				</CollapsibleTrigger>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueSectionLabelProps = ComponentProps<"span"> & {
	count?: number;
	label: string;
	icon?: ReactNode;
	/** Project butter variant: preview of the next queued item shown while collapsed. */
	nextPreview?: ReactNode;
	/** Project butter variant: prefix shown before nextPreview (defaults to "Next:"). */
	nextPreviewLabel?: string;
	/** Project butter variant: ref attached to the count element for queue-flight landing animations. */
	countRef?: Ref<HTMLSpanElement>;
};

const ProjectButterCountMorph = memo(function ProjectButterCountMorph({ count }: Readonly<{ count: number }>) {
	return <TextMorphing className="tabular-nums" config={PROJECT_BUTTER_COUNT_MORPH} text={String(count)} />;
});

function ProjectButterQueueSectionLabel({
	count,
	label,
	icon,
	nextPreview,
	nextPreviewLabel = "Next:",
	countRef,
	className,
	...props
}: Readonly<QueueSectionLabelProps>) {
	const isOpen = use(QueueSectionOpenContext);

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

export const QueueSectionLabel = ({
	count,
	label,
	icon,
	nextPreview,
	nextPreviewLabel,
	countRef,
	className,
	...props
}: QueueSectionLabelProps) => {
	const variant = useQueueVariant();

	switch (variant) {
		case "inline":
			return (
				<TraceLine className={className} {...props}>
					{icon ? <TraceIcon>{icon}</TraceIcon> : null}
					<TraceTitle>
						{count} {label}
					</TraceTitle>
				</TraceLine>
			);
		case "project-butter":
			return (
				<ProjectButterQueueSectionLabel
					className={className}
					count={count}
					countRef={countRef}
					icon={icon}
					label={label}
					nextPreview={nextPreview}
					nextPreviewLabel={nextPreviewLabel}
					{...props}
				/>
			);
		case "composer":
			return (
				<span className={cn("flex items-center gap-2", className)} {...props}>
					<Icon
						className="size-3 shrink-0 transition-transform group-data-[state=closed]:-rotate-90"
						render={<ChevronDownIcon label="" size="small" spacing="none" />}
					/>
					{icon}
					<span>
						{count} {label}
					</span>
				</span>
			);
		default:
			return assertNever(variant);
	}
};

export type QueueSectionContentProps = ComponentProps<typeof CollapsibleContent>;

export const QueueSectionContent = ({ className, children, ...props }: QueueSectionContentProps) => {
	const variant = useQueueVariant();

	if (variant === "inline") {
		return (
			<TraceCollapsibleContent className={className} {...props}>
				{children}
			</TraceCollapsibleContent>
		);
	}

	if (variant === "project-butter") {
		return (
			<CollapsibleContent
				className={cn(
					"group/queue-panel h-(--collapsible-panel-height) min-w-0 overflow-hidden transition-[height] duration-medium ease-out data-starting-style:h-0 data-ending-style:h-0 data-ending-style:duration-normal data-ending-style:ease-in has-[[data-dragging=true]]:overflow-visible",
					className,
				)}
				data-slot="queue-section-content"
				hiddenUntilFound={false}
				{...props}
			>
				<div
					className="translate-y-0 opacity-100 transition-[opacity,transform] duration-medium ease-out group-data-starting-style/queue-panel:-translate-y-1 group-data-starting-style/queue-panel:opacity-0 group-data-ending-style/queue-panel:-translate-y-1 group-data-ending-style/queue-panel:opacity-0 group-data-ending-style/queue-panel:duration-normal group-data-ending-style/queue-panel:ease-in"
					data-slot="queue-section-content-inner"
				>
					{children}
				</div>
			</CollapsibleContent>
		);
	}

	return (
		<CollapsibleContent className={cn(className)} {...props}>
			{children}
		</CollapsibleContent>
	);
};

export type QueueProps = ComponentProps<"div"> & {
	variant?: QueueVariant;
};

export const Queue = ({ className, variant = "composer", ...props }: QueueProps) => {
	let content: ReactNode;

	switch (variant) {
		case "inline":
			content = <Trace className={className} data-slot="queue" data-variant="inline" {...props} />;
			break;
		case "project-butter":
			content = (
				<div
					className={cn("flex w-full flex-col rounded-xl bg-surface-sunken", className)}
					data-slot="queue"
					data-variant="project-butter"
					{...props}
				/>
			);
			break;
		case "composer":
			content = (
				<div
					className={cn("flex flex-col gap-2 rounded-2xl border border-border bg-background px-3 pt-2 pb-0 shadow-xs", className)}
					data-slot="queue"
					data-variant="composer"
					{...props}
				/>
			);
			break;
		default:
			content = assertNever(variant);
	}

	return <QueueVariantContext value={variant}>{content}</QueueVariantContext>;
};
