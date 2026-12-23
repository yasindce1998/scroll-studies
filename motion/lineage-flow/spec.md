## Concept

"From Raw to Reliable" is a full-screen portfolio hero for a fictional data engineer, Kai Brooks. One reported number, $1,284,300 of monthly revenue, is traced back through its lineage as a left-to-right Sankey. Particles flow along bezier bands from four raw source tables, through cleaning and joins, into the final metric. Band widths are proportional to row counts. Small quality gates on the bands drop the bad rows and show how many. Click the total and the whole upstream trace lights up. Break one source and the total visibly stops being reliable. Calm, precise, editorial.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #070d1c | Page background base |
| ink glow | #13244f, #0a2b33 | Corner gradients (top right blue, bottom left teal) |
| paper | #e8edf7 | Main text, metric node |
| muted | #93a1bf | Labels, hints, notes |
| mint | #4fe3b5 | stripe_charges lineage, logo dot, "Reliable", selected total |
| gold | #f2c46d | app_store_sales lineage |
| rose | #f29aab | partner_invoices lineage |
| slate | #8fb4e8 | fx_rates lineage and the dashed rate lookups |
| alert | #ff7a57 | Dropped rows, stale source, unreliable total |
| line | #ffffff1f | Hairlines and chip borders |

Fonts are system stacks, no downloads. Sans is `"Avenir Next", "SF Pro Display", "Segoe UI Variable Display", "Helvetica Neue", "Ubuntu Sans", "Liberation Sans", system-ui` with `font-variant-numeric: tabular-nums lining-nums`. Mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The h1 is weight 600 at up to 68 px with -0.045em tracking, white to periwinkle gradient, and "Reliable" in a mint gradient. The background is two radial glows over a vertical #091129 to ink gradient, with a 5% noise overlay.

## Layout

Desktop (1440 x 900): a three-column grid with padding `84px var(--pad) 76px`, where `--pad` is `clamp(20px, 4vw, 64px)`.

- Top left: logo "Kai Brooks" with a mint dot. Top right: "DATA ENGINEER" in mono caps.
- Left column (260 to 400 px): h1, tagline "A total you can trace.", and the hint "Hover a band · Click any step · Break a source", vertically centred.
- Middle: the canvas stage. It fills the grid cell, with 112 px reserved on its right for the last column's labels.
- Right column (236 to 290 px), vertically centred: the metric name, the total as a button, the "Break a source" switch with a status note, and a live readout panel.
- Under the stage: the step list, four groups (Raw, Cleaned, Joined, Reported) of pill buttons, one per node.
- Bottom left: the white "How this page was made →" pill.

Portrait and phones (900 px wide or less in portrait, or 640 px or less): a single column. The title is on top, then the canvas, then the total beside the switch, then a fixed-height readout, then the step list as one horizontally scrolling row. The role label is hidden. Below 640 px the pill moves to the bottom right.

Short landscape (844 x 390): two columns. Title, total, switch and a compact readout sit on the left, and the canvas and a scrolling step list on the right.

## The Sankey

The canvas is drawn with Canvas 2D at up to 2x device pixel ratio. Eleven nodes sit in four columns, placed at `left + i x (lastX - left) / 3`. Each node is a 12 px bar (8 px on narrow screens). A node's height is its rows in (rows out for sources) times one shared scale, so every column fits. Nodes are centred vertically in their column with a gap of `clamp(22, 4.5% of height, 34)` px (14 px on narrow screens).

| Column | Nodes |
|---|---|
| Raw | stripe_charges 52,400 rows, partner_invoices 4,300, fx_rates 3,100, app_store_sales 18,200 |
| Cleaned | stg_charges, stg_invoices, stg_fx, stg_store |
| Joined | fct_web, fct_apps |
| Reported | monthly_revenue (72,500 in, 800 dropped, 71,700 out) |

