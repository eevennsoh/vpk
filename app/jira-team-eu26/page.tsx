"use client";

import dynamic from "next/dynamic";

const JiraTeamEu26ProjectPage = dynamic(
	() => import("@/components/projects/jira-team-eu26/page"),
	{ ssr: false },
);

export default function JiraTeamEu26Page() {
	return <JiraTeamEu26ProjectPage />;
}
