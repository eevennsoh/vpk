"use strict";

const { resolveChatSdkThreadId } = require("../lib/chat-sdk-thread-id");
const { isUsableByCurrentTurn } = require("./deferred-tool-state");
const { selectMessagesAfterSessionCursor } = require("../lib/rovo-session-replay");
const { getNonEmptyString } = require("../lib/shared-utils");
const {
	buildCreationModeContextPrefix,
} = require("../lib/studio-agent-result");

function shouldStartPlanExecutionFromApproval(approvalSubmission) {
	return approvalSubmission?.decision === "auto-accept";
}

function normalizeToolApprovalSubmission(value) {
	const readId = (id) => typeof id === "string" && id.length <= 512 && getNonEmptyString(id);
	const approvalId = readId(value?.approvalId);
	if (!approvalId || !Array.isArray(value.decisions) || value.decisions.length > 256) return null;

	const decisions = [];
	const seen = new Set();
	for (const item of value.decisions) {
		const toolCallId = readId(item?.toolCallId);
		if (!toolCallId || seen.has(toolCallId) || typeof item.approved !== "boolean") return null;
		if (item.denyMessage !== undefined && typeof item.denyMessage !== "string") return null;
		seen.add(toolCallId);
		const denyMessage = item.approved ? null : getNonEmptyString(item.denyMessage)?.slice(0, 1024);
		decisions.push({ toolCallId, approved: item.approved, ...(denyMessage ? { denyMessage } : {}) });
	}
	return { approvalId, decisions };
}

function resolveChatSdkRequestEnvelope({
	body = {},
	getLatestUserMessageSource,
	getLatestVisibleUserMessage,
	normalizeApprovalSubmission,
	normalizeClarificationSubmission,
	normalizeClientTimeZone,
} = {}) {
	const {
		messages,
		backendPreference: rawBackendPreference,
		contextDescription: rawContextDescription,
		clientTimeZone: rawClientTimeZone,
		userName: rawUserName,
		provider,
		model: rawModel,
		clarification: rawClarification,
		approval: rawApproval,
		deferredToolResponse: rawDeferredToolResponse,
		creationMode,
		smartGeneration: rawSmartGeneration,
		hasQueuedPrompts: rawHasQueuedPrompts,
		origin: rawOrigin,
		genuiHint: rawGenuiHint,
		resolvedPlanModeActive: rawResolvedPlanModeActive,
		chatSdkSource: rawChatSdkSource,
		threadId: rawThreadId,
		id: rawRequestId,
		sessionId: rawSessionId,
		sessionMode: rawSessionMode,
		rovoSessionSeenMessageId: rawRovoSessionSeenMessageId,
	} = body || {};
	const backendPreference =
		rawBackendPreference === "ai-gateway" || rawBackendPreference === "rovo"
			? rawBackendPreference
			: "ai-gateway";
	const clientTimeZone = normalizeClientTimeZone(rawClientTimeZone);
	const genuiHint = rawGenuiHint === true;
	const resolvedPlanModeActive = rawResolvedPlanModeActive === true;
	const chatSdkSource = getNonEmptyString(rawChatSdkSource) || "direct";
	const threadId = resolveChatSdkThreadId({
		chatSdkSource,
		threadId: rawThreadId,
		id: rawRequestId,
	});
	const sessionId =
		typeof rawSessionId === "string" && rawSessionId.trim().length > 0
			? rawSessionId.trim()
			: null;
	const sessionMode = rawSessionMode === "ephemeral" ? "ephemeral" : "persistent";
	const rovoSessionId =
		sessionId && sessionMode !== "ephemeral" ? sessionId : null;
	// Only a turn that restores a session can lean on what that session has seen.
	const rovoSessionSeenMessageId = rovoSessionId
		? getNonEmptyString(rawRovoSessionSeenMessageId)
		: null;
	const requestOrigin =
		getNonEmptyString(rawOrigin)?.toLowerCase() === "voice" ? "voice" : "text";
	const hasQueuedPrompts = Boolean(rawHasQueuedPrompts);

	let contextDescription = rawContextDescription;
	if (creationMode === "skill" || creationMode === "agent") {
		const prefix = buildCreationModeContextPrefix(creationMode);
		if (prefix) {
			contextDescription = contextDescription
				? `${prefix}\n\n${contextDescription}`
				: prefix;
		}
	}

	const latestVisibleUserMessage = getLatestVisibleUserMessage(messages);
	const latestUserMessageSource = getLatestUserMessageSource(messages);
	const isPostClarificationTurn =
		latestUserMessageSource === "clarification-submit";
	const clarificationSubmission =
		normalizeClarificationSubmission(rawClarification);
	const approvalSubmission = normalizeApprovalSubmission(rawApproval);
	const toolApprovalSubmission = normalizeToolApprovalSubmission(body?.toolApproval);

	return {
		messages,
		provider,
		rawModel,
		rawUserName,
		rawApproval,
		rawDeferredToolResponse,
		creationMode,
		rawSmartGeneration,
		backendPreference,
		clientTimeZone,
		genuiHint,
		resolvedPlanModeActive,
		chatSdkSource,
		threadId,
		sessionId,
		sessionMode,
		rovoSessionId,
		rovoSessionSeenMessageId,
		requestOrigin,
		hasQueuedPrompts,
		contextDescription,
		latestVisibleUserMessage,
		latestUserMessageSource,
		isPostClarificationTurn,
		clarificationSubmission,
		approvalSubmission,
		toolApprovalSubmission,
		invalidToolApproval: body?.toolApproval !== undefined && (
			!toolApprovalSubmission || Boolean(rawApproval || rawClarification || rawDeferredToolResponse)
		),
		stageTraceMeta: {
			path: "/api/chat-sdk",
			origin: requestOrigin,
			source: chatSdkSource,
		},
		entryTraceData: {
			messageCount: Array.isArray(messages) ? messages.length : 0,
			backendPreference,
			provider: getNonEmptyString(provider) || null,
			model: getNonEmptyString(rawModel) || null,
			hasClarification: Boolean(rawClarification),
			hasApproval: Boolean(rawApproval),
			hasDeferredToolResponse: Boolean(rawDeferredToolResponse),
			resolvedPlanModeActive,
		},
	};
}

