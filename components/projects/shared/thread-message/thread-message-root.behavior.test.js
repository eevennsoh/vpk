const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const CSS_MODULE = "export default new Proxy({}, { get: (_, key) => String(key) });";

test("ThreadMessageRoot invokes renderWidget once per render and shares hasWidgetPayload with ThreadMessageContent", async () => {
	const calls = [];
	const message = {
		id: "assistant-1",
		role: "assistant",
		parts: [
			{ type: "text", text: "Here is your widget.", state: "done" },
			{
				type: "data-widget-data",
				data: {
					type: "custom-card",
					payload: { title: "Release readiness" },
				},
			},
		],
	};

	const view = await renderComponent({
		mocks: {
			"@/components/ui-custom/message-markdown": `
				export function MessageResponse({ children }) {
					return <div data-markdown>{children}</div>;
				}
			`,
		},
		props: { calls, message },
		source: `import React from "react";
			import { ThreadMessage } from "@/components/projects/shared/thread-message";

			export default function Probe({ calls, message }) {
				const renderWidget = (widget) => {
					calls.push(widget);
					return <div data-widget>{widget.type}:{widget.data.title}</div>;
				};
				return (
					<ThreadMessage.Root message={message} surface="fullscreen" renderWidget={renderWidget}>
						<ThreadMessage.Content />
						<ThreadMessage.Widget position="after-content" />
					</ThreadMessage.Root>
				);
			}`,
	});

	assert.equal(calls.length, 1, "renderWidget must only be invoked once per message render");
	assert.equal(view.container.querySelector("[data-widget]").textContent, "custom-card:Release readiness");
	const contentWrapper = view.container.querySelector("[data-markdown]").parentElement;
	assert.equal(contentWrapper.className.includes("mb-2"), true, "ThreadMessageContent applies mb-2 when hasWidgetPayload is true");
});

test("useAssistantThinkingTraceState memoizes onOpenChange and its returned state object", async () => {
	const snapshots = [];
	const message = {
		id: "assistant-trace-1",
		role: "assistant",
		parts: [
			{
				type: "data-thinking-status",
				data: { label: "Inspecting workspace", content: "Checking files" },
			},
		],
	};

	const view = await renderComponent({
		props: { message, snapshots },
		source: `import React, { useState } from "react";
			import { useAssistantThinkingTraceState } from "@/components/projects/shared/components/assistant-thinking-trace";

			export default function Probe({ message, snapshots }) {
				const [tick, setTick] = useState(0);
				const state = useAssistantThinkingTraceState({
					message,
					isThinkingLifecycleStreaming: false,
					isResponseInFlight: false,
				});
				snapshots.push(state);
				return <button type="button" onClick={() => setTick((value) => value + 1)}>Rerender {tick}</button>;
			}`,
	});

	await view.click(view.getByRole("button", { name: "Rerender 0" }));
	assert.equal(snapshots.length >= 2, true);
	const previous = snapshots[snapshots.length - 2];
	const latest = snapshots[snapshots.length - 1];
	assert.equal(latest.onOpenChange, previous.onOpenChange, "onOpenChange callback must stay referentially stable");
	assert.equal(latest, previous, "thinking trace state object must stay referentially stable when inputs are unchanged");
});

test("ChatMessages skips re-rendering completed turns while the latest assistant message streams", async () => {
	const renderCounts = new Map();
	const user1 = {
		id: "u-1",
		role: "user",
		parts: [{ type: "text", text: "First question" }],
	};
	const assistant1 = {
		id: "a-1",
		role: "assistant",
		parts: [
			{ type: "text", text: "Completed answer", state: "done" },
			{ type: "data-widget-data", data: { type: "summary-card", payload: { label: "Stable" } } },
		],
	};
	const user2 = {
		id: "u-2",
		role: "user",
		parts: [{ type: "text", text: "Second question" }],
	};

	const view = await renderComponent({
		mocks: {
			"@/components/projects/shared/components/chat-messages.module.css": CSS_MODULE,
			"@/components/ui-custom/message-markdown": `
				export function MessageResponse({ children }) {
					return <div data-markdown>{children}</div>;
				}
			`,
		},
		props: { assistant1, renderCounts, user1, user2 },
		source: `import React, { useCallback, useState } from "react";
			import { ChatMessages } from "@/components/projects/shared/components/chat-messages";

			export default function Probe({ user1, assistant1, user2, renderCounts }) {
				const [tokenIndex, setTokenIndex] = useState(1);
				const streamingAssistant = {
					id: "a-2",
					role: "assistant",
					parts: [{ type: "text", text: "Token " + tokenIndex, state: "streaming" }],
				};
				const uiMessages = [user1, assistant1, user2, streamingAssistant];
				const renderWidget = useCallback((widget, message) => {
					renderCounts.set(message.id, (renderCounts.get(message.id) ?? 0) + 1);
					return <div data-widget-id={message.id}>{widget.data.label}</div>;
				}, []);
				return (
					<div>
						<button type="button" onClick={() => setTokenIndex((value) => value + 1)}>Stream token</button>
						<ChatMessages
							uiMessages={uiMessages}
							isStreaming
							renderWidget={renderWidget}
						/>
					</div>
				);
			}`,
	});

	assert.equal(renderCounts.get("a-1"), 1, "completed assistant message renders its widget once initially");

	await view.click(view.getByRole("button", { name: "Stream token" }));
	await view.click(view.getByRole("button", { name: "Stream token" }));

	assert.equal(renderCounts.get("a-1"), 1, "completed assistant turn must not re-render while latest turn streams");
	assert.equal(view.container.textContent.includes("Token 3"), true, "latest streaming turn updates to Token 3");
});
