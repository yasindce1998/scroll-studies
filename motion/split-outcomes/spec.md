# Same Action, Two Outcomes

## Concept

Taylor Cho is a QA and test automation engineer. This page replays one checkout test twice, side by side, in a single full-screen split. On the left, a flaky run: it sleeps for a fixed 900 ms, the receipt arrives at a seeded time that is often later, so the step fails with a TimeoutError. On the right, a fixed run: it waits for the receipt signal and passes. The action is identical and the timing is shared; only the waiting strategy differs. The divider is the question: drag it to see more of either outcome. "Run again" re-rolls the same seeded sequence and keeps a running pass rate for each side.

One sentence: the same click passes or fails depending on whether the test waits for the right signal.

## Look

| Token | Value | Used for |
|---|---|---|
| graphite | #1a1d23 | Flaky half background, page base |
| graphite-2 | #232830 | Reserved surface tone |
| white | #f7f8fa | Fixed half background |
| ink | #14171c | Fixed half text, dark fills |
| flaky text | #eceef2 | Flaky half primary text |
| flaky muted | #9aa1ae | Flaky half labels and captions |
| fixed muted | #566070 | Fixed half labels and captions |
| red | #ff6154 | Flaky wave, failures, seam top, flaky dot |
| flaky wave | #ff6a5c | Flaky timing wave line |
| green | #3ddc84 | Run again button, pass chips on the flaky side |
| fixed pass | #0b9b57 | Pass ticks, pass bars and the fixed wave on the white side |
| fail on white | #d6352a | Failure text and badges on the white side |
| control bar | #0f1115 | Floating control pill and divider handle |
| amber | #ffb02e | Seam midpoint, focus rings |

Fonts are committed to `src/fonts/`: Geist (variable weight, 100 to 900) for headings, labels and step names, and Geist Mono for captions, timings, the runner log and the code line. Both are loaded with `@font-face` from the same origin, so there are no third-party requests. The title is set in Geist 800 at `clamp(34px, 5.4vw, 84px)` with line-height 0.96 and letter-spacing -0.045em.

## Layout

Desktop (wider than 760 px):

- The page is a full-viewport stage. The left half is the flaky board on graphite; the right half is the fixed board on white with a faint 48 px grid.
- Top left: a 10 px diamond mark and "Taylor Cho" (17 px, weight 700). Top right: "QA / TEST AUTOMATION ENGINEER" in mono caps, 12 px. Both are white with `mix-blend-mode: difference`, so they read on either half.
- Title block at the top left: the H1 on two lines, then the tagline "Same action. Different result." (about 20 px, weight 500, 80% opacity).
- Each board starts at `--top: 216px` and ends `--bottom: 104px` above the viewport bottom. Inside each board, from top to bottom: a header row (run tag left, status badge right), a sub line ("0 of 1 passed"), a code line (`await sleep(900)` or `await expect(receipt).toBeVisible()`), a strip with the checkout item, the "Place order" button and a toast, the six-step list, and a footer with the runner log and the timing-jitter wave.
- Each board is `min(600px, 50% − margin − 60px)` wide, with the margin set by `--m: clamp(20px, 4vw, 64px)`. The 60 px gap keeps the step values clear of the divider grip.
- A large outlined ghost word ("FAIL" on the flaky side, "PASS" on the fixed side) sits behind the step list, vertically centred in the stage.
- Bottom centre: a floating control pill with the "Run again" button, a "Run N" counter and two pass-rate readouts (Flaky, Fixed).
- Bottom right: the hint "Drag the divider · ← → keys".
- The pill "How this page was made →" is fixed bottom left.

Narrow (760 px or less): the layout turns vertical. The flaky board fills the top half, the fixed board the bottom half, the divider is a horizontal seam, and the foot section (log and wave), the strip and the code line are hidden to keep the step lists readable. The title is 32 px at `top: 56px`, the controls sit at `bottom: 52px`, and the pill moves to the bottom right.

Short viewports (height 520 px or less, width above 760 px): `--top` drops to 118 px, the title shrinks to 30 px, and the foot, strip, code line and sub line are hidden so the six steps fit.

## The two sides

The stage contains two full boards stacked in the same place. The fixed side is not a separate design: both are the same markup, and the only difference is the colour scheme and the outcome data.

The divider is implemented with `clip-path: inset(...)` on each side. The flaky side is clipped on its right edge at `100 − split` percent, the fixed side on its left edge at `split` percent. A 3 px seam runs along the split, with a gradient from red through amber to green. A 52 px white-ringed handle carries a left/right chevron (or up/down on narrow screens).

## Steps and simulation

