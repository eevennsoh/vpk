"use strict";

const { createExitPlanWidgetEmitter } = require("./exit-plan-widget");
const { createRequestUserInputQuestionCardEmitter } = require("./request-user-input-question-card");
const { createRovoStreamAttemptErrorHandler } = require("./rovo-stream-attempt");
const { createRovoStreamAttemptRunner } = require("./rovo-stream-attempt-orchestrator");
const {
	buildRovoInitialActiveAttemptMessage,
	resolveRovoToolFirstRetryLimit,
	runRovoStreamRetryLoopWithToolFirstPlanning,

} = require("./rovo-stream-loop");
const { createRovoBrowserToolEventRouter } = require("./rovo-browser-tool-events");
const { createRovoChatTurn } = require("./rovo-chat-turn-machine");
const { createRovoStreamTextDeltaHandler } = require("./rovo-stream-text-delta");
const { createLazyRovoThinkingStatusEmitter } = require("./rovo-thinking-events");
const { runRovoPostStreamPipeline } = require("./rovo-post-stream-pipeline");
const { createToolObservationRecorder } = require("./tool-observation-context");
const { getLatestUserMessageId } = require("../lib/rovo-session-replay");

/** Compose once; each call owns one retry, output, persistence and completion lifecycle. */
function createRovoTurnRunner(dependencies = {}) {
	const {
		CLARIFICATION_CUSTOM_OPTION_PLACEHOLDER,
		CLARIFICATION_MAX_LABEL_LENGTH,
		CLARIFICATION_MAX_PRESET_OPTIONS,
		CLARIFICATION_WIDGET_TYPE,
		CLASSIFIER_JSON_BUFFER_MAX_CHARS,
		INTERACTIVE_CHAT_FORCE_PORT_RECOVERY_MAX_ATTEMPTS,
		INTERACTIVE_CHAT_FORCE_PORT_RECOVERY_TIMEOUT_MS,
		INTERACTIVE_CHAT_STUCK_PORT_RECOVERY_RETRY_ATTEMPTS,
		SMART_WIDGET_TYPE_AUDIO,
		SMART_WIDGET_TYPE_GENUI,
		SMART_WIDGET_TYPE_IMAGE,
		TOOL_FIRST_ENFORCEMENT_MODE_SOFT_RETRY,
		WAIT_FOR_TURN_TIMEOUT_MS,
		_requestUserInputQuestionMetaStore,
		activeRequests,
		adaptClarificationAnswersForToolContract,
		appendToolObservationEntry,
		buildApprovalResumeDecision,
		buildArtifactPreviewSummary,
		buildClarificationResumeDecision,
		buildClarificationResumeDenyMessage,
		buildDirectSpecWidgetParts,
		buildInteractiveStuckPortFailureMessage,
		buildMissingStudioAgentResultFailureParts,
		buildPostTurnWorkCompleteTraceData,
		buildQuestionCardPayloadFromRequestUserInput,
		buildQuestionMetaFromQuestionCardPayload,
		buildRovoTurnRoutingTelemetry,
		buildSmartGenerationGatewayOptions,
		buildToolContextForGenui,
		buildToolFirstTextFallback,
		buildTurnCompletePart,
		buildWorkSummaryExecutionLog,
		buildZeroToolCallRecoverySpec,
		classifyCommand,
		clearPlanSession,
		createClarificationSessionId,
		createRouteDecisionPart,
		createRovoMarkerStreamAdapter,
		createRovoRouteWidgetPayloadDecorator,
		createRovoTextOutputController,
		createThreadBrowserBridge,
		createToolFirstExecutionState,
		derivePlanExecutionArtifactTitle,
		detectEndpointType,
		detectSecrets,
		dispatchBespokeGenuiHandler,
		emitAutomaticGenuiFailure,
		emitCreateIntentDirectGenuiWidget,
		emitPostToolGenuiWidget,
		emitRovoMissingStudioAgentResultFailure,
		emitRovoToolFirstRouteSummary,
		emitToolFirstRelevantGenuiWidget,
		emitWorkSummaryZeroToolRecoveryWidget,
		extractCommandFromArgs,
		extractDirectSpec,
		extractStudioAgentResultFromText,
		finalizePlanExecutionArtifactPostStream,
		finalizeRovoClassifierLeakRepair,
		finalizeRovoDirectOutputs,
		finalizeRovoPlanWidgetPostStream,
		finalizeRovoStudioAgentResult,
		generatePlanMetadataViaGateway,
		generateSmartGenuiResult,
		generateTextViaGateway,
		getEnvVars,
		getLatestPlanWidgetMetadata,
		getListeningPidsForPort,
		getNonEmptyString,
		getPlanFeedbackToolGuard,
		getReadonlyBlockedWriteToolNames,
		handleDirectRovoMediaFences,
		handleReplayDeferredToolRequest,
		hasRelevantToolObservation,
		hasRelevantToolSuccess,
		instrumentChatSdkWriter,
		isBashQuestionCardWorkaround,
		isBrowserToolCall,
		isClassifierIntentLeakCandidate,
		isExitPlanModeTool,
		isPlainObject,
		isPlanExecutionPhase,
		isRequestUserInputTool,
		isToolNameRelevant,
		looksLikeClarificationResponse,
		looksLikeInabilityResponse,
		looksLikeWriteBlockedTurn,
		mapUiMessagesToRoleContent,
		normalizeRovoThinkingEvent,
		normalizeRovoThinkingStatus,
		parseClassifierIntentPayload,
		persistRovoAppBrowserScreenshotBuffer,
		recordPlanWidgetEmission,
		recordToolFirstAttempt,
		recordToolThinkingEvent,
		redactSecrets,
		refreshRovoAvailability,
		registerActiveDeferredToolCall,
		registerPausedRovoToolCall,
		replayViaRovo,
		resolveAutomaticGenuiOutcome,
		resolveGatewayUrl,
		resolveGoogleImageGatewayConfig,
		resolvePlanExecutionCompletion,
		resolveRovoChatInProgressTimeoutRecovery,
		resolveRovoNonStrictPostStreamRouting,
		resolveRovoPortStuckRecovery,
		resolveRovoRouteToolsDetected,
		resolveRovoToolFirstRetryPlan,
		resolveToolFirstWidgetContentType,
		resolveToolFirstWidgetSource,
		restartRovoPort,
		rovoAppDocumentManager,
		rovoAppThreadManager,
		rovoCancelChat,
		rovoHealthCheck,
		rovoResumeToolCalls,
		shouldAttemptPostToolGenui,
		shouldRetryInteractiveStuckPortRecovery,
		shouldSuppressToolFirstIntentStatus,
		shouldSurfaceMissingStudioAgentResultFailure,
		splitDirectMediaTextForStreaming,
		splitSpecFenceTextForStreaming,
		streamGoogleGatewayManualSse,
		streamViaRovo,
		stripDirectMediaFences,
		stripToolFirstFailureNarrative,
		syncRovoAppThreadSessionFromCurrentPort,
		synthesiseDeferredToolResponseFromClarification,
		synthesizeSound,
		takePausedRovoToolCall,
		toPreview,
		withCanonicalPreviewBody,
		writePostToolGenuiLoading,

	} = dependencies;
	return async function runTurn(request, { signal, emit }) {
		const {
			approvalSubmission,
			approvalToolCallId,
			clarificationSubmission,
			clarificationToolCallId,
			creationMode,
			deferredToolResponseToolCallId,
			genuiHint,
			hasPausedApprovalToolCall,
			hasPausedClarificationToolCall,
			hasQueuedPrompts,
			isCreateIntentRequestPrompt,
			isPlanFeedbackDeferredResumeTurn,
			isPostClarificationTurn,
			isStrictToolFirstTurn,
			isTaskLikeRequest,
			isWorkSummary,
			latestUserMessage,
			latestVisibleUserMessage,
			messages,
			pausedContinuationToolCallId,
			provider,
			rawDeferredToolResponse,
			rawModel,
			requestOrigin,
			resolvedPlanModeActive,
			rovoSessionId,
			sessionMessageText,
			sessionMode,
			smartLayoutContext,
			stageTrace,
			threadId,
			toolFirstPolicy,
			userMessageText,
			workSummaryStartMs,

		} = request;
		const toolFirstRelevanceDomains =
			Array.isArray(toolFirstPolicy.relevanceDomains) && toolFirstPolicy.relevanceDomains.length > 0
				? toolFirstPolicy.relevanceDomains
				: toolFirstPolicy.domains;
		const shouldForceCardFirstGenui =
			request.smartGenerationActive && request.prefersGenuiCardExperience && !isStrictToolFirstTurn;
		const writer = { write: emit };
		const abortController = new AbortController();
		const onAbort = () => abortController.abort(signal.reason);
		if (signal?.aborted) {
			return { aborted: true };
		}
		signal?.addEventListener("abort", onAbort, { once: true });
		// The turn's one owner of what it has shown and seen, its phase and its recovery counts.
		const turn = createRovoChatTurn();
		const facts = () => turn.getState().facts;
		try {
			const writerTelemetry = instrumentChatSdkWriter({
				stageTrace,
				writer,
			});
			const textId = `text-${Date.now()}`;
			const widgetId = `widget-${Date.now()}`;
			/** @type {Set<string>} */
			const bashQuestionCardWorkaroundCallIds = new Set();
			const toolFirstExecutionState = createToolFirstExecutionState(toolFirstPolicy);
			const toolFirstFullOutputs = [];
			const toolObservationEntries = [];
			const { hasToolObservationEntries, recordToolObservation, } = createToolObservationRecorder({
				appendToolObservationEntry,
				entries: toolObservationEntries,
			});
			const toolFirstSoftRetryEnabled = isStrictToolFirstTurn &&
				toolFirstPolicy?.enforcement?.mode ===
					TOOL_FIRST_ENFORCEMENT_MODE_SOFT_RETRY;
			const shouldDeferToolFirstText = toolFirstSoftRetryEnabled;
			const suppressStreamingTextForCardFirstGenui = shouldForceCardFirstGenui;
			const textOutput = createRovoTextOutputController({
				classifierJsonBufferMaxChars: CLASSIFIER_JSON_BUFFER_MAX_CHARS,
				isClassifierIntentLeakCandidate,
				parseClassifierIntentPayload,
				shouldDeferToolFirstText,
				splitDirectMediaTextForStreaming,
				splitSpecFenceTextForStreaming,
				stripToolFirstFailureNarrative,
				suppressStreamingTextForCardFirstGenui,
				textId,
				toolFirstFailureNarrativeEnabled: isStrictToolFirstTurn,
				writer,
			});
			const {
				emitBufferedAssistantTextForTextRoute,
				emitForcedTextDelta,
				emitNoticeParagraph,
				emitTextDelta,
				emitTextDeltaRaw,
				finalizeBufferedAssistantText,
				flushDeferredToolFirstText,
				getAssistantText,
				getHasSuppressedLargeAssistantJson,
				getUnsuppressedAssistantText,
				removeToolFirstFailureNarrative,
				resetAssistantTextForRetryAttempt: resetAssistantTextForRetryAttemptState,
				setAssistantText,
				writeTextEndIfStarted,

			} = textOutput;
			const requestUserInputQuestionCardEmitter = createRequestUserInputQuestionCardEmitter({
				buildQuestionCardPayloadFromRequestUserInput,
				buildQuestionMetaFromQuestionCardPayload,
				clarificationCustomOptionPlaceholder: CLARIFICATION_CUSTOM_OPTION_PLACEHOLDER,
				clarificationMaxLabelLength: CLARIFICATION_MAX_LABEL_LENGTH,
				clarificationMaxPresetOptions: CLARIFICATION_MAX_PRESET_OPTIONS,
				clarificationWidgetType: CLARIFICATION_WIDGET_TYPE,
				createClarificationSessionId,
				createRouteDecisionPart,
				creationMode,
				getNonEmptyString,
				isRequestUserInputTool,
				onQuestionCardEmitted: () => {
					turn.dispatch({ type: "question-card-emitted" });
				},
				requestOrigin,
				sharedQuestionMetaStore: _requestUserInputQuestionMetaStore,
				writer,
			});
			const emitRequestUserInputQuestionCard = requestUserInputQuestionCardEmitter.emit;
			const emitRequestUserInputQuestionCardFromResult = requestUserInputQuestionCardEmitter.emitFromResult;
			const rovoMarkerStream = createRovoMarkerStreamAdapter({
				creationMode,
				emitTextDelta,
				getHasEmittedPlanWidget: () => facts().plan.data,
				onGenuiWidgetEmitted: () => {
					turn.dispatch({ type: "genui-widget-emitted" });
				},
				onPlanWidgetData: () => {
					turn.dispatch({ type: "plan-data" });
				},
				onPlanWidgetLoading: (loading) => {
					turn.dispatch({ type: "plan-loading", loading });
				},
				onQuestionCardEmitted: (questionCardWidgetId) => {
					requestUserInputQuestionCardEmitter.markQuestionCardEmitted(questionCardWidgetId);
				},
				widgetId,
				writer,
			});
			const lazyThinkingStatusEmitter = createLazyRovoThinkingStatusEmitter({
				creationMode,
				writer,
			});
			const emitLazyThinkingStatus = lazyThinkingStatusEmitter.emit;
			const { getRawAgentCreationAssistantText, handleStreamTextDelta, } = createRovoStreamTextDeltaHandler({
				creationMode,
				emitLazyThinkingStatus,
				rovoMarkerStream,
				stageTrace,
			});
			const resetAssistantTextForRetryAttempt = ({ continuesShownText = false } = {}) => {
				// Text the marker stream still holds back was never shown; it is dropped with the attempt.
				rovoMarkerStream.reset();
				resetAssistantTextForRetryAttemptState({ continuesShownText });
			};
			const exitPlanWidgetEmitter = createExitPlanWidgetEmitter({
				getIsPlanWidgetLoading: () => facts().plan.loading,
				logger: console,
				// Every plan card this turn shows carries its payload, so "explicit" is the plan data fact.
				onPlanWidgetData: () => {
					turn.dispatch({ type: "plan-data" });
				},
				onPlanWidgetLoading: (loading) => {
					turn.dispatch({ type: "plan-loading", loading });
				},
				recordPlanWidgetEmission,
				threadId,
				widgetId,
				writer,
			});
			const emitPlanWidgetLoading = exitPlanWidgetEmitter.emitLoading;
			const maybeEmitExitPlanWidget = exitPlanWidgetEmitter.emitFromToolInput;
			const emitWidgetError = ({ type, message, canRetry = true, id = widgetId, }) => {
				if (typeof type !== "string" || !type.trim()) {
					return;
				}
				if (typeof message !== "string" || !message.trim()) {
					return;
				}
				writer.write({
					type: "data-widget-error",
					id,
					data: {
						type,
						message: message.trim(),
						canRetry: Boolean(canRetry),
					},
				});
			};
			// Rovo Serve: route through the local agent loop
			console.log("[CHAT-SDK] Routing through Rovo Serve");
			stageTrace.mark("rovo_stream_start", {
				conflictPolicy: "wait-for-turn",
			});
			const toolFirstRetryLimit = resolveRovoToolFirstRetryLimit({
				isStrictToolFirstTurn,
				softRetryMode: TOOL_FIRST_ENFORCEMENT_MODE_SOFT_RETRY,
				toolFirstPolicy,
			});
			const totalToolFirstAttempts = toolFirstRetryLimit + 1;
			// The thread's Rovo session already holds the turns it ran, so its first message
			// carries only what came after the last one. Everything else keeps the full prompt.
			const initialActiveAttemptMessage = buildRovoInitialActiveAttemptMessage({
				rawDeferredToolResponse,
				userMessageText: sessionMessageText || userMessageText,
			});
			const browserBridge = createThreadBrowserBridge({
				screenshotStore: {
					async persistScreenshot({ buffer, contentType, threadId: screenshotThreadId, }) {
						return persistRovoAppBrowserScreenshotBuffer({
							buffer,
							contentType,
							threadId: screenshotThreadId,
						});
					},
				},
				writer,
				threadId,
			});
			const browserToolEventRouter = createRovoBrowserToolEventRouter({
				browserBridge,
				isBrowserToolCall,
			});
			const runRovoStreamAttempt = createRovoStreamAttemptRunner({
				abortController,
				activeRequests,
				adaptClarificationAnswersForToolContract,
				approvalSubmission,
				approvalToolCallId,
				toolApprovalSubmission: request.toolApprovalSubmission,
				expectedPausedRecord: request.pendingToolApproval ?? undefined,
				bashQuestionCardWorkaroundCallIds,
				browserToolEventRouter,
				buildApprovalResumeDecision,
				buildClarificationResumeDecision,
				buildClarificationResumeDenyMessage,
				clarificationSubmission,
				classifyCommand,
				detectSecrets,
				emitExitPlanWidget: maybeEmitExitPlanWidget,
				emitRequestUserInputQuestionCard,
				emitRequestUserInputQuestionCardFromResult,
				extractCommandFromArgs,
				getHasBlockedPlanFeedbackExecutionTool: () => facts().planFeedbackToolBlocked,
				getPausedToolCallHandled: () => facts().pausedToolCallHandled,
				getPlanFeedbackToolGuard,
				getResolvedRovoPort: () => facts().port,
				handleReplayDeferredToolRequest,
				hasPausedApprovalToolCall,
				hasPausedClarificationToolCall,
				isBashQuestionCardWorkaround,
				isExitPlanModeTool,
				isPlanFeedbackDeferredResumeTurn,
				isRequestUserInputTool,
				isStrictToolFirstTurn,
				isToolNameRelevant,
				logger: console,
				normalizeRovoThinkingEvent,
				normalizeRovoThinkingStatus,
				onBlockedPlanFeedbackExecutionTool: () => {
					turn.dispatch({ type: "plan-feedback-tool-blocked" });
				},
				onEmittedThinkingStatus: lazyThinkingStatusEmitter.markEmitted,
				onObservedActionableToolCall: () => {
					turn.dispatch({ type: "tool-call-observed", relevant: false });
				},
				onObservedDeferredToolRequest: () => {
					turn.dispatch({ type: "deferred-tool-request-observed" });
				},
				onObservedRelevantActionableToolCall: () => {
					turn.dispatch({ type: "tool-call-observed", relevant: true });
				},
				onObservedToolExecution: () => {
					turn.dispatch({ type: "tool-execution-observed" });
				},
				onPausedToolCallHandled: () => {
					turn.dispatch({ type: "paused-tool-call-handled" });
				},
				onResolvedRovoPort: (port) => {
					turn.dispatch({ type: "port-acquired", port });
				},
				onTextDelta: handleStreamTextDelta,
				pausedContinuationToolCallId,
				recordToolObservation,
				recordToolThinkingEvent,
				redactSecrets,
				registerActiveDeferredToolCall,
				registerPausedToolCall: registerPausedRovoToolCall,
				replayViaRovo,
				resumedToolCallId: deferredToolResponseToolCallId,
				rovoCancelChat,
				rovoResumeToolCalls,
				rovoSessionId,
				sessionMode,
				shouldSuppressToolFirstIntentStatus,
				stageTrace,
				streamViaRovo,
				syncRovoAppThreadSessionFromCurrentPort,
				takePausedRovoToolCall,
				threadId,
				toPreview,
				toolFirstExecutionState,
				toolFirstFullOutputs,
				toolFirstPolicy,
				toolFirstRelevanceDomains,
				waitForTurnTimeoutMs: WAIT_FOR_TURN_TIMEOUT_MS,
				writer,
			});
			const handleRovoStreamAttemptErrorForLoop = createRovoStreamAttemptErrorHandler({
				abortSignal: abortController.signal,
				adaptClarificationAnswersForToolContract,
				buildInteractiveStuckPortFailureMessage,
				clarificationSubmission,
				clarificationToolCallId,
				// The held text the user was meant to see goes out first, so the notice follows it; an
				// unfinished marker is dropped.
				emitFailureNotice: (notice) => {
					rovoMarkerStream.flushVisibleText();
					emitNoticeParagraph(notice);
				},
				getListeningPidsForPort,
				getResolvedRovoPort: () => facts().port,
				hasPausedClarificationToolCall,
				interactiveChatForcePortRecoveryMaxAttempts: INTERACTIVE_CHAT_FORCE_PORT_RECOVERY_MAX_ATTEMPTS,
				interactiveChatForcePortRecoveryTimeoutMs: INTERACTIVE_CHAT_FORCE_PORT_RECOVERY_TIMEOUT_MS,
				interactiveChatStuckPortRecoveryRetryAttempts: INTERACTIVE_CHAT_STUCK_PORT_RECOVERY_RETRY_ATTEMPTS,
				logger: console,
				refreshRovoAvailability,
				restartRovoPort,
				resolveRovoChatInProgressTimeoutRecovery,
				resolveRovoPortStuckRecovery,
				rovoCancelChat,
				rovoHealthCheck,
				shouldRetryInteractiveStuckPortRecovery,
				synthesiseDeferredToolResponseFromClarification,
				threadId,
				writer,
			});
			await runRovoStreamRetryLoopWithToolFirstPlanning({
				abortSignal: abortController.signal,
				handleAttemptError: handleRovoStreamAttemptErrorForLoop,
				hasRelevantToolSuccess,
				initialActiveAttemptMessage,
				logger: console,
				recordToolFirstAttempt,
				resetAssistantTextForRetryAttempt,
				resolveRovoToolFirstRetryPlan,
				runStreamAttempt: runRovoStreamAttempt,
				toolFirstExecutionState,
				toolFirstPolicy,
				toolFirstRelevanceDomains,
				toolFirstSoftRetryEnabled,
				totalToolFirstAttempts,
				turn,
				userMessageText,
				writer,
			});
			turn.dispatch({ type: "post-stream-started" });
			const endOfStreamFacts = facts();
			const postStreamPipelineResult = await runRovoPostStreamPipeline({
				abortSignal: abortController.signal,
				browserBridge,
				buildArtifactPreviewSummary,
				buildDirectSpecWidgetParts,
				buildMissingStudioAgentResultFailureParts,
				buildPostTurnWorkCompleteTraceData,
				buildRovoTurnRoutingTelemetry,
				buildSmartGenerationGatewayOptions,
				buildToolContextForGenui,
				buildToolFirstTextFallback,
				buildTurnCompletePart,
				buildWorkSummaryExecutionLog,
				buildZeroToolCallRecoverySpec,
				clearPlanSession,
				createRouteDecisionPart,
				createRovoRouteWidgetPayloadDecorator,
				creationMode,
				derivePlanExecutionArtifactTitle,
				detectEndpointType,
				dispatchBespokeGenuiHandler,
				emitAutomaticGenuiFailure,
				emitBufferedAssistantTextForTextRoute,
				emitCreateIntentDirectGenuiWidget,
				emitForcedTextDelta,
				emitPlanWidgetLoading,
				emitPostToolGenuiWidget,
				emitRovoMissingStudioAgentResultFailure,
				emitRovoToolFirstRouteSummary,
				emitTextDeltaRaw,
				emitToolFirstRelevantGenuiWidget,
				emitWidgetError,
				emitWorkSummaryZeroToolRecoveryWidget,
				extractDirectSpec,
				extractStudioAgentResultFromText,
				finalizeBufferedAssistantText,
				finalizePlanExecutionArtifactPostStream,
				finalizeRovoClassifierLeakRepair,
				finalizeRovoDirectOutputs,
				finalizeRovoPlanWidgetPostStream,
				finalizeRovoStudioAgentResult,
				flushDeferredToolFirstText,
				flushRovoMarkerStream: () => {
					rovoMarkerStream.flush();
				},
				generatePlanMetadataViaGateway,
				generateSmartGenuiResult,
				generateTextViaGateway,
				genuiHint,
				getAssistantText,
				getEnvVars,
				getHasEmittedAgentResult: writerTelemetry.getHasEmittedAgentResult,
				getHasSuppressedLargeAssistantJson,
				getLatestPlanWidgetMetadata,
				getNonEmptyString,
				getRawAgentCreationAssistantText,
				getReadonlyBlockedWriteToolNames,
				getUnsuppressedAssistantText,
				handleDirectRovoMediaFences,
				hasEmittedGenuiWidget: endOfStreamFacts.genuiWidget,
				hasEmittedPlanLoadingState: endOfStreamFacts.plan.loading,
				hasEmittedPlanWidget: endOfStreamFacts.plan.data,
				hasEmittedQuestionCard: endOfStreamFacts.questionCard,
				hasExplicitPlanPayload: endOfStreamFacts.plan.data,
				hasObservedActionableToolCall: endOfStreamFacts.actionableToolCall,
				hasObservedDeferredToolRequest: endOfStreamFacts.deferredToolRequest,
				hasObservedRelevantActionableToolCall: endOfStreamFacts.relevantActionableToolCall,
				hasObservedToolExecution: endOfStreamFacts.toolExecution,
				hasQueuedPrompts,
				hasRelevantToolObservation,
				hasRelevantToolSuccess,
				hasSeenPlanWidgetSignal: endOfStreamFacts.plan.signal,
				hasToolObservationEntries,
				isCreateIntentRequestPrompt,
				isPausedOnToolCall: endOfStreamFacts.pausedToolCallHandled,
				isPlainObject,
				isPlanExecutionPhase,
				isPostClarificationTurn,
				isStrictToolFirstTurn,
				isTaskLikeRequest,
				isToolNameRelevant,
				isWorkSummary,
				latestPromptText: latestVisibleUserMessage?.text,
				latestUserMessage,
				layoutContext: smartLayoutContext,
				logger: console,
				looksLikeClarificationResponse,
				looksLikeInabilityResponse,
				looksLikeWriteBlockedTurn,
				mapUiMessagesToRoleContent,
				messages,
				parseClassifierIntentPayload,
				provider,
				rawModel,
				removeToolFirstFailureNarrative,
				requestOrigin,
				requestUserInputQuestionCardEmitter,
				resolveAutomaticGenuiOutcome,
				resolveGatewayUrl,
				resolveGoogleImageGatewayConfig,
				resolvePlanExecutionCompletionFn: resolvePlanExecutionCompletion,
				resolveRovoNonStrictPostStreamRouting,
				resolvedPlanModeActive,
				resolvedRovoPort: endOfStreamFacts.port,
				resolveRovoRouteToolsDetected,
				resolveToolFirstWidgetContentType,
				resolveToolFirstWidgetSource,
				rovoAppDocumentManager,
				rovoAppThreadManager,
				sessionMode,
				sessionSeenMessageId: getLatestUserMessageId(messages),
				setAssistantText,
				shouldAttemptPostToolGenui,
				shouldForceCardFirstGenui,
				shouldSurfaceMissingStudioAgentResultFailure,
				stageTrace,
				streamGoogleGatewayManualSse,
				stripDirectMediaFences,
				syncRovoAppThreadSessionFromCurrentPort,
				synthesizeSound,
				threadId,
				toolFirstExecutionState,
				toolFirstFullOutputs,
				toolFirstPolicy,
				toolFirstRelevanceDomains,
				toolObservationEntries,
				userMessageText,
				widgetPayloadWrapper: withCanonicalPreviewBody,
				widgetType: SMART_WIDGET_TYPE_GENUI,
				widgetTypeAudio: SMART_WIDGET_TYPE_AUDIO,
				widgetTypeGenui: SMART_WIDGET_TYPE_GENUI,
				widgetTypeImage: SMART_WIDGET_TYPE_IMAGE,
				workSummaryStartMs,
				writePostToolGenuiLoading,
				writer,
				writeTextEndIfStarted,
			});
			turn.dispatch({ type: postStreamPipelineResult.aborted ? "aborted" : "completed" });
			return postStreamPipelineResult;
		} catch (error) {
			turn.dispatch({ type: "failed" });
			throw error;
		} finally {
			signal?.removeEventListener("abort", onAbort);
			// Do not remove a newer turn that acquired this thread while this one finished.
			if (activeRequests?.get(threadId)?.abortController === abortController) {
				activeRequests.delete(threadId);
			}
		}
	};
}

