# One Slot, Two Browsers — Full-Stack Developer motion portfolio prompt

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

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/one-slot-race/website-prompt.md ./rebuilds/one-slot-race` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `54bf647656b41d8a1cad8172a9e44afd43fcd4a6bc2c9d9868e57f87482deaad`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0b0920" />
    <meta name="description" content="Two browsers race for the last booking slot while a server in the middle decides who wins. Slow one down, flip the UI mode, and watch the 409." />
    <title>Avery Bell — One Slot, Two Browsers</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-winner="none" data-conflict="false" data-race="idle" data-mode="optimistic" data-latency-a="180" data-latency-b="520">
      <div class="spot" aria-hidden="true"></div>

      <a class="logo" href="./">Avery Bell</a>
      <p class="role">Full-Stack Developer</p>

      <div class="content">
        <header class="title">
          <h1>One Slot, <span class="accent">Two Browsers</span></h1>
          <p class="tagline">One slot. Two browsers.</p>
        </header>

        <section class="stage" aria-label="Two booking windows and a server. Both windows try to book the same last slot.">
          <div class="rig">
            <svg class="wires" aria-hidden="true" focusable="false">
              <line class="wire" id="wire-a" />
              <line class="wire" id="wire-b" />
              <g class="pk" id="pk-a" data-kind="none">
                <line class="trail" />
                <circle class="pk-glow" r="9" />
                <circle class="pk-core" r="3.8" />
              </g>
              <g class="pk" id="pk-b" data-kind="none">
                <line class="trail" />
                <circle class="pk-glow" r="9" />
                <circle class="pk-core" r="3.8" />
              </g>
            </svg>

            <article class="browser" id="browser-a" data-id="a" data-state="idle" aria-label="Browser A">
              <div class="chrome">
                <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
                <span class="url" aria-hidden="true">book.studio/thu</span>
                <span class="who" aria-hidden="true">A</span>
              </div>
              <div class="view">
                <p class="eyebrow">Studio · Thursday</p>
                <div class="slot">
                  <span class="mark" aria-hidden="true">
                    <svg viewBox="0 0 40 40">
                      <circle class="m-ring" cx="20" cy="20" r="17" />
                      <circle class="m-dot" cx="20" cy="20" r="4" />
                      <path class="m-check" pathLength="1" d="M12.5 20.5 l5 5 l10 -11" />
                      <path class="m-bang" d="M20 12 v11 M20 28.5 v.5" />
                    </svg>
                  </span>
                  <span class="slot-text">
                    <b class="slot-title">Thu 14:00</b>
                    <span class="slot-sub">1 slot left</span>
                  </span>
                </div>
                <button class="book" type="button" data-book="a" aria-label="Book the last slot from browser A">Book this slot</button>
                <p class="status" aria-live="polite">Nothing sent yet.</p>
              </div>
              <div class="lat">
                <label for="lat-a"><span>Latency</span><output id="out-a" for="lat-a">180 ms</output></label>
                <input id="lat-a" type="range" min="80" max="1200" step="20" value="180" aria-label="Latency of browser A in milliseconds" />
              </div>
            </article>

            <section class="server" id="server" data-state="idle" aria-label="Server, which arbitrates the slot">
              <div class="core">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <defs>
                    <radialGradient id="disc-grad" cx="50%" cy="40%" r="60%">
                      <stop offset="0" stop-color="#3a2a86" />
                      <stop offset="1" stop-color="#17113f" />
                    </radialGradient>
                  </defs>
                  <circle class="ring-base" cx="60" cy="60" r="54" />
                  <circle class="ring-spin" cx="60" cy="60" r="54" />
                  <circle class="disc" cx="60" cy="60" r="44" />
                  <path class="shackle" d="M47 56 V46 a13 13 0 0 1 26 0 V56" />
                  <rect class="body" x="38" y="55" width="44" height="33" rx="9" />
                  <circle class="key" cx="60" cy="68" r="3.6" />
                  <path class="key-stem" d="M60 70 v7" />
                </svg>
              </div>
              <p class="srv-title">Server</p>
              <p class="srv-sub" id="srv-sub">slot_42 · free</p>
              <ol class="log" id="log" aria-hidden="true"></ol>
            </section>

            <article class="browser" id="browser-b" data-id="b" data-state="idle" aria-label="Browser B">
              <div class="chrome">
                <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
                <span class="url" aria-hidden="true">book.studio/thu</span>
                <span class="who" aria-hidden="true">B</span>
              </div>
              <div class="view">
                <p class="eyebrow">Studio · Thursday</p>
                <div class="slot">
                  <span class="mark" aria-hidden="true">
                    <svg viewBox="0 0 40 40">
                      <circle class="m-ring" cx="20" cy="20" r="17" />
                      <circle class="m-dot" cx="20" cy="20" r="4" />
                      <path class="m-check" pathLength="1" d="M12.5 20.5 l5 5 l10 -11" />
                      <path class="m-bang" d="M20 12 v11 M20 28.5 v.5" />
                    </svg>
                  </span>
                  <span class="slot-text">
                    <b class="slot-title">Thu 14:00</b>
                    <span class="slot-sub">1 slot left</span>
                  </span>
                </div>
                <button class="book" type="button" data-book="b" aria-label="Book the last slot from browser B">Book this slot</button>
                <p class="status" aria-live="polite">Nothing sent yet.</p>
              </div>
              <div class="lat">
                <label for="lat-b"><span>Latency</span><output id="out-b" for="lat-b">520 ms</output></label>
                <input id="lat-b" type="range" min="80" max="1200" step="20" value="520" aria-label="Latency of browser B in milliseconds" />
              </div>
            </article>
          </div>
        </section>

        <div class="controls" role="group" aria-label="Race controls">
          <button class="go" id="race" type="button" aria-label="Race them: send both bookings at once">Race them</button>
          <fieldset class="mode">
            <legend class="sr">Interface mode</legend>
            <label><input type="radio" name="mode" value="optimistic" checked /><span>Optimistic UI</span></label>
            <label><input type="radio" name="mode" value="server" /><span>Server truth</span></label>
          </fieldset>
          <button class="reset" id="reset" type="button">Reset</button>
        </div>

        <p class="hint">Book in either window · slide latency to change who wins</p>
      </div>

      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `a4ad0518c1fefc65037534b93de35e644683728a6718f4cfc9bbbf1d690f5fca`

```json
{
  "name": "motion-one-slot-race",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-one-slot-race",
      "version": "1.0.0",
      "devDependencies": {
        "@playwright/test": "1.65.1",
        "typescript": "5.9.3",
        "vite": "6.4.6"
      },
      "engines": {
        "node": ">=22.0.0"
      }
    },
    "node_modules/@esbuild/aix-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/aix-ppc64/-/aix-ppc64-0.25.12.tgz",
      "integrity": "sha512-Hhmwd6CInZ3dwpuGTF8fJG6yoWmsToE+vYgD4nytZVxcu1ulHpUQRAB1UJ8+N1Am3Mz4+xOByoQoSZf4D+CpkA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "aix"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm/-/android-arm-0.25.12.tgz",
      "integrity": "sha512-VJ+sKvNA/GE7Ccacc9Cha7bpS8nyzVv0jdVgwNDaR4gDMC/2TTRc33Ip8qrNYUcpkOHUT5OZ0bUcNNVZQ9RLlg==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm64/-/android-arm64-0.25.12.tgz",
      "integrity": "sha512-6AAmLG7zwD1Z159jCKPvAxZd4y/VTO0VkprYy+3N2FtJ8+BQWFXU+OxARIwA46c5tdD9SsKGZ/1ocqBS/gAKHg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-x64/-/android-x64-0.25.12.tgz",
      "integrity": "sha512-5jbb+2hhDHx5phYR2By8GTWEzn6I9UqR11Kwf22iKbNpYrsmRB18aX/9ivc5cabcUiAT/wM+YIZ6SG9QO6a8kg==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-arm64/-/darwin-arm64-0.25.12.tgz",
      "integrity": "sha512-N3zl+lxHCifgIlcMUP5016ESkeQjLj/959RxxNYIthIg+CQHInujFuXeWbWMgnTo4cp5XVHqFPmpyu9J65C1Yg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-x64/-/darwin-x64-0.25.12.tgz",
      "integrity": "sha512-HQ9ka4Kx21qHXwtlTUVbKJOAnmG1ipXhdWTmNXiPzPfWKpXqASVcWdnf2bnL73wgjNrFXAa3yYvBSd9pzfEIpA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-arm64/-/freebsd-arm64-0.25.12.tgz",
      "integrity": "sha512-gA0Bx759+7Jve03K1S0vkOu5Lg/85dou3EseOGUes8flVOGxbhDDh/iZaoek11Y8mtyKPGF3vP8XhnkDEAmzeg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-x64/-/freebsd-x64-0.25.12.tgz",
      "integrity": "sha512-TGbO26Yw2xsHzxtbVFGEXBFH0FRAP7gtcPE7P5yP7wGy7cXK2oO7RyOhL5NLiqTlBh47XhmIUXuGciXEqYFfBQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm/-/linux-arm-0.25.12.tgz",
      "integrity": "sha512-lPDGyC1JPDou8kGcywY0YILzWlhhnRjdof3UlcoqYmS9El818LLfJJc3PXXgZHrHCAKs/Z2SeZtDJr5MrkxtOw==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm64/-/linux-arm64-0.25.12.tgz",
      "integrity": "sha512-8bwX7a8FghIgrupcxb4aUmYDLp8pX06rGh5HqDT7bB+8Rdells6mHvrFHHW2JAOPZUbnjUpKTLg6ECyzvas2AQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ia32/-/linux-ia32-0.25.12.tgz",
      "integrity": "sha512-0y9KrdVnbMM2/vG8KfU0byhUN+EFCny9+8g202gYqSSVMonbsCfLjUO+rCci7pM0WBEtz+oK/PIwHkzxkyharA==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-loong64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-loong64/-/linux-loong64-0.25.12.tgz",
      "integrity": "sha512-h///Lr5a9rib/v1GGqXVGzjL4TMvVTv+s1DPoxQdz7l/AYv6LDSxdIwzxkrPW438oUXiDtwM10o9PmwS/6Z0Ng==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-mips64el": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-mips64el/-/linux-mips64el-0.25.12.tgz",
      "integrity": "sha512-iyRrM1Pzy9GFMDLsXn1iHUm18nhKnNMWscjmp4+hpafcZjrr2WbT//d20xaGljXDBYHqRcl8HnxbX6uaA/eGVw==",
      "cpu": [
        "mips64el"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ppc64/-/linux-ppc64-0.25.12.tgz",
      "integrity": "sha512-9meM/lRXxMi5PSUqEXRCtVjEZBGwB7P/D4yT8UG/mwIdze2aV4Vo6U5gD3+RsoHXKkHCfSxZKzmDssVlRj1QQA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-riscv64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-riscv64/-/linux-riscv64-0.25.12.tgz",
      "integrity": "sha512-Zr7KR4hgKUpWAwb1f3o5ygT04MzqVrGEGXGLnj15YQDJErYu/BGg+wmFlIDOdJp0PmB0lLvxFIOXZgFRrdjR0w==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-s390x": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-s390x/-/linux-s390x-0.25.12.tgz",
      "integrity": "sha512-MsKncOcgTNvdtiISc/jZs/Zf8d0cl/t3gYWX8J9ubBnVOwlk65UIEEvgBORTiljloIWnBzLs4qhzPkJcitIzIg==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.25.12.tgz",
      "integrity": "sha512-uqZMTLr/zR/ed4jIGnwSLkaHmPjOjJvnm6TVVitAa08SLS9Z0VM8wIRx7gWbJB5/J54YuIMInDquWyYvQLZkgw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-arm64/-/netbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-xXwcTq4GhRM7J9A8Gv5boanHhRa/Q9KLVmcyXHCTaM4wKfIpWkdXiMog/KsnxzJ0A1+nD+zoecuzqPmCRyBGjg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-x64/-/netbsd-x64-0.25.12.tgz",
      "integrity": "sha512-Ld5pTlzPy3YwGec4OuHh1aCVCRvOXdH8DgRjfDy/oumVovmuSzWfnSJg+VtakB9Cm0gxNO9BzWkj6mtO1FMXkQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-arm64/-/openbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-fF96T6KsBo/pkQI950FARU9apGNTSlZGsv1jZBAlcLL1MLjLNIWPBkj5NlSz8aAzYKg+eNqknrUJ24QBybeR5A==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-x64/-/openbsd-x64-0.25.12.tgz",
      "integrity": "sha512-MZyXUkZHjQxUvzK7rN8DJ3SRmrVrke8ZyRusHlP+kuwqTcfWLyqMOE3sScPPyeIXN/mDJIfGXvcMqCgYKekoQw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openharmony-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openharmony-arm64/-/openharmony-arm64-0.25.12.tgz",
      "integrity": "sha512-rm0YWsqUSRrjncSXGA7Zv78Nbnw4XL6/dzr20cyrQf7ZmRcsovpcRBdhD43Nuk3y7XIoW2OxMVvwuRvk9XdASg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/sunos-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/sunos-x64/-/sunos-x64-0.25.12.tgz",
      "integrity": "sha512-3wGSCDyuTHQUzt0nV7bocDy72r2lI33QL3gkDNGkod22EsYl04sMf0qLb8luNKTOmgF/eDEDP5BFNwoBKH441w==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "sunos"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-arm64/-/win32-arm64-0.25.12.tgz",
      "integrity": "sha512-rMmLrur64A7+DKlnSuwqUdRKyd3UE7oPJZmnljqEptesKM8wx9J8gx5u0+9Pq0fQQW8vqeKebwNXdfOyP+8Bsg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-ia32/-/win32-ia32-0.25.12.tgz",
      "integrity": "sha512-HkqnmmBoCbCwxUKKNPBixiWDGCpQGVsrQfJoVGYLPT41XWF8lHuE5N6WhVia2n4o5QK5M4tYr21827fNhi4byQ==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-0.25.12.tgz",
      "integrity": "sha512-alJC0uCZpTFrSL0CCDjcgleBXPnCrEAhTBILpeAp7M/OFgoqtAetfBzX0xM00MUsVVPpVjlPuMbREqnZCXaTnA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@playwright/test": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/@playwright/test/-/test-1.65.1.tgz",
      "integrity": "sha512-y+NCIRm2LvY4slUVWvGh1nujJ8RF/hEisIsq2mtUPgdQC4L701bq5hZGMhrpeXjACvwvO9tj5dJqhvM6TP9lbw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/@rollup/rollup-android-arm-eabi": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/-/rollup-android-arm-eabi-4.70.2.tgz",
      "integrity": "sha512-t2ZuK7AkeKqvSJFy2O48RnHVSCap7dx8B6F4WX31qNixIzjA5W/6y8biD/TYzQIUS1RGXULS9aN/QTladNYvBg==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-arm64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm64/-/rollup-android-arm64-4.70.2.tgz",
      "integrity": "sha512-jP0PcyRFimL5Nk7IUIfskwJUUTA27laEKbt354EEfr9kekXYK+0UbNdwlBDiyGjiU/ZGZ15ojlfnWxGwdko6DQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-x64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-x64/-/rollup-android-x64-4.70.2.tgz",
      "integrity": "sha512-oRZrsnMrE5a0kiXKpuPkHdRfyh+w/3hskWqBqkNeMHzfl8nclIro65G8qPaeOC/wAY6m7XyY05KqKB5jqVEM9g==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-darwin-arm64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-arm64/-/rollup-darwin-arm64-4.70.2.tgz",
      "integrity": "sha512-SSb71kxLAJB3Vn7Va5DMkviXTWlUbpHIyzC3LsEbogNpmfPTXQ1REyUWvBVDi39R5Qic0OuVvGnJolvFDkTEgw==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-darwin-x64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-x64/-/rollup-darwin-x64-4.70.2.tgz",
      "integrity": "sha512-rMqxfwXSb40YaUaK4hdLjHqueQ2l318ZZiqkpLF34jsLVEsFtEvqxaQd9FLIEQOn5tXbJq4stCHlIzwIectQGA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-arm64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/-/rollup-freebsd-arm64-4.70.2.tgz",
      "integrity": "sha512-k0cnYvbz44PjXrw14S1+4Q6qaEkYVo3XA6udL/OEh20g4lYA36E7KHeuOz4BNocfXgoj6Bj4tfTQ2xjBcN9d3w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-x64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-x64/-/rollup-freebsd-x64-4.70.2.tgz",
      "integrity": "sha512-F+yoIX6eYyAaNVq36UxCsl8U836xPPUKhtWzkMRVn6NJ3S0ayjoLk6/ulHt+tcLHnTTjjq6N41Cct/Xjt4OR3w==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-gnueabihf": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/-/rollup-linux-arm-gnueabihf-4.70.2.tgz",
      "integrity": "sha512-bNdH6+RTsUWe/VvRyllqLPaCR4yTe9IDRGRCghmOG+DU6AB8GoDmKzXk1ubX7mflMg+RrJac4lEfo2jtESvO6Q==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-musleabihf": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/-/rollup-linux-arm-musleabihf-4.70.2.tgz",
      "integrity": "sha512-8/i0QBmJPpo7ra6G+qrT1wonA6VOwlSLrco6omUAkO/t7h26KBt+QY8EJ+rkjl3abZXv+VepFFlDpIMPQpOz4w==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/-/rollup-linux-arm64-gnu-4.70.2.tgz",
      "integrity": "sha512-7N0oODcfehRXWASTezdL9XyuhWW5i1r8oLXF35NjzZQ6ZN5ibLl6LhXXdWBp7c+HjHk/NX8I2KBNYeNC6CbN1g==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-musl": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/-/rollup-linux-arm64-musl-4.70.2.tgz",
      "integrity": "sha512-Et8LnMUk04f8yTmr/KRFb0oLdvXGWdgvX9Q5irj9DjSfTYskxNKL4pGGFyjixvEwliGfa9xV+MwLTnBLZWIYLA==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/-/rollup-linux-loong64-gnu-4.70.2.tgz",
      "integrity": "sha512-lX8bDV1bXTnlcPfH8pNFsUQA1Tvv2I3tT4955LIfbeGOULC94YghMRX0QOggCLsMih/CrJ9iGX48GTHCdbGJTA==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-musl": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/-/rollup-linux-loong64-musl-4.70.2.tgz",
      "integrity": "sha512-c6LMfmO1YWzVUH7UYVuvDlwHwTa6viSp8oANofp/Dj/0/5r4qwGpoBMeIA8+aM3tKkigCHSj8VXud8LiLwfEdA==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/-/rollup-linux-ppc64-gnu-4.70.2.tgz",
      "integrity": "sha512-hJplgP3RF5eHYL7KiXfbWifJLkKps6Pu520lW8BzAtXlbzjf0IieSwOeF6ox9vrvJNfmwLoWcoc3rOTgKvT+qA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-musl": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/-/rollup-linux-ppc64-musl-4.70.2.tgz",
      "integrity": "sha512-DRilJxV94TEQrSQffjjlW/KlgTjkQULqAp2cxhqgXgfm7Mhzy6KpKIsDMLBkKscbvFo/PQH5TUsSZqlPna478g==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/-/rollup-linux-riscv64-gnu-4.70.2.tgz",
      "integrity": "sha512-x/Ue14TIOJmUvggQ+feDEqqgl/8ZW6gxyu7O4SU8hepVTQxdOzDh2ZQ5UVPtnKW7V1I9ht2Wkj8byq9r6rOmZw==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-musl": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/-/rollup-linux-riscv64-musl-4.70.2.tgz",
      "integrity": "sha512-3Taz86JM+x34Zf+BJuPHRwMYLJCjaGDlF3gJ9LbX0xnkccKnEyKXbdqkBED77ycb+PRzJ+S69dupqXafjA6ofg==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-s390x-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/-/rollup-linux-s390x-gnu-4.70.2.tgz",
      "integrity": "sha512-da6V4yX6vkGnOc+WoXzUeM4iRegANMay6avayeqbJpollnFjtZP7B5yJ5t1uf8XOW92dy123qY2p+HSqIN9qYA==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/-/rollup-linux-x64-gnu-4.70.2.tgz",
      "integrity": "sha512-CSinGpzV571qR8QVGzfWCcI2HTuy6iIA/xyJslHbaG10Cv4nD7aGklxLwJNozEmE6kxe2zPsKp1MC2HTW73meA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-musl": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/-/rollup-linux-x64-musl-4.70.2.tgz",
      "integrity": "sha512-uhtiRvJqcPLps5d/TvZYrABzf4ZRmJf3iTxy5cvTK1PtoQpGQ6EWiYobTEDm1eeCV9JkUbw/aP4hnH1fgbQDMA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-openbsd-x64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openbsd-x64/-/rollup-openbsd-x64-4.70.2.tgz",
      "integrity": "sha512-Bza72d37IuR+udHsNpFsWkKbN5p1/31F7+TGNs5hTaEs1WUMz/eqiOqE1biRbN3UI6aFwTlEhzimm1zBPbV/1Q==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ]
    },
    "node_modules/@rollup/rollup-openharmony-arm64": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/-/rollup-openharmony-arm64-4.70.2.tgz",
      "integrity": "sha512-GvguwhdgW8jvTalttw70lDBA9Jtv3QFtx0jwuXVBVE9OlWYsF11ZruXzt0+3sGvYvoO6+cpHUyf3NuZrQOMw2w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ]
    },
    "node_modules/@rollup/rollup-win32-arm64-msvc": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/-/rollup-win32-arm64-msvc-4.70.2.tgz",
      "integrity": "sha512-TtDhsLymrOifQgi/U36WI2R0wJp9/HghVfOu8C/OV8VB3Ovx3vhZ3DkZjk+oSzI7e43tO17TMyAFfHiQaBpWHg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-ia32-msvc": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/-/rollup-win32-ia32-msvc-4.70.2.tgz",
      "integrity": "sha512-ZAAaW6BzCpQsd40K9e3cxkIpFlg/3wu55CY4RKyzeDz59ZyWO/oLfkS93H6Bsu93EBIc5a4cz6GE6stoAYf4gQ==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-gnu": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/-/rollup-win32-x64-gnu-4.70.2.tgz",
      "integrity": "sha512-HkIOZn435tTnyQBjlXojU32zLcbX+AWOag/t0qezkcOgoSuh5MH3R0dZha1wp9TSFizyq4L2lPij/BlUvaDz9A==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-msvc": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/-/rollup-win32-x64-msvc-4.70.2.tgz",
      "integrity": "sha512-X7FT0rNtt+BsMBV4A3pIK2TRbyfS1LwslTz0qw7cThJ4FUQntijz4DdMpFHE+Xf3bs+L+v1wofO59bSFCNDvHA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@types/estree": {
      "version": "1.0.11",
      "resolved": "https://registry.npmjs.org/@types/estree/-/estree-1.0.11.tgz",
      "integrity": "sha512-YBdNe5JcjYR0sPhJW1QIeRCmI11YhYvaRuGCs9+WCeTTb+Yhb2BE2XMe5/wAqF10FK5g3+q1PDhQABfT7aX0gg==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/esbuild": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/esbuild/-/esbuild-0.25.12.tgz",
      "integrity": "sha512-bbPBYYrtZbkt6Os6FiTLCTFxvq4tt3JKall1vRwshA3fdVztsLAatFaZobhkBC8/BrPetoa0oksYoKXoG4ryJg==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "bin": {
        "esbuild": "bin/esbuild"
      },
      "engines": {
        "node": ">=18"
      },
      "optionalDependencies": {
        "@esbuild/aix-ppc64": "0.25.12",
        "@esbuild/android-arm": "0.25.12",
        "@esbuild/android-arm64": "0.25.12",
        "@esbuild/android-x64": "0.25.12",
        "@esbuild/darwin-arm64": "0.25.12",
        "@esbuild/darwin-x64": "0.25.12",
        "@esbuild/freebsd-arm64": "0.25.12",
        "@esbuild/freebsd-x64": "0.25.12",
        "@esbuild/linux-arm": "0.25.12",
        "@esbuild/linux-arm64": "0.25.12",
        "@esbuild/linux-ia32": "0.25.12",
        "@esbuild/linux-loong64": "0.25.12",
        "@esbuild/linux-mips64el": "0.25.12",
        "@esbuild/linux-ppc64": "0.25.12",
        "@esbuild/linux-riscv64": "0.25.12",
        "@esbuild/linux-s390x": "0.25.12",
        "@esbuild/linux-x64": "0.25.12",
        "@esbuild/netbsd-arm64": "0.25.12",
        "@esbuild/netbsd-x64": "0.25.12",
        "@esbuild/openbsd-arm64": "0.25.12",
        "@esbuild/openbsd-x64": "0.25.12",
        "@esbuild/openharmony-arm64": "0.25.12",
        "@esbuild/sunos-x64": "0.25.12",
        "@esbuild/win32-arm64": "0.25.12",
        "@esbuild/win32-ia32": "0.25.12",
        "@esbuild/win32-x64": "0.25.12"
      }
    },
    "node_modules/fdir": {
      "version": "6.5.0",
      "resolved": "https://registry.npmjs.org/fdir/-/fdir-6.5.0.tgz",
      "integrity": "sha512-tIbYtZbucOs0BRGqPJkshJUYdL+SDH7dVM8gjy+ERp3WAUjLEFJE+02kanyHtwjWOnwrKYBiwAmM0p4kLJAnXg==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12.0.0"
      },
      "peerDependencies": {
        "picomatch": "^3 || ^4"
      },
      "peerDependenciesMeta": {
        "picomatch": {
          "optional": true
        }
      }
    },
    "node_modules/fsevents": {
      "version": "2.3.3",
      "resolved": "https://registry.npmjs.org/fsevents/-/fsevents-2.3.3.tgz",
      "integrity": "sha512-5xoDfX+fL7faATnagmWPpbFtwh/R77WmMMqqHGS65C3vvB0YHrgF+B1YmZ3441tMj5n63k0212XNoJwzlhffQw==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": "^8.16.0 || ^10.6.0 || >=11.0.0"
      }
    },
    "node_modules/nanoid": {
      "version": "3.3.20",
      "resolved": "https://registry.npmjs.org/nanoid/-/nanoid-3.3.20.tgz",
      "integrity": "sha512-uKdg2G3GNCKQn9byYOpxbGqrT2fGO5KRt5J/8b3pok8rT6qxGWF6hxMyJiEYtAf+FVyYuD9hRaDqX5uPFYJ4ZQ==",
      "dev": true,
      "funding": [
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "bin": {
        "nanoid": "bin/nanoid.cjs"
      },
      "engines": {
        "node": "^10 || ^12 || ^13.7 || ^14 || >=15.0.1"
      }
    },
    "node_modules/picocolors": {
      "version": "1.1.1",
      "resolved": "https://registry.npmjs.org/picocolors/-/picocolors-1.1.1.tgz",
      "integrity": "sha512-xceH2snhtb5M9liqDsmEw56le376mTZkEX/jEb/RxNFyegNul7eNslCXP9FDj/Lcu0X8KEyMceP2ntpaHrDEVA==",
      "dev": true,
      "license": "ISC"
    },
    "node_modules/picomatch": {
      "version": "4.0.7",
      "resolved": "https://registry.npmjs.org/picomatch/-/picomatch-4.0.7.tgz",
      "integrity": "sha512-qcJu88Q2IWqJsDD529JKMdwGm/dvInW4HvQnRwiH9JtihJvzGOscDtHE3x1pBKeUOTysQ8kVmLnJ2kJu7yhcGA==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12"
      },
      "funding": {
        "url": "https://github.com/sponsors/jonschlinkert"
      }
    },
    "node_modules/playwright": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright/-/playwright-1.65.1.tgz",
      "integrity": "sha512-vJ1FuoOrNwOKHUIVEvSt3jT1L+wjjDpwhwIstKtfvTh8XIG4FG4bIFuvNdMxi81LGfAhUgUZleVFaOLY4RIUUw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright-core": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/playwright-core": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright-core/-/playwright-core-1.65.1.tgz",
      "integrity": "sha512-hqPpz7blSMPxWVdoeE1yiBSzXsKiVOd2k+kjCvmUywD2GPO2Dd9HfcWnq9NN0GHbNZDFgZ9JfBFr+X5/BLo0qw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "playwright-core": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/postcss": {
      "version": "8.5.34",
      "resolved": "https://registry.npmjs.org/postcss/-/postcss-8.5.34.tgz",
      "integrity": "sha512-P1Qzj0XXZjMda74C7qiVnBG90UKNbyNUAOeQRBW8X63RsIMV57gevRqjnkELdwtZ/S2/uQFksJhmwuN8xShLPw==",
      "dev": true,
      "funding": [
        {
          "type": "opencollective",
          "url": "https://opencollective.com/postcss/"
        },
        {
          "type": "tidelift",
          "url": "https://tidelift.com/funding/github/npm/postcss"
        },
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "dependencies": {
        "nanoid": "^3.3.20",
        "picocolors": "^1.1.1",
        "source-map-js": "^1.2.4"
      },
      "engines": {
        "node": "^10 || ^12 || >=14"
      }
    },
    "node_modules/rollup": {
      "version": "4.70.2",
      "resolved": "https://registry.npmjs.org/rollup/-/rollup-4.70.2.tgz",
      "integrity": "sha512-6+idIKZmqEkR8ELcsr4nQJ9oGkfEaBGPaEsw3GsFup8xJU70JVPaC0g8gFjyOmF202cpa0EtcuYN8azhxNizVA==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "@types/estree": "^1.0.11"
      },
      "bin": {
        "rollup": "dist/bin/rollup"
      },
      "engines": {
        "node": ">=18.0.0",
        "npm": ">=8.0.0"
      },
      "optionalDependencies": {
        "@rollup/rollup-android-arm-eabi": "4.70.2",
        "@rollup/rollup-android-arm64": "4.70.2",
        "@rollup/rollup-android-x64": "4.70.2",
        "@rollup/rollup-darwin-arm64": "4.70.2",
        "@rollup/rollup-darwin-x64": "4.70.2",
        "@rollup/rollup-freebsd-arm64": "4.70.2",
        "@rollup/rollup-freebsd-x64": "4.70.2",
        "@rollup/rollup-linux-arm-gnueabihf": "4.70.2",
        "@rollup/rollup-linux-arm-musleabihf": "4.70.2",
        "@rollup/rollup-linux-arm64-gnu": "4.70.2",
        "@rollup/rollup-linux-arm64-musl": "4.70.2",
        "@rollup/rollup-linux-loong64-gnu": "4.70.2",
        "@rollup/rollup-linux-loong64-musl": "4.70.2",
        "@rollup/rollup-linux-ppc64-gnu": "4.70.2",
        "@rollup/rollup-linux-ppc64-musl": "4.70.2",
        "@rollup/rollup-linux-riscv64-gnu": "4.70.2",
        "@rollup/rollup-linux-riscv64-musl": "4.70.2",
        "@rollup/rollup-linux-s390x-gnu": "4.70.2",
        "@rollup/rollup-linux-x64-gnu": "4.70.2",
        "@rollup/rollup-linux-x64-musl": "4.70.2",
        "@rollup/rollup-openbsd-x64": "4.70.2",
        "@rollup/rollup-openharmony-arm64": "4.70.2",
        "@rollup/rollup-win32-arm64-msvc": "4.70.2",
        "@rollup/rollup-win32-ia32-msvc": "4.70.2",
        "@rollup/rollup-win32-x64-gnu": "4.70.2",
        "@rollup/rollup-win32-x64-msvc": "4.70.2",
        "fsevents": "~2.3.2"
      }
    },
    "node_modules/source-map-js": {
      "version": "1.3.0",
      "resolved": "https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz",
      "integrity": "sha512-pdUVfIWcK0kCgK831ibqkZDcL7I9zljjOu0TQFnA+fiQ6y1CYqYB7RkTOHHO45FGMg5P/Mvk/+4ToQ7gAYAL5Q==",
      "dev": true,
      "license": "BSD-3-Clause",
      "engines": {
        "node": ">=6.0.0"
      }
    },
    "node_modules/tinyglobby": {
      "version": "0.2.17",
      "resolved": "https://registry.npmjs.org/tinyglobby/-/tinyglobby-0.2.17.tgz",
      "integrity": "sha512-wXR/dYpcqKmfWpEdZjiKJOwCNFndD0DMnrW/cYjVGttEkBfVgcLFHoNrlj47mjOVic9yyNu65alsgF4NQyTa2g==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fdir": "^6.5.0",
        "picomatch": "^4.0.4"
      },
      "engines": {
        "node": ">=12.0.0"
      },
      "funding": {
        "url": "https://github.com/sponsors/SuperchupuDev"
      }
    },
    "node_modules/typescript": {
      "version": "5.9.3",
      "resolved": "https://registry.npmjs.org/typescript/-/typescript-5.9.3.tgz",
      "integrity": "sha512-jl1vZzPDinLr9eUt3J/t7V6FgNEw9QjvBPdysz9KfQDD41fQrC2Y4vKQdiaUpFT4bXlb1RHhLpp8wtm6M5TgSw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "tsc": "bin/tsc",
        "tsserver": "bin/tsserver"
      },
      "engines": {
        "node": ">=14.17"
      }
    },
    "node_modules/vite": {
      "version": "6.4.6",
      "resolved": "https://registry.npmjs.org/vite/-/vite-6.4.6.tgz",
      "integrity": "sha512-RtsraAwEG68idOA6iUOoIpOlcSKROnf815aIq9qHTSrDNpLoBrBa12suyfcEd8qn0xwOVQI1Yhm1GbmTjF600A==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "esbuild": "^0.25.0",
        "fdir": "^6.4.4",
        "picomatch": "^4.0.2",
        "postcss": "^8.5.3",
        "rollup": "^4.34.9",
        "tinyglobby": "^0.2.13"
      },
      "bin": {
        "vite": "bin/vite.js"
      },
      "engines": {
        "node": "^18.0.0 || ^20.0.0 || >=22.0.0"
      },
      "funding": {
        "url": "https://github.com/vitejs/vite?sponsor=1"
      },
      "optionalDependencies": {
        "fsevents": "~2.3.3"
      },
      "peerDependencies": {
        "@types/node": "^18.0.0 || ^20.0.0 || >=22.0.0",
        "jiti": ">=1.21.0",
        "less": "*",
        "lightningcss": "^1.21.0",
        "sass": "*",
        "sass-embedded": "*",
        "stylus": "*",
        "sugarss": "*",
        "terser": "^5.16.0",
        "tsx": "^4.8.1",
        "yaml": "^2.4.2"
      },
      "peerDependenciesMeta": {
        "@types/node": {
          "optional": true
        },
        "jiti": {
          "optional": true
        },
        "less": {
          "optional": true
        },
        "lightningcss": {
          "optional": true
        },
        "sass": {
          "optional": true
        },
        "sass-embedded": {
          "optional": true
        },
        "stylus": {
          "optional": true
        },
        "sugarss": {
          "optional": true
        },
        "terser": {
          "optional": true
        },
        "tsx": {
          "optional": true
        },
        "yaml": {
          "optional": true
        }
      }
    }
  }
}
```

## File: `package.json`
SHA-256: `36f55cac746aacaa007e44e8f01f87f43b56120cba5aa6cea9dad3169ef75125`

```json
{
  "name": "motion-one-slot-race",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22.0.0" },
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "lint": "tsc --noEmit",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "test": "playwright test",
    "capture": "playwright test --update-snapshots=all"
  },
  "devDependencies": {
    "@playwright/test": "1.65.1",
    "typescript": "5.9.3",
    "vite": "6.4.6"
  }
}
```

## File: `playwright.config.mjs`
SHA-256: `eba73e035d27e100de6c75cd5b23868ca953370126141f60f785c8ad59227633`

```javascript
import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;
const browserName = process.env.BROWSER ?? 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(browserName)) {
  throw new Error('BROWSER must be chromium, firefox, or webkit.');
}

