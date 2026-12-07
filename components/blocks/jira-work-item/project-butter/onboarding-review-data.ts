import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { PROJECT_BUTTER_VIEWER } from "@/components/blocks/jira-work-item/project-butter/people";

const ONBOARDING_REVIEW_MESSAGE = [
	"I reviewed onboarding from sign-up through the first in-product action. Account setup is where I’d focus the next pass, especially what happens after a failed submission.",
	"",
	"- **Validation and recovery.** Each error should tell people how to fix the field, for example, ‘Enter a work email address.’ Keep the values they already entered so they can correct the error and retry.",
	"- **Keyboard and screen reader flow.** The step controls are reachable with Tab. When submission fails, move focus to the error summary and link each error to the field that needs attention.",
	"",
	"**Verification plan.** Submit an empty form, correct an invalid field using only the keyboard, then retry. Check that the error summary is announced, entered values are preserved, and the progress indicator still shows the account setup step.",
].join("\n");

export const PROJECT_BUTTER_ONBOARDING_REVIEW = {
	title: "Review the onboarding flow",
	message: ONBOARDING_REVIEW_MESSAGE,
	activityReplies: [
		{ id: "onboarding-cursor-review", author: "Cursor", minutesAfter: 1, visibility: "public", body: ONBOARDING_REVIEW_MESSAGE },
		{ id: "onboarding-cursor-reply-1", author: "Annie Cook", minutesAfter: 5, visibility: "public", body: "Venn, did you check whether the form keeps what people entered?" },
		{ id: "onboarding-cursor-reply-2", author: PROJECT_BUTTER_VIEWER.name, minutesAfter: 6, visibility: "public", body: "Yes. The values stay in the form after a failed submission. The error messages still need to tell people what to change before they retry." },
		{ id: "onboarding-cursor-reply-3", author: "Annie Cook", minutesAfter: 7, visibility: "public", body: "Have you considered where focus goes after a failed submission?" },
		{ id: "onboarding-cursor-reply-4", author: PROJECT_BUTTER_VIEWER.name, minutesAfter: 9, visibility: "public", body: "The step controls are reachable by keyboard, but the error summary needs focus." },
		{ id: "onboarding-cursor-reply-5", author: "Annie Cook", minutesAfter: 10, visibility: "public", body: "Thanks. Let's include both fixes in the next pass." },
	],
} as const satisfies Pick<ProjectButterSessionItem, "title" | "message" | "activityReplies">;
