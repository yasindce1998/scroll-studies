## Concept

"One Slot, Two Browsers" is a full-screen hero for a fictional full-stack developer, Avery Bell. Two stylised browser windows, A and B, both try to book the last slot on a studio calendar ("Thu 14:00"). A server node sits between them with a padlock. Each click sends a request packet along a wire. The server takes a lock, commits the first request it sees, and answers the other with a 409 Conflict. The page shows the idea in one line: the server, not the browser, decides who gets the slot. Latency sliders change who arrives first, so the winner depends on the network, not on who clicked first.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #0b0920 | Deepest background, text on light buttons |
| deep | #150f3d | Mid background stop |
| text | #f3efff | Headings, main text |
| muted | #aaa4d6 | Tagline, eyebrows, status text, hint |
| violet | #8f6bff | Browser A tint, glow, ambient radial |
| violet-soft | #b9a6ff | Accent gradient start, Book button, outbound packets, wires |
| blue | #4c92ff | Browser B tint, server glow, ambient radial |
| blue-soft | #7fb5ff | Accent gradient end, Book button, ring spin |
| cream | #f7ecd4 | Winner state, Race button, focus ring, latency thumb, confirmed packets |
| coral | #ff9a8a | Conflict state, 409 badge, rejected packets |
| glass | #ffffff12 | Controls pill, panels |
| line | #ffffff26 | Browser and control borders |

