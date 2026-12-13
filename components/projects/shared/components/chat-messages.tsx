"use client";

import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useMemo } from "react";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerViewport, useMessageScroller } from "@/components/ui/message-scroller";
import { ChatScrollerItem } from "@/components/projects/shared/components/chat-scroller-item";
import {
	ChainOfThought,
	ChainOfThoughtHeader,
} from "@/components/ui/chain-of-thought";
import { cn } from "@/lib/utils";
import { MessageTurns, turnEnterClassName } from "@/components/projects/shared/message-turns";
import { ThreadMessage } from "@/components/projects/shared/thread-message";
import {
	isRenderableRovoUIMessage,
	type RovoUIMessage,
	type RovoRenderableUIMessage,
} from "@/lib/rovo-ui-messages";
import { PreloadThinkingIndicator } from "./preload-thinking-indicator";
import { StreamingThinkingIndicator } from "./streaming-thinking-indicator";
import { useStreamingIndicatorState } from "@/components/projects/shared/hooks/use-streaming-indicator";
import {
	getAwaitingUserResponseLabel,
	getDefaultThinkingLabel,
} from "@/lib/reasoning-labels";
import styles from "./chat-messages.module.css";

export interface ChatMessagesProps {
	uiMessages: RovoUIMessage[];
	contentClassName?: string;
	onSuggestedQuestionClick?: (question: string) => void;
	onDeleteMessage?: (messageId: string) => void;
	contentTopPadding?: string;
	contentBottomPadding?: string;
	hideScrollbar?: boolean;
	defaultScrollPosition?: "start" | "end" | "last-anchor";
	isStreaming?: boolean;
	isSubmitPending?: boolean;
	messageMode?: "plan" | "ask";
	reasoningContent?: string;
	streamingIndicatorVariant?: "thinking" | "reasoning-expanded";
	streamingIndicatorMessages?: RovoUIMessage[];
	showAwaitingIndicator?: boolean;
	awaitingIndicatorLabel?: string;
	showFeedbackActions?: boolean;
	showFollowUpSuggestions?: boolean;
	showWidgetSections?: boolean;
	assistantStreamingRenderMode?: "rich" | "text-first";
	renderEmptyState?: () => ReactNode;
	renderWidget?: (
		widget: { type: string; data: unknown },
		message: RovoRenderableUIMessage
	) => ReactNode;
}

export function AwaitingUserResponseIndicator({
	label = getAwaitingUserResponseLabel(),
}: Readonly<{ label?: string }>): ReactNode {
	return (
		<div className="flex justify-start">
			<ChainOfThought>
				<ChainOfThoughtHeader showChevron={false} state="thinking">
					{label}
				</ChainOfThoughtHeader>
			</ChainOfThought>
		</div>
	);
}

function AwaitingScrollSync({ awaiting }: Readonly<{ awaiting: boolean }>) {
	const { scrollToEnd } = useMessageScroller();
	useEffect(() => {
		if (!awaiting) return;
		const frame = requestAnimationFrame(() => scrollToEnd({ behavior: "instant" }));
		return () => cancelAnimationFrame(frame);
	}, [awaiting, scrollToEnd]);
	return null;
}

const TURN_CONTAINER_FIRST_STYLE: CSSProperties = { marginTop: "0" };
const TURN_CONTAINER_FOLLOWING_STYLE: CSSProperties = { marginTop: "24px" };
const USER_MESSAGE_CONTAINER_STYLE: CSSProperties = {
	display: "flex",
	justifyContent: "flex-end",
	marginTop: "0",
};
const ASSISTANT_MESSAGE_CONTAINER_STYLE: CSSProperties = {
	display: "flex",
	justifyContent: "flex-start",
	marginTop: "0",
};
const ASSISTANT_MESSAGE_FOLLOWING_CONTAINER_STYLE: CSSProperties = {
	display: "flex",
	justifyContent: "flex-start",
	marginTop: "24px",
};

function isUserMessage(message: RovoRenderableUIMessage): boolean {
	return message.role === "user";
}

