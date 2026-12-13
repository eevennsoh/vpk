import type { RovoDataParts } from "@/lib/rovo-ui-messages";

export type GeneratedCatalogRepairer = (
	result: RovoDataParts["agent-result"],
) => RovoDataParts["agent-result"];

let registeredGeneratedCatalogRepairer: GeneratedCatalogRepairer | null = null;

export function registerGeneratedCatalogRepairer(
	repairer: GeneratedCatalogRepairer | null,
): void {
	registeredGeneratedCatalogRepairer = repairer;
}

export function getGeneratedCatalogRepairer(): GeneratedCatalogRepairer | null {
	return registeredGeneratedCatalogRepairer;
}
