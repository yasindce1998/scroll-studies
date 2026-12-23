## Concept

"The Outage Clock" is a site reliability portfolio hero for Jamie Price, a fictional SRE. A checkout service heartbeat runs as a large ECG trace. Pressing "Trigger outage" flatlines the pulse and starts an incident clock. The pulse only recovers as evidence is verified, one card at a time: a latency graph, the 5xx logs, pod health checks and a synthetic canary. Each verified card restores a quarter of the pulse. When all four pass, the pulse is whole, the clock stops and a post-incident summary (MTTR, budget burned) appears. Recovery needs evidence, so the page never recovers on its own.

## Look

| Token | Value | Used for |
|---|---|---|
| bg | #0b0c0e | Page base (gradients lift from #17191c at the top left) |
| surface | #131518 | Evidence card face |
| line | #ffffff1f | Card and control borders |
| line-soft | #ffffff12 | Monitor strip hairlines |
| paper | #e9ebea | Main text, numerals, paper trace |
| paper (trace) | rgb(226, 232, 230) | Trace while the level is between 2% and 97% |
| muted | #8b9198 | Labels, taglines, secondary text |
| signal | #ff4a3d | Outage state: flatline, clock digits, trigger button, error budget burn |
| mint | #4fe3c1 | Healthy and recovered state, verified chips, back faces of cards |
| mint trace | rgb(79, 227, 193) | Trace at full level (above 97%) |
| signal trace | rgb(255, 74, 61) | Trace at zero level (below 2%) |

Fonts are bundled, not downloaded. `src/fonts/clock-cond.woff2` is Ubuntu Sans at wdth 75, wght 500 to 800, subset to Latin with tabular figures. It is used for the h1, the clock, the state word, the summary values and the card readouts. `src/fonts/mono.woff2` is Ubuntu Sans Mono, wght 100 to 700, used for labels, chips and hints. Fallbacks are Arial Narrow and ui-monospace. The sans for body text is the system stack (ui-sans-serif, Inter, Helvetica Neue, Arial). Both fonts are served from the same origin.

