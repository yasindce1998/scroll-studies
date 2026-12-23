## Concept

"Designed in Iterations" is a portfolio hero for Robin Park, a product designer. One pricing card, a Team plan with a per-seat price, a billing switch, a cost breakdown and a button, is redrawn through five design iterations: a rough wireframe, a louder price, the monthly total, reassurance, and an honest polished version where "Start free for 14 days" sits above "$0 due today". The card morphs between states instead of cutting, and critique sticky notes pin themselves to the parts being criticised. The point: make the cost clear before the commitment. Calm, editorial and a little hand-annotated, like a design review pinned to a studio wall.

## Look

| Token | Value | Used for |
|---|---|---|
| paper | #f4efe3 | Page background, warm off-white |
| paper-2 | #fffdf8 | Card fill at the final iteration, pin ring, compare pill |
| ink | #1b1a17 | Main text, the final button, the knob ring |
| ink-2 | #3a3833 | Tagline, feature text, rows |
| muted | #6b675a | Labels, hint, detail text |
| coral | #ff5a3c | The single hot accent: "Iterations", pins, the scrubber fill and knob, the final CTA, the due-today highlight |
| coral-soft | #ffd9cf | Badge, selected compare pill, second note |
| lilac | #cdbdf7 | Switch track, sticky notes, the cursor sticker, logo dot |
| lilac-soft | #e7defc | Background glow |
| line | #1b1a1726 | Hairlines and the timeline rail |

Card colours interpolate through the iteration stops (see Layout): the rough card is `#f1ecdf` with `#9c967f` edges, and the final card is `#ffffff` with `#ece6d8` edges.

Fonts are bundled in `public/fonts/` and load from the same origin. No downloads.

- Display: Fraunces (variable, `font-variation-settings: "opsz"` 36 to 144), weight 420 for the title, italic for "Iterations" and the tagline.
- Sans: Hanken Grotesk (variable), for body copy, card text and labels.
- Hand: Caveat (variable), for critique notes and the cursor sticker.
- Mono: `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas` for uppercase labels, 11 to 12 px, letter-spacing 0.08 to 0.12em.

The page background is a radial wash of `#fffdf8` at 70% 48%, a lilac glow at 88% 14% and a coral glow at 56% 96%, over a 32 px hairline grid masked to the card area at 4% opacity. A multiply grain overlay at 7% sits on top.

## Layout

Desktop, 1440 by 900:

- Top left: the logo "Robin Park" in Fraunces 600 20 px, with a coral dot and a lilac offset dot. Top right: "PRODUCT & UX DESIGN" in mono, muted.
- Left column, 36vw wide up to 500 px, vertically centred: the H1 "Designed in" over an italic coral "Iterations" with a hand-drawn coral squiggle under it, the tagline in Fraunces italic at clamp(19 px, 1.7vw, 26 px), then a hairline, a kicker "Iteration 0N of 05", the stop name in Fraunces 30 px, its note, and a mono hint.
- Right stage, from 40% across to the right edge and from 64 px to 150 px from the bottom: the card, centred at 50% by 50% of the stage. It is scaled down to fit the height (at most 0.9 of the stage height) and width (stage width minus 60 px). A mono version tag such as "V5 · HONEST AND POLISHED" sits above the card (hidden on portrait phones).
- Bottom right dock, bottom 56 px: a mono "TIMELINE" label with a "Compare with previous" pill on the right, then the scrubber (38 px high, 34 px side margins) and five stop labels 01 Rough, 02 Price, 03 Total, 04 Trust, 05 Polish.
- Bottom left: the pill "How this page was made →".

Card size: 380 px wide at the final stop, 330 px at the first, with padding 26 by 24 px at the end. Sections top to bottom: plan name and badge, price, two features with ticks, billing switch, three cost rows, button, fine print.

Mobile (portrait up to 760 px, and up to 900 px wide when the height is above 520 px):

- The page becomes a column: logo, H1 (clamp 38 px to 10.5vw), tagline, kicker and stop name on one line, then the card (scaled to 84% of width) with pins at its edges and notes opened over the card header, then the dock, which keeps 64 px clear of the bottom so the pill never covers the labels.

