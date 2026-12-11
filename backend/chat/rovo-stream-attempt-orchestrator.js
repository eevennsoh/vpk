"use strict";

const {
	synthesiseDeferredToolResponseFromClarification,
} = require("../lib/deferred-clarification");
const { getPausedToolCallParts } = require("../lib/rovo-paused-tool-calls");
const { getNonEmptyString } = require("../lib/shared-utils");
const { autoResumePausedToolCallParts } = require("./rovo-deferred-tool-events");
const {
	runFreshRovoStreamTurn,
} = require("./rovo-fresh-stream-turn");
const {
	abandonPausedRovoToolCall,
	runPausedRovoToolContinuation,
} = require("./rovo-paused-continuation");
const {
	createRovoPlanFeedbackToolGuard,
} = require("./rovo-plan-feedback-tool-events");
const {
	createRovoStreamLifecycleHandlers,
} = require("./rovo-stream-lifecycle-events");
const {
	createRovoStreamToolCallbacks,
} = require("./rovo-stream-tool-callbacks");
const {
	handleRovoThinkingEvent,
	handleRovoThinkingStatus,
} = require("./rovo-thinking-events");
const {
	handleRovoToolCallInputResolvedEvent,
	handleRovoToolCallStartEvent,
} = require("./rovo-tool-call-events");

function resolvePausedRovoToolCallRecord({
	currentToolFirstAttempt = 1,
	expectedPausedRecord,
	logger = console,
	now = Date.now,
	pausedContinuationToolCallId,
	takePausedRovoToolCall = () => null,
	threadId = null,
} = {}) {
	const pausedToolCallRecord =
		pausedContinuationToolCallId && currentToolFirstAttempt === 1
			? takePausedRovoToolCall(pausedContinuationToolCallId, { threadId, ...(expectedPausedRecord ? { expected: expectedPausedRecord } : {}) })
			: null;
	if (pausedContinuationToolCallId) {
		logger.info("[DEBUG-PLAN-APPROVAL] Paused tool call record", {
			pausedContinuationToolCallId,
			recordFound: Boolean(pausedToolCallRecord),
			recordKind: pausedToolCallRecord?.kind,
			recordPort: pausedToolCallRecord?.port,
			recordCreatedAt: pausedToolCallRecord?.createdAt,
			recordExpiresAt: pausedToolCallRecord?.expiresAt,
			ageMs: pausedToolCallRecord?.createdAt
				? now() - pausedToolCallRecord.createdAt
				: null,
		});
	}

	return pausedToolCallRecord;
}

