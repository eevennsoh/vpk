import assert from "node:assert/strict";
import { test } from "node:test";

import type { JiraActivityEntry, JiraActivityEventEntry } from "@/components/blocks/jira-activity";
import { groupProjectButterUpdates } from "./activity-feed-model.ts";

const actor = { id: "dev", name: "Dev Rana", kind: "person" } as const;
const event = (id: string, icon: JiraActivityEventEntry["icon"]): JiraActivityEventEntry => ({ id, kind: "event", actor, timestamp: "", icon, segments: [{ type: "text", text: id }] });
const labels = (entry: JiraActivityEventEntry) => entry.icon === "status" ? ["Status"] : [];

test("a status change, the creation and the approvals that follow it share one disclosure", () => {
	const entries: JiraActivityEntry[] = [event("history-0", "status"), event("created", "created"), event("approval-a", "status"), event("approval-b", "status")];
	const { entries: rows, groups } = groupProjectButterUpdates(entries, labels);
	assert.deepEqual(rows.map((row) => row.id), ["updates-history-0"]);
	assert.deepEqual(groups.get("updates-history-0")?.map((entry) => entry.id), ["history-0", "created", "approval-a", "approval-b"]);
	assert.deepEqual(rows[0].kind === "event" ? rows[0].segments : null, [{ type: "text", text: "Created this work item and 3 updates: changed status." }]);
});

test("a creation with only one adjacent update keeps both rows", () => {
	const { entries: rows, groups } = groupProjectButterUpdates([event("edit", "status"), event("created", "created")], labels);
	assert.deepEqual(rows.map((row) => row.id), ["edit", "created"]);
	assert.equal(groups.size, 0);
});

test("a comment breaks the sequence, and a lone creation keeps its own row", () => {
	const comment: JiraActivityEntry = { id: "comment", kind: "comment", actor, timestamp: "", body: [{ type: "text", text: "hi" }] };
	const { entries: rows, groups } = groupProjectButterUpdates([event("a", "status"), event("b", "status"), comment, event("created", "created")], labels);
	assert.deepEqual(rows.map((row) => row.id), ["updates-a", "comment", "created"]);
	assert.equal(groups.size, 1);
});
