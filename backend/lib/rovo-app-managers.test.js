const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const { createRovoAppThreadManager } = require("./rovo-app-threads");
const { createRovoAppVoteManager } = require("./rovo-app-votes");
const { createRovoAppDocumentManager } = require("./rovo-app-documents");
const { createRovoAppUploadManager } = require("./rovo-app-uploads");

async function createTempBaseDir() {
	return fs.mkdtemp(path.join(os.tmpdir(), "rovo-app-test-"));
}

test("rovo app thread manager persists and lists thread metadata", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppThreadManager({ baseDir, logger: console });

	const createdThread = await manager.createThread({
		id: "thread-1",
		title: "Launch plan",
		messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "hello" }] }],
		visibility: "public",
		modelId: "anthropic/claude-4.5-sonnet",
		provider: "anthropic",
		sessionId: "session-1",
		sessionMode: "persistent",
		hermesContext: {
			selectedSkillIds: ["research/llm-wiki"],
			autoSelectedSkillIds: ["research/arxiv"],
			pendingDraftIds: ["draft-1"],
		},
		activeRun: {
			id: "run-1",
			backend: "rovo",
			status: "queued",
			portIndex: 1,
			rovoPort: 8001,
			sessionId: "session-1",
			sessionMode: "persistent",
			startedAt: "2026-03-18T00:00:00.000Z",
			updatedAt: "2026-03-18T00:00:00.000Z",
		},
	});

	assert.equal(createdThread.id, "thread-1");
	assert.equal(createdThread.visibility, "public");
	assert.equal(createdThread.modelId, "anthropic/claude-4.5-sonnet");
	assert.equal(createdThread.sessionId, "session-1");
	assert.equal(createdThread.sessionMode, "persistent");
	assert.equal(Object.hasOwn(createdThread, "hermesContext"), false);
	assert.equal(createdThread.activeRun?.backend, "rovo");
	assert.equal(createdThread.activeRun?.status, "queued");
	assert.equal(createdThread.activeRun?.rovoPort, 8001);
	assert.equal(createdThread.activeRun?.sessionId, "session-1");
	assert.equal(createdThread.activeRun?.sessionMode, "persistent");

	const updatedThread = await manager.updateThread("thread-1", {
		title: "Updated launch plan",
		activeDocumentId: "doc-1",
		sessionMode: "ephemeral",
		hermesContext: {
			selectedSkillIds: ["research/llm-wiki", "research/llm-wiki"],
			autoSelectedSkillIds: ["research/arxiv", "research/arxiv"],
			pendingDraftIds: ["draft-2", "draft-2"],
		},
	});

	assert.equal(updatedThread?.title, "Updated launch plan");
	assert.equal(updatedThread?.activeDocumentId, "doc-1");
	assert.equal(updatedThread?.sessionMode, "ephemeral");
	assert.equal(Object.hasOwn(updatedThread, "hermesContext"), false);

	const listedThreads = await manager.listThreads();
	assert.equal(listedThreads.length, 1);
	assert.equal(listedThreads[0].id, "thread-1");
});

test("rovo app thread manager preserves existing fields when updates omit them", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppThreadManager({ baseDir, logger: console });

	await manager.createThread({
		id: "thread-preserve-fields",
		title: "Specific title",
		messages: [],
		visibility: "private",
	});

	const updatedThread = await manager.updateThread("thread-preserve-fields", {
		title: undefined,
		messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "hello" }] }],
	});

	assert.equal(updatedThread?.title, "Specific title");
	assert.equal(updatedThread?.messages.length, 1);
});

test("rovo app thread manager preserves ordinary realtime assistant visibility", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppThreadManager({ baseDir, logger: console });

	await manager.createThread({
		id: "thread-visible",
		title: "Visible thread",
		messages: [],
		realtimeMessages: [
			{
				id: "assistant-visible",
				role: "assistant",
				metadata: {
					createdAt: "2026-04-10T00:00:00.000Z",
					updatedAt: "2026-04-10T00:00:00.000Z",
				},
				parts: [
					{
						type: "text",
						text: "Visible response",
						state: "done",
					},
				],
			},
		],
	});

	const thread = await manager.getThread("thread-visible");

	assert.equal(thread?.realtimeMessages[0]?.metadata?.visibility, undefined);
});

