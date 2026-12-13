"use client";

import ChatPanel from "@/components/projects/sidebar-chat/page";
import { EnsureRovoChatProvider } from "@/components/website/demos/with-rovo-chat-provider";

export default function SidebarChatDemo() {
	return (
		<EnsureRovoChatProvider>
			<div className="flex h-dvh min-h-0 w-full items-center justify-center overflow-hidden p-6">
				<div className="h-full max-h-[800px] min-h-0 w-[400px]">
					<ChatPanel
						onClose={() => {}}
						enableSmartWidgets={true}
						sendPromptOptions={{
							smartGeneration: {
								enabled: true,
								surface: "sidebar",
							},
						}}
					/>
				</div>
			</div>
		</EnsureRovoChatProvider>
	);
}
