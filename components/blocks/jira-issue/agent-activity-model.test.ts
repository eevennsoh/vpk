import assert from "node:assert/strict";
import test from "node:test";

import { groupJiraIssueAgentActivityRows, resolveRelatedJiraIssueAgentActivityMode, summarizeJiraIssueAgentActivities } from "./agent-activity-model.ts";

test("board transfers track session identity across every lifecycle state", () => {
	const id = "review-session";
	for (const state of ["working", "awaiting-input", "ready-for-review", "completed"] as const) {
		const [row] = groupJiraIssueAgentActivityRows([{ id, state }], "merged", true);
		assert.equal(row.key, id);
	}
	const [replacement] = groupJiraIssueAgentActivityRows([{ id: "another-session", state: "working" }], "merged", true);
	assert.notEqual(replacement.key, id);
});

test("single working agent uses the direct Working label", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([{ state: "working" }]),
		{
			activityCount: 1,
			featuredActivityIndex: 0,
			label: "Working",
			priorityCount: 1,
			priorityState: "working",
		},
	);
});

test("multiple working agents use the direct Working label", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([
			{ state: "working" },
			{ state: "working" },
		]),
		{
			activityCount: 2,
			featuredActivityIndex: null,
			label: "Working",
			priorityCount: 2,
			priorityState: "working",
		},
	);
});

test("one agent needing input takes priority over every working agent", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([
			{ state: "working" },
			{ state: "working" },
			{ state: "awaiting-input" },
			{ state: "working" },
			{ state: "working" },
		]),
		{
			activityCount: 5,
			featuredActivityIndex: 2,
			label: "Needs input",
			priorityCount: 1,
			priorityState: "awaiting-input",
		},
	);
});

test("multiple agents needing input use the direct Needs input label", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([
			{ state: "awaiting-input" },
			{ state: "working" },
			{ state: "awaiting-input" },
		]),
		{
			activityCount: 3,
			featuredActivityIndex: null,
			label: "Needs input",
			priorityCount: 2,
			priorityState: "awaiting-input",
		},
	);
});

test("output waiting on review outranks work but yields to a question", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([{ state: "working" }, { state: "ready-for-review" }]),
		{
			activityCount: 2,
			featuredActivityIndex: 1,
			label: "Ready for review",
			priorityCount: 1,
			priorityState: "ready-for-review",
		},
	);
	const blocked = summarizeJiraIssueAgentActivities([{ state: "ready-for-review" }, { state: "awaiting-input" }]);
	assert.equal(blocked.label, "Needs input");
	assert.equal(blocked.priorityState, "awaiting-input");
	assert.equal(blocked.featuredActivityIndex, 1);
});

test("merged layout keeps every active agent in one prioritized row", () => {
	assert.deepEqual(
		groupJiraIssueAgentActivityRows(
			[
				{ id: "service-impact-agent", state: "working" },
				{ id: "dependency-mapper", state: "working" },
			],
			"merged",
		),
		[
			{
				activities: [
					{ id: "service-impact-agent", state: "working" },
					{ id: "dependency-mapper", state: "working" },
				],
				key: "merged",
			},
		],
	);
});

test("teammate changes do not change the owner's row identity", () => {
	const mine = { id: "mine", state: "working", role: "owner" } as const;
	const teammate = { id: "team", state: "awaiting-input", role: "viewer" } as const;
	assert.equal(groupJiraIssueAgentActivityRows([mine], "merged", true)[0].key, "mine");
	const row = groupJiraIssueAgentActivityRows([mine, teammate], "merged", true)[0];
	assert.equal(row.key, "mine");
	assert.equal(row.activities.length, 2);
});

test("split layout gives every active agent its own row keyed by agent id", () => {
	assert.deepEqual(
		groupJiraIssueAgentActivityRows(
			[
				{ id: "service-impact-agent", state: "awaiting-input" },
				{ id: "dependency-mapper", state: "working" },
			],
			"split",
		),
		[
			{ activities: [{ id: "service-impact-agent", state: "awaiting-input" }], key: "service-impact-agent" },
			{ activities: [{ id: "dependency-mapper", state: "working" }], key: "dependency-mapper" },
		],
	);
});

test("completed agents never join an active chin row", () => {
	const activities = [
		{ id: "service-impact-agent", state: "completed" },
		{ id: "dependency-mapper", state: "working" },
	] as const;

	assert.deepEqual(
		groupJiraIssueAgentActivityRows(activities, "split"),
		[{ activities: [{ id: "dependency-mapper", state: "working" }], key: "dependency-mapper" }],
	);
	assert.deepEqual(
		groupJiraIssueAgentActivityRows(activities, "merged"),
		[{ activities: [{ id: "dependency-mapper", state: "working" }], key: "merged" }],
	);
});

test("completed-only activities share one flyout row when merged and keep a row per agent when split", () => {
	const activities = [
		{ id: "service-impact-agent", state: "completed" },
		{ id: "dependency-mapper", state: "completed" },
	] as const;

	assert.deepEqual(
		groupJiraIssueAgentActivityRows(activities, "merged"),
		[
			{
				activities: [
					{ id: "service-impact-agent", state: "completed" },
					{ id: "dependency-mapper", state: "completed" },
				],
				key: "merged",
			},
		],
	);
	assert.deepEqual(
		groupJiraIssueAgentActivityRows(activities, "split"),
		[
			{ activities: [{ id: "service-impact-agent", state: "completed" }], key: "service-impact-agent" },
			{ activities: [{ id: "dependency-mapper", state: "completed" }], key: "dependency-mapper" },
		],
	);
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([{ state: "completed" }]),
		{
			activityCount: 1,
			featuredActivityIndex: 0,
			label: "Complete",
			priorityCount: 1,
			priorityState: "working",
		},
	);
});

test("a merged finished row reports a failure even when a success comes first", () => {
	assert.deepEqual(
		summarizeJiraIssueAgentActivities([
			{ state: "completed", label: "Complete" },
			{ state: "completed", label: "Failed" },
		]),
		{
			activityCount: 2,
			featuredActivityIndex: 1,
			label: "Failed",
			priorityCount: 2,
			priorityState: "working",
		},
	);
});

test("related detached sessions keep working mode so the grey backdrop stays", () => {
	assert.equal(resolveRelatedJiraIssueAgentActivityMode("none", true), "working");
	assert.equal(resolveRelatedJiraIssueAgentActivityMode(undefined, true), "working");
	assert.equal(resolveRelatedJiraIssueAgentActivityMode("none", false), "none");
	assert.equal(resolveRelatedJiraIssueAgentActivityMode(undefined, false), undefined);
	assert.equal(resolveRelatedJiraIssueAgentActivityMode("working", true), "working");
	assert.equal(resolveRelatedJiraIssueAgentActivityMode("awaiting-input", true), "awaiting-input");
	assert.equal(resolveRelatedJiraIssueAgentActivityMode("completed", true), "completed");
});