test("rovo app thread retention is per owner: one caller's new threads never prune another's", async (t) => {
	const baseDir = await createTempBaseDir();
	t.after(() => fs.rm(baseDir, { recursive: true, force: true }));
	const manager = createRovoAppThreadManager({ baseDir, logger: console });
	const at = (minute) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();

	for (let index = 0; index < 5; index += 1) {
		await manager.createThread({ id: `bob-${index}`, owner: "bob", updatedAt: at(index) });
	}
	// Alice fills her retention (40) and then some, all newer than Bob's threads.
	for (let index = 0; index < 42; index += 1) {
		await manager.createThread({ id: `alice-${index}`, owner: "alice", updatedAt: at(100 + index) });
	}

	const bobs = await manager.listThreads({ limit: 100, filter: (thread) => thread.owner === "bob" });
	assert.equal(bobs.length, 5);
	const alices = await manager.listThreads({ limit: 100, filter: (thread) => thread.owner === "alice" });
	assert.equal(alices.length, 40);
	assert.deepEqual(alices.map((thread) => thread.id).slice(-1), ["alice-2"]);
});

test("rovo app thread listing filters before it applies the limit", async (t) => {
	const baseDir = await createTempBaseDir();
	t.after(() => fs.rm(baseDir, { recursive: true, force: true }));
	const manager = createRovoAppThreadManager({ baseDir, logger: console });
	await manager.createThread({ id: "alice-old", owner: "alice", updatedAt: "2026-01-01T00:00:00.000Z" });
	await manager.createThread({ id: "bob-new", owner: "bob", updatedAt: "2026-02-01T00:00:00.000Z" });
	const listed = await manager.listThreads({ limit: 1, filter: (thread) => thread.owner === "alice" });
	assert.deepEqual(listed.map((thread) => thread.id), ["alice-old"]);
});

test("rovo app vote manager stores one vote per message", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppVoteManager({ baseDir });

	await manager.setVote({
		threadId: "thread-1",
		messageId: "assistant-1",
		value: "up",
	});
	await manager.setVote({
		threadId: "thread-1",
		messageId: "assistant-2",
		value: "down",
	});

	let votes = await manager.listVotes("thread-1");
	assert.equal(votes.length, 2);
	assert.equal(votes.find((vote) => vote.messageId === "assistant-1")?.isUpvoted, true);
	assert.equal(votes.find((vote) => vote.messageId === "assistant-2")?.isUpvoted, false);

	await manager.setVote({
		threadId: "thread-1",
		messageId: "assistant-1",
		value: null,
	});

	votes = await manager.listVotes("thread-1");
	assert.equal(votes.length, 1);
	assert.equal(votes[0].messageId, "assistant-2");

	const storedVotesPath = path.join(
		baseDir,
		"rovo-app",
		"threads",
		"thread-1",
		"votes.json",
	);
	const storedVotes = JSON.parse(await fs.readFile(storedVotesPath, "utf8"));
	assert.equal(storedVotes["assistant-2"], "down");
});

test("rovo app document manager versions artifacts over time", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppDocumentManager({ baseDir });

	const createdDocument = await manager.createDocument({
		threadId: "thread-1",
		title: "Spec draft",
		kind: "text",
		content: "Version one",
		sourceMessageId: "assistant-1",
	});

	assert.equal(createdDocument.versions.length, 1);
	const storedDocumentPath = path.join(
		baseDir,
		"rovo-app",
		"threads",
		"thread-1",
		"documents",
		`${createdDocument.id}.json`,
	);
	await fs.access(storedDocumentPath);

	const updatedDocument = await manager.appendDocumentVersion(createdDocument.id, {
		changeLabel: "Renamed title",
		content: "Version two",
		title: "Spec draft v2",
	});

	assert.equal(updatedDocument?.title, "Spec draft v2");
	assert.equal(updatedDocument?.versions.length, 2);
	assert.equal(updatedDocument?.versions[0].title, "Spec draft");
	assert.equal(updatedDocument?.versions[0].changeLabel, "Created");
	assert.equal(updatedDocument?.versions[1].title, "Spec draft v2");
	assert.equal(updatedDocument?.versions[1].changeLabel, "Renamed title");

	const listedDocuments = await manager.listDocuments({ threadId: "thread-1" });
	assert.equal(listedDocuments.length, 1);
	assert.equal(listedDocuments[0].versions[1].content, "Version two");
});

