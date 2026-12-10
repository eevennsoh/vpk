"use strict";

const {
	getNonEmptyString,
	parseMaybeJson,
} = require("./shared-utils");

function getReplayDeferredToolInput(part) {
	if (!part || typeof part !== "object") {
		return null;
	}

	const candidates = [
		part.input,
		part.arguments,
		part.params,
		part.payload,
		part.args,
	];

	for (const candidate of candidates) {
		if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
			return candidate;
		}

		const parsedCandidate = parseMaybeJson(candidate);
		if (
			parsedCandidate &&
			typeof parsedCandidate === "object" &&
			!Array.isArray(parsedCandidate)
		) {
			return parsedCandidate;
		}
	}

	return null;
}

function resolveInteractivePause({ rawEvent, isRequestUserInputTool, isExitPlanModeTool, emitRequestUserInputQuestionCard, emitExitPlanWidget }) {
	const pausedParts = Array.isArray(rawEvent?.parts) ? rawEvent.parts : [];
	const interactivePart = pausedParts.find((part) => {
		const toolName = getNonEmptyString(part?.tool_name);
		return (
			typeof isRequestUserInputTool === "function" &&
			isRequestUserInputTool(toolName)
		) || (
			typeof isExitPlanModeTool === "function" &&
			isExitPlanModeTool(toolName)
		);
	});
	if (!interactivePart) return null;
	const toolCallId = getNonEmptyString(interactivePart.tool_call_id);
	const toolName = getNonEmptyString(interactivePart.tool_name);
	if (!toolCallId || !toolName) return null;
	const toolInput = getReplayDeferredToolInput(interactivePart);
	const isClarificationTool =
		typeof isRequestUserInputTool === "function" &&
		isRequestUserInputTool(toolName);
	const kind = isClarificationTool ? "clarification" : "plan-approval";

	function emit() {
		if (isClarificationTool && toolInput && typeof emitRequestUserInputQuestionCard === "function") {
			emitRequestUserInputQuestionCard({
				toolName: "ask_user_questions",
				toolCallId,
				questionInput: toolInput,
				source: "deferred_tool_request",
			});
		}

		if (!isClarificationTool && toolInput && typeof emitExitPlanWidget === "function") {
			emitExitPlanWidget({
				toolCallId,
				toolInput,
				source: "deferred_tool_request",
			});
		}
	}
	return { toolCallId, kind, emit };
}

async function handleReplayDeferredToolRequest({
	control,
	threadId = null,
	sessionId = null,
	sessionMode = "persistent",
	syncThreadSessionFromPort,
	registerPausedToolCall,
	pause,
	...interactiveOptions
} = {}) {
	const request = pause ?? resolveInteractivePause(interactiveOptions);
	const handle = request ? control?.reservePort?.() : null;
	if (!handle) {
		return { handled: false, disconnect: false, hasObservedDeferredToolRequest: false, pausedToolCallHandled: false };
	}
	const { toolCallId, kind } = request;
	let pausedSessionId = getNonEmptyString(sessionId);
	let pausedSessionMode = sessionMode === "ephemeral" ? "ephemeral" : "persistent";
	if (threadId && typeof syncThreadSessionFromPort === "function") {
		try {
			const synchronizedThread = await syncThreadSessionFromPort(threadId, control.port, {
				sessionMode: pausedSessionMode,
			});
			pausedSessionId =
				getNonEmptyString(synchronizedThread?.sessionId) || pausedSessionId;
			pausedSessionMode =
				synchronizedThread?.sessionMode === "ephemeral"
					? "ephemeral"
					: pausedSessionMode;
		} catch {
			// Best effort only. The caller can log the sync failure if needed.
		}
	}

	let registered;
	try {
		if (typeof registerPausedToolCall === "function") {
			registered = registerPausedToolCall({
				toolCallId,
				port: control.port,
				handle,
				threadId,
				sessionId: pausedSessionId,
				sessionMode: pausedSessionMode,
				kind,
				...(request.batch ? { batch: request.batch } : {}),
			});
			if (request.batch && registered === null) throw new Error("Could not register the paused tool approval.");
		} else if (request.batch) {
			throw new Error("No tool approval store is configured.");
		}
		request.emit();
	} catch (error) {
		registered?.discard?.();
		// The lease was handed to this pause; nothing will resume or release it now. The
		// paused turn is still on the port, so it is quarantined for the health check.
		handle.settleLease?.("unhealthy", { reason: "paused tool call could not be registered" });
		throw error;
	}
	if (typeof registerPausedToolCall !== "function") {
		// No store will keep this pause, so its lease ends here.
		handle.settleLease?.("unhealthy", { reason: "paused tool call could not be registered" });
	}

	return {
		handled: true,
		disconnect: true,
		hasObservedDeferredToolRequest: true,
		pausedToolCallHandled: true,
		kind,
		toolCallId,
	};
}

module.exports = {
	getReplayDeferredToolInput,
	handleReplayDeferredToolRequest,
};
