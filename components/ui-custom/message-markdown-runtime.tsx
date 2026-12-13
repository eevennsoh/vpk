"use client";

/* eslint-disable @next/next/no-img-element -- MarkdownImage renders arbitrary markdown image payloads where Next Image sizing/loading would change the rendering contract. */

import type {
	ComponentProps,
	ReactElement,
	ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { Children, cloneElement, Fragment, isValidElement, memo, use, useEffect, useMemo, useState } from "react";
import type { ExtraProps, LinkSafetyConfig, PluginConfig } from "streamdown";
import { Streamdown, StreamdownContext } from "streamdown";
import "streamdown/styles.css";
import { cjk } from "@streamdown/cjk";
import type { math as StreamdownMathPlugin } from "@/components/ui-custom/streamdown-math";

import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockCopyButton,
	CodeBlockDownloadButton,
	CodeBlockFilename,
	CodeBlockHeader,
	CodeBlockTitle,
} from "@/components/ui/code-block";
import { HighlightedCodeContent } from "@/components/ui-custom/highlighted-code-content";
import { resolveImageRenderSrc } from "@/lib/image-proxy";
import { cn } from "@/lib/utils";
import { MarkdownAnchor, registerMessageMarkdownRuntime } from "./message-markdown";

const MessageMarkdownMermaid = dynamic(
	() => import("./message-markdown-mermaid").then((module) => module.MessageMarkdownMermaid),
	{ ssr: false },
);

type MathPlugin = typeof StreamdownMathPlugin;
let loadedMathPlugin: MathPlugin | null = null;
let mathPluginLoad: Promise<MathPlugin> | null = null;

function loadMathPlugin(): Promise<MathPlugin> {
	mathPluginLoad ??= import("@/components/ui-custom/streamdown-math").then(
		(module) => {
			loadedMathPlugin = module.math;
			return module.math;
		},
		(error: unknown) => {
			mathPluginLoad = null;
			throw error;
		},
	);
	return mathPluginLoad;
}

function hasMarkdownMath(children: unknown): boolean {
	return (
		typeof children === "string" &&
		(children.includes("$$") || children.includes("\\[") || children.includes("\\("))
	);
}

const linkSafetyConfig: LinkSafetyConfig = {
	enabled: true,
	onLinkCheck: () => true,
};

export type MessageResponseProps = ComponentProps<typeof Streamdown> & {
	/**
	 * Opt out of the baked-in typeset typography container. Use for flat
	 * surfaces (e.g. single-line user bubbles) that should inherit ambient
	 * text styles instead of the prose hierarchy.
	 */
	plain?: boolean;
};

// react-doctor-disable-next-line react-doctor/only-export-components -- This module intentionally exports colocated non-component API used by consumers.
export const streamdownPlugins: PluginConfig = { cjk };

const inlineStreamTags = new Set([
	"a",
	"abbr",
	"acronym",
	"b",
	"bdi",
	"bdo",
	"br",
	"cite",
	"code",
	"data",
	"del",
	"em",
	"i",
	"kbd",
	"mark",
	"q",
	"rp",
	"rt",
	"ruby",
	"s",
	"samp",
	"small",
	"span",
	"strong",
	"sub",
	"sup",
	"time",
	"u",
	"var",
	"img",
]);

function hasBlockMarkdownContent(children: ReactNode): boolean {
	return Children.toArray(children).some((child) => {
		if (
			child === null ||
			child === undefined ||
			typeof child === "boolean" ||
			typeof child === "string" ||
			typeof child === "number"
		) {
			return false;
		}

		if (!isValidElement(child)) {
			return false;
		}

		const element = child as ReactElement<{ children?: ReactNode }>;

		if (element.type === Fragment) {
			return hasBlockMarkdownContent(element.props.children);
		}

		if (typeof element.type === "string") {
			return !inlineStreamTags.has(element.type);
		}

		return true;
	});
}

type MarkdownParagraphProps = ComponentProps<"p"> & { node?: unknown };

function MarkdownParagraph({
	children,
	className,
	...props
}: Readonly<MarkdownParagraphProps>) {
	const { node, ...htmlProps } = props;
	void node;
	void className;

	const blockContent = hasBlockMarkdownContent(children);

	const Element = blockContent ? "div" : "p";

	return (
		<Element {...htmlProps}>
			{children}
		</Element>
	);
}

type MarkdownImageProps = ComponentProps<"img"> & { node?: unknown };

type MarkdownInlineCodeProps = ComponentProps<"code"> & { node?: unknown };

