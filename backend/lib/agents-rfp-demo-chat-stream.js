"use strict";

const { getAiSdk } = require("./ai-sdk-runtime");
const {
	RFP_DEMO_QUESTION_TOOL_CALL_ID,
	buildAgentsRfpDemoAnswerTrace,
	buildAgentsRfpDemoAgentCreationConfirmationText,
	buildAgentsRfpDemoAgentCreationTrace,
	buildAgentsRfpDemoAgentResultPayload,
	buildAgentsRfpDemoQualificationIntro,
	buildAgentsRfpDemoQualificationTrace,
	buildAgentsRfpDemoQuestionCardPayload,
	extractAgentsRfpDemoSelectedKnowledge,
	getAgentsRfpDemoPreloadDelayMs,
	getAgentsRfpDemoToolCallDelayMs,
} = require("./agents-rfp-demo-chat");
const { buildQuestionMetaFromQuestionCardPayload: defaultBuildQuestionMetaFromQuestionCardPayload } = require("./ai-gateway-deferred-tools");
const { createRouteDecisionPart } = require("./route-decision");
const { getNonEmptyString } = require("./shared-utils");

function requireFunction(name, value) {
	if (typeof value !== "function") {
		throw new Error(`createAgentsRfpDemoChatStreamOwner requires ${name}`);
	}
	return value;
}

function waitForAgentsRfpDemoTraceDelay(delayMs) {
	return new Promise((resolve) => {
		setTimeout(resolve, delayMs);
	});
}

function createAgentsRfpDemoThinkingEventPart(step, phase) {
	const timestamp = new Date().toISOString();
	const part = {
		type: "data-thinking-event",
		id: `${step.toolCallId}-${phase}`,
		data: {
			eventId: `${step.toolCallId}-${phase}`,
			phase,
			toolName: step.toolName,
			label: step.label,
			toolCallId: step.toolCallId,
			timestamp,
		},
	};

	if (phase === "start" && step.input !== undefined) {
		part.data.input = step.input;
	}
	if (phase === "result") {
		part.data.output = step.output ?? step.outputPreview ?? "Completed.";
		if (step.outputPreview) {
			part.data.outputPreview = step.outputPreview;
		}
	}

	return part;
}

