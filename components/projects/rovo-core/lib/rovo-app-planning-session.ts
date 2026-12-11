import { parsePlanWidgetPayload } from "@/components/projects/shared/lib/plan-widget";

interface PlanningSessionMessagePart {
	type: string;
	text?: string;
	data?: unknown;
}

interface PlanningSessionMessage {
	id: string;
	role: string;
	parts: PlanningSessionMessagePart[];
}

export interface RovoAppPlanningArtifacts {
	hasGeneratedPlan: boolean;
	isAwaitingClarificationAnswers: boolean;
	latestAssistantMessage: PlanningSessionMessage | null;
}

export function getLatestRovoAppAssistantMessageId(
	messages: ReadonlyArray<PlanningSessionMessage>,
): string | null {
	for (let index = messages.length - 1; index >= 0; index -= 1) {
		const message = messages[index];
		if (message.role !== "assistant") {
			continue;
		}

		return message.id;
	}

	return null;
}

function narrowWidgetData(
	part: PlanningSessionMessagePart,
): { type?: unknown; payload?: unknown } | null {
	if (part.type !== "data-widget-data") {
		return null;
	}
	return part.data && typeof part.data === "object"
		? (part.data as { type?: unknown; payload?: unknown })
		: null;
}

export function getRovoAppPlanningArtifactsSinceBaseline(
	messages: ReadonlyArray<PlanningSessionMessage>,
	baselineAssistantMessageId: string | null,
): RovoAppPlanningArtifacts {
	const baselineIndex =
		typeof baselineAssistantMessageId === "string" && baselineAssistantMessageId.trim().length > 0
			? messages.findIndex((message) => message.id === baselineAssistantMessageId)
			: -1;
	const nextMessages =
		baselineIndex >= 0 ? messages.slice(baselineIndex + 1) : [...messages];
	const latestAssistantMessage = nextMessages.findLast(
		(message) => message.role === "assistant",
	) ?? null;
	// A plan is whatever the plan card renders: Rovo's own plans are prose with no task list.
	const latestPlanPayload = nextMessages.findLast((message) =>
		message.role === "assistant" &&
		message.parts.some((part) => {
			const widgetData = narrowWidgetData(part);
			return (
				widgetData?.type === "plan" &&
				parsePlanWidgetPayload(widgetData.payload) !== null
			);
		}),
	);
	const latestQuestionCard = nextMessages.findLast((message) =>
		message.role === "assistant" &&
		message.parts.some((part) => {
			const widgetData = narrowWidgetData(part);
			const payload = widgetData?.payload;
			return (
				widgetData?.type === "question-card" &&
				typeof payload === "object" &&
				payload !== null
			);
		}),
	);

	return {
		hasGeneratedPlan: Boolean(latestPlanPayload),
		isAwaitingClarificationAnswers: Boolean(latestQuestionCard),
		latestAssistantMessage,
	};
}
