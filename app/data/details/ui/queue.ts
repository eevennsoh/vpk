import type { ComponentDetail } from "@/app/data/component-detail-types";

export const QUEUE_DETAIL: ComponentDetail = {
	description:
		"A composable queue/task list with collapsible sections, status indicators, hover-revealed actions, and attachment badges. The default composer variant sits on top of a prompt input; variant=\"project-butter\" renders the separate collapsible sunken queue strip with a collapsed \"Next:\" preview, animated count feedback, and hover-action reorderable rows; variant=\"inline\" renders the agent's todo list inside its reply on Trace, like the shadcn Queue.",
	usage: `import {
  Queue,
  QueueSection,
  QueueSectionTrigger,
  QueueSectionLabel,
  QueueSectionContent,
  QueueList,
  QueueItem,
  QueueItemDragHandle,
  QueueItemIndicator,
  QueueItemContent,
  QueueItemDescription,
  QueueItemActions,
  QueueItemAction,
  QueueItemEditingBadge,
  QueueItemAttachment,
  QueueItemFile,
} from "@/components/ui/queue";

// Project butter (separate collapsible sunken strip)
<Queue variant="project-butter">
  <QueueSection defaultOpen={false}>
    <QueueSectionTrigger>
      <QueueSectionLabel
        count={3}
        label="Queued"
        nextPreview="Review pull request #42"
      />
    </QueueSectionTrigger>
    <QueueSectionContent>
      <QueueList onReorder={handleReorder}>
        <QueueItem itemId="pb-1">
          <div className="flex min-w-0 items-center gap-2">
            <QueueItemDragHandle aria-label="Reorder Review pull request #42" />
            <QueueItemIndicator />
            <QueueItemContent>Review pull request #42</QueueItemContent>
            <QueueItemActions>
              <QueueItemAction aria-label="Edit">…</QueueItemAction>
              <QueueItemAction aria-label="Send immediately">…</QueueItemAction>
              <QueueItemAction aria-label="Delete">…</QueueItemAction>
            </QueueItemActions>
          </div>
        </QueueItem>
      </QueueList>
    </QueueSectionContent>
  </QueueSection>
</Queue>`,
	props: [
		{
			name: "variant",
			type: '"composer" | "inline" | "project-butter"',
			default: '"composer"',
			description:
				"Queue only. Composer sits attached to a prompt input; project-butter renders the separate collapsible sunken queue strip with collapsed Next preview and reorderable hover-action rows; inline renders the parts on Trace inside a message.",
		},
		{
			name: "nextPreview / nextPreviewLabel",
			type: "ReactNode / string",
			default: 'undefined / "Next:"',
			description: "QueueSectionLabel, project-butter variant only. Truncated next-item preview shown when the strip is collapsed.",
		},
		{
			name: "isDragging / isEditing / isRemoving / isArriving",
			type: "boolean",
			default: "false",
			description: "QueueItem, project-butter variant only. Controls elevated drag styling, inline-editing state, exit collapse, and meteor-arrival slot reservation.",
		},
		{
			name: "status",
			type: '"running" | "error" | "pending"',
			description: "QueueItem, inline variant only. TraceLine status, such as running for the current todo.",
		},
		{
			name: "className",
			type: "string",
			description: "Additional classes applied to the root container.",
		},
	],
	subComponents: [
		{ name: "Queue", description: "Root container with variant styling (composer, project-butter sunken strip, or inline Trace)." },
		{ name: "QueueSection", description: "Collapsible section wrapper with controlled or uncontrolled open state." },
		{ name: "QueueSectionTrigger", description: "Clickable trigger button to expand and collapse the queued message list." },
		{ name: "QueueSectionLabel", description: "Summary label with optional animated count, icon, and collapsed Next preview (project-butter)." },
		{ name: "QueueSectionContent", description: "Collapsible content area within a queue section." },
		{ name: "QueueList", description: "Scrollable list container wrapping items in a ul. Supports isDragging and listRef in project-butter." },
		{ name: "QueueItem", description: "Individual list item with hover highlight, drag elevation, editing state, and group context for actions." },
		{ name: "QueueItemDragHandle", description: "Hover-revealed drag affordance (interactive pointer/keyboard button in project-butter)." },
		{ name: "QueueItemIndicator", description: "VPK-wrapped status dot icon. Pending uses icon subtle; completed uses icon disabled." },
		{ name: "QueueItemContent", description: "Primary item text with truncation tooltip (project-butter) and completed strikethrough." },
		{ name: "QueueItemDescription", description: "Secondary descriptive text aligned under item content, including drag-handle hover offset." },
		{ name: "QueueItemActions", description: "Container for hover- and focus-revealed action buttons." },
		{ name: "QueueItemAction", description: "Ghost icon button that appears on item hover or keyboard focus." },
		{ name: "QueueItemEditingBadge", description: "Neutral Lozenge displayed on a row while its queued prompt is being edited." },
		{ name: "QueueItemAttachment", description: "Flex-wrap container for file and image attachments." },
		{ name: "QueueItemFile", description: "File badge with paperclip icon and truncated filename." },
		{ name: "QueueItemImage", description: "Small thumbnail image (32x32) with rounded border." },
	],
	examples: [
		{
			title: "Project butter",
			description:
				"Separate collapsible sunken queue strip with a meteor arrival animation that increments the count, collapsed Next preview, and expandable rows reusing the hover-action experience (edit, send immediately, delete, and drag/keyboard reorder).",
			demoSlug: "queue-demo-project-butter",
		},
		{ title: "Inline", description: "The agent's todo list inside its reply, split into to do and completed (shadcn Queue).", demoSlug: "queue-demo-inline" },
		{ title: "Prompt queue", description: "Chat-style prompt queue with removable items, as used in agent team composers.", demoSlug: "queue-demo-prompt-queue" },
		{ title: "With actions", description: "Items with hover-revealed edit, send-immediately, and delete action buttons.", demoSlug: "queue-demo-with-actions" },
		{ title: "With attachments", description: "Items with file attachment badges.", demoSlug: "queue-demo-with-attachments" },
		{ title: "Minimal", description: "Simple flat list without collapsible sections.", demoSlug: "queue-demo-minimal" },
	],
};
