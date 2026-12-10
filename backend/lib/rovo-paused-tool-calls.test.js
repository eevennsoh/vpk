"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
	UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE,
	buildPausedToolCallDecisions,
	getPausedToolCallParts,
	needsToolApproval,
	summarizePausedToolCalls,
} = require("./rovo-paused-tool-calls");

test("needsToolApproval asks for ASK and unknown tags, not for ALLOWED, DENIED or untagged calls", () => {
	const permissions = { ask: "ASK", lower: "ask", unknown: "future", shape: { a: 1 }, allowed: "ALLOWED", denied: " denied ", empty: "" };
	const asked = Object.keys(permissions).filter((toolCallId) => needsToolApproval(permissions, toolCallId));
	assert.deepEqual(asked, ["ask", "lower", "unknown", "shape"]);
	assert.equal(needsToolApproval(permissions, "untagged"), false);
	assert.equal(needsToolApproval(undefined, "ask"), false);
	assert.equal(needsToolApproval(permissions, "toString"), false);
});

test("buildPausedToolCallDecisions approves by default and denies with the given message", () => {
	const parts = [
		{ tool_call_id: " tool-1 " },
		{ tool_call_id: "" },
		{},
		{ tool_call_id: "tool-2" },
	];

	assert.deepEqual(buildPausedToolCallDecisions(parts), [
		{ tool_call_id: "tool-1", deny_message: null },
		{ tool_call_id: "tool-2", deny_message: null },
	]);
	assert.deepEqual(
		buildPausedToolCallDecisions(parts, UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE),
		[
			{ tool_call_id: "tool-1", deny_message: UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE },
			{ tool_call_id: "tool-2", deny_message: UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE },
		],
	);
	assert.deepEqual(buildPausedToolCallDecisions(null), []);
	assert.equal(typeof UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE, "string");
	assert.notEqual(UNHANDLED_PAUSED_TOOL_CALL_DENY_MESSAGE.trim(), "");
});

test("getPausedToolCallParts normalizes missing paused event parts", () => {
	assert.deepEqual(getPausedToolCallParts(null), []);
	assert.deepEqual(getPausedToolCallParts({ parts: "bad" }), []);
});

test("summarizePausedToolCalls reports names, ids and scenarios without arguments", () => {
	const summary = summarizePausedToolCalls({
		parts: [
			{ tool_name: "bash", tool_call_id: "tool-1", args: { command: "cat secret-file" } },
			{ tool_call_id: "tool-2" },
			{ tool_name: "create_file" },
			{ tool_name: "open_files", tool_call_id: "tool-4" },
			{ tool_name: "grep", tool_call_id: "tool-5" },
		],
		permissions: {
			"tool-1": " prompt ",
			"tool-4": ["cat secret-file"],
			"tool-5": "x".repeat(200),
		},
	});

	assert.deepEqual(summary, [
		{ toolName: "bash", toolCallId: "tool-1", permissionScenario: "prompt" },
		{ toolName: "unknown", toolCallId: "tool-2", permissionScenario: "none" },
		{ toolName: "create_file", toolCallId: null, permissionScenario: "none" },
		{ toolName: "open_files", toolCallId: "tool-4", permissionScenario: "(array)" },
		{ toolName: "grep", toolCallId: "tool-5", permissionScenario: `${"x".repeat(80)}…` },
	]);
	assert.equal(JSON.stringify(summary).includes("secret-file"), false);
});

test("summarizePausedToolCalls reports no scenario when the event has no permissions map", () => {
	assert.deepEqual(
		summarizePausedToolCalls({ parts: [{ tool_name: "bash", tool_call_id: "tool-1" }] }),
		[{ toolName: "bash", toolCallId: "tool-1", permissionScenario: "none" }],
	);
	assert.deepEqual(summarizePausedToolCalls(null), []);
});