test("rovo app document manager parses list timestamps once per document", async () => {
	const baseDir = await createTempBaseDir();
	const documentsDir = path.join(
		baseDir,
		"rovo-app",
		"threads",
		"thread-1",
		"documents",
	);
	await fs.mkdir(documentsDir, { recursive: true });

	for (const document of [
		{
			id: "older-doc",
			updatedAt: "2026-03-09T00:05:00.000Z",
		},
		{
			id: "newer-doc",
			updatedAt: "2026-03-09T00:10:00.000Z",
		},
		{
			id: "middle-doc",
			updatedAt: "2026-03-09T00:07:00.000Z",
		},
	]) {
		await fs.writeFile(
			path.join(documentsDir, `${document.id}.json`),
			JSON.stringify({
				...document,
				threadId: "thread-1",
				title: document.id,
				kind: "text",
				createdAt: "2026-03-09T00:00:00.000Z",
				versions: [],
			}),
			"utf8",
		);
	}

	const manager = createRovoAppDocumentManager({ baseDir });
	const originalDateParse = Date.parse;
	let parseCalls = 0;
	Date.parse = (value) => {
		parseCalls += 1;
		return originalDateParse(value);
	};

	try {
		const listedDocuments = await manager.listDocuments();

		assert.deepEqual(
			listedDocuments.map((document) => document.id),
			["newer-doc", "middle-doc", "older-doc"],
		);
		assert.equal(parseCalls, listedDocuments.length);
	} finally {
		Date.parse = originalDateParse;
	}
});

test("rovo app document manager sorts malformed persisted timestamps last", async () => {
	const baseDir = await createTempBaseDir();
	const documentsDir = path.join(
		baseDir,
		"rovo-app",
		"threads",
		"thread-1",
		"documents",
	);
	await fs.mkdir(documentsDir, { recursive: true });

	for (const document of [
		{
			id: "invalid-doc",
			updatedAt: "not-a-date",
		},
		{
			id: "newer-doc",
			updatedAt: "2026-03-09T00:10:00.000Z",
		},
		{
			id: "older-doc",
			updatedAt: "2026-03-09T00:05:00.000Z",
		},
	]) {
		await fs.writeFile(
			path.join(documentsDir, `${document.id}.json`),
			JSON.stringify({
				...document,
				threadId: "thread-1",
				title: document.id,
				kind: "text",
				createdAt: "2026-03-09T00:00:00.000Z",
				versions: [],
			}),
			"utf8",
		);
	}

	const manager = createRovoAppDocumentManager({ baseDir });
	const listedDocuments = await manager.listDocuments({ threadId: "thread-1" });

	assert.deepEqual(
		listedDocuments.map((document) => document.id),
		["newer-doc", "older-doc", "invalid-doc"],
	);
	assert.equal(listedDocuments.at(-1)?.updatedAt, "not-a-date");
});

test("rovo app document manager can create and finalize streaming document shells", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppDocumentManager({ baseDir });

	const shellDocument = await manager.createDocumentShell({
		documentId: "doc-shell-1",
		threadId: "thread-1",
		title: "Streaming draft",
		kind: "text",
	});

	assert.equal(shellDocument.versions.length, 0);

	const finalizedDocument = await manager.finalizeDocumentShell(shellDocument.id, {
		content: "Streamed content",
	});

	assert.equal(finalizedDocument?.versions.length, 1);
	assert.equal(finalizedDocument?.versions[0].content, "Streamed content");
	assert.equal(finalizedDocument?.versions[0].changeLabel, "Created");
	assert.equal(finalizedDocument?.versions[0].title, "Streaming draft");
});

