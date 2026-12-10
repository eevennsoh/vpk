"use client";

import Link from "next/link";

import ButterV2 from "@/components/projects/butter-v2";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ButterV2Demo() {
	return <ButterV2 projectHref="/butter-v2" />;
}

function ButterV2WorkspaceLink({ href }: Readonly<{ href: string }>) {
	return (
		<div className="flex w-full justify-center p-6">
			<Link className={cn(buttonVariants({ variant: "outline" }))} href={href} prefetch={false}>
				Open Project Butter v2
			</Link>
		</div>
	);
}

export function ButterV2WorkspaceDemo() {
	return <ButterV2WorkspaceLink href="/butter-v2" />;
}

export function ButterV2WorkItemWorkspaceDemo() {
	return <ButterV2WorkspaceLink href="/butter-v2?item=R1S-14" />;
}
