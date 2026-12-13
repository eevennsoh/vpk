const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { act } = require("react");

const { renderComponent } = require("../../../../scripts/lib/render-component.js");

const CLAUDE_AGENT = { id: "claude", name: "Claude", byline: "Coding agent" };

async function settleEditor() {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
}

test("mounting with an existing agent mention clears data-empty and keeps placeholder text non-editable", async () => {
	const saved = [];
	const view = await renderComponent({
		entry: "components/blocks/jira-work-item/project-butter/project-butter-comment-editor.tsx",
		exportName: "ProjectButterCommentEditor",
		props: {
			agents: [CLAUDE_AGENT],
			focusRequest: 0,
			value: "@[subagent:claude] ",
			onSave: (body, plainText, mentionedAgentIds) => saved.push({ body, plainText, mentionedAgentIds }),
			onValueChange() {},
		},
	});
	await settleEditor();

	const textbox = view.getByRole("textbox", { name: "Comment editor" });
	const contentWrapper = textbox.closest(".rich-text-editor-content");
	assert.ok(contentWrapper, "expected .rich-text-editor-content wrapper");
	assert.equal(textbox.querySelector('[data-mention-category="subagent"]')?.textContent, "Claude");
	assert.equal(contentWrapper.getAttribute("data-empty"), null);
	assert.equal(view.getByRole("button", { name: "Submit" }).disabled, false);
	assert.equal(textbox.textContent.includes("Give an instruction"), false);
	assert.equal(textbox.textContent.includes("write your instructions"), false);

	await view.click(view.getByRole("button", { name: "Submit" }));
	assert.equal(saved.length, 1);
	assert.equal(saved[0].plainText.includes("Give an instruction"), false);
	assert.equal(saved[0].plainText.includes("write your instructions"), false);
	assert.deepEqual(saved[0].mentionedAgentIds, ["subagent:claude"]);
});

test("mounting with a blank mention and instruction placeholder hides empty placeholder and never injects editable placeholder text", async () => {
	const saved = [];
	const baseProps = {
		agents: [CLAUDE_AGENT],
		focusRequest: 0,
		instructionPlaceholderForAgent: "Claude",
		onSave: (body, plainText, mentionedAgentIds) => saved.push({ body, plainText, mentionedAgentIds }),
		onValueChange() {},
	};
	const view = await renderComponent({
		entry: "components/blocks/jira-work-item/project-butter/project-butter-comment-editor.tsx",
		exportName: "ProjectButterCommentEditor",
		props: { ...baseProps, value: "@[subagent:claude] " },
	});
	await settleEditor();

	const textbox = view.getByRole("textbox", { name: "Comment editor" });
	const contentWrapper = textbox.closest(".rich-text-editor-content");
	assert.ok(contentWrapper, "expected .rich-text-editor-content wrapper");
	assert.equal(contentWrapper.getAttribute("data-empty"), null);
	assert.equal(contentWrapper.getAttribute("data-instruction-placeholder"), "true");
	assert.equal(textbox.textContent.includes("Give an instruction"), false);
	assert.equal(textbox.textContent.includes("write your instructions"), false);

	await view.rerender({ ...baseProps, value: "@[subagent:claude] Verify checkout totals" });
	await settleEditor();
	assert.equal(contentWrapper.getAttribute("data-empty"), null);
	assert.equal(contentWrapper.getAttribute("data-instruction-placeholder"), null);
	assert.equal(textbox.textContent.includes("write your instructions"), false);

	await view.click(view.getByRole("button", { name: "Submit" }));
	assert.equal(saved.length, 1);
	assert.equal(saved[0].plainText.includes("Verify checkout totals"), true);
	assert.equal(saved[0].plainText.includes("write your instructions"), false);
	assert.equal(saved[0].plainText.includes("Give an instruction"), false);

	await view.rerender({ ...baseProps, value: "" });
	await settleEditor();
	assert.equal(contentWrapper.getAttribute("data-empty"), "true");
	assert.equal(contentWrapper.getAttribute("data-instruction-placeholder"), null);
	assert.equal(view.getByRole("button", { name: "Submit" }).disabled, true);
	assert.equal(textbox.textContent, "");
});

test("remounting with a preserved mention draft never restores data-empty over the mention chip", async () => {
	const view = await renderComponent({
		source: `import React, { useState } from "react";
			import { ProjectButterCommentEditor } from "@/components/blocks/jira-work-item/project-butter/project-butter-comment-editor";
			const agents = [{ id: "claude", name: "Claude", byline: "Coding agent" }];
			export default function RemountProbe() {
				const [draft, setDraft] = useState("@[subagent:claude] ");
				const [mountKey, setMountKey] = useState(0);
				return <>
					<button type="button" onClick={() => setMountKey((value) => value + 1)}>Remount composer</button>
					<ProjectButterCommentEditor key={mountKey} agents={agents} focusRequest={0} value={draft} onSave={() => {}} onValueChange={setDraft} />
				</>;
			}`,
	});
	await settleEditor();

	const assertMentionClean = () => {
		const textbox = view.getByRole("textbox", { name: "Comment editor" });
		const contentWrapper = textbox.closest(".rich-text-editor-content");
		assert.ok(contentWrapper, "expected .rich-text-editor-content wrapper");
		assert.equal(textbox.querySelector('[data-mention-category="subagent"]')?.textContent, "Claude");
		assert.equal(contentWrapper.getAttribute("data-empty"), null);
		assert.equal(view.getByRole("button", { name: "Submit" }).disabled, false);
		assert.equal(textbox.textContent.includes("Give an instruction"), false);
	};

	assertMentionClean();
	await view.click(view.getByRole("button", { name: "Remount composer" }));
	await settleEditor();
	assertMentionClean();
});

test("empty placeholder CSS rule guards against mention chips and keeps pseudo-element placeholders non-selectable", () => {
	const css = fs.readFileSync(
		path.join(process.cwd(), "components/ui-custom/rich-text-editor/rich-text-editor.css"),
		"utf8",
	);
	assert.match(
		css,
		/\.rich-text-editor-content\[data-empty="true"\]\s+\.tiptap-editor\s*>\s*p:first-child:not\(:has\(\.node-mention,\s*\[data-mention-id\]\)\)::before/,
	);
	assert.match(css, /pointer-events:\s*none;\s*\n\s*user-select:\s*none;/);
});
