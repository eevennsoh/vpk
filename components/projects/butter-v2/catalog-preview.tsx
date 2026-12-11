import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
import { cn } from "@/lib/utils";

export function ButterCatalogPreview({ name, frameSrc, inCatalog, className }: Readonly<{ name: string; frameSrc: string; inCatalog?: boolean; className?: string }>) {
	return (
		<ButterV2Frame className={cn(inCatalog && "h-[calc(100dvh-7rem)] max-h-[1000px]", className)} label={`Project Butter v2 ${name}`} src={frameSrc} />
	);
}
