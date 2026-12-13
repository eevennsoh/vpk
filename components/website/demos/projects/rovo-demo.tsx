"use client";

import RovoPage from "@/components/projects/rovo/page";
import { EnsureRovoChatProvider } from "@/components/website/demos/with-rovo-chat-provider";
import { usePathname } from "next/navigation";
import { useProjectDemoEmbedded } from "./use-project-demo-embedded";

export default function RovoDemo() {
	const pathname = usePathname() ?? "";
	const embedded = useProjectDemoEmbedded() && !pathname.startsWith("/components/");

	return (
		<EnsureRovoChatProvider>
			<RovoPage embedded={embedded} headingAs={pathname.startsWith("/components/") ? "h2" : "h1"} />
		</EnsureRovoChatProvider>
	);
}
