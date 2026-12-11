const {
	extractRovoAppRequestedTitle,
} = require("./rovo-app-artifact-updates");
const {
	isExcalidrawArtifactOutput,
} = require("./excalidraw-artifact");
const {
	DEFAULT_ROVO_APP_ARTIFACT_TITLE,
	extractRovoAppArtifactTitleFromContent,
	sanitizeRovoAppArtifactTitle,
} = require("./rovo-app-artifact-titles");

async function resolvePersistedRovoAppArtifactTitle({
	artifactAction,
	content,
	fallbackTitle,
	kind,
	latestUserMessage,
	resolveGeneratedTitle,
}) {
	const requestedTitle =
		artifactAction === "updateDocument"
			? extractRovoAppRequestedTitle({ latestUserMessage })
			: null;
	if (requestedTitle) {
		return requestedTitle;
	}

	// Code has no heading to read: its first lines are comments and imports, and a
	// `# comment` or a `title: string` field is not a title. Keep the title the code
	// was generated under unless it is only the placeholder.
	if (kind === "code") {
		const codeTitle = sanitizeRovoAppArtifactTitle(fallbackTitle);
		if (codeTitle && codeTitle !== DEFAULT_ROVO_APP_ARTIFACT_TITLE) {
			return codeTitle;
		}
	} else {
		const extractedTitle = extractRovoAppArtifactTitleFromContent(content);
		if (extractedTitle) {
			return extractedTitle;
		}
	}

	if (isExcalidrawArtifactOutput(content)) {
		return sanitizeRovoAppArtifactTitle(fallbackTitle) || "Diagram";
	}

	if (typeof resolveGeneratedTitle === "function") {
		try {
			const generatedTitle = sanitizeRovoAppArtifactTitle(
				await resolveGeneratedTitle({ content }),
			);
			if (generatedTitle) {
				return generatedTitle;
			}
		} catch {
			// Title generation is best-effort. Fall back to the local title below.
		}
	}

	return sanitizeRovoAppArtifactTitle(fallbackTitle) || DEFAULT_ROVO_APP_ARTIFACT_TITLE;
}

/**
 * The code inside a reply that is one fenced block and nothing else. A reply with
 * several blocks (several files) is left as it is.
 */
function unwrapSingleCodeFence(content) {
	const fenced = content.match(/^```[^\n`]*\n([\s\S]*)\n```$/u);
	return fenced && !/^```/mu.test(fenced[1]) ? fenced[1].trim() : content;
}

/**
 * Passes streamed code through without the Markdown fence a model may wrap it in,
 * so the preview does not show the fence while the code streams. The opening fence
 * line is dropped, and a trailing run of backticks and whitespace is held back until
 * more text follows it, so a closing fence is never sent. The saved artifact is
 * unwrapped separately by normalizeGeneratedArtifactContent.
 */
