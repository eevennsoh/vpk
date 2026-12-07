import assert from "node:assert/strict";
import test from "node:test";

import { isLocalButterV2Request, resolveButterV2RuntimeOrigin } from "./butter-v2-runtime";

test("the Butter relay uses a loopback runtime", () => {
	assert.equal(resolveButterV2RuntimeOrigin("http://127.0.0.1:4310/"), "http://127.0.0.1:4310");
	assert.equal(resolveButterV2RuntimeOrigin("https://preview.example.com"), undefined);
	assert.equal(resolveButterV2RuntimeOrigin("file:///tmp/full-butter/index.html"), undefined);
});

test("the Butter preview rejects requests from a tunnel or a foreign browser origin", () => {
	assert.equal(isLocalButterV2Request(new Headers({ host: "project.localhost" })), true);
	assert.equal(isLocalButterV2Request(new Headers({ host: "127.0.0.1:4310", origin: "http://127.0.0.1:4310" })), true);
	assert.equal(isLocalButterV2Request(new Headers({ host: "butter.public.atlastunnel.com" })), false);
	assert.equal(isLocalButterV2Request(new Headers({ host: "localhost", "x-forwarded-host": "butter.public.atlastunnel.com" })), false);
	assert.equal(isLocalButterV2Request(new Headers({ host: "localhost", origin: "https://example.com" })), false);
});
