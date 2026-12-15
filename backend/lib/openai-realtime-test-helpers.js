const WebSocket = require("ws");

const { RealtimeSession, SESSION_STATE } = require("./openai-realtime");

function createReadySession() {
	const openaiMessages = [];
	const logEntries = [];
	const clientMessages = [];
	const clientWs = {
		readyState: WebSocket.OPEN,
		send(payload) {
			clientMessages.push(JSON.parse(payload));
		},
	};
	const session = new RealtimeSession(clientWs, {
		onLog: (scope, message) => {
			logEntries.push({ scope, message });
		},
	});

	session._state = SESSION_STATE.READY;
	session._openaiWs = {
		readyState: WebSocket.OPEN,
		send(payload) {
			openaiMessages.push(JSON.parse(payload));
		},
		close() {},
		ping() {},
		terminate() {},
	};

	return {
		clientMessages,
		session,
		openaiMessages,
		logEntries,
	};
}

function sendOpenAIEvent(session, event) {
	session._handleOpenAIMessage(Buffer.from(JSON.stringify(event)));
}

module.exports = { createReadySession, sendOpenAIEvent };
