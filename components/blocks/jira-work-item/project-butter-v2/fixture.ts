import type { WorkItemData } from "@/app/contexts/context-work-item-modal";
import { PROJECT_BUTTER_ATTACHMENTS } from "@/components/blocks/jira-work-item/project-butter/attachment-data";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { projectButterPersonAvatar } from "@/components/blocks/jira-work-item/project-butter/people";
import type { ProjectButterPlaceholderMap, ProjectButterWorkItemPlaceholder } from "@/components/blocks/jira-work-item/project-butter/placeholder-fill";
import type { ProjectButterRelatedSearchItem } from "@/components/blocks/jira-work-item/project-butter/related-model";
import type { PullRequestProps } from "@/components/blocks/pull-request/components/pull-request-types";

const ASSIGNEE = "Annika Rangarajan";
const REPORTER = "Andrea Wilson";

export const BUTTER_V2_WORK_ITEM = {
	code: "R1S-14",
	title: "Generate exterior lighting system design spec",
	status: "Backlog",
	priority: "Medium",
	assignee: { name: ASSIGNEE, avatarUrl: projectButterPersonAvatar(ASSIGNEE) },
	reporter: { name: REPORTER, avatarUrl: projectButterPersonAvatar(REPORTER) },
	dueDate: "2026-04-18T12:00:00.000Z",
} satisfies WorkItemData;

export const BUTTER_V2_PULL_REQUESTS: readonly PullRequestProps[] = [{
	number: 1901,
	title: BUTTER_V2_WORK_ITEM.title,
	status: "Open",
	author: { name: ASSIGNEE, avatarUrl: projectButterPersonAvatar(ASSIGNEE), assistedBy: { name: "Codex", brandName: "openai-codex" } },
	branch: "r1s-14/exterior-lighting-spec",
	targetBranch: "main",
	repository: "r1s-design/lighting",
	additions: 124,
	deletions: 8,
	filesChanged: 4,
	reviewers: { approved: 0, total: 2 },
}];

const children: ProjectButterWorkItemPlaceholder["children"] = [
	{ key: "R1S-21", summary: "Define daytime running light animation states", status: "To do", priority: "High", assignee: "Andrew Park" },
	{ key: "R1S-22", summary: "Validate adaptive headlamp transitions", status: "In progress", priority: "Medium", assignee: "Brooke Hadwor" },
	{ key: "R1S-23", summary: "Specify rear light bar behavior", status: "In progress", priority: "Low", assignee: "Claire Harrington" },
	{ key: "R1S-24", summary: "Document market-specific lighting rules", status: "Done", priority: "Medium", assignee: "Belle Adams" },
];

const linked: ProjectButterWorkItemPlaceholder["linked"] = [
	{ key: "R1S-3", summary: "Review exterior lighting requirements", status: "In progress", priority: "High", assignee: "Sarah Lim", relationship: "Relates to" },
	{ key: "R1S-8", summary: "Confirm lighting test coverage", status: "To do", priority: "High", assignee: "Marcus Kim", relationship: "Blocks" },
	{ key: "R1S-16", summary: "Finalize exterior electrical interfaces", status: "Done", priority: "Medium", assignee: "Andrew Park", relationship: "Blocked by" },
	{ key: "R1S-19", summary: "Prepare design review materials", status: "To do", priority: "Low", assignee: "Claire Harrington", relationship: "Relates to" },
];

export const BUTTER_V2_RELATED_ITEMS: readonly ProjectButterRelatedSearchItem[] = [...children, ...linked].map((item) => ({
	...item,
	id: item.key,
	status: item.status === "In review" ? "In progress" : item.status,
	workType: "Task",
}));