test("rovo app document manager preserves react app artifacts", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppDocumentManager({ baseDir });

	const createdDocument = await manager.createDocument({
		threadId: "thread-1",
		title: "Analytics",
		kind: "react",
		content: "/analytics",
		previewSummary: "Monitor KPIs, trends, and campaign performance metrics",
		sourceMessageId: "assistant-1",
	});

	assert.equal(createdDocument.kind, "react");
	assert.equal(
		createdDocument.previewSummary,
		"Monitor KPIs, trends, and campaign performance metrics",
	);

	const updatedDocument = await manager.appendDocumentVersion(createdDocument.id, {
		changeLabel: "Updated route",
		content: "/analytics-v2",
		kind: "react",
	});

	assert.equal(updatedDocument?.kind, "react");
	assert.equal(updatedDocument?.versions.at(-1)?.content, "/analytics-v2");
	assert.equal(
		updatedDocument?.previewSummary,
		"Monitor KPIs, trends, and campaign performance metrics",
	);

	const shellDocument = await manager.createDocumentShell({
		documentId: "doc-react-shell",
		threadId: "thread-1",
		title: "Dashboard",
		kind: "react",
	});

	assert.equal(shellDocument.kind, "react");

	const finalizedShell = await manager.finalizeDocumentShell(shellDocument.id, {
		content: "/dashboard",
		kind: "react",
	});

	assert.equal(finalizedShell?.kind, "react");
	assert.equal(finalizedShell?.versions[0].content, "/dashboard");
	assert.equal(finalizedShell?.previewSummary, undefined);
});

test("rovo app document manager preserves excalidraw artifacts", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppDocumentManager({ baseDir });

	const shellDocument = await manager.createDocumentShell({
		documentId: "doc-diagram-shell",
		threadId: "thread-1",
		title: "System Diagram",
		kind: "excalidraw",
	});

	assert.equal(shellDocument.kind, "excalidraw");

	const finalizedShell = await manager.finalizeDocumentShell(shellDocument.id, {
		content: "{\"type\":\"excalidraw\",\"version\":2,\"elements\":[{\"id\":\"a\",\"type\":\"rectangle\"}]}",
		kind: "excalidraw",
	});

	assert.equal(finalizedShell?.kind, "excalidraw");
	assert.match(finalizedShell?.versions[0].content || "", /"type":"excalidraw"/);
});

test("rovo app document manager backfills legacy versions without title snapshots", async () => {
	const baseDir = await createTempBaseDir();
	const documentsDir = path.join(baseDir, "rovo-app", "documents");
	await fs.mkdir(documentsDir, { recursive: true });
	await fs.writeFile(
		path.join(documentsDir, "legacy-doc.json"),
		JSON.stringify({
			id: "legacy-doc",
			threadId: "thread-1",
			title: "Legacy artifact",
			kind: "text",
			createdAt: "2026-03-09T00:00:00.000Z",
			updatedAt: "2026-03-09T00:05:00.000Z",
			versions: [
				{
					id: "legacy-version-1",
					content: "Legacy content",
					createdAt: "2026-03-09T00:00:00.000Z",
				},
			],
		}),
		"utf8",
	);

	const manager = createRovoAppDocumentManager({ baseDir });
	const document = await manager.getDocument("legacy-doc");

	assert.equal(document?.versions[0].title, "Legacy artifact");
	assert.equal(document?.versions[0].changeLabel, "Created");
	await fs.access(
		path.join(
			baseDir,
			"rovo-app",
			"threads",
			"thread-1",
			"documents",
			"legacy-doc.json",
		),
	);
});

test("rovo app upload manager writes and reads data-url files", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppUploadManager({ baseDir });

	const createdUpload = await manager.createUploadFromDataUrl({
		threadId: "thread-1",
		filename: "note.txt",
		mediaType: "text/plain",
		dataUrl: "data:text/plain;base64,SGVsbG8gUm92bw==",
	});

	assert.equal(createdUpload.filename.endsWith(".txt"), true);
	assert.equal(createdUpload.mediaType, "text/plain");

	const loadedUpload = await manager.getUpload(createdUpload.id);
	assert.ok(loadedUpload);
	assert.equal(loadedUpload?.buffer.toString("utf8"), "Hello Rovo");
	await fs.access(
		path.join(
			baseDir,
			"rovo-app",
			"threads",
			"thread-1",
			"uploads",
			createdUpload.id,
			"metadata.json",
		),
	);
	await fs.access(
		path.join(
			baseDir,
			"rovo-app",
			"threads",
			"thread-1",
			"uploads",
			createdUpload.id,
			"blob",
		),
	);
});

