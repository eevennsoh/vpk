import { useCallback, useState } from "react";

import type { AgentSessionItem } from "@/components/blocks/agent-session";
import type { FloatingRovoButtonSuggestion } from "@/components/blocks/rovo-button";
import { AgentAvatarVisual } from "@/components/ui-custom/agent-avatar-visual";
import { SONNER_TOAST_AUTO_DISMISS_MS } from "@/components/ui/sonner";

type AgentAddedNotice<T> = Readonly<{
	id: string;
	agent: AgentSessionItem["agent"];
	target: T;
}>;

export function useAgentAddedSuggestions<T>(onSelect: (target: T) => boolean | void | Promise<boolean>) {
	const [notices, setNotices] = useState<readonly AgentAddedNotice<T>[]>([]);
	const add = useCallback((agent: AgentSessionItem["agent"], target: T) => {
		const notice = { id: crypto.randomUUID(), agent, target };
		setNotices((current) => [...current, notice]);
	}, []);
	const clear = useCallback(() => setNotices((current) => current.length ? [] : current), []);
	const suggestions = notices.map((notice) => {
		const dismiss = () => setNotices((current) => current.filter((item) => item.id !== notice.id));
		return agentAddedSuggestion(notice, async () => {
			if (await onSelect(notice.target) !== false) dismiss();
		}, dismiss);
	});
	return { add, clear, suggestions };
}

/** The floating Rovo button suggestion shown after a coding agent is added to a work item. */
function agentAddedSuggestion({ id, agent }: Pick<AgentSessionItem, "id" | "agent">, onSelect: () => void, onDismiss: () => void): FloatingRovoButtonSuggestion {
	return {
		id,
		animateLogoOnArrival: true,
		autoDismissMs: SONNER_TOAST_AUTO_DISMISS_MS,
		label: `${agent.name} added`,
		icon: <span aria-hidden="true"><AgentAvatarVisual animate={false} appearance="coding" avatarSrc={agent.avatarSrc} brandName={agent.brandName} vpkLogo={agent.vpkLogo} fallbackText={agent.name.slice(0, 2).toUpperCase()} label="" sizePx={20} /></span>,
		onDismiss,
		onSelect,
	};
}
