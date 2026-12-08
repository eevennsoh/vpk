const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const esbuild = require("esbuild");
const { loadCjsModuleFromText } = require(process.cwd() + "/scripts/lib/esbuild-cjs-loader.js");

async function loadData() {
	const result = await esbuild.build({
		stdin: {
			contents: `
				export * from "./components/projects/butter-v1/data/gallery-work-item-sessions";
				export { BUTTER_WORK_ITEM_SESSIONS as BUTTER_MOTION_WORK_ITEM_SESSIONS } from "./components/projects/butter-motion/data/gallery-work-item-sessions";
				export { matchingAgentSessions, sessionChoiceTitle } from "./components/blocks/agent-assignment/components/session-choice-items";
			`,
			loader: "ts",
			resolveDir: process.cwd(),
			sourcefile: "butter-gallery-sessions-harness.ts",
		},
		bundle: true,
		format: "cjs",
		jsx: "automatic",
		loader: { ".css": "empty", ".svg": "empty" },
		platform: "node",
		tsconfig: path.join(process.cwd(), "tsconfig.json"),
		write: false,
	});
	return loadCjsModuleFromText(result.outputFiles[0].text, "butter-gallery-sessions-harness.cjs");
}

test("the duplicative sessions gallery offers several Claude sessions, or exactly one", async () => {
	const { BUTTER_GALLERY_SESSIONS, BUTTER_GALLERY_SINGLE_SESSIONS, matchingAgentSessions, sessionChoiceTitle } = await loadData();
	const continuable = (sessions) => matchingAgentSessions({ id: "claude", name: "Claude" }, sessions, { includeCompleted: true });
	const multiple = continuable(BUTTER_GALLERY_SESSIONS);
	assert.ok(multiple.length > 1, "multiple: the menu asks which session");
	const single = continuable(BUTTER_GALLERY_SINGLE_SESSIONS);
	assert.deepEqual(single.map(({ id }) => id), [multiple[0].id], "single: only the newest session remains");
	assert.equal(sessionChoiceTitle(single[0]), "Summarize onboarding feedback", "single: the menu names that session");
});

test("both Work item galleries seed the same public Cursor review and follow-up", async () => {
	const { BUTTER_WORK_ITEM_SESSIONS, BUTTER_MOTION_WORK_ITEM_SESSIONS } = await loadData();
	const v1Review = BUTTER_WORK_ITEM_SESSIONS.find(({ id }) => id === "butter-cursor-forecast");
	const motionReview = BUTTER_MOTION_WORK_ITEM_SESSIONS.find(({ id }) => id === "butter-cursor-forecast");
	assert.ok(v1Review && motionReview);
	assert.equal(motionReview.message, v1Review.message);
	assert.deepEqual(motionReview.activityReplies, v1Review.activityReplies);
});
