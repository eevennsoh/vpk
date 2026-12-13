"use client";

import TerminalSwitchPanel from "@/components/blocks/terminal-switch/page";
import { EnsureRovoChatProvider } from "@/components/website/demos/with-rovo-chat-provider";

export default function TerminalSwitchDemo() {
	return (
		<EnsureRovoChatProvider>
			<div className="flex h-full w-full items-center justify-center p-6">
				<div className="h-[800px] w-[400px]">
					<TerminalSwitchPanel />
				</div>
			</div>
		</EnsureRovoChatProvider>
	);
}
