"use client";

import CloseIcon from "@atlaskit/icon/core/close";
import ChevronRightIcon from "@atlaskit/icon/core/chevron-right";
import EyeOpenIcon from "@atlaskit/icon/core/eye-open";
import LockUnlockedIcon from "@atlaskit/icon/core/lock-unlocked";
import ShowMoreHorizontalIcon from "@atlaskit/icon/core/show-more-horizontal";
import ShrinkDiagonalIcon from "@atlaskit/icon/core/shrink-diagonal";
import ThumbsUpIcon from "@atlaskit/icon/core/thumbs-up";
import type { WorkItemData } from "@/app/contexts/context-work-item-modal";
import { ProjectButterBreadcrumb, ProjectButterV2Breadcrumb } from "@/components/blocks/jira-work-item/project-butter/project-butter-breadcrumb";
import { ProjectButterSummary } from "@/components/blocks/jira-work-item/project-butter/project-butter-summary";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProjectButterStatus } from "@/components/blocks/jira-work-item/project-butter/project-butter-status";
import type { ProjectButterContent } from "@/components/blocks/jira-work-item/project-butter/use-project-butter-content";
import type { ProjectButterPresentation } from "@/components/blocks/jira-work-item/project-butter/presentation";
import { cn } from "@/lib/utils";

interface ProjectButterHeaderProps {
	content: ProjectButterContent;
	layout?: "default" | "v2";
	onClose: () => void;
	onPresentationChange: (presentation: ProjectButterPresentation) => void;
	openParent?: () => void;
	presentation: ProjectButterPresentation;
	showFullScreenClose?: boolean;
	workItem?: WorkItemData;
}

function ProjectButterHeaderActions({ content }: Readonly<Pick<ProjectButterHeaderProps, "content">>) {
	return (
		<div className="flex shrink-0 items-center gap-2">
			<ProjectButterStatus appearance="lozenge" content={content} />
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label="More work item actions" className="[&_svg]:text-icon-subtle aria-expanded:[&_svg]:text-icon-subtle" size="icon" type="button" variant="outline" />}><ShowMoreHorizontalIcon label="" size="small" /></DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="max-h-[var(--available-height)] w-72" positionerClassName="z-[650]">
					<DropdownMenuItem>Log work</DropdownMenuItem>
					<DropdownMenuItem onSelect={() => content.setFlagged(!content.flagged)}>{content.flagged ? "Remove flag" : "Add flag"}</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<EyeOpenIcon label="" size="small" />} onSelect={() => content.setWatching(!content.watching)}>{content.watching ? "Stop watching (4)" : "Start watching (4)"}</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<ThumbsUpIcon label="" size="small" />}>Add vote (2)</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<LockUnlockedIcon label="" size="small" />}>Add restriction</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<ChevronRightIcon label="" size="small" />}>Select cover</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<ChevronRightIcon label="" size="small" />}>Classify work item</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem>Clone</DropdownMenuItem>
					<DropdownMenuItem>Move</DropdownMenuItem>
					<DropdownMenuItem>Convert to subtask</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<DropdownMenuShortcut>⌘K</DropdownMenuShortcut>}>Open command palette</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem>Archive</DropdownMenuItem>
					<DropdownMenuItem>Delete</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem>Connect Slack channel</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem>Print</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<ChevronRightIcon label="" size="small" />}>Export to</DropdownMenuItem>
					<DropdownMenuItem elemAfter={<ChevronRightIcon label="" size="small" />}>Share</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem>Give feedback</DropdownMenuItem>
					<DropdownMenuItem>Switch to classic experience</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}

function ProjectButterWindowActions({ onClose, onPresentationChange, presentation, showFullScreenClose }: Readonly<Pick<ProjectButterHeaderProps, "onClose" | "onPresentationChange" | "presentation" | "showFullScreenClose">>) {
	if (presentation === "full-screen" && !showFullScreenClose) return null;

	return (
		<div className="flex shrink-0 items-center gap-1">
			{presentation === "modal" ? (
				<Button aria-label="Collapse work item" onClick={() => onPresentationChange("side-panel")} size="icon" type="button" variant="ghost">
					<ShrinkDiagonalIcon label="" />
				</Button>
			) : null}
			<Button aria-label="Close Project butter work item" onClick={onClose} size="icon" type="button" variant="ghost"><CloseIcon label="" /></Button>
		</div>
	);
}

export function ProjectButterHeader({ content, layout = "default", onClose, onPresentationChange, openParent, presentation, showFullScreenClose = false, workItem }: Readonly<ProjectButterHeaderProps>) {
	const sidePanel = presentation === "side-panel";
	const code = workItem?.code ?? "VITA-1";
	const actionsInKeyRow = layout === "v2" && !sidePanel;
	const actions = <ProjectButterHeaderActions content={content} />;
	return (
		<header className="group/butter-header relative shrink-0">
			{sidePanel ? null : (
				<div className="flex min-h-8 items-center justify-between gap-2 px-6 pt-6" data-project-butter-header-key-row>
					{actionsInKeyRow ? <ProjectButterV2Breadcrumb code={code} openParent={openParent} parentCode={workItem?.parent?.code} /> : (
						<ProjectButterBreadcrumb aligned code={code} parent={content.detailFields.parent} summary={content.summary} />
					)}
					{actionsInKeyRow ? actions : (
						<ProjectButterWindowActions
							onClose={onClose}
							onPresentationChange={onPresentationChange}
							presentation={presentation}
							showFullScreenClose={showFullScreenClose}
						/>
					)}
				</div>
			)}
			<div className={cn("min-w-0 px-6", actionsInKeyRow ? "pb-2" : sidePanel ? "pt-6 pb-6" : "pt-4 pb-6")}>
				{sidePanel ? <ProjectButterBreadcrumb code={code} parent={content.detailFields.parent} summary={content.summary} /> : null}
				<div className={cn("flex min-w-0 items-start gap-2", sidePanel ? "flex-col gap-3" : null)}>
					<div className="flex h-8 min-w-0 flex-1 items-center gap-2.5">
						<ProjectButterSummary content={content} key={workItem?.code ?? "reference"} />
					</div>
					{actionsInKeyRow ? null : actions}
				</div>
			</div>
		</header>
	);
}
