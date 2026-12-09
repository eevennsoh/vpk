const assert = require("node:assert/strict");
const test = require("node:test");

const {
	WORK_ITEM_REPORT_REQUEST_START,
	buildWorkItemReportRequestContext,
	extractWorkItemReportTitle,
	isWorkItemReportIntent,
	resolveWorkItemReportRequest,
} = require("./work-item-report-intent");

const ACTIVE_CONTEXT = [
	"[Active Jira Work Item Context]",
	"Key: RFP-101",
	"Title: Qualify inbound Acme Mobility RFP",
	"Description: Qualify the opportunity and prepare the response package.",
	"Status: RFP Intake",
	"Priority: High",
	"Assignee: Maya Chen (Proposal manager)",
	"Reporter: Jordan Lee (Account executive)",
	"[End Active Jira Work Item Context]",
].join("\n");

test("detects clear work-item HTML artifact generation requests", () => {
	const positivePrompts = [
		"generate a report",
		"create a report for this work item",
		"make an HTML report",
		"summarize this ticket as a report",
		"write a report for the current Jira issue",
		"create an offline HTML one-pager for this work item",
		"draft a brief for the current ticket",
		"turn this Jira issue into a memo",
		"build a self-contained HTML document from this",
		"render an HTML artifact for the open work item",
	];

	for (const prompt of positivePrompts) {
		assert.equal(isWorkItemReportIntent(prompt), true, prompt);
	}
});

test("avoids ordinary questions, field references, and non-artifact requests", () => {
	const negativePrompts = [
		"who reported this issue?",
		"what does the reported by field mean?",
		"show me the reporter for this work item",
		"is there a report attached to the ticket?",
		"how many reports did sales file last week?",
		"how do I create a report for this work item?",
		"how do I create a one-pager for this work item?",
		"create a Jira ticket for this work",
		"summarize this ticket in chat",
	];

	for (const prompt of negativePrompts) {
		assert.equal(isWorkItemReportIntent(prompt), false, prompt);
	}
});

test("extracts the report artifact title from the active Work Item context", () => {
	assert.equal(
		extractWorkItemReportTitle(ACTIVE_CONTEXT),
		"Qualify inbound Acme Mobility RFP",
	);
});

test("builds the routing block for a self-contained HTML artifact", () => {
	const contextBlock = buildWorkItemReportRequestContext({
		contextDescription: ACTIVE_CONTEXT,
		promptText: "create an offline HTML one-pager for this work item",
	});

	assert.match(contextBlock, new RegExp(`^\\${WORK_ITEM_REPORT_REQUEST_START}`));
	assert.match(contextBlock, /one offline self-contained HTML file/);
	assert.equal(
		buildWorkItemReportRequestContext({
			contextDescription: ACTIVE_CONTEXT,
			promptText: "who reported this?",
		}),
		null,
	);
});

test("resolves artifact routing only when context is available", () => {
	assert.deepEqual(
		resolveWorkItemReportRequest({
			contextDescription: ACTIVE_CONTEXT,
			promptText: "generate an offline HTML brief for this work item",
		}),
		{
			artifactBackendPreference: "ai-gateway",
			contextBlock: buildWorkItemReportRequestContext({
				contextDescription: ACTIVE_CONTEXT,
				promptText: "generate an offline HTML brief for this work item",
			}),
			hasContext: true,
			isIntent: true,
			shouldCreateArtifact: true,
			title: "Qualify inbound Acme Mobility RFP",
		},
	);

	const missingContext = resolveWorkItemReportRequest({
		contextDescription: "",
		promptText: "generate a report for this work item",
	});
	assert.equal(missingContext.isIntent, true);
	assert.equal(missingContext.hasContext, false);
	assert.equal(missingContext.artifactBackendPreference, null);
	assert.equal(missingContext.shouldCreateArtifact, false);
	assert.match(missingContext.contextBlock, /no active Work Item context/i);
});
