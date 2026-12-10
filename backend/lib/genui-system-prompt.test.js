const test = require("node:test");
const assert = require("node:assert/strict");

const { getGenuiSummarySystemPrompt } = require("./genui-system-prompt");

test("summary prompt does not rule out a component its own examples use", () => {
	const prompt = getGenuiSummarySystemPrompt();

	assert.equal(prompt.includes('"type":"ProgressTracker"'), true, "the base examples use ProgressTracker");
	assert.equal(
		/ProgressTracker[^\n]*not available/iu.test(prompt),
		false,
		"summary mode must not call a catalog component unavailable",
	);
});