function resolveChatSdkRequestState({
	clearActiveDeferredToolCall,
	clearPlanSession,
	envelope,
	getPlanSession,
	getToolCallIdFromApprovalSubmission,
	getToolCallIdFromClarificationSubmission,
	logger = console,
	mapUiMessagesToConversation,
	pausedRovoToolCallStore,
	dispatchPlanSessionEvent,
	shouldRestorePlanModeOnResume,
} = {}) {
	const rawDeferredToolResponse = envelope.rawDeferredToolResponse;
	const deferredToolResponseToolCallId =
		rawDeferredToolResponse && typeof rawDeferredToolResponse === "object"
			? getNonEmptyString(rawDeferredToolResponse.tool_call_id)
			: null;
	if (deferredToolResponseToolCallId) {
		// Another caller's record, or one on another thread, stays in place.
		clearActiveDeferredToolCall(deferredToolResponseToolCallId, { turn: { threadId: envelope.threadId } });
	}

	const clarificationToolCallId = getToolCallIdFromClarificationSubmission(
		envelope.clarificationSubmission
	);
	// A paused record this turn may not resume (another caller's, or another thread's)
	// counts as absent, as the resume itself treats it (takePausedRovoToolCall).
	const getUsablePausedToolCall = (toolCallId, forToolApproval = false) => {
		const record = toolCallId ? pausedRovoToolCallStore.get(toolCallId) : null;
		if (!record || (record.kind === "tool-approval") !== forToolApproval) return null;
		if (forToolApproval && record.threadId !== envelope.threadId) return null;
		return isUsableByCurrentTurn(record, envelope.threadId) ? record : null;
	};
	const approvalSubmissionToolCallId = getToolCallIdFromApprovalSubmission(
		envelope.approvalSubmission,
		envelope.rawApproval
	);
	// The plan card's Accept sends no approval object: its answer is the deferred tool
	// response for the paused plan call. It resumes that call like an approval does.
	const answeredPausedPlanToolCallId =
		!approvalSubmissionToolCallId &&
		getUsablePausedToolCall(deferredToolResponseToolCallId)?.kind === "plan-approval"
			? deferredToolResponseToolCallId
			: null;
	const approvalToolCallId = approvalSubmissionToolCallId || answeredPausedPlanToolCallId;
	const hasPausedClarificationToolCall = Boolean(getUsablePausedToolCall(clarificationToolCallId));
	const hasPausedApprovalToolCall = Boolean(getUsablePausedToolCall(approvalToolCallId));
	const pendingToolApproval = getUsablePausedToolCall(envelope.toolApprovalSubmission?.approvalId, true);

	if (envelope.approvalSubmission) {
		logger.info?.("[DEBUG-PLAN-APPROVAL] Approval store lookup", {
			approvalToolCallId,
			hasPausedApprovalToolCall,
			storeSize: pausedRovoToolCallStore.size,
			storeKeys: [...pausedRovoToolCallStore.keys()],
			submissionDecision: envelope.approvalSubmission.decision,
			rawToolCallId: envelope.rawApproval?.toolCallId,
			rawDeferredToolCallId: envelope.rawApproval?.deferredToolCallId,
		});
	}

	// A plan answered by its deferred response with plan mode off is an acceptance:
	// plan mode is not restored for it, and the plan session moves to execution below.
	const resumesPlanReview = hasPausedApprovalToolCall && !answeredPausedPlanToolCallId;
	let resolvedPlanModeActive = envelope.resolvedPlanModeActive;
	if (
		!resolvedPlanModeActive &&
		envelope.threadId &&
		(hasPausedClarificationToolCall || resumesPlanReview)
	) {
		const restore = shouldRestorePlanModeOnResume({
			pausedToolCallRecord: {
				toolCallId: hasPausedClarificationToolCall
					? clarificationToolCallId
					: approvalToolCallId,
			},
			resolvedPlanModeActive,
			threadId: envelope.threadId,
		});
		if (restore.shouldRestore) {
			resolvedPlanModeActive = true;
			logger.info?.("[CHAT-SDK] Restored plan mode from plan session", {
				threadId: envelope.threadId,
				phase: restore.phase,
			});
		}
	}

	if (resolvedPlanModeActive && envelope.threadId) {
		const planSession = dispatchPlanSessionEvent(envelope.threadId, { type: "ENTER_PLAN_MODE" });
		if (
			envelope.approvalSubmission &&
			shouldStartPlanExecutionFromApproval(envelope.approvalSubmission) &&
			planSession.phase !== "execution"
		) {
			dispatchPlanSessionEvent(envelope.threadId, { type: "START_EXECUTION" });
			logger.info?.("[PLAN-SESSION] Transitioned to execution phase on approval", {
				threadId: envelope.threadId,
				decision: envelope.approvalSubmission.decision,
				previousPhase: planSession.phase,
			});
		}
	} else if (
		envelope.approvalSubmission &&
		shouldStartPlanExecutionFromApproval(envelope.approvalSubmission) &&
		envelope.threadId
	) {
		const planSession = getPlanSession(envelope.threadId);
		dispatchPlanSessionEvent(envelope.threadId, { type: "START_EXECUTION" });
		if (planSession.phase !== "none") {
			logger.info?.(
				"[PLAN-SESSION] Transitioned to execution phase on auto-accept approval",
				{
					threadId: envelope.threadId,
					decision: envelope.approvalSubmission.decision,
					previousPhase: planSession.phase,
				}
			);
		} else {
			logger.info?.(
				"[PLAN-SESSION] Created execution-phase session for auto-accept approval",
				{
					threadId: envelope.threadId,
					decision: envelope.approvalSubmission.decision,
				}
			);
		}
	} else if (
		!resolvedPlanModeActive &&
		envelope.threadId &&
		!hasPausedClarificationToolCall &&
		!resumesPlanReview &&
		!envelope.toolApprovalSubmission
	) {
		const planSession = getPlanSession(envelope.threadId);
		if (
			deferredToolResponseToolCallId &&
			(planSession.phase === "qa" || planSession.phase === "plan")
		) {
			dispatchPlanSessionEvent(envelope.threadId, { type: "START_EXECUTION" });
			logger.info?.(
				"[PLAN-SESSION] Transitioned to execution phase on deferred tool acceptance",
				{
					threadId: envelope.threadId,
					deferredToolCallId: deferredToolResponseToolCallId,
					previousPhase: planSession.phase,
				}
			);
		} else if (planSession.phase !== "execution" && envelope.latestVisibleUserMessage) {
			// A new visible prompt outside plan mode ends a qa or plan session. An
			// execution session is kept (a "continue" prompt resumes the build); the
			// plan-session TTL bounds one that is never finished.
			clearPlanSession(envelope.threadId);
		}
	}

	const currentPlanSession = envelope.threadId
		? getPlanSession(envelope.threadId)
		: null;
	const isPlanFeedbackDeferredResumeTurn = Boolean(
		rawDeferredToolResponse &&
			resolvedPlanModeActive &&
			deferredToolResponseToolCallId &&
			currentPlanSession?.phase === "plan" &&
			currentPlanSession.deferredToolCallId === deferredToolResponseToolCallId
	);
	const {
		message: latestUserMessage,
		conversationHistory,
	} = mapUiMessagesToConversation(envelope.messages);
	// What came after the last user message the thread's Rovo session was sent. The
	// slice is used only when it ends on the same user message as the whole
	// conversation; anything else replays the full history.
	const messagesAfterCursor = selectMessagesAfterSessionCursor(
		envelope.messages,
		envelope.rovoSessionSeenMessageId,
	);
	const conversationAfterCursor = messagesAfterCursor
		? mapUiMessagesToConversation(messagesAfterCursor)
		: null;
	const sessionConversationHistory =
		latestUserMessage && conversationAfterCursor?.message === latestUserMessage
			? conversationAfterCursor.conversationHistory
			: null;
	const latestVisiblePromptText =
		getNonEmptyString(envelope.latestVisibleUserMessage?.text) ||
		latestUserMessage;

	return {
		...envelope,
		resolvedPlanModeActive,
		deferredToolResponseToolCallId,
		clarificationToolCallId,
		approvalToolCallId,
		hasPausedClarificationToolCall,
		hasPausedApprovalToolCall,
		pendingToolApproval,
		currentPlanSession,
		isPlanFeedbackDeferredResumeTurn,
		latestUserMessage,
		conversationHistory,
		sessionConversationHistory,
		latestVisiblePromptText,
		missingUserMessageResponse: latestUserMessage
			? null
			: { status: 400, body: { error: "A user message is required" } },
	};
}

module.exports = {
	resolveChatSdkRequestEnvelope,
	resolveChatSdkRequestState,
};