export default defineConfig({
  testDir: './tests',
  snapshotDir: './reference',
  snapshotPathTemplate: '{snapshotDir}/{arg}{ext}',
  timeout: 75_000,
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: 'line',
  use: { baseURL, browserName, colorScheme: 'dark', locale: 'en-US', deviceScaleFactor: 1 },
  webServer: { command: `npm run preview -- --port ${port}`, url: baseURL, reuseExistingServer: false },
});
```

## File: `src/main.ts`
SHA-256: `8d314b2cc5a133dd8d6c503d5fa186625f57ea3eec2624d11ff85ad430338b92`

```typescript
import './style.css';
import { Sim, type Id, type Mode, type Req } from './sim';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const page = $<HTMLElement>('.page');
const rig = $<HTMLElement>('.rig');
const spot = $<HTMLElement>('.spot');
const server = $<HTMLElement>('#server');
const coreEl = $<HTMLElement>('#server .core');
const srvSub = $<HTMLElement>('#srv-sub');
const logEl = $<HTMLOListElement>('#log');
const raceBtn = $<HTMLButtonElement>('#race');
const resetBtn = $<HTMLButtonElement>('#reset');
const modeInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="mode"]'));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

type State = 'idle' | 'pending' | 'checking' | 'won' | 'conflict';

