import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";

import { collectProtoboxLinks, formatProtoboxLinks } from "./list-protobox-links.mjs";

async function write(root, file, value) {
	await mkdir(dirname(join(root, file)), { recursive: true });
	await writeFile(join(root, file), typeof value === "string" ? value : JSON.stringify(value));
}

test("lists each linked project with its routes, component previews, and what this checkout serves", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "list-protobox-links-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await write(root, "components/projects/roadmap/protobox.json", {
		name: "Roadmap",
		native: { projectPath: "packages/prototypes/roadmap", teamBranch: "roadmap/main" },
		routes: ["/roadmap"],
		previews: [
			{ name: "Timeline", directory: "timeline", script: "build:roadmap-timeline", routes: ["/components/blocks/timeline", "/preview/blocks/timeline"] },
			{ name: "Card", directory: "card", script: "build:roadmap-card", routes: ["/preview/blocks/card"] },
		],
	});
	await write(root, "components/projects/atlas/protobox.json", { name: "Atlas", routes: ["/atlas"], previews: [] });
	await write(root, "components/projects/unlinked/index.tsx", "export {};");
	await write(root, "output/protobox/roadmap/connection.json", {
		selectedCheckout: "personal",
		personal: { branch: "roadmap/me", worktree: "/native/me" },
		team: { branch: "roadmap/main", worktree: "/native/main" },
		runtimeMode: "gallery-dev-live",
	});
	await write(root, "output/protobox/roadmap/timeline/latest.json", {
		buildId: "0123456789a-x", branch: "roadmap/me", revision: "0123456789abcdef", buildIncludesUncommittedEdits: true,
	});

	const links = await collectProtoboxLinks(root);
	assert.deepEqual(links.map(({ slug }) => slug), ["atlas", "roadmap"]);
	const [atlas, roadmap] = links;
	assert.deepEqual(atlas, { slug: "atlas", name: "Atlas", native: null, live: false, routes: ["/atlas"], stateRoot: null, connection: null, previews: [], clones: [] });
	assert.deepEqual(roadmap.connection, { checkout: "personal", branch: "roadmap/me", runtimeMode: "gallery-dev-live" });
	assert.deepEqual(roadmap.previews.map(({ name, build }) => ({ name, build })), [
		{ name: "Timeline", build: { branch: "roadmap/me", revision: "0123456789abcdef", includesUncommittedEdits: true } },
		{ name: "Card", build: null },
	]);

	assert.equal(formatProtoboxLinks(links), [
		"Atlas (atlas)",
		"  Local preview: not connected",
		"  Project",
		"    /atlas",
		"",
		"Roadmap (roadmap)",
		"  Native source: packages/prototypes/roadmap, team branch roadmap/main",
		"  Local preview: serves roadmap/me (personal checkout, gallery-dev-live)",
		`  Local state: ${root}`,
		"  Project",
		"    /roadmap",
		"  Timeline",
		"    Built by: pnpm run build:roadmap-timeline",
		"    Saved build: 0123456789a from roadmap/me, with uncommitted edits",
		"    /components/blocks/timeline",
		"    /preview/blocks/timeline",
		"  Card",
		"    Built by: pnpm run build:roadmap-card",
		"    Saved build: none here",
		"    /preview/blocks/card",
		"",
		"2 projects, 2 component previews, 5 routes.",
	].join("\n"));
	assert.equal(formatProtoboxLinks([]), "No Protobox projects are linked to VPK.");

	// A worktree has the tracked record but not the ignored preview state.
	const worktree = await mkdtemp(join(tmpdir(), "list-protobox-links-worktree-"));
	t.after(() => rm(worktree, { recursive: true, force: true }));
	await write(worktree, "components/projects/roadmap/protobox.json", await readFile(join(root, "components/projects/roadmap/protobox.json"), "utf8"));
	const [alone] = await collectProtoboxLinks(worktree);
	assert.deepEqual({ stateRoot: alone.stateRoot, connection: alone.connection, build: alone.previews[0].build }, { stateRoot: null, connection: null, build: null });
	const [shared] = await collectProtoboxLinks(worktree, [worktree, root]);
	assert.equal(shared.stateRoot, root);
	assert.equal(shared.connection.branch, "roadmap/me");
	assert.equal(shared.previews[0].build.revision, "0123456789abcdef");
});

test("reports an entry that cannot be built and rejects a record without project routes", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "list-protobox-links-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await write(root, "components/projects/roadmap/protobox.json", {
		name: "Roadmap",
		routes: ["/roadmap"],
		previews: [{ name: "Timeline", directory: "timeline", routes: ["/preview/blocks/timeline"] }],
	});
	const [roadmap] = await collectProtoboxLinks(root);
	assert.equal(roadmap.previews[0].problem, "Timeline needs a package script that builds it");
	assert.match(formatProtoboxLinks([roadmap]), /Invalid entry: Timeline needs a package script that builds it/u);

	await write(root, "components/projects/roadmap/protobox.json", { name: "Roadmap", previews: [] });
	await assert.rejects(collectProtoboxLinks(root), /Expected a name, the project's routes, and a list of previews/u);
});