function createAgentsRfpDemoChatStreamOwner({
	agentsRfpDemoStateManager,
	updateAgentsRfpDemoState,
	buildQuestionMetaFromQuestionCardPayload = defaultBuildQuestionMetaFromQuestionCardPayload,
	createUIMessageStream,
	pipeUIMessageStreamToResponse,
	requestUserInputQuestionMetaStore,
	waitForTraceDelay = waitForAgentsRfpDemoTraceDelay,
} = {}) {
	if (!createUIMessageStream || !pipeUIMessageStreamToResponse) {
		const aiSdk = getAiSdk();
		createUIMessageStream ||= aiSdk.createUIMessageStream;
		pipeUIMessageStreamToResponse ||= aiSdk.pipeUIMessageStreamToResponse;
	}

	requireFunction("agentsRfpDemoStateManager.readState", agentsRfpDemoStateManager?.readState);
	requireFunction("updateAgentsRfpDemoState", updateAgentsRfpDemoState);
	requireFunction("buildQuestionMetaFromQuestionCardPayload", buildQuestionMetaFromQuestionCardPayload);
	requireFunction("createUIMessageStream", createUIMessageStream);
	requireFunction("pipeUIMessageStreamToResponse", pipeUIMessageStreamToResponse);
	requireFunction("requestUserInputQuestionMetaStore.set", requestUserInputQuestionMetaStore?.set);
	requireFunction("waitForTraceDelay", waitForTraceDelay);

	async function writeAgentsRfpDemoTrace(writer, steps) {
		for (const step of steps) {
			const toolCallDelayMs =
				typeof step.delayMs === "number" && Number.isFinite(step.delayMs) && step.delayMs > 0
					? step.delayMs
					: getAgentsRfpDemoToolCallDelayMs();
			const hasResult = step.output !== undefined || step.outputPreview;
			const resultDelayMs = hasResult
				? Math.round(toolCallDelayMs * 0.7)
				: toolCallDelayMs;
			const resultHoldDelayMs = hasResult
				? Math.max(0, toolCallDelayMs - resultDelayMs)
				: 0;

			writer.write({
				type: "data-thinking-status",
				id: `${step.toolCallId}-status`,
				data: {
					label: step.label,
					content: step.content,
					activity: "data",
					source: "backend",
					timestamp: new Date().toISOString(),
				},
			});
			writer.write(createAgentsRfpDemoThinkingEventPart(step, "start"));
			await waitForTraceDelay(resultDelayMs);
			if (hasResult) {
				writer.write(createAgentsRfpDemoThinkingEventPart(step, "result"));
				if (resultHoldDelayMs > 0) {
					await waitForTraceDelay(resultHoldDelayMs);
				}
			}
		}
	}

	function writeAgentsRfpDemoText(writer, id, text) {
		writer.write({ type: "text-start", id });
		writer.write({
			type: "text-delta",
			id,
			delta: text,
		});
		writer.write({ type: "text-end", id });
	}

	function writeAgentsRfpDemoAgentResult(writer, options = {}) {
		writer.write({
			type: "data-agent-result",
			data: buildAgentsRfpDemoAgentResultPayload(options),
		});
	}

	function writeAgentsRfpDemoTurnComplete(writer) {
		writer.write(createRouteDecisionPart({
			intent: "chat",
			origin: "text",
			reason: "agents_rfp_demo",
		}));
		writer.write({
			type: "data-turn-complete",
			data: { timestamp: new Date().toISOString() },
		});
	}

	function streamAgentsRfpDemoChatTurn(res, turn, requestBody) {
		const creationMode =
			requestBody?.creationMode === "agent" || requestBody?.creationMode === "skill"
				? requestBody.creationMode
				: null;
		const stream = createUIMessageStream({
			execute: async ({ writer }) => {
				if (turn === "agent-creation") {
					const currentState = await agentsRfpDemoStateManager.readState();
					const selectedKnowledge = getNonEmptyString(currentState.chat?.selectedRfpKnowledge);
					await writeAgentsRfpDemoTrace(writer, buildAgentsRfpDemoAgentCreationTrace({ selectedKnowledge }));
					writeAgentsRfpDemoAgentResult(writer, { selectedKnowledge });
					writeAgentsRfpDemoText(
						writer,
						`agents-rfp-demo-agent-created-${Date.now()}`,
						buildAgentsRfpDemoAgentCreationConfirmationText(),
					);
					writeAgentsRfpDemoTurnComplete(writer);
					return;
				}

				if (turn === "qualification-answer") {
					const selectedKnowledge = extractAgentsRfpDemoSelectedKnowledge(requestBody);
					if (selectedKnowledge) {
						await updateAgentsRfpDemoState((currentState) => ({
							...currentState,
							chat: {
								...currentState.chat,
								selectedRfpKnowledge: selectedKnowledge,
							},
						}));
					}
					await writeAgentsRfpDemoTrace(writer, buildAgentsRfpDemoAnswerTrace());
					writeAgentsRfpDemoText(
						writer,
						`agents-rfp-demo-recommendation-${Date.now()}`,
						"**Recommendation for Acmecorp:** Respond if the account team confirms budget and stakeholder access. Lead with unified ITSM and CMDB, and use Rovo automation as a differentiator. Assign legal, security, pricing, and product reviewers before making customer-facing commitments.",
					);
					writeAgentsRfpDemoTurnComplete(writer);
					return;
				}

				const preloadDelayMs = getAgentsRfpDemoPreloadDelayMs(turn);
				if (preloadDelayMs > 0) {
					await waitForTraceDelay(preloadDelayMs);
				}

				const questionCardPayload = buildAgentsRfpDemoQuestionCardPayload();
				requestUserInputQuestionMetaStore.set(
					questionCardPayload.sessionId,
					buildQuestionMetaFromQuestionCardPayload(questionCardPayload),
				);
				await writeAgentsRfpDemoTrace(writer, buildAgentsRfpDemoQualificationTrace());
				writeAgentsRfpDemoText(
					writer,
					`agents-rfp-demo-qualification-${Date.now()}`,
					buildAgentsRfpDemoQualificationIntro(),
				);
				writer.write({
					type: "data-widget-data",
					id: RFP_DEMO_QUESTION_TOOL_CALL_ID,
					data: {
						type: "question-card",
						payload: {
							...questionCardPayload,
							...(creationMode === "agent" || creationMode === "skill"
								? { creationMode }
								: {}),
							toolCallId: RFP_DEMO_QUESTION_TOOL_CALL_ID,
							deferredToolCallId: RFP_DEMO_QUESTION_TOOL_CALL_ID,
							tool_call_id: RFP_DEMO_QUESTION_TOOL_CALL_ID,
						},
					},
				});
				writeAgentsRfpDemoTurnComplete(writer);
			},
			onError: (error) => {
				if (error instanceof Error) {
					return error.message;
				}
				return "Failed to stream RFP demo response";
			},
		});

		pipeUIMessageStreamToResponse({
			response: res,
			stream,
		});
	}

	return {
		streamAgentsRfpDemoChatTurn,
		writeAgentsRfpDemoTrace,
	};
}

module.exports = {
	createAgentsRfpDemoChatStreamOwner,
	createAgentsRfpDemoThinkingEventPart,
	waitForAgentsRfpDemoTraceDelay,
};
