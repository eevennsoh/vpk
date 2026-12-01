import assert from "node:assert/strict";
import test from "node:test";
import { applyMerchantJourneyToBoard } from "./merchant-journey.ts";
import type { JiraKanbanColumnData } from "../../../blocks/jira-kanban/index.tsx";

function board(): JiraKanbanColumnData[] {
	return [
		{ title: "To do", count: 0, cards: [] },
		{ title: "In progress", count: 1, cards: [{ code: "PAY-999", title: "Onboarding", tags: [], priority: "medium" }] },
		{ title: "In review", count: 0, cards: [] },
		{ title: "Done", count: 0, cards: [] },
	];
}

function journeyCard(columns: readonly JiraKanbanColumnData[]) {
	const column = columns.find((item) => item.cards.some((card) => card.code === "PAY-999"));
	return { column: column?.title, card: column?.cards.find((item) => item.code === "PAY-999") };
}

test("a merged PR finishes the card in Done with Claude Complete, never In review", () => {
	const { column, card } = journeyCard(applyMerchantJourneyToBoard(board(), "merged", "journey-session"));
	assert.equal(column, "Done");
	assert.equal(card?.status, "Done");
	assert.equal(card?.pullRequestStatus, "merged");
	const session = card?.agentActivities?.find((activity) => activity.id === "journey-session");
	assert.equal(session?.state, "completed");
});

test("the Done step flies the card from In progress still Working, then completes it in Done", () => {
	const passed = applyMerchantJourneyToBoard(board(), "passed", "journey-session");
	assert.equal(journeyCard(passed).column, "In progress");
	const flying = journeyCard(applyMerchantJourneyToBoard(passed, "merged", "journey-session", true));
	assert.equal(flying.column, "Done");
	assert.equal(flying.card?.agentActivities?.find((activity) => activity.id === "journey-session")?.state, "working");
	assert.equal(flying.card?.agentDoneRuns, undefined);
	const landed = journeyCard(applyMerchantJourneyToBoard(passed, "merged", "journey-session"));
	assert.equal(landed.column, "Done");
	assert.equal(landed.card?.agentActivities?.find((activity) => activity.id === "journey-session")?.label, "Complete");
});