Each run plays six steps in order: Open cart, Fill card details, Click Place order, Wait for receipt, Read confirmation, Assert total. The base durations are 380, 620, 240, 0 (the wait), 260 and 180 ms; each draws a seeded offset (±150 ms on the flaky side, ±22 ms on the fixed side).

- The receipt latency for each run is seeded: runs 1 to 4 are pinned to 1180, 620, 1010 and 540 ms. Later runs draw a value from 300 to 1500 ms. A run passes on the flaky side only if the latency is 900 ms or less.
- On the flaky side the wait is fixed at 900 ms. If the latency is over 900 ms, Read confirmation fails and Assert total is skipped; the runner log shows "slept 900 ms, nothing" and "TimeoutError @900 ms".
- About 40% of runs add a 110 ms double-click stutter on the flaky side; the click step then shows "double click, retry" and the step label stutters.
- The fixed side waits for the receipt signal (step 4 takes exactly the latency) and always passes.
- Each side keeps a separate tally: passes and total runs. The pass rate is `round(pass / total × 100)%`, or "–" before the first finished run.

Each step row has a 4 px track, a status icon and an ms readout. Running steps fill the track with `--p`; completed steps turn green (fixed side or flaky pass), red (flaky failure) or dashed grey (skipped).

## Timing wave

Each footer draws a 48-sample canvas wave of timing jitter. It is a baseline plus a line that grows left to right as the run progresses. The flaky wave uses ±1 amplitude with a periodic spike (every seventh sample scaled by 1.8); the fixed wave is scaled to 0.18. The canvas is redrawn each frame at device pixel ratio.

## Interaction

- Opening: at 350 ms after load the page sets `data-phase="ready"`, the boards fade in with a 0.1 s delay (fixed side 0.25 s), the H1 lines slide up over 1.1 s, the controls fade in at 0.5 s and the hint at 0.9 s. The first run starts at that moment.
- Divider: pointer down on the stage captures the pointer and sets the target to the pointer's position as a percentage of the stage width (or height on narrow screens). The displayed split eases toward the target with `1 − e^(−dt × 18)` while dragging and `1 − e^(−dt × 6)` otherwise, with dt capped at 0.05 s.
- Keyboard (focus the handle): ArrowLeft and ArrowUp move the target by −2 points, ArrowRight and ArrowDown by +2; Shift adds ten times that step (±10). Home sets 0, End sets 100.
- Run again: starts the next run. Each run restarts both sides from zero: steps reset, the log clears, the wave redraws. The run plays in real time (1 simulated ms per real ms) and finishes when both sides have reached their total duration, about 2 to 3 s. The counter shows the run number, two digits.
- Results: on finish, the page sets `data-flaky-result` and `data-fixed-result` to `pass` or `fail`, the badges read PASSED or FAILED, the ghost word and the pass rates update, and the live status line announces the result.

## Data attributes and live region

- `<main class="page">` carries `data-phase` (`loading` then `ready`), `data-split` (0 to 100, rounded), `data-runs` (the run count), `data-flaky-result` and `data-fixed-result` (`idle`, `running`, `pass` or `fail`), and `data-orient` (`h` or `v`).
- Each side's `data-outcome` is `pass` or `fail` when finished.
- The grip is `role="slider"` with `aria-valuenow` equal to the split and `aria-valuetext` such as "Flaky run 50%, fixed run 50%".
- A visually hidden `#status` paragraph in `role="status"` / `aria-live="polite"` announces each run result.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready immediately, the split starts at 50 and jumps, the run is shown at its finished state on load, and every CSS transition and animation is removed (`transition: none` and `animation: none` on all elements, including the stutter, the spin, the ripple and the pill). Run again still works and jumps straight to the new result. Canvas waves are drawn in their final state.

There are no network requests and no external assets. The page makes no fetches, so there is nothing to fail loading. If a canvas has no size yet, the wave is skipped for that frame and drawn on the next one.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, no sideways scroll at 320, 390, 768, 844 and 1440 px.
- At 320×568, 390×844, 768×1024, 844×390 and 1440×900 the logo, title, tagline, divider handle, step list, pill and controls all sit inside the viewport and do not overlap the pill.
- The title and tagline sit above the boards and the controls.
- Dragging the divider with the mouse moves the split and the clip; the aria value follows.
- ArrowLeft, ArrowRight, Shift-arrows, Home and End move the divider from the keyboard.
- Run again increments `data-runs`, updates the counter, plays a fresh run and updates the pass rates. Runs 2, 3 and 4 give pass, fail, pass on the flaky side (latencies 620, 1010 and 540 ms), and the fixed side always passes.
- A fresh load replays the same sequence.
- On narrow screens the sides stack and the seam moves vertically.
- With reduced motion, the finished state appears on load, the split jumps, and no transition or animation runs.
