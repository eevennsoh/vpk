const assert = require("node:assert/strict");
const { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { renderCursorRule, syncCursorRules } = require("./generate-cursor-rules.js");

const SCOPED_RULE = `---
description: UI gotchas
paths:
  - "components/**/*.tsx"
  - "app/**/*.tsx"
---

# UI Gotchas

- No double borders on overlays.
`;

test("a scoped rule becomes an auto-attached Cursor rule with the same globs", () => {
	const rendered = renderCursorRule(SCOPED_RULE, "gotchas-ui.md");
	assert.match(rendered, /^---\ndescription: UI gotchas\nglobs: components\/\*\*\/\*\.tsx, app\/\*\*\/\*\.tsx\nalwaysApply: false\n---\n/u);
	assert.match(rendered, /Generated from \.agents\/rules\/gotchas-ui\.md/u);
	assert.match(rendered, /# UI Gotchas\n\n- No double borders on overlays\.\n$/u);
});

test("an unscoped rule is always applied in Cursor too", () => {
	const rendered = renderCursorRule("---\ndescription: Tokens\n---\n\n# Tokens\n", "token-priority.md");
	assert.match(rendered, /^---\ndescription: Tokens\nalwaysApply: true\n---\n/u);
});

test("relative Markdown links resolve to the canonical target from the deeper mirror", () => {
	const codeExamples = [
		"`[Example](../docs/playbook.md#inline)`",
		"``[Example](../docs/playbook.md#double) with `backticks` ``",
		"```md\n[Example](../docs/playbook.md#fenced)\n```",
		"~~~md\n[Example](../docs/playbook.md#tilde)\n~~~",
	];
	const source = `${SCOPED_RULE}
[Guide](../docs/playbook.md#read-this "Read this")
[Sibling](./testing.md)
[Spaced](<../docs/my playbook.md#read-this> "Spaced path")
[Reference][guide]
[guide]: ../docs/playbook.md#reference "Guide title"
[spaced]: <../docs/my playbook.md#reference> "Spaced reference"
[Section](#local-section)
[External](https://example.com/docs#section)
[Email](mailto:owner@example.com)
[Root](/docs/guide)
[Protocol relative](//example.com/docs)
${codeExamples.join("\n\n")}
`;
	const rendered = renderCursorRule(source, "gotchas-ui.md");
	assert.match(rendered, /\[Guide\]\(\.\.\/\.\.\/docs\/playbook\.md#read-this "Read this"\)/u);
	assert.match(rendered, /\[Sibling\]\(\.\.\/testing\.md\)/u);
	assert.match(rendered, /\[Spaced\]\(<\.\.\/\.\.\/docs\/my playbook\.md#read-this> "Spaced path"\)/u);
	assert.match(rendered, /^\[guide\]: \.\.\/\.\.\/docs\/playbook\.md#reference "Guide title"$/mu);
	assert.match(rendered, /^\[spaced\]: <\.\.\/\.\.\/docs\/my playbook\.md#reference> "Spaced reference"$/mu);
	for (const unchanged of [
		...codeExamples,
		"[Reference][guide]",
		"[Section](#local-section)",
		"[External](https://example.com/docs#section)",
		"[Email](mailto:owner@example.com)",
		"[Root](/docs/guide)",
		"[Protocol relative](//example.com/docs)",
	]) assert.equal(rendered.includes(unchanged), true, unchanged);
});

test("every local mirror link reaches its canonical target independently of generated text", () => {
	const rulesDir = path.join(__dirname, "..", ".agents", "rules");
	for (const fileName of readdirSync(rulesDir).filter((name) => name.endsWith(".md"))) {
		const source = readFileSync(path.join(rulesDir, fileName), "utf8");
		const mirror = readFileSync(path.join(rulesDir, "cursor", fileName.replace(/\.md$/u, ".mdc")), "utf8");
		const links = (text) => [...text.matchAll(/\[[^\]\n]+\]\(([^\s)]+)\)/gu)].map((match) => match[1]);
		assert.equal(links(mirror).length, links(source).length, fileName);
		for (const [index, destination] of links(source).entries()) {
			const mirrorDestination = links(mirror)[index];
			if (/^(?:[a-z][a-z\d+.-]*:|\/|#|\?)/iu.test(destination)) {
				assert.equal(mirrorDestination, destination, fileName);
				continue;
			}
			const [target, fragment] = destination.split("#");
			const [mirrorTarget, mirrorFragment] = mirrorDestination.split("#");
			const canonicalPath = path.resolve(rulesDir, target);
			assert.equal(existsSync(canonicalPath), true, `${fileName}: ${destination}`);
			assert.equal(path.resolve(rulesDir, "cursor", mirrorTarget), canonicalPath, `${fileName}: ${destination}`);
			assert.equal(mirrorFragment, fragment, `${fileName}: ${destination}`);
		}
	}
});

test("check mode reports drift and stale mirrors without writing", () => {
	const root = mkdtempSync(path.join(os.tmpdir(), "cursor-rules-"));
	try {
		const rulesDir = path.join(root, "rules");
		const cursorDir = path.join(rulesDir, "cursor");
		mkdirSync(cursorDir, { recursive: true });
		writeFileSync(path.join(rulesDir, "gotchas-ui.md"), SCOPED_RULE);
		writeFileSync(path.join(cursorDir, "retired.mdc"), "old");
		assert.deepEqual(syncCursorRules({ cursorDir, rulesDir, write: false }), { drift: ["gotchas-ui.mdc"], stale: ["retired.mdc"] });
		assert.deepEqual(readdirSync(cursorDir), ["retired.mdc"]);
		assert.equal(readFileSync(path.join(cursorDir, "retired.mdc"), "utf8"), "old");
		syncCursorRules({ cursorDir, rulesDir });
		assert.deepEqual(syncCursorRules({ cursorDir, rulesDir }), { drift: [], stale: [] });
		assert.deepEqual(syncCursorRules({ cursorDir, rulesDir, write: false }), { drift: [], stale: [] });
		assert.equal(readFileSync(path.join(cursorDir, "gotchas-ui.mdc"), "utf8"), renderCursorRule(SCOPED_RULE, "gotchas-ui.md"));
	} finally {
		rmSync(root, { force: true, recursive: true });
	}
});

test("the committed Cursor mirrors match every canonical rule", () => {
	assert.deepEqual(syncCursorRules({ write: false }), { drift: [], stale: [] });
});