The page background is a radial highlight at `--gx` and `--gy` (the pointer position, 42% by 46% radius, #ffffff0b fading to transparent), over a 90% by 70% gradient from #17191c to #0b0c0e. A fixed noise overlay sits at 5% opacity in screen blend mode.

## Layout

- Top bar: the logo "Jamie Price" with a mint heartbeat glyph on the left, and "SITE RELIABILITY ENGINEER" in mono caps on the right.
- Hero, two columns (1.3fr and 1fr, gap clamp(32px, 5vw, 88px), aligned to the end), starting 20 to 44 px below the top bar:
  - Left: the h1 "The Outage Clock" at clamp(44px, 5.6vw, 88px) in condensed bold, with a white to grey gradient fill, then the tagline "Recovery needs evidence." Under that, the incident clock label row ("Incident clock" and the state note, Standby / Running / Stopped) and the clock itself: HH:MM:SS at clamp(72px, 10vw, 150px), tabular figures, with dimmed colons.
  - Right: a status line (a 12 px LED dot and the state word at clamp(40px, 4.2vw, 64px) condensed bold, uppercase), the status message (16 px, muted, max 46ch), the post-incident summary (hidden until recovered), the error budget bar, its readout, the Trigger outage and Reset buttons and a hint line.
- Monitor strip: full-bleed (it extends to the page edges through negative margins equal to the page padding), min-height 136 px, with hairline top and bottom borders and a 32 px grid. The "Heartbeat · checkout-api" label and the state text sit top left, and "BPM" with the value sit top right.
- Card row: four equal columns, gap 16 px, top margin clamp(24px, 4vh, 32px), each slot at least 164 px tall.
- Pill: bottom-left "How this page was made →" link, fixed, 20 px from the edges (12 px bottom and right under 600 px).

Under 1100 px the card gap is 12 px. Under 860 px the hero stacks into one column (the clock and state come after the title) and the cards go to two columns. Under 360 px the cards go to a single column. On phones (600 px and under) the monitor's left label is hidden to make room for the BPM readout. Below 520 px tall on desktop widths, the spacing tightens.

## The monitor (canvas)

- Canvas sized to the strip with devicePixelRatio capped at 2. The sweep writes one column per sample into a ring buffer with one column per CSS pixel.
- Sweep speed: 170 columns per second. The beat repeats at 72 BPM (1.2 Hz). One beat is a P wave (0.14 amplitude at phase 0.16, sigma 0.03), a Q dip (-0.16 at 0.36, sigma 0.01), a sharp R spike (1.0 at 0.385, sigma 0.0095), an S dip (-0.24 at 0.41, sigma 0.01) and a T wave (0.3 at 0.63, sigma 0.06). The wave is multiplied by the current level.
- Level: a value from 0 to 1 that eases toward its target. It rises at rate 2.4 (1 − e^(−dt·2.4)) and falls at rate 6 (1 − e^(−dt·6)). Targets: healthy and recovered 1, outage 0, recovering = verified / 4 (so 0.25, 0.5, 0.75).
- Trace colour by level: below 0.02 the trace is signal red, above 0.97 it is mint, otherwise paper. Each run of same-coloured samples is stroked twice: a 6 px glow at alpha 0.16, then a 1.8 px line at alpha 0.95.
- Afterimage: a separate trail canvas. Each frame it is faded by a destination-out fill at alpha 1 − e^(−dt·5), and the newest samples are stroked into it at 1.6 px, alpha 0.55. The visible canvas is then the trail image plus the live trace.
- A gap of 18 columns ahead of the sweep head is left blank, and a 1 px white hairline marks the head. A 16 px shadow dot sits on the head in the state colour.
- Verification ping: a mint ring grows from radius 4 to 32 px around the head and fades over about 0.7 s (decay 1.4 per second, stroke alpha = ping × 0.8). It is triggered on each verified card.
- A faint dashed midline (2 px dash, 6 px gap, white at 8%).
- The `data-pulse` attribute on the page reports the current level to two decimals.

## Clock, budget and summary

- Clock: during outage and recovering it advances by real dt (capped at 0.05 s per frame). The display is HH:MM:SS, and `data-clock-seconds` is the rounded total. It stops when recovered. Under reduced motion it does not advance on its own, and each verified card adds exactly 60 s.
- Error budget: 600 s (10 min) represents the whole budget. The fill width is the remaining fraction (`--left`), and the readout shows MM:SS left and "x.x% left" (one decimal). The fill is paper during an outage, mint when recovered, and paper otherwise. The track is a red diagonal hatch.
- Summary: shown when recovered. MTTR is the clock in "Xm YYs" form. Budget burned is clock / 600 as a percentage with one decimal, shown in signal red. Evidence reads 4 / 4.

## Evidence cards

- Four cards (p99 latency graph, 5xx error logs, pod health checks, checkout canary), each a button that flips 180° on the Y axis when verified (0.8 s, cubic-bezier(0.22, 1, 0.36, 1)).
- Front face: a "0N · Kind" label, a "Verify" chip, the title, a preview (SVG sparkline in signal red, two log lines in signal red, twelve or twenty pips with none lit), and a readout (for example "1,840 ms", "412 / min", "3 / 12 passing", "0 / 20 passing") with a muted subline.
- Back face: a mint border and a green-tinted gradient, a mint "Verified" chip with a check, the title, the recovered preview (mint), and the recovered readout ("212 ms", "0 / min", "12 / 12 passing", "20 / 20 passing").
- Cards can only be verified in order (1 to 4). Clicking a later card while an earlier one is unverified gives a status message and changes nothing. Cards are disabled (aria-disabled) before an outage, while a check is running, and once verified.
- A check takes 720 ms. During that time the chip reads "Checking" in mint, and the status line says "Checking …".

## Interaction

- Trigger outage (signal red button): sets phase to outage, resets the clock and budget, starts the flatline and moves focus to the first card. Disabled while not healthy.
- Reset (ghost button): disabled while healthy. Clears timers, the verification count and the clock, returns to healthy and focuses Trigger outage.
- Each card is activated with Enter, Space or a click. Keyboard focus shows a 2 px paper outline with 4 px offset.
- State changes are announced through the status line (aria-live="polite"). The budget bar is a progressbar with a value and a text value.
- Pointer: the page's radial highlight follows the pointer with exponential smoothing at rate 4 (dt capped at 0.05 s).
- Phase transitions: entering outage, recovering (after each verification) and recovered each update the state word, the LED, the clock colour, the ECG state, the BPM value and the monitor target. The monitor eases toward the new target, so the flatline and the recovery are visible as a ramp rather than a jump.

## Reduced motion and errors

With `prefers-reduced-motion: reduce`:
- The page is ready immediately (no 350 ms delay) and the entrance transitions are removed.
- All CSS transitions and animations are off, so the card flip and state colour changes jump.
- The monitor level snaps to its target and the trace is drawn static with no sweep, no noise and no afterimage. The ping ring is not drawn.
- The clock does not run on its own. Each verification adds 60 s, which makes `data-clock-seconds` deterministic (240 at recovery).
- Verification happens immediately with no 720 ms check.
- The pill does not animate.

Other errors: pressing a card outside an outage, or out of order, leaves the state unchanged and shows an explanatory status line. The page makes no network requests; fonts and all graphics are bundled, so there is nothing to fail to load. Without canvas support the strip is empty but the rest of the page still works.

## Acceptance checklist

- No console errors, zero requests outside 127.0.0.1, no sideways scroll at 320, 390, 768, 844 and 1440 px.
- At every tested size the h1, logo and clock are above the fold, and the actions, cards and pill are inside the document. The title does not overlap the clock or the actions.
- Trigger outage sets `data-state="outage"`, drives `data-pulse` below 0.05, starts `data-clock-seconds` advancing and disables Trigger.
- Keyboard (Enter and Space) and pointer both verify cards in order. Each verification sets `data-verified` to 1 to 4 and `data-state` to recovering, and the pulse reaches 0.2 to 0.35 after the first card.
- Verifying all four sets `data-state="recovered"`, `data-pulse` above 0.99, shows the summary and freezes `data-clock-seconds`.
- Reset returns `data-state` to healthy with `data-verified` and `data-clock-seconds` at 0.
- Under reduced motion the page is ready at once, the clock is 0 after trigger, and recovery at 240 s is deterministic.
- Chromium, Firefox and WebKit each pass all 10 tests.