Twelve bands join them. Each band is a polygon sampled at 48 points along a cubic bezier with control x at the midpoint, so top and bottom edges leave and arrive horizontally. A band starts as wide as the rows it carries and ends as wide as the rows that survive its gate. The dropped share shows as a coral cap at the foot of the node it enters. Fill is the origin source's colour at 26% alpha, fading to 75% of that at the far end. Two "rate lookup" links from stg_fx to fct_web and fct_apps are dashed 2 px slate lines with a slow marching offset, not bands.

Gates sit at 58% along any band that drops rows: a thin bracket 3 px wide, 3 px taller than the band at each end. Each band has an alert-coloured "bad" particle that falls 26 px below its gate at 34 px/s and fades. When a band is lit, its gate label appears as a dark rounded chip with the dropped count in coral, for example "−600".

Particles are 1.3 px bright dots with a 3.2 px soft halo. Each band has `clamp(round(rows / 2200), 3, 24)` of them, spread across 12% to 88% of the band width and moving at 0.11 to 0.18 of the band length per second, wrapping at the end.

The row model is conserved: for every node, rows in minus rows dropped equals rows out. The three source dollar figures sum to the total: stripe_charges $902,300 + partner_invoices $118,100 + app_store_sales $263,900 = $1,284,300. fx_rates carries no dollars of its own but prices every non-dollar row.

## Interaction

- Load: at 350 ms `data-phase` becomes "ready". A clip rect sweeps the canvas left to right over 1.6 s with cubic ease-out, bands and nodes fading in under it, while the total counts from $0 to $1,284,300 over 1.4 s. The text blocks fade up with 0.1 to 0.5 s stagger.
- Hover: moving over a band or node (4 to 5 px tolerance) isolates its lineage and dims everything else. A node lights its full upstream and downstream; a band lights only its own source's path to the total. Emphasis eases at `1 − e^(−dt × 9)`. A tooltip follows the pointer and shows rows in and out, and a gate's dropped count. Hovering or focusing a step button does the same.
- Click the total: selects `monthly_revenue`. All upstream bands light again from right to left over 1.1 s (the trace value grows from 0 to 1), the readout shows 72,500 in, −800 dropped, 71,700 out, and the checks it applies.
- Click any node, band or step button: the readout shows rows in, dropped and out, what the step is, and its checks, with failed or dropping checks in coral. Clicking again or pressing Escape clears the selection.
- "Break a source" is a switch (`role="switch"`). On, it makes app_store_sales stale (52 h old against a 24 h limit): its three bands, the nodes they pass through, the source's outline pulse and its "52 h old · SLA 24 h" label all turn coral, the total turns coral with a wavy underline and slow opacity pulse, and a line under it reads "$263,900 of this rests on a 52 h old source". app_store_sales is selected so the readout explains it. Off restores everything.
- Keyboard: Tab reaches every control. Inside the step list, arrow keys move focus between steps, Enter or Space selects, Escape clears. All controls have a 2 px visible focus ring.
- State is exposed on `.page`: `data-phase` (loading, ready), `data-selected` (a node or band id, or empty), `data-hover` (id or empty), `data-stale-source` (app_store_sales or empty), `data-total` (the displayed number, ending at 1284300) and `data-trust` (reliable or unreliable).
- A frame step never exceeds 50 ms.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, the total shows $1,284,300 immediately, the canvas is fully revealed, particles do not move and the dashed lookups do not march, highlight emphasis jumps rather than eases, the trace does not sweep, all CSS transitions and the unreliable pulse are off, and the pill does not animate. Every interaction still works. There are no network requests and no external assets. If a canvas context cannot be created the readout, step list and total still work.

## Acceptance checklist

- No console errors, no third-party requests, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- h1, logo, canvas, total, switch, step list and pill are all inside the viewport at all five sizes, and the title never overlaps the total.
- The total counts up to exactly $1,284,300 and `data-total` reaches 1284300.
- Clicking the total sets `data-selected` to monthly_revenue and shows the checks that drop 600 and 200 rows.
- The break switch sets `data-stale-source` to app_store_sales, `data-trust` to unreliable, shows the $263,900 note, and reverses cleanly.
- Hovering a step or band sets `data-hover` and dims unrelated steps.
- The step list can be operated entirely by keyboard.