test("rovo app managers never resolve a hostile thread or upload id outside their directories", async (t) => {
	const root = await createTempBaseDir();
	t.after(() => fs.rm(root, { recursive: true, force: true }));
	const baseDir = path.join(root, "data");
	// A file beside the data directory that `../` ids would reach.
	const outside = path.join(root, "outside");
	await fs.mkdir(outside, { recursive: true });
	await fs.writeFile(path.join(outside, "keep.txt"), "keep");
	const threads = createRovoAppThreadManager({ baseDir, logger: console });
	const votes = createRovoAppVoteManager({ baseDir });
	const documents = createRovoAppDocumentManager({ baseDir });
	const uploads = createRovoAppUploadManager({ baseDir });
	const isInvalidInput = (error) => error?.status === 400 && error?.code === "INVALID_INPUT";

	for (const id of ["../../../outside", "../../..", "/tmp", "a/b", ".hidden"]) {
		await assert.rejects(threads.deleteThread(id), isInvalidInput, `deleteThread ${id}`);
		await assert.rejects(threads.createThread({ id, title: "x" }), isInvalidInput, `createThread ${id}`);
		await assert.rejects(votes.setVote({ threadId: id, messageId: "m1", value: "up" }), isInvalidInput, `setVote ${id}`);
		await assert.rejects(documents.deleteDocumentsByThread(id), isInvalidInput, `deleteDocumentsByThread ${id}`);
		await assert.rejects(
			uploads.createUploadFromBuffer({ threadId: id, filename: "a.txt", mediaType: "text/plain", buffer: Buffer.from("x") }),
			isInvalidInput,
			`createUpload ${id}`,
		);
		assert.equal(await uploads.getUpload(id), null, `getUpload ${id}`);
	}
	assert.equal(await fs.readFile(path.join(outside, "keep.txt"), "utf8"), "keep");
});

test("rovo app thread listing skips directory entries that are not thread ids", async (t) => {
	const baseDir = await createTempBaseDir();
	t.after(() => fs.rm(baseDir, { recursive: true, force: true }));
	const threads = createRovoAppThreadManager({ baseDir, logger: console });
	await threads.createThread({ id: "thread-1", title: "Kept" });
	const threadsRoot = path.join(baseDir, "rovo-app", "threads");
	await fs.writeFile(path.join(threadsRoot, ".DS_Store"), "");
	await fs.mkdir(path.join(threadsRoot, ".tmp"), { recursive: true });
	assert.deepEqual((await threads.listThreads()).map((thread) => thread.id), ["thread-1"]);
	await threads.deleteAllThreads();
	assert.deepEqual(await threads.listThreads(), []);
});

test("a thread keeps its session replay cursor only while it stays on that session", async () => {
	const baseDir = await createTempBaseDir();
	const manager = createRovoAppThreadManager({ baseDir, logger: console });
	const created = await manager.createThread({ id: "thread-1", sessionId: "session-1" });
	assert.equal(created.sessionReplayCursor, null);

	const recorded = await manager.updateThread("thread-1", {
		sessionReplayCursor: { sessionId: "session-1", messageId: "u1" },
	});
	assert.deepEqual(recorded.sessionReplayCursor, { sessionId: "session-1", messageId: "u1" });

	const titled = await manager.updateThread("thread-1", { title: "Renamed" });
	assert.deepEqual(titled.sessionReplayCursor, { sessionId: "session-1", messageId: "u1" });
	assert.deepEqual(
		(await manager.getThread("thread-1")).sessionReplayCursor,
		{ sessionId: "session-1", messageId: "u1" },
	);

	const moved = await manager.updateThread("thread-1", { sessionId: "session-2" });
	assert.equal(moved.sessionReplayCursor, null);

	const mismatched = await manager.updateThread("thread-1", {
		sessionReplayCursor: { sessionId: "session-1", messageId: "u2" },
	});
	assert.equal(mismatched.sessionReplayCursor, null);
});
