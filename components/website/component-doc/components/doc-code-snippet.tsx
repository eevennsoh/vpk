import type { ReactNode } from "react";
import {
	CodeBlock,
	CodeBlockContent,
	CodeBlockHeader,
	CodeBlockLine,
	CodeBlockTitle,
} from "@/components/ui/code-block-primitives";
import { loadHighlighter } from "@/lib/highlighter";
import { DocCodeSnippetActions } from "./doc-code-snippet-actions";

interface DocCodeSnippetProps {
	code: string;
	language?: string;
	title?: string;
}

type ServerHighlighterPromise = ReturnType<typeof loadHighlighter>;

// Deduplicate language loading across concurrent SSG renders in the same worker.
const serverHighlighters = new Map<string, ServerHighlighterPromise>();

function getServerHighlighter(language: string): ServerHighlighterPromise {
	const key = language.toLowerCase();
	const cached = serverHighlighters.get(key);
	if (cached) {
		return cached;
	}

	const pending = loadHighlighter(key);
	serverHighlighters.set(key, pending);
	pending.catch(() => {
		if (serverHighlighters.get(key) === pending) {
			serverHighlighters.delete(key);
		}
	});
	return pending;
}

/**
 * Server Component code snippet for static component documentation (`Import`, `Usage`).
 * Highlights tokens at SSG build time using shared CodeBlock presentation primitives
 * so `shiki/core` and language grammars never enter client bundles for `/components/*`
 * or `/visual/*`.
 */
export async function DocCodeSnippet({
	code,
	language = "tsx",
	title,
}: Readonly<DocCodeSnippetProps>) {
	const normalizedCode = code.endsWith("\n") ? code.slice(0, -1) : code;
	let lines: ReactNode[];

	try {
		const highlighter = await getServerHighlighter(language);
		lines = highlighter
			? highlighter.highlight(normalizedCode).lines
			: normalizedCode.split("\n");
	} catch {
		lines = normalizedCode.split("\n");
	}

	return (
		<CodeBlock>
			<CodeBlockHeader>
				<CodeBlockTitle>{title}</CodeBlockTitle>
				<DocCodeSnippetActions code={code} language={language} />
			</CodeBlockHeader>
			<CodeBlockContent data-language={language}>
				{lines.map((line, index) => (
					<CodeBlockLine key={`line-${index}`}>{line}</CodeBlockLine>
				))}
			</CodeBlockContent>
		</CodeBlock>
	);
}
