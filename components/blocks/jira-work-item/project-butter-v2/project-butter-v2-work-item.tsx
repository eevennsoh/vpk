"use client";

import { useState } from "react";
import type { WorkItemData } from "@/app/contexts/context-work-item-modal";
import { ProjectButterJiraWorkItem } from "@/components/blocks/jira-work-item/project-butter/project-butter-jira-work-item";
import { projectButterPersonAvatar } from "@/components/blocks/jira-work-item/project-butter/people";
import { BUTTER_V2_PULL_REQUESTS, BUTTER_V2_RELATED_ITEMS, BUTTER_V2_SESSIONS, BUTTER_V2_WORK_ITEM, BUTTER_V2_WORK_ITEM_CONTENT } from "./fixture";

const NO_SESSIONS = [] as const;
const ROOT_SCOPE = { catalog: BUTTER_V2_RELATED_ITEMS, parentType: "Epic" } as const;
const RELATED_SCOPE = { catalog: BUTTER_V2_RELATED_ITEMS, parentType: "Task" } as const;

export function ProjectButterV2WorkItem() {
	const [workItem, setWorkItem] = useState<WorkItemData>(BUTTER_V2_WORK_ITEM);
	const [autoFixEnabled, setAutoFixEnabled] = useState(false);
	const [autoMergeEnabled, setAutoMergeEnabled] = useState(false);
	const isRoot = workItem.code === BUTTER_V2_WORK_ITEM.code;
	const returnToWorkItem = () => setWorkItem(BUTTER_V2_WORK_ITEM);

	return (
		<section aria-label={`Work item ${workItem.code}`} className="flex size-full min-h-0 min-w-0 flex-col bg-surface" data-project-butter-v2-work-item="">
			<ProjectButterJiraWorkItem
				cloudAgentSelector
				developmentJourney={isRoot ? {
					autoFixEnabled,
					autoMergeEnabled,
					onAutoFixChange: setAutoFixEnabled,
					onAutoMergeChange: setAutoMergeEnabled,
					pullRequests: BUTTER_V2_PULL_REQUESTS,
				} : undefined}
				initialPreset="filled"
				initialSessions={isRoot ? BUTTER_V2_SESSIONS : NO_SESSIONS}
				inlineSessionReplies
				layout="v2"
				onClose={returnToWorkItem}
				onCreateAgent={() => window.open("/studio", "_blank", "noopener,noreferrer")}
				open
				openRelatedItem={(key) => {
					if (key === BUTTER_V2_WORK_ITEM.code) return returnToWorkItem;
					const item = BUTTER_V2_RELATED_ITEMS.find((candidate) => candidate.key === key);
					if (!item) return undefined;
					return () => setWorkItem({
						code: item.key,
					parent: { code: BUTTER_V2_WORK_ITEM.code, title: BUTTER_V2_WORK_ITEM.title },
						priority: item.priority,
						assignee: { name: item.assignee, avatarUrl: projectButterPersonAvatar(item.assignee) },
						status: item.status,
						title: item.summary,
					});
				}}
				placeholders={BUTTER_V2_WORK_ITEM_CONTENT}
				relatedScope={isRoot ? ROOT_SCOPE : RELATED_SCOPE}
				shell="gallery"
				showAgentReplyProgress
				workItem={workItem}
			/>
		</section>
	);
}
