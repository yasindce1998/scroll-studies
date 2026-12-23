## Concept

"The Incident Timeline" is a full-screen portfolio hero for a fictional cybersecurity analyst, Morgan Ellis. A breach timeline for one case (INC-0314, a finance network, 14 March 2026) sits on a near-black phosphor terminal. Its eight events are ciphertext until the scan line reaches them. Scrub along the track and each event decrypts character by character into readable evidence with a timestamp, a source, a severity and a SHA-256 digest. "Verify hash" recomputes a checksum for the focused event. The point: a breach report is only credible when every claim can be traced to its evidence, so the page makes you earn each line by scrubbing to it.

## Look

| Token | Value | Used for |
|---|---|---|
| night | #030504 | Page background, stamp and marker fill |
| phosphor | #7dff9c | Track, fill, scan beam, decrypted text, focus and active states |
| phosphor hi | #d4ffe0 | Headline, decrypted values, logo |
| phosphor dim | #3fa866 | Ciphertext, unverified hash, inactive labels |
| phosphor faint | #17402a | Meter segments, hairlines |
| muted | #6f9a7d | Kicker, labels, hints, verdict when idle |
| body | #a9d8b6 | Tagline, detail paragraph, hash when clear |
| alert | #ff2e8b | The single alert accent: critical severity, critical markers and the readout border glow for critical events |
| line | rgba(125, 255, 156, 0.18) | Readout border, hairlines |

Fonts are system stacks, no downloads. Everything is monospace: `ui-monospace, "SF Mono", "DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace`. The headline is 700 weight at `clamp(40px, 5.8vw, 88px)` with -0.045em tracking and a 28 px phosphor glow. Labels are 10 to 11 px uppercase with 0.14 to 0.16em tracking. Body text is 12.5 to 13 px at 1.6 line height.

The page background is a radial gradient from #0a1a10 through #050a07 to night, centred 38% down. Three texture layers sit above the content: a repeating scanline (a 1 px #00000059 band every 3 px, at 55% opacity), a vignette (transparent to #000000a6 at the edges), and a fractal-noise grain at 5% opacity in screen blend. A 200 px phosphor band sweeps top to bottom over 11 s, linear, looping.

## Layout

- Top left: the logo "Morgan Ellis" with a 8 px phosphor square. Top right: "CYBERSECURITY ANALYST" in 11 px mono caps.
- Desktop (wider than 899 px and taller than 560 px): a two-column grid inside a frame inset 64 px left and right, from 96 px to 56 px from the top and bottom. The title column is on the left (kicker, 88 px headline, tagline). The readout is a 420 px card on the right, aligned to the top. The timeline spans both columns along the bottom.
- The severity filter, the count and the "Re-encrypt" link sit above the track, with the hint "Drag the scan line · ← → Home End" on the right.
- Tablet and narrow desktop (up to 899 px wide, taller than 560 px): one column. Title, then readout, then timeline, with 16 px row gaps. The track is 112 px tall and the marker titles are hidden, leaving the event numbers.
- Phone (up to 599 px wide, taller than 560 px): the page scrolls vertically. Title, readout and timeline stack with 64 px top padding and 72 px bottom padding. The track is 112 px tall, marker titles are hidden except the focused one, and the pill moves to 12 px from the bottom and right.
- Short landscape (up to 560 px tall): the readout takes the right column for both rows, the title and timeline sit on the left, the logo and role are hidden except the logo, and the track is 96 px tall.
- Bottom left on every size: the white pill "How this page was made →", 20 px from the edges (12 px under 600 px wide).

## The track

- The track is a 128 px band (112 px tablet, 96 px landscape) with hairline top and bottom borders at #7dff9c14.
- A 1 px rail at 64 px from the top runs between 28 px lane insets, with the completed portion filled at 2 px in phosphor with a 10 px glow.
- Eight markers sit evenly along the lane. Marker `i` is at `i / 7` of the lane width. Each is a 10 px diamond, rotated 45 degrees, with a 1 px border. Its number and short title alternate above and below the rail. Upper markers have their label 16 px above the dot, lower ones 16 px below.
- A marker is hollow while its event is still ciphertext. Once decrypted it fills with phosphor and gets a 10 px glow. Critical events fill with alert magenta instead. Hidden (filtered-out) markers drop to 20% opacity. The focused marker scales to 1.5 times.
- The first and last labels are anchored to their edge so they stay inside the frame.
- The scan beam is a 1 px phosphor line, full track height, with a faint 44 px halo. It sits at `28 px + (track width − 56 px) × progress`, with a "SCAN nn/8" stamp above it.

## Decoding

Each event has six fields: time, source, severity, title, detail and hash. Each is a `Field` that starts as ciphertext.

