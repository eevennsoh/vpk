"use client";

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactElement } from "react";
import { motion } from "motion/react";
import { useMediaQuery } from "@/hooks/use-media-query";

import CheckMarkIcon from "@atlaskit/icon/core/check-mark";
import {
	AgentListIdentity,
	AgentListRow,
	type AgentListRowHoverActions,
} from "@/components/blocks/agent-list/agent-list-card";
import {
	isLocalAgentListItem,
	toAgentListResumeCommand,
} from "@/components/blocks/agent-list/agent-list-session";
import type { JiraSidebarSessionItem } from "@/components/blocks/product-sidebar/variants/jira";
import {
	JiraSessionFlyoutTrigger,
	type JiraSessionFlyoutHandle,
} from "@/components/blocks/product-sidebar/variants/jira-session-flyout";
import type { JiraIssueAgentSessionDragBinding } from "@/components/blocks/jira-issue/agent-session-drag";
import { Icon } from "@/components/ui/icon";
import {
	CardGlowLayers,
	cardGlowSurfaceStyle,
	type CardGlowSurfaceRef,
	useCardGlowPointer,
	useCardGlowSurface,
} from "@/components/visual/card-glow";
import { cn } from "@/lib/utils";

import {
	AGENT_SESSION_TOP_ARRIVAL_OFFSET,
	AGENT_SESSION_TOP_ARRIVAL_TRANSITION,
} from "./agent-session-arrival-motion";
import { approveActionLabel } from "./agent-session-approve";
import { SESSION_DRAG_INTERACTIVE_SELECTOR } from "./agent-session-drag-interactive";
import {
	AgentSessionLifecycle,
	AgentSessionShortLifecycleIcon,
} from "./agent-session-lifecycle";
import { AgentSessionMediumDrag } from "./agent-session-medium-drag";
import {
	AgentSessionLongMetadata,
	AgentSessionShortMetadata,
} from "./agent-session-metadata";
import { AgentSessionMoreMenu } from "./agent-session-more-menu";
import { agentSessionMoreTrigger } from "./agent-session-menu-trigger";
import { AgentSessionContinueMenu } from "./agent-session-continue-menu";
import { AgentSessionExpiredHint } from "./agent-session-expired-hint";
import { AgentSessionViewerTooltip, agentSessionPrivacyHint } from "./agent-session-viewer-hint";
import { AgentSessionSelectMark } from "./agent-session-select-mark";
import { selectionGestureFromModifierKeys } from "./agent-session-selection-gesture";
import { agentSessionAccentColor } from "./agent-session-transfer-member";
import { isTransferSourceFaded } from "./session-cohort";
import {
	type AgentSessionDensity,
	type AgentSessionItem,
	type AgentSessionProps,
	type AgentSessionSelectionGesture,
	getAgentSessionRole,
	getAgentSessionAttribution,
	type AgentSessionTriageRow,
	type AgentSessionWorkItemDraft,
	type AgentSessionWorkItemOption,
} from "./agent-session-types";
import { useAgentSessionMenu } from "./use-agent-session-menu";
import { useAgentSessionToolCallHandoff } from "./use-agent-session-tool-call-handoff";
import { AgentSessionAvatarPreviewContext, type AgentSessionAvatarPreview } from "./agent-session-avatar-preview";
import { motionDuration, motionEase } from "@/lib/motion";

const STATUS_DEPARTURE_TRANSITION = { duration: 2 * motionDuration.normal, ease: motionEase.linear };
const STATUS_DEPARTURE_TARGET = { opacity: 0, scale: 0.92, y: 0 };
const SESSION_ENTRANCE = "sessionEntrance";
const STATUS_REENTRY_AVATAR_MOTION = { repeat: 0, repeatDelayMs: 0 } as const;
const SESSION_IDENTITY_FRAME_SIZE = 32;

/** Keep row registration and focus restoration tied to the departing DOM owner. */
function useAgentSessionDepartureFocus({
	glowPlaneSurface,
	isDeparting,
	isOnGlowPlane,
}: Readonly<{
	glowPlaneSurface?: CardGlowSurfaceRef;
	isDeparting: boolean;
	isOnGlowPlane: boolean;
}>) {
	const rowRef = useRef<HTMLLIElement | null>(null);
	const focusedControlRef = useRef<HTMLElement | null>(null);
	const restoreFocusAfterDepartureRef = useRef(false);
	const setRowNode = useCallback((node: HTMLLIElement | null) => {
		rowRef.current = node;
		const unregisterGlow = isOnGlowPlane ? glowPlaneSurface?.(node) : undefined;
		return () => {
			if (rowRef.current === node) rowRef.current = null;
			unregisterGlow?.();
		};
	}, [glowPlaneSurface, isOnGlowPlane]);
	useLayoutEffect(() => {
		if (isDeparting || !restoreFocusAfterDepartureRef.current) return;
		// A viewer may have focused another row during the exit; do not steal it.
		const currentFocus = document.activeElement;
		if (currentFocus !== document.body && currentFocus !== document.documentElement) {
			restoreFocusAfterDepartureRef.current = false;
			return;
		}
		const previousControl = focusedControlRef.current;
		const focusTarget = previousControl?.isConnected && rowRef.current?.contains(previousControl)
			? previousControl
			: rowRef.current?.querySelector<HTMLElement>("article[tabindex], button[tabindex]");
		focusTarget?.focus({ preventScroll: true });
		restoreFocusAfterDepartureRef.current = false;
	}, [isDeparting]);
	return {
		setRowNode,
		onBlurCapture: () => {
			if (isDeparting) restoreFocusAfterDepartureRef.current = true;
		},
		onFocusCapture: (event: FocusEvent<HTMLLIElement>) => {
			focusedControlRef.current = event.target as HTMLElement;
		},
	};
}

