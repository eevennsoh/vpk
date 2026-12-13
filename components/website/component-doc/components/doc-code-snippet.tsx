import type { ReactNode } from "react";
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

function isEmptyLine(line: ReactNode): boolean {
	return (
		line === undefined ||
		line === null ||
		line === "" ||
		(Array.isArray(line) && line.length === 0)
	);
}

/**
 * Server Component code snippet for static component documentation (`Import`, `Usage`).
 * Highlights tokens at SSG build time so `shiki/core` and language grammars never
 * enter client bundles for `/components/*` or `/visual/*`.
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
		<div
			data-slot="code-block"
			data-variant="default"
			data-size="default"
			className="group/code-block relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl bg-muted text-sm text-foreground ring-1 ring-foreground/5 has-[>[data-slot=code-block-content]:focus-visible]:ring-3 has-[>[data-slot=code-block-content]:focus-visible]:ring-ring/30 data-[size=sm]:rounded-xl data-[size=sm]:text-xs dark:ring-foreground/10"
		>
			<div
				data-slot="code-block-header"
				className="flex min-w-0 shrink-0 items-center gap-2 px-4 pt-4 text-muted-foreground group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pt-3 group-data-[variant=destructive]/code-block:text-destructive *:has-[>[data-slot=code-block-title]]:min-w-0"
			>
				<div
					data-slot="code-block-title"
					className="min-w-0 truncate font-sans text-sm font-medium text-foreground group-data-[size=sm]/code-block:text-xs group-data-[variant=destructive]/code-block:text-destructive [&_svg]:pointer-events-none [&_svg]:inline-block [&_svg]:align-middle [&_svg:not([class*='size-'])]:size-4 group-data-[size=sm]/code-block:[&_svg:not([class*='size-'])]:size-3.5 *:[svg]:me-1.5 *:data-[slot=icon]:me-1.5 *:data-[slot=icon]:mt-0.5 *:data-[slot=icon]:size-4 *:data-[slot=icon]:align-top group-data-[size=sm]/code-block:*:data-[slot=icon]:mt-px group-data-[size=sm]/code-block:*:data-[slot=icon]:size-3.5 group-data-[size=sm]/code-block:[&_[data-slot=icon]_svg]:size-3.5"
				>
					{title}
				</div>
				<DocCodeSnippetActions code={code} language={language} />
			</div>
			<pre
				data-slot="code-block-content"
				data-language={language}
				dir="ltr"
				tabIndex={0}
				style={{ counterReset: "line 0" }}
				className="scroll-fade-x min-h-0 min-w-0 scrollbar-thin overflow-auto px-4 py-4 text-start font-mono leading-relaxed outline-none group-has-data-[slot=code-block-footer]/code-block:pb-2 group-has-data-[slot=code-block-header]/code-block:pt-2 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:py-3 group-data-[size=sm]/code-block:group-has-data-[slot=code-block-header]/code-block:pt-1.5 data-wrap:wrap-break-word data-wrap:whitespace-pre-wrap"
			>
				<code
					data-slot="code-block-code"
					className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_1fr] in-data-wrap:min-w-0"
				>
					{lines.map((line, index) => (
						<span
							key={`line-${index}`}
							data-slot="code-block-line"
							data-variant="default"
							className="relative -mx-4 block min-h-lh px-4 group-data-[size=sm]/code-block:-mx-3 group-data-[size=sm]/code-block:px-3 before:min-w-6 before:text-end before:text-muted-foreground after:absolute after:start-1 after:top-0 after:text-muted-foreground after:select-none in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-3 in-data-numbered:[counter-increment:line] in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:supports-[content:counter(line)_/_'']:before:content-[counter(line)_/_'']"
						>
							<span data-slot="code-block-line-content" className="min-w-0">
								{isEmptyLine(line) ? "\n" : line}
							</span>
						</span>
					))}
				</code>
			</pre>
		</div>
	);
}
