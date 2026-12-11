"use strict";

const {
	getToolCallIdFromClarificationSubmission,
} = require("../chat/clarification-response");
const { compressConversation } = require("./conversation-compression");
const {
	buildRovoAppArtifactContext,
} = require("./rovo-app-artifact-generation");
const {
	normalizeArtifactKind,
} = require("./rovo-app-artifact-intent");
const {
	applyAtlassianLogoToHtmlArtifact,
	deriveRovoAppVersionChangeLabel,
} = require("./rovo-app-artifact-updates");
const {
	deriveRovoAppArtifactTitle,
} = require("./rovo-app-artifact-titles");
const { getNonEmptyString } = require("./shared-utils");

function requireFunction(name, value) {
	if (typeof value !== "function") {
		throw new Error(`createRovoAppArtifactToolRequestHandler requires ${name}`);
	}
	return value;
}

/** The question or plan card this request answers, when it answers one. */
function getAnsweredCardToolCallId(requestBody) {
	return (
		getToolCallIdFromClarificationSubmission(requestBody?.clarification) ||
		getNonEmptyString(requestBody?.deferredToolResponse?.tool_call_id)
	);
}

function createRovoAppArtifactToolRequestHandler({
	compressConversationHistory = compressConversation,
	logger = console,
	mapUiMessagesToConversation,
	releaseAnsweredPausedCard,
	resolveRovoAppArtifactDecision,
	resolveRovoAppArtifactKind,
	rovoAppDocumentManager,
	rovoAppThreadManager,
	streamRovoAppArtifactToolResponse,
} = {}) {
	requireFunction("compressConversationHistory", compressConversationHistory);
	requireFunction("logger.info", logger?.info);
	requireFunction("logger.warn", logger?.warn);
	requireFunction("mapUiMessagesToConversation", mapUiMessagesToConversation);
	requireFunction("releaseAnsweredPausedCard", releaseAnsweredPausedCard);
	requireFunction("resolveRovoAppArtifactDecision", resolveRovoAppArtifactDecision);
	requireFunction("resolveRovoAppArtifactKind", resolveRovoAppArtifactKind);
	requireFunction("rovoAppDocumentManager.appendDocumentVersion", rovoAppDocumentManager?.appendDocumentVersion);
	requireFunction("rovoAppDocumentManager.createDocumentShell", rovoAppDocumentManager?.createDocumentShell);
	requireFunction("rovoAppDocumentManager.getDocument", rovoAppDocumentManager?.getDocument);
	requireFunction("rovoAppThreadManager.updateThread", rovoAppThreadManager?.updateThread);
	requireFunction("streamRovoAppArtifactToolResponse", streamRovoAppArtifactToolResponse);

	async function handleRovoAppArtifactToolRequest({
		activeArtifact,
		activeDocument,
		artifactSteering,
		artifactBackendPreference,
		contextDescription,
		requestOrigin,
		requestBody,
		signal,
		streamingArtifact,
		threadId,
	}) {
		const { message: latestUserMessage, conversationHistory: rawConversationHistory } =
			mapUiMessagesToConversation(requestBody.messages);
		if (!latestUserMessage) {
			return false;
		}

		const compressionResult = compressConversationHistory(rawConversationHistory, {
			thresholdChars: 80_000,
			tailCount: 8,
		});
		const conversationHistory = compressionResult.messages;
		if (compressionResult.compressed) {
			logger.info(
				`[CHAT] Compressed conversation history: ${rawConversationHistory.length} -> ${conversationHistory.length} messages`,
			);
		}

		const legacyArtifactMode = getNonEmptyString(requestBody.futureArtifactMode);
		const legacyArtifactTitle = getNonEmptyString(requestBody.futureArtifactTitle);
		const legacyArtifactKind = getNonEmptyString(requestBody.futureArtifactKind);
		const decision =
			legacyArtifactMode && legacyArtifactTitle
				? {
						action: legacyArtifactMode === "update" ? "updateDocument" : "createDocument",
						title: legacyArtifactTitle,
						kind: normalizeArtifactKind(legacyArtifactKind),
						cancelStreaming: null,
					}
					: await resolveRovoAppArtifactDecision({
						activeArtifact,
						artifactSteering,
						conversationHistory,
						latestUserMessage,
						provider: getNonEmptyString(requestBody.provider),
						signal,
						streamingArtifact,
					}).catch((error) => {
						// An accepted plan or an answered question still has its paused turn
						// to go back to. When the decision itself fails, the answer goes there
						// instead of the turn failing with the card left unanswered.
						if (signal?.aborted || !getAnsweredCardToolCallId(requestBody)) {
							throw error;
						}
						logger.warn(
							"[FUTURE-CHAT] Artifact decision failed for an answered card; resuming its paused turn:",
							error instanceof Error ? error.message : error,
						);
						return { action: "chat", title: null, kind: null, cancelStreaming: null };
					});

		// "clarify" means the request does not say what the document is about. No shell is
		// created: the turn goes on to chat, where the model asks through the question card.
		if (decision.action === "chat" || decision.action === "clarify") {
			return false;
		}

		let resolvedContextDescription = contextDescription;
		let deterministicArtifactContent = null;

		const artifactTitle = deriveRovoAppArtifactTitle({
			action: decision.action,
			activeArtifact,
			conversationHistory,
			decisionTitle: decision.title,
			latestUserMessage,
		});
		const artifactKind = resolveRovoAppArtifactKind({
			action: decision.action,
			activeArtifact,
			decisionKind: decision.kind,
		});

		let artifactDocument;
		let existingDocument = null;
		const previousActiveDocumentId =
			getNonEmptyString(activeDocument?.id) || getNonEmptyString(activeArtifact?.id);
		let changeLabel = deriveRovoAppVersionChangeLabel({
			artifactAction: decision.action,
			artifactSteering,
			latestUserMessage,
			nextTitle: artifactTitle,
			previousTitle: getNonEmptyString(activeArtifact?.title),
		});
		if (decision.action === "updateDocument") {
			if (!activeArtifact?.id) {
				return false;
			}

			existingDocument =
				activeDocument?.id === activeArtifact.id
					? activeDocument
					: await rovoAppDocumentManager.getDocument(activeArtifact.id);
			if (!existingDocument) {
				return false;
			}

			const existingContent = getNonEmptyString(existingDocument.versions?.at(-1)?.content);
			deterministicArtifactContent = applyAtlassianLogoToHtmlArtifact({
				content: existingContent,
				latestUserMessage,
			});
			if (!deterministicArtifactContent) {
				const artifactContextBlock = buildRovoAppArtifactContext(activeArtifact);
				resolvedContextDescription = artifactContextBlock
					? contextDescription
						? `${artifactContextBlock}\n\n${contextDescription}`
						: artifactContextBlock
					: contextDescription;
			}

			artifactDocument = {
				id: existingDocument.id,
				title: artifactTitle || existingDocument.title,
				kind: artifactKind || existingDocument.kind,
			};
			changeLabel = deriveRovoAppVersionChangeLabel({
				artifactAction: decision.action,
				artifactSteering,
				latestUserMessage,
				nextTitle: artifactDocument.title,
				previousTitle: existingDocument.title,
			});
		} else {
			if (!threadId) {
				return false;
			}

			const documentShell = await rovoAppDocumentManager.createDocumentShell({
				threadId,
				title: artifactTitle,
				kind: artifactKind,
			});
			artifactDocument = {
				id: documentShell.id,
				title: documentShell.title,
				kind: documentShell.kind,
			};
		}

		const artifactThreadId =
			getNonEmptyString(threadId) || getNonEmptyString(existingDocument?.threadId);
		if (artifactThreadId) {
			void rovoAppThreadManager.updateThread(artifactThreadId, {
				activeDocumentId: artifactDocument.id,
			}).catch((error) => {
				logger.warn(
					"[FUTURE-CHAT] Failed to persist active artifact selection:",
					error instanceof Error ? error.message : error,
				);
			});
		}

		if (decision.cancelStreaming === true && streamingArtifact?.id) {
			const partialContent = getNonEmptyString(streamingArtifact.content);
			if (partialContent) {
				try {
					await rovoAppDocumentManager.appendDocumentVersion(streamingArtifact.id, {
						changeLabel: "Partial (replaced)",
						title: streamingArtifact.title,
						kind: streamingArtifact.kind,
						content: partialContent,
					});
				} catch (error) {
					logger.warn(
						"[FUTURE-CHAT] Failed to save partial artifact version:",
						error instanceof Error ? error.message : error,
					);
				}
			}
		}

		// The answers to a question card, or the acceptance of a plan, are in the
		// conversation this artifact is written from. The paused turn that raised the card
		// is not resumed, so it is ended here: left paused it keeps its Rovo port reserved
		// and the generation below would wait on it.
		const answeredToolCallId = getAnsweredCardToolCallId(requestBody);
		if (answeredToolCallId) {
			await releaseAnsweredPausedCard(answeredToolCallId, { threadId: artifactThreadId });
		}

		const response = streamRovoAppArtifactToolResponse({
			artifactAction: decision.action,
			artifactDocument,
			artifactBackendPreference,
			cancelStreaming: decision.cancelStreaming,
			changeLabel,
			contextDescription: resolvedContextDescription,
			conversationHistory,
			deterministicArtifactContent,
			latestUserMessage,
			requestOrigin,
			provider: getNonEmptyString(requestBody.provider),
			signal,
			artifactThreadId,
			previousActiveDocumentId,
		});
		return {
			handled: true,
			response,
		};
	}

	return {
		handleRovoAppArtifactToolRequest,
	};
}

module.exports = {
	createRovoAppArtifactToolRequestHandler,
};
