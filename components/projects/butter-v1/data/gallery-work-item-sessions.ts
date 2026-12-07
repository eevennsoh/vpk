import { PROJECT_BUTTER_SESSION_EPOCH, PROJECT_BUTTER_SESSIONS, type ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { matchingAgentSessions } from "@/components/blocks/agent-assignment/components/session-choice-items";
import { projectButterPersonAvatar } from "@/components/blocks/jira-work-item/project-butter/people";
import { BUTTER_PAY_CURRENT_USER } from "@/components/projects/butter-v1/data/current-user";

export const BUTTER_GALLERY_SESSIONS: readonly ProjectButterSessionItem[] = PROJECT_BUTTER_SESSIONS.map((session) => ({
	...session,
	invokedBy: { name: BUTTER_PAY_CURRENT_USER.name, avatarSrc: BUTTER_PAY_CURRENT_USER.avatarSrc },
	role: "owner",
}));

/** The same work item when each agent has only one session to continue: its newest. */
export const BUTTER_GALLERY_SINGLE_SESSIONS: readonly ProjectButterSessionItem[] = BUTTER_GALLERY_SESSIONS.filter((session) => {
	const continuable = matchingAgentSessions({ id: session.agent.id ?? session.agent.name, name: session.agent.name }, BUTTER_GALLERY_SESSIONS, { includeCompleted: true });
	return !continuable.includes(session) || continuable[0] === session;
});

const ONBOARDING_REVIEW_MESSAGE = [
	"I reviewed onboarding from sign-up through the first in-product action. Account setup is where I’d focus the next pass, especially what happens after a failed submission.",
	"",
	"- **Validation and recovery.** Each error should tell people how to fix the field, for example, ‘Enter a work email address.’ Keep the values they already entered so they can correct the error and retry.",
	"- **Keyboard and screen reader flow.** The step controls are reachable with Tab. When submission fails, move focus to the error summary and link each error to the field that needs attention.",
	"",
	"**Verification plan.** Submit an empty form, correct an invalid field using only the keyboard, then retry. Check that the error summary is announced, entered values are preserved, and the progress indicator still shows the account setup step.",
].join("\n");

export const BUTTER_WORK_ITEM_SESSIONS: readonly ProjectButterSessionItem[] = [...BUTTER_GALLERY_SESSIONS
	.filter((session) => session.id === "butter-coding" || session.id === "butter-cursor-forecast")
	.map<ProjectButterSessionItem>((session) => session.id === "butter-coding" ? {
		...session,
		invokedBy: PROJECT_BUTTER_SESSIONS.find(({ id }) => id === session.id)?.invokedBy,
		role: "viewer",
		title: "Implement onboarding step validation",
		message: "I reviewed the onboarding requirements. Should I start with account setup validation or the progress indicator?",
	} : {
		...session,
		title: "Review the onboarding flow",
		message: ONBOARDING_REVIEW_MESSAGE,
		activityReplies: [
			{ id: "onboarding-cursor-review", author: session.agent.name, minutesAfter: 1, visibility: "public", body: ONBOARDING_REVIEW_MESSAGE },
			{ id: "onboarding-cursor-reply-1", author: "Annie Cook", minutesAfter: 5, visibility: "public", body: "Venn, did you check whether the form keeps what people entered?" },
			{ id: "onboarding-cursor-reply-2", author: BUTTER_PAY_CURRENT_USER.name, minutesAfter: 6, visibility: "public", body: "Yes. The values stay in the form after a failed submission. The error messages still need to tell people what to change before they retry." },
			{ id: "onboarding-cursor-reply-3", author: "Annie Cook", minutesAfter: 7, visibility: "public", body: "Have you considered where focus goes after a failed submission?" },
			{ id: "onboarding-cursor-reply-4", author: BUTTER_PAY_CURRENT_USER.name, minutesAfter: 9, visibility: "public", body: "The step controls are reachable by keyboard, but the error summary needs focus." },
			{ id: "onboarding-cursor-reply-5", author: "Annie Cook", minutesAfter: 10, visibility: "public", body: "Thanks. Let's include both fixes in the next pass." },
		],
	}),
	{
		id: "butter-marcus-accessibility",
		invokedAtMs: PROJECT_BUTTER_SESSION_EPOCH - 45 * 60 * 1000,
		title: "Check onboarding accessibility",
		agent: { id: "claude", name: "Claude", brandName: "claude" },
		invokedBy: { name: "Marcus Kim", avatarSrc: projectButterPersonAvatar("Marcus Kim") },
		role: "viewer",
		host: "cloud",
		state: "running",
		timeLabel: "45m ago",
		message: "I’m checking keyboard navigation and error recovery across the onboarding steps.",
	},
	{
		id: "butter-sarah-onboarding-copy",
		invokedAtMs: PROJECT_BUTTER_SESSION_EPOCH - 90 * 60 * 1000,
		title: "Review onboarding copy",
		agent: { id: "cursor", name: "Cursor", brandName: "cursor" },
		invokedBy: { name: "Sarah Lim", avatarSrc: projectButterPersonAvatar("Sarah Lim") },
		role: "viewer",
		host: "cloud",
		state: "complete",
		timeLabel: "1h ago",
		message: "I reviewed the setup copy and noted where the instructions can be clearer.",
	},
];