type MarkdownCodeBlockProps = ComponentProps<"code"> & ExtraProps;

const CODE_LANGUAGE_PATTERN = /language-([^\s]+)/u;
const CODE_TITLE_PATTERN =
	/(?:^|\s)(?:title|filename)=["']([^"']+)["']/u;
const CODE_NO_LINE_NUMBERS_PATTERN = /(?:^|\s)noLineNumbers(?:\s|$)/u;
const INLINE_CODE_BACKTICK_PATTERN = /`+/gu;

const getCodeFenceLanguage = (className?: string) => {
	const match = className?.match(CODE_LANGUAGE_PATTERN);
	return match?.[1]?.toLowerCase() ?? "text";
};

const getCodeFenceTitle = (meta?: string) => {
	const match = meta?.match(CODE_TITLE_PATTERN);
	return match?.[1];
};

const getCodeFenceMeta = (node?: MarkdownCodeBlockProps["node"]) => {
	const metastring = node?.properties?.metastring;
	return typeof metastring === "string" ? metastring : undefined;
};

const getInlineCodeText = (children: ReactNode) =>
	Children.toArray(children)
		.map((child) => {
			if (typeof child === "string" || typeof child === "number") {
				return String(child);
			}

			return "";
		})
		.join("");

const getInlineCodeFence = (content: string) => {
	let longestBacktickRun = 0;

	for (const match of content.matchAll(INLINE_CODE_BACKTICK_PATTERN)) {
		longestBacktickRun = Math.max(longestBacktickRun, match[0].length);
	}

	return "`".repeat(longestBacktickRun + 1);
};

function MarkdownInlineCode({
	children,
	className,
	node,
	...props
}: Readonly<MarkdownInlineCodeProps>) {
	void node;
	const { isAnimating, mode } = use(StreamdownContext);
	const isStreamingInlineCode = mode === "streaming" && isAnimating;

	if (isStreamingInlineCode) {
		const inlineCodeText = getInlineCodeText(children);
		const inlineCodeFence = getInlineCodeFence(inlineCodeText);

		return (
			<code
				className={cn(
					"rounded-none bg-transparent px-0 py-0 font-mono text-inherit",
					className,
				)}
				data-inline-code-state="streaming"
				{...props}
			>
				{inlineCodeFence}{children}{inlineCodeFence}
			</code>
		);
	}

	return (
		<code
			className={cn(
				"rounded bg-muted px-1.5 py-0.5 font-mono text-sm",
				className,
			)}
			data-inline-code-state="complete"
			{...props}
		>
			{children}
		</code>
	);
}

function MarkdownCodeBlock({
	children,
	className,
	node,
	// The fence's `<code>` ref cannot point at the block's `<div>`.
	ref: _codeRef,
	...props
}: Readonly<MarkdownCodeBlockProps>) {
	const code = typeof children === "string" ? children : "";
	const rawLanguage = getCodeFenceLanguage(className);
	const meta = getCodeFenceMeta(node);

	if (rawLanguage === "mermaid" || rawLanguage === "mmd") {
		return (
			<MessageMarkdownMermaid
				code={code}
				components={mermaidComponents}
				linkSafety={linkSafetyConfig}
			/>
		);
	}

	const title = getCodeFenceTitle(meta) ?? rawLanguage;
	const showLineNumbers = meta ? !CODE_NO_LINE_NUMBERS_PATTERN.test(meta) : true;

	return (
		<CodeBlock
			className="not-typeset"
			// Long replies hold many blocks; skip laying out the ones off screen.
			style={{ containIntrinsicSize: "auto 200px", contentVisibility: "auto" }}
			{...props}
		>
			<CodeBlockHeader>
				<CodeBlockTitle>
					<CodeBlockFilename>{title}</CodeBlockFilename>
				</CodeBlockTitle>
				<CodeBlockActions>
					<CodeBlockDownloadButton value={code} language={rawLanguage} />
					<CodeBlockCopyButton value={code} />
				</CodeBlockActions>
			</CodeBlockHeader>
			<HighlightedCodeContent code={code} language={rawLanguage} lineNumbers={showLineNumbers} />
		</CodeBlock>
	);
}

function MarkdownImage({
	src,
	alt,
	className,
	node,
	...props
}: Readonly<MarkdownImageProps>) {
	void node;
	const resolvedSrc = resolveImageRenderSrc(src);
	if (!resolvedSrc) {
		return null;
	}

	return (
		<img
			{...props}
			src={resolvedSrc}
			alt={typeof alt === "string" ? alt : ""}
			loading={props.loading ?? "lazy"}
			referrerPolicy={props.referrerPolicy ?? "no-referrer"}
			className={cn("h-auto max-w-full rounded-md", className)}
		/>
	);
}