const copy: Record<State, { button: string; sub: string; status: string }> = {
  idle: { button: 'Book this slot', sub: '1 slot left', status: 'Nothing sent yet.' },
  pending: { button: 'Booked', sub: 'Booking…', status: 'Shown as booked here. Waiting for the server…' },
  checking: { button: 'Checking…', sub: 'Booking…', status: 'Asking the server…' },
  won: { button: 'Booked', sub: 'Yours', status: 'Confirmed by the server. The slot is yours.' },
  conflict: { button: 'Taken', sub: 'Taken', status: '' },
};

interface Lane {
  id: Id;
  card: HTMLElement;
  book: HTMLButtonElement;
  status: HTMLElement;
  sub: HTMLElement;
  lat: HTMLInputElement;
  out: HTMLOutputElement;
  wire: SVGLineElement;
  pk: SVGGElement;
  trail: SVGLineElement;
  glow: SVGCircleElement;
  core: SVGCircleElement;
  req: Req | null;
}

function makeLane(id: Id): Lane {
  const card = $<HTMLElement>(`#browser-${id}`);
  const pk = $<SVGGElement>(`#pk-${id}`);
  return {
    id,
    card,
    book: $<HTMLButtonElement>(`[data-book="${id}"]`),
    status: card.querySelector<HTMLElement>('.status')!,
    sub: card.querySelector<HTMLElement>('.slot-sub')!,
    lat: $<HTMLInputElement>(`#lat-${id}`),
    out: $<HTMLOutputElement>(`#out-${id}`),
    wire: $<SVGLineElement>(`#wire-${id}`),
    pk,
    trail: pk.querySelector<SVGLineElement>('.trail')!,
    glow: pk.querySelector<SVGCircleElement>('.pk-glow')!,
    core: pk.querySelector<SVGCircleElement>('.pk-core')!,
    req: null,
  };
}

