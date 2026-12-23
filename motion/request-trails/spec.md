## Concept

"The Life of a Request" is a full-screen backend portfolio for a fictional backend developer, Sam Vale. A request is a comet of light that travels across a living map of six services (Gateway, Auth, API, Cache, Database, Queue). Each hop's latency sets how fast the comet crosses it and how hot the link glows. Press "Send request" to fire one, or drag a service's latency up and watch the total and the culprit change. The point: in a backend, the slow hop is the whole story, and you can see it.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #0a0605 | Page background, theme colour |
| cream | #f6e6d0 | Logo, service names, main text |
| muted | #b39a82 | Tagline, labels, hints, service descriptions |
| ember | #ff7a2a | Logo dot, Send button gradient, heat ramp midpoint |
| amber | #ffc766 | Total latency, selected chip, slider thumb, latency values |
| red | #ff3b2f | Bottleneck callout, hot glow, hot links |
| line | #ffffff1a | Hairline borders on chips and buttons |
| heat ramp | #ffc766 → #ff7a2a → #ff3b2f | Link and node colour by latency (see Heat) |

Fonts are system stacks, no downloads. Serif (display, numerals, service latency labels): `"Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", "DejaVu Serif", Georgia, serif`. Mono (labels, caps, controls): `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`. The title is Regular 400 at `clamp(34px, 5.4vw, 84px)` with line-height 0.98 and letter-spacing −0.03em, with "a Request" set in italic. The total is serif 400 at `clamp(52px, 6.4vw, 96px)`.

The background is a radial gradient from #2a1409 through #170b06 to ink, centred at 50% 55%. A 28 px dot grid (#ffffff0c dots) is masked to the middle. A film-grain overlay at 7% opacity, screen-blended, sits on top. When the page is hot the dot grid tints to #ff6a4a14.

## Layout

- Top left: the logo "Sam Vale" in italic serif with a 8 px ember dot that glows.
- Top right: "BACKEND DEVELOPER" in mono caps, muted.
- Left, under the logo: the h1 "The Life of *a Request*" in two lines, then the tagline "What happens after you press submit?" in mono.
- Top right, under the role: the readout. "TOTAL LATENCY" label, the total in large serif amber with a small "ms" unit, the culprit line ("Slowest: Database, 64 ms of 124 ms (52%)") and "REQUESTS SENT n".
- Centre: the full-viewport canvas. The client origin sits at the left, then six nodes along a wave.
- Bottom centre (dock, width `min(980px, 100% − 2 × pad)`, pad = `clamp(20px, 4vw, 64px)`): a six-column row of service chips, then a foot row. The foot has the inspector on the left (service name in italic serif, one-line description, and a stepper: "−", a slider, the value, "+", and a Reset ghost button) and the "Send request" pill on the right.
- Bottom centre hint in mono caps, muted at 55% opacity.
- Bottom left: the white pill "How this page was made →".

Breakpoints:
- Under 1100 px: chip numbers hidden, chip text stacks.
- Under 900 px: the title is capped at `100% − 2 × pad − 290px`, the readout at 270 px, and the inspector description is hidden.
- Under 760 px: the title and readout sit at top 56 px, the role label is hidden, the readout's culprit line becomes visually hidden (still in the DOM for screen readers), and the foot stacks with the Send button above the inspector.
- Under 600 px: the chips become one horizontal row with a fade mask on the right edge. The hint is hidden. The pill moves to bottom 12 px and right 12 px.
- Under 360 px: the h1 drops to 26 px.
- Under 500 px tall (landscape phones): the readout's culprit and "requests sent" lines are visually hidden, the inspector description is hidden, and the hint is hidden.

## The map

Node positions depend on the viewport. The canvas covers the full window; the DPR is capped at 2.

1. Wide layouts (the default): six nodes on a sine-like wave between `sx = max(28, W × 0.07)` and `ex = W − max(34, W × 0.07)`, spaced evenly. Vertical amplitude is `clamp((yMax − yMin)/2, 10, 112)`, and the pattern is −1, 0.8, −0.9, 0.9, −0.8, 0.7 times that amplitude. The client origin is at `sx`.
2. Narrow (under 600 px wide) with room for two rows: a zig-zag of two columns (27% and 73% of width) and three rows, with the client at 7% width on the top row.
3. Narrow with less room: a snake of two rows of three (columns 20%, 50%, 80%).