/**
 * Renders a bare HTML element for a Streamdown block tag, stripping the `node`
 * hint and Streamdown's hardcoded utility `className`. Dropping the class lets
 * typeset's zero-specificity `:where()` rules own block typography instead of
 * losing to Streamdown's baked-in utilities.
 */
type BareElementProps = ExtraProps & {
	className?: string;
	children?: ReactNode;
};

const bareEl = (tag: string) =>
	function BareElement({
		node,
		className,
		...rest
	}: Readonly<BareElementProps>) {
		void node;
		void className;
		const Element = tag as unknown as (
			props: Readonly<BareElementProps>,
		) => ReactElement;
		return <Element {...rest} />;
	};

/**
 * Unwrap the `<pre>` that react-markdown wraps fenced code in. MarkdownCodeBlock
 * already renders a self-contained (`not-typeset`) CodeBlock, so a surviving
 * `<pre>` wrapper would be styled by typeset's `:where(pre)` rules and double-box
 * the highlighted output.
 *
 * Streamdown 2.x marks fenced (block) code by cloning the child `<code>` with
 * `data-block` from its default `pre` renderer. When `components.inlineCode` is
 * set, Streamdown routes `"data-block" in props` → `code`, else → `inlineCode`.
 * We must preserve that marker while still omitting the `<pre>` element, or
 * mermaid/fenced blocks fall through to MarkdownInlineCode (raw gray text).
 */
function MarkdownPre({ children }: Readonly<{ children?: ReactNode }>) {
	if (isValidElement(children)) {
		return cloneElement(children as ReactElement<Record<string, unknown>>, {
			"data-block": "true",
		});
	}
	return <>{children}</>;
}

// react-doctor-disable-next-line react-doctor/only-export-components -- This module intentionally exports colocated non-component API used by consumers.
export const streamdownComponents = {
	a: MarkdownAnchor,
	code: MarkdownCodeBlock,
	inlineCode: MarkdownInlineCode,
	p: MarkdownParagraph,
	pre: MarkdownPre,
	img: MarkdownImage,
	h1: bareEl("h1"),
	h2: bareEl("h2"),
	h3: bareEl("h3"),
	h4: bareEl("h4"),
	h5: bareEl("h5"),
	h6: bareEl("h6"),
	ul: bareEl("ul"),
	ol: bareEl("ol"),
	li: bareEl("li"),
	blockquote: bareEl("blockquote"),
	hr: bareEl("hr"),
	table: bareEl("table"),
	thead: bareEl("thead"),
	tbody: bareEl("tbody"),
	tr: bareEl("tr"),
	th: bareEl("th"),
	td: bareEl("td"),
};

const mermaidComponents = {
	img: MarkdownImage,
	inlineCode: MarkdownInlineCode,
	p: MarkdownParagraph,
};

export const MessageResponse = memo(
	function MessageResponse({ className, plain, plugins, ...props }: Readonly<MessageResponseProps>) {
		const needsMath = !plugins?.math && hasMarkdownMath(props.children);
		const [mathPlugin, setMathPlugin] = useState<MathPlugin | null>(() => loadedMathPlugin);
		const activeMathPlugin = loadedMathPlugin ?? mathPlugin;

		useEffect(() => {
			if (!needsMath || activeMathPlugin) {
				return;
			}
			let cancelled = false;
			void loadMathPlugin()
				.then((plugin) => {
					if (!cancelled) {
						setMathPlugin(plugin);
					}
				})
				.catch(() => {});
			return () => {
				cancelled = true;
			};
		}, [activeMathPlugin, needsMath]);

		const resolvedPlugins = useMemo(() => {
			const base = plugins ?? streamdownPlugins;
			if (!needsMath || !activeMathPlugin || base.math) {
				return base;
			}
			return { ...base, math: activeMathPlugin };
		}, [activeMathPlugin, needsMath, plugins]);

		return (
			<Streamdown
				animated={{
					animation: "blurIn",
					duration: 220,
					easing: "ease-out",
				}}
				className={cn(
					!plain && "typeset typeset-chat",
					"size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_[data-streamdown=mermaid-block]]:overflow-hidden",
					className,
				)}
				mode="streaming"
				plugins={resolvedPlugins}
				components={streamdownComponents}
				linkSafety={linkSafetyConfig}
				{...props}
			/>
		);
	},
);

registerMessageMarkdownRuntime({ MessageResponse, streamdownComponents });
