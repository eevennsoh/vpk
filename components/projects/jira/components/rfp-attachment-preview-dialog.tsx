"use client";

import { useRef } from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { WorkItemAttachment } from "@/app/contexts/context-work-item-modal";

interface RfpAttachmentPreviewDialogProps {
	attachment: WorkItemAttachment | null;
	onOpenChange: (open: boolean) => void;
}

export function RfpAttachmentPreviewDialog({
	attachment,
	onOpenChange,
}: Readonly<RfpAttachmentPreviewDialogProps>) {
	const titleRef = useRef<HTMLHeadingElement>(null);
	const title = attachment?.displayName ?? attachment?.name ?? "Draft attachment";

	return (
		<Dialog open={Boolean(attachment)} onOpenChange={onOpenChange}>
			<DialogContent
				className="z-[503]"
				initialFocus={titleRef}
				overlayProps={{ className: "z-[503]" }}
				size="lg"
			>
				<DialogHeader>
					<DialogTitle
						ref={titleRef}
						className="mr-8 w-fit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focused"
						tabIndex={-1}
					>
						{title}
					</DialogTitle>
				</DialogHeader>
				<iframe
					className="block h-[60dvh] w-full border-0 bg-surface"
					sandbox=""
					srcDoc={attachment?.previewHtml}
					title={title}
				/>
			</DialogContent>
		</Dialog>
	);
}
