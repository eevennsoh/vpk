"use client";

import { useId, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import AddIcon from "@atlaskit/icon/core/add";
import { Avatar } from "@/components/ui/avatar";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * The persistent hexagon + used wherever an agent can be added. Menus can
 * supply their active row highlight for mouse and arrow-key navigation.
 */
export function AgentAddVisual({ className, highlighted, selected = false, style }: Readonly<{ className?: string; highlighted?: boolean; selected?: boolean; style?: CSSProperties }>) {
	return (
		<span data-slot="jira-issue-add-agent-visual" className={cn("flex size-6 shrink-0", className)} style={style}>
			<Avatar aria-hidden animate={false} shape="hexagon" size="sm" borderTone={selected ? "selected" : "default"}>
				<span className={cn(
					"flex size-full items-center justify-center text-icon-subtlest transition-colors duration-fast ease-out-practical motion-reduce:transition-none",
					highlighted ? "bg-bg-neutral-subtle-hovered" : "bg-bg-neutral-subtle",
					highlighted === undefined && "group-hover/butter-add-agent-trigger:bg-bg-neutral-subtle-hovered",
					"group-focus-visible/butter-add-agent-trigger:bg-bg-neutral-subtle-hovered group-active/butter-add-agent-trigger:bg-bg-neutral-subtle-pressed group-aria-expanded/butter-add-agent-trigger:bg-bg-selected group-aria-expanded/butter-add-agent-trigger:text-icon-selected",
				)}>
					<AddIcon label="" size="small" color="currentColor" />
				</span>
			</Avatar>
		</span>
	);
}

/** Hexagonal trigger and popover for an agent picker supplied by the host. */
export function AgentAdd({ children, disabled = false, label = "Add agent", onOpenChange, open, triggerRef, visualClassName }: Readonly<{
	children: ReactNode;
	disabled?: boolean;
	label?: string;
	onOpenChange: (open: boolean) => void;
	open: boolean;
	triggerRef?: RefObject<HTMLButtonElement | null>;
	visualClassName?: string;
}>) {
	const [tooltipOpen, setTooltipOpen] = useState(false);
	const tooltipId = useId();
	return (
		<Popover open={open} onOpenChange={(nextOpen) => {
			if (nextOpen) setTooltipOpen(false);
			onOpenChange(nextOpen);
		}}>
			<Tooltip open={tooltipOpen && !open} onOpenChange={setTooltipOpen}>
				<TooltipTrigger render={<PopoverTrigger render={<button ref={triggerRef} disabled={disabled} type="button" aria-label={label} aria-describedby={tooltipOpen && !open ? tooltipId : undefined} className="group/butter-add-agent-trigger relative inline-flex size-6 items-center justify-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} />} />}>
					<AgentAddVisual className={visualClassName} selected={open} />
				</TooltipTrigger>
				<TooltipContent id={tooltipId} role="tooltip" side="top" sideOffset={8}>Add agent</TooltipContent>
			</Tooltip>
			{children}
		</Popover>
	);
}
