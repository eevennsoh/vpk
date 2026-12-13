"use client";

import type { ComponentProps } from "react";
import type { LinkSafetyConfig } from "streamdown";
import { Streamdown } from "streamdown";
import { mermaid } from "@streamdown/mermaid";

const mermaidPlugins = { mermaid };

export interface MessageMarkdownMermaidProps {
	code: string;
	components: ComponentProps<typeof Streamdown>["components"];
	linkSafety: LinkSafetyConfig;
}

export function MessageMarkdownMermaid({
	code,
	components,
	linkSafety,
}: Readonly<MessageMarkdownMermaidProps>) {
	const mermaidMarkdown = ["```mermaid", code.trim(), "```"].join("\n");

	return (
		<Streamdown
			className="not-typeset text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_[data-streamdown=mermaid-block]]:overflow-hidden [&_p]:m-0"
			components={components}
			controls
			linkSafety={linkSafety}
			mode="static"
			plugins={mermaidPlugins}
		>
			{mermaidMarkdown}
		</Streamdown>
	);
}
