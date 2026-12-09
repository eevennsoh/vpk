const assert = require("node:assert/strict");
const test = require("node:test");

const {
	createAgentsRfpDemoChatStreamOwner,
	createAgentsRfpDemoThinkingEventPart,
} = require("./agents-rfp-demo-chat-stream");

function createHarness({
	currentState = { chat: {} },
} = {}) {
	const calls = [];
	const questionMetaStore = new Map();
	const streamState = {};
	let state = currentState;

	const owner = createAgentsRfpDemoChatStreamOwner({
		updateAgentsRfpDemoState: async (updater) => {
			state = await updater(state);
			calls.push(["writeState", state]);
			return state;
		},
		agentsRfpDemoStateManager: {
			readState: async () => {
				calls.push(["readState"]);
				return state;
			},
		},
		buildQuestionMetaFromQuestionCardPayload: (payload) => {
			calls.push(["buildQuestionMeta", payload.sessionId]);
			return payload.questions.map((question) => ({
				id: question.id,
				label: question.label,
			}));
		},
		createUIMessageStream: (options) => {
			streamState.options = options;
			return { kind: "fake-stream" };
		},
		pipeUIMessageStreamToResponse: (input) => {
			calls.push(["pipe", input.response, input.stream]);
		},
		requestUserInputQuestionMetaStore: questionMetaStore,
		waitForTraceDelay: async (delayMs) => {
			calls.push(["waitForTraceDelay", delayMs]);
		},
	});

	const writerParts = [];
	const writer = {
		write: (part) => {
			writerParts.push(part);
		},
	};

	async function executeStream() {
		assert.equal(typeof streamState.options?.execute, "function");
		await streamState.options.execute({ writer });
	}

	return {
		calls,
		executeStream,
		get state() {
			return state;
		},
		owner,
		questionMetaStore,
		streamState,
		writerParts,
	};
}

test("createAgentsRfpDemoThinkingEventPart preserves start and result payload shapes", () => {
	const step = {
		toolName: "rfp.test",
		toolCallId: "tool-1",
		label: "Testing",
		input: { key: "RFP-1" },
		outputPreview: "Done",
	};

	const start = createAgentsRfpDemoThinkingEventPart(step, "start");
	assert.equal(start.data.eventId, "tool-1-start");
	assert.equal(start.data.phase, "start");
	assert.equal(start.data.toolName, "rfp.test");
	assert.equal(start.data.label, "Testing");
	assert.equal(start.data.toolCallId, "tool-1");
	assert.equal(typeof start.data.timestamp, "string");
	assert.deepEqual(start.data.input, { key: "RFP-1" });
	const result = createAgentsRfpDemoThinkingEventPart(step, "result");
	assert.equal(result.data.output, "Done");
	assert.equal(result.data.outputPreview, "Done");
});

test("qualification question stream stores question metadata and preserves creation mode", async () => {
	const harness = createHarness();
	const response = { name: "res" };

	harness.owner.streamAgentsRfpDemoChatTurn(response, "qualification-questions", {
		creationMode: "agent",
	});
	assert.deepEqual(harness.calls.find((call) => call[0] === "pipe"), [
		"pipe",
		response,
		{ kind: "fake-stream" },
	]);

	await harness.executeStream();

	assert.equal(harness.questionMetaStore.has("agents-rfp-demo-rfp-101-qualification"), true);
	const widgetPart = harness.writerParts.find((part) => part.type === "data-widget-data");
	assert.equal(widgetPart.data.payload.creationMode, "agent");
	assert.equal(widgetPart.data.payload.toolCallId, "ai-gateway-ask_user_questions-agents-rfp-demo-rfp-101");
	assert.equal(harness.writerParts.some((part) => part.type === "data-turn-complete"), true);
});

test("qualification answer stream saves selected knowledge and returns its recommendation in chat", async () => {
	const harness = createHarness({
		currentState: { chat: { selectedRfpKnowledge: null } },
	});

	harness.owner.streamAgentsRfpDemoChatTurn({}, "qualification-answer", {
		id: "thread-1",
		contextDescription: "RFP context",
		clarification: {
			answers: {
				"knowledge-source": "product-security-evidence",
			},
		},
	});
	await harness.executeStream();

	assert.equal(harness.state.chat.selectedRfpKnowledge, "Product and security evidence");
	assert.match(
		harness.writerParts.find((part) => part.type === "text-delta")?.delta,
		/Recommendation for Acmecorp.*confirms budget and stakeholder access/u,
	);
	assert.equal(harness.writerParts.some((part) => part.type === "data-artifact-result"), false);
	assert.equal(
		harness.writerParts.find((part) => part.type === "data-route-decision")?.data?.intent,
		"chat",
	);
	assert.equal(harness.writerParts.at(-1)?.type, "data-turn-complete");
});

test("agent creation stream emits an agent result instead of an artifact result", async () => {
	const harness = createHarness({
		currentState: {
			chat: {
				selectedRfpKnowledge: "Reusable answer library",
			},
		},
	});

	harness.owner.streamAgentsRfpDemoChatTurn({}, "agent-creation", {});
	await harness.executeStream();

	const agentResult = harness.writerParts.find((part) => part.type === "data-agent-result");
	assert.equal(agentResult.data.name, "RFP Drafter");
	assert.equal(agentResult.data.selectedKnowledge, "Reusable answer library");
	assert.deepEqual(agentResult.data.seedKnowledge, [
		".agents/knowledge/rfp-drafting-agent/reusable-answer-library.md",
	]);
	assert.equal(harness.writerParts.some((part) => part.type === "data-artifact-result"), false);
});
