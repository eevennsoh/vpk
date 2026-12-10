import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from "react";
import { cancelDeferredToolCall } from "@/components/blocks/question-card/lib/cancel-deferred-tool";
import type { ToolApprovalSubmitDecision } from "@/components/blocks/tool-approval";
import { getLatestDataPart, type RovoUIMessage, type ToolApprovalPayload } from "@/lib/rovo-ui-messages";

export interface ToolApprovalSubmission {
	approvalId: string;
	decisions: ToolApprovalSubmitDecision[];
}

export interface PendingToolApproval {
	payload: ToolApprovalPayload;
	submit: (payload: ToolApprovalPayload, decisions: ToolApprovalSubmitDecision[]) => Promise<void>;
	stop: () => Promise<void>;
}

export function getPendingToolApproval(messages: readonly RovoUIMessage[]) {
	const last = messages.at(-1);
	const payload = last?.role === "assistant" ? getLatestDataPart(last, "data-tool-approval")?.data : null;
	return payload?.approvalId && Array.isArray(payload.items) && payload.items.length ? payload : null;
}

export function useToolApproval(
	messages: readonly RovoUIMessage[],
	setMessages: Dispatch<SetStateAction<RovoUIMessage[]>>,
	send: (text: string, options: { toolApproval: ToolApprovalSubmission }) => Promise<void>,
	resumeQueue: () => void,
): PendingToolApproval | null {
	const messageId = messages.at(-1)?.id;
	const payload = getPendingToolApproval(messages);
	const approvalId = payload?.approvalId;
	const previousApprovalId = useRef(approvalId);
	useEffect(() => {
		if (previousApprovalId.current && !approvalId) resumeQueue();
		previousApprovalId.current = approvalId;
	}, [approvalId, resumeQueue]);

	return useMemo(() => {
		if (!payload) return null;
		const { approvalId } = payload;
		function clear() {
			setMessages((current) => current.map((message) => {
				if (message.id !== messageId) return message;
				return { ...message, parts: message.parts.filter((part) =>
					part.type !== "data-tool-approval" || part.data.approvalId !== approvalId
				) };
			}));
		}
		return {
			payload,
			async submit(_, decisions) {
				await send("Submitted tool decisions.", { toolApproval: { approvalId, decisions } });
				clear();
			},
			async stop() {
				if (!await cancelDeferredToolCall(approvalId)) throw new Error("Could not stop the paused tool call.");
				clear();
			},
		};
	}, [messageId, payload, send, setMessages]);
}
