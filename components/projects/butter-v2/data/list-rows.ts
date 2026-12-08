import type { JiraListRowData } from "@/components/blocks/jira-list";

export const BUTTER_V2_LIST_ROWS: readonly JiraListRowData[] = [
	{
		issueKey: "DEMO-101",
		summary: "Keep the checkout draft available when a payment confirmation takes longer than expected",
		issueType: "story",
		status: "In progress",
		priority: "major",
		storyPoints: 3,
	},
	{
		issueKey: "DEMO-102",
		summary: "Add an empty state for payment history",
		issueType: "task",
		status: "To do",
		priority: "medium",
		storyPoints: 2,
	},
	{
		issueKey: "DEMO-103",
		summary: "Fix keyboard focus after dismissing the receipt preview",
		issueType: "bug",
		status: "Done",
		priority: "medium",
		storyPoints: 1,
	},
];
