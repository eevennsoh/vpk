"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { useRovoChatControls } from "@/app/contexts/context-rovo-chat-controls";
import { useDeferredModule } from "@/components/projects/shared/hooks/use-deferred-module";
import { loadRovoFloatingChat, preloadRovoFloatingChat } from "@/components/projects/shared/lib/chat-surface-loaders";
import type { ChatComposerPrefillRequest, ChatSubmitInterceptOutcome } from "@/components/projects/sidebar-chat/page";
import type { AgentResultCreator } from "@/components/projects/sidebar-chat/components/agent-result-card";
import FloatingRovoButton from "@/components/blocks/rovo-button";
import type { FloatingRovoButtonInsightsConfig, FloatingRovoButtonSuggestion } from "@/components/blocks/rovo-button";
import type { ChatContextBarDescriptor } from "@/components/projects/shared/lib/chat-context-bar";
import type { ChatPanelProps } from "@/components/projects/sidebar-chat/lib/chat-panel-types";

interface JgpRovoOverlayProps {
	renderWidget?: ChatPanelProps["renderWidget"];
	readOnly?: boolean;
	readOnlyOwner?: import("@/components/blocks/agent-list").AgentListInvoker;
	portalContainer?: HTMLElement | null;
	contained?: boolean;
	agentCreator?: AgentResultCreator;
	chatContextBar?: ChatContextBarDescriptor | null;
	greeting?: ChatPanelProps["greeting"];
	composerPrefillRequest?: ChatComposerPrefillRequest;
	onComposerPrefillConsumed?: (requestKey: number) => void;
	externalThinkingMessageId?: string | null;
	isSwitchingSession?: boolean;
	/**
	 * Hide the viewport floating chat. Work-item and Pulse Insights surfaces
	 * that already embed chat also hide it via `data-jira-work-item-open` /
	 * `data-jira-pulse-open`.
	 */
	chat?: "auto" | "hidden";
	/**
	 * The "N new insights since your last visit" affordance the launcher grows
	 * into. `null` leaves it a plain chat launcher.
	 */
	insights?: FloatingRovoButtonInsightsConfig | null;
	suggestion?: FloatingRovoButtonSuggestion | null;
	suggestions?: readonly FloatingRovoButtonSuggestion[];
	/** Hide the viewport FAB. Embedded chrome also hides it via the same flags. */
	launcher?: "auto" | "hidden";
	onInterceptSubmit?: (text: string) => ChatSubmitInterceptOutcome;
	onLauncherClick?: () => void;
	onQuestionAnswer?: () => void;
}

