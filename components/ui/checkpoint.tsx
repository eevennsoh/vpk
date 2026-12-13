"use client"

// oxlint-disable react-doctor/no-multi-comp -- Checkpoint parts compose one Marker pattern.

import * as React from "react"
import BookWithBookmarkIcon from "@atlaskit/icon/core/book-with-bookmark"

import { Button, type ButtonProps } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type CheckpointProps = React.ComponentProps<"div">

function Checkpoint({ className, children, ...props }: Readonly<CheckpointProps>) {
	return (
		<Marker data-slot="checkpoint" variant="separator" {...props}>
			<MarkerContent className={cn("inline-flex items-center gap-2", className)}>
				{children}
			</MarkerContent>
		</Marker>
	)
}

export type CheckpointIconProps = React.ComponentProps<"span">

function CheckpointIcon({ children, ...props }: Readonly<CheckpointIconProps>) {
	return (
		<MarkerIcon {...props}>
			{children ?? <Icon className="shrink-0" render={<BookWithBookmarkIcon label="" size="medium" spacing="none" />} />}
		</MarkerIcon>
	)
}

export type CheckpointTriggerProps = ButtonProps & {
	tooltip?: string
}

function CheckpointTrigger({
	variant = "outline",
	size = "compact",
	tooltip,
	children,
	...props
}: Readonly<CheckpointTriggerProps>) {
	const button = <Button size={size} type="button" variant={variant} {...props} />

	if (!tooltip) {
		return React.cloneElement(button, undefined, children)
	}

	return (
		<Tooltip>
			<TooltipTrigger render={button}>{children}</TooltipTrigger>
			<TooltipContent>{tooltip}</TooltipContent>
		</Tooltip>
	)
}

export { Checkpoint, CheckpointIcon, CheckpointTrigger }