function buildRovoStreamCommonOptions({
	abortController,
	activeRequests,
	bashQuestionCardWorkaroundCallIds,
	browserToolEventRouter,
	classifyCommand,
	continuesPausedTurn = false,
	createRovoPlanFeedbackToolGuardFn = createRovoPlanFeedbackToolGuard,
	createRovoStreamLifecycleHandlersFn = createRovoStreamLifecycleHandlers,
	createRovoStreamToolCallbacksFn = createRovoStreamToolCallbacks,
	detectSecrets,
	emitExitPlanWidget,
	emitRequestUserInputQuestionCard,
	emitRequestUserInputQuestionCardFromResult,
	extractCommandFromArgs,
	getHasBlockedPlanFeedbackExecutionTool,
	getPlanFeedbackToolGuard,
	getResolvedRovoPort,
	handleReplayDeferredToolRequest,
	handleRovoThinkingEventFn = handleRovoThinkingEvent,
	handleRovoThinkingStatusFn = handleRovoThinkingStatus,
	handleRovoToolCallInputResolvedEventFn =
		handleRovoToolCallInputResolvedEvent,
	handleRovoToolCallStartEventFn = handleRovoToolCallStartEvent,
	isBashQuestionCardWorkaround,
	isExitPlanModeTool,
	isPlanFeedbackDeferredResumeTurn = false,
	isRequestUserInputTool,
	isStrictToolFirstTurn = false,
	isToolNameRelevant,
	logger = console,
	normalizeRovoThinkingEvent,
	normalizeRovoThinkingStatus,
	onBlockedPlanFeedbackExecutionTool,
	onEmittedThinkingStatus,
	onObservedActionableToolCall,
	onObservedDeferredToolRequest,
	onObservedRelevantActionableToolCall,
	onObservedToolExecution,
	onPausedToolCallHandled,
	onResolvedRovoPort,
	onTextDelta,
	recordToolObservation,
	recordToolThinkingEvent,
	redactSecrets,
	registerActiveDeferredToolCall,
	registerPausedToolCall,
	resumedToolCallId,
	rovoCancelChat,
	rovoSessionId,
	sessionMode,
	shouldSuppressToolFirstIntentStatus,
	stageTrace,
	syncRovoAppThreadSessionFromCurrentPort,
	threadId,
	toPreview,
	toolFirstExecutionState,
	toolFirstFullOutputs,
	toolFirstPolicy,
	toolFirstRelevanceDomains,
	waitForTurnTimeoutMs,
	writer,
} = {}) {
	const maybeGuardPlanFeedbackTool = createRovoPlanFeedbackToolGuardFn({
		abortController,
		getHasBlockedPlanFeedbackExecutionTool,
		getPlanFeedbackToolGuard,
		getResolvedRovoPort,
		isExitPlanModeTool,
		isPlanFeedbackDeferredResumeTurn,
		isRequestUserInputTool,
		logger,
		onBlockedPlanFeedbackExecutionTool,
		resumedToolCallId,
		rovoCancelChat,
		threadId,
	});

	const streamLifecycleHandlers = createRovoStreamLifecycleHandlersFn({
		abortController,
		activeRequests,
		continuesPausedTurn,
		logger,
		onResolvedRovoPort,
		sessionMode,
		stageTrace,
		syncRovoAppThreadSessionFromCurrentPort,
		threadId,
	});

	const streamToolCallbacks = createRovoStreamToolCallbacksFn({
		browserToolEventRouter,
		detectSecrets,
		emitExitPlanWidget,
		emitRequestUserInputQuestionCard,
		emitRequestUserInputQuestionCardFromResult,
		emitToolApproval: (data) => writer.write({ type: "data-tool-approval", id: data.approvalId, data }),
		getResolvedRovoPort,
		handleReplayDeferredToolRequest,
		isBashQuestionCardWorkaround,
		isExitPlanModeTool,
		isRequestUserInputTool,
		isToolNameRelevant,
		logger,
		maybeGuardPlanFeedbackTool,
		onObservedDeferredToolRequest,
		onPausedToolCallHandled,
		recordToolObservation,
		redactSecrets,
		registerActiveDeferredToolCall,
		registerPausedToolCall,
		sessionId: rovoSessionId,
		sessionMode,
		syncThreadSessionFromCurrentPort:
			syncRovoAppThreadSessionFromCurrentPort,
		threadId,
		toPreview,
		toolFirstFullOutputs,
		toolFirstPolicy,
		toolFirstRelevanceDomains,
	});

	return {
		onTextDelta,
		// Output routing tracks every Rovo tool call while preserving the
		// existing question-card and two-step GenUI side effects.
		onToolCallStart: (toolCall) => {
			handleRovoToolCallStartEventFn(toolCall, {
				bashQuestionCardWorkaroundCallIds,
				browserToolEventRouter,
				emitExitPlanWidget,
				emitRequestUserInputQuestionCard,
				isBashQuestionCardWorkaround,
				isExitPlanModeTool,
				isRequestUserInputTool,
				isToolNameRelevant,
				maybeGuardPlanFeedbackTool,
				onObservedActionableToolCall,
				onObservedDeferredToolRequest,
				onObservedRelevantActionableToolCall,
				toolFirstRelevanceDomains,
			});
		},
		onToolCallInputResolved: (toolCall) => {
			handleRovoToolCallInputResolvedEventFn(toolCall, {
				bashQuestionCardWorkaroundCallIds,
				browserToolEventRouter,
				classifyCommand,
				emitRequestUserInputQuestionCard,
				extractCommandFromArgs,
				isBashQuestionCardWorkaround,
				isRequestUserInputTool,
				logger,
			});
		},
		...streamToolCallbacks,
		enableDeferredTools: true,
		idleTimeoutMs: waitForTurnTimeoutMs,
		includeSubagentEvents: true,
		pauseOnCallToolsStart: true,
		signal: abortController?.signal,
		conflictPolicy: "wait-for-turn",
		...streamLifecycleHandlers,
		onThinkingStatus: (statusUpdate) => {
			handleRovoThinkingStatusFn(statusUpdate, {
				isStrictToolFirstTurn,
				normalizeRovoThinkingStatus,
				onEmittedThinkingStatus,
				shouldSuppressToolFirstIntentStatus,
				toolFirstExecutionState,
				writer,
			});
		},
		onThinkingEvent: (thinkingEvent) => {
			handleRovoThinkingEventFn(thinkingEvent, {
				bashQuestionCardWorkaroundCallIds,
				normalizeRovoThinkingEvent,
				onObservedToolExecution,
				recordToolObservation,
				recordToolThinkingEvent,
				toPreview,
				toolFirstExecutionState,
				writer,
			});
		},
	};
}