Landscape phones (761 to 900 px wide, 520 px high or less): the title column is on the left at 300 px, the stage sits to the right with the card at its height limit, and the dock is a compact timeline at bottom-left, 62 px from the bottom.

Viewports 320 by 568, 390 by 844, 768 by 1024, 844 by 390 and 1440 by 900 have been checked: no sideways scroll, the H1 never overlaps the dock, and the dock is never covered by the pill.

## Card morph

The card has 30 numeric tracks and 9 colour tracks, each with five values, one per iteration. `sample(t)` returns the value at a continuous position `t` from 0 to 4, using `smoothstep` between neighbouring stops (`e = f·f·(3 − 2f)`). Each track sets a CSS custom property on the card (`--w`, `--padX`, `--padY`, `--radius`, `--gap`, `--shY`, `--shB`, `--shA`, `--sketch`, `--priceSize`, `--priceWeight`, `--unit`, `--tickSize`, `--tickRadius`, `--check`, `--toggle`, `--bd1`, `--bd2`, `--bd3`, `--btnH`, `--btnR`, `--btnBw`, `--btnSize`, `--btnWeight`, `--fineSize`, and the colours `--bg`, `--bc`, `--planColor`, `--priceColor`, `--featColor`, `--tickBg`, `--btnBg`, `--btnFg`, `--fineColor`).

Key values by stop (1 rough, 2 price, 3 total, 4 trust, 5 polish):

- Radius: 2, 6, 12, 18, 26 px. Border: `#9c967f` to `#ece6d8`.
- Shadow: none, none, 2 px offset with 6 px blur at 6%, 14 px with 30 px at 10%, 28 px with 60 px at 14%.
- Sketch outline opacity: 1, 0.55, 0, 0, 0.
- Price: 18, 40, 46, 54, 62 px. Weight 400, 520, 500, 460, 400.
- Toggle: hidden at stops 1 to 3, fully shown from stop 4 (opacity 0 to 1, height 0 to 24 px).
- Rows: row 1 appears at stop 3, row 2 at stop 4, row 3 at stop 5 (height 0 to 36 px, opacity 0 to 1).
- Badge "Most teams": hidden until stop 5 (opacity and scale 0.7 to 1).
- Button: height 38 to 54 px, radius 2 to 27 px, border 2 px at stop 1 falling to 0. Background `#e0d9c8`, then `#2c2a25`, then `#1b1a17` at stops 3 and 4, then coral `#ff5a3c` at stop 5, with the label `#1b1a17` at stop 5.

Copy changes with the stop: plan "Plan name", "Team"; price "$XX", "$24"; unit "", "/mo", "per seat / month"; features "Feature one / Feature two" then "Unlimited projects / Shared libraries"; cost rows, from "Total per month $120" at stop 3 to "5 seats × $24 $120", "14-day free trial −$120" and "Due today $0" at stop 5; button "Submit", "Continue", "Start plan", "Start free for 14 days"; fine print "lorem ipsum dolor" to "No card needed. Cancel anytime."

The wireframe look at iteration 1 comes from the hand-drawn sketch outline (a wobbly marker path around the card, drawn with a dash offset), a dashed border, a 2 px button outline, a grey placeholder price and square corners. All card text stays in Hanken Grotesk, with the price in Fraunces.

## Critique pins and notes

Each iteration has two critiques. Each pin is a 28 px coral circle with a number, placed at the right or left edge of its target (price, features, total row, billing switch, fine print, button or due-today row), with a 14 px gap outside the card. A dashed coral outline (`.hl`, stroke 2.4 px, drawn with a dash offset) frames the target while the pin is open.

Notes are 188 px wide, rotated −2° (note 1) or +1.2° (note 2), on lilac (`#cdbdf7`) or coral-soft. Each has a Caveat label (24 px bold) and a Caveat body (21 px). They fade and rise in over 0.35 to 0.5 s (`cubic-bezier(0.22, 1, 0.36, 1)`) when opened. Pins also get a ping ring that expands to 1.8× and fades over 2.8 s, after a 1.8 s delay.