const attachmentNames = [
	"Exterior lighting design brief", "Rear light bar rendering.png", "Vehicle lighting requirements", "Adaptive headlamp walkthrough",
	"Daytime running light states.png", "Regional lighting rules.pdf", "Design review notes", "Exterior lighting review recording",
	"Front lighting concept", "Front lamp assembly.png", "Light output test matrix", "Headlamp transition walkthrough",
	"Rear lighting concept.png", "Market requirements checklist.pdf", "Test results summary", "Design review playback",
	"Lighting design references", "Rear lamp assembly.png", "Electrical interface checklist", "Signal timing walkthrough",
];

export const BUTTER_V2_WORK_ITEM_CONTENT = {
	[BUTTER_V2_WORK_ITEM.code]: {
		description: "",
		reporter: REPORTER,
		labels: ["lighting", "design-spec"],
		components: ["Exterior systems"],
		fixVersion: "R1S Design",
		acceptanceCriteria: "",
		costCenter: "RD-100-ENGINEERING",
		children,
		linked,
		attachments: attachmentNames.map((name, index) => {
			const { kind, previewSrc } = PROJECT_BUTTER_ATTACHMENTS[index % PROJECT_BUTTER_ATTACHMENTS.length];
			const day = String(26 - index).padStart(2, "0");
			return { id: `r1s-14-attachment-${index + 1}`, name, kind, previewSrc, dateAdded: `2026-11-${day}T12:00:00.000Z`, addedBy: REPORTER };
		}),
		comments: [
			{ id: "lighting-design-review", author: REPORTER, markdown: "The four child work items cover headlamp transitions, daytime animations, the rear light bar, and market-specific rules.", timestamp: "1h ago", ageMs: 3_600_000 },
			{ id: "lighting-validation", author: "Sarah Lim", markdown: "Please include the transition timing and the requirements for each market in the design spec.", timestamp: "1d ago", ageMs: 86_400_000, replies: [
				{ id: "lighting-validation-reply", author: ASSIGNEE, markdown: "I’ll document those with the validation cases for the design review." },
			] },
		],
	},
} satisfies ProjectButterPlaceholderMap;

const SESSION_TIME = Date.UTC(2026, 11, 9, 3);
const INVOKER = { name: REPORTER, avatarSrc: projectButterPersonAvatar(REPORTER) };

export const BUTTER_V2_SESSIONS: readonly ProjectButterSessionItem[] = [
	{ id: "r1s-codex", title: "Draft exterior lighting design spec", agent: { id: "codex", name: "Codex", brandName: "openai-codex" }, invokedBy: INVOKER, invokedAtMs: SESSION_TIME, role: "owner", host: "cloud", state: "running", timeLabel: "Dec 9", message: "I’m drafting the design spec from the lighting requirements and child work items." },
	{ id: "r1s-claude", title: "Review adaptive headlamp requirements", agent: { id: "claude", name: "Claude", brandName: "claude" }, invokedBy: INVOKER, invokedAtMs: SESSION_TIME - 60_000, role: "owner", host: "cloud", state: "needs-input", timeLabel: "Dec 9", message: "Which transitions should we prioritize for the first design review?" },
	{ id: "r1s-cursor", title: "Trace rear light bar behavior", agent: { id: "cursor", name: "Cursor", brandName: "cursor" }, invokedBy: INVOKER, invokedAtMs: SESSION_TIME - 120_000, role: "viewer", host: "cloud", state: "complete", timeLabel: "Dec 9", message: "The rear light bar behavior is ready for validation against the linked work." },
	{ id: "r1s-figma", title: "Prepare lighting design review", agent: { id: "figma", name: "Figma", brandName: "figma" }, invokedBy: INVOKER, invokedAtMs: SESSION_TIME - 180_000, role: "owner", host: "cloud", state: "complete", timeLabel: "Dec 9", message: "The design review materials are ready to compare with the current spec." },
	{ id: "r1s-canva", title: "Create the design review assets", agent: { id: "canva", name: "Canva", brandName: "canva" }, invokedBy: INVOKER, invokedAtMs: SESSION_TIME - 240_000, role: "owner", host: "cloud", state: "needs-input", timeLabel: "Dec 9", message: "Please confirm which lighting concepts to include in the review." },
];