/** Keeps JGP Rovo surfaces in the viewport stacking context above the Gallery dock. */
export function JgpRovoOverlay({
	renderWidget,
	readOnly = false,
	readOnlyOwner,
	portalContainer,
	contained = false,
	agentCreator,
	chatContextBar,
	greeting,
	composerPrefillRequest,
	onComposerPrefillConsumed,
	externalThinkingMessageId,
	isSwitchingSession = false,
	chat = "auto",
	insights = null,
	suggestion = null,
	suggestions,
	launcher = "auto",
	onInterceptSubmit,
	onLauncherClick,
	onQuestionAnswer,
}: Readonly<JgpRovoOverlayProps>): React.ReactNode {
	const { chatSurface, closeChat } = useRovoChatControls();
	const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
	const [isRovoCanvasOpen, setIsRovoCanvasOpen] = useState(false);
	const [isEmbeddedHostOpen, setIsEmbeddedHostOpen] = useState(false);
	const [composerFocusState, setComposerFocusState] = useState({
		surface: chatSurface,
		autoFocus: false,
	});

	useEffect(() => {
		setPortalRoot(document.body);

		const updateChromeFlags = () => {
			setIsRovoCanvasOpen(document.documentElement.dataset.rovoCanvasOpen === "true");
			setIsEmbeddedHostOpen(
				document.documentElement.dataset.jiraWorkItemOpen === "true"
				|| document.documentElement.dataset.jiraPulseOpen === "true",
			);
		};
		updateChromeFlags();

		const observer = new MutationObserver(updateChromeFlags);
		observer.observe(document.documentElement, {
			attributeFilter: ["data-jira-work-item-open", "data-jira-pulse-open", "data-rovo-canvas-open"],
			attributes: true,
		});

		return () => observer.disconnect();
	}, []);

	const handleQuestionAnswer = useCallback(() => ({
		handled: Boolean(onQuestionAnswer),
		assistantReply: onQuestionAnswer ? "Thanks — I’ll continue with that direction." : undefined,
		delayMs: 0,
		onApply: onQuestionAnswer,
	}), [onQuestionAnswer]);

	const embeddedInDialog = contained;
	const isFloatingChatRequested = chat === "auto"
		&& chatSurface === "floating"
		&& (!isEmbeddedHostOpen || embeddedInDialog);
	// The floating chat loads on its first open (or launcher hover/focus); until it arrives the
	// launcher stays in place, and a failed chunk resets the surface so the launcher stays usable.
	const RovoFloatingChat = useDeferredModule(loadRovoFloatingChat, isFloatingChatRequested, { onError: closeChat })?.default ?? null;
	const showFloatingChat = isFloatingChatRequested && RovoFloatingChat !== null;
	const showLauncher = launcher === "auto"
		&& (chatSurface === null || (isFloatingChatRequested && !showFloatingChat))
		&& !isRovoCanvasOpen
		&& (!isEmbeddedHostOpen || embeddedInDialog);

	// Autofocus belongs to a genuine chat open; host visibility changes must
	// preserve their own focus restoration when floating chat remounts.
	if (composerFocusState.surface !== chatSurface || (composerFocusState.autoFocus && !isFloatingChatRequested)) {
		setComposerFocusState({
			surface: chatSurface,
			autoFocus: composerFocusState.surface === null && isFloatingChatRequested,
		});
	}

	if (!portalRoot) return null;

	return createPortal(
		<>
			{isSwitchingSession ? <span className="fixed right-6 bottom-6 z-[561] rounded-lg bg-surface-overlay px-4 py-3 text-sm text-text-subtle shadow-2xl" role="status">Opening session…</span> : null}
			{showLauncher ? (
				<div className="contents" onPointerEnter={preloadRovoFloatingChat} onFocus={preloadRovoFloatingChat}>
					<FloatingRovoButton
						ariaLabel="Open Rovo chat"
						forceVisible
						insights={insights}
						suggestion={suggestion}
						suggestions={suggestions}
						onButtonClick={onLauncherClick}
						product="home"
					/>
				</div>
			) : null}
			<AnimatePresence>
				{showFloatingChat && RovoFloatingChat ? (
					<RovoFloatingChat
						agentCreator={agentCreator}
						renderWidget={renderWidget}
						readOnly={readOnly}
						readOnlyOwner={readOnlyOwner}
						key="floating-chat"
						autoFocusComposer={composerFocusState.autoFocus}
						chatContextBar={chatContextBar}
						isSwitchingSession={isSwitchingSession}
						composerPrefillRequest={composerPrefillRequest}
						onComposerPrefillConsumed={onComposerPrefillConsumed}
						externalThinkingMessageId={externalThinkingMessageId}
						greeting={greeting}
						hideComposerSourceAndModelControls
						interceptClarificationAnswers={Boolean(onInterceptSubmit || onQuestionAnswer)}
						markAnsweredQuestionTraces={Boolean(onInterceptSubmit || onQuestionAnswer)}
						onInterceptSubmit={onInterceptSubmit ?? (onQuestionAnswer ? handleQuestionAnswer : undefined)}
						showAgentBackButton={false}
						showAgentSelector={false}
						showChatHistory={false}
						showNewChatButton={false}
						suppressCustomAgentTabs
					/>
				) : null}
			</AnimatePresence>
		</>,
		portalContainer ?? portalRoot,
	);
}