/** HTTP/SSE adapter; turn behavior stays independent of Express and the AI SDK stream. */
function createRovoChatRoute(dependencies = {}) {
	const {
		buildRovoPreprocessingTraceData,
		createChatAbortTracking,
		createRovoUnavailableError,
		createUIMessageStream,
		pipeUIMessageStreamToResponse,
		resolvePreferredBackend,
		sendGatewayErrorResponse,

	} = dependencies;
	const runTurn = createRovoTurnRunner(dependencies);
	return async function streamRovoChatRoute(request, { req, res, onCleanupAbortTracking = () => { }, } = {}) {
		const backendSelection = await resolvePreferredBackend();
		if (backendSelection.backend !== "rovo") {
			sendGatewayErrorResponse(res, createRovoUnavailableError(), "Failed to stream chat response");
			return true;
		}
		const { abortController, cleanupAbortTracking } = createChatAbortTracking({
			onAbort: () => console.log("[CHAT-SDK] Client disconnected, aborting Rovo stream"),
			req,
			res,
		});
		onCleanupAbortTracking(cleanupAbortTracking);
		request.stageTrace.mark("preprocessing_complete", buildRovoPreprocessingTraceData({
			backend: backendSelection.backend,
			chatSdkEntryStartedAtMs: request.chatSdkEntryStartedAtMs,
			promptProfile: request.promptProfile,
			smartGenerationActive: request.smartGenerationActive,
			isStrictToolFirstTurn: request.isStrictToolFirstTurn,
		}));
		const stream = createUIMessageStream({
			execute: ({ writer }) => runTurn(request, {
				signal: abortController.signal,
				emit: (part) => writer.write(part),
			}),
			onError: (error) => error instanceof Error ? error.message : "Failed to stream AI response",
		});
		pipeUIMessageStreamToResponse({ response: res, stream });
		return true;
	};
}

module.exports = {
	createRovoChatRoute,
	createRovoTurnRunner,
};
