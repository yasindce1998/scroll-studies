## Concept

"Release Line" is a full-screen portfolio hero for a fictional DevOps engineer, Jordan Reed. A build, drawn as a small yellow cube labelled `a4f9c21`, rides a glowing isometric conveyor through four glass gates: Build, Test, Security scan and Deploy. Each gate lights, scans with a cyan beam and passes or blocks. You press "Ship it" to start a run, flip a switch under any gate to make it fail, and watch the line halt in red and the build roll back to the start. A speed control replays the run at 0.5×, 1×, 2× or 4×. The point is that a release has to earn its way to production. Calm, industrial, precise.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #031416 | Page base, button and switch wells |
| deep | #061d21 | Floor plate (#041a1e in SVG) |
| paper | #e6fbff | Headline, main text |
| muted | #7fa3a8 | Tagline, labels, idle gate text |
| dim | #6a9096 | Hint line |
| yellow | #ffd60a | Logo mark, "Line", Ship it, idle token, hazard stripe |
| cyan | #29e6ff | Scan beam, passed gates, shipped token, speed selection |
| red | #ff4d4d | Armed switch, blocked gate, failed token, alarm vignette |

Fonts are system stacks, no downloads. Display sans is `Bahnschrift, "DIN Alternate", "Arial Narrow", "Ubuntu Sans", ui-sans-serif, Arial, sans-serif`, set uppercase at weight 800 with `font-stretch: 75%` for the headline (85% on buttons and gate names) so it reads as a condensed industrial face wherever a variable width axis exists. Mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`.

Background: radial gradient centred at 62% / 46% from #0b3a40 through #052026 (42%) to ink, a 56 px cyan hairline grid at 4% alpha masked to the same centre, a cyan radial glow behind the conveyor (turns red after a blocked run) and a fine noise overlay at 7% opacity.

## Layout

Desktop (above 1100 px, or landscape):

- Top left: logo "Jordan Reed" with a yellow square. Top right: "DEVOPS ENGINEER" in mono caps.
- Left, vertically centred, 380 px wide (max 27vw): the h1 "Release / Line" (up to 112 px, "Line" in yellow), the tagline "How a release earns its way to production.", a 6 px yellow hazard stripe, the mono hint "Ship a build · flip a gate to break it · keys 1–4", the live status line with a 2 px cyan (red when blocked) left rule, and the speed group (0.5×, 1×, 2×, 4×).
- Stage: left 430 px, right 40 px, top 64 px, bottom 214 px. A mono stamp (Standby, Shipped, or "Blocked at <gate>") sits at its top left and the run counter ("RUNS 00") at its top right.
- Dock along the bottom (left 430, right 40, bottom 64, 96 px tall): the yellow Ship it button (220 px) and four gate cards, each with number, name, state word and a fail switch.
- Bottom left: the white pill "How this page was made →".

Below 760 px wide the side block moves to the top (h1 up to 48 px, hint hidden), the stage fills the middle, and the dock stacks: full-width Ship it above a 2 × 2 grid of gate cards. Short phones (height 620 or less) shrink type and cards further and hide the hazard stripe. Landscape phones (height 480 or less) keep two columns with a 280 px side block. Portrait tablets (601–1100 px) use the stacked layout with a 72 px headline and a 2 × 2 gate grid. The pill moves to the bottom right under 600 px. The SVG gate labels are hidden below 760 px because the cards already name each gate.

## The conveyor

An inline SVG (viewBox 0 40 1000 660) draws an isometric scene from one function `iso(x, y, z) = (500 + (x − y) × 0.866, 385 + (x + y) × 0.5 − z)`.

- Floor plate 800 × 280 at z = −18 with a 50 unit cyan hairline grid.
- Belt 760 × 220, 18 deep: dark teal top (#0f4248 to #041a1e feel), near-black sides, cyan edge lines, a dashed yellow start pad on the left and a dashed cyan exit pad on the right, and four dashed flow lines that scroll (0.9 s linear loop) only while a run is in progress.
- Four glass gates at x = −210, −70, 70, 210, each 256 wide (y ±128) and 150 tall, drawn as a translucent cyan pane with a 1.6 px frame and a mono floor label ("01 BUILD" … "04 DEPLOY") in front of the belt.
- Gate states: idle (muted cyan frame), armed (red dashed frame and red label), scanning (brighter pane, cyan frame, a 3 px glowing beam sweeping from floor to top), pass (cyan frame and label), fail (red pane, 2.4 px red frame, red label).
- The build token is a 56 × 56 × 52 cube with three faces (top #ffd60a, sides #e7b90a and #c9a400) and a floating mono chip "a4f9c21" with a coloured outline. Tone: yellow while moving, red when blocked, cyan when shipped.

## Interaction

- Ship it starts a run; while running the button is disabled (`aria-disabled`), reads "Running…" and shows a muted amber. Gate switches are locked during a run.
- Each switch (`role="switch"`, `aria-label="Make <gate> fail"`) arms a gate in red. Keys 1 to 4 toggle the same switches. If several are armed, the first one on the line blocks.
- A run is a queue of timed steps, advanced each frame by `dt × 1000 × speed` ms (dt capped at 0.05 s): 240 ms fade out, 320 ms fade in at the start pad; per gate 620 ms roll in (ease-out quartic), 640 ms scan (beam rises 0 to 100%), then 300 ms pass. A blocked gate holds 900 ms in red with the alarm vignette pulsing (1.2 s), then the cube rolls back to the start over 1400 ms (ease-in-out cubic) and turns yellow again. A clean run ends with a 900 ms ease-out roll to the exit and a cyan cube.
- Speed buttons set the multiplier (0.5, 1, 2, 4) and use `aria-pressed`.
- The pointer position is smoothed with `value += (target − value) × (1 − exp(−dt × 3))` and exposed as `--px` and `--py` on the SVG.
- Status text is an `aria-live="polite"` line: for example "Test: scanning build a4f9c21." and "Rolled back. Test stopped build a4f9c21; nothing reached production."
- Page state: `data-phase` (loading, then ready at 350 ms), `data-stage` (idle, build, test, scan, deploy, rollback, shipped), `data-result` (idle, shipped, blocked), `data-runs`, `data-running`, `data-speed`, `data-alarm`, `data-blocked` (gate index or −1). Each gate card exposes `data-state` and `data-armed`.
- Entrance: at 350 ms logo, side block, stage and dock fade up 10 px with 0.9 s `cubic-bezier(0.22, 1, 0.36, 1)`, staggered 0.1 to 0.3 s; the pill fades up at 4 s.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, all CSS transitions are off, the flow lines and alarm pulse do not animate, the pill does not animate, and a run jumps through every step in one frame to its final state (shipped or blocked, rolled back) instead of animating. Everything still works and all state attributes update. There are no network requests and no external assets.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- Title block never overlaps the dock; Ship it, the gate cards, logo, pill and scene stay inside the viewport at all five sizes.
- Ship it with no armed gate ends with `data-result="shipped"`, `data-stage="shipped"`, `data-runs` incremented and all four gates in state `pass`.
- Arming Test and shipping ends `data-result="blocked"`, `data-blocked="1"`, gate 2 `fail`, gates 3 and 4 still `idle`, status mentions nothing reached production, stamp reads "Blocked at Test".
- Keys 1 to 4 and Enter on a switch toggle gates; Enter on Ship it starts a run.
- Speed buttons update `data-speed` and `aria-pressed`.
- Reduced motion: transitions are 0 s, the alarm has no animation, runs still complete.