/** Motion targets stay pure; focus and lifecycle effects live in their hooks. */
function resolveAgentSessionCardMotion({
	animateLayout,
	arrivalDelaySeconds,
	arrivalStartOffset,
	clipInteriorEntrance,
	isDeparting,
	isTransferSource,
	shouldPlayArrival,
	shouldPlayDeparture,
	playingEntrance,
	shouldReduceMotion,
	waitingForArrival,
}: Readonly<{
	animateLayout: boolean;
	arrivalDelaySeconds?: number;
	arrivalStartOffset: string;
	clipInteriorEntrance: boolean;
	isDeparting: boolean;
	isTransferSource: boolean;
	shouldPlayArrival: boolean;
	shouldPlayDeparture: boolean;
	playingEntrance: boolean;
	shouldReduceMotion: boolean | null;
	waitingForArrival: boolean;
}>) {
	// Layout projection needs a numeric resting offset to measure and move existing rows.
	return {
		animate: waitingForArrival ? { opacity: 0, scale: 1, y: arrivalStartOffset }
			: shouldPlayDeparture ? STATUS_DEPARTURE_TARGET
			: playingEntrance ? SESSION_ENTRANCE : { opacity: 1, scale: 1, y: 0 },
		variants: { [SESSION_ENTRANCE]: {
			opacity: [0, 1], scale: [1, 1], y: [arrivalStartOffset, "0%"],
			...(clipInteriorEntrance ? {
				clipPath: ["inset(100% -4px -4px)", "inset(0% -4px -4px)"],
				transitionEnd: { clipPath: "none" },
			} : {}),
		} },
		ariaHidden: isTransferSource || isDeparting || undefined,
		departing: isDeparting || undefined,
		transition: shouldReduceMotion ? { duration: 0 } : shouldPlayDeparture
			? STATUS_DEPARTURE_TRANSITION
			: {
				...AGENT_SESSION_TOP_ARRIVAL_TRANSITION,
				delay: (arrivalDelaySeconds ?? 0) + (shouldPlayArrival ? motionDuration.xxshort / 2 : 0),
				layout: animateLayout && !isDeparting && !shouldPlayArrival ? AGENT_SESSION_TOP_ARRIVAL_TRANSITION : { duration: 0 },
			},
		willChange: shouldPlayDeparture || shouldPlayArrival ? "opacity, transform" : undefined,
	};
}

/** Hold the old lifecycle through reentry and derive the row's motion targets. */
function useAgentSessionCardTransition({
	animateLayout,
	arrivalDelaySeconds,
	arrivalStartOffset,
	clipInteriorEntrance,
	hasAnimatedIdentity,
	isArriving,
	isDeparting,
	isStateChanged,
	isTransferSource,
	item,
	onArrivalComplete,
	shouldReduceMotion,
}: Readonly<{
	animateLayout: boolean;
	arrivalDelaySeconds?: number;
	arrivalStartOffset: string;
	clipInteriorEntrance: boolean;
	hasAnimatedIdentity: boolean;
	isArriving: boolean;
	isDeparting: boolean;
	isStateChanged: boolean;
	isTransferSource: boolean;
	item: AgentSessionItem;
	onArrivalComplete?: () => void;
	shouldReduceMotion: boolean | null;
}>) {
	const [lifecycleState, setLifecycleState] = useState<AgentSessionItem["state"]>(item.state);
	const [phase, setPhase] = useState<"pending-arrival" | "arrival" | "avatar" | "status">(
		isArriving && !isStateChanged && !shouldReduceMotion ? "pending-arrival" : "arrival",
	);
	useEffect(() => {
		if (!isStateChanged || isDeparting || shouldReduceMotion) {
			setLifecycleState(item.state);
			setPhase("arrival");
		}
	}, [isDeparting, isStateChanged, item.state, shouldReduceMotion]);
	// The beat, not the mark: remounting an unreviewed card must not replay it.
	const shouldPlayArrival = isArriving && !isDeparting && !shouldReduceMotion;
	const shouldPlayDeparture = isDeparting && !shouldReduceMotion;
	const shouldPlayStatusReentry = shouldPlayArrival && isStateChanged && phase === "arrival";
	// A first-place revision has no arrival callback to start the avatar beat.
	const shouldRotateAvatar = !isDeparting && !shouldReduceMotion && (
		phase === "avatar" || (isStateChanged && !isArriving && hasAnimatedIdentity && lifecycleState !== item.state)
	);
	// Both in-place revisions and reentries hold the old glyph until the beat ends.
	const shownLifecycleState = shouldPlayStatusReentry || shouldRotateAvatar ? lifecycleState : item.state;
	const handleArrivalComplete = () => {
		if (shouldPlayArrival && phase === "arrival") {
			const rotateAvatar = isStateChanged && hasAnimatedIdentity;
			setPhase(rotateAvatar ? "avatar" : "status");
			if (!rotateAvatar) setLifecycleState(item.state);
			onArrivalComplete?.();
		}
	};
	const handleAvatarComplete = () => {
		setLifecycleState(item.state);
		setPhase("status");
	};
	return {
		handleArrivalComplete,
		handleAvatarComplete,
		shouldPlayDeparture,
		shouldRotateAvatar,
		shownLifecycleState,
		rowMotion: resolveAgentSessionCardMotion({
			animateLayout,
			arrivalDelaySeconds,
			arrivalStartOffset,
			clipInteriorEntrance,
			isDeparting,
			isTransferSource,
			shouldPlayArrival,
			shouldPlayDeparture,
			playingEntrance: shouldPlayArrival && phase === "arrival",
			shouldReduceMotion,
			waitingForArrival: shouldPlayArrival && phase === "pending-arrival",
		}),
	};
}

