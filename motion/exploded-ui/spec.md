## Concept

"Seven Layers" is a full-screen portfolio hero for a fictional frontend developer, Alex Lin. One small analytics dashboard ("Northwind") floats in a dark indigo room, tilted like an isometric blueprint, and comes apart into seven stacked sheets: canvas, layout, surfaces, content, type, controls, and motion and focus. The point is that an interface is a stack of decisions, and you can pull each one out and look at it. Calm, precise, a little playful. Nothing loud.

## Look

| Token | Value | Used for |
|---|---|---|
| night | #090a0f | Page background |
| panel | #12141c | Control pill background |
| paper | #eceef6 | Main text |
| muted | #8b90a3 | Tagline, labels, hint |
| lime | #c6ff3d | Logo mark, Layout layer, Collapse button |
| layer hues | #6f7dff, #c6ff3d, #ff7ab8, #ffb347, #3de0c5, #a98bff, #ff5d5d | Canvas, Layout, Surfaces, Content, Type, Controls, Motion and focus |

Fonts are system stacks, no downloads: sans is `ui-sans-serif, Inter, "Helvetica Neue", Arial, system-ui`; mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The page background is a radial gradient from #1a1d3a through #0d0e18 to night, with a 48 px faint grid masked to the middle, and a fine noise overlay at 6% opacity.

## Layout

- Top left: the logo "Alex Lin" with a lime diamond. Top right: "FRONTEND DEVELOPER" in mono caps.
- Left, vertically centred: the title "Seven Layers" (up to 78 px, gradient white to lavender) and the tagline "Interfaces you can take apart."
- Centre: the stack, centred at 53% across and 51% down.
- Right, vertically centred: a 250 px panel listing the seven layers as buttons ("01 Canvas" … "07 Motion & focus") with a one-line description underneath.
- Bottom centre: a pill with a SPREAD slider and a lime button that reads Collapse or Explode, and under it the hint "Move to tilt · Scroll to pull apart".
- Bottom left: a white pill link "How this page was made →" that fades up at 4 s.
- Under 760 px wide: the title moves to the top, the layer list becomes a horizontally scrolling row of chips above the controls, the role label is hidden, and the stack is centred at 47% down.

## The stack

Seven 640 × 400 layers share one 3D context. The stack is rotated `rotateX(58deg) rotateZ(-36deg)` plus tilt, scaled to fit, and each layer sits at `translateZ((index − 3) × gap)` where `gap = 1.5px + spread × 84px`. At spread 0 the layers are flat and form one believable dashboard. As spread rises, each layer shows its hue as a border and tinted fill, and a mono caption (for example "03 · SURFACES") appears at its top left.

1. Canvas: a dark rounded sheet with a faint dot grid.
2. Layout: dashed hue-coloured boxes with their pixel sizes (120×400 sidebar, 488×40 top bar, three 152×84 stat cards, 300×216 chart, 176×216 list).
3. Surfaces: the filled cards and sidebar.
4. Content: an inline SVG with the avatar, three sparklines, ten bars with a line over them, five legend dots and five row pills.
5. Type: every label and number: nav items, "Revenue $48.2k", "Signups 2,481", "Uptime 99.9%", "Weekly signups", "Top pages" and its five routes.
6. Controls: a 7D / 30D / 90D segmented control (30D selected), an Export button, a switch and a "View all" link.
7. Motion and focus: a red focus ring around Export, a ripple, an "Export CSV · ⌘E" tooltip and a cursor arrow.

## Interaction

- Opening: at 350 ms the page becomes ready. The layers fade in with a 90 ms stagger and slide in from 120 px away, while the spread eases from 0 to a resting value of 0.62.
- Spread is one number from 0 to 1. The slider sets it, the wheel adds `deltaY × 0.0014`, and the button toggles between 0 and 0.62. It eases toward its target with `1 − e^(−dt × 3.2)`.
- Tilt: the pointer position (−1…1) eases at rate 3 into `rotateX = −y × 7°` and `rotateZ = x × 12°`. After 1.8 s with no pointer movement the tilt drifts on its own: x = 0.55 sin(0.45 t), y = 0.4 cos(0.33 t).
- Inspect: hovering or focusing a layer button, or clicking it to pin it, lifts that layer 30 px, gives it a glow in its hue and dims the other six to 16% opacity. Clicking the pinned button or pressing Escape clears it. Picking a layer while the stack is flat re-opens it to 0.62.
- The stack exposes `data-spread` and `data-tilt-x` for tests, and the page exposes `data-phase` and `data-active`.
- A frame step never exceeds 50 ms.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, the spread starts at its resting value and jumps rather than eases, the tilt never drifts, all CSS transitions on the layers and text are off, the ripple is a still ring, and the pill does not animate. There are no network requests and no external assets, so there is nothing to fail loading.

## Acceptance checklist

- No console errors, no third-party requests, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- Seven layers in the order Canvas, Layout, Surfaces, Content, Type, Controls, Motion & focus.
- The title never overlaps the controls; the stack never overlaps the title at 1440 × 900.
- Collapse brings spread below 0.05 and the button reads Explode; the slider reaches 1.00 and 0.00; scrolling the wheel reopens it.
- Moving the pointer to the left or right of the page tilts the stack that way.
- Each of the seven buttons, by keyboard focus, lights its own layer and dims the other six.
