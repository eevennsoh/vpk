#!/usr/bin/env node

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const SKILL_ROOT = path.join(__dirname, "..");

async function loadEvals() {
	return import("./evals.mjs");
}

test("committed vpk-html evaluation corpus is complete and catalog claims are current", async () => {
	const { checkEvaluationSystem } = await loadEvals();
	const result = checkEvaluationSystem();

	assert.equal(result.ok, true, result.issues.join("\n"));
	assert.equal(result.evalCount, 3);
	assert.deepEqual(result.catalogCounts, {
		demos: 91,
		diagrams: 61,
	});
});

test("evaluation corpus rejects duplicate ids and incomplete reader jobs", async () => {
	const { validateEvalCorpus } = await loadEvals();
	const fixture = {
		version: 1,
		skill_name: "vpk-html",
		evals: [
			{
				id: 1,
				name: "first",
				category: "story-explainer",
				template: "story-kit",
				prompt: "/vpk-html Build the supplied story.",
				expected_output: "A single offline HTML brief.",
				files: [],
				viewport: { width: 1280, height: 800 },
				reader_job: { quick_read: "Decide whether to proceed." },
				expectations: ["The output is a single HTML file."],
				human_rubric: ["The decision is obvious."],
			},
			{
				id: 1,
				name: "second",
				category: "story-explainer",
				template: "story-kit",
				prompt: "/vpk-html Build another supplied story.",
				expected_output: "A single offline HTML brief.",
				files: [],
				viewport: { width: 1280, height: 800 },
				reader_job: {
					quick_read: "Decide whether to proceed.",
					deep_audit: "Verify the evidence.",
				},
				expectations: ["The output is a single HTML file."],
				human_rubric: ["The decision is obvious."],
			},
		],
	};

	const issues = validateEvalCorpus(fixture, { minimumEvalCount: 2 });
	assert.match(issues.join("\n"), /duplicate id 1/);
	assert.match(issues.join("\n"), /reader_job\.deep_audit/);
});

test("every scenario uses the story kit, and only as a story-explainer", async () => {
	const { validateEvalCorpus, STORY_KIT } = await loadEvals();
	const scenario = (id, category) => ({
		id,
		name: `s${id}`,
		category,
		template: STORY_KIT,
		prompt: "/vpk-html Build a two-column story explainer from the supplied notes.",
		expected_output: "A single offline HTML story explainer.",
		files: [],
		viewport: { width: 1440, height: 900 },
		reader_job: { quick_read: "Follow the story.", deep_audit: "Check the figure." },
		expectations: ["The output is a single HTML file."],
		human_rubric: ["The figure matches the reference."],
	});
	const template = { ...scenario(3, "story-explainer"), template: "one-pager.html" };
	const issues = validateEvalCorpus({ version: 1, skill_name: "vpk-html", evals: [scenario(1, "story-explainer"), scenario(2, "brief"), template] }, { minimumEvalCount: 3 }).join("\n");
	assert.doesNotMatch(issues, /evals\[0\]\.template/);
	assert.match(issues, /evals\[1\]\.template "story-kit" is only for category "story-explainer"/);
	assert.match(issues, /evals\[2\]\.template must be "story-kit"/);
});

test("catalog documentation check reports stale generated counts", async () => {
	const { validateCatalogSnapshot } = await loadEvals();
	const documents = {
		"README.md": "<!-- vpk-html-catalog-counts: diagrams=39 demos=77 -->",
		"llms.txt": "# vpk-html-catalog-counts: diagrams=39 demos=77",
	};
	const counts = { diagrams: 61, demos: 111 };

	const issues = validateCatalogSnapshot(documents, counts);
	assert.equal(issues.length, 2);
	assert.match(issues[0], /README\.md/);
	assert.match(issues.join("\n"), /expected diagrams=61 demos=111/);
});

test("catalog documentation check catches stale prose even when its snapshot is current", async () => {
	const { validateCatalogClaims } = await loadEvals();
	const documents = {
		"README.md": [
			"<!-- vpk-html-catalog-counts: diagrams=61 demos=111 -->",
			"- **39 SVG diagram/chart primitives**",
			"- **111 HTML demos**",
		].join("\n"),
	};

	const issues = validateCatalogClaims(documents, { diagrams: 61, demos: 111 });
	assert.equal(issues.length, 1);
	assert.match(issues[0], /README\.md: documented diagram count is 39; expected 61/);
});

test("build command exposes the vpk-html evaluation health check", () => {
	const buildSource = fs.readFileSync(path.join(__dirname, "build.mjs"), "utf8");
	const skillSource = fs.readFileSync(path.join(SKILL_ROOT, "SKILL.md"), "utf8");
	const evaluationSource = fs.readFileSync(path.join(SKILL_ROOT, "references", "evaluation.md"), "utf8");

	assert.match(buildSource, /--check-evals/);
	assert.match(skillSource, /references\/evaluation\.md/);
	assert.match(skillSource, /reader[’']s job/i);
	assert.match(evaluationSource, /If no compatible viewer is installed/);
	assert.match(evaluationSource, /review\.md/);
});

test("evaluation.md's run-every-suite glob reaches every test file under scripts/", () => {
	const evaluation = fs.readFileSync(path.join(SKILL_ROOT, "references", "evaluation.md"), "utf8");
	const command = evaluation.match(/^node --test "(\.agents\/skills\/vpk-html\/scripts\/[^"]+)"$/m);
	assert.ok(command, "evaluation.md gives a quoted node --test glob");
	const repoRoot = path.join(SKILL_ROOT, "..", "..", "..");
	const matched = new Set(fs.globSync(command[1], { cwd: repoRoot }).map(file => path.resolve(repoRoot, file)));
	const onDisk = [];
	const walk = dir => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			if (entry.name === "node_modules") continue;
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (/\.test\.m?js$/.test(entry.name)) onDisk.push(full);
		}
	};
	walk(path.join(SKILL_ROOT, "scripts"));
	assert.ok(onDisk.length > 20, `found the nested suites (${onDisk.length})`);
	const missed = onDisk.filter(file => !matched.has(file)).map(file => path.relative(SKILL_ROOT, file));
	assert.deepEqual(missed, [], `the glob misses ${missed.length} suites`);
});
