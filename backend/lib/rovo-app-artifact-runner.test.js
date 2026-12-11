const test = require("node:test");
const assert = require("node:assert/strict");

const {
	createCodeFenceDeltaFilter,
	generateAndPersistRovoAppArtifact,
	normalizeGeneratedArtifactContent,
	resolvePersistedRovoAppArtifactTitle,
} = require("./rovo-app-artifact-runner");
const { inferRovoAppArtifactKindFromContent } = require("./rovo-app-artifact-kind");

test("resolvePersistedRovoAppArtifactTitle uses extracted content titles before model fallback", async () => {
	let generatedTitleCalls = 0;

	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: "# Shipping Plan\n\nDraft body.",
		fallbackTitle: "Artifact draft",
		latestUserMessage: "Create a shipping plan",
		resolveGeneratedTitle: async () => {
			generatedTitleCalls += 1;
			return "Model title";
		},
	});

	assert.equal(title, "Shipping Plan");
	assert.equal(generatedTitleCalls, 0);
});

test("resolvePersistedRovoAppArtifactTitle falls back to model title when local heuristics fail", async () => {
	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: "{\n}\n",
		fallbackTitle: "Artifact draft",
		latestUserMessage: "Make me something",
		resolveGeneratedTitle: async () => "\"Generated title.\"",
	});

	assert.equal(title, "Generated title");
});

test("resolvePersistedRovoAppArtifactTitle keeps fallback title when model fallback fails", async () => {
	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: "{\n}\n",
		fallbackTitle: "My fallback",
		latestUserMessage: "Make me something",
		resolveGeneratedTitle: async () => {
			throw new Error("gateway failed");
		},
	});

	assert.equal(title, "My fallback");
});

test("resolvePersistedRovoAppArtifactTitle keeps fallback title for excalidraw scene content", async () => {
	let generatedTitleCalls = 0;

	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: JSON.stringify({
			type: "excalidraw",
			version: 2,
			elements: [{ id: "node-1", type: "rectangle", x: 0, y: 0 }],
		}),
		fallbackTitle: "System Diagram",
		latestUserMessage: "Create a system diagram",
		resolveGeneratedTitle: async () => {
			generatedTitleCalls += 1;
			return "Model diagram title";
		},
	});

	assert.equal(title, "System Diagram");
	assert.equal(generatedTitleCalls, 0);
});

test("generateAndPersistRovoAppArtifact cleans up failed create shells", async () => {
	const cleanupCalls = [];

	await assert.rejects(
		generateAndPersistRovoAppArtifact({
			artifactAction: "createDocument",
			artifactDocument: {
				id: "doc-shell-1",
				title: "Draft",
				kind: "text",
			},
			changeLabel: "Created",
			fallbackTitle: "Draft",
			latestUserMessage: "Create a plan",
			generateArtifactText: async () => {
				throw new Error("rovo failed");
			},
			inferArtifactKindFromContent: () => "text",
			rovoAppDocumentManager: {
				appendDocumentVersion: async () => null,
				finalizeDocumentShell: async () => null,
			},
			onCreateFailure: async ({ error }) => {
				cleanupCalls.push(error.message);
			},
		}),
		/rovo failed/,
	);

	assert.deepEqual(cleanupCalls, ["rovo failed"]);
});

test("generateAndPersistRovoAppArtifact does not run create cleanup for update failures", async () => {
	let cleanupCalls = 0;

	await assert.rejects(
		generateAndPersistRovoAppArtifact({
			artifactAction: "updateDocument",
			artifactDocument: {
				id: "doc-1",
				title: "Draft",
				kind: "text",
			},
			changeLabel: "Updated",
			fallbackTitle: "Draft",
			latestUserMessage: "Rewrite it",
			generateArtifactText: async () => "Updated body",
			inferArtifactKindFromContent: () => "text",
			rovoAppDocumentManager: {
				appendDocumentVersion: async () => {
					throw new Error("append failed");
				},
				finalizeDocumentShell: async () => null,
			},
			onCreateFailure: async () => {
				cleanupCalls += 1;
			},
		}),
		/append failed/,
	);

	assert.equal(cleanupCalls, 0);
});

test("generateAndPersistRovoAppArtifact rejects invalid HTML report output before persisting", async () => {
	let finalizeCalls = 0;

	await assert.rejects(
		generateAndPersistRovoAppArtifact({
			artifactAction: "createDocument",
			artifactDocument: {
				id: "doc-html",
				title: "Report",
				kind: "html",
			},
			changeLabel: "Created",
			fallbackTitle: "Report",
			latestUserMessage: "Generate an HTML report",
			generateArtifactText: async () => "<div>{{TITLE}}</div>",
			inferArtifactKindFromContent: () => "html",
			rovoAppDocumentManager: {
				appendDocumentVersion: async () => null,
				finalizeDocumentShell: async () => {
					finalizeCalls += 1;
					return null;
				},
			},
			onCreateFailure: async () => {},
		}),
		/complete HTML document|unresolved placeholders/,
	);

	assert.equal(finalizeCalls, 0);
});

test("normalizeGeneratedArtifactContent strips markdown fences from HTML reports", () => {
	assert.equal(
		normalizeGeneratedArtifactContent({
			content: "```html\n<!doctype html><html><body><h1>Report</h1></body></html>\n```",
			kind: "html",
		}),
		"<!doctype html><html><body><h1>Report</h1></body></html>",
	);
});

