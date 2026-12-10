"use client";

import LinkExternalIcon from "@atlaskit/icon/core/link-external";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Icon } from "@/components/ui/icon";

import { BUTTER_V2_LIST_ROWS } from "./data/list-rows";

const JiraList = dynamic(() => import("@/components/blocks/jira-list").then((module) => module.JiraList), { ssr: false });

interface ButterV2Props {
	inCatalog?: boolean;
	projectHref?: string;
	runtimeUnavailable?: boolean;
	canStartPreview?: boolean;
	protoboxHref?: string;
	teamPreview?: string;
	personalPreview?: string;
}

export default function ButterV2({ inCatalog, projectHref, runtimeUnavailable, canStartPreview, protoboxHref, teamPreview, personalPreview }: Readonly<ButterV2Props>) {
	const [rows, setRows] = useState(BUTTER_V2_LIST_ROWS);

	function handleSummaryChange(issueKey: string, summary: string) {
		setRows((currentRows) => currentRows.map((row) => row.issueKey === issueKey ? { ...row, summary } : row));
	}

	return (
		<section aria-labelledby="butter-v2-title" className="min-h-full bg-surface text-text">
			<div className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-6 sm:p-8">
				<header className="flex flex-wrap items-center justify-between gap-4">
					<Heading as={inCatalog ? "h3" : "h1"} id="butter-v2-title" size="xlarge">Project Butter v2</Heading>
					{projectHref || teamPreview || personalPreview ? (
						<nav aria-label="Butter project links" className="flex flex-wrap gap-2">
							{projectHref ? (
								<Link className={buttonVariants({ variant: "outline" })} href={projectHref} rel="noreferrer" target="_blank">
									Open project
									<span className="sr-only"> (opens in new tab)</span>
								</Link>
							) : null}
							{teamPreview ? (
								<a className={buttonVariants()} href={teamPreview} rel="noreferrer" target="_blank">
									Team Butter
									<Icon data-icon="inline-end" render={<LinkExternalIcon label="" size="small" />} />
									<span className="sr-only"> (opens in new tab)</span>
								</a>
							) : null}
							{personalPreview ? (
								<a className={buttonVariants({ variant: "outline" })} href={personalPreview} rel="noreferrer" target="_blank">
									My Butter
									<Icon data-icon="inline-end" render={<LinkExternalIcon label="" size="small" />} />
									<span className="sr-only"> (opens in new tab)</span>
								</a>
							) : null}
						</nav>
					) : null}
				</header>

				{runtimeUnavailable ? (
					<div className="flex flex-col items-start gap-3">
						{canStartPreview ? (
							<StartPreview />
						) : (
							<>
								<p className="text-sm text-text-subtle">The local Full Butter workspace is offline.</p>
								{protoboxHref ? (
									<a className={buttonVariants()} href={protoboxHref}>Open in Protobox</a>
								) : null}
							</>
						)}
					</div>
				) : (
					<section className="flex min-w-0 flex-col gap-3">
						<div className="space-y-1">
							<Heading as={inCatalog ? "h4" : "h2"} size="small">List summary</Heading>
							<p className="text-sm text-text-subtle">Hover or tab into a row to reveal its edit action.</p>
						</div>
						<JiraList
							ariaLabel="Butter v2 List"
							onSummaryChange={handleSummaryChange}
							rows={rows}
							showColumnInsertion={false}
							summaryActionLayout="on-demand"
						/>
					</section>
				)}
			</div>
		</section>
	);
}

function StartPreview() {
	const router = useRouter();
	const [attempt, setAttempt] = useState(0);
	const [completedAttempt, setCompletedAttempt] = useState<number | null>(null);
	const [isRefreshing, startRefresh] = useTransition();
	const isStarting = completedAttempt !== attempt || isRefreshing;

	useEffect(() => {
		const controller = new AbortController();

		async function startPreview() {
			const response = await fetch("/api/butter-v2/preview", { method: "POST", signal: controller.signal }).catch(() => null);
			if (controller.signal.aborted) return;
			if (!response?.ok) {
				setCompletedAttempt(attempt);
				return;
			}

			startRefresh(() => {
				router.refresh();
				setCompletedAttempt(attempt);
			});
		}

		void startPreview();
		return () => controller.abort();
	}, [attempt, router]);

	return (
		<>
			<p className="text-sm text-text-subtle" role="status">
				{isStarting ? "Starting Full Butter…" : "Couldn’t start Full Butter."}
			</p>
			{isStarting ? null : (
				<Button type="button" onClick={() => setAttempt((previous) => previous + 1)}>Try again</Button>
			)}
		</>
	);
}
