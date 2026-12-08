"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";

import { RelativeTime } from "@/components/ui/elapsed-time";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { describeRelativeTimeLabel } from "@/lib/elapsed-time";

const timestampFormatter = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Kuala_Lumpur",
});

export function RelativeTimestampTooltip({ children, label, timestampMs, ...triggerProps }: Readonly<Omit<ComponentProps<"span">, "children" | "aria-describedby"> & {
	children: ReactNode;
	label?: string;
	timestampMs?: number;
}>) {
	const [open, setOpen] = useState(false);
	const tooltipId = useId();
	const hasExactTime = typeof timestampMs === "number" && Number.isFinite(timestampMs);
	const relativeLabel = describeRelativeTimeLabel(label ?? "", timestampMs)
		?? (hasExactTime ? <RelativeTime format="long" timestampMs={timestampMs} /> : label || undefined);
	if (relativeLabel === undefined) return <span {...triggerProps}>{children}</span>;
	return (
		<Tooltip onOpenChange={setOpen} open={open}>
			<TooltipTrigger render={<span {...triggerProps} aria-describedby={open ? tooltipId : undefined} tabIndex={0} />}>
				{children}
			</TooltipTrigger>
			<TooltipContent id={tooltipId} positionerClassName="z-[650]" role="tooltip" side="bottom">
				Last run {relativeLabel}{hasExactTime ? <> · {timestampFormatter.format(timestampMs)}</> : null}
			</TooltipContent>
		</Tooltip>
	);
}