function getTurnContainerClassName(): string {
	return "w-full";
}

function getTurnContainerStyle(
	_turn: ReadonlyArray<RovoRenderableUIMessage>,
	turnIndex: number,
): CSSProperties {
	return turnIndex > 0 ? TURN_CONTAINER_FOLLOWING_STYLE : TURN_CONTAINER_FIRST_STYLE;
}

function getMessageContainerStyle(
	message: RovoRenderableUIMessage,
	messageIndex: number,
	turn: ReadonlyArray<RovoRenderableUIMessage>,
): CSSProperties {
	if (message.role === "user") {
		return USER_MESSAGE_CONTAINER_STYLE;
	}
	const hasPrecedingTurnMessage =
		messageIndex > 0 &&
		(turn[messageIndex - 1]?.role === "user" || turn[messageIndex - 1]?.role === "assistant");
	return hasPrecedingTurnMessage
		? ASSISTANT_MESSAGE_FOLLOWING_CONTAINER_STYLE
		: ASSISTANT_MESSAGE_CONTAINER_STYLE;
}

function renderTurnContainer(
	turn: ReadonlyArray<RovoRenderableUIMessage>,
	children: ReactNode,
): ReactNode {
	return (
		<ChatScrollerItem messageId={turn[0]?.id} scrollAnchor={turn[0]?.role === "user"}>
			{children}
		</ChatScrollerItem>
	);
}

