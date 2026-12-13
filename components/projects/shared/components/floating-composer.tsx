"use client";

// oxlint-disable react-doctor/no-initialize-state -- These components intentionally seed local interactive state from props once before user edits take ownership.

import type { ComponentProps, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
	PromptInput,
	PromptInputBody,
	PromptInputButton,
	PromptInputHeader,
} from "@/components/ui-custom/prompt-input";
import { composerPromptInputClassName } from "@/components/projects/shared/components/rovo-composer-styles";
import { cn } from "@/lib/utils";
import { motionDuration, motionEase } from "@/lib/motion";
import AddIcon from "@atlaskit/icon/core/add";

export type FloatingComposerProps = Omit<
	ComponentProps<typeof PromptInput>,
	"variant" | "children"
> & {
	// The text field — render a <PromptInputTextarea> with your own ref/value/handlers.
	children: ReactNode;
	// Trailing action cluster (e.g. <RovoComposerActionButton />). Sits at the far right.
	actions: ReactNode;
	// Full override for the leading "+" control. Defaults to a ghost Add icon button.
	addButton?: ReactNode;
	// Props forwarded to the default "+" button (ignored when `addButton` is provided).
	addButtonProps?: ComponentProps<typeof PromptInputButton>;
	/**
	 * One-turn composer context (e.g. Activity / Code Review comment pills).
	 * Renders above the editor row via PromptInputHeader, matching ChatComposer.
	 */
	inputContext?: ReactNode;
	/** Animate the context row as it is added or removed. */
	animateInputContext?: boolean;
	/**
	 * `auto` (default) measures the draft and only stacks once the text would wrap
	 * at compact-row width. `stacked` pins the editor to its own row regardless of
	 * content — for surfaces whose expanded state always reserves a full-width
	 * editor above the control row (e.g. the Pull Request Review card). `compact`
	 * pins the opposite: the editor cell stays inside the single
	 * `[ + ] [ cell ] [ actions ]` row and is never promoted. Use it when the cell
	 * holds something other than a text field so the `auto` observer does not
	 * keep watching the cell waiting for a `textarea` or `[contenteditable]` to
	 * appear.
	 */
	layout?: "auto" | "stacked" | "compact";
};

function observeResizeTargets(observer: ResizeObserver, ...targets: Element[]): void {
	for (const target of targets) {
		observer.observe(target);
	}
}

function observeMutations(observer: MutationObserver, target: Node): void {
	observer.observe(target, {
		characterData: true,
		childList: true,
		subtree: true,
	});
}

function AnimatedInputContext({ context }: Readonly<{ context?: ReactNode }>) {
	const hasContext = context != null;
	const reducedMotion = useReducedMotion();
	return (
		<PromptInputHeader aria-hidden={!hasContext} inert={!hasContext} className="px-0 py-0">
			<AnimatePresence initial={false}>
				{hasContext ? (
					<motion.div
						key="context"
						className="w-full"
						initial={{ height: 0, clipPath: "inset(0px 0px 100% 0px)" }}
						animate={{ height: "auto", clipPath: "inset(-4px)" }}
						exit={{ height: 0, clipPath: "inset(0px 0px 100% 0px)", transition: { duration: reducedMotion ? 0 : motionDuration.fast, ease: motionEase.in } }}
						transition={{ duration: reducedMotion ? 0 : motionDuration.normal, ease: motionEase.outPractical }}
					>
						<div className="pb-2 pt-1.5">{context}</div>
					</motion.div>
				) : null}
			</AnimatePresence>
		</PromptInputHeader>
	);
}

/**
 * Shared floating prompt composer shell.
 *
 * This is the single source of truth for the floating composer layout: the Studio composer and
 * the Prompt Input demo both render it, so any layout change here propagates to both surfaces.
 *
 * Compact mode keeps `[ + ] [ editor ] [ actions ]` in one row. Once the text would wrap at
 * compact-row width, the editor takes the top row and controls sit together on a bottom row.
 * Measurement is always based on compact geometry, even while expanded, so the layout cannot
 * oscillate when expanding gives the editor more width.
 */
