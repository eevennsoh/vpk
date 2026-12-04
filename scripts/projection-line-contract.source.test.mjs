import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const PROJECTION_LINE_SOURCE = readFileSync(join(import.meta.dirname, "../components/ui-charts/projection-line.tsx"), "utf8");

test("ProjectionLine exposes only the canonical endpoint marker prop", () => {
	assert.match(PROJECTION_LINE_SOURCE, /showEndMarker\?: boolean;/u);
	assert.doesNotMatch(PROJECTION_LINE_SOURCE, /showEndpoints/u);
});