/** What the plan card sends as the plan call's result when the user accepts. */
const PLAN_ACCEPTED_RESULT = "Accept.";

/**
 * The answer to a paused card (a question or a plan), as the result of its tool call.
 * Serve runs an ALLOWED call whatever the resume decided, so it can re-issue an
 * answered card as a deferred request; this is what answers that request. Null when
 * the paused call is neither, or the question was dismissed (no answer to return).
 */
function buildPausedCardDeferredResult({
	adaptClarificationAnswersForToolContract,
	approvalSubmission,
	attemptMessage,
	buildApprovalResumeDecision,
	clarificationSubmission,
	pausedToolCallRecord,
} = {}) {
	const toolCallId = pausedToolCallRecord?.toolCallId;
	if (pausedToolCallRecord?.kind === "clarification") {
		return clarificationSubmission && clarificationSubmission.status !== "dismissed"
			? synthesiseDeferredToolResponseFromClarification(
				clarificationSubmission,
				toolCallId,
				adaptClarificationAnswersForToolContract,
			)
			: null;
	}
	if (pausedToolCallRecord?.kind !== "plan-approval") {
		return null;
	}
	// Revisions carry the feedback; an approval object that accepts carries none.
	if (approvalSubmission) {
		return {
			tool_call_id: toolCallId,
			result: buildApprovalResumeDecision?.(approvalSubmission) ?? PLAN_ACCEPTED_RESULT,
		};
	}
	// The plan card's Accept is already the result of this call.
	const answersThisCall =
		attemptMessage &&
		typeof attemptMessage === "object" &&
		getNonEmptyString(attemptMessage.tool_call_id) === toolCallId;
	return answersThisCall ? attemptMessage : null;
}

/**
 * With the result in hand, Serve pauses once more at the same call before applying
 * it. That pause is the answered card, not a new one, so it is let through instead
 * of raising the card again.
 */
function passAnsweredCallPause(onPausedToolCalls, answeredToolCallId) {
	return async (pauseEvent) => {
		const pausedParts = getPausedToolCallParts(pauseEvent?.rawEvent);
		const isAnsweredCall =
			pausedParts.length > 0 &&
			pausedParts.every((part) => getNonEmptyString(part?.tool_call_id) === answeredToolCallId);
		return isAnsweredCall
			? autoResumePausedToolCallParts(pausedParts, pauseEvent.control)
			: onPausedToolCalls(pauseEvent);
	};
}