const lanes = [makeLane('a'), makeLane('b')];

let sim = new Sim();
const origin = performance.now();
let clock = 0;
let mode: Mode = 'optimistic';
let logCount = 0;

function put(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

function attr(el: Element, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function stateOf(lane: Lane): State {
  const req = lane.req;
  if (!req) return 'idle';
  if (req.tDeliver >= 0 && sim.now >= req.tDeliver) return req.outcome === 'ok' ? 'won' : 'conflict';
  return req.mode === 'optimistic' ? 'pending' : 'checking';
}

function conflictCopy(req: Req | null) {
  return req?.mode === 'optimistic'
    ? 'Taken. We rolled your booking back.'
    : 'Taken. Someone got there first, so nothing changed here.';
}

function render() {
  let conflict = false;
  let open = false;
  for (const lane of lanes) {
    const state = stateOf(lane);
    const c = copy[state];
    attr(lane.card, 'data-state', state);
    put(lane.book, c.button);
    attr(lane.book, 'aria-disabled', lane.req ? 'true' : 'false');
    put(lane.sub, c.sub);
    put(lane.status, state === 'conflict' ? conflictCopy(lane.req) : c.status);
    if (state === 'conflict') conflict = true;
    if (lane.req && state !== 'won' && state !== 'conflict') open = true;
  }

  const holder = sim.holder;
  const busy = sim.reqs.some(r => r.tDeliver < 0 || sim.now < r.tDeliver);
  const serverState = holder ? 'lock' : sim.winner ? 'done' : busy ? 'busy' : 'idle';
  attr(server, 'data-state', serverState);
  put(srvSub, holder ? `locked · ${holder.client.toUpperCase()}`
    : sim.winner ? `held · ${sim.winner.toUpperCase()}`
    : 'free');

  attr(page, 'data-winner', sim.winner ?? 'none');
  attr(page, 'data-conflict', conflict ? 'true' : 'false');
  attr(page, 'data-race', sim.reqs.length === 0 ? 'idle' : open ? 'racing' : 'settled');

  if (sim.log.length !== logCount) {
    logCount = sim.log.length;
    logEl.replaceChildren(...sim.log.slice(-4).map(entry => {
      const li = document.createElement('li');
      li.textContent = `+${Math.round(entry.at)}ms  ${entry.text}`;
      return li;
    }));
  }
}

interface Box { x: number; y: number; hw: number; hh: number }
interface Point { x: number; y: number }

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  const base = rig.getBoundingClientRect();
  return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, hw: r.width / 2, hh: r.height / 2 };
}

