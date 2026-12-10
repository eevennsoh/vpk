"use strict";

const { getPausedToolCallParts, needsToolApproval, readPermissionScenario } = require("../lib/rovo-paused-tool-calls");
const { getReplayDeferredToolInput } = require("../lib/replay-deferred-tool");
const { redactSecrets } = require("../lib/secret-redaction");
const { getNonEmptyString } = require("../lib/shared-utils");

const MISSING_DECISION = "Tool call denied because no approval decision was provided.";

function getToolApprovalParts(rawEvent) {
	return getPausedToolCallParts(rawEvent).filter((part) =>
		needsToolApproval(rawEvent.permissions, getNonEmptyString(part?.tool_call_id))
	);
}

function preview(value) {
	const text = getNonEmptyString(value);
	return text ? redactSecrets(text).slice(0, 256) : undefined;
}

function buildToolApproval(rawEvent, gatedParts, threadId) {
	const items = gatedParts.map((part) => {
		const toolCallId = part.tool_call_id.trim();
		const toolName = getNonEmptyString(part.tool_name) || "unknown";
		const input = getReplayDeferredToolInput(part);
		const permissionScenario = readPermissionScenario(rawEvent.permissions, toolCallId);
		return {
			id: toolCallId,
			toolCallId,
			toolName,
			title: `Allow ${toolName.slice(0, 80)}?`,
			description: permissionScenario.toUpperCase() === "ASK"
				? "Rovo's tool permissions ask before this tool runs."
				: `Rovo requested permission to run this tool under the “${permissionScenario}” scenario.`,
			permissionScenario,
			targetPath: preview(input?.targetPath ?? input?.target_path ?? input?.path ?? input?.file_path ?? input?.filePath),
			commandPreview: preview(input?.commandPreview ?? input?.command_preview ?? input?.command ?? input?.cmd),
		};
	});
	return { approvalId: items[0].toolCallId, threadId: threadId || undefined, items };
}

function buildToolApprovalDecisions(record, submission) {
	const decisions = new Map(submission.decisions.map((decision) => [decision.toolCallId, decision]));
	return record.batch.map(({ toolCallId, needsApproval }) => {
		const decision = decisions.get(toolCallId);
		let denyMessage = null;
		if (needsApproval && decision?.approved !== true) {
			denyMessage = decision ? decision.denyMessage || "The user denied this tool call." : MISSING_DECISION;
		}
		return { tool_call_id: toolCallId, deny_message: denyMessage };
	});
}

module.exports = { buildToolApproval, buildToolApprovalDecisions, getToolApprovalParts, MISSING_DECISION };
