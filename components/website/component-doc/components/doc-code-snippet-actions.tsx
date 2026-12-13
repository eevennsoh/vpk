"use client";

import { useEffect, useState } from "react";
import CheckMarkIcon from "@atlaskit/icon/core/check-mark";
import CopyIcon from "@atlaskit/icon/core/copy";
import DownloadIcon from "@atlaskit/icon/core/download";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const DOWNLOAD_EXTENSIONS: Record<string, string> = {
	bash: "sh",
	shell: "sh",
	zsh: "sh",
	javascript: "js",
	typescript: "ts",
	python: "py",
	yaml: "yml",
	markdown: "md",
};

interface DocCodeSnippetActionsProps {
	code: string;
	language?: string;
}

export function DocCodeSnippetActions({
	code,
	language,
}: Readonly<DocCodeSnippetActionsProps>) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) {
			return undefined;
		}

		const timeout = setTimeout(() => setCopied(false), 2000);
		return () => clearTimeout(timeout);
	}, [copied]);

	return (
		<div
			data-slot="code-block-actions"
			className="-my-1 ms-auto -me-1.5 flex shrink-0 items-center gap-1 *:data-[slot=button]:hover:bg-foreground/5 dark:*:data-[slot=button]:hover:bg-foreground/10 [[data-slot=code-block]>&]:absolute [[data-slot=code-block]>&]:end-3 [[data-slot=code-block]>&]:top-3 [[data-slot=code-block]>&]:z-10 [[data-slot=code-block]>&]:m-0 [[data-slot=code-block]>&]:opacity-0 [[data-slot=code-block]>&]:transition-opacity [[data-slot=code-block]>&]:group-focus-within/code-block:opacity-100 [[data-slot=code-block]>&]:group-hover/code-block:opacity-100 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:end-2 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:top-2 [[data-slot=code-block]>&]:pointer-coarse:opacity-100 [[data-slot=code-block]>&]:*:[button]:bg-background [[data-slot=code-block]>&]:*:[button]:ring-1 [[data-slot=code-block]>&]:*:[button]:ring-foreground/10"
		>
			<Button
				data-slot="code-block-download-button"
				variant="ghost"
				size="icon-compact"
				aria-label="Download"
				className="hover:bg-foreground/5 dark:hover:bg-foreground/10"
				onClick={() => {
					const extension = language ? (DOWNLOAD_EXTENSIONS[language] ?? language) : "txt";
					const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
					const link = document.createElement("a");
					link.href = url;
					link.download = `snippet.${extension}`;
					link.click();
					URL.revokeObjectURL(url);
				}}
			>
				<Icon className="shrink-0" render={<DownloadIcon label="" size="medium" spacing="none" />} />
			</Button>
			<Button
				data-slot="code-block-copy-button"
				data-copied={copied || undefined}
				variant="ghost"
				size="icon-compact"
				aria-label={copied ? "Copied" : "Copy"}
				className="hover:bg-foreground/5 dark:hover:bg-foreground/10"
				onClick={() => {
					navigator.clipboard
						.writeText(code)
						.then(() => setCopied(true))
						.catch(() => {});
				}}
			>
				{copied ? (
					<Icon className="shrink-0" render={<CheckMarkIcon label="" size="medium" spacing="none" />} />
				) : (
					<Icon className="shrink-0" render={<CopyIcon label="" size="medium" spacing="none" />} />
				)}
			</Button>
			<span aria-live="polite" className="sr-only">
				{copied ? "Copied" : ""}
			</span>
		</div>
	);
}