export function AgentSessionCard({
	animateLayout = true,
	allowViewerView = false,
	arrivalDelaySeconds,
	arrivalStartOffset = AGENT_SESSION_TOP_ARRIVAL_OFFSET,
	arrivalRowGapPx = 0,
	clipInteriorEntrance = false,
	captured = false,
	density = "unlinked",
	flyoutHandle,
	flyoutSession,
	getResumeCommand,
	glowBloom = false,
	glowStroke = false,
	hoverTone = "surface",
	isArriving = false,
	isDeparting = false,
	isStateChanged = false,
	isFlyoutActive = false,
	isHighlighted = false,
	isNew = false,
	isResumable,
	isSelected,
	item,
	localSessionAction = "continue",
	moreMenuPortalled,
	moreMenuPositionerClassName,
	moreMenuVariant,
	tooltipPositionerClassName,
	onArrivalComplete,
	onDepartureComplete,
	onStateChangeComplete,
	onWorkingActivityComplete,
	onContinueInAgent,
	onCopyResume,
	onCreateWorkItemFromDraft,
	onDeleteSession,
	onItemHover,
	onLinkWorkItem,
	onMoreMenuOpenChange,
	onRenameSession,
	onToggleVisibility,
	onView,
	padding = "default",
	renderAgentAvatar,
	trailingAlign = "center",
	sessionDrag,
	showMoreMenu = true,
	showLifecycleLabel: showLifecycleLabelProp,
	showLifecycle = true,
	animateLifecycleVisibility = false,
	lifecycleLabelPlacement = "trailing",
	showLinkWorkItemMenuItem = true,
	showWorkingSpinner = false,
	showBranch = false,
	triageRow,
	draggingIds,
	visibilityLabel = "Archive",
	workItemOptions,
}: Readonly<{
	animateLayout?: boolean;
	allowViewerView?: boolean;
	arrivalDelaySeconds?: number;
	arrivalStartOffset?: string;
	arrivalRowGapPx?: number;
	clipInteriorEntrance?: boolean;
	captured?: boolean;
	/** The picker adds a compact leading identity and labeled status to the shared row shapes. */
	density?: AgentSessionDensity | "picker";
	/** Omit on long density — those rows have no hover flyout. */
	flyoutHandle?: JiraSessionFlyoutHandle;
	flyoutSession?: JiraSidebarSessionItem;
	getResumeCommand?: (item: AgentSessionItem) => string | undefined;
	/**
	 * Wash the agent's accent behind the row on hover. Independent of
	 * {@link glowStroke} so the two halves of the treatment can be judged
	 * separately. Requires the host list to carry `CARD_GLOW_EFFECT_STYLE`.
	 */
	glowBloom?: boolean;
	/**
	 * Trace the agent's accent along the card edge on hover. Independent of
	 * {@link glowBloom}. Both default off: the list host that wants the
	 * treatment turns it on, so picker menus and attached rows stay flat.
	 */
	glowStroke?: boolean;
	/** Match neutral menu rows when the card is used as a menu choice. */
	hoverTone?: "surface" | "menu";
	/** Play the one-shot arrival beat. A remounted card must not re-arm it. */
	isArriving?: boolean;
	/** Fade the old lifecycle at its previous slot before the row moves to the top. */
	isDeparting?: boolean;
	/** Replay a visible lifecycle revision without re-keying the interactive row. */
	isStateChanged?: boolean;
	/** Keep the row's hover treatment while its portalled flyout chain is active. */
	isFlyoutActive?: boolean;
	/** Light this row for a pointer hovering its matching board session. */
	isHighlighted?: boolean;
	/** Carry the persistent unreviewed mark. Outlives the beat. */
	isNew?: boolean;
	isResumable?: (item: AgentSessionItem) => boolean;
	/** Single-select highlight owned by the list, including pointer hover with menu styling. */
	isSelected?: boolean;
	item: AgentSessionItem;
	localSessionAction?: AgentSessionProps["localSessionAction"];
	moreMenuVariant?: AgentSessionProps["moreMenuVariant"];
	onArrivalComplete?: () => void;
	onDepartureComplete?: () => void;
	onStateChangeComplete?: () => void;
	onWorkingActivityComplete?: (itemId: string) => void;
	/** Reopen a local session in its own agent. Omit to disable the menu row. */
	onContinueInAgent?: (item: AgentSessionItem) => void;
	onCopyResume?: (item: AgentSessionItem) => void;
	/** Create a work item named in the menu's Create new tab. Omit to disable that tab. */
	onCreateWorkItemFromDraft?: (item: AgentSessionItem, draft: AgentSessionWorkItemDraft) => void;
	/** Delete a cloud session record. Omit to disable the menu row. */
	onDeleteSession?: (item: AgentSessionItem) => void;
	onItemHover?: (item: AgentSessionItem | null) => void;
	/** Link the session to a work item picked in the menu. Omit to disable that tab. */
	onLinkWorkItem?: (item: AgentSessionItem, workItemKey?: string) => void;
	/** Rename a cloud session. Omit to disable the menu row. */
	onRenameSession?: (item: AgentSessionItem) => void;
	onToggleVisibility?: (item: AgentSessionItem) => void;
	onView?: (item: AgentSessionItem) => void;
	/**
	 * Article inset. Assignment pickers use `compact` (`px-3 py-2` / 8px
	 * vertical) so stacked menu rows sit tighter than catalog cards.
	 */
	padding?: "default" | "compact";
	renderAgentAvatar?: AgentSessionAvatarPreview;
	/** Keep status and replacement actions centered beside the shared title/metadata column. */
	trailingAlign?: "center" | "metadata";
	/**
	 * Overlay stacking for the owner more-menu. Assignment's picker sits above
	 * the default dropdown tier, so it passes a higher `z-` or the menu opens
	 * behind the picker.
	 */
	moreMenuPositionerClassName?: string;
	tooltipPositionerClassName?: string;
	/**
	 * Portal the more-menu. Nested clipped overlays can pass `false`;
	 * assignment uses the default portal so Rename / Delete escape the picker.
	 */
	moreMenuPortalled?: boolean;
	/** Tell a host overlay when the portalled more-menu is open so it can stay mounted. */
	onMoreMenuOpenChange?: (open: boolean) => void;
	sessionDrag?: JiraIssueAgentSessionDragBinding;
	showMoreMenu?: boolean;
	/** Keep false only for compact consumers that borrow long-density title geometry. */
	showLifecycleLabel?: boolean;
	showLifecycle?: AgentSessionProps["showLifecycle"];
	animateLifecycleVisibility?: AgentSessionProps["animateLifecycleVisibility"];
	lifecycleLabelPlacement?: AgentSessionProps["lifecycleLabelPlacement"];
	/** Shows the Link work item row without changing the underlying link capabilities. */
	showLinkWorkItemMenuItem?: boolean;
	/** Shows the experimental Working indicator in the short row's lifecycle slot. */
	showWorkingSpinner?: boolean;
	showBranch?: boolean;
	triageRow?: AgentSessionTriageRow | null;
	draggingIds?: ReadonlySet<string>;
	/** Accessible name for the menu's dismiss row. Archive in the active list, Unarchive in the archived view. */
	visibilityLabel?: string;
	/** Work items the menu's Link work item submenu offers. */
	workItemOptions?: readonly AgentSessionWorkItemOption[];
}>) {
	const avatarPreview = use(AgentSessionAvatarPreviewContext);
	const shouldReduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
	// The glow reads the pointer on the list item, not the article: the article
	// spreads the drag binding, which owns `onPointerMove`. Custom properties
	// inherit, so the layers inside still see what the item writes.
	//
	// Two ways in. A host that encloses its rows in a proximity plane — the
	// session column does — drives every row from one window-level pointer, so
	// the stroke is already tracing as the cursor approaches the column. Without
	// a plane the row tracks its own hover and lights only under the pointer.
	// Either layer needs the accent, the stacking context and a pointer, so the
	// mounting decision is their union; which layer actually paints is decided
	// in `CardGlowLayers`.
	const glow = glowStroke || glowBloom;
	const glowPlaneSurface = useCardGlowSurface();
	const isOnGlowPlane = glow && glowPlaneSurface !== undefined;
	const cardGlow = useCardGlowPointer({ reduceMotion: shouldReduceMotion });
	const tracksOwnPointer = glow && !isOnGlowPlane;
	const departureFocus = useAgentSessionDepartureFocus({ glowPlaneSurface, isDeparting, isOnGlowPlane });
	const { setRowNode } = departureFocus;
	const onItemHoverRef = useRef(onItemHover);
	// Whether the pointer is on *this* row, so unmount cleanup can tell "I was
	// the hovered row" from "a sibling went away".
	const isHoveredRef = useRef(false);

	useEffect(() => {
		onItemHoverRef.current = onItemHover;
	}, [onItemHover]);

	useEffect(() => () => {
		// Hide / filter can unmount the hovered row before pointerleave fires.
		// Only the row that owns the hover may clear it: a filter or capture that
		// unmounts a sibling must not wipe a highlight the pointer still rests on,
		// because no pointerenter would fire to put it back.
		if (isHoveredRef.current) {
			onItemHoverRef.current?.(null);
		}
	}, []);

	const resumeCommand = getResumeCommand?.(item) ?? toAgentListResumeCommand(item);
	// Resume is an affordance, not just a callback: a row the host cannot resume
	// must not render an enabled control, because the button copies the command to
	// the clipboard before `onCopyResume` ever runs.
	const canResume = (isResumable?.(item) ?? true) && resumeCommand.length > 0;
	const cardAnchorRef = useRef<HTMLElement>(null);
	const isCloudSession = !isLocalAgentListItem(item);
	const isLongDensity = density === "long";
	const isPickerDensity = density === "picker";
	const usesLongMetadata = density !== "unlinked" || (item.host ?? item.sessionDetails?.host) === "cloud";
	const isTitleLed = usesLongMetadata && density !== "jira-for-you" && !isPickerDensity;
	const menu = useAgentSessionMenu({
		canResume,
		isCloud: isCloudSession,
		item,
		onContinueInAgent,
		onCopyResume,
		onCreateWorkItemFromDraft,
		onDeleteSession,
		onItemHover,
		onLinkWorkItem,
		onMoreMenuOpenChange,
		onRenameSession,
		onToggleVisibility,
		resumeCommand,
	});

	const approve = triageRow?.approve;
	const mark = triageRow?.mark;
	const isMarked = mark?.isMarked ?? false;
	const isLead = mark?.isLead ?? false;
	const isTransferSource = Boolean(draggingIds?.has(item.id));
	const attribution = getAgentSessionAttribution(item);
	const showSelectedFill = isMarked || (isSelected === true && mark == null);
	const restingFill = hoverTone === "menu"
		? cn("bg-transparent", isSelected === undefined && "hover:bg-bg-neutral-subtle-hovered")
		: "bg-transparent hover:bg-surface-hovered";
	const {
		handleArrivalComplete,
		handleAvatarComplete,
		rowMotion,
		shouldPlayDeparture,
		shouldRotateAvatar,
		shownLifecycleState,
	} = useAgentSessionCardTransition({
		animateLayout,
		arrivalDelaySeconds,
		arrivalStartOffset,
		clipInteriorEntrance,
		hasAnimatedIdentity: (!isTitleLed || mark != null) && attribution !== undefined && item.agent.kind !== "person",
		isArriving,
		isDeparting,
		isStateChanged,
		isTransferSource,
		item,
		onArrivalComplete,
		shouldReduceMotion,
	});

	// The same hover/focus-revealed pair Agent List rows use, with Archive /
	// Unarchive in the slot Agent List gives to Archive. The control always
	// renders; the column supplies `onToggleVisibility` so Archive removes the card.
	// The article is the hit area. RowBody would otherwise wrap only the title
	// column, leaving avatar and padding inert. A triage mark uses that same
	// path so selection is not avatar-only. Hover actions stay buttons so they
	// can stop the article from changing the selection.
	const role = getAgentSessionRole(item);
	const usesLongLifecycle = (isLongDensity || density === "jira-for-you" || isPickerDensity) && lifecycleLabelPlacement === "trailing";
	const showLifecycleLabel = showLifecycleLabelProp ?? usesLongLifecycle;
	const usesFullLifecycle = usesLongLifecycle || (density === "short" && lifecycleLabelPlacement === "trailing" && showLifecycleLabel);
	const hasToolCalls = usesLongLifecycle
		&& (item.host ?? item.sessionDetails?.host) === "cloud"
		&& role === "owner"
		&& !item.privateTo
		&& Boolean(item.workingLabels?.length);
	const toolCallHandoff = useAgentSessionToolCallHandoff({
		cardRef: cardAnchorRef,
		onWorkingActivityComplete,
		reducedMotion: shouldReduceMotion,
		revealLifecycle: showLifecycle && shownLifecycleState === "running" && !isArriving && !isDeparting && !isStateChanged,
		sessionId: hasToolCalls ? item.id : undefined,
		working: item.state === "running",
	});
	const canOpenLocalMenu = role === "owner" && !isCloudSession && localSessionAction === "continue" && (canResume || onContinueInAgent !== undefined);
	const viewSession: typeof onView = role === "owner"
		? isCloudSession || localSessionAction === "view" ? onView : canOpenLocalMenu ? menu.toggleContinue : undefined
		: role === "viewer" && allowViewerView && isCloudSession && !item.privateTo ? onView : undefined;
	function renderLocalContinuation(trigger?: ReactElement) {
		return (
			<AgentSessionContinueMenu
				actions={menu.actions}
				copied={menu.copied}
				item={item}
				onOpenChange={menu.setIsContinueOpen}
				open={menu.isContinueOpen}
				positionerClassName={moreMenuPositionerClassName ?? "z-[600]"}
				{...(trigger === undefined ? { anchor: cardAnchorRef } : { trigger })}
			/>
		);
	}
	const activateCard = viewSession === undefined && mark == null
		? undefined
		: (gesture: AgentSessionSelectionGesture) => {
			if (mark != null) {
				mark.onActivate(gesture);
				return;
			}
			viewSession?.(item);
		};
	const handleArticleClick = activateCard === undefined
		? undefined
		: (event: MouseEvent<HTMLElement>) => {
			// A menu's portalled backdrop is a React descendant, not a card click.
			if (!event.currentTarget.contains(event.target as Node)) return;
			if (
				event.target instanceof Element
				&& event.target.closest(SESSION_DRAG_INTERACTIVE_SELECTOR) !== null
			) {
				return;
			}
			activateCard(selectionGestureFromModifierKeys(event));
		};
	const handleArticleKeyDown = activateCard === undefined
		? undefined
		: (event: KeyboardEvent<HTMLElement>) => {
			if (event.target !== event.currentTarget) {
				return;
			}
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				activateCard(selectionGestureFromModifierKeys(event));
			}
		};
	const articleRole = mark == null ? undefined : "gridcell";
	const articleTabIndex = mark == null ? undefined : isLead ? 0 : -1;

	// The more-actions popup is portalled, so moving into it ends CSS `:hover`
	// on the article. Keep the row's complete hover treatment tied to the
	// controlled overlay state until that popup closes.
	const isHoverStateActive = isFlyoutActive || menu.isOpen || menu.isContinueOpen;
	const trailingControl = (() => {
		if (!showMoreMenu && role !== "viewer") {
			return undefined;
		}

		switch (role) {
			case "viewer":
				return undefined;
			case "expired":
			case "owner":
				if (role === "owner" && !isCloudSession && visibilityLabel !== "Unarchive") {
					return <AgentSessionContinueMenu
						actions={menu.actions}
						copied={menu.copied}
						item={item}
						onOpenChange={menu.setIsOpen}
						open={menu.isOpen}
						positionerClassName={moreMenuPositionerClassName}
						trigger={agentSessionMoreTrigger(item)}
					/>;
				}
				return (
					<AgentSessionMoreMenu
						actions={menu.actions}
						// Only the legacy "Archive" default becomes "Dismiss". Any other
						// label is caller-authored copy for this row and passes through.
						dismissLabel={visibilityLabel === "Archive" ? "Dismiss" : visibilityLabel}
						isCloud={isCloudSession}
						item={item}
						onOpenChange={menu.setIsOpen}
						open={menu.isOpen}
						portalled={moreMenuPortalled}
						positionerClassName={moreMenuPositionerClassName}
						showLinkWorkItemMenuItem={showLinkWorkItemMenuItem}
						variant={moreMenuVariant}
						workItemOptions={workItemOptions}
					/>
				);
			default: {
				const exhaustiveRole: never = role;
				return exhaustiveRole;
			}
		}
	})();
	// `null`, not `undefined`: the shared row treats `undefined` as "no opinion"
	// and falls back to its own `STATE_META` indicator.
	const keepLifecycleMounted = usesFullLifecycle && animateLifecycleVisibility;
	const lifecycleIndicator = role === "expired" || (!showLifecycle && !keepLifecycleMounted)
		? null
		: usesFullLifecycle
			? <AgentSessionLifecycle
				accessibleState={item.state}
				entrance={toolCallHandoff?.lifecycleEntrance}
				onTransitionComplete={isStateChanged ? onStateChangeComplete : undefined}
				readOnly={role === "viewer"}
				showLabel={showLifecycleLabel}
				state={shownLifecycleState}
				visible={keepLifecycleMounted ? showLifecycle : undefined}
			/>
			: <AgentSessionShortLifecycleIcon
				accessibleState={item.state}
				animateTransition={isStateChanged}
				onTransitionComplete={isStateChanged ? onStateChangeComplete : undefined}
				showAllStates={role === "viewer"}
				showWorkingSpinner={showWorkingSpinner}
				state={shownLifecycleState}
			/>;
	const hoverActions: AgentListRowHoverActions = {
		// The reveal must outlive the pointer: a portalled popup and a post-click
		// confirmation both take the cursor off the row.
		pinned: role === "expired" || isHoverStateActive || (showMoreMenu && role === "owner" && menu.copied),
		primary: approve && role !== "viewer"
			? {
				disabled: approve.target.kind === "unavailable",
				icon: <Icon render={<CheckMarkIcon label="" size="small" />} />,
				label: approveActionLabel(approve.target),
				onClick: approve.onApprove,
			}
			: undefined,
		menu: trailingControl,
	};

	// A triage mark lives on the leading avatar, so a markable row keeps its
	// identity column even in the title-led density — losing multi-select would
	// cost more than the horizontal space it buys back.
	const hideIdentity = isTitleLed && mark == null;

	// Arrival layout lives on the list item, not the flyout trigger. Base UI
	// closes a preview card when its active trigger unmounts, and Motion's layout
	// projection can replace that host — which made each row open its own flyout
	// instead of sliding the list's shared popup. The catalog demo uses a stable
	// `div` as the trigger host so hovering down the list crossfades in place.
	return (
		<motion.li
			animate={rowMotion.animate}
			aria-hidden={rowMotion.ariaHidden}
			aria-selected={mark == null ? undefined : isMarked}
			className={cn(
				isMarked ? "has-[+[data-marked]]:[&_article]:rounded-b-none" : null,
				"[[data-marked]+&[data-marked]]:[&_article]:rounded-t-none",
				"[[data-marked]+&[data-marked]]:in-[.gap-1]:-mt-1",
			)}
			data-marked={isMarked || undefined}
			data-menu-row=""
			data-departing={rowMotion.departing}
			data-testid={"agent-session-row-" + item.id}
			inert={rowMotion.ariaHidden}
			onBlurCapture={departureFocus.onBlurCapture}
			onFocusCapture={departureFocus.onFocusCapture}
			role={mark == null ? undefined : "row"}
			onAnimationComplete={(definition) => {
				if (definition === STATUS_DEPARTURE_TARGET) {
					if (shouldPlayDeparture) onDepartureComplete?.();
				} else if (definition === SESSION_ENTRANCE && !shouldPlayDeparture) {
					handleArrivalComplete();
				}
			}}
			onPointerEnter={(event) => {
				isHoveredRef.current = true;
				onItemHover?.(item);
				if (tracksOwnPointer) {
					cardGlow.onPointerEnter(event);
				}
			}}
			onPointerLeave={(event) => {
				isHoveredRef.current = false;
				onItemHover?.(null);
				if (tracksOwnPointer) {
					cardGlow.onPointerLeave(event);
				}
			}}
			onPointerMove={tracksOwnPointer ? cardGlow.onPointerMove : undefined}
			ref={setRowNode}
			// The column owns the entrance so Activity can reconnect without replaying it.
			initial={false}
			// Register layout on mount so each entrant can make room for later arrivals.
			layout="position"
			style={{
				...(glow ? cardGlowSurfaceStyle(agentSessionAccentColor(item)) : null),
				willChange: rowMotion.willChange,
			}}
			transition={rowMotion.transition}
			transformTemplate={isArriving && arrivalRowGapPx ? ({ y }, transform) => {
				// Keep percentage travel readable by Motion's layout projection; add the row gap at paint time.
				const gap = typeof y === "string" && y.endsWith("%") ? Number.parseFloat(y) * arrivalRowGapPx / 100 : 0;
				return gap ? `translateY(${gap}px) ${transform === "none" ? "" : transform}` : transform;
			} : undefined}
			variants={rowMotion.variants}
		>
			<AgentSessionMediumDrag
				cohort={triageRow?.drag?.cohort}
				cohortFollower={isTransferSourceFaded(item.id, draggingIds, false)}
				item={item}
				preserveSourceFootprint
				sessionDrag={sessionDrag}
				shouldReduceMotion={shouldReduceMotion}
				source="untracked"
			>
				{(bind) => {
					const card = (
						<article
							{...bind}
							ref={cardAnchorRef}
							aria-haspopup={bind !== undefined && mark == null && canOpenLocalMenu ? "menu" : undefined}
							aria-current={isSelected ? "true" : undefined}
							aria-roledescription={bind ? "Draggable agent session" : undefined}
							className={cn(
						"group/agent-row relative flex w-full min-w-0 rounded-lg text-left text-text",
						activateCard === undefined ? "cursor-default" : "cursor-pointer",
						// The glow layers sit at `-z-[1]`; without a stacking context
						// here they would escape behind the list surface.
						glow && "isolate",
						padding === "compact" ? "px-3 py-2" : "p-3",
						// Borderless tiles, 8px radius — same chrome as editor-palette
						// suggestion rows. The list owns the gap between them.
						// Hover and the retained flyout highlight must paint immediately;
						// fading the fill flashes transparent frames between nearby rows.
						"transition-[border-radius] duration-xxshort ease-out-practical",
						"motion-reduce:transition-none",
						showSelectedFill && (hoverTone === "menu" && !isMarked ? "bg-bg-neutral-subtle-hovered" : "bg-bg-selected"),
						!showSelectedFill && (isHighlighted || isHoverStateActive) && (hoverTone === "menu" ? "bg-bg-neutral-subtle-hovered" : "bg-surface-hovered"),
						!showSelectedFill && !isHighlighted && !isHoverStateActive && restingFill,
						activateCard === undefined && role !== "viewer"
							? null
							: "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
							)}
							data-captured={captured || undefined}
							data-hovered={isHoverStateActive || undefined}
							data-highlighted={isHighlighted || undefined}
							data-marked={isMarked || undefined}
							data-new={isNew || undefined}
							data-selected={isSelected || undefined}
							data-variant="uncaptured-work"
							onClick={handleArticleClick}
							onKeyDown={handleArticleKeyDown}
							role={articleRole}
							tabIndex={articleTabIndex ?? ((role === "viewer" && (!allowViewerView || item.privateTo) && activateCard === undefined) || (bind !== undefined && activateCard !== undefined) ? 0 : undefined)}
						>
							{/*
								No resting ring: the session list is a flush stack of
								borderless tiles, so only the traced accent appears, and
								only under the pointer. The bloom falls back to the accent
								colour because these identities are brand glyphs — blurring
								a monochrome mark would return grey.
							*/}
							{glow ? (
								<CardGlowLayers baseBorder={false} bloom={glowBloom} stroke={glowStroke} />
							) : null}
							{isNew ? (
						<>
							{/* Colour never carries it alone. */}
							<span className="sr-only">Newly synced, not yet reviewed</span>
							{/* Parked in the body's 12px padding, vertically centered
							    with the avatar + two text lines. */}
							<span
								aria-hidden="true"
								className="absolute left-1.5 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-icon-information"
							/>
						</>
							) : null}
							<AgentListRow
								hideIdentity={hideIdentity}
								hoverActions={hoverActions}
								isCompact={false}
								isSelected={showSelectedFill}
								item={item}
								keepLifecycleLabel={usesFullLifecycle && showLifecycleLabel}
								lifecycle={lifecycleIndicator}
								metadata={
									usesLongMetadata ? (
										<AgentSessionLongMetadata
											animateMetadataChanges={!shouldReduceMotion && (animateLifecycleVisibility || hasToolCalls)}
											compact={isTitleLed && !isLongDensity}
											hideAgentAvatar={!isTitleLed}
											item={item}
											lifecycleLabelPlacement={lifecycleLabelPlacement}
											renderAgentAvatar={renderAgentAvatar ?? avatarPreview ?? undefined}
											showArtifact={density !== "short"}
											showBranch={showBranch}
											toolCallHandoff={toolCallHandoff}
										/>
									) : <AgentSessionShortMetadata item={item} />
								}
								metadataOutsideViewTrigger
								onView={mark == null && bind === undefined ? viewSession : undefined}
								renderViewTrigger={canOpenLocalMenu ? renderLocalContinuation : undefined}
								viewDescription={item.privateTo ? agentSessionPrivacyHint(item.privateTo) : undefined}
								renderIdentity={() => {
									const sessionIdentity = (
										<AgentListIdentity
											appearance="coding"
											agent={item.agent}
											attributedBy={attribution}
											attributionOrder="agent-first"
											sizePx={isPickerDensity ? 24 : SESSION_IDENTITY_FRAME_SIZE}
											animate={shouldRotateAvatar}
											motion={STATUS_REENTRY_AVATAR_MOTION}
											onAnimationComplete={handleAvatarComplete}
										/>
									);
									const previewIdentity = (renderAgentAvatar ?? avatarPreview)?.(item.agent, sessionIdentity) ?? sessionIdentity;

									// The travelling drag chip measures this box on
									// pointerdown and flies out of it. Marked outside the
									// select-mark branch so the origin exists in both.
									return (
										<span className="block" data-session-drag-identity="">
											{mark === undefined || mark === null
												? previewIdentity
												: (
													<AgentSessionSelectMark
														identity={previewIdentity}
														isMarked={mark.isMarked}
														previewable={previewIdentity !== sessionIdentity}
														label={`Select "${item.title}"`}
														onActivate={activateCard ?? mark.onActivate}
													/>
												)}
										</span>
									);
								}}
								showHoverActionsWhenSelected
								stateAwareTitle={false}
								trailingAlign={trailingAlign}
							/>
							{bind !== undefined && mark == null && canOpenLocalMenu ? renderLocalContinuation() : null}
						</article>
					);

					if (role === "expired") {
						return <AgentSessionExpiredHint disabled={menu.isOpen} positionerClassName={tooltipPositionerClassName}>{card}</AgentSessionExpiredHint>;
					}
					if (item.privateTo) {
						return <AgentSessionViewerTooltip person={item.privateTo} positionerClassName={tooltipPositionerClassName}>{card}</AgentSessionViewerTooltip>;
					}
					if (role === "viewer" && !allowViewerView) return <AgentSessionViewerTooltip person={item.invokedBy?.name} positionerClassName={tooltipPositionerClassName}>{card}</AgentSessionViewerTooltip>;
					if (role === "viewer") return card;

					if (isLongDensity || flyoutHandle === undefined || flyoutSession === undefined) {
						return card;
					}

					return (
						<JiraSessionFlyoutTrigger
							closeDelay={160}
							data-session-id={item.id}
							handle={flyoutHandle}
							render={<div className="w-full" />}
							session={flyoutSession}
						>
							{card}
						</JiraSessionFlyoutTrigger>
					);
				}}
			</AgentSessionMediumDrag>
		</motion.li>
	);
}