function createRovoStreamAttemptRunner({
	runFreshRovoStreamTurnFn = runFreshRovoStreamTurn,
	runPausedRovoToolContinuationFn = runPausedRovoToolContinuation,
	...options
} = {}) {
	return async function runRovoStreamAttempt({
		activeAttemptMessage,
		currentToolFirstAttempt,
	} = {}) {
		const pausedToolCallRecord = resolvePausedRovoToolCallRecord({
			currentToolFirstAttempt,
			expectedPausedRecord: options.expectedPausedRecord,
			logger: options.logger,
			now: options.now,
			pausedContinuationToolCallId: options.pausedContinuationToolCallId,
			takePausedRovoToolCall: options.takePausedRovoToolCall,
			threadId: options.threadId,
		});

		let streamCommonOptions;
		try {
			if (options.toolApprovalSubmission && !pausedToolCallRecord) {
				throw new Error("This tool approval is no longer pending.");
			}
			streamCommonOptions = buildRovoStreamCommonOptions({
				...options,
				continuesPausedTurn: Boolean(pausedToolCallRecord),
				registerPausedToolCall: (pause) => options.registerPausedToolCall({
					...pause, recordedDecisions: pausedToolCallRecord?.recordedDecisions,
				}),
			});
		} catch (error) {
			// A paused record taken above would otherwise keep its port reserved for good.
			if (pausedToolCallRecord) {
				await abandonPausedRovoToolCall(pausedToolCallRecord, { rovoCancelChat: options.rovoCancelChat });
			}
			throw error;
		}

		if (pausedToolCallRecord) {
			const deferredToolResult = buildPausedCardDeferredResult({
				adaptClarificationAnswersForToolContract:
					options.adaptClarificationAnswersForToolContract,
				approvalSubmission: options.approvalSubmission,
				attemptMessage: activeAttemptMessage?.message,
				buildApprovalResumeDecision: options.buildApprovalResumeDecision,
				clarificationSubmission: options.clarificationSubmission,
				pausedToolCallRecord,
			});
			const continuation = await runPausedRovoToolContinuationFn({
				deferredToolResult,
				adaptClarificationAnswersForToolContract:
					options.adaptClarificationAnswersForToolContract,
				approvalSubmission: options.approvalSubmission,
				toolApprovalSubmission: options.toolApprovalSubmission,
				buildApprovalResumeDecision: options.buildApprovalResumeDecision,
				buildClarificationResumeDecision:
					options.buildClarificationResumeDecision,
				buildClarificationResumeDenyMessage:
					options.buildClarificationResumeDenyMessage,
				clarificationSubmission: options.clarificationSubmission,
				getPausedToolCallHandled: options.getPausedToolCallHandled,
				hasPausedApprovalToolCall: options.hasPausedApprovalToolCall,
				hasPausedClarificationToolCall:
					options.hasPausedClarificationToolCall,
				logger: options.logger,
				pausedToolCallRecord,
				replayViaRovo: options.replayViaRovo,
				rovoCancelChat: options.rovoCancelChat,
				rovoResumeToolCalls: options.rovoResumeToolCalls,
				runId: options.runId ?? options.stageTrace?.requestId,
				streamCommonOptions,
				threadId: options.threadId,
			});
			if (!continuation?.reissuedAsDeferred) {
				return;
			}
			// Serve ran the card's call instead of taking the answer from the resume, and
			// ended the turn on the same request. The answer goes back as its result.
			options.logger?.info?.("[CHAT-SDK] Answered card came back as a deferred request; sending its result", {
				threadId: options.threadId,
				toolCallId: pausedToolCallRecord.toolCallId,
				kind: pausedToolCallRecord.kind,
			});
			await runFreshRovoStreamTurnFn({
				activeAttemptMessage: { message: deferredToolResult, enableDeepPlan: false },
				rovoCancelChat: options.rovoCancelChat,
				rovoResumeToolCalls: options.rovoResumeToolCalls,
				// Same port, no session restore: the pending request lives only in the
				// session Serve holds in memory, and restoring the saved one drops it.
				streamCommonOptions: {
					...streamCommonOptions,
					port: pausedToolCallRecord.port,
					portHandle: pausedToolCallRecord.handle,
					sessionId: undefined,
					onPausedToolCalls: passAnsweredCallPause(
						streamCommonOptions.onPausedToolCalls,
						pausedToolCallRecord.toolCallId,
					),
				},
				streamViaRovo: options.streamViaRovo,
			});
			return;
		}

		await runFreshRovoStreamTurnFn({
			activeAttemptMessage,
			approvalSubmission: options.approvalSubmission,
			approvalToolCallId: options.approvalToolCallId,
			rovoCancelChat: options.rovoCancelChat,
			rovoResumeToolCalls: options.rovoResumeToolCalls,
			rovoSessionId: options.rovoSessionId,
			streamCommonOptions,
			streamViaRovo: options.streamViaRovo,
		});
	};
}

module.exports = {
	buildRovoStreamCommonOptions,
	createRovoStreamAttemptRunner,
	resolvePausedRovoToolCallRecord,
};
