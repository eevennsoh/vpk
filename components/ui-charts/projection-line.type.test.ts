import assert from "node:assert/strict";
import { test } from "node:test";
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

test("ProjectionLine retains the canonical endpoint marker prop", () => {
	assert.equal(canonicalProps.showEndMarker, false);
	assert.equal(removedProps.data.length, 0);
});