Each link is a cubic bezier between consecutive points. Its control points sit horizontally from the endpoints by 20% of the viewport width (mirrored for the far end), so links leave and arrive level. A lookup table of 40 samples gives arc length for even-speed travel.

Node visuals (radius 13 px desktop, 9 px when under 600 px wide or 500 px tall):
- A dark core (#130a06) with a 1.6 px ring in the node's heat colour (2.4 px when hovered).
- An inner dot in the heat colour, with a 45% opacity base that grows with the pulse.
- A radial glow of `R × (4 + 1.5h + 1.2 pulse)` whose strength is 0.1 + 0.3h + 0.4 pulse, plus 0.14 on hover and 0.06 when selected.
- A dashed selection ring at R + 7, rotating at 9 px/s, when the node is selected.
- A pulsing outer ring at R + 11 when the node is hot.
- Labels: the service name in mono caps (11 px, or 9.5 px compact), and the latency in serif (18 px, or 14 px compact). Labels sit on the side away from the nearest canvas edge; the name is above the node for nodes that sit higher and the latency sits below it.
- "CLIENT" in mono at the origin, with a hollow ring.

Links: the base stroke is 1.2 px at alpha 0.2 + 0.4h. A glow pass of 8 px at 0.11h alpha is drawn with additive blending for warm links. When the page has a completed request under reduced motion, links brighten to 0.85 alpha at 2 px.

Ambient: a radial glow of radius 260 px follows the pointer at rate 4 (`1 − e^(−dt × 4)`), with 9% orange. A small comet sparkle travels each link at speed `3 / (ms + 14)` with three dots per link.

## Heat

`h = clamp((ms − 10) / 80, 0, 1)`. The colour is amber at h = 0, ember at h = 0.5 and red at h = 1, interpolated linearly. A node or link is "hot" when its latency is at least 40 ms (h ≈ 0.375). Chips are `cool` below 25 ms, `warm` from 25 ms and `hot` from 40 ms.

## The request

- A request reads the latency of all six hops when it is sent, and takes `total × 14 ms` of wall-clock time (1 ms of simulated latency is 14 ms on screen). At the default 124 ms it lasts about 1.7 s.
- The head is a bright 2.8 px dot with a 30 px glow. Its current simulated time is shown as "N ms" in mono, 12 px (10 px compact), offset 12 px right and 12 px above.
- The trail is 34 samples, spanning 0.34 s of wall time. Each sample is a segment, drawn twice: a 10 px soft glow and a 3.4 px core in a mix of 60% hop heat and 40% cream. Width and alpha fall off with age.
- When the head crosses a node, that node pulses (pulse = 1, decaying at rate 2.4) and a ripple ring of 0.9 s expands from R to R + 40 px in the heat colour.
- Embers: on hops with h > 0.3, particles spawn at a rate of `60 × h` per second (capped at 160 alive), rise at 10–36 px/s and fade over 0.7–1.3 s.
- At the end the trail fades over 3 simulated-time units (about 42 ms of wall time, since one simulated ms is 14 ms on screen) and the request is removed 4 units after completion. The "200 OK" popup carries the completion cue. A "200 OK · N ms" popup shows above or below the Queue node for 2.2 s. Completed requests increment `data-completed` and the "Requests sent" counter stays at the user's count.
- At most eight requests are in flight. A ninth send is ignored.
- The page fires one demo request automatically at 2.4 s of intro time. It does not count toward "Requests sent".

## Interaction

- Opening: at 350 ms the page becomes ready (`data-phase="ready"`). Links draw in with a 0.2 s stagger (0.5 s each, starting at 0.15 s). Nodes fade and scale in with a 0.2 s stagger (0.4 s each, starting 0.3 s after the same 0.15 s offset). Chrome elements fade up 10 px over 0.9 s. The title is delayed 0.1 s, the readout 0.2 s, the dock 0.35 s and the hint 0.6 s. The callout appears after 1.9 s.
- Total latency: the displayed number eases toward the sum of the six hops at rate 9 (`1 − e^(−dt × 9)`), with a snap within 0.5 ms.
- Selecting a service: click or keyboard Enter/Space on a chip, or click a node on the canvas. The selected chip gets an amber border, the inspector shows its name and description, and the slider shows its latency. The chip row scrolls to centre the selected chip on narrow layouts (smooth, unless reduced motion).
- Latency: the slider (1–400 ms, step 1), the − and + buttons (±10 ms, clamped to 1–400, disabled at the limits), and the value output all write the selected service's latency. Changes apply to the next request. The total, the culprit line, the chip values and the callout update on every change.
- Reset: restores all six services to their base latencies (Gateway 8, Auth 14, API 22, Cache 6, Database 64, Queue 10 ms). It is disabled when they already match.
- Hover: moving the pointer within 14 px (desktop) of a node shows a tooltip card (236 px wide, 12 px padding, 6 px radius) with the service name in serif, its latency, and a one-sentence description. The card sits 16 px above the node, or below it if that clips the top or dock. Keyboard focus on a chip shows the same card. The chip hover also shows it.
- Touch: a tap on a node selects it and keeps its card open for 2.8 s. The hit radius on touch is R + 26.
- Bottleneck callout: when the slowest hop is at least 40 ms, the page gets `is-hot`, a red callout reads "BOTTLENECK · N ms · share% of the request" (shortened under 900 px), and it is placed beside the slowest node. Candidates are tried in this order: above, below, right, left. The first one that stays inside the canvas and avoids labels and other nodes wins. If none fits, the callout is hidden and the readout still names the culprit. The callout is suppressed while the card for that same node is open.
- Escape: clears the hover card and any keyboard focus preview. It does not change the selection.
- Pointer follow: the page tracks pointer position for the ambient glow (rate 4). The pointer is not used for tilt.

## Data attributes for tests

`main.page` carries `data-phase` (loading → ready), `data-total-ms`, `data-slowest` (service id), `data-bottleneck` (service id or `none`), `data-requests` (sent count), `data-completed`, `data-inflight` and `data-selected`, plus class `is-hot`. Chips carry `aria-pressed`, `data-heat` (cool, warm, hot) and the node positions `data-x` and `data-y` in viewport pixels. `#callout` gets class `on` while visible.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once. The intro is skipped (the clock starts at 20 s, so everything is in its final state). There is no demo request, no per-frame animation, no pointer glow, no comet sparkle, no ember or ripple, no pulsing callout dot or ring, and no dashed selection spin. The canvas redraws only when the state changes. Sending a request completes instantly: `data-completed` increments, the links brighten, and the "200 OK · N ms" label appears beside Queue. CSS transitions on the chrome, chips, stepper and total are off, and the pill does not animate. The total jumps to its new value.

If Canvas 2D is unavailable the map is not drawn (the draw step returns early) and the page keeps running its state logic. The title, readout, chips, stepper and Send button are plain HTML and keep working, and `data-phase` still becomes ready. Requests are counted but do not animate. There is no WebGL and no network dependency.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, and no sideways scroll at 320, 390, 768, 844 and 1440 px.
- At all five viewports the h1, logo, dock, Send button, pill and readout stay inside the viewport, and the title does not overlap the readout.
- Send request makes a trail that reaches Queue and updates `data-requests` and `data-inflight`.
- The stepper changes the Cache latency from 6 to 16 ms (+10) and the total from 124 to 134 ms. Setting it to 200 ms makes Cache the culprit and shows the callout. Reset returns the total to 124 ms.
- A 120 ms Queue latency turns the page hot and names Queue. Dropping the slowest hop to 10 ms cools the page.
- Keyboard: Enter selects a chip, and the slider responds to ArrowRight, moving the value by one step (3 presses take Auth from 14 to 17 ms). Space selects a chip.
- Pointer: hovering a node shows its card (API), and clicking selects it. Leaving the canvas hides the card.
- Reduced motion: the page is ready at once, the total is 124 ms, sending completes at once with `data-completed="1"`, and the dock has no transition.