function exit(box: Box, tx: number, ty: number): Point {
  const dx = tx - box.x;
  const dy = ty - box.y;
  const s = Math.min(dx ? box.hw / Math.abs(dx) : Infinity, dy ? box.hh / Math.abs(dy) : Infinity);
  return { x: box.x + dx * s, y: box.y + dy * s };
}

function setLine(line: SVGLineElement, from: Point, to: Point) {
  line.setAttribute('x1', from.x.toFixed(1));
  line.setAttribute('y1', from.y.toFixed(1));
  line.setAttribute('x2', to.x.toFixed(1));
  line.setAttribute('y2', to.y.toFixed(1));
}

function drawNetwork(now: number) {
  const core = boxOf(coreEl);
  for (const lane of lanes) {
    const laneBox = boxOf(lane.card);
    const a = exit(laneBox, core.x, core.y);
    const b = exit(core, laneBox.x, laneBox.y);
    setLine(lane.wire, a, b);

    let kind = 'none';
    let from = a;
    let to = b;
    let p = 0;
    const req = lane.req;
    if (req && !reduce) {
      if (now < req.tArrive) {
        kind = 'out';
        p = clamp((now - req.tSend) / req.latency);
      } else if (req.tReply >= 0 && now >= req.tReply && now < req.tDeliver) {
        kind = req.outcome === 'ok' ? 'ok' : 'no';
        from = b;
        to = a;
        p = clamp((now - req.tReply) / req.latency);
      }
    }

    attr(lane.pk, 'data-kind', kind);
    if (kind === 'none') continue;
    const head = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p };
    const q = Math.max(0, p - 0.22);
    const tail = { x: from.x + (to.x - from.x) * q, y: from.y + (to.y - from.y) * q };
    setLine(lane.trail, tail, head);
    for (const dot of [lane.glow, lane.core]) {
      dot.setAttribute('cx', head.x.toFixed(1));
      dot.setAttribute('cy', head.y.toFixed(1));
    }
  }
}

function send(lane: Lane) {
  if (lane.req) return;
  clock = Math.max(clock, performance.now() - origin);
  sim.advance(clock);
  lane.req = sim.send(lane.id, Number(lane.lat.value), mode);
}

function settle() {
  if (reduce) {
    sim.drain();
    clock = Math.max(clock, sim.now);
  }
  render();
}

function reset() {
  sim = new Sim();
  clock = performance.now() - origin;
  logCount = 0;
  logEl.replaceChildren();
  for (const lane of lanes) lane.req = null;
  render();
}

lanes.forEach(lane => {
  lane.book.addEventListener('click', () => { send(lane); settle(); });
  lane.lat.addEventListener('input', () => {
    lane.out.textContent = `${lane.lat.value} ms`;
    page.setAttribute(`data-latency-${lane.id}`, lane.lat.value);
  });
});

raceBtn.addEventListener('click', () => { lanes.forEach(send); settle(); });
resetBtn.addEventListener('click', reset);
modeInputs.forEach(input => input.addEventListener('change', () => {
  mode = input.value === 'server' ? 'server' : 'optimistic';
  page.setAttribute('data-mode', mode);
}));

let pointerX = 0.5;
let pointerY = 0.35;
let spotX = 0.5;
let spotY = 0.35;
addEventListener('pointermove', event => {
  pointerX = event.clientX / innerWidth;
  pointerY = event.clientY / innerHeight;
});

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  clock = performance.now() - origin;
  sim.advance(clock);
  render();
  drawNetwork(sim.now);
  if (!reduce) {
    const k = 1 - Math.exp(-dt * 3);
    spotX += (pointerX - spotX) * k;
    spotY += (pointerY - spotY) * k;
    spot.style.setProperty('--sx', `${(spotX * 100).toFixed(2)}%`);
    spot.style.setProperty('--sy', `${(spotY * 100).toFixed(2)}%`);
  }
  requestAnimationFrame(frame);
}

render();
requestAnimationFrame(frame);
setTimeout(() => { page.dataset.phase = 'ready'; }, reduce ? 0 : 350);
```

## File: `src/sim.ts`
SHA-256: `be79ac12f5310666633da217f1949974cba796d6a79dfc48f39b4849c379ab2e`

```typescript
export type Id = 'a' | 'b';
export type Mode = 'optimistic' | 'server';
export type Outcome = 'ok' | 'conflict';

export interface Req {
  id: number;
  client: Id;
  mode: Mode;
  latency: number;
  tSend: number;
  tArrive: number;
  tReply: number;
  tDeliver: number;
  outcome: Outcome | null;
}

export const LOCK_MS = 450;