- Ciphertext: each non-space character shows a glyph from the pool `0123456789abcdefABCDEF#$%&*+<>/\|=~?!@^`. About 9% of characters churn per tick, at 7 ticks per second, from a seeded hash, so the cipher shimmers without looking busy.
- Decode: each character gets an offset of `i × step + jitter`, where `step = min(0.02, span ÷ length)` and `jitter` is up to 0.2 s from a seeded hash. A character shows a churning glyph until its offset passes, then locks to its true value. Glyphs churn at 30 per second. The field's total duration is the largest offset plus 0.08 s.
- Titles use `span 0.6`. The hash uses the hex pool.
- Triggering: as the scan progresses, any event whose marker is within half a step (`1/14`) of the beam starts decoding. Events that start in the same frame stagger by 0.07 s each.
- The readout follows the focused event. Its state is `cipher`, `decoding` or `clear`, shown by a chip reading "Encrypted", "Decrypting" or "Decrypted". Its `data-sev` drives the severity meter (4 segments: low 1, med 2, high 3, crit 4) and the alert border and glow for critical events.
- The count reads "N of 8 decrypted". "Re-encrypt" resets every field and returns the scan to event 1.

## Interaction

- Opening: at 350 ms the page is ready. The logo and role fade in over 0.9 s, the title over 0.9 s, then the readout (+0.12 s delay) and the timeline (+0.24 s). Everything uses `cubic-bezier(0.22, 1, 0.36, 1)`. The scan begins at event 1, which decrypts immediately.
- Dragging: pointer down on the track starts a drag and focuses the rail. Position maps linearly to the track between the 28 px insets. The displayed scan eases toward the target at rate 18 while dragging and 9 otherwise, using `1 − e^(−dt × rate)` with dt capped at 0.05 s. On release the target snaps to the nearest visible event.
- Keyboard: the rail is a `role="slider"` with `tabindex="0"`. Right and Up step to the next visible event, Left and Down to the previous, Home to event 1 and End to event 8. Filtered-out events are skipped. Each step is announced through the `aria-live` region.
- Filter: All, Low, Med, High and Crit are `aria-pressed` toggle buttons with counts. Choosing one hides other markers, moves the scan to the nearest visible event and sets `data-filter`. The announcement reads "<severity>: N events shown."
- Verify hash: the button reruns the hash field for the focused event. It uses the hex pool, `span 1.2`, `maxStep 0.035` and `jitter 0.25`, with a progress bar driven by the same field. The verdict reads "Verified. Recomputed digest matches EVT-000n." on completion (`data-verify="ok"`). If the focused event is still encrypted, the button reports "Decrypt this record before verifying" and does not run. The button is disabled while running.
- Hover and focus: buttons, the rail and the logo get a 2 px phosphor-hi outline with a 3 px offset on keyboard focus. The Verify button gains a stronger border on hover.

## Data attributes

- `main.page`: `data-phase` (loading or ready), `data-event-index` (0 to 7, the focused event), `data-decrypted` (count of events whose title has begun), `data-filter` (all, low, med, high or crit), `data-verify` (idle, running, ok or blocked), `data-scrub` (idle or dragging).
- `.readout`: `data-state` (cipher, decoding or clear) and `data-sev`.
- Each `.mk` marker: `data-begun`, `data-hidden` and `data-focus`, plus `data-row` and `data-sev` for layout.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once. Decoding is instant: each field starts already complete, so a scrub jumps straight to clear text. The scan jumps to its target rather than easing. The scan band, the caret blink, the chip blink and the pill entrance are all off, and every CSS transition is set to none. Verification still runs and resolves to "Verified", but without the animated digest. Keyboard, pointer, filter and re-encrypt all work the same.

There are no network requests, no external assets and no WebGL, so there is nothing to fail loading. The only textual error is the verify-blocked message above, which is announced through the `aria-live` verdict.

## Acceptance checklist

- No console errors, no third-party requests and no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- Eight events in order, EVT-0001 to EVT-0008, each with a time, source, severity, title, detail and SHA-256 digest.
- At 1440 × 900 the title, readout, track and pill do not overlap. The readout and track keep their own space at all five test viewports.
- Keyboard: arrow keys step, Home and End jump, and `data-decrypted` rises as the scan advances.
- Pointer: clicking a marker scrubs to it, and dragging the track along the lane decrypts the events it passes.
- The severity filter hides the other markers, moves the scan into the filtered set and updates `data-filter`.
- Verify hash animates a checksum for a decrypted event and reports the result. On an encrypted event it reports that the record must be decrypted first.
- Re-encrypt returns every field to ciphertext and the scan to event 1.
- Reduced motion decrypts without animation and keeps all interactions working.