Fonts are system stacks, no downloads. Sans is `ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Nunito", "Quicksand", "Varela Round", "Ubuntu", system-ui, sans-serif` (weights 700 to 800 for headings and buttons). Mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`, used for eyebrows, URLs, latency values, and the server log.

The page background is three layers stacked: a violet radial glow at 6% 8%, a blue radial glow at 88% 100%, and a linear gradient from #1a1050 through #120b3a to #0b0920. A fine noise overlay at 7% opacity (screen blend) sits on top. A soft radial spotlight (420 px, #8f6bff at 18% alpha) follows the pointer.

## Layout

Desktop (1440 × 900):

- Top left: the logo "Avery Bell" with a violet-to-blue dot. Top right: "FULL-STACK DEVELOPER" in mono caps.
- Top left under the logo: the h1 "One Slot, Two Browsers" (up to 70 px, with "Two Browsers" in a violet-to-blue gradient) and the tagline "One slot. Two browsers." below it.
- Centre: the stage, a three-column grid (`minmax(0,1fr) clamp(110px,15vw,210px) minmax(0,1fr)`) with a max width of 1100 px. Browser A sits left, the server in the middle, browser B right. Browser cards are 380 px at most.
- Lower centre: the controls pill, with "Race them", an Optimistic UI / Server truth segmented switch, and "Reset". Under it, the hint "Book in either window · slide latency to change who wins" in mono caps.
- Bottom left: the white pill link "How this page was made →".

Narrow (≤ 700 px wide): the title drops to 24–40 px. The two cards stack side by side in a two-column grid, with the server centred under them. The eyebrow and the dots in the chrome are hidden. The controls become a two-row grid, with "Race them" and "Reset" on the first row and the mode switch across the second. The hint is hidden. The pill moves to bottom 12 px, right 12 px.

Tablet and short landscape (701 to 1000 px wide): the server log is hidden. Between 701 and 1000 px wide, the hint is also hidden and the controls sit 56 px above the bottom. Under 520 px tall at 701 px wide or more (landscape phones), the title sits on one line with the tagline beside it, the role is hidden, the latency row is tightened, and the controls hug the bottom edge.

## The browsers and server

Each browser card is a glass panel: 20 px radius, a `linear-gradient(160deg, #ffffff1f, #ffffff0a)` fill, a 1 px `--line` border, 14 px backdrop blur, and an inset top highlight. It has three parts:

1. Chrome: three 8 px dots, a pill-shaped URL "book.studio/thu" in mono, and a 22 px round badge "A" or "B" in the card tint.
2. View: an eyebrow "STUDIO · THURSDAY", a 46 px status mark (a ring, a dot, a check, and an exclamation mark drawn as SVG paths), the slot name "Thu 14:00" at 22 px, and a sub-line ("1 slot left", "Booking…", "Yours", or "Taken"). Below them, a Book button (full width, 14 px radius, violet-to-blue gradient, dark text), and a status line that is `aria-live="polite"`.
3. Latency: a row labelled LATENCY with the value in mono, and a range slider from 80 to 1200 ms in steps of 20. Browser A starts at 180 ms and browser B at 520 ms.

The server is a 120 px (clamped 84–120 px) SVG padlock on a glass disc. Its outer ring is a thin base ring plus a blue arc that spins (9 s per turn at rest). The shackle and body are lavender (#cfc4ff), and the keyhole is dark indigo. Under it: "Server" in bold and a mono subline that reads `free`, `locked · A`, or `held · A`. A 4-line log in mono sits below the subline and shows the last four simulator events, each prefixed with the simulated millisecond. The log is hidden under 1000 px.

Wires: two SVG lines run from each browser's inner edge to the server's edge, clipped to the card and disc boundaries. At rest they are dashed (2 px gap, 8 px dash, 1.5 px stroke, violet-soft at 45% opacity). They fade in with 1.2 s, starting 0.6 s after ready.

Packets: when a request is in flight, a small glowing dot with a trailing line moves along the wire. Outbound packets are violet-soft (A) or blue-soft (B). They travel for the full latency of that request. A reply leaves the server and travels back to the browser, coloured cream for a 200 and coral for a 409. Each packet has a 9 px glow and a 3.8 px core. Its trail is the last 22% of its path.

## The race model

The simulation lives in `src/sim.ts`. It is an in-browser event queue with a clock in milliseconds. No backend is involved.

- Sending a request at time `t` puts an arrival event at `t + latency`, where `latency` is that browser's slider value.
- On arrival, if a winner already exists, the request gets a 409 immediately. If another request holds the lock, it waits in a queue. If the lock is free, it takes the lock and a commit is scheduled 450 ms later.
- The commit sets the winner, releases the lock, sends a 200 to the holder, and sends a 409 to everyone waiting.
- Replies are delivered after the same latency as the request's outbound leg.
- The log records each step with its simulated time.

The default latencies (180 ms for A and 520 ms for B) mean A wins a race. Dragging A above B's latency (for example 1000 ms against 80 ms) makes B win.

## Interaction

- Book: clicking a browser's Book button sends that browser's request with its current latency. The button is then disabled (`aria-disabled`) until the sim is reset. A keyboard user can press Enter or Space on the focused button.
- Race them: sends both requests at once, so the outcome depends only on latency.
- Optimistic UI and Server truth: a radio pair in the controls. In optimistic mode, the browser shows "Booked" at once and then, if the server refuses, rolls it back to "Taken". In server truth mode, the browser shows "Checking…" until the answer arrives. The mode applies to requests sent after the switch.
- Reset: discards the sim, clears the log, and returns both cards and the server to idle. The simulated clock keeps running from real time, so new requests start at the current moment.
- Latency sliders: drag or use arrow keys (20 ms steps). The value shows in its output label and in `data-latency-a` and `data-latency-b`.
- Pointer: the spotlight eases toward the pointer at rate 3 (`k = 1 − e^(−dt × 3)`, with dt capped at 0.05 s).

Timing:

- Page ready at 350 ms after load.
- Logo and role fade in over 0.9 s.
- Browser A fades and slides in from 40 px to the left, starting at 0.15 s over 0.9 s (opacity) and 1.0 s (translate). Browser B mirrors it from the right.
- The server fades and scales from 0.85 to 1 from 0.4 s over 0.9 s and 1.0 s.
- The controls fade and rise 10 px from 0.6 s over 0.9 s. The hint follows at 0.8 s.
- Pill: fades and rises 8 px over 0.6 s, starting at 4 s.

Server states: `idle` (slow spin), `busy` (faster spin, brighter glow, while any request is still in flight), `lock` (shackle drops in, body turns cream, spin is 0.8 s and cream), and `done` (ring base turns cream, spin stops).

Browser states:

- `idle`: violet or blue tint, Book enabled.
- `pending` (optimistic): the status mark shows a dashed rotating ring (6 s per turn) and a check mark in violet-soft. Book reads "Booked" in a glass fill.
- `checking` (server truth): the ring spins at 0.9 s per turn, the status reads "Checking…", and Book is dimmed.
- `won`: the card brightens with a cream border and glow, lifts 6 px and settles over 1.1 s, the mark turns cream and draws its check mark (0.6 s), and a cream ripple plays twice (1.4 s each). The Book button reads "Booked" on cream. The status reads "Confirmed by the server. The slot is yours."
- `conflict`: the card desaturates to 82%, takes a coral border, and shakes horizontally over 0.5 s. The mark becomes a coral exclamation mark. A "409 CONFLICT" badge appears in the status line. The status copy is "Taken. We rolled your booking back." for optimistic mode, and "Taken. Someone got there first, so nothing changed here." for server truth.

Page attributes for tests and tooling:

- `data-phase`: `loading` then `ready`.
- `data-winner`: `a`, `b`, or `none`.
- `data-conflict`: `true` once either browser has been refused.
- `data-race`: `idle` before any request, `racing` while requests are open, `settled` once both have answers.
- `data-mode`: `optimistic` or `server`.
- `data-latency-a` and `data-latency-b`: the current slider values in ms.

## Reduced motion and errors

With `prefers-reduced-motion: reduce`, the page is ready at once. All transitions and animations are off (wires, spins, ripples, shakes, the log fade, the pill fade, the browser and server entrances). The spotlight does not follow the pointer. Packets are not drawn. A race settles immediately: when either button is pressed the simulation drains its queue at once, so the winner and the 409 appear with no intermediate state. The page remains fully usable.

Nothing is fetched and no external assets are loaded, so there is no network failure path. If an interaction is attempted on a card that already has a request, the click is ignored (the button is disabled and the sim does not send a second request). Reset is always available.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, and no sideways scroll on load and during a race.
- Layout fits at 320 × 568, 390 × 844, 768 × 1024, 1440 × 900 and 844 × 390. The h1, logo, controls, pill, both browser cards and the server are all inside the viewport. The title sits above the stage, the stage above the controls, and the pill does not overlap the controls or the hint.
- Booking in one browser makes it the winner and leaves the other browser idle.
- Race them: exactly one winner, and the other browser ends in a 409 conflict.
- Latency changes the winner: if A's latency is 1000 ms and B's is 80 ms, B wins. The slider writes `data-latency-a` and `data-latency-b` and the output label updates.
- Keyboard: Book can be triggered by focus and Enter, and Reset clears the race (`data-winner` returns to `none`, `data-race` to `idle`).
- Server truth mode shows "Checking…" while a request is in flight and reaches a winner on the server's answer.
- Reduced motion: no transitions (computed duration 0s), the race settles at once, and no packet is drawn.
- All 12 tests pass on Chromium, Firefox and WebKit.