interface Task {
  t: number;
  seq: number;
  run: () => void;
}

export class Sim {
  now = 0;
  winner: Id | null = null;
  holder: Req | null = null;
  reqs: Req[] = [];
  log: { text: string; at: number }[] = [];
  private origin = -1;
  private waiting: Req[] = [];
  private tasks: Task[] = [];
  private seq = 0;

  send(client: Id, latency: number, mode: Mode): Req {
    if (this.origin < 0) this.origin = this.now;
    const req: Req = {
      id: this.reqs.length + 1, client, mode, latency,
      tSend: this.now, tArrive: this.now + latency, tReply: -1, tDeliver: -1, outcome: null,
    };
    this.reqs.push(req);
    this.at(req.tArrive, () => this.arrive(req));
    return req;
  }

  advance(to: number) {
    while (this.tasks.length && this.tasks[0].t <= to) this.step();
    this.now = Math.max(this.now, to);
  }

  drain() {
    while (this.tasks.length) this.step();
  }

  private step() {
    const task = this.tasks.shift()!;
    this.now = Math.max(this.now, task.t);
    task.run();
  }

  private at(t: number, run: () => void) {
    this.tasks.push({ t, seq: this.seq++, run });
    this.tasks.sort((p, q) => p.t - q.t || p.seq - q.seq);
  }

  private stamp(text: string) {
    this.log.push({ text, at: this.now - Math.max(this.origin, 0) });
  }

  private arrive(req: Req) {
    const who = req.client.toUpperCase();
    this.stamp(`${who} → POST /book`);
    if (this.winner) {
      this.reply(req, 'conflict');
      return;
    }
    if (this.holder) {
      this.waiting.push(req);
      this.stamp(`${who} waits on lock`);
      return;
    }
    this.holder = req;
    this.stamp(`LOCK · ${who}`);
    this.at(this.now + LOCK_MS, () => this.commit(req));
  }

  private commit(req: Req) {
    this.holder = null;
    this.winner = req.client;
    this.stamp(`COMMIT · ${req.client.toUpperCase()}`);
    this.reply(req, 'ok');
    for (const other of this.waiting.splice(0)) this.reply(other, 'conflict');
  }

