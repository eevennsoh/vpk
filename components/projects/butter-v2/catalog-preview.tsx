import { ButterV2Frame } from "@/components/projects/butter-v2/frame";

export function ButterCatalogPreview({ name, frameSrc, inCatalog }: Readonly<{ name: string; frameSrc: string; inCatalog?: boolean }>) {
	return (
		<ButterV2Frame className={inCatalog ? "h-[calc(100dvh-7rem)] max-h-[1000px]" : undefined} label={`Project Butter v2 ${name}`} src={frameSrc} />
	);
}
