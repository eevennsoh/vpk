"use client";

import LinkExternalIcon from "@atlaskit/icon/core/link-external";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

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
						<p className="text-sm text-text-subtle">The local Full Butter workspace is offline.</p>
						<PreviewActions canStartPreview={canStartPreview} protoboxHref={protoboxHref} />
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

function PreviewActions({ canStartPreview, protoboxHref }: Readonly<Pick<ButterV2Props, "canStartPreview" | "protoboxHref">>) {
	const [state, setState] = useState<"idle" | "starting" | "failed">("idle");
	const isStarting = state === "starting";

	async function startPreview() {
		setState("starting");
		const response = await fetch("/api/butter-v2/preview", { method: "POST" }).catch(() => null);
		if (!response?.ok) {
			setState("failed");
			return;
		}
		window.location.reload();
	}

	if (!canStartPreview && !protoboxHref) return null;

	return (
		<>
			<div className="flex flex-wrap gap-2">
				{canStartPreview ? (
					<Button type="button" isLoading={isStarting} disabled={isStarting} onClick={startPreview}>
						{isStarting ? "Starting preview…" : "Start preview"}
					</Button>
				) : null}
				{protoboxHref ? (
					<a className={buttonVariants({ variant: canStartPreview ? "outline" : "default" })} href={protoboxHref}>
						Open in Protobox
					</a>
				) : null}
			</div>
			<p className="text-sm text-text-danger empty:sr-only" role="status">
				{state === "failed" ? "Couldn’t start Full Butter. Try again or open it in Protobox." : null}
			</p>
		</>
	);
}
