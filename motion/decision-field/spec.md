# Inside the Prediction

## Concept

"Inside the Prediction" is a full-screen hero for a fictional AI/ML engineer, Casey Moore. Two classes of points sit on a probability field painted by a shader. One decision threshold cuts the field into "predict positive" and "predict negative". Drag the threshold and the boundary sweeps across the data. False positives and false negatives are counted live, and precision and recall update with them. The idea is that every classifier makes two kinds of mistake and the threshold only decides how many of each you pay for.

## Look

| Token | Value | Used for |
|---|---|---|
| night | #05040c | Page background, outside the field |
| ink | #f3f0fb | Main text, positive points, tooltip text |
| muted | #9a94b4 | Role label, hint, key labels, slider label |
| faint | #5e5879 | Reserved for quiet secondary text |
| iris | #6a4dff | Low end of the field ramp and the slider track |
| amber | #ffb42e | Hot end of the field, false-positive count, slider end, logo dot |
| hot | #ff8a3a | Mid-high field colour |
| line | #ffffff1f | Panel borders, stat dividers |
| panel | #0c0a1ad9 | Control panel background |

Field ramp, from low to high probability: #07041a at 0, #241a80 at 0.2, #6a4dff at 0.4, #d8508f at 0.5, #ff8a3a at 0.64, #ffb42e at 0.82, #ffe39a at 1. Adjacent stops are blended with a smoothstep.

