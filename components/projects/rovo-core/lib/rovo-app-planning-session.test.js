const test = require("node:test");
const assert = require("node:assert/strict");
const { loadRovoCoreModule } = require("../test-utils/load-rovo-core-module.cjs");

const {
	getRovoAppPlanningArtifactsSinceBaseline,
	getLatestRovoAppAssistantMessageId,
} = loadRovoCoreModule("lib/rovo-app-planning-session.ts");

function createTextMessage(id, role, text) {
	return {
		id,
		role,
		parts: [{ type: "text", text, state: "done" }],
	};
}

function createPlanMessage(id, title = "Planner") {
	return {
		id,
		role: "assistant",
		parts: [
			{
				type: "data-widget-data",
				data: {
					type: "plan",
					payload: {
						title,
						tasks: [{ id: "task-1", label: "Do work", blockedBy: [] }],
					},
				},
			},
		],
	};
}

function createQuestionMessage(id) {
	return {
		id,
		role: "assistant",
		parts: [
			{
				type: "data-widget-data",
				data: {
					type: "question-card",
					payload: {
						type: "question-card",
						title: "Clarify",
						questions: [
							{
								id: "scope",
								label: "Scope",
								required: true,
								kind: "single-select",
								options: [{ id: "small", label: "Small" }],
							},
						],
					},
				},
			},
		],
	};
}

test("getLatestRovoAppAssistantMessageId returns the latest assistant id", () => {
	assert.equal(
		getLatestRovoAppAssistantMessageId([
			createTextMessage("user-1", "user", "hello"),
			createTextMessage("assistant-1", "assistant", "hi"),
			createTextMessage("assistant-2", "assistant", "latest"),
		]),
		"assistant-2",
	);
});

test("planning artifacts ignore older plan cards before the baseline assistant message", () => {
	const result = getRovoAppPlanningArtifactsSinceBaseline(
		[
			createTextMessage("user-1", "user", "build something"),
			createPlanMessage("assistant-old-plan"),
			createTextMessage("user-2", "user", "change the title"),
			createTextMessage("assistant-latest-text", "assistant", "I will revise it."),
		],
		"assistant-old-plan",
	);

	assert.equal(result.hasGeneratedPlan, false);
	assert.equal(result.isAwaitingClarificationAnswers, false);
	assert.equal(result.latestAssistantMessage?.id, "assistant-latest-text");
});

test("planning artifacts detect a new plan card after the baseline assistant message", () => {
	const result = getRovoAppPlanningArtifactsSinceBaseline(
		[
			createTextMessage("user-1", "user", "build something"),
			createPlanMessage("assistant-old-plan"),
			createTextMessage("user-2", "user", "change the title"),
			createPlanMessage("assistant-new-plan", "Revised planner"),
		],
		"assistant-old-plan",
	);

	assert.equal(result.hasGeneratedPlan, true);
	assert.equal(result.isAwaitingClarificationAnswers, false);
	assert.equal(result.latestAssistantMessage?.id, "assistant-new-plan");
});

test("a prose plan with no task list counts as a generated plan", () => {
	const result = getRovoAppPlanningArtifactsSinceBaseline(
		[
			createTextMessage("user-1", "user", "build a dashboard"),
			{
				id: "assistant-prose-plan",
				role: "assistant",
				parts: [
					{
						type: "data-widget-data",
						data: {
							type: "plan",
							payload: {
								title: "Sprint Delivery Dashboard",
								markdown: "## Steps\n1. Build the board\n2. Add the chart",
								tasks: [],
							},
						},
					},
				],
			},
		],
		null,
	);

	assert.equal(result.hasGeneratedPlan, true);
});

test("an empty plan widget is not a generated plan", () => {
	const result = getRovoAppPlanningArtifactsSinceBaseline(
		[
			{
				id: "assistant-empty-plan",
				role: "assistant",
				parts: [
					{
						type: "data-widget-data",
						data: { type: "plan", payload: { title: "Plan", tasks: [] } },
					},
				],
			},
		],
		null,
	);

	assert.equal(result.hasGeneratedPlan, false);
});

test("planning artifacts detect a new clarification card after the baseline assistant message", () => {
	const result = getRovoAppPlanningArtifactsSinceBaseline(
		[
			createTextMessage("user-1", "user", "build something"),
			createPlanMessage("assistant-old-plan"),
			createTextMessage("user-2", "user", "change the title"),
			createQuestionMessage("assistant-clarify"),
		],
		"assistant-old-plan",
	);

	assert.equal(result.hasGeneratedPlan, false);
	assert.equal(result.isAwaitingClarificationAnswers, true);
	assert.equal(result.latestAssistantMessage?.id, "assistant-clarify");
});
