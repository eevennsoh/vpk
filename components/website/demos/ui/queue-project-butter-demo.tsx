"use client";

import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type KeyboardEvent,
	type PointerEvent,
} from "react";
import { createPortal } from "react-dom";

import AddIcon from "@atlaskit/icon/core/add";
import ArrowUpIcon from "@atlaskit/icon/core/arrow-up";
import CheckMarkIcon from "@atlaskit/icon/core/check-mark";
import CrossIcon from "@atlaskit/icon/core/cross";
import DeleteIcon from "@atlaskit/icon/core/delete";
import EditIcon from "@atlaskit/icon/core/edit";
import LinkIcon from "@atlaskit/icon/core/link";
import MentionIcon from "@atlaskit/icon/core/mention";
import PageIcon from "@atlaskit/icon/core/page";
import ScreenIcon from "@atlaskit/icon/core/screen";
import UploadIcon from "@atlaskit/icon/core/upload";
import { motion, useReducedMotion } from "motion/react";

import CustomizeMenu from "@/components/projects/shared/components/chat-configuration/customize-menu";
import { DEFAULT_REASONING_OPTION_ID } from "@/components/projects/shared/components/chat-configuration/customize-menu-data";
import { RovoComposerReasoningSelector } from "@/components/projects/shared/components/rovo-composer-send-controls";
import {
	composerPromptInputClassName,
	composerUpwardShadow,
} from "@/components/projects/shared/components/rovo-composer-styles";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { InputGroupTextarea } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import {
	Queue,
	QueueItem,
	QueueItemAction,
	QueueItemActions,
	QueueItemContent,
	QueueItemDragHandle,
	QueueItemEditingBadge,
	QueueList,
	QueueSection,
	QueueSectionContent,
	QueueSectionLabel,
	QueueSectionTrigger,
} from "@/components/ui/queue";
import {
	PromptInput,
	PromptInputActionAddAttachments,
	PromptInputActionAddScreenshot,
	PromptInputActionMenu,
	PromptInputActionMenuContent,
	PromptInputActionMenuItem,
	PromptInputActionMenuTrigger,
	PromptInputBody,
	PromptInputButton,
	PromptInputFooter,
	PromptInputHeader,
	PromptInputPreferencesButton,
	PromptInputSubmit,
	PromptInputTools,
} from "@/components/ui-custom/prompt-input";
import { motionDuration, motionEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface ProjectButterQueueEntry {
	id: string;
	title: string;
}

interface QueueMeteorFlight {
	id: string;
	text: string;
	fromLeft: number;
	fromTop: number;
	fromWidth: number;
	originX: number;
	originY: number;
	dx: number;
	dy: number;
}

const INITIAL_QUEUE_ITEMS: ReadonlyArray<ProjectButterQueueEntry> = [
	{ id: "pb-1", title: "Review pull request #42" },
	{ id: "pb-2", title: "Update documentation for the new queue interactions and keyboard shortcuts" },
	{ id: "pb-3", title: "Fix CI pipeline" },
];

const METEOR_TRAIL_LENGTH = 8;
const METEOR_DURATION_SECONDS = 0.48;
const METEOR_START_DELAY_SECONDS = 0.05;
const METEOR_TRAIL_GAP_SECONDS = 0.014;
const ROW_EXIT_DURATION_MS = Math.round(motionDuration.normal * 1000);

function readCssToken(tokenName: string, fallback: string): string {
	if (typeof window === "undefined") {
		return fallback;
	}
	const value = window.getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
	return value || fallback;
}

function measureTextLineEndX(text: string, font: string, maxWidth: number): number {
	if (typeof document === "undefined") {
		return 8;
	}
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	if (!context) {
		return 8;
	}
	context.font = font;
	const firstLine = text.split("\n")[0] ?? text;
	const width = context.measureText(firstLine).width;
	return Math.max(8, Math.min(maxWidth - 8, width - 4));
}

function QueueMeteorOverlay({ flight }: Readonly<{ flight: QueueMeteorFlight }>) {
	return createPortal(
		<div
			aria-hidden
			className="pointer-events-none fixed z-[1000]"
			data-slot="queue-meteor"
			style={{
				left: flight.fromLeft,
				top: flight.fromTop,
				width: flight.fromWidth,
			}}
		>
			<motion.span
				animate={{
					filter: "blur(3px)",
					opacity: 0,
					scale: 0.98,
					y: -4,
				}}
				className="line-clamp-3 block origin-left text-sm leading-5 text-text"
				initial={{
					filter: "blur(0px)",
					opacity: 1,
					scale: 1,
					y: 0,
				}}
				style={{ willChange: "transform, opacity, filter" }}
				transition={{ duration: motionDuration.medium, ease: motionEase.in }}
			>
				{flight.text}
			</motion.span>
			{Array.from({ length: METEOR_TRAIL_LENGTH }, (_, index) => {
				const delay = METEOR_START_DELAY_SECONDS + index * METEOR_TRAIL_GAP_SECONDS;
				const peakOpacity = Math.max(0.08, 0.52 * (1 - index * 0.1));
				const midScale = Math.max(0.3, 1 - index * 0.09);

				return (
					<motion.span
						key={index}
						animate={{ x: flight.dx }}
						className="absolute size-0"
						initial={{ x: 0 }}
						style={{
							left: flight.originX,
							top: flight.originY,
							willChange: "transform",
						}}
						transition={{
							delay,
							duration: METEOR_DURATION_SECONDS,
							ease: motionEase.inOut,
						}}
					>
						<motion.span
							animate={{ y: flight.dy }}
							className="absolute top-0 left-0 size-0"
							initial={{ y: 0 }}
							style={{ willChange: "transform" }}
							transition={{
								delay,
								duration: METEOR_DURATION_SECONDS,
								ease: motionEase.outPractical,
							}}
						>
							<motion.span
								animate={{
									opacity: [0, peakOpacity, peakOpacity, 0],
									scale: [0, 1.1, midScale, 0.5],
								}}
								className="absolute -top-0.5 -left-0.5 size-1.5 rounded-full bg-icon-subtle"
								initial={{ opacity: 0, scale: 0 }}
								style={{ willChange: "transform, opacity" }}
								transition={{
									delay,
									duration: METEOR_DURATION_SECONDS,
									ease: motionEase.linear,
									times: [0, 0.18, 0.82, 1],
								}}
							/>
						</motion.span>
					</motion.span>
				);
			})}
		</div>,
		document.body,
	);
}

export function QueueDemoProjectButter() {
	const shouldReduceMotion = useReducedMotion();
	const [items, setItems] = useState<ProjectButterQueueEntry[]>([...INITIAL_QUEUE_ITEMS]);
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState("");
	const [editingId, setEditingId] = useState<string | null>(null);
	const [removingIds, setRemovingIds] = useState<string[]>([]);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [pendingArrivalId, setPendingArrivalId] = useState<string | null>(null);
	const [meteorFlight, setMeteorFlight] = useState<QueueMeteorFlight | null>(null);
	const [statusMessage, setStatusMessage] = useState<string | null>(null);
	const [liveAnnouncement, setLiveAnnouncement] = useState("");
	const [selectedReasoning, setSelectedReasoning] = useState(DEFAULT_REASONING_OPTION_ID);
	const [webResultsEnabled, setWebResultsEnabled] = useState(false);
	const [companyKnowledgeEnabled, setCompanyKnowledgeEnabled] = useState(true);
	const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
	const [isCustomizeMenuOpen, setIsCustomizeMenuOpen] = useState(false);
	const [isAutoMenuOpen, setIsAutoMenuOpen] = useState(false);

	const handleCustomizeMenuOpenChange = useCallback((open: boolean) => {
		setIsCustomizeMenuOpen(open);
		if (open) {
			setIsAutoMenuOpen(false);
		}
	}, []);

	const handleAutoMenuOpenChange = useCallback((open: boolean) => {
		setIsAutoMenuOpen(open);
		if (open) {
			setIsCustomizeMenuOpen(false);
		}
	}, []);

	const containerRef = useRef<HTMLDivElement | null>(null);
	const listRef = useRef<HTMLDivElement | null>(null);
	const countRef = useRef<HTMLSpanElement | null>(null);
	const inputRef = useRef<HTMLTextAreaElement | null>(null);
	const draftBeforeEditRef = useRef("");
	const rowTopsRef = useRef(new Map<string, number>());
	const nextIdRef = useRef(INITIAL_QUEUE_ITEMS.length);
	const launchRafRef = useRef<number | null>(null);

	const displayedCount = items.filter((item) => item.id !== pendingArrivalId).length;
	const hasDraft = draft.trim().length > 0;
	const isEditing = editingId !== null;

	useEffect(() => {
		return () => {
			if (launchRafRef.current !== null) {
				window.cancelAnimationFrame(launchRafRef.current);
			}
		};
	}, []);

	const removeItem = useCallback((id: string) => {
		setItems((current) => current.filter((item) => item.id !== id));
		setRemovingIds((current) => current.filter((removingId) => removingId !== id));
	}, []);

	const handleCancelEdit = useCallback(() => {
		setEditingId(null);
		setDraft(draftBeforeEditRef.current);
		draftBeforeEditRef.current = "";
	}, []);

	const handleStartEdit = useCallback(
		(item: ProjectButterQueueEntry) => {
			if (!editingId) {
				draftBeforeEditRef.current = draft;
			}
			setEditingId(item.id);
			setDraft(item.title);
			requestAnimationFrame(() => {
				const textarea = inputRef.current;
				if (!textarea) {
					return;
				}
				textarea.focus();
				const end = textarea.value.length;
				textarea.setSelectionRange(end, end);
			});
		},
		[draft, editingId],
	);

	const handleDelete = useCallback(
		(id: string) => {
			if (id === editingId) {
				handleCancelEdit();
			}
			if (shouldReduceMotion) {
				removeItem(id);
				return;
			}
			setRemovingIds((current) => (current.includes(id) ? current : [...current, id]));
			window.setTimeout(() => removeItem(id), ROW_EXIT_DURATION_MS);
		},
		[editingId, handleCancelEdit, removeItem, shouldReduceMotion],
	);

	const handleSendNow = useCallback(
		(item: ProjectButterQueueEntry) => {
			if (item.id === editingId) {
				handleCancelEdit();
			}
			setItems((current) => current.filter((entry) => entry.id !== item.id));
			setStatusMessage(`Sent immediately: ${item.title}`);
			setLiveAnnouncement(`Sent immediately: ${item.title}`);
		},
		[editingId, handleCancelEdit],
	);

	const handleReset = useCallback(() => {
		if (launchRafRef.current !== null) {
			window.cancelAnimationFrame(launchRafRef.current);
			launchRafRef.current = null;
		}
		setItems([...INITIAL_QUEUE_ITEMS]);
		setEditingId(null);
		setRemovingIds([]);
		setPendingArrivalId(null);
		setMeteorFlight(null);
		setStatusMessage(null);
		setDraft("");
	}, []);

	const handleSubmit = useCallback(
		(mode: "queue" | "send-now" = "queue") => {
			const trimmed = draft.trim();
			if (!trimmed) {
				return;
			}

			if (editingId) {
				if (mode === "send-now") {
					setItems((current) => current.filter((item) => item.id !== editingId));
					setStatusMessage(`Sent immediately: ${trimmed}`);
					setLiveAnnouncement(`Sent immediately: ${trimmed}`);
				} else {
					setItems((current) => current.map((item) => (item.id === editingId ? { ...item, title: trimmed } : item)));
					setLiveAnnouncement(`Updated queued message: ${trimmed}`);
				}
				setEditingId(null);
				setDraft(draftBeforeEditRef.current);
				draftBeforeEditRef.current = "";
				return;
			}

			if (mode === "send-now") {
				setStatusMessage(`Sent immediately: ${trimmed}`);
				setLiveAnnouncement(`Sent immediately: ${trimmed}`);
				setDraft("");
				return;
			}

			nextIdRef.current += 1;
			const newItem: ProjectButterQueueEntry = {
				id: `pb-${nextIdRef.current}`,
				title: trimmed,
			};

			setItems((current) => [...current, newItem]);
			setStatusMessage(null);
			setDraft("");

			const textarea = inputRef.current;
			if (!textarea || shouldReduceMotion) {
				setLiveAnnouncement(`Queued: ${trimmed}`);
				return;
			}

			const rect = textarea.getBoundingClientRect();
			const computed = window.getComputedStyle(textarea);
			const paddingLeft = Number.parseFloat(computed.paddingLeft) || 0;
			const paddingTop = Number.parseFloat(computed.paddingTop) || 0;
			const fromLeft = rect.left + paddingLeft;
			const fromTop = rect.top + paddingTop;
			const fromWidth = Math.max(40, rect.width - paddingLeft * 2);
			const originX = measureTextLineEndX(trimmed, computed.font, fromWidth);
			const originY = 10;
			const landsOnCount = !isOpen;

			setPendingArrivalId(newItem.id);
			if (launchRafRef.current !== null) {
				window.cancelAnimationFrame(launchRafRef.current);
			}
			launchRafRef.current = window.requestAnimationFrame(() => {
				launchRafRef.current = null;
				const targetRow = landsOnCount
					? null
					: containerRef.current?.querySelector<HTMLElement>(`[data-queue-id="${newItem.id}"]`) ?? null;
				const list = listRef.current;
				if (!landsOnCount && targetRow && list) {
					const rowBottom = targetRow.offsetTop + targetRow.offsetHeight;
					if (rowBottom > list.scrollTop + list.clientHeight) {
						list.scrollTop = rowBottom - list.clientHeight;
					}
				}

				const target = landsOnCount ? countRef.current : targetRow;
				if (!target) {
					setPendingArrivalId((current) => (current === newItem.id ? null : current));
					return;
				}

				const targetRect = target.getBoundingClientRect();
				const endX = landsOnCount ? targetRect.left + targetRect.width / 2 : targetRect.left + 16;
				const endY = targetRect.top + targetRect.height / 2;

				setMeteorFlight({
					id: newItem.id,
					text: trimmed,
					fromLeft,
					fromTop,
					fromWidth,
					originX,
					originY,
					dx: endX - (fromLeft + originX),
					dy: endY - (fromTop + originY),
				});
			});
		},
		[draft, editingId, isOpen, shouldReduceMotion],
	);

	// Tick count + ring pulse when the lead meteor dot arrives, then clean up and highlight landed row.
	useEffect(() => {
		if (!meteorFlight) {
			return undefined;
		}
		const activeFlight = meteorFlight;
		const landsOnCount = !isOpen;
		const arriveMs = Math.round((METEOR_START_DELAY_SECONDS + METEOR_DURATION_SECONDS * 0.9) * 1000);
		const finishMs = Math.round(
			(METEOR_START_DELAY_SECONDS + (METEOR_TRAIL_LENGTH - 1) * METEOR_TRAIL_GAP_SECONDS + METEOR_DURATION_SECONDS) *
				1000,
		);

		const arriveTimer = window.setTimeout(() => {
			setPendingArrivalId((current) => (current === activeFlight.id ? null : current));
			setLiveAnnouncement(`Queued: ${activeFlight.text}`);
			if (landsOnCount && countRef.current && typeof countRef.current.animate === "function") {
				const ringColor = readCssToken("--ds-border-bold", "rgba(11, 18, 14, 0.2)");
				countRef.current.animate(
					[
						{ boxShadow: `0 0 0 0 ${ringColor}` },
						{ boxShadow: "0 0 0 4px transparent" },
					],
					{
						duration: motionDuration.slower * 1000,
						easing: readCssToken("--ease-out", "ease-out"),
					},
				);
			}
		}, arriveMs);

		const finishTimer = window.setTimeout(() => {
			setMeteorFlight((current) => (current?.id === activeFlight.id ? null : current));
			setPendingArrivalId((current) => (current === activeFlight.id ? null : current));
			if (!landsOnCount) {
				const landedRow = containerRef.current?.querySelector<HTMLElement>(`[data-queue-id="${activeFlight.id}"]`);
				if (landedRow && typeof landedRow.animate === "function") {
					const flashBg = readCssToken("--ds-background-accent-blue-subtlest", "rgba(24, 104, 219, 0.12)");
					landedRow.animate(
						[
							{ backgroundColor: flashBg, transform: "scale(0.98)" },
							{ backgroundColor: flashBg, offset: 0.35, transform: "scale(1)" },
							{ backgroundColor: "transparent", transform: "scale(1)" },
						],
						{
							duration: motionDuration.slowest * 1000,
							easing: readCssToken("--ease-out", "ease-out"),
						},
					);
				}
			}
		}, finishMs);

		return () => {
			window.clearTimeout(arriveTimer);
			window.clearTimeout(finishTimer);
		};
	}, [isOpen, meteorFlight]);

	const moveItem = useCallback((id: string, targetIndex: number) => {
		setItems((current) => {
			const fromIndex = current.findIndex((item) => item.id === id);
			const clampedTarget = Math.max(0, Math.min(current.length - 1, targetIndex));
			if (fromIndex === -1 || fromIndex === clampedTarget) {
				return current;
			}
			const next = [...current];
			const [moved] = next.splice(fromIndex, 1);
			if (!moved) {
				return current;
			}
			next.splice(clampedTarget, 0, moved);
			return next;
		});
	}, []);

	const handleGripPointerDown = useCallback((event: PointerEvent<HTMLButtonElement>, id: string) => {
		if (event.button !== 0) {
			return;
		}
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		setDraggingId(id);
	}, []);

	const handleGripPointerMove = useCallback(
		(event: PointerEvent<HTMLButtonElement>, id: string) => {
			if (draggingId !== id || !listRef.current) {
				return;
			}
			const rows = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-queue-id]"));
			const targetIndex = rows.filter((row) => {
				if (row.dataset.queueId === id) {
					return false;
				}
				const rect = row.getBoundingClientRect();
				return rect.top + rect.height / 2 < event.clientY;
			}).length;
			moveItem(id, targetIndex);
		},
		[draggingId, moveItem],
	);

	const handleGripPointerEnd = useCallback((event: PointerEvent<HTMLButtonElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		setDraggingId(null);
	}, []);

	const handleGripKeyDown = useCallback(
		(event: KeyboardEvent<HTMLButtonElement>, item: ProjectButterQueueEntry, index: number) => {
			if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
				return;
			}
			event.preventDefault();
			const targetIndex = event.key === "ArrowUp" ? index - 1 : index + 1;
			if (targetIndex < 0 || targetIndex >= items.length) {
				return;
			}
			moveItem(item.id, targetIndex);
			setLiveAnnouncement(`${item.title} moved to position ${targetIndex + 1} of ${items.length}`);
		},
		[items.length, moveItem],
	);

	// FLIP: slide sibling rows smoothly into their new slots when the order changes.
	useLayoutEffect(() => {
		const list = listRef.current;
		const previousTops = rowTopsRef.current;
		const nextTops = new Map<string, number>();
		if (!list || !isOpen) {
			rowTopsRef.current = nextTops;
			return;
		}
		list.querySelectorAll<HTMLElement>("[data-queue-id]").forEach((row) => {
			const id = row.dataset.queueId ?? "";
			const top = row.offsetTop;
			nextTops.set(id, top);
			const previousTop = previousTops.get(id);
			if (
				shouldReduceMotion ||
				previousTop === undefined ||
				previousTop === top ||
				id === draggingId ||
				typeof row.animate !== "function"
			) {
				return;
			}
			row.animate(
				[{ transform: `translateY(${previousTop - top}px)` }, { transform: "translateY(0)" }],
				{
					duration: motionDuration.normal * 1000,
					easing: readCssToken("--ease-out", "ease-out"),
				},
			);
		});
		rowTopsRef.current = nextTops;
	}, [draggingId, isOpen, items, shouldReduceMotion]);

	return (
		<div ref={containerRef} className="flex w-full max-w-md flex-col gap-1.5">
			{items.length > 0 ? (
				<Queue variant="project-butter">
					<QueueSection onOpenChange={setIsOpen} open={isOpen}>
						<QueueSectionTrigger>
							<QueueSectionLabel
								count={displayedCount}
								countRef={countRef}
								label={displayedCount === 1 ? "message queued" : "messages queued"}
								nextPreview={items[0]?.title}
							/>
						</QueueSectionTrigger>
						<QueueSectionContent>
							<QueueList isDragging={Boolean(draggingId)} listRef={listRef}>
								{items.map((item, index) => {
									const isItemEditing = editingId === item.id;
									const isItemRemoving = removingIds.includes(item.id);
									const isItemDragging = draggingId === item.id;
									const isItemArriving = pendingArrivalId === item.id;

									return (
										<QueueItem
											key={item.id}
											data-queue-id={item.id}
											isArriving={isItemArriving}
											isDragging={isItemDragging}
											isEditing={isItemEditing}
											isRemoving={isItemRemoving}
										>
											<div className="flex min-w-0 items-center gap-2">
												<QueueItemDragHandle
													aria-label={`Reorder ${item.title}. Use up and down arrow keys to move.`}
													disabled={isItemRemoving}
													onKeyDown={(event) => handleGripKeyDown(event, item, index)}
													onLostPointerCapture={handleGripPointerEnd}
													onPointerCancel={handleGripPointerEnd}
													onPointerDown={(event) => handleGripPointerDown(event, item.id)}
													onPointerMove={(event) => handleGripPointerMove(event, item.id)}
													onPointerUp={handleGripPointerEnd}
												/>
												<QueueItemContent isEditing={isItemEditing} isTooltipDisabled={Boolean(draggingId)}>
													{item.title}
												</QueueItemContent>
												{isItemEditing ? (
													<QueueItemEditingBadge />
												) : (
													<QueueItemActions>
														<QueueItemAction aria-label={`Delete ${item.title}`} onClick={() => handleDelete(item.id)}>
															<Icon aria-hidden render={<DeleteIcon label="" size="small" />} />
														</QueueItemAction>
														<QueueItemAction aria-label={`Edit ${item.title}`} onClick={() => handleStartEdit(item)}>
															<Icon aria-hidden render={<EditIcon label="" size="small" />} />
														</QueueItemAction>
														<QueueItemAction aria-label={`Send ${item.title} immediately`} onClick={() => handleSendNow(item)}>
															<Icon aria-hidden render={<ArrowUpIcon label="" size="small" />} />
														</QueueItemAction>
													</QueueItemActions>
												)}
											</div>
										</QueueItem>
									);
								})}
							</QueueList>
						</QueueSectionContent>
					</QueueSection>
				</Queue>
			) : null}

			<div
				className="relative z-10 rounded-xl border border-border bg-surface p-3"
				style={{ boxShadow: composerUpwardShadow }}
			>
				<PromptInput
					allowOverflow
					className={cn(composerPromptInputClassName, "relative z-10")}
					onSubmit={() => handleSubmit("queue")}
				>
					{isEditing ? (
						<PromptInputHeader className="px-2 pt-0 pb-1.5">
							<div className="flex items-center gap-1.5 text-xs leading-4 font-medium text-text-subtle">
								<Icon aria-hidden className="size-3 text-icon-subtle" render={<EditIcon label="" size="small" />} />
								<span>Editing queued message</span>
							</div>
						</PromptInputHeader>
					) : null}

					<PromptInputBody>
						<InputGroupTextarea
							ref={inputRef}
							aria-label={isEditing ? "Edit queued message" : "Queue a follow-up message"}
							className="min-h-6 max-h-[120px] px-0 py-0 text-sm font-normal leading-6 text-text shadow-none outline-none ring-0 placeholder:text-text-subtlest"
							name="message"
							onChange={(event) => setDraft(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Escape" && isEditing) {
									event.preventDefault();
									handleCancelEdit();
									return;
								}
								if (event.key === "Enter" && !event.shiftKey) {
									event.preventDefault();
									if (event.metaKey || event.ctrlKey) {
										handleSubmit("send-now");
									} else {
										handleSubmit("queue");
									}
								}
							}}
							placeholder={isEditing ? "Edit queued message..." : "Queue a follow-up message..."}
							rows={1}
							value={draft}
						/>
					</PromptInputBody>

					<PromptInputFooter className="mt-3 justify-between px-0 pb-0">
						<PromptInputTools>
							<PromptInputActionMenu open={isAddMenuOpen} onOpenChange={setIsAddMenuOpen}>
								<PromptInputActionMenuTrigger aria-label="Add" className="rounded-md" size="icon-sm" variant="ghost">
									<AddIcon label="" />
								</PromptInputActionMenuTrigger>
								<PromptInputActionMenuContent>
									<PromptInputActionAddAttachments
										elemBefore={<UploadIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										Upload file
									</PromptInputActionAddAttachments>
									<PromptInputActionAddScreenshot
										elemBefore={<ScreenIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										Take screenshot
									</PromptInputActionAddScreenshot>
									<PromptInputActionMenuItem
										elemBefore={<LinkIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										Add a link
									</PromptInputActionMenuItem>
									<PromptInputActionMenuItem
										elemBefore={<MentionIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										Mention someone
									</PromptInputActionMenuItem>
									<PromptInputActionMenuItem
										elemBefore={<AddIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										More formatting
									</PromptInputActionMenuItem>
									<PromptInputActionMenuItem
										elemBefore={<PageIcon label="" />}
										onSelect={() => setIsAddMenuOpen(false)}
									>
										Add current page as context
									</PromptInputActionMenuItem>
								</PromptInputActionMenuContent>
							</PromptInputActionMenu>

							<Popover open={isCustomizeMenuOpen} onOpenChange={handleCustomizeMenuOpenChange}>
								<PopoverTrigger render={<PromptInputPreferencesButton aria-label="Customize" />} />
								<PopoverContent align="start" className="w-auto p-1" side="top" sideOffset={8}>
									<PopoverTitle className="sr-only">Customize sources</PopoverTitle>
									<CustomizeMenu
										companyKnowledgeEnabled={companyKnowledgeEnabled}
										onClose={() => setIsCustomizeMenuOpen(false)}
										onCompanyKnowledgeChange={setCompanyKnowledgeEnabled}
										onReasoningChange={setSelectedReasoning}
										onWebResultsChange={setWebResultsEnabled}
										selectedReasoning={selectedReasoning}
										showReasoning={false}
										webResultsEnabled={webResultsEnabled}
									/>
								</PopoverContent>
							</Popover>
						</PromptInputTools>

						<div className="flex h-9 min-w-0 shrink-0 items-center justify-end gap-1">
							{isEditing ? (
								<>
									<PromptInputButton
										aria-label="Cancel editing"
										className="rounded-md text-icon-subtle hover:text-icon"
										onClick={handleCancelEdit}
										size="icon-sm"
										variant="ghost"
									>
										<CrossIcon label="" />
									</PromptInputButton>
									<PromptInputSubmit
										aria-label="Save queued message"
										className="rounded-md hover:opacity-90 active:opacity-80"
										disabled={!hasDraft}
										size="icon-sm"
										status="ready"
									>
										<CheckMarkIcon label="" />
									</PromptInputSubmit>
								</>
							) : (
								<>
									<RovoComposerReasoningSelector
										companyKnowledgeEnabled={companyKnowledgeEnabled}
										onCompanyKnowledgeChange={setCompanyKnowledgeEnabled}
										onOpenChange={handleAutoMenuOpenChange}
										onReasoningChange={setSelectedReasoning}
										onWebResultsChange={setWebResultsEnabled}
										open={isAutoMenuOpen}
										selectedReasoning={selectedReasoning}
										webResultsEnabled={webResultsEnabled}
									/>
									<PromptInputSubmit
										aria-label="Add to queue"
										className="rounded-md hover:opacity-90 active:opacity-80"
										disabled={!hasDraft}
										size="icon-sm"
										status="ready"
									>
										<ArrowUpIcon label="" />
									</PromptInputSubmit>
								</>
							)}
						</div>
					</PromptInputFooter>
				</PromptInput>
			</div>

			{items.length === 0 || statusMessage ? (
				<div className="flex items-center justify-between gap-2 px-1 text-xs leading-4 text-text-subtlest">
					<span className="min-w-0 truncate">{statusMessage ?? "Queue empty"}</span>
					{items.length === 0 ? (
						<Button onClick={handleReset} size="compact" type="button" variant="outline">
							Reset queue
						</Button>
					) : null}
				</div>
			) : null}

			<span className="sr-only" role="status">
				{liveAnnouncement}
			</span>

			{meteorFlight ? <QueueMeteorOverlay flight={meteorFlight} /> : null}
		</div>
	);
}