export function FloatingComposer({
	actions,
	addButton,
	addButtonProps,
	children,
	className,
	inputContext,
	animateInputContext = false,
	layout = "auto",
	// The input group's edges sit flush with the leading "+" and trailing actions,
	// so clipping it would cut their outward focus rings. The shell clips nothing else.
	allowOverflow = true,
	...props
}: Readonly<FloatingComposerProps>) {
	const containerRef = useRef<HTMLDivElement>(null);
	const addButtonRef = useRef<HTMLDivElement>(null);
	const textFieldRef = useRef<HTMLDivElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const [isMeasuredExpanded, setIsMeasuredExpanded] = useState(false);
	// Only `auto` consults the measurement, so a stale `true` left over from a
	// previous draft cannot leak into a caller-pinned layout.
	const isExpanded = layout === "stacked" || (layout === "auto" && isMeasuredExpanded);
	const hasInputContext = inputContext != null;

	useEffect(() => {
		// Both pinned layouts skip the probe: it would only burn frames measuring a
		// decision that cannot change the rendered rows, and under `compact` the
		// cell may hold no text field at all.
		if (layout !== "auto") {
			return () => undefined;
		}

		const container = containerRef.current;
		const addButtonContainer = addButtonRef.current;
		const textFieldContainer = textFieldRef.current;
		const actionsContainer = actionsRef.current;
		if (!container || !addButtonContainer || !textFieldContainer || !actionsContainer) {
			return () => undefined;
		}

		const findField = () =>
			textFieldContainer.querySelector<HTMLElement>(
				"textarea, [contenteditable='true']",
			);

		const getComposerPlainText = (field: HTMLElement): string => {
			const form = field.closest("form");
			const hiddenValue = form
				?.querySelector<HTMLInputElement>('[data-slot="prompt-input-message"]')
				?.value;
			if (typeof hiddenValue === "string" && hiddenValue.length > 0) {
				return hiddenValue;
			}

			const clone = field.cloneNode(true) as HTMLElement;
			for (const element of clone.querySelectorAll<HTMLElement>(
				".prompt-input-directory-autocomplete-ghost, [aria-hidden='true']",
			)) {
				element.remove();
			}
			return clone.textContent ?? "";
		};

		let frameId: number | null = null;
		let probeElement: HTMLDivElement | null = null;

		const getOrCreateProbe = (): HTMLDivElement => {
			if (probeElement?.isConnected) {
				return probeElement;
			}
			const probe = document.createElement("div");
			probe.setAttribute("aria-hidden", "true");
			Object.assign(probe.style, {
				position: "absolute",
				left: "-10000px",
				top: "0",
				minWidth: "0",
				height: "auto",
				maxHeight: "none",
				whiteSpace: "pre-wrap",
				wordBreak: "break-word",
				overflow: "visible",
				pointerEvents: "none",
				visibility: "hidden",
			});
			document.body.appendChild(probe);
			probeElement = probe;
			return probe;
		};

		const getDistinctLineCount = (element: HTMLElement): number => {
			const range = document.createRange();
			range.selectNodeContents(element);
			const lineTops: number[] = [];
			for (const rect of Array.from(range.getClientRects())) {
				if (rect.width <= 0 || rect.height <= 0) {
					continue;
				}
				if (!lineTops.some((top) => Math.abs(top - rect.top) < 2)) {
					lineTops.push(rect.top);
				}
			}
			range.detach();
			return lineTops.length;
		};

		const measure = () => {
			frameId = null;
			const field = findField();
			if (!field) {
				return;
			}

			const fieldText = getComposerPlainText(field);
			if (fieldText.trim().length === 0) {
				setIsMeasuredExpanded(false);
				return;
			}

			const containerStyles = window.getComputedStyle(container);
			const gap = parseFloat(containerStyles.columnGap || containerStyles.gap) || 0;
			const compactFieldWidth = Math.max(
				0,
				container.getBoundingClientRect().width -
					addButtonContainer.getBoundingClientRect().width -
					actionsContainer.getBoundingClientRect().width -
					gap * 2,
			);
			if (compactFieldWidth <= 0) {
				setIsMeasuredExpanded(true);
				return;
			}

			const probe = getOrCreateProbe();
			if (probe.className !== field.className) {
				probe.className = field.className;
			}
			const widthPx = `${compactFieldWidth}px`;
			if (probe.style.width !== widthPx) {
				probe.style.width = widthPx;
				probe.style.maxWidth = widthPx;
			}
			probe.textContent = fieldText;
			const lineCount = getDistinctLineCount(probe);
			probe.textContent = "";
			setIsMeasuredExpanded(lineCount > 1);
		};

		const scheduleMeasure = () => {
			if (frameId !== null) {
				return;
			}
			frameId = window.requestAnimationFrame(measure);
		};

		const resizeObserver = new ResizeObserver(scheduleMeasure);
		observeResizeTargets(resizeObserver, container, addButtonContainer, actionsContainer);

		const mutationObserver = new MutationObserver(scheduleMeasure);
		let boundField: HTMLElement | null = null;
		const bindField = () => {
			const field = findField();
			if (!field || field === boundField) {
				return Boolean(boundField);
			}
			if (boundField) {
				resizeObserver.unobserve(boundField);
			}
			boundField = field;
			observeResizeTargets(resizeObserver, field);
			observeMutations(mutationObserver, field);
			scheduleMeasure();
			return true;
		};

		let fieldMountObserver: MutationObserver | null = null;
		if (!bindField()) {
			fieldMountObserver = new MutationObserver(() => {
				if (bindField() && fieldMountObserver) {
					fieldMountObserver.disconnect();
					fieldMountObserver = null;
				}
			});
			fieldMountObserver.observe(textFieldContainer, {
				childList: true,
				subtree: true,
			});
		}
		scheduleMeasure();

		return () => {
			if (frameId !== null) {
				window.cancelAnimationFrame(frameId);
			}
			if (fieldMountObserver) {
				fieldMountObserver.disconnect();
				fieldMountObserver = null;
			}
			if (probeElement) {
				probeElement.remove();
				probeElement = null;
			}
			resizeObserver.disconnect();
			mutationObserver.disconnect();
		};
	}, [layout]);

	const addButtonNode = addButton === undefined ? (
		<PromptInputButton
			size="icon-sm"
			variant="ghost"
			aria-label="Add"
			{...addButtonProps}
		>
			<AddIcon label="" />
		</PromptInputButton>
	) : addButton;

	return (
		<PromptInput
			variant="floating"
			allowOverflow={allowOverflow}
			className={cn(
				composerPromptInputClassName,
				"p-2",
				// The floating row owns the text inset for both the editor and its placeholder.
				"[&_[data-slot=input-group-control-container]]:px-0 [&_[data-slot=prompt-input-placeholder]]:px-0",
				className,
			)}
			{...props}
		>
			{animateInputContext ? (
				<AnimatedInputContext context={inputContext} />
			) : hasInputContext ? (
				<PromptInputHeader className="px-0 pb-2 pt-0">
					{inputContext}
				</PromptInputHeader>
			) : null}
			<PromptInputBody>
				<div
					ref={containerRef}
					className="flex w-full flex-wrap items-center gap-2"
					data-slot="floating-composer-row"
				>
					<div
						ref={addButtonRef}
						className={cn(
							"flex shrink-0 items-center gap-1",
							isExpanded ? "order-2" : "order-1",
						)}
					>
						{addButtonNode}
					</div>
					<div
						ref={textFieldRef}
						className={cn(
							"flex min-w-0",
							isExpanded ? "order-1 basis-full px-2" : "order-2 flex-1",
						)}
					>
						{children}
					</div>
					<div
						ref={actionsRef}
						className="order-3 ml-auto flex shrink-0 items-center gap-1"
					>
						{actions}
					</div>
				</div>
			</PromptInputBody>
		</PromptInput>
	);
}