Opening rules: hovering a pin or its note opens it. Clicking a pin pins it, and clicking again closes it. Focusing a pin with the keyboard also opens it. Escape clears pins and hover state. `data-critique-open` holds the open slot, or −1.

## Cursor

On a fine pointer with hover, the page sets `data-cursor="on"` and hides the native cursor over the stage, the dock and the intro. A coral dot (8 px) follows the pointer with exponential smoothing at rate 30; a 36 px hairline ring follows the dot at rate 12. Over `data-magnet` elements (pins, the scrubber, stops and the compare button), the target is pulled 30% of the way toward the element's centre and the dot shrinks while the ring grows to full size. Over the card, the cursor becomes a lilac sticker with a question for the part under it ("which plan is this?", "where is the price?", "what do I get?", "monthly or yearly?", "what does it cost?", "what is due today?", "what happens if I press this?", "is this buried?"). Frame steps are capped at 0.05 s.

## Interaction

- Load: at 350 ms the page becomes ready (`data-phase="ready"`). The card, sketch, title and dock fade and slide up 12 px over 0.9 s. The squiggle under "Iterations" draws in from 0.7 s over 1 s. The sketch outline draws in over 1.4 s from 0.2 s.
- Walk-through: after ready, the card walks the stops 1 → 2 → 3 → 4 at 700, 1650, 2600 and 3550 ms, each reached with exponential easing at rate 7 (`t += (goal − t)·(1 − e^(−dt·7))`). The card reaches iteration 5 after the walk.
- Any pointer press, stop click, scrub or key press cancels the walk.
- Scrubber: pointer down captures the pointer, and the knob follows the pointer across the 38 px track. Position maps to `t` from 0 to 4. Within 0.08 of a stop it snaps to it, and the knob enlarges to 1.18× while dragging. Release rounds to the nearest stop.
- Stops: clicking 01 to 05 sets the goal to that stop.
- Keyboard: when the track or a stop has focus, ArrowRight and ArrowUp step +1, ArrowLeft and ArrowDown step −1, Home goes to 01 and End goes to 05. Each step rounds from the current goal.
- Compare: a pill, "Compare with previous". Pressed, it shows the previous iteration as a dashed coral ghost (opacity 0.7) behind the card. At stop 1 it is disabled (`aria-disabled="true"`, opacity 0.45) and turns off automatically.
- Stop label and note: the kicker, the name and the detail update with the stop, announced through `aria-live="polite"`.

The page exposes `data-phase` (loading or ready), `data-iteration` (1 to 5), `data-critique-open` (−1, 0 or 1), `data-compare` (off or on) and `data-cursor`.

## Reduced motion and errors

With `prefers-reduced-motion: reduce`, the page is ready at once and lands on iteration 5 with no walk-through. Every transition and animation is disabled (the squiggle and sketch are drawn fully, the pins don't ping, the pill does not rise), and the magnetic cursor snaps to its target. The critique notes and pins still open, and the scrubber, stops and compare still work.

There are no network requests and no external assets. Fonts are committed under `public/fonts/`. There is no WebGL, so nothing can fail to load. On narrow screens the open note is placed on the opposite half of the stage from its pin and ignores pointer events, so a note never covers its own pin.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, no sideways scroll at 390 by 844.
- The H1 "Designed in Iterations" is visible, the logo is top left, the pill is bottom left with the specified styles, and the tagline and hint are present.
- At 320 by 568, 390 by 844, 768 by 1024, 844 by 390 and 1440 by 900, the card, dock and pill stay inside the viewport, the dock is above the pill, and the title is above the timeline.
- Arrow keys step the iteration, Home and End jump to the ends, and the stop buttons and kicker update together.
- Hovering the first pin opens its note with its critique, and moving away closes it.
- Dragging the scrubber to 60% lands on iteration 3, and clicking the last stop lands on iteration 5.
- Compare shows a ghost of the previous iteration, is disabled on iteration 1, and resets when you return to it.
- Reduced motion lands on iteration 5 at once, with no transitions and no drift.
- All of the above pass on Chromium, Firefox and WebKit.