export function ChatMessages({
	uiMessages,
	contentClassName,
	onSuggestedQuestionClick,
	onDeleteMessage,
	contentTopPadding,
	contentBottomPadding,
	hideScrollbar = true,
	defaultScrollPosition = "start",
	isStreaming = false,
	isSubmitPending = false,
	messageMode = "plan",
	reasoningContent,
	streamingIndicatorVariant = "thinking",
	streamingIndicatorMessages,
	showAwaitingIndicator = false,
	awaitingIndicatorLabel = getAwaitingUserResponseLabel(),
	showFeedbackActions,
	showFollowUpSuggestions,
	showWidgetSections: showWidgetSectionsProp,
	assistantStreamingRenderMode = "rich",
	renderEmptyState,
	renderWidget,
}: Readonly<ChatMessagesProps>): ReactNode {
	const renderableMessages = useMemo(
		() => uiMessages.filter(isRenderableRovoUIMessage),
		[uiMessages]
	);
	const isPureMode = messageMode === "ask";
	const shouldShowWidgetSections = showWidgetSectionsProp ?? !isPureMode;
	const thinkingLabel = getDefaultThinkingLabel();

	const lastAssistantMessageId = useMemo(() => {
		for (let i = renderableMessages.length - 1; i >= 0; i--) {
			if (renderableMessages[i].role === "assistant") {
				return renderableMessages[i].id;
			}
		}
		return null;
	}, [renderableMessages]);

	const indicator = useStreamingIndicatorState(uiMessages, {
		isStreaming,
		isSubmitPending,
		thinkingLabel,
		reasoningContent,
		streamingIndicatorVariant,
		streamingIndicatorMessages,
		lastAssistantMessageId,
	});

	const isRequestInFlight = isStreaming || isSubmitPending;
	const shouldShowFeedback = showFeedbackActions ?? true;
	const shouldShowSuggestions = showFollowUpSuggestions ?? true;
	const resolvedRenderWidget = shouldShowWidgetSections ? renderWidget : undefined;

	const contentStyle = useMemo<CSSProperties>(
		() => ({
			paddingTop: contentTopPadding,
			paddingBottom: contentBottomPadding ?? "80px",
		}),
		[contentBottomPadding, contentTopPadding],
	);

	const messageChildren = useMemo(
		() => (
			<>
				<ThreadMessage.Widget position="before-content" />
				{/* Agent text first; chain-of-thought / tool calls follow beneath it. */}
				<ThreadMessage.Content />
				<ThreadMessage.Reasoning />
				<ThreadMessage.ThinkingStatus />
				{shouldShowFeedback ? <ThreadMessage.Feedback /> : null}
				{!isPureMode ? (
					<>
						<ThreadMessage.Tools />
						<ThreadMessage.ToolFirstWarning />
					</>
				) : null}
				<ThreadMessage.Sources />
				{shouldShowSuggestions ? (
					<ThreadMessage.Suggestions onSuggestionClick={onSuggestedQuestionClick} />
				) : null}
				<ThreadMessage.Widget position="after-content" />
			</>
		),
		[isPureMode, onSuggestedQuestionClick, shouldShowFeedback, shouldShowSuggestions],
	);

	const renderMessage = useCallback(
		(message: RovoRenderableUIMessage) => (
			<ThreadMessage.Root
				message={message}
				surface="fullscreen"
				isThinkingLifecycleStreaming={
					isRequestInFlight && message.id === lastAssistantMessageId
				}
				assistantStreamingRenderMode={assistantStreamingRenderMode}
				onDeleteMessage={onDeleteMessage}
				renderWidget={resolvedRenderWidget}
			>
				{messageChildren}
			</ThreadMessage.Root>
		),
		[
			assistantStreamingRenderMode,
			isRequestInFlight,
			lastAssistantMessageId,
			messageChildren,
			onDeleteMessage,
			resolvedRenderWidget,
		],
	);

	return (
		<MessageScroller
			autoScroll
			defaultScrollPosition={defaultScrollPosition}
			scrollPreviousItemPeek={0}
			scrollMargin={Math.max(0, 48 - (Number.parseFloat(contentTopPadding ?? "12") || 0))}
			className={cn("min-h-0 flex-1", hideScrollbar && styles.hideScrollbar)}
		>
			<AwaitingScrollSync awaiting={showAwaitingIndicator} />
			<MessageScrollerViewport>
				<MessageScrollerContent
					className={cn("flex w-full shrink-0 flex-col gap-6 p-3", contentClassName)}
					style={contentStyle}
				>
					{renderableMessages.length === 0 ? (
						<ChatScrollerItem>{renderEmptyState?.() ?? null}</ChatScrollerItem>
					) : (
						<MessageTurns
							renderTurnContainer={renderTurnContainer}
							isUserMessage={isUserMessage}
							getTurnContainerClassName={getTurnContainerClassName}
							getTurnContainerStyle={getTurnContainerStyle}
							getMessageContainerStyle={getMessageContainerStyle}
							latestTurnClassName={turnEnterClassName}
							latestTurnDataAttribute="data-rovo-latest-turn"
							messages={renderableMessages}
							renderMessage={renderMessage}
						/>
					)}
					{indicator.shouldShowPreloader ? (
						<ChatScrollerItem className="flex justify-start">
							<PreloadThinkingIndicator />
						</ChatScrollerItem>
					) : null}
					{indicator.shouldShowThinkingStatus ? (
						<ChatScrollerItem>
							<StreamingThinkingIndicator
								reasoningKey={indicator.reasoningKey}
								label={indicator.resolvedLabel}
								hasDetails={indicator.shouldUseExpanded && indicator.hasDetails}
								hasReasoningContent={indicator.hasContent}
								trimmedReasoningContent={indicator.trimmedContent}
								hasThinkingToolCalls={indicator.hasToolCalls}
								thinkingToolCalls={indicator.thinkingToolCalls}
								allowAutoCollapse={indicator.allowAutoCollapse}
								lastMessageId={indicator.lastSourceMessageId}
								containerClassName="flex justify-start"
								phaseProps={indicator.reasoningPhaseProps}
							/>
						</ChatScrollerItem>
					) : null}
					{!indicator.shouldShowPreloader && !indicator.shouldShowThinkingStatus && showAwaitingIndicator ? (
						<ChatScrollerItem><AwaitingUserResponseIndicator label={awaitingIndicatorLabel} /></ChatScrollerItem>
					) : null}
				</MessageScrollerContent>
			</MessageScrollerViewport>
			<MessageScrollerButton className="z-10" />
		</MessageScroller>
	);
}
