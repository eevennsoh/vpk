"use strict";

const {
	buildPausedToolCallDecisions,
	getPausedToolCallParts,
	summarizePausedToolCalls,
} = require("../lib/rovo-paused-tool-calls");
const { buildToolApproval, getToolApprovalParts, MISSING_DECISION } = require("./rovo-tool-approval-policy");
const { getNonEmptyString } = require("../lib/shared-utils");

function hasInteractivePausedToolCall({
	isExitPlanModeTool,
	isRequestUserInputTool,
	pausedParts = [],
} = {}) {
	return pausedParts.some((part) => {
		const toolName = getNonEmptyString(part?.tool_name);
		return isRequestUserInputTool(toolName) || isExitPlanModeTool(toolName);
	});
}

async function autoResumePausedToolCallParts(pausedParts, control) {
	const decisions = buildPausedToolCallDecisions(pausedParts);
	if (decisions.length > 0) {
		await control.resume({ decisions });
	}
	return { disconnect: false };
}

async function handleRovoDeferredToolRequest(toolCall, {
	emitExitPlanWidget,
	emitRequestUserInputQuestionCard,
	isExitPlanModeTool,
	isRequestUserInputTool,
	logger = console,
	registerActiveDeferredToolCall,
	resolvedRovoPort,
	sessionMode,
	syncThreadSessionFromCurrentPort,
	threadId,
} = {}) {
	if (!toolCall || typeof toolCall !== "object") {
		return { hasObservedDeferredToolRequest: false };
	}

	if (
		toolCall.toolCallId &&
		typeof resolvedRovoPort === "number" &&
		resolvedRovoPort > 0
	) {
		registerActiveDeferredToolCall({
			toolCallId: toolCall.toolCallId,
			port: resolvedRovoPort,
			threadId,
			kind: isExitPlanModeTool(toolCall.toolName)
				? "plan-approval"
				: "clarification",
		});
	}
	if (threadId && typeof resolvedRovoPort === "number" && resolvedRovoPort > 0) {
		try {
			await syncThreadSessionFromCurrentPort(threadId, resolvedRovoPort, {
				sessionMode,
			});
		} catch (error) {
			logger.warn("[FUTURE-CHAT] Failed to sync thread session on deferred tool request:", {
				threadId,
				port: resolvedRovoPort,
				error: error instanceof Error ? error.message : String(error),
			});
		}
	}

	if (isRequestUserInputTool(toolCall.toolName) && toolCall.toolInput) {
		emitRequestUserInputQuestionCard({
			toolName: "ask_user_questions",
			toolCallId: toolCall.toolCallId,
			questionInput: toolCall.toolInput,
			source: "deferred_tool_request",
		});
	}

	if (isExitPlanModeTool(toolCall.toolName) && toolCall.toolInput) {
		emitExitPlanWidget({
			toolCallId: toolCall.toolCallId,
			toolInput: toolCall.toolInput,
			source: "deferred_tool_request",
		});
	}

	return { hasObservedDeferredToolRequest: true };
}

async function handleRovoPausedToolCalls({ rawEvent, control }, {
	emitToolApproval,
	emitExitPlanWidget,
	emitRequestUserInputQuestionCard,
	handleReplayDeferredToolRequest,
	isExitPlanModeTool,
	isRequestUserInputTool,
	logger = console,
	registerPausedToolCall,
	sessionId,
	sessionMode,
	syncThreadSessionFromPort,
	threadId,
} = {}) {
	const pausedParts = getPausedToolCallParts(rawEvent);
	// Names, ids and Serve's permission scenario only: never arguments,
	// command text or file contents.
	logger.info?.("[ROVO-PAUSE] Paused tool calls", {
		threadId: threadId ?? null,
		toolCalls: summarizePausedToolCalls(rawEvent, pausedParts),
	});
	const interactive = hasInteractivePausedToolCall({ isExitPlanModeTool, isRequestUserInputTool, pausedParts });
	const gatedParts = getToolApprovalParts(rawEvent);
	if (!interactive && gatedParts.length === 0) {
		return autoResumePausedToolCallParts(pausedParts, control);
	}

	// An interactive tool in the batch is asked first; its gated siblings are
	// held with it and gated when the replay reaches this batch again.
	let pause;
	if (!interactive) {
		const payload = buildToolApproval(rawEvent, gatedParts, threadId);
		const gatedIds = new Set(payload.items.map((item) => item.toolCallId));
		const batch = buildPausedToolCallDecisions(pausedParts).map(({ tool_call_id: toolCallId }) => ({
			toolCallId, needsApproval: gatedIds.has(toolCallId),
		}));
		pause = { kind: "tool-approval", toolCallId: payload.approvalId, batch, emit: () => emitToolApproval(payload) };
	}

	const replayDeferredToolResult = await handleReplayDeferredToolRequest({
		pause,
		rawEvent,
		control,
		threadId,
		sessionId,
		sessionMode,
		isRequestUserInputTool,
		isExitPlanModeTool,
		syncThreadSessionFromPort,
		emitRequestUserInputQuestionCard,
		emitExitPlanWidget,
		registerPausedToolCall,
	});
	if (replayDeferredToolResult.handled) {
		return {
			disconnect: replayDeferredToolResult.disconnect === true,
			hasObservedDeferredToolRequest:
				replayDeferredToolResult.hasObservedDeferredToolRequest === true,
			pausedToolCallHandled:
				replayDeferredToolResult.pausedToolCallHandled === true,
		};
	}

	if (pause) throw new Error("Could not reserve the paused tool approval.");
	// The interactive pause could not be held, so nobody was asked about its
	// gated siblings: they are denied, never approved by default.
	const gatedIds = new Set(gatedParts.map((part) => getNonEmptyString(part?.tool_call_id)));
	const decisions = buildPausedToolCallDecisions(pausedParts).map((decision) =>
		gatedIds.has(decision.tool_call_id) ? { ...decision, deny_message: MISSING_DECISION } : decision
	);
	if (decisions.length > 0) {
		await control.resume({ decisions });
	}
	return { disconnect: false };
}

module.exports = {
	autoResumePausedToolCallParts,
	getPausedToolCallParts,
	handleRovoDeferredToolRequest,
	handleRovoPausedToolCalls,
	hasInteractivePausedToolCall,
};
