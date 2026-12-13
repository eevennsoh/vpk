const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const esbuild = require("esbuild");
const { renderToStaticMarkup } = require("react-dom/server");
const { loadCjsModuleFromText } = require(path.join(process.cwd(), "scripts/lib/esbuild-cjs-loader.js"));
const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const SNIPPET_PATH = path.join(__dirname, "doc-code-snippet.tsx");
const ACTIONS_PATH = path.join(__dirname, "doc-code-snippet-actions.tsx");

async function loadDocCodeSnippet() {
	const result = await esbuild.build({
		entryPoints: [SNIPPET_PATH],
		bundle: true,
		format: "cjs",
		platform: "node",
		packages: "external",
		plugins: [
			{
				name: "stub-client-actions",
				setup(build) {
					build.onResolve({ filter: /^\.\/doc-code-snippet-actions$/ }, () => ({
						path: "doc-code-snippet-actions",
						namespace: "stub",
					}));
					build.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
						contents: `
							const React = require("react");
							exports.DocCodeSnippetActions = function DocCodeSnippetActions({ language }) {
								return React.createElement("div", { "data-slot": "code-block-actions", "data-language": language });
							};
						`,
						loader: "js",
						resolveDir: process.cwd(),
					}));
				},
			},
		],
		tsconfig: path.join(process.cwd(), "tsconfig.json"),
		write: false,
	});
	return loadCjsModuleFromText(result.outputFiles[0].text, "doc-code-snippet.cjs").DocCodeSnippet;
}

test("DocCodeSnippet stays a Server Component and keeps Shiki out of client actions", () => {
	const snippetSource = fs.readFileSync(SNIPPET_PATH, "utf8");
	const actionsSource = fs.readFileSync(ACTIONS_PATH, "utf8");

	assert.match(snippetSource, /@\/components\/ui\/code-block-primitives/u);
	assert.doesNotMatch(snippetSource, /^\s*["']use client["']/mu);
	assert.match(actionsSource, /^\s*["']use client["']/mu);
	assert.doesNotMatch(actionsSource, /shiki|lib\/highlighter|dropdown-menu|highlighted-code-content/u);
});

test("DocCodeSnippet pre-highlights static TSX on the server with dual-theme tokens", async () => {
	const DocCodeSnippet = await loadDocCodeSnippet();
	const element = await DocCodeSnippet({
		code: 'import { Button } from "@/components/ui/button";\n\nexport const label = "Save";\n',
		language: "tsx",
		title: "Import",
	});
	const html = renderToStaticMarkup(element);

	assert.match(html, /data-slot="code-block"/u);
	assert.match(html, /data-slot="code-block-title"[^>]*>Import</u);
	assert.match(html, /data-slot="code-block-content"[^>]*tabindex="0"[^>]*data-language="tsx"/u);
	assert.match(html, /--shiki-light:/u);
	assert.match(html, /--shiki-dark:/u);
	assert.match(html, /text-\(--shiki-light\) dark:text-\(--shiki-dark\)/u);

	const lineMatches = html.match(/data-slot="code-block-line"/gu) ?? [];
	assert.equal(lineMatches.length, 3, "drops trailing newline and preserves empty middle line");
	assert.match(html, /data-slot="code-block-line-content"[^>]*>\n<\/span>/u);
});

test("DocCodeSnippetActions copies code and updates accessible copied state", async () => {
	let copiedValue = "";
	Object.defineProperty(globalThis.navigator, "clipboard", {
		configurable: true,
		value: {
			writeText: async (text) => {
				copiedValue = text;
			},
		},
	});

	const view = await renderComponent({
		entry: "components/website/component-doc/components/doc-code-snippet-actions.tsx",
		exportName: "DocCodeSnippetActions",
		props: { code: 'import { Button } from "@/components/ui/button";', language: "tsx" },
	});

	assert.equal(view.getByRole("button", { name: "Download" }) !== null, true);
	await view.click(view.getByRole("button", { name: "Copy" }));
	assert.equal(copiedValue, 'import { Button } from "@/components/ui/button";');
	assert.equal(view.getByRole("button", { name: "Copied" }).getAttribute("data-copied"), "true");
	await view.unmount();
});
