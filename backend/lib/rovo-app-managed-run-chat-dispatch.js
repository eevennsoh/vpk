"use strict";

const {
	resolveRovoAppTurnBackendPreference: defaultResolveRovoAppTurnBackendPreference,
} = require("../chat/route-decision");
const {
	buildRovoAppArtifactContext: defaultBuildRovoAppArtifactContext,
} = require("./rovo-app-artifact-generation");
const { getNonEmptyString } = require("./shared-utils");

function requireFunction(name, value) {
	if (typeof value !== "function") {
		throw new Error(`createRovoAppManagedRunChatDispatcher requires ${name}`);
	}
	return value;
}

function buildBrowserContextBlock(threadId) {
	return [
		"[BROWSER TOOLS]",
		"You have access to a thread-bound browser workspace runtime.",
		`For every browser tool call in this conversation, pass \`thread_id: \"${threadId}\"\`.`,
		"When you need to browse a web page, take a screenshot, or interact with a website, use the browser_* tools.",
		"Use them rather than Playwright MCP, get_skill, browsing_get_web, get_url, or other built-in browsing tools: only the browser_* tools act on this thread's browser workspace.",
		"Always use browser_snapshot after navigation or significant DOM changes to refresh refs before interacting again.",
		"[END BROWSER TOOLS]",
	].join("\n");
}

function createRovoAppManagedRunChatDispatcher({
	buildRovoAppArtifactContext = defaultBuildRovoAppArtifactContext,
	dispatchChatSdkRequestInProcess,
	isRovoAvailable,
	now = () => Date.now(),
	persistRovoAppRunBackend,
	resolveRovoAppTurnBackendPreference = defaultResolveRovoAppTurnBackendPreference,
} = {}) {
	requireFunction("buildRovoAppArtifactContext", buildRovoAppArtifactContext);
	requireFunction("dispatchChatSdkRequestInProcess", dispatchChatSdkRequestInProcess);
	requireFunction("isRovoAvailable", isRovoAvailable);
	requireFunction("now", now);
	requireFunction("persistRovoAppRunBackend", persistRovoAppRunBackend);
	requireFunction("resolveRovoAppTurnBackendPreference", resolveRovoAppTurnBackendPreference);

	async function dispatchRovoAppManagedRunChat({
		activeArtifact,
		autoPlanTriggered,
		effectiveBaseContextDescription,
		requestBody,
		requestIsPlanMode,
		routingDecision,
		run = null,
		signal,
		stageTrace,
		threadId,
	}) {
		const artifactContextBlock = buildRovoAppArtifactContext(activeArtifact);
		const browserContextBlock = buildBrowserContextBlock(threadId);

		const contextBlocks = [
			artifactContextBlock,
			browserContextBlock,
			effectiveBaseContextDescription,
		].filter(Boolean);
		if (contextBlocks.length > 0) {
			requestBody.contextDescription = contextBlocks.join("\n\n");
		}
		if (routingDecision.intent === "genui") {
			requestBody.genuiHint = true;
		}
		requestBody.backendPreference = await resolveRovoAppTurnBackendPreference({
			isPlanModeActive: requestIsPlanMode || autoPlanTriggered,
			isRovoAvailable,
			requestBody,
			routingDecision,
		});
		await persistRovoAppRunBackend(threadId, requestBody.backendPreference, { run });
		requestBody.resolvedPlanModeActive = requestIsPlanMode || autoPlanTriggered;
		requestBody.chatSdkSource = getNonEmptyString(requestBody.chatSdkSource) || "rovo";
		requestBody.threadId = threadId;

		const internalProxyStartedAtMs = now();
		const response = await dispatchChatSdkRequestInProcess({
			body: requestBody,
			headers: stageTrace.getHeaders(),
			signal,
		});
		stageTrace.mark("chat_sdk_response_headers", {
			stageMs: now() - internalProxyStartedAtMs,
			status: response.status,
			contentType: response.headers.get("content-type") || null,
		});

		if (!response.ok) {
			const errorText = await response.text();
			throw new Error(errorText || "Failed to stream Rovo response");
		}

		return response;
	}

	return {
		dispatchRovoAppManagedRunChat,
	};
}

module.exports = {
	buildBrowserContextBlock,
	createRovoAppManagedRunChatDispatcher,
};
