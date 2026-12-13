"use client"

// oxlint-disable react-doctor/no-multi-comp -- Code Block parts are one compound primitive.

import * as React from "react"
import CheckMarkIcon from "@atlaskit/icon/core/check-mark"
import ChevronDownIcon from "@atlaskit/icon/core/chevron-down"
import CopyIcon from "@atlaskit/icon/core/copy"
import DownloadIcon from "@atlaskit/icon/core/download"

import { Button, type ButtonProps } from "@/components/ui/button"
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockFilename,
	CodeBlockFooter,
	CodeBlockHeader,
	CodeBlockLine,
	CodeBlockTitle,
	type CodeBlockContentProps,
	type CodeBlockLineProps,
	type CodeBlockProps,
} from "@/components/ui/code-block-primitives"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
	type DropdownMenuContentProps,
	type DropdownMenuRadioItemProps,
} from "@/components/ui/dropdown-menu"
import { Icon } from "@/components/ui/icon"
import { cn } from "@/lib/utils"

export type { CodeBlockContentProps, CodeBlockLineProps, CodeBlockProps }

export type CodeBlockCopyButtonProps = ButtonProps & { value: string }

function CodeBlockCopyButton({
	value,
	variant = "ghost",
	size = "icon-compact",
	className,
	onClick,
	...props
}: Readonly<CodeBlockCopyButtonProps>) {
	const [copied, setCopied] = React.useState(false)

	React.useEffect(() => {
		if (!copied) {
			return
		}

		const timeout = setTimeout(() => setCopied(false), 2000)
		return () => clearTimeout(timeout)
	}, [copied])

	return (
		<>
			<Button
				data-slot="code-block-copy-button"
				data-copied={copied || undefined}
				variant={variant}
				size={size}
				aria-label={copied ? "Copied" : "Copy"}
				className={cn("hover:bg-foreground/5 dark:hover:bg-foreground/10", className)}
				onClick={(event) => {
					onClick?.(event)
					navigator.clipboard
						.writeText(value)
						.then(() => setCopied(true))
						.catch(() => {})
				}}
				{...props}
			>
				{copied
					? <Icon className="shrink-0" render={<CheckMarkIcon label="" size="medium" spacing="none" />} />
					: <Icon className="shrink-0" render={<CopyIcon label="" size="medium" spacing="none" />} />}
			</Button>
			<span aria-live="polite" className="sr-only">
				{copied ? "Copied" : ""}
			</span>
		</>
	)
}

const DOWNLOAD_EXTENSIONS: Record<string, string> = {
	bash: "sh",
	shell: "sh",
	zsh: "sh",
	javascript: "js",
	typescript: "ts",
	python: "py",
	yaml: "yml",
	markdown: "md",
}

export type CodeBlockDownloadButtonProps = ButtonProps & {
	value: string
	language?: string
	filename?: string
}

function CodeBlockDownloadButton({
	value,
	language,
	filename,
	variant = "ghost",
	size = "icon-compact",
	className,
	onClick,
	...props
}: Readonly<CodeBlockDownloadButtonProps>) {
	return (
		<Button
			data-slot="code-block-download-button"
			variant={variant}
			size={size}
			aria-label="Download"
			className={cn("hover:bg-foreground/5 dark:hover:bg-foreground/10", className)}
			onClick={(event) => {
				onClick?.(event)
				const extension = language ? (DOWNLOAD_EXTENSIONS[language] ?? language) : "txt"
				const url = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }))
				const link = document.createElement("a")
				link.href = url
				link.download = filename ?? `snippet.${extension}`
				link.click()
				URL.revokeObjectURL(url)
			}}
			{...props}
		>
			<Icon className="shrink-0" render={<DownloadIcon label="" size="medium" spacing="none" />} />
		</Button>
	)
}

type LanguageSelectorContextValue = {
	value: string
	onValueChange: (value: string) => void
}

const LanguageSelectorContext = React.createContext<LanguageSelectorContextValue>({
	value: "",
	onValueChange: () => {},
})

export type CodeBlockLanguageSelectorProps = LanguageSelectorContextValue & {
	children: React.ReactNode
}

function CodeBlockLanguageSelector({ value, onValueChange, children }: Readonly<CodeBlockLanguageSelectorProps>) {
	const context = React.useMemo(() => ({ value, onValueChange }), [value, onValueChange])

	return (
		<LanguageSelectorContext value={context}>
			<DropdownMenu>{children}</DropdownMenu>
		</LanguageSelectorContext>
	)
}

function CodeBlockLanguageSelectorTrigger({
	className,
	children,
	...props
}: Readonly<React.ComponentProps<"button">>) {
	return (
		<DropdownMenuTrigger
			render={
				<button
					type="button"
					className={cn(
						"inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30",
						className
					)}
					{...props}
				/>
			}
		>
			{children ?? <CodeBlockLanguageSelectorValue />}
			<Icon className="size-3 shrink-0" render={<ChevronDownIcon label="" size="small" spacing="none" />} />
		</DropdownMenuTrigger>
	)
}

function CodeBlockLanguageSelectorValue({ placeholder }: Readonly<{ placeholder?: string }>) {
	const { value } = React.use(LanguageSelectorContext)
	return <>{value || placeholder}</>
}

export type CodeBlockLanguageSelectorContentProps = Omit<DropdownMenuContentProps, "children"> & {
	children: React.ReactNode
}

function CodeBlockLanguageSelectorContent({
	align = "end",
	children,
	...props
}: Readonly<CodeBlockLanguageSelectorContentProps>) {
	const { value, onValueChange } = React.use(LanguageSelectorContext)

	return (
		<DropdownMenuContent align={align} {...props}>
			<DropdownMenuGroup>
				<DropdownMenuRadioGroup value={value} onValueChange={(next) => onValueChange(String(next))}>
					{children}
				</DropdownMenuRadioGroup>
			</DropdownMenuGroup>
		</DropdownMenuContent>
	)
}

function CodeBlockLanguageSelectorItem(props: Readonly<DropdownMenuRadioItemProps>) {
	return <DropdownMenuRadioItem {...props} />
}

export {
	CodeBlock,
	CodeBlockHeader,
	CodeBlockTitle,
	CodeBlockFilename,
	CodeBlockActions,
	CodeBlockCopyButton,
	CodeBlockDownloadButton,
	CodeBlockContent,
	CodeBlockLine,
	CodeBlockFooter,
	CodeBlockLanguageSelector,
	CodeBlockLanguageSelectorTrigger,
	CodeBlockLanguageSelectorValue,
	CodeBlockLanguageSelectorContent,
	CodeBlockLanguageSelectorItem,
}
