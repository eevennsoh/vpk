"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { buildToolApproval, getToolApprovalParts } = require("./rovo-tool-approval-policy");
const { buildPausedRovoResumeDecisions } = require("./rovo-paused-continuation");

test("every explicit scenario value gates its call, including an opaque literal 'none'", () => {
	const values = ["prompt", "future-scenario", "none", {}, [], false, 0, null, "", "   ", undefined];
	const parts = values.map((_, index) => ({ tool_call_id: String(index) }));
	parts.push({ tool_call_id: "constructor" });
	const permissions = Object.fromEntries(values.map((value, index) => [String(index), value]));
	assert.deepEqual(getToolApprovalParts({ parts, permissions }), parts.slice(0, 7));
	assert.deepEqual(getToolApprovalParts({ parts }), []);
});

test("only bounded, redacted previews and opaque scenario labels reach the approval card", () => {
	const key = "ghp_" + "X".repeat(36);
	const input = { file_path: "/tmp/" + key, command: "read " + key + " " + "x".repeat(300), content: "private file contents" };
	const fields = ["input", "arguments", "params", "payload", "args"];
	const parts = fields.map((field) => ({ tool_name: "tool", tool_call_id: field, [field]: JSON.stringify(input) }));
	const permissions = Object.fromEntries(fields.map((field) => [field, { private: key }]));
	const payload = buildToolApproval({ parts, permissions }, parts, "thread");
	for (const item of payload.items) {
		assert.equal(item.targetPath, "/tmp/[REDACTED: GitHub PAT]");
		assert.ok(item.commandPreview.startsWith("read [REDACTED: GitHub PAT]"));
		assert.ok(item.commandPreview.length <= 256);
		assert.equal(item.permissionScenario, "(object)");
		assert.equal(item.riskLevel, undefined);
	}
	assert.ok(!JSON.stringify(payload).includes(key));
	assert.ok(!JSON.stringify(payload).includes(input.content));
});

test("resume covers the registered batch, with explicit denial, default denial and missing decisions", () => {
	const record = {
		kind: "tool-approval", toolCallId: "allow",
		batch: ["allow", "deny", "default", "missing", "ungated"].map((toolCallId) => ({
			toolCallId, needsApproval: toolCallId !== "ungated",
		})),
	};
	const decisions = buildPausedRovoResumeDecisions({
		pausedToolCallRecord: record,
		toolApprovalSubmission: { approvalId: "allow", decisions: [
			{ toolCallId: "deny", approved: false, denyMessage: "Please skip." },
			{ toolCallId: "default", approved: false },
			{ toolCallId: "allow", approved: true },
			{ toolCallId: "ungated", approved: false },
			{ toolCallId: "injected", approved: true },
		] },
	});
	assert.deepEqual(decisions, [
		{ tool_call_id: "allow", deny_message: null },
		{ tool_call_id: "deny", deny_message: "Please skip." },
		{ tool_call_id: "default", deny_message: "The user denied this tool call." },
		{ tool_call_id: "missing", deny_message: "Tool call denied because no approval decision was provided." },
		{ tool_call_id: "ungated", deny_message: null },
	]);
	assert.deepEqual(buildPausedRovoResumeDecisions({
		pausedToolCallRecord: record, hasPausedApprovalToolCall: true, approvalSubmission: { decision: "auto-accept" },
	}), []);
});
