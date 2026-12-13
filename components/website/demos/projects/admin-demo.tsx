"use client";

import AdminProjectPage from "@/components/projects/admin/page";
import { EnsureRovoChatProvider } from "@/components/website/demos/with-rovo-chat-provider";
import { useProjectDemoEmbedded } from "./use-project-demo-embedded";

export default function AdminDemo() {
	const embedded = useProjectDemoEmbedded();

	return (
		<EnsureRovoChatProvider>
			<AdminProjectPage embedded={embedded} />
		</EnsureRovoChatProvider>
	);
}
