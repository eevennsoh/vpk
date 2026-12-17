import assert from "node:assert/strict";
import test from "node:test";

import {
	DEFAULT_REACT_GRAB_SCRIPT_SRC,
	isAtlasTunnelHostname,
	isReactGrabDisabledPath,
	resolveReactGrabScriptSources,
	shouldDisableReactGrab,
} from "./dev-react-grab.ts";

test("treats Atlas Tunnel public and private hosts as share hosts", () => {
	assert.equal(isAtlasTunnelHostname("esoh-297426c52eae.public.atlastunnel.com"), true);
	assert.equal(isAtlasTunnelHostname("research-session.atlastunnel.com"), true);
	assert.equal(isAtlasTunnelHostname("atlastunnel.com"), true);
	assert.equal(isAtlasTunnelHostname("project.localhost"), false);
	assert.equal(isAtlasTunnelHostname("localhost"), false);
	assert.equal(isAtlasTunnelHostname(null), false);
});

test("the primary VPK HTML host loads Grab by default and supports an explicit opt-out", () => {
	const host = { pathname: "/html", hostname: "vpk.localhost", isInIframe: false };
	assert.equal(shouldDisableReactGrab(host), false);
	assert.equal(shouldDisableReactGrab({ ...host, pathname: "/html/" }), false);
	assert.equal(shouldDisableReactGrab({ ...host, htmlReview: false }), true);
	assert.equal(shouldDisableReactGrab({ ...host, isInIframe: true }), true);
	assert.equal(shouldDisableReactGrab({ ...host, pathname: "/html/other" }), true);
});

test("other local HTML hosts require opt-in and shared hosts stay excluded", () => {
	const host = { pathname: "/html", hostname: "review.localhost", isInIframe: false };
	assert.equal(shouldDisableReactGrab(host), true);
	const review = { ...host, htmlReview: true };
	for (const hostname of ["localhost", "review.localhost", "127.0.0.1", "[::1]"]) {
		assert.equal(shouldDisableReactGrab({ ...review, hostname }), false);
	}
	assert.equal(shouldDisableReactGrab({ ...review, isInIframe: true }), true);
	assert.equal(shouldDisableReactGrab({ ...review, hostname: "shared.atlastunnel.com" }), true);
	assert.equal(shouldDisableReactGrab({ ...review, hostname: "example.com" }), true);
	assert.equal(shouldDisableReactGrab({ ...review, pathname: "/make" }), true);
	assert.equal(shouldDisableReactGrab({ ...review, pathname: "/preview/projects/html" }), true);
});

test("keeps existing local-dev path exclusions", () => {
	assert.equal(isReactGrabDisabledPath("/make"), true);
	assert.equal(isReactGrabDisabledPath("/jira-team-eu26-end"), true);
	assert.equal(isReactGrabDisabledPath("/jira-team-eu26"), false);
	assert.equal(isReactGrabDisabledPath("/jira-golden-journey-v4"), false);
});

test("hides react-grab on Atlas Tunnel hosts even for project routes", () => {
	assert.equal(
		shouldDisableReactGrab({
			hostname: "esoh-297426c52eae.public.atlastunnel.com",
			isInIframe: false,
			pathname: "/jira-golden-journey-v4",
		}),
		true,
	);
	assert.equal(
		shouldDisableReactGrab({
			hostname: "project.localhost",
			isInIframe: false,
			pathname: "/jira-golden-journey-v4",
		}),
		false,
	);
});

test("disables React Grab only in the iframe when a local preview is embedded", () => {
	const preview = { hostname: "vpk.localhost", pathname: "/preview/projects/butter-v0" };
	assert.equal(shouldDisableReactGrab({ ...preview, isInIframe: true }), true);
	assert.equal(shouldDisableReactGrab({ ...preview, isInIframe: false }), false);
});

test("loads the published React Grab build unless another build is configured", () => {
	assert.deepEqual(resolveReactGrabScriptSources(undefined), [DEFAULT_REACT_GRAB_SCRIPT_SRC]);
	assert.deepEqual(resolveReactGrabScriptSources("  "), [DEFAULT_REACT_GRAB_SCRIPT_SRC]);
	assert.deepEqual(resolveReactGrabScriptSources(DEFAULT_REACT_GRAB_SCRIPT_SRC), [DEFAULT_REACT_GRAB_SCRIPT_SRC]);
});

test("tries a configured React Grab build first and keeps the published build as fallback", () => {
	assert.deepEqual(resolveReactGrabScriptSources(" /dev-local/react-grab.global.js "), [
		"/dev-local/react-grab.global.js",
		DEFAULT_REACT_GRAB_SCRIPT_SRC,
	]);
});
