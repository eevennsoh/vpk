"use strict";

/**
 * Paused Rovo Serve tool calls (`pause_on_call_tools_start=true`): the one
 * place that turns a pause event's parts into `/v3/resume_tool_calls`
 * decisions, and into the argument-free summary that is safe to log.
 */

const { getNonEmptyString } = require("./shared-utils");

const UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE =
	"Tool call denied: no approval handler is configured.";
const NO_PERMISSION_SCENARIO = "none";
const MAX_PERMISSION_SCENARIO_LENGTH = 80;

function getPausedToolCallParts(rawEvent) {
	return Array.isArray(rawEvent?.parts) ? rawEvent.parts : [];
}

/**
 * One decision per paused part that carries a tool call id.
 * `denyMessage` null approves the call; a string denies it with that text.
 */
function buildPausedToolCallDecisions(pausedParts, denyMessage = null) {
	return (Array.isArray(pausedParts) ? pausedParts : [])
		.map((part) => {
			const toolCallId = getNonEmptyString(part?.tool_call_id);
			return toolCallId
				? { tool_call_id: toolCallId, deny_message: denyMessage }
				: null;
		})
		.filter(Boolean);
}

// Serve's real scenario values are not known yet. A string is reported as sent
// (bounded); any other shape is reported by type only, so nothing nested in it
// can reach a log.
function readPermissionScenario(permissions, toolCallId) {
	if (!toolCallId || !permissions || typeof permissions !== "object" || !Object.hasOwn(permissions, toolCallId)) {
		return null;
	}

	const scenario = permissions[toolCallId];
	if (scenario === undefined || scenario === null) {
		return null;
	}
	if (typeof scenario !== "string") {
		return `(${Array.isArray(scenario) ? "array" : typeof scenario})`;
	}

	const trimmed = scenario.trim();
	if (!trimmed) {
		return null;
	}
	return trimmed.length > MAX_PERMISSION_SCENARIO_LENGTH
		? `${trimmed.slice(0, MAX_PERMISSION_SCENARIO_LENGTH)}…`
		: trimmed;
}

/**
 * Tool name, tool call id and permission scenario for each paused part of
 * `rawEvent` (or of `pausedParts` when a caller has already filtered them).
 * Never includes arguments, command text or file contents.
 */
function summarizePausedToolCalls(rawEvent, pausedParts = getPausedToolCallParts(rawEvent)) {
	return pausedParts.map((part) => {
		const toolCallId = getNonEmptyString(part?.tool_call_id);
		return {
			toolName: getNonEmptyString(part?.tool_name) ?? "unknown",
			toolCallId,
			permissionScenario: readPermissionScenario(rawEvent?.permissions, toolCallId) ?? NO_PERMISSION_SCENARIO,
		};
	});
}

module.exports = {
	UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE,
	buildPausedToolCallDecisions,
	getPausedToolCallParts,
	readPermissionScenario,
	summarizePausedToolCalls,
};