  private reply(req: Req, outcome: Outcome) {
    req.outcome = outcome;
    req.tReply = this.now;
    req.tDeliver = this.now + req.latency;
    this.stamp(`${outcome === 'ok' ? '200' : '409'} → ${req.client.toUpperCase()}`);
  }
}
```

## File: `src/style.css`
SHA-256: `a262ddd16b62960a3eac22f579a23b2ba1764159a5e61825744518757b5a3393`

```css
:root {
  --ink: #0b0920;
  --deep: #150f3d;
  --text: #f3efff;
  --muted: #aaa4d6;
  --violet: #8f6bff;
  --violet-soft: #b9a6ff;
  --blue: #4c92ff;
  --blue-soft: #7fb5ff;
  --cream: #f7ecd4;
  --coral: #ff9a8a;
  --glass: #ffffff12;
  --glass-strong: #ffffff1c;
  --line: #ffffff26;
  --sans: ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Nunito", "Quicksand", "Varela Round", "Ubuntu", system-ui, sans-serif;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --pad: clamp(20px, 4vw, 64px);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--ink); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; }
button, input { font: inherit; color: inherit; }
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--text);
  background:
    radial-gradient(70% 60% at 88% 100%, #1f4fd877 0%, transparent 70%),
    radial-gradient(60% 55% at 6% 8%, #5a36d066 0%, transparent 70%),
    linear-gradient(180deg, #1a1050 0%, #120b3a 55%, var(--ink) 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.07; mix-blend-mode: screen; z-index: 6;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -0.5'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
.spot {
  --sx: 50%; --sy: 35%;
  position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(420px 420px at var(--sx) var(--sy), #8f6bff2e, transparent 70%);
}

.logo, .role {
  position: absolute; margin: 0; z-index: 4;
  opacity: 0; translate: 0 8px; transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo, .page[data-phase="ready"] .role { opacity: 1; translate: 0 0; }
.logo {
  top: 20px; left: var(--pad); color: inherit; text-decoration: none;
  font-weight: 800; font-size: 18px; letter-spacing: -0.02em; border-radius: 6px;
}
.logo::before {
  content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 9px; border-radius: 50%;
  background: linear-gradient(135deg, var(--violet), var(--blue)); box-shadow: 0 0 0 3px #8f6bff33;
}
.role {
  top: 23px; right: var(--pad); font: 12px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted);
}
a:focus-visible, button:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }

.content {
  position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column;
  padding: 72px var(--pad) 0; pointer-events: none;
}
.content > * { pointer-events: auto; }

.title {
  flex: none; opacity: 0; translate: 0 10px; transition: opacity 0.9s var(--ease) 0.1s, translate 0.9s var(--ease) 0.1s;
}
.page[data-phase="ready"] .title { opacity: 1; translate: 0 0; }
h1 {
  margin: 0; font-size: clamp(34px, 4.8vw, 70px); line-height: 1; letter-spacing: -0.04em; font-weight: 800;
  color: var(--text);
}
.accent {
  background: linear-gradient(95deg, var(--violet-soft) 0%, var(--blue-soft) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.tagline { margin: 12px 0 0; font-size: clamp(15px, 1.3vw, 19px); color: var(--muted); letter-spacing: -0.005em; }

.stage { flex: 1; min-height: 0; display: grid; place-items: center; padding: 8px 0; }
.rig {
  --col: clamp(110px, 15vw, 210px);
  position: relative; width: 100%; max-width: 1100px;
  display: grid; grid-template-columns: minmax(0, 1fr) var(--col) minmax(0, 1fr); align-items: center; column-gap: clamp(8px, 2vw, 36px);
}
.wires { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: 0; }
.wire {
  stroke: #b9a6ff; stroke-opacity: 0.45; stroke-width: 1.5; stroke-linecap: round; stroke-dasharray: 2 8;
  opacity: 0; transition: opacity 1.2s var(--ease) 0.6s;
  animation: dash 1.6s linear infinite;
}
.page[data-phase="ready"] .wire { opacity: 1; }
@keyframes dash { to { stroke-dashoffset: -20; } }

.pk .trail { stroke-width: 3; stroke-linecap: round; }
.pk-glow { opacity: 0.35; }
.pk[data-kind="none"] { display: none; }
.pk[data-kind="out"] { color: var(--violet-soft); }
#pk-b[data-kind="out"] { color: var(--blue-soft); }
.pk[data-kind="ok"] { color: var(--cream); }
.pk[data-kind="no"] { color: var(--coral); }
.pk .trail { stroke: currentColor; stroke-opacity: 0.55; }
.pk-glow, .pk-core { fill: currentColor; }

.browser, .server { position: relative; z-index: 1; }
.browser {
  --tint: var(--violet);
  border-radius: 20px; background: linear-gradient(160deg, #ffffff1f, #ffffff0a);
  border: 1px solid var(--line); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 30px 80px -40px #000a, inset 0 1px 0 #ffffff26;
  overflow: hidden; max-width: 380px; width: 100%;
  --dx: 0px; --dy: 0px;
  translate: var(--dx) var(--dy);
  opacity: 0; transition: opacity 0.9s var(--ease) 0.15s, translate 1s var(--ease) 0.15s, border-color 0.5s var(--ease), box-shadow 0.6s var(--ease), filter 0.5s var(--ease);
}
#browser-a { justify-self: end; --dx: -40px; }
#browser-b { --tint: var(--blue); justify-self: start; --dx: 40px; }
.page[data-phase="ready"] .browser { opacity: 1; translate: 0 0; }

.chrome { display: flex; align-items: center; gap: 10px; padding: 11px 14px; background: #ffffff0d; border-bottom: 1px solid #ffffff14; }
.dots { display: inline-flex; gap: 5px; }
.dots i { width: 8px; height: 8px; border-radius: 50%; background: #ffffff33; }
.url {
  flex: 1; min-width: 0; padding: 4px 10px; border-radius: 999px; background: #0b092044; color: var(--muted);
  font: 11px var(--mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.who {
  width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%; font-weight: 800; font-size: 12px;
  color: #0b0920; background: var(--tint);
}

.view { padding: 16px 18px 6px; display: grid; gap: 12px; }
.eyebrow { margin: 0; font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.slot { display: flex; align-items: center; gap: 14px; }
.mark { position: relative; flex: none; width: 46px; height: 46px; }
.mark svg { width: 100%; height: 100%; overflow: visible; }
.mark::after {
  content: ""; position: absolute; inset: 3px; border-radius: 50%; border: 1.5px solid var(--cream); opacity: 0; pointer-events: none;
}
.m-ring { fill: #ffffff08; stroke: var(--tint); stroke-width: 2; transition: stroke 0.4s var(--ease); transform-box: fill-box; transform-origin: center; }
.m-dot { fill: var(--tint); opacity: 0.9; transition: opacity 0.3s; }
.m-check, .m-bang { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
.m-check { stroke: var(--cream); stroke-dasharray: 1; stroke-dashoffset: 1; }
.m-bang { stroke: var(--coral); }
.slot-text { display: grid; gap: 2px; }
.slot-title { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; }
.slot-sub { font-size: 13px; color: var(--muted); }

.book {
  all: unset; box-sizing: border-box; display: block; text-align: center; cursor: pointer; padding: 12px 16px; border-radius: 14px;
  font-weight: 800; font-size: 15px; letter-spacing: -0.01em; color: #0b0920;
  background: linear-gradient(135deg, var(--violet-soft), var(--blue-soft));
  box-shadow: 0 10px 24px -12px var(--tint), inset 0 1px 0 #ffffff66;
  transition: transform 0.35s var(--ease), box-shadow 0.35s var(--ease), background 0.4s var(--ease), color 0.4s var(--ease);
}
.book:hover { transform: translateY(-1px); box-shadow: 0 14px 30px -12px var(--tint), inset 0 1px 0 #ffffff66; }
.book:active { transform: translateY(1px); }
.book:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
.book[aria-disabled="true"] { cursor: default; transform: none; }
.status { margin: 0; min-height: 2.7em; font-size: 12.5px; line-height: 1.35; color: var(--muted); }

.lat { padding: 8px 18px 16px; border-top: 1px solid #ffffff10; margin-top: 4px; }
.lat label { display: flex; justify-content: space-between; align-items: baseline; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.lat output { color: var(--text); letter-spacing: 0; font-size: 12px; }
input[type="range"] {
  appearance: none; -webkit-appearance: none; display: block; width: 100%; height: 22px; margin: 4px 0 0; background: transparent; cursor: pointer;
}
input[type="range"]::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: #ffffff26; }
input[type="range"]::-moz-range-track { height: 4px; border-radius: 2px; background: #ffffff26; }
input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -7px; border-radius: 50%; background: var(--cream); border: 0; box-shadow: 0 0 0 4px #f7ecd41f; }
input[type="range"]::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: var(--cream); border: 0; box-shadow: 0 0 0 4px #f7ecd41f; }
input[type="range"]:focus-visible { outline: 2px solid var(--cream); outline-offset: 2px; border-radius: 6px; }

/* browser states */
.browser[data-state="pending"] .m-dot, .browser[data-state="checking"] .m-dot { opacity: 0; }
.browser[data-state="pending"] .m-check { opacity: 0.8; stroke: var(--violet-soft); stroke-dashoffset: 0; transition: stroke-dashoffset 0.5s var(--ease); }
.browser[data-state="pending"] .m-ring { stroke-dasharray: 5 5; animation: spin 6s linear infinite; }
.browser[data-state="pending"] .book { background: linear-gradient(135deg, #ffffff30, #ffffff18); color: var(--text); box-shadow: inset 0 0 0 1px #ffffff40; }
.browser[data-state="checking"] .m-dot { opacity: 0; }
.browser[data-state="checking"] .m-ring { stroke-dasharray: 26 80; animation: spin 0.9s linear infinite; }
.browser[data-state="checking"] .book { background: #ffffff1a; color: var(--muted); box-shadow: inset 0 0 0 1px #ffffff2e; }

.browser[data-state="won"] {
  border-color: #f7ecd477; box-shadow: 0 30px 90px -36px #f7ecd488, 0 0 0 1px #f7ecd426, inset 0 1px 0 #ffffff33;
  animation: lift 1.1s var(--ease) both;
}
.browser[data-state="won"] .m-ring { stroke: var(--cream); fill: #f7ecd41a; }
.browser[data-state="won"] .m-dot { opacity: 0; }
.browser[data-state="won"] .m-check { opacity: 1; stroke-dashoffset: 0; transition: stroke-dashoffset 0.6s var(--ease) 0.1s; }
.browser[data-state="won"] .mark::after { animation: ripple 1.4s var(--ease) 0.1s 2 both; }
.browser[data-state="won"] .book { background: var(--cream); color: #0b0920; box-shadow: 0 10px 30px -10px #f7ecd488; }
.browser[data-state="won"] .status { color: var(--cream); }
.browser[data-state="won"] .slot-sub { color: var(--cream); }

.browser[data-state="conflict"] { border-color: #ff9a8a55; filter: saturate(0.82); animation: shake 0.5s var(--ease) both; }
.browser[data-state="conflict"] .m-ring { stroke: var(--coral); fill: #ff9a8a14; }
.browser[data-state="conflict"] .m-dot { opacity: 0; }
.browser[data-state="conflict"] .m-bang { opacity: 1; }
.browser[data-state="conflict"] .book { background: #ffffff14; color: var(--muted); box-shadow: inset 0 0 0 1px #ff9a8a44; }
.browser[data-state="conflict"] .status { color: #ffd2c9; }
.browser[data-state="conflict"] .status::before {
  content: "409 Conflict"; display: inline-block; margin-right: 8px; padding: 2px 7px; border-radius: 6px;
  background: #ff9a8a2e; color: var(--coral); font: 700 10.5px var(--mono); letter-spacing: 0.06em; text-transform: uppercase;
}
.browser[data-state="conflict"] .slot-sub { color: var(--coral); }

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes ripple { 0% { transform: scale(0.8); opacity: 0.8; } 100% { transform: scale(2.3); opacity: 0; } }
@keyframes lift { 0% { transform: translateY(0); } 35% { transform: translateY(-6px); } 100% { transform: translateY(0); } }
@keyframes shake { 0% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(2px); } 100% { transform: translateX(0); } }

/* server */
.server {
  display: grid; justify-items: center; gap: 4px; text-align: center; min-width: 0;
  opacity: 0; scale: 0.85; transition: opacity 0.9s var(--ease) 0.4s, scale 1s var(--ease) 0.4s;
}
.page[data-phase="ready"] .server { opacity: 1; scale: 1; }
.core { width: clamp(84px, 9vw, 120px); aspect-ratio: 1; filter: drop-shadow(0 0 24px #4c92ff44); transition: filter 0.6s var(--ease); }
.core svg { width: 100%; height: 100%; overflow: visible; }
.ring-base { fill: none; stroke: #ffffff26; stroke-width: 2; transition: stroke 0.5s var(--ease); }
.ring-spin {
  fill: none; stroke: var(--blue-soft); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 60 280; opacity: 0.35;
  transform-box: fill-box; transform-origin: center; animation: spin 9s linear infinite;
}
.disc { fill: url(#disc-grad); stroke: #ffffff22; stroke-width: 1; }
.shackle { fill: none; stroke: #cfc4ff; stroke-width: 6; stroke-linecap: round; transition: translate 0.5s var(--ease), stroke 0.5s var(--ease); translate: 14px -8px; }
.body { fill: #cfc4ff; transition: fill 0.5s var(--ease); }
.key { fill: #1a1250; }
.key-stem { stroke: #1a1250; stroke-width: 3; stroke-linecap: round; }
.srv-title { margin: 6px 0 0; font-weight: 800; font-size: 15px; letter-spacing: -0.01em; }
.srv-sub { margin: 0; font: 11px var(--mono); color: var(--muted); letter-spacing: 0.02em; }
.log {
  list-style: none; margin: 8px 0 0; padding: 0; width: 100%; min-height: 4.8em; text-align: left;
  font: 10.5px/1.2 var(--mono); color: #cfc8f5;
}
.log li { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 1.5px 0; animation: rise 0.5s var(--ease) both; opacity: 0.8; }
.log li:last-child { opacity: 1; color: var(--cream); }

.server[data-state="busy"] .ring-spin { opacity: 1; animation-duration: 1.4s; }
.server[data-state="busy"] .core { filter: drop-shadow(0 0 28px #4c92ff88); }
.server[data-state="lock"] .shackle, .server[data-state="done"] .shackle { translate: 0 0; stroke: var(--cream); }
.server[data-state="lock"] .body, .server[data-state="done"] .body { fill: var(--cream); }
.server[data-state="lock"] .ring-spin { stroke: var(--cream); opacity: 1; animation-duration: 0.8s; }
.server[data-state="lock"] .core { filter: drop-shadow(0 0 30px #f7ecd488); }
.server[data-state="done"] .ring-base { stroke: #f7ecd466; }
.server[data-state="done"] .ring-spin { opacity: 0; }
.server[data-state="done"] .core { filter: drop-shadow(0 0 22px #f7ecd44d); }

/* controls */
.controls {
  flex: none; align-self: center; display: flex; align-items: center; gap: 12px; margin-bottom: 14px; padding: 8px;
  border-radius: 999px; background: #ffffff14; border: 1px solid var(--line); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 20px 50px -30px #000; opacity: 0; translate: 0 10px; transition: opacity 0.9s var(--ease) 0.6s, translate 0.9s var(--ease) 0.6s;
}
.page[data-phase="ready"] .controls { opacity: 1; translate: 0 0; }
.go, .reset {
  all: unset; box-sizing: border-box; cursor: pointer; border-radius: 999px; font-weight: 800; font-size: 14px; letter-spacing: -0.005em; text-align: center;
  transition: transform 0.35s var(--ease), box-shadow 0.35s var(--ease), background 0.3s;
}
.go { padding: 11px 22px; color: #0b0920; background: linear-gradient(135deg, var(--cream), #ffe3b3); box-shadow: 0 10px 24px -10px #f7ecd488; }
.go:hover { transform: translateY(-1px); }
.go:active, .reset:active { transform: translateY(1px); }
.reset { padding: 11px 18px; color: var(--text); box-shadow: inset 0 0 0 1px var(--line); }
.reset:hover { background: #ffffff14; }
.go:focus-visible, .reset:focus-visible { outline: 2px solid var(--cream); outline-offset: 3px; }
.mode { display: inline-flex; margin: 0; padding: 3px; border: 0; min-width: 0; border-radius: 999px; background: #0b092055; box-shadow: inset 0 0 0 1px #ffffff14; }
.mode label { position: relative; display: block; cursor: pointer; }
.mode input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.mode span { display: block; padding: 8px 14px; border-radius: 999px; font-weight: 700; font-size: 13px; color: var(--muted); white-space: nowrap; transition: background 0.35s var(--ease), color 0.35s var(--ease); }
.mode input:checked + span { background: linear-gradient(135deg, #8f6bffcc, #4c92ffcc); color: #fff; }
.mode input:focus-visible + span { outline: 2px solid var(--cream); outline-offset: 2px; }

.hint {
  flex: none; align-self: center; margin: 0 0 22px; font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted);
  opacity: 0; transition: opacity 0.9s var(--ease) 0.8s; text-align: center;
}
.page[data-phase="ready"] .hint { opacity: 0.8; }

.pill {
  position: fixed; z-index: 7; bottom: 20px; left: 20px; padding: 8px 12px; border-radius: 6px;
  background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.9); text-decoration: none;
  font: 12px var(--mono); letter-spacing: 0.04em; border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px -12px rgba(0, 0, 0, 0.65);
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease), color 0.2s var(--ease);
  animation: rise 0.6s var(--ease) 4s both;
}
.pill:hover { background: rgba(255, 255, 255, 0.14); border-color: rgba(255, 255, 255, 0.28); color: #fff; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }

@media (max-width: 1000px) {
  .log, .hint { display: none; }
  .controls { margin-bottom: 56px; }
}

@media (max-width: 700px) {
  .role { display: none; }
  .content { padding-top: 56px; }
  h1 { font-size: clamp(24px, 7.6vw, 40px); }
  .tagline { margin-top: 6px; font-size: 14px; }
  .stage { padding: 12px 0; }
  .rig { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "a b" "s s"; row-gap: 22px; column-gap: 10px; }
  #browser-a { grid-area: a; justify-self: stretch; --dx: 0px; --dy: 16px; }
  #browser-b { grid-area: b; justify-self: stretch; --dx: 0px; --dy: 16px; }
  .server { grid-area: s; grid-template-columns: auto auto; column-gap: 12px; justify-content: center; align-items: center; text-align: left; }
  .server .core { grid-row: 1 / 3; width: 52px; }
  .srv-title { margin: 0; align-self: end; }
  .srv-sub { align-self: start; }
  .eyebrow { display: none; }
  .chrome { padding: 8px 10px; gap: 6px; }
  .dots { display: none; }
  .view { padding: 12px 12px 4px; gap: 10px; }
  .slot { gap: 10px; }
  .mark { width: 38px; height: 38px; }
  .slot-title { font-size: 17px; }
  .slot-sub { font-size: 12px; }
  .book { padding: 10px 8px; font-size: 14px; }
  .status { font-size: 11.5px; min-height: 4em; }
  .lat { padding: 6px 12px 12px; }
  .controls { display: grid; grid-template-columns: 1fr auto; gap: 8px; width: 100%; max-width: 380px; border-radius: 22px; margin-bottom: 52px; }
  .mode { grid-column: 1 / -1; grid-row: 2; }
  .mode label { flex: 1; }
  .mode span { text-align: center; padding: 8px 6px; }
  .go, .reset { padding: 10px 16px; }
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
}

@media (max-width: 700px) and (max-height: 640px) {
  .content { padding-top: 50px; }
  .stage { padding: 6px 0; }
  .rig { row-gap: 12px; }
  .status { min-height: 4.1em; font-size: 11px; }
  .slot-sub { display: none; }
  .view { gap: 8px; }
  .server .core { width: 44px; }
  .controls { margin-bottom: 46px; }
  .go, .reset { padding: 8px 14px; }
  .mode span { padding: 6px 6px; }
}

@media (min-width: 701px) and (max-height: 520px) {
  .content { padding-top: 54px; }
  .role { display: none; }
  .title { display: flex; align-items: baseline; gap: 16px; }
  h1 { font-size: 26px; }
  .tagline { margin: 0; font-size: 14px; }
  .stage { padding: 4px 0; }
  .eyebrow, .log, .slot-sub { display: none; }
  .view { padding: 10px 14px 2px; gap: 8px; }
  .chrome { padding: 7px 12px; }
  .mark { width: 38px; height: 38px; }
  .slot-title { font-size: 18px; }
  .book { padding: 9px 12px; font-size: 14px; }
  .status { min-height: 2.7em; font-size: 12px; }
  .lat { padding: 4px 14px 10px; margin-top: 0; }
  .core { width: 72px; }
  .controls { align-self: flex-end; margin-bottom: 12px; padding: 5px; }
  .go, .reset { padding: 8px 16px; }
  .mode span { padding: 6px 12px; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .title, .browser, .server, .controls, .hint, .wire, .book, .mode span, .m-ring, .m-check, .shackle, .body, .core, .ring-base { transition: none; }
  .wire, .ring-spin, .browser, .log li, .mark::after, .m-ring { animation: none !important; }
  .pill { animation: none; }
  .page .browser { translate: 0 0; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `66d08d4044e2082d47b1a54db876a903280a96066984ed8232c6b45b97e5c69e`

```javascript
import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.all(
    document.getAnimations()
      .filter(animation => animation instanceof CSSTransition)
      .map(animation => animation.finished.catch(() => null)),
  );
});
const winner = page => page.locator('.page').getAttribute('data-winner');
const stateOf = (page, id) => page.locator(`#browser-${id}`).getAttribute('data-state');

async function setLatency(page, id, value) {
  await page.locator(`#lat-${id}`).fill(String(value));
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('a');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.controls', '.pill', '#browser-a', '#browser-b', '#server']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.title').boundingBox();
    const stage = await page.locator('.stage').boundingBox();
    const controls = await page.locator('.controls').boundingBox();
    const pill = await page.locator('.pill').boundingBox();
    expect(title.y + title.height, 'title above stage').toBeLessThanOrEqual(stage.y + 0.5);
    expect(stage.y + stage.height, 'stage above controls').toBeLessThanOrEqual(controls.y + 0.5);
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(pill, controls), 'pill vs controls').toBe(false);
    if (await page.locator('.hint').isVisible()) {
      const hint = await page.locator('.hint').boundingBox();
      expect(overlaps(pill, hint), 'pill vs hint').toBe(false);
    }
  });
}

test('booking in one browser wins the slot, and the other browser is not offered it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-winner', 'none');
  await page.locator('[data-book="b"]').click();
  await expect.poll(() => winner(page)).toBe('b');
  await expect.poll(() => stateOf(page, 'b')).toBe('won');
  await expect(page.locator('#browser-a')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.page')).toHaveAttribute('data-conflict', 'false');
});

test('race them: the server picks exactly one winner and the loser gets a 409', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('a');
  await expect(page.locator('.page')).toHaveAttribute('data-conflict', 'true');
  await expect.poll(() => stateOf(page, 'a')).toBe('won');
  await expect.poll(() => stateOf(page, 'b')).toBe('conflict');
  await expect(page.locator('#browser-b .status')).toContainText('Taken');
});

test('latency decides who wins, and the slider writes data-latency', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setLatency(page, 'a', 1000);
  await setLatency(page, 'b', 80);
  await expect(page.locator('.page')).toHaveAttribute('data-latency-a', '1000');
  await expect(page.locator('.page')).toHaveAttribute('data-latency-b', '80');
  await expect(page.locator('#out-a')).toHaveText('1000 ms');
  await page.locator('#race').click();
  await expect.poll(() => winner(page)).toBe('b');
  await expect.poll(() => stateOf(page, 'a')).toBe('conflict');
});

test('keyboard can book, and reset clears the race', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('[data-book="a"]').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => winner(page)).toBe('a');
  await page.getByRole('button', { name: 'Reset' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => winner(page)).toBe('none');
  await expect(page.locator('.page')).toHaveAttribute('data-race', 'idle');
  await expect.poll(() => stateOf(page, 'a')).toBe('idle');
});

test('server truth mode waits for the server before showing the slot as taken', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByLabel('Server truth').check();
  await expect(page.locator('.page')).toHaveAttribute('data-mode', 'server');
  await setLatency(page, 'a', 1200);
  await page.locator('[data-book="a"]').click();
  await expect.poll(() => stateOf(page, 'a')).toBe('checking');
  await expect(page.locator('#browser-a .status')).toHaveText('Asking the server…');
  await expect.poll(() => winner(page)).toBe('a');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no transitions, no packet animation, and a race settles at once', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    const transition = await page.locator('#browser-a').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.locator('#race').click();
    await expect.poll(() => winner(page)).toBe('a');
    await expect(page.locator('#browser-b')).toHaveAttribute('data-state', 'conflict');
    await expect(page.locator('#pk-a')).toHaveAttribute('data-kind', 'none');
  });
});
```

## File: `tsconfig.json`
SHA-256: `c1b36e30dec11a5d6384880797f42f307662714a35af149a7d7cf90d35362da4`

```json
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["ES2022", "DOM"], "module": "ESNext",
    "moduleResolution": "Bundler", "strict": true, "noEmit": true,
    "skipLibCheck": true, "types": ["vite/client"]
  },
  "include": ["src"]
}
```
