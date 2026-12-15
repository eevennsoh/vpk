const assert = require("node:assert/strict");
const test = require("node:test");
const WebSocket = require("ws");

const { SESSION_STATE } = require("./openai-realtime");
const { createReadySession, sendOpenAIEvent } = require("./openai-realtime-test-helpers");

function* responseTransportSequences(length, prefix = []) {
	if (length === 0) {
		yield prefix;
		return;
	}
	for (const action of ["request", "created", "force", "done", "interrupt", "explicit", "refresh", "close"]) {
		yield* responseTransportSequences(length - 1, [...prefix, action]);
	}
}

test("bounded fake-transport sequences preserve response intent and terminal close", (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	t.after(() => t.mock.timers.reset());
	const sequences = [
		...Array.from({ length: 4 }, (_, index) => [...responseTransportSequences(index + 1)]).flat(),
		["created", "force", "request", "explicit", "done"],
		["created", "request", "force", "explicit", "done"],
	];
	let checked = 0;
	for (const sequence of sequences) {
		const { session, openaiMessages } = createReadySession();
		const upstream = session._openaiWs;
		upstream.close = (code, reason) => {
			openaiMessages.push({ type: "transport.close", code, reason });
			upstream.readyState = WebSocket.CLOSING;
		};
		const configure = (explicit = false) => session.handleClientMessage(JSON.stringify({
			type: "session_update",
			config: {
				explicit_response_only: explicit,
				turn_detection: { type: "semantic_vad", create_response: false },
			},
		}));
		configure();
		openaiMessages.length = 0;
		let lifecycle = SESSION_STATE.READY;
		let active = false;
		let pending = null;
		let explicit = false;
		const trace = [];
		try {
			for (const [index, action] of sequence.entries()) {
				switch (action) {
					case "request":
						session.handleClientMessage(JSON.stringify({ type: "response_create" }));
						break;
					case "force":
						session.handleClientMessage(JSON.stringify({ type: "text_message_from_user", text: "bounded request" }));
						break;
					case "created":
						sendOpenAIEvent(session, { type: "response.created", response: { id: `response-${index}` } });
						break;
					case "done":
						sendOpenAIEvent(session, { type: "response.done", response: { id: `response-${index - 1}` } });
						break;
					case "interrupt":
						sendOpenAIEvent(session, { type: "input_audio_buffer.speech_started" });
						break;
					case "explicit":
						configure(true);
						break;
					case "refresh":
						session._scheduleSessionRefresh();
						t.mock.timers.tick(55 * 60 * 1_000);
						break;
					case "close":
						session.close();
						break;
				}

				const expected = [];
				switch (action) {
					case "request":
					case "force": {
						const forced = action === "force";
						if (lifecycle === SESSION_STATE.READY) {
							if (forced) expected.push("conversation.item.create");
							if (forced || !explicit) {
								if (active) pending = pending === true || forced;
								else expected.push("response.create");
							}
						}
						break;
					}
					case "created":
						active = true;
						break;
					case "done":
						active = false;
						if (pending !== null && lifecycle === SESSION_STATE.READY && (pending || !explicit)) {
							expected.push("response.create");
						}
						pending = null;
						break;
					case "interrupt":
						if (active) {
							if (lifecycle === SESSION_STATE.READY) expected.push("response.cancel");
							pending = null;
						}
						break;
					case "explicit":
						if (lifecycle === SESSION_STATE.READY) {
							explicit = true;
							expected.push("session.update");
						}
						break;
					case "refresh":
						if (lifecycle === SESSION_STATE.READY) {
							expected.push({ type: "transport.close", code: 1000, reason: "session refresh" });
							lifecycle = SESSION_STATE.REFRESHING;
						}
						break;
					case "close":
						if (lifecycle === SESSION_STATE.READY) {
							expected.push({ type: "transport.close", code: undefined, reason: undefined });
						}
						lifecycle = SESSION_STATE.CLOSED;
						break;
				}
				const outgoing = openaiMessages.splice(0).map((message) => message.type === "transport.close" ? message : message.type);
				trace.push({ action, outgoing, state: session.state });
				const diagnostic = JSON.stringify({ sequence: sequence.slice(0, index + 1), trace });
				assert.deepEqual(outgoing, expected, diagnostic);
				assert.equal(session.state, lifecycle, diagnostic);
			}
			checked += 1;
		} finally {
			session.close();
		}
	}
	t.diagnostic(`Checked ${checked} shortest-first sequences through depth 4 plus both depth-5 forced-coalescing orders`);
});
