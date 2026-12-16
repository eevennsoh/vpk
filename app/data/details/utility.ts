import type { ComponentDetail } from "@/app/data/component-detail-types";

export const UTILITY_DETAILS: Record<string, ComponentDetail> = {
	"cone-safezone": {
		apiName: "ConeSafezone",
		description: "Keeps hover previews open while the pointer travels diagonally between a trigger and a card, in either direction. Nested previews hold their parent open until the pointer leaves the whole interaction. Built on the shared HoverCard primitive, with a 300 ms pause allowance inside the cone.",
		importStatement: 'import { ConeSafezone, ConeSafezoneTrigger, ConeSafezoneContent } from "@/components/utils/cone-safezone";',
		demoLayout: { previewContentWidth: "full", examplesContentWidth: "full" },
		usage: `import { ConeSafezone, ConeSafezoneTrigger, ConeSafezoneContent } from "@/components/utils/cone-safezone";
import { Button } from "@/components/ui/button";

<ConeSafezone openDelay={120} closeDelay={80} graceMs={300}>
	<ConeSafezoneTrigger render={<Button variant="outline" />}>
		Hover session
	</ConeSafezoneTrigger>
	<ConeSafezoneContent side="right" sideOffset={8}>
		<p>Session details</p>
		<ConeSafezone>
			<ConeSafezoneTrigger render={<Button variant="link" />}>
				Preview artifact
			</ConeSafezoneTrigger>
			<ConeSafezoneContent side="right">
				<p>The parent stays open while you visit this card.</p>
			</ConeSafezoneContent>
		</ConeSafezone>
	</ConeSafezoneContent>
</ConeSafezone>`,
		examples: [
			{ title: "Placement", description: "Try physical and logical sides in either reading direction. Left starts open. The cone follows the final popup position after collision handling and protects the return journey too.", demoSlug: "cone-safezone-placement" },
			{ title: "Controlled state", description: "Starts open with externally controlled state. Dismiss explicitly and allow a longer pause. Keyboard focus and Escape continue to work.", demoSlug: "cone-safezone-controlled" },
		],
		props: [
			{ name: "graceMs", type: "number", default: "300", description: "Pause allowance inside the cone, renewed by pointer movement. Moving out of the cone uses normal dismissal." },
			{ name: "debug", type: "boolean", default: "false", description: "Keeps the cursor-to-destination cone visible while the preview is open, following pointer movement and popup positioning without intercepting input. Nested roots inherit the setting unless overridden." },
			{ name: "open / defaultOpen", type: "boolean", description: "Controlled or initial open state, matching HoverCard." },
			{ name: "onOpenChange", type: "(open, details) => void", description: "Called for accepted open-state requests. Cancel through details.cancel() to keep the current state." },
			{ name: "openDelay / closeDelay", type: "number", description: "Normal hover delays, passed to the shared HoverCard trigger." },
			{ name: "handle", type: "HoverCardHandle<Payload>", description: "Optional handle for detached triggers and shared payload viewports. Create one with createConeSafezoneHandle()." },
		],
		subComponents: [
			{ name: "ConeSafezoneTrigger", description: "Shared HoverCard trigger. Supports render, payload, and detached handles." },
			{ name: "ConeSafezoneContent", description: "Shared portalled HoverCard content with cone tracking and nested retention. Supports side, align, offsets, and refs." },
			{ name: "ConeSafezoneViewport", description: "Shared HoverCard viewport for switching content between detached triggers." },
		],
	},
	"agent-browser": {
		description:
			"An AI-assisted browser workspace for VPK. Binds chat actions to a dedicated embedded browser workspace with real tabs, live preview streaming, accessibility snapshots, and an explicit fullscreen preview route.",
		demoLayout: { previewContentWidth: "full" },
	},
	"dialkit-timeline": {
		apiName: "DialTimeline",
		description: "DialKit’s floating timeline dock editing a card entrance across three tracks. Scrub the playhead, move or resize a clip, and use the timeline button in the floating panel to show or hide the dock.",
		importStatement: 'import { DialRoot, DialTimeline, useDialKit, useDialTimeline } from "dialkit";',
		demoLayout: { previewContentWidth: "full" },
		usage: `"use client";

import { DialRoot, DialTimeline, useDialKit, useDialTimeline } from "dialkit";
import "dialkit/styles.css";

export default function CardEntrance() {
  const { scale } = useDialKit("Card preview", { scale: [1, 0.75, 1.25, 0.01] });
  const timeline = useDialTimeline("Card entrance", {
    enter: {
      at: 0,
      duration: 0.7,
      from: { y: 24, opacity: 0.35 },
      to: { y: 0, opacity: 1 },
      transition: { type: "spring", bounce: 0.2 },
    },
  });
  const { y, opacity } = timeline.enter.current;

  return (
    <>
      <div style={{ opacity, transform: \`translateY(\${y}px) scale(\${scale})\` }}>Card</div>
      <DialRoot position="bottom-right" theme="system" productionEnabled />
      <DialTimeline theme="system" productionEnabled />
    </>
  );
}`,
	},
	gui: {
		description: "VPK’s standalone panel for editing React state. Try the controls on a live card preview and copy the settings as JSON.",
		importStatement: 'import { GUI } from "@/components/utils/gui";',
		demoLayout: { previewContentWidth: "full" },
		usage: `"use client";

import { useState } from "react";
import { GUI } from "@/components/utils/gui";

export default function Example() {
  const [radius, setRadius] = useState(16);

  return (
    <GUI.Panel title="Card settings" values={{ radius }}>
      <GUI.Control
        id="card-radius"
        label="Corner radius"
        value={radius}
        defaultValue={16}
        min={0}
        max={32}
        step={1}
        unit="px"
        onChange={setRadius}
        valueKeys="radius"
      />
    </GUI.Panel>
  );
}`,
		props: [
			{ name: "value / checked", type: "Control-specific", description: "The value held by the parent component." },
			{ name: "onChange", type: "(value) => void", description: "Receives the next value when an editor changes." },
			{ name: "defaultValue", type: "Control-specific", description: "Enables a reset action on editors that support it." },
			{ name: "valueKeys", type: "string | readonly string[]", description: "Registers keys for the panel’s JSON copy action while an editor is mounted." },
		],
		subComponents: [
			{ name: "GUI.Panel", description: "Collapsible container with JSON copy and an optional action." },
			{ name: "GUI.Section", description: "Collapsible group with an optional top divider and initial open state." },
			{ name: "GUI.Control", description: "Number input and slider with a range, step, unit, reset, and disabled state." },
			{ name: "GUI.PercentControl", description: "Edits a normalized value as a percentage." },
			{ name: "GUI.PointControl", description: "Edits a normalized two-axis point by dragging a marker or editing its coordinates." },
			{ name: "GUI.Toggle", description: "Boolean switch with optional helper text." },
			{ name: "GUI.Select", description: "Segmented choices or a dropdown with optional swatches, descriptions, and a pinned choice." },
			{ name: "GUI.SegmentedControl", description: "Selects one string or boolean value from a row of options." },
			{ name: "GUI.TextInput", description: "Controlled single-line text field." },
			{ name: "GUI.ColorInput", description: "Color picker and text input for hex or CSS colors." },
			{ name: "GUI.ColorList", description: "Editable palette with optional add, remove, and reset actions." },
			{ name: "GUI.RgbaColorInput", description: "Color editor with RGB, HSL, hex, and alpha controls for an RGBA tuple." },
			{ name: "GUI.ImageInput", description: "Local file picker with a thumbnail, custom upload and clear callbacks, and configurable labels." },
			{ name: "GUI.SwatchGroup", description: "Multi-select swatches with a configurable shape and minimum selection count." },
		],
	},
	"streamdown": {
		description: "A streaming-optimized React Markdown renderer with syntax highlighting, Mermaid diagrams, math rendering, and CJK support. The demo showcases the current animated streaming API, line numbers, link-safety handling, custom HTML tags, normalized HTML indentation, and both streaming and static rendering modes.",
	},
	"multiport": {
		description: "A concurrent chat testing surface that renders three independent Sidebar Chat panels side by side. Supports Tab key navigation between panels for multi-stream validation.",
		importStatement: `import MultiportDemo from "@/components/website/demos/utils/multiport-demo";`,
	},
	"image-generation": {
		description: "An interactive test harness for image generation via AI Gateway. Sends prompts to /api/chat-sdk with provider: \"google\", streams SSE responses, and displays both text and generated images with download support. Configure AI_GATEWAY_URL_GOOGLE (preferred), or use a Google/Gemini AI_GATEWAY_URL, to enable native image generation.",
	},
	"sound-generation": {
		description: "An interactive text-to-speech harness that posts text input to /api/sound-generation, synthesizes voice output with tts-latest, and returns playable downloadable audio.",
	},
	"ui-generation": {
		description: "A client-side showcase of json-render, rendering structured JSON specs into live UI with data dashboards, interactive forms, chart visualizations, and 3D scenes powered by React Three Fiber.",
		demoLayout: { previewContentWidth: "full" },
	},
	"tool-invocation": {
		description:
			"A simulated chat interface demonstrating real-time AI agent tool invocations with permission control. Shows tool calls with expandable arguments, results, Allow/Deny permission flows, and various tool states (running, completed, denied, error). Inspired by streaming agent architectures.",
		importStatement: `import ToolInvocationDemo from "@/components/website/demos/utils/tool-invocation-demo";`,
		demoLayout: { previewContentWidth: "full" },
	},
	"visual-json": {
		description: "A schema-aware, embeddable visual JSON editor by Vercel Labs. Provides tree navigation, form editing, diff comparison, search, drag-and-drop reordering, and keyboard navigation for inspecting and editing JSON data.",
		demoLayout: { previewContentWidth: "full" },
		usage: `import { JsonEditor, DiffView, VisualJson, TreeView, FormView } from "@visual-json/react";

// All-in-one editor
<JsonEditor value={data} onChange={setData} schema={schema} height={500} />

// Composable: provider + views
<VisualJson value={data} onChange={setData} schema={schema}>
  <TreeView />
  <FormView />
</VisualJson>

// Diff comparison
<DiffView originalJson={original} currentJson={edited} />`,
	},
};
