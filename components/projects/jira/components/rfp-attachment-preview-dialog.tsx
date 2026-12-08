"use client";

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
	const title = attachment?.displayName ?? attachment?.name ?? "Draft attachment";

	return (
		<Dialog open={Boolean(attachment)} onOpenChange={onOpenChange}>
			<DialogContent
				className="z-[503]"
				overlayProps={{ className: "z-[503]" }}
				size="lg"
			>
				<DialogHeader>
					<DialogTitle className="pr-8">{title}</DialogTitle>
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