test("generateAndPersistRovoAppArtifact persists fenced HTML after normalization", async () => {
	const finalized = [];

	const result = await generateAndPersistRovoAppArtifact({
		artifactAction: "createDocument",
		artifactDocument: {
			id: "doc-html-fenced",
			title: "Report",
			kind: "html",
		},
		changeLabel: "Created",
		fallbackTitle: "Report",
		latestUserMessage: "Generate an HTML report",
		generateArtifactText: async () =>
			"```html\n<!doctype html><html><head><title>Report</title></head><body><h1>Report</h1></body></html>\n```",
		inferArtifactKindFromContent: () => "html",
		rovoAppDocumentManager: {
			appendDocumentVersion: async () => null,
			finalizeDocumentShell: async (documentId, version) => {
				finalized.push({ documentId, version });
				return {
					id: documentId,
					title: "Report",
					kind: "html",
				};
			},
		},
		onCreateFailure: async () => {},
	});

	assert.equal(result.contentToPersist, "<!doctype html><html><head><title>Report</title></head><body><h1>Report</h1></body></html>");
	assert.equal(finalized[0].version.content, result.contentToPersist);
});

const FENCED_DASHBOARD_CODE = [
	"```tsx",
	"// app/delivery-dashboard/page.tsx",
	"\"use client\";",
	"",
	"interface WorkItem {",
	"\tid: string;",
	"\ttitle: string;",
	"}",
	"",
	"export default function Page() {",
	"\treturn null;",
	"}",
	"```",
].join("\n");

test("a code artifact keeps the title it was generated under, not a field in the code", async () => {
	let generatedTitleCalls = 0;

	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: "interface WorkItem {\n\tid: string;\n\ttitle: string;\n}\n# not a heading",
		fallbackTitle: "Delivery Blockers and Deadlines Dashboard",
		kind: "code",
		latestUserMessage: "Accepted the plan.",
		resolveGeneratedTitle: async () => {
			generatedTitleCalls += 1;
			return "Model title";
		},
	});

	assert.equal(title, "Delivery Blockers and Deadlines Dashboard");
	assert.equal(generatedTitleCalls, 0);
});

test("a code artifact with only the placeholder title asks the model for one", async () => {
	const title = await resolvePersistedRovoAppArtifactTitle({
		artifactAction: "createDocument",
		content: "interface WorkItem {\n\ttitle: string;\n}",
		fallbackTitle: "Artifact draft",
		kind: "code",
		latestUserMessage: "Accepted the plan.",
		resolveGeneratedTitle: async () => "Work item types",
	});

	assert.equal(title, "Work item types");
});

test("normalizeGeneratedArtifactContent unwraps code that is one fenced block", () => {
	const content = normalizeGeneratedArtifactContent({ content: FENCED_DASHBOARD_CODE, kind: "code" });

	assert.equal(content.startsWith("// app/delivery-dashboard/page.tsx"), true);
	assert.equal(content.includes("```"), false);
});

function streamThroughFenceFilter(deltas) {
	const filter = createCodeFenceDeltaFilter();
	return deltas.map((delta) => filter(delta)).join("");
}

test("streamed code is passed on without its opening and closing fence", () => {
	assert.equal(
		streamThroughFenceFilter(["``", "`tsx\nexport const a", " = `x`;\n", "export const b = 2;", "\n``", "`\n"]),
		"export const a = `x`;\nexport const b = 2;",
	);
});

test("streamed code that is not fenced is passed on unchanged apart from a trailing newline", () => {
	assert.equal(
		streamThroughFenceFilter(["const a", " = 1;\n\n", "const b = 2;\n"]),
		"const a = 1;\n\nconst b = 2;",
	);
});

test("a fence between two files reaches the preview once more text follows it", () => {
	assert.equal(
		streamThroughFenceFilter(["```tsx\nconst a = 1;\n```\n", "\n```css\n.a {}\n```"]),
		"const a = 1;\n```\n\n```css\n.a {}",
	);
});

test("normalizeGeneratedArtifactContent leaves several fenced files as they are", () => {
	const content = "```tsx\nexport const a = 1;\n```\n\n```css\n.a { color: red; }\n```";

	assert.equal(normalizeGeneratedArtifactContent({ content, kind: "code" }), content);
});

test("generateAndPersistRovoAppArtifact saves fenced code unwrapped under its own title", async () => {
	const finalized = [];

	const result = await generateAndPersistRovoAppArtifact({
		artifactAction: "createDocument",
		artifactDocument: {
			id: "doc-code-fenced",
			title: "Delivery Blockers and Deadlines Dashboard",
			kind: "text",
		},
		changeLabel: "Created",
		fallbackTitle: "Delivery Blockers and Deadlines Dashboard",
		latestUserMessage: "Accepted the plan.",
		generateArtifactText: async () => FENCED_DASHBOARD_CODE,
		inferArtifactKindFromContent: inferRovoAppArtifactKindFromContent,
		rovoAppDocumentManager: {
			appendDocumentVersion: async () => null,
			finalizeDocumentShell: async (documentId, version) => {
				finalized.push({ documentId, version });
				return { id: documentId, title: version.title, kind: version.kind };
			},
		},
		onCreateFailure: async () => {},
	});

	assert.equal(result.contentToPersist.startsWith("// app/delivery-dashboard/page.tsx"), true);
	assert.equal(result.contentToPersist.includes("```"), false);
	assert.equal(finalized[0].version.content, result.contentToPersist);
	assert.equal(result.persistedArtifactDocument.title, "Delivery Blockers and Deadlines Dashboard");
	assert.equal(result.persistedArtifactDocument.kind, "code");
});
