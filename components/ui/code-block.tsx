"use client"

// oxlint-disable react-doctor/no-multi-comp -- Code Block parts are one compound primitive.

import * as React from "react"
import CheckMarkIcon from "@atlaskit/icon/core/check-mark"
import ChevronDownIcon from "@atlaskit/icon/core/chevron-down"
import CopyIcon from "@atlaskit/icon/core/copy"
import DownloadIcon from "@atlaskit/icon/core/download"
import { cva, type VariantProps } from "class-variance-authority"

import { Button, type ButtonProps } from "@/components/ui/button"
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

const codeBlockVariants = cva(
	"group/code-block relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl text-sm has-[>[data-slot=code-block-content]:focus-visible]:ring-3 has-[>[data-slot=code-block-content]:focus-visible]:ring-ring/30 data-[size=sm]:rounded-xl data-[size=sm]:text-xs",
	{
		variants: {
			variant: {
				default: "bg-muted text-foreground ring-1 ring-foreground/5 dark:ring-foreground/10",
				destructive:
					"bg-destructive/5 text-destructive ring-1 ring-destructive/15 dark:bg-destructive/10 dark:ring-destructive/20",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	}
)

export type CodeBlockProps = React.ComponentProps<"div"> &
	VariantProps<typeof codeBlockVariants> & { size?: "default" | "sm" }

function CodeBlock({ className, variant = "default", size = "default", ...props }: Readonly<CodeBlockProps>) {
	return (
		<div
			data-slot="code-block"
			data-variant={variant}
			data-size={size}
			className={cn(codeBlockVariants({ variant }), className)}
			{...props}
		/>
	)
}

function CodeBlockHeader({ className, ...props }: Readonly<React.ComponentProps<"div">>) {
	return (
		<div
			data-slot="code-block-header"
			className={cn(
				"flex min-w-0 shrink-0 items-center gap-2 px-4 pt-4 text-muted-foreground group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pt-3 group-data-[variant=destructive]/code-block:text-destructive *:has-[>[data-slot=code-block-title]]:min-w-0",
				className
			)}
			{...props}
		/>
	)
}

function CodeBlockTitle({ className, ...props }: Readonly<React.ComponentProps<"div">>) {
	return (
		<div
			data-slot="code-block-title"
			className={cn(
				"min-w-0 truncate font-sans text-sm font-medium text-foreground group-data-[size=sm]/code-block:text-xs group-data-[variant=destructive]/code-block:text-destructive [&_svg]:pointer-events-none [&_svg]:inline-block [&_svg]:align-middle [&_svg:not([class*='size-'])]:size-4 group-data-[size=sm]/code-block:[&_svg:not([class*='size-'])]:size-3.5 *:[svg]:me-1.5 *:data-[slot=icon]:me-1.5 *:data-[slot=icon]:mt-0.5 *:data-[slot=icon]:size-4 *:data-[slot=icon]:align-top group-data-[size=sm]/code-block:*:data-[slot=icon]:mt-px group-data-[size=sm]/code-block:*:data-[slot=icon]:size-3.5 group-data-[size=sm]/code-block:[&_[data-slot=icon]_svg]:size-3.5",
				className
			)}
			{...props}
		/>
	)
}

function CodeBlockFilename({ className, ...props }: Readonly<React.ComponentProps<"span">>) {
	return (
		<span
			data-slot="code-block-filename"
			className={cn("min-w-0 truncate font-mono text-muted-foreground", className)}
			{...props}
		/>
	)
}

function CodeBlockActions({ className, ...props }: Readonly<React.ComponentProps<"div">>) {
	return (
		<div
			data-slot="code-block-actions"
			className={cn(
				"-my-1 ms-auto -me-1.5 flex shrink-0 items-center gap-1 *:data-[slot=button]:hover:bg-foreground/5 dark:*:data-[slot=button]:hover:bg-foreground/10 [[data-slot=code-block]>&]:absolute [[data-slot=code-block]>&]:end-3 [[data-slot=code-block]>&]:top-3 [[data-slot=code-block]>&]:z-10 [[data-slot=code-block]>&]:m-0 [[data-slot=code-block]>&]:opacity-0 [[data-slot=code-block]>&]:transition-opacity [[data-slot=code-block]>&]:group-focus-within/code-block:opacity-100 [[data-slot=code-block]>&]:group-hover/code-block:opacity-100 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:end-2 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:top-2 [[data-slot=code-block]>&]:pointer-coarse:opacity-100 [[data-slot=code-block]>&]:*:[button]:bg-background [[data-slot=code-block]>&]:*:[button]:ring-1 [[data-slot=code-block]>&]:*:[button]:ring-foreground/10",
				className
			)}
			{...props}
		/>
	)
}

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

export type CodeBlockContentProps = React.ComponentProps<"pre"> & {
	wrap?: boolean
	lineNumbers?: boolean
	startLine?: number
}

function CodeBlockContent({
	className,
	children,
	style,
	wrap = false,
	lineNumbers = false,
	startLine = 1,
	...props
}: Readonly<CodeBlockContentProps>) {
	const fadesVertically = wrap || /(^|\s)scroll-fade-y(\s|$)/u.test(className ?? "")

	return (
		<pre
			data-slot="code-block-content"
			data-wrap={wrap || undefined}
			data-numbered={lineNumbers || undefined}
			dir="ltr"
			tabIndex={0}
			style={{ counterReset: `line ${startLine - 1}`, ...style }}
			className={cn(
				// One scroll-fade axis only: two scroll-fade utilities overwrite each other's mask, and
				// cn keeps both, so the winner would depend on stylesheet order.
				fadesVertically ? "scroll-fade-y" : "scroll-fade-x",
				"min-h-0 min-w-0 scrollbar-thin overflow-auto px-4 py-4 text-start font-mono leading-relaxed outline-none group-has-data-[slot=code-block-footer]/code-block:pb-2 group-has-data-[slot=code-block-header]/code-block:pt-2 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:py-3 group-data-[size=sm]/code-block:group-has-data-[slot=code-block-header]/code-block:pt-1.5 data-wrap:wrap-break-word data-wrap:whitespace-pre-wrap",
				className
			)}
			{...props}
		>
			<code
				data-slot="code-block-code"
				className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_1fr] in-data-wrap:min-w-0"
			>
				{lineNumbers && typeof children === "string"
					? children
							.replace(/\n$/, "")
							.split("\n")
							.map((line, index) => <CodeBlockLine key={index}>{line}</CodeBlockLine>)
					: children}
			</code>
		</pre>
	)
}

const codeBlockLineVariants = cva(
	"relative -mx-4 block min-h-lh px-4 group-data-[size=sm]/code-block:-mx-3 group-data-[size=sm]/code-block:px-3 before:min-w-6 before:text-end before:text-muted-foreground after:absolute after:start-1 after:top-0 after:text-muted-foreground after:select-none in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-3 in-data-numbered:[counter-increment:line] in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:supports-[content:counter(line)_/_'']:before:content-[counter(line)_/_'']",
	{
		variants: {
			variant: {
				default: "",
				added: "bg-foreground/5 after:content-['+']",
				removed: "bg-destructive/10 after:text-destructive after:content-['−']",
				highlighted: "bg-foreground/5",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	}
)

export type CodeBlockLineProps = React.ComponentProps<"span"> & VariantProps<typeof codeBlockLineVariants>

function CodeBlockLine({ className, variant = "default", children, ...props }: Readonly<CodeBlockLineProps>) {
	// An empty line holds a newline so copying a selection keeps blank lines.
	const empty =
		children === undefined ||
		children === null ||
		children === "" ||
		(Array.isArray(children) && children.length === 0)

	return (
		<span
			data-slot="code-block-line"
			data-variant={variant}
			className={cn(codeBlockLineVariants({ variant }), className)}
			{...props}
		>
			<span data-slot="code-block-line-content" className="min-w-0">
				{empty ? "\n" : children}
			</span>
		</span>
	)
}

function CodeBlockFooter({ className, ...props }: Readonly<React.ComponentProps<"div">>) {
	return (
		<div
			data-slot="code-block-footer"
			className={cn(
				"flex min-w-0 shrink-0 items-center gap-2 px-4 pb-4 text-muted-foreground group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pb-3",
				className
			)}
			{...props}
		/>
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
