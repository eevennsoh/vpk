import type { AgentSelectorAgent } from "@/components/blocks/agent-selector";
import { THIRD_PARTY_AGENT_AVATAR_SRC } from "@/lib/agent-avatar-visuals";

// Catalog and SVG artwork: atlassian/prototyping 6627c513, agentic-jira-board/apps/jira/agent-data.ts.
export const PROJECT_BUTTER_AGENTS: readonly AgentSelectorAgent[] = [
	{
		id: "rovo",
		name: "Rovo",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-rovo.svg",
	},
	{
		id: "rovoDev",
		name: "1P Agent",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-1p-agent.svg",
	},
	{
		id: "textWriter",
		name: "GitHub Copilot",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-github-copilot.svg",
	},
	{
		id: "copilot",
		name: "Microsoft Copilot",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-microsoft-copilot.svg",
	},
	{
		id: "rovoSupport",
		name: "Codex",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-codex.svg",
	},
	{
		id: "cursor",
		name: "Cursor",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-cursor.svg",
	},
	{
		id: "claude",
		name: "Claude",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-claude.svg",
	},
	{
		id: "codex",
		name: "ChatGPT",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-chatgpt.svg",
	},
	{
		id: "canva",
		name: "Canva",
		byline: "",
		avatarSrc: THIRD_PARTY_AGENT_AVATAR_SRC.canva,
	},
	{
		id: "codegen",
		name: "Replit",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-replit.svg",
	},
	{
		id: "devin",
		name: "Lovable",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-lovable.svg",
	},
	{
		id: "figma",
		name: "Figma",
		byline: "",
		avatarSrc: THIRD_PARTY_AGENT_AVATAR_SRC.figma,
	},
	{
		id: "cortex",
		name: "Cortex",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-cortex.svg",
	},
	{
		id: "slack",
		name: "Slack",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-slack.svg",
	},
	{
		id: "amplitude",
		name: "Amplitude",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-amplitude.svg",
	},
	{
		id: "databricks",
		name: "Databricks",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-databricks.svg",
	},
	{
		id: "antigravity",
		name: "Antigravity",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-antigravity.svg",
	},
	{
		id: "gemini",
		name: "Gemini",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-gemini.svg",
	},
	{
		id: "grok",
		name: "Grok",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-grok.svg",
	},
	{
		id: "vscode",
		name: "Visual Studio Code",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-vscode.svg",
	},
	{
		id: "builder",
		name: "OpenAI",
		byline: "",
		avatarSrc: "/illustration/project-butter-agents/agent-openai.svg",
	},
];
