"use client";

import type { ReactNode } from "react";
import { RovoChatProvider, useOptionalRovoChat } from "@/app/contexts/context-rovo-chat";

/**
 * Ensures dynamically loaded chat-capable demos have a RovoChatProvider on
 * component doc pages without double-mounting one when a preview or route
 * layout already provides chat context.
 */
export function EnsureRovoChatProvider({ children }: Readonly<{ children: ReactNode }>) {
	const existingChat = useOptionalRovoChat();
	return existingChat ? children : <RovoChatProvider>{children}</RovoChatProvider>;
}