Fonts are system stacks with no downloads. Sans is `"Helvetica Neue", "Ubuntu Sans", "Liberation Sans", Arial, system-ui`. Mono is `"Ubuntu Sans Mono", ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The title is weight 300 with the word "Prediction" at weight 600 and a 95° gradient from #c9b8ff through #ffd58a to #ffb42e. Labels are 10 to 11 px mono, uppercase, with 0.1 to 0.14 em tracking. Stat values are 26 px mono, or 20 px on narrow layouts.

## Layout

- Top left: logo "Casey Moore" with a 8 px amber to iris radial dot. Top right: "AI/ML ENGINEER" in 11 px mono caps (hidden under 760 px wide).
- Left, vertically centred: h1 "Inside the Prediction" (clamp 40 to 70 px, 38 px narrow), the tagline "One threshold. Two kinds of mistake." and a hint paragraph. The copy block is 28 vw wide, capped at 330 px.
- Centre: the field, a plot rectangle. On wide layouts it spans from the copy's right edge + 40 px to the panel's left edge − 40 px, with 96 px top and bottom margins (56 px when the viewport is under 560 px tall). On narrow layouts it spans the full width minus 20 px margins, between the bottom of the copy and the top of the panel, minus 16 px gaps.
- Right, vertically centred: a 264 px panel with the four stats in a 2×2 grid, a threshold slider with its value, two buttons ("Move the data" white, "Only mistakes" outlined) and a key listing Positive, Negative and Misclassified.
- Bottom left: white pill link "How this page was made →" (fixed, 20 px from the bottom and left, 12 px under 600 px wide).
- Narrow (under 1000 px wide, or landscape under 560 px tall handled as wide): the copy sits at the top, the hint is hidden, the field fills the middle, the panel becomes a full-width strip at the bottom with a 2×2 grid of stats on phones it is a 4-column row, and the key and role label are hidden.
- Short landscape (under 480 px tall): the panel narrows to 240 px, the key is hidden and the stats use compact spacing.

## The field

A full-screen-rect WebGL2 fragment shader (raw, no libraries) paints the plot rectangle. For each fragment, with the plot-local uv clamped to 0 to 1:

1. Logit `L = ((u − 0.5)·c + (v − 0.5)·s)·k + amp·sin(f1·u + p1)·cos(f2·v + p2)`, with fixed model values c = cos 0.7, s = sin 0.7, k = 11, amp = 0.7, f1 = 3.4, f2 = 2.9, p1 = 1.1, p2 = 0.4. The same formula runs in the 2D fallback.
2. Probability `p = sigmoid(L)`, coloured through the ramp above.
3. Contour lines every 0.75 logit units. The line phase drifts at 0.04 per second, and a line is drawn where the distance to the nearest contour is under half a derivative width. Lines blend 14% white over the field, which keeps them thin and calm.
4. The threshold boundary is drawn at `L = logit(threshold)`, with a pale core (#fff2d9, 1 px antialiased) and an amber halo that decays with distance over about ten derivative widths and reaches 22% opacity.
5. Film grain: ±0.0175 of a hash-based noise.
6. The rect fades from the page background in on load. Outside the rect, a faint iris glow (12% at its strongest) falls off with distance.

The 2D fallback draws the same field into a 160 × 160 offscreen canvas per frame (contours at 0.14, threshold band of width 0.05 logits, halo at 40%) and scales it into the plot rect.

The shown threshold logit eases toward the target with rate 14 (`1 − e^(−dt·14)`). `dt` is capped at 0.05 s.

## Points

There are 240 points. Each has a fixed true class (labels from a seeded generator, about 47% positive) and a position from `sample(seed)`. Positives are a warm white dot of radius 3.4 px. Negatives are a dark ink-violet dot (#14082c) with a 1 px light outline. Points are placed so that classes separate along the decision direction with noise. A misclassified point (false positive or false negative) gets a ring of radius 7 px with a dark halo under a light ring. False positives use a solid ring and false negatives a dashed ring. Hovering a point draws a 12 px outline.

Point positions ease toward the current seed's positions with rate 6. Point opacity eases toward 1, or toward 0.12 when "Only mistakes" is on and the point is correct, with rate 9. On first paint the points appear in a stagger over the intro: each point's appearance is `easeOut((p − hash(i)·0.5) / 0.5)`, where p runs 0 to 1 over the 2.4 s intro, and the radius grows from 35% to 100%.

## Interaction

- Threshold: an `<input type="range">` from 5 to 95 in steps of 1, default 50. The value is the threshold `t` in `[0.05, 0.95]`. A point is predicted positive when its score is at or above `t`.
- Keyboard on the slider: ArrowRight and ArrowUp add 1; ArrowLeft and ArrowDown subtract 1; PageUp adds 10; PageDown subtracts 10; Home sets 5; End sets 95. Native key handling is cancelled so the steps are exact.
- Pointer: dragging the thumb sets the threshold directly. The thumb has an 18 px white disc with an amber glow.
- Counts: `fp` = predicted positive and actually negative. `fn` = predicted negative and actually positive. Precision = tp / (tp + fp), recall = tp / (tp + fn), each defaulting to 1 when the denominator is 0. Values are shown to two decimals. The four readouts are in an `aria-live="polite"` region, and the slider's `aria-valuetext` reads "t: N false positives, N false negatives".
- "Move the data": increments the seed. Seed `n` yields a deterministic sample (`mulberry32(n·7919 + 13)`), so the same seed always produces the same points. Points glide to the new positions. True classes are fixed across seeds, so re-seeding moves the points without swapping their colours.
- "Only mistakes": a toggle button (`aria-pressed`). When on, correct points fade to 12% opacity so only the rings remain.
- Hover: the nearest point within 18 px of the pointer gets a tooltip 14 px from it, showing "score 0.xx" (the model's probability) and "actual +/−" with the verdict ("correct", "false positive" or "false negative"). The tooltip flips to the left edge when it would overflow the right side of the viewport.

Data attributes on `<main class="page">`, updated on every change: `data-threshold` (two decimals), `data-fp`, `data-fn`, `data-precision` and `data-recall` (two decimals), `data-seed`, `data-hover` (point index or −1), `data-mistakes` (on or off), `data-renderer` (webgl or canvas), `data-layout` (wide or narrow) and `data-plot` (the plot rect in px, used by the tests). `data-phase` becomes `ready` on the first animation frame.

## Reduced motion and errors

With `prefers-reduced-motion: reduce`, the page is ready on the first frame, the intro is skipped, the field's contour drift is off (time is fixed at 0), point positions and opacities jump to their targets, the threshold and boundary jump rather than ease, and the CSS transitions and the pill animation are off. Every control still works.

If WebGL2 is unavailable, or the shader fails to compile or link, the page replaces the canvas with a fresh 2D canvas and draws the same field with `getContext('2d')`. `data-renderer` reports which path ran. The rest of the page, including the points and the counts, is unchanged. There are no network requests and no external assets.

## Acceptance checklist

- No console errors, no third-party requests, and no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- At 320×568, 390×844, 768×1024, 844×390 and 1440×900: the title, logo, copy, panel, threshold, buttons and pill are on screen, and the copy and the panel do not overlap each other or the field.
- Arrow and page keys move the threshold by the stated steps and the fp and fn counts change in the expected directions.
- Dragging the slider lowers the threshold when moved left and raises it when moved right, with recall and precision moving in opposite directions.
- "Move the data" advances the seed. Reloading returns to seed 1 with the same counts.
- Hovering a point shows its score and verdict. Moving away hides the tooltip.
- "Only mistakes" toggles `aria-pressed` and `data-mistakes`, and leaves the counts unchanged.
- The displayed readouts match the `data-*` attributes.
- Without WebGL, the 2D fallback renders a non-blank field and the threshold still updates the counts.
- Reduced motion: no transitions on the copy, panel or logo, no pill animation, and the controls still work.
