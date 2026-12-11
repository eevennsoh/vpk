import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import test from "node:test";

const fakePnpm = `#!/usr/bin/env node
const { execFileSync } = require("node:child_process");
const { appendFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const [command, script, checkout] = process.argv.slice(2);
if (command !== "run") process.exit(1);
const directory = script.replace(/^build:/, "");
const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
const revision = git("rev-parse", "HEAD");
const branch = git("branch", "--show-current");
const buildIncludesUncommittedEdits = Boolean(git("status", "--porcelain"));
appendFileSync("builds.log", JSON.stringify({ directory, checkout, revision, buildIncludesUncommittedEdits }) + "\\n");
if (script === process.env.PROTOBOX_FAILING_BUILD) process.exit(1);
const buildId = revision.slice(0, 11) + "-" + Date.now().toString(36);
const root = join("output/protobox/example", directory);
const output = join(root, "builds", buildId);
mkdirSync(output, { recursive: true });
writeFileSync(join(output, "index.html"), "<title>Saved preview</title>");
writeFileSync(join(root, "latest.json"), JSON.stringify({ buildId, branch, revision, buildIncludesUncommittedEdits }));
`;

test("refreshes newly registered previews with the existing builds after a team update", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "refresh-protobox-previews-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const checkout = join(root, "native");
	const project = join(root, "components/projects/example");
	const executable = join(root, "scripts/refresh-protobox-previews.mjs");
	const bin = join(root, "bin");
	await Promise.all([checkout, project, join(root, "scripts"), bin].map((path) => mkdir(path, { recursive: true })));
	await copyFile(new URL("./refresh-protobox-previews.mjs", import.meta.url), executable);
	await writeFile(join(bin, "pnpm"), fakePnpm, { mode: 0o755 });
	const registration = join(project, "harvested-previews.json");
	const workItemPreview = { name: "Work Item", directory: "work-item", script: "build:work-item", routes: ["/components/blocks/jira-work-item", "/preview/blocks/jira-work-item"] };
	const boardPreview = { name: "Board", directory: "board", script: "build:board", routes: ["/preview/blocks/jira-board"] };
	await writeFile(registration, JSON.stringify([workItemPreview]));
	const git = (...args) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Test", "-c", "user.email=test@example.test", ...args], { cwd: checkout, encoding: "utf8" }).trim();
	git("init", "-q", "--initial-branch=personal");
	const source = join(checkout, "work-item.txt");
	await writeFile(source, "initial");
	git("add", "work-item.txt");
	git("commit", "-qm", "Initial prototype");

	const run = (slug = "example", env = {}, ...flags) => execFileSync(process.execPath, [executable, slug, checkout, ...flags], {
		cwd: root,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, ...env },
	});
	const calls = async () => (await readFile(join(root, "builds.log"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
	const snapshot = async (directory) => JSON.parse(await readFile(join(root, "output/protobox/example", directory, "latest.json"), "utf8"));

	assert.match(run("unrelated"), /No harvested previews are registered/u);
	const addedWorkItem = run();
	assert.match(addedWorkItem, /\/components\/blocks\/jira-work-item/u);
	assert.match(addedWorkItem, /\/preview\/blocks\/jira-work-item/u);
	assert.deepEqual((await calls()).map(({ directory }) => directory), ["work-item"]);
	await writeFile(registration, JSON.stringify([workItemPreview, boardPreview]));
	const addedBoard = run();
	assert.match(addedBoard, /Work Item already serves/u);
	assert.match(addedBoard, /Board rebuilt from/u);
	assert.deepEqual((await calls()).map(({ directory }) => directory), ["work-item", "board"]);
	assert.match(run(), /Work Item already serves/u);
	assert.equal((await calls()).length, 2);

	git("switch", "-q", "-c", "main");
	await writeFile(source, "team update");
	git("add", "work-item.txt");
	git("commit", "-qm", "Update team prototype");
	git("switch", "-q", "personal");
	git("merge", "--ff-only", "-q", "main");
	const revision = git("rev-parse", "HEAD");
	run();
	assert.deepEqual((await calls()).slice(2), ["work-item", "board"].map((directory) => ({ directory, checkout, revision, buildIncludesUncommittedEdits: false })));
	assert.equal((await snapshot("work-item")).revision, revision);
	assert.equal((await snapshot("board")).revision, revision);

	const board = await snapshot("board");
	await unlink(join(root, "output/protobox/example/board/builds", board.buildId, "index.html"));
	run();
	assert.deepEqual((await calls()).slice(4).map(({ directory }) => directory), ["board"]);

	await writeFile(source, "saved local edits");
	const before = await snapshot("work-item");
	assert.throws(() => run("example", { PROTOBOX_FAILING_BUILD: "build:work-item" }), /refresh failed/u);
	assert.deepEqual(await snapshot("work-item"), before);
	assert.equal((await snapshot("board")).buildIncludesUncommittedEdits, true);
	assert.deepEqual((await calls()).slice(5).map(({ directory }) => directory), ["work-item", "board"]);

	await writeFile(registration, JSON.stringify([
		{ ...workItemPreview, live: true },
		{ ...boardPreview, live: true },
		{ name: "Live project", routes: ["/example"], live: true },
	]));
	const buildsBeforeLiveRefresh = await calls();
	const liveRefresh = run();
	assert.match(liveRefresh, /Work Item is registered for live preview from personal.*with local edits/u);
	assert.match(liveRefresh, /Board is registered for live preview/u);
	assert.match(liveRefresh, /Live project is registered for live preview/u);
	assert.match(liveRefresh, /\/example/u);
	assert.deepEqual(await calls(), buildsBeforeLiveRefresh);
	assert.deepEqual(await snapshot("work-item"), before);

	assert.match(run("example", {}, "--saved"), /Live project has no saved build registered/u);
	assert.deepEqual((await calls()).slice(buildsBeforeLiveRefresh.length).map(({ directory }) => directory), ["work-item", "board"]);
});