test("lists components that come from one build as separate rows that name each other", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "list-protobox-links-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await write(root, "components/projects/roadmap/protobox.json", {
		name: "Roadmap",
		routes: ["/roadmap"],
		previews: [
			{ name: "Board", directory: "views", script: "build:roadmap-views", routes: ["/preview/blocks/board"] },
			{ name: "List", directory: "views", script: "build:roadmap-views", routes: ["/preview/blocks/list"] },
			{ name: "Card", directory: "card", script: "build:roadmap-card", routes: ["/preview/blocks/card"] },
		],
	});
	const listing = formatProtoboxLinks(await collectProtoboxLinks(root));
	assert.ok(listing.includes("  Board\n    Built by: pnpm run build:roadmap-views (one build, shared with List)\n"), listing);
	assert.ok(listing.includes("  List\n    Built by: pnpm run build:roadmap-views (one build, shared with Board)\n"), listing);
	assert.ok(listing.includes("  Card\n    Built by: pnpm run build:roadmap-card\n"), listing);
	assert.ok(listing.endsWith("1 project, 3 component previews, 4 routes."), listing);
});

test("marks what is shown live and accepts a live preview without a saved build", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "list-protobox-links-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await write(root, "components/projects/roadmap/protobox.json", {
		name: "Roadmap",
		live: true,
		routes: ["/roadmap"],
		previews: [
			{ name: "Timeline", live: true, directory: "timeline", script: "build:roadmap-timeline", routes: ["/preview/blocks/timeline"] },
			{ name: "Card", live: true, routes: ["/preview/blocks/card"] },
			{ name: "Legend", routes: ["/preview/blocks/legend"] },
		],
	});
	const [roadmap] = await collectProtoboxLinks(root);
	assert.equal(roadmap.live, true);
	assert.equal(formatProtoboxLinks([roadmap]), [
		"Roadmap (roadmap)",
		"  Local preview: not connected",
		"  Project",
		"    Shown live from the connected checkout",
		"    /roadmap",
		"  Timeline",
		"    Shown live from the connected checkout",
		"    Built by: pnpm run build:roadmap-timeline",
		"    Saved build: none here",
		"    /preview/blocks/timeline",
		"  Card",
		"    Shown live from the connected checkout",
		"    /preview/blocks/card",
		"  Legend",
		"    Invalid entry: Legend needs a saved build or a live preview",
		"",
		"1 project, 2 component previews, 3 routes.",
	].join("\n"));
});

test("every recorded preview in this repository names a package script that exists", async () => {
	const root = resolve(import.meta.dirname, "..");
	const { scripts } = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
	const links = await collectProtoboxLinks(root);
	assert.ok(links.some(({ slug }) => slug === "butter-v2"));
	for (const { name, previews } of links) {
		for (const { name: preview, script, problem } of previews) {
			assert.equal(problem, undefined, `${name}: ${problem}`);
			if (script !== undefined) assert.ok(script in scripts, `${name}: ${preview} names the missing script ${script}`);
		}
	}
});

test("lists each clone with its branch, what it shows, its build and the routes that open it", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "list-protobox-links-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await write(root, "components/projects/roadmap/protobox.json", {
		name: "Roadmap",
		clone: { script: "build:roadmap-clone", skipRoutes: ["/roadmap-classic"] },
		routes: ["/roadmap"],
		previews: [
			{ name: "Timeline", directory: "timeline", script: "build:roadmap-timeline", routes: ["/preview/blocks/timeline", "/roadmap-classic"] },
			{ name: "Card", directory: "card", script: "build:roadmap-card", routes: ["/preview/blocks/card"] },
		],
	});
	const clone = { branch: "roadmap/plan-dense/me", worktree: "/native/dense", source: "roadmap/plan/me" };
	await write(root, "output/protobox/roadmap/clones.json", { clones: [
		{ ...clone, slug: "dense", name: "Dense rows", scope: "project" },
		{ ...clone, slug: "card-only", name: "Card only", branch: "roadmap/plan-card-only/me", scope: ["card"] },
	] });
	await write(root, "output/protobox/roadmap/clone-dense/latest.json", {
		buildId: "0123456789a-x", branch: "roadmap/plan-dense/me", revision: "0123456789abcdef", buildIncludesUncommittedEdits: false,
	});

	const [roadmap] = await collectProtoboxLinks(root);
	assert.deepEqual(roadmap.clones.map(({ slug, routes, build }) => ({ slug, routes, build: build?.revision ?? null })), [
		{ slug: "dense", routes: ["/roadmap?clone=dense", "/preview/blocks/timeline?clone=dense", "/preview/blocks/card?clone=dense"], build: "0123456789abcdef" },
		{ slug: "card-only", routes: ["/preview/blocks/card?clone=card-only"], build: null },
	]);
	assert.deepEqual(formatProtoboxLinks([roadmap]).split("\n").slice(-16), [
		"  Clone: Dense rows (dense)",
		"    Branch roadmap/plan-dense/me, copied from roadmap/plan/me",
		"    Shows: the whole project",
		"    Built by: pnpm run protobox:clone build roadmap dense",
		"    Saved build: 0123456789a from roadmap/plan-dense/me",
		"    /roadmap?clone=dense",
		"    /preview/blocks/timeline?clone=dense",
		"    /preview/blocks/card?clone=dense",
		"  Clone: Card only (card-only)",
		"    Branch roadmap/plan-card-only/me, copied from roadmap/plan/me",
		"    Shows: card",
		"    Built by: pnpm run protobox:clone build roadmap card-only",
		"    Saved build: none here",
		"    /preview/blocks/card?clone=card-only",
		"",
		"1 project, 2 component previews, 2 clones, 8 routes.",
	]);

	await write(root, "components/projects/roadmap/protobox.json", { name: "Roadmap", clone: { install: "yarn install" }, routes: ["/roadmap"], previews: [] });
	await assert.rejects(collectProtoboxLinks(root), /Expected clone to name the package script that builds a clone/u);
});
