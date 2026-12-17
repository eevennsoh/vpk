# Motion between chapter figures

Use an incoming `motion` recipe when adjacent drawings share an object, an action or a visual structure the reader can follow. An independent figure opens on its own complete drawing. Use an anatomy hero for a scene that needs continuous depth, lighting, or simulation beyond the SVG marks in the chapters.

## Plan the transition

1. Scrub the reference and mark four frames. Find the last readable pose, the first move, the frame where meaning changes, and the next readable pose. Capture a mid-frame strip. Record observed timings separately from inferred easing.
2. Name what survives. Match the same actor, part, series or organizing line by an explicit selector on each side. Let its neighbors retire or arrive in dependency order. A node lands before its connectors finish drawing. A label stays attached or appears when its mark is ready. Carrying a single thing through an otherwise clear stage gives the reader a point to follow.
3. Treat unrelated units and populations as separate evidence. Retire the earlier ticks and numeric values before geometry leaves the old scale. Carry a shape without its numeric label, then show the new units after placement. Never count from a percentage into a ticket volume or turn each alert into a ticket. Keep both endpoint drawings and their tooltips accurate.
4. Compose the same move for narrow widths. Keep the highest-priority subject wholly in view at the halfway point. Use `figure.compact` to enlarge type and move labels in place. If the story needs horizontal panning, check the focal subject and use the named scroll region rather than shrinking labels below 11px.

Try holding the origin of a chart while its main curve repositions and the comparison line draws in. When a data point becomes the centre of a diagram, let the point land before its branches arrive. For a sequence that rearranges a set of objects, keep a guide in place while they regroup. Set the timing from the amount of travel and give readers time to see the result before the next change.

## Write the incoming recipe

Place `motion` on the destination step. `start` is the resting fraction of the interval from the preceding chapter time to the destination time. It defaults to `0.35`. Each track's `at: [start, end]` is a fraction of the *remaining* interval, from 0 to 1. Each track eases in and out with smoothstep. There is no autonomous clock, scroll smoothing, or velocity state.

```js
{
	id: 'request',
	time: 4,
	figure: { asset: 'diagrams/swimlane.html', compact: { Validate: [0, 4] } },
	motion: {
		start: .35,
		carry: [
			{
				key: 'server',
				from: '[data-vpk-focal="app-server"]:is(rect)',
				to: '[data-vpk-focal="validate"]:is(rect)',
				labels: true,
				at: [.18, .64],
			},
		],
		exit: [{ select: 'polyline', effect: 'draw', at: [0, .24] }],
		enter: [
			{ select: 'polyline', effect: 'draw', at: [.56, .9], spread: .5 },
			{ select: 'polygon', at: [.68, .94], spread: .5 },
		],
	},
}
```

| Field | Behaviour |
| --- | --- |
| `carry` | Each `key` binds one drawable mark on either side using `from` and `to`. Rectangles match corresponding corners. Circles, ellipses, lines, polylines, polygons and a single absolute M/L path use matched outline samples. Use direct paint and coordinates in the drawing’s viewBox. Inline paths must use absolute M and L with optional Z. |
| `labels: true` | Two carried rectangles can carry their following text siblings. Text moves at its original size. The earlier label leaves before the new one arrives. |
| `via: 'level'` and `bow` | A carry can pass through a horizontal guide. Use `bow` for a signed vertical detour in the outer 800×500 stage’s units. |
| `exit` and `enter` | Each `select` binds a set in the respective source drawing. `fade` is the default. `draw` traces a stroke. `wipe` reveals or retreats from left to right. `offset: [dx, dy]` and `scale` set the off-pose in SVG units. `spread` distributes a fraction of the window across marks in document order. Negative spread reverses the order. |
| `ring: [cx, cy, radius]` | Moves selected rectangles into a circle in their own drawing. Use it as a bridge to a new spatial structure. Clear values before moving. |
| Unassigned marks | Old context retires in the first fifth of the move. New context appears in the last fifth. Name more tracks when ordering matters. |
| `figure.compact` | `true` uses compact type. A map also takes text labels to `[dx, dy, degrees?]` in SVG units. `false` on a label hides redundant detail in the compact drawing only. Put that detail in the chapter or tooltip. Compact type, pans and ordinary label sizes follow the shared figure layout. |

Use the same geometry for both endpoint drawings and build-time selectors. Selectors match settled SVG before the chart runtime adds overlays. A missing selector, a multiply matched carry, or overlapping tracks in one drawing fails the build with the destination chapter id. Reuse an existing library asset or author an accurate inline SVG. You can use recipes with JSON assets and templates or with a module.

## Input and verification

- Page scroll, the progress controls, and Video sample the same pose. Pointer navigation across one authored boundary runs the active interval. A distant chapter jump or keyboard navigation lands on the requested still. Switching modes opens the chosen view at its beginning.
- Under reduced motion the current chapter still is available immediately. Intermediate SVGs expose one accessible image description. Pointer and keyboard chart regions return when the drawing settles.
- Verify a real wheel or touch path forward and backward across each boundary. Also seek the same timestamps in a different order and compare geometry. Test an adjacent reversal, a distant jump, snapshots and print. Inspect the 25%, 50%, and 75% poses in light and dark plus the first and last rendered frames. Check keyboard, touch and 320px layout. Measure rendering and actual input on the same baseline device.
- See [the page read path](../assets/examples/page-read-path/content.mjs) for diagram nodes, the card surface, and the pipeline rail. See [the support review](../assets/examples/support-automation-review/content.mjs) for separated units, a line opening into a band, and the alert grid handing its spatial structure to a separately labelled chord diagram.
