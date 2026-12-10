"use client";

import { useId, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import AngleBracketsIcon from "@atlaskit/icon/core/angle-brackets";
import BranchIcon from "@atlaskit/icon/core/branch";
import CheckMarkIcon from "@atlaskit/icon/core/check-mark";
import CommitIcon from "@atlaskit/icon/core/commit";
import DataNumberIcon from "@atlaskit/icon/core/data-number";
import ListBulletedIcon from "@atlaskit/icon/core/list-bulleted";
import MergeFailureIcon from "@atlaskit/icon/core/merge-failure";
import MergeSuccessIcon from "@atlaskit/icon/core/merge-success";
import PullRequestIcon from "@atlaskit/icon/core/pull-request";
import SettingsIcon from "@atlaskit/icon/core/settings";

import { TeamEuRailPanel } from "@/components/blocks/jira-work-item/team-eu26/components/team-eu-rail-panel";
import { getPullRequestStatusPresentation, type PullRequestStatusIconKind } from "@/components/blocks/jira-work-item/team-eu26/lib/pull-request-status-presentation";
import { JiraLocalAgent } from "@/components/blocks/jira-local-agent";
import { ProjectButterDevelopmentActions } from "@/components/blocks/jira-work-item/project-butter/project-butter-development-actions";
import { BranchNameSettings } from "@/components/blocks/development-panel/branch-name-settings";
import { DevelopmentSettings, type DevelopmentSettingsOptions } from "@/components/blocks/development-panel/development-settings";
import { PullRequest, type PullRequestProps, type PullRequestStatus } from "@/components/blocks/pull-request";
import { PullRequestStatusLozenge } from "@/components/blocks/pull-request/components/pull-request";
import { PullRequestChecksSummary } from "@/components/blocks/pull-request/components/pull-request-flyout-parts";
import { AgentAvatarVisual } from "@/components/ui-custom/agent-avatar-visual";
import { Button } from "@/components/ui/button";
import { dropdownStyles, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { IconTile } from "@/components/ui/icon-tile";
import { AtlassianLogoMark } from "@/components/ui/logo-mark";
import { LogoThirdParty } from "@/components/ui/logo-third-party";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { JIRA_CODING_AGENT_GLYPH } from "@/lib/agent-avatar-visuals";
import { motionDuration, motionEase } from "@/lib/motion";
import { token } from "@/lib/tokens";

export interface DevelopmentPanelProps {
	pullRequests?: readonly PullRequestProps[];
	workItem: { code: string; summary: string; description: string };
	pullRequestSettings?: DevelopmentSettingsOptions;
	pullRequestStatusAppearance?: "icon" | "lozenge";
	onPullRequestOpen?: (number: number) => void;
	headerExtra?: ReactNode;
	surface?: "card" | "inline";
}

const DEVELOPMENT_ROW_CLASS = "flex w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-sm text-text-subtle outline-none hover:bg-bg-neutral-subtle-hovered focus-visible:ring-2 focus-visible:ring-ring";
const STATUS_ICONS: Record<PullRequestStatusIconKind, typeof PullRequestIcon> = {
	"pull-request": PullRequestIcon,
	"merge-success": MergeSuccessIcon,
	"merge-failure": MergeFailureIcon,
};
const STATUS_COLORS = {
	Draft: token("color.icon.accent.gray"),
	Open: token("color.icon.accent.lime"),
	Merged: token("color.icon.accent.purple"),
	Failed: token("color.icon.danger"),
} satisfies Record<PullRequestStatus, ComponentProps<typeof PullRequestIcon>["color"]>;
const CHECKS_SUMMARY_EXIT = {
	height: 0,
	opacity: 0,
	transition: {
		opacity: { duration: motionDuration.fast, ease: motionEase.in },
		height: { delay: motionDuration.fast, duration: motionDuration.normal, ease: motionEase.inOut },
	},
};

function DevelopmentChecksByline({ children }: Readonly<{ children: ReactNode }>) {
	const isPresent = useIsPresent();
	return (
		<motion.span
			animate={{ height: "auto", opacity: 1 }}
			aria-hidden={!isPresent || undefined}
			className="block overflow-hidden"
			data-slot="development-checks-summary"
			exit={CHECKS_SUMMARY_EXIT}
			initial={false}
			style={{ willChange: "opacity" }}
			transition={{ duration: motionDuration.normal, ease: motionEase.outPractical }}
		>
			{children}
		</motion.span>
	);
}

function StartCodingMenu({ trigger }: Readonly<{ trigger?: ReactElement }>) {
	return (
		<DropdownMenu>
			{trigger ? <DropdownMenuTrigger render={trigger} /> : <DropdownMenuTrigger render={<Button aria-label="Start coding" size="icon-compact" type="button" variant="ghost" />}><BranchIcon label="" size="small" /></DropdownMenuTrigger>}
			<DropdownMenuContent align="start" className="w-72 [&_[role=menuitem]>span:first-child]:size-4">
				<DropdownMenuGroup><DropdownMenuLabel>Create branch in...</DropdownMenuLabel>
				<DropdownMenuItem elemBefore={<AtlassianLogoMark frame="chip" label="" name="bitbucket" />}>Bitbucket Cloud</DropdownMenuItem>
				<DropdownMenuItem elemBefore={<LogoThirdParty label="" name="github" size="xxsmall" tileBackground="surface" />}>GitHub</DropdownMenuItem></DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem elemBefore={<IconTile aria-hidden as="span" icon={<BranchIcon label="" size="small" />} label="" size="xxsmall" variant="transparent" />}>Copy create branch command</DropdownMenuItem>
				<DropdownMenuItem elemBefore={<IconTile aria-hidden as="span" icon={<CommitIcon label="" size="small" />} label="" size="xxsmall" variant="transparent" />}>Copy create commit command</DropdownMenuItem>
				<DropdownMenuItem elemBefore={<IconTile aria-hidden as="span" icon={<DataNumberIcon label="" size="small" />} label="" size="xxsmall" variant="transparent" />}>Copy work item key</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuSub>
					<DropdownMenuSubTrigger elemBefore={<IconTile aria-hidden as="span" icon={<SettingsIcon label="" size="small" />} label="" size="xxsmall" variant="transparent" />}>Branch name settings</DropdownMenuSubTrigger>
					<DropdownMenuSubContent aria-label="Branch name settings" className="max-h-[min(32rem,var(--available-height,32rem))] w-80 max-w-[calc(100vw-2rem)] p-4" role="dialog" side="left">
						<BranchNameSettings />
					</DropdownMenuSubContent>
				</DropdownMenuSub>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function ConnectionRow({ icon, name, connected }: Readonly<{ icon: ReactNode; name: string; connected?: boolean }>) {
	return (
		<div className="flex min-h-8 items-center gap-3 px-2 text-sm text-text-subtle">
			<span aria-hidden className="flex size-5 shrink-0 items-center justify-center">{icon}</span>
			<span className="min-w-0 flex-1">{name}</span>
			{connected ? <Icon className="text-icon-subtle" label="Connected" render={<CheckMarkIcon label="" size="small" />} /> : <Button aria-label={`Request ${name}`} size="compact" type="button" variant="outline">Request</Button>}
		</div>
	);
}

function DevelopmentConnections() {
	const repositoriesId = useId();
	const agentsId = useId();
	return (
		<>
				<section aria-labelledby={repositoriesId}>
					<h3 className={dropdownStyles.label} id={repositoriesId}>Code repositories</h3>
					<ConnectionRow connected icon={<AtlassianLogoMark frame="chip" label="" name="bitbucket" />} name="Bitbucket" />
					<ConnectionRow connected icon={<LogoThirdParty label="" name="github" size="xxsmall" tileBackground="surface" />} name="GitHub for Atlassian" />
					<ConnectionRow icon={<LogoThirdParty label="" name="gitlab" size="xxsmall" tileBackground="surface" />} name="GitLab for Jira Cloud" />
				</section>
				<section aria-labelledby={agentsId} className="pb-2">
					<h3 className={dropdownStyles.label} id={agentsId}>Agents</h3>
					<ConnectionRow connected icon={<AgentAvatarVisual animate={false} appearance="coding" avatarSrc={JIRA_CODING_AGENT_GLYPH} label="" sizePx={20} />} name="Jira Coding Agent" />
					<ConnectionRow icon={<AgentAvatarVisual animate={false} appearance="coding" brandName="github-copilot" label="" sizePx={20} />} name="GitHub Copilot for Jira" />
					<ConnectionRow connected icon={<AgentAvatarVisual animate={false} appearance="coding" brandName="cursor" label="" sizePx={20} />} name="Cursor" />
					<ConnectionRow icon={<AgentAvatarVisual animate={false} appearance="coding" brandName="claude" label="" sizePx={20} />} name="Claude Agent for Jira" />
				</section>
				<Separator className="mx-1 data-horizontal:w-auto" />
				<div className="pt-1"><Button className="w-full justify-start gap-3 px-2 font-normal" type="button" variant="ghost"><IconTile aria-hidden as="span" className="text-icon-subtle" icon={<AngleBracketsIcon label="" size="small" />} label="" size="xxsmall" variant="transparent" />Manage connections</Button></div>
		</>
	);
}

export function DevelopmentPanel({ pullRequests = [], workItem, pullRequestSettings, pullRequestStatusAppearance = "lozenge", onPullRequestOpen, headerExtra, surface = "card" }: Readonly<DevelopmentPanelProps>) {
	const reduceMotion = useReducedMotion();
	const hasPullRequests = pullRequests.length > 0;
	const showStatusIcon = pullRequestStatusAppearance === "icon";
	const openIn = <JiraLocalAgent workItem={workItem} trigger={<Button className="h-auto w-full justify-start gap-2 border-0 px-2 py-1.5 font-normal" type="button" variant="ghost"><IconTile aria-hidden as="span" className="text-icon-subtle" icon={<AngleBracketsIcon label="" />} iconSize="medium" label="" size="small" variant="transparent" />Open in</Button>} />;
	return (
		<TeamEuRailPanel
			alwaysShowHeaderActions={Boolean(headerExtra)}
			defaultOpen
			headerActions={<div className="flex items-center gap-1 opacity-0 group-hover/rail-panel:opacity-100 group-focus-within/rail-panel:opacity-100 has-[[aria-expanded=true]]:opacity-100">{hasPullRequests ? <StartCodingMenu /> : null}<DevelopmentSettings {...pullRequestSettings} connections={<DevelopmentConnections />} />{headerExtra}</div>}
			surface={surface}
			title="Development"
			footer={hasPullRequests ? (
				<div className="border-t border-border-disabled px-2 py-2">
					<button className={`${DEVELOPMENT_ROW_CLASS} min-h-9 py-1.5`} type="button">
						<IconTile aria-hidden as="span" className="text-icon-subtle" icon={<ListBulletedIcon label="" size="medium" />} iconSize="medium" label="" size="small" variant="transparent" />
						<span>View development activity</span>
					</button>
					{openIn}
				</div>
			) : null}
		>
			<div className={hasPullRequests ? "px-2 pb-2" : "px-4 pb-4"}>
				{hasPullRequests ? pullRequests.map((request) => {
					const checksSummary = request.status !== "Merged" && request.checks?.length
						? <PullRequestChecksSummary checks={request.checks} />
						: null;
					const StatusIcon = STATUS_ICONS[getPullRequestStatusPresentation(request.status).iconKind];
					return (
					<Popover key={request.number} onOpenChange={(open) => { if (open) onPullRequestOpen?.(request.number); }}>
						<PopoverTrigger render={<button className={`${DEVELOPMENT_ROW_CLASS} min-h-10 py-2`} type="button" />}>
							{showStatusIcon ? (
								<IconTile
									aria-hidden
									as="span"
									icon={<StatusIcon color={STATUS_COLORS[request.status]} label="" size="medium" />}
									iconSize="medium"
									label=""
									size="small"
									variant="transparent"
								/>
							) : null}
							<span className="min-w-0 flex-1">
								<span className="flex min-w-0 items-center gap-3">
									<span className="min-w-0 flex-1 truncate"><span className="text-text-subtlest">#{request.number} </span><span className="text-text">{request.title}</span>{" "}</span>
									{showStatusIcon ? <span className="sr-only">{request.status}</span> : <PullRequestStatusLozenge status={request.status} />}
									<span className="sr-only"> </span>
								</span>
								{reduceMotion ? checksSummary : (
									<AnimatePresence>
										{checksSummary ? <DevelopmentChecksByline>{checksSummary}</DevelopmentChecksByline> : null}
									</AnimatePresence>
								)}
							</span>
						</PopoverTrigger>
						<PopoverContent align="start" aria-label={`Pull request #${request.number}: ${request.title}`} className="w-[344px] max-w-[calc(100vw-2rem)] p-0 shadow-none" side="left">
							<PullRequest {...request} onActivate={undefined} selected={false} variant="flyout" />
						</PopoverContent>
					</Popover>
				); }) : <div className="-mb-2 flex flex-col gap-0.5"><ProjectButterDevelopmentActions {...workItem} renderStartCoding={(trigger) => <StartCodingMenu trigger={trigger} />} showCopyPrompt={false} /><div className="-mx-2">{openIn}</div></div>}
			</div>
		</TeamEuRailPanel>
	);
}
