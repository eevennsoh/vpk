import type { ProjectionLineProps } from "./projection-line";

const canonicalProps: ProjectionLineProps = {
	data: [],
	showEndMarker: false,
};

const removedProps: ProjectionLineProps = {
	data: [],
	// @ts-expect-error The deprecated alias must remain unavailable.
	showEndpoints: false,
};

void canonicalProps;
void removedProps;
