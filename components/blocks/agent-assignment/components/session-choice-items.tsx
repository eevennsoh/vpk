import AiChatIcon from "@atlaskit/icon/core/ai-chat";

import type { AgentSessionItem } from "@/components/blocks/agent-session";
import { getAgentSessionRole } from "@/components/blocks/agent-session/agent-session-types";
import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import type { RichTextSuggestionMenuItem } from "@/components/ui-custom/rich-text-editor";

type SessionChoice = AgentSessionItem & { prompt?: string; invokedAtMs?: number };

export function matchingAgentSessions<T extends SessionChoice>(agent: Pick<AgentSelectorAgent, "id" | "name">, sessions: readonly T[], { includeCompleted = false }: Readonly<{ includeCompleted?: boolean }> = {}): T[] {
	return sessions.filter((session) => session.host !== "local" && getAgentSessionRole(session) === "owner" && (session.state === "running" || session.state === "needs-input" || session.state === "ready-for-review" || (includeCompleted && session.state === "complete")) && (session.agent.id === agent.id || session.agent.name.toLowerCase() === agent.name.toLowerCase())).sort((a, b) => (b.invokedAtMs ?? b.startedAtMs ?? 0) - (a.invokedAtMs ?? a.startedAtMs ?? 0));
}

/** What a session is called in choice menus: the request it was started with, else its title. */
export function sessionChoiceTitle(session: Pick<SessionChoice, "agent" | "prompt" | "title">): string {
	return session.prompt?.replace(`@${session.agent.name}`, "").trim() || session.title;
}

export function sessionChoiceItems(sessions: readonly SessionChoice[]): RichTextSuggestionMenuItem[] {
	return sessions.map((session) => {
		const timestamp = session.invokedAtMs ?? session.startedAtMs;
		const date = timestamp ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "medium" }).format(timestamp) : session.timeLabel ?? "Time unavailable";
		const state = session.state === "complete" ? "Completed" : session.state === "needs-input" || session.state === "attention" ? "Needs input" : session.state === "ready-for-review" ? "Ready for review" : "Working";
		return { id: session.id, label: sessionChoiceTitle(session), description: `${state} · ${date} · ${session.invokedBy?.name ?? "Unknown owner"}`, persistentDescription: true, icon: <AiChatIcon label="" size="small" /> };
	});
}