function createCodeFenceDeltaFilter() {
	let opening = "";
	let openingResolved = false;
	let held = "";

	return (delta) => {
		let text = typeof delta === "string" ? delta : "";
		if (!openingResolved) {
			opening += text;
			const start = opening.trimStart();
			if (start.length < 3 && "```".startsWith(start)) {
				return "";
			}
			if (start.startsWith("```")) {
				const lineEnd = start.indexOf("\n");
				if (lineEnd === -1) {
					return "";
				}
				text = start.slice(lineEnd + 1);
			} else {
				text = opening;
			}
			openingResolved = true;
		}

		const combined = held + text;
		const tail = combined.match(/\n[`\s]*$/u)?.[0] ?? "";
		held = tail;
		return combined.slice(0, combined.length - tail.length);
	};
}

function validateGeneratedArtifactContent({
	content,
	kind,
}) {
	if (kind !== "html") {
		return;
	}

	if (!/<!doctype html>/iu.test(content) || !/<html[\s>]/iu.test(content)) {
		throw new Error("HTML report generation returned content that is not a complete HTML document.");
	}

	if (/\{\{[^}]+\}\}|\[(?:insert|placeholder|tbd)[^\]]*\]|\blorem ipsum\b/iu.test(content)) {
		throw new Error("HTML report generation left unresolved placeholders.");
	}

	if (
		/<script\b[^>]*\bsrc\s*=\s*["']https?:/iu.test(content) ||
		/<link\b[^>]*\bhref\s*=\s*["']https?:/iu.test(content) ||
		/<img\b[^>]*\bsrc\s*=\s*["']https?:/iu.test(content)
	) {
		throw new Error("HTML report generation included remote dependencies.");
	}
}

function normalizeGeneratedArtifactContent({
	content,
	kind,
}) {
	const normalizedContent = typeof content === "string" ? content.trim() : "";
	if (kind === "code") {
		return unwrapSingleCodeFence(normalizedContent);
	}
	if (kind !== "html") {
		return normalizedContent;
	}

	return normalizedContent
		.replace(/^```(?:html)?\s*\n/iu, "")
		.replace(/\n```\s*$/u, "")
		.trim();
}

async function generateAndPersistRovoAppArtifact({
	artifactAction,
	artifactDocument,
	changeLabel,
	fallbackTitle,
	latestUserMessage,
	generateArtifactText,
	inferArtifactKindFromContent,
	rovoAppDocumentManager,
	onCreateFailure,
	onTextDelta,
	resolveGeneratedTitle,
}) {
	let shouldRunCreateFailureCleanup = artifactAction === "createDocument" &&
		typeof onCreateFailure === "function";

	try {
		const assistantText = await generateArtifactText({ onTextDelta });
		const normalizedAssistantText = normalizeGeneratedArtifactContent({
			content: assistantText,
			kind: artifactDocument.kind,
		});
		if (!normalizedAssistantText) {
			throw new Error("Rovo artifact generation returned no content.");
		}

		validateGeneratedArtifactContent({
			content: normalizedAssistantText,
			kind: artifactDocument.kind,
		});
		const persistedKind = inferArtifactKindFromContent(
			normalizedAssistantText,
			artifactDocument.kind,
		);
		// The reply can turn out to be code when the request was not classified as code.
		const contentToPersist = normalizeGeneratedArtifactContent({
			content: normalizedAssistantText,
			kind: persistedKind,
		});
		const finalArtifactTitle = await resolvePersistedRovoAppArtifactTitle({
			artifactAction,
			content: contentToPersist,
			fallbackTitle,
			kind: persistedKind,
			latestUserMessage,
			resolveGeneratedTitle,
		});
		const persistedArtifactDocument = {
			...artifactDocument,
			title: finalArtifactTitle,
			kind: persistedKind,
		};

		let persistedDocument = null;
		if (artifactAction === "updateDocument") {
			persistedDocument =
				await rovoAppDocumentManager.appendDocumentVersion(
					persistedArtifactDocument.id,
					{
						changeLabel,
						content: contentToPersist,
						title: persistedArtifactDocument.title,
						kind: persistedArtifactDocument.kind,
					},
				);
		} else {
			persistedDocument =
				await rovoAppDocumentManager.finalizeDocumentShell(
					persistedArtifactDocument.id,
					{
						changeLabel,
						content: contentToPersist,
						title: persistedArtifactDocument.title,
						kind: persistedArtifactDocument.kind,
					},
				);
		}

		if (!persistedDocument) {
			throw new Error("Rovo artifact document could not be persisted.");
		}

		shouldRunCreateFailureCleanup = false;

		return {
			contentToPersist,
			persistedArtifactDocument,
			titleChanged:
				persistedArtifactDocument.title !== artifactDocument.title,
			kindChanged:
				persistedArtifactDocument.kind !== artifactDocument.kind,
		};
	} catch (error) {
		if (shouldRunCreateFailureCleanup) {
			try {
				await onCreateFailure({ error });
			} catch {
				// Preserve the original generation failure.
			}
		}

		throw error;
	}
}

module.exports = {
	createCodeFenceDeltaFilter,
	generateAndPersistRovoAppArtifact,
	normalizeGeneratedArtifactContent,
	resolvePersistedRovoAppArtifactTitle,
};
