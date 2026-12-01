"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type ButterSessionCount = "multiple" | "single";

export function ButterSessionCountControls({ value, onChange }: Readonly<{ value: ButterSessionCount; onChange: (value: ButterSessionCount) => void }>) {
	return (
		<ToggleGroup aria-label="Existing sessions" onValueChange={(values) => { if (values[0] === "multiple" || values[0] === "single") onChange(values[0]); }} size="sm" value={[value]} variant="outline">
			<ToggleGroupItem value="multiple">Multiple sessions</ToggleGroupItem>
			<ToggleGroupItem value="single">Single session</ToggleGroupItem>
		</ToggleGroup>
	);
}
