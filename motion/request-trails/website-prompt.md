# The Life of a Request — Backend Developer motion portfolio prompt

## Concept

"The Life of a Request" is a full-screen backend portfolio for a fictional backend developer, Sam Vale. A request is a comet of light that travels across a living map of six services (Gateway, Auth, API, Cache, Database, Queue). Each hop's latency sets how fast the comet crosses it and how hot the link glows. Press "Send request" to fire one, or drag a service's latency up and watch the total and the culprit change. The point: in a backend, the slow hop is the whole story, and you can see it.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #0a0605 | Page background, theme colour |
| cream | #f6e6d0 | Logo, service names, main text |
| muted | #b39a82 | Tagline, labels, hints, service descriptions |
| ember | #ff7a2a | Logo dot, Send button gradient, heat ramp midpoint |
| amber | #ffc766 | Total latency, selected chip, slider thumb, latency values |
| red | #ff3b2f | Bottleneck callout, hot glow, hot links |
| line | #ffffff1a | Hairline borders on chips and buttons |
| heat ramp | #ffc766 → #ff7a2a → #ff3b2f | Link and node colour by latency (see Heat) |

Fonts are system stacks, no downloads. Serif (display, numerals, service latency labels): `"Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", "DejaVu Serif", Georgia, serif`. Mono (labels, caps, controls): `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`. The title is Regular 400 at `clamp(34px, 5.4vw, 84px)` with line-height 0.98 and letter-spacing −0.03em, with "a Request" set in italic. The total is serif 400 at `clamp(52px, 6.4vw, 96px)`.

The background is a radial gradient from #2a1409 through #170b06 to ink, centred at 50% 55%. A 28 px dot grid (#ffffff0c dots) is masked to the middle. A film-grain overlay at 7% opacity, screen-blended, sits on top. When the page is hot the dot grid tints to #ff6a4a14.

## Layout

- Top left: the logo "Sam Vale" in italic serif with a 8 px ember dot that glows.
- Top right: "BACKEND DEVELOPER" in mono caps, muted.
- Left, under the logo: the h1 "The Life of *a Request*" in two lines, then the tagline "What happens after you press submit?" in mono.
- Top right, under the role: the readout. "TOTAL LATENCY" label, the total in large serif amber with a small "ms" unit, the culprit line ("Slowest: Database, 64 ms of 124 ms (52%)") and "REQUESTS SENT n".
- Centre: the full-viewport canvas. The client origin sits at the left, then six nodes along a wave.
- Bottom centre (dock, width `min(980px, 100% − 2 × pad)`, pad = `clamp(20px, 4vw, 64px)`): a six-column row of service chips, then a foot row. The foot has the inspector on the left (service name in italic serif, one-line description, and a stepper: "−", a slider, the value, "+", and a Reset ghost button) and the "Send request" pill on the right.
- Bottom centre hint in mono caps, muted at 55% opacity.
- Bottom left: the white pill "How this page was made →".

Breakpoints:
- Under 1100 px: chip numbers hidden, chip text stacks.
- Under 900 px: the title is capped at `100% − 2 × pad − 290px`, the readout at 270 px, and the inspector description is hidden.
- Under 760 px: the title and readout sit at top 56 px, the role label is hidden, the readout's culprit line becomes visually hidden (still in the DOM for screen readers), and the foot stacks with the Send button above the inspector.
- Under 600 px: the chips become one horizontal row with a fade mask on the right edge. The hint is hidden. The pill moves to bottom 12 px and right 12 px.
- Under 360 px: the h1 drops to 26 px.
- Under 500 px tall (landscape phones): the readout's culprit and "requests sent" lines are visually hidden, the inspector description is hidden, and the hint is hidden.

## The map

Node positions depend on the viewport. The canvas covers the full window; the DPR is capped at 2.

1. Wide layouts (the default): six nodes on a sine-like wave between `sx = max(28, W × 0.07)` and `ex = W − max(34, W × 0.07)`, spaced evenly. Vertical amplitude is `clamp((yMax − yMin)/2, 10, 112)`, and the pattern is −1, 0.8, −0.9, 0.9, −0.8, 0.7 times that amplitude. The client origin is at `sx`.
2. Narrow (under 600 px wide) with room for two rows: a zig-zag of two columns (27% and 73% of width) and three rows, with the client at 7% width on the top row.
3. Narrow with less room: a snake of two rows of three (columns 20%, 50%, 80%).

Each link is a cubic bezier between consecutive points. Its control points sit horizontally from the endpoints by 20% of the viewport width (mirrored for the far end), so links leave and arrive level. A lookup table of 40 samples gives arc length for even-speed travel.

Node visuals (radius 13 px desktop, 9 px when under 600 px wide or 500 px tall):
- A dark core (#130a06) with a 1.6 px ring in the node's heat colour (2.4 px when hovered).
- An inner dot in the heat colour, with a 45% opacity base that grows with the pulse.
- A radial glow of `R × (4 + 1.5h + 1.2 pulse)` whose strength is 0.1 + 0.3h + 0.4 pulse, plus 0.14 on hover and 0.06 when selected.
- A dashed selection ring at R + 7, rotating at 9 px/s, when the node is selected.
- A pulsing outer ring at R + 11 when the node is hot.
- Labels: the service name in mono caps (11 px, or 9.5 px compact), and the latency in serif (18 px, or 14 px compact). Labels sit on the side away from the nearest canvas edge; the name is above the node for nodes that sit higher and the latency sits below it.
- "CLIENT" in mono at the origin, with a hollow ring.

Links: the base stroke is 1.2 px at alpha 0.2 + 0.4h. A glow pass of 8 px at 0.11h alpha is drawn with additive blending for warm links. When the page has a completed request under reduced motion, links brighten to 0.85 alpha at 2 px.

Ambient: a radial glow of radius 260 px follows the pointer at rate 4 (`1 − e^(−dt × 4)`), with 9% orange. A small comet sparkle travels each link at speed `3 / (ms + 14)` with three dots per link.

## Heat

`h = clamp((ms − 10) / 80, 0, 1)`. The colour is amber at h = 0, ember at h = 0.5 and red at h = 1, interpolated linearly. A node or link is "hot" when its latency is at least 40 ms (h ≈ 0.375). Chips are `cool` below 25 ms, `warm` from 25 ms and `hot` from 40 ms.

## The request

- A request reads the latency of all six hops when it is sent, and takes `total × 14 ms` of wall-clock time (1 ms of simulated latency is 14 ms on screen). At the default 124 ms it lasts about 1.7 s.
- The head is a bright 2.8 px dot with a 30 px glow. Its current simulated time is shown as "N ms" in mono, 12 px (10 px compact), offset 12 px right and 12 px above.
- The trail is 34 samples, spanning 0.34 s of wall time. Each sample is a segment, drawn twice: a 10 px soft glow and a 3.4 px core in a mix of 60% hop heat and 40% cream. Width and alpha fall off with age.
- When the head crosses a node, that node pulses (pulse = 1, decaying at rate 2.4) and a ripple ring of 0.9 s expands from R to R + 40 px in the heat colour.
- Embers: on hops with h > 0.3, particles spawn at a rate of `60 × h` per second (capped at 160 alive), rise at 10–36 px/s and fade over 0.7–1.3 s.
- At the end the trail fades over 3 simulated-time units (about 42 ms of wall time, since one simulated ms is 14 ms on screen) and the request is removed 4 units after completion. The "200 OK" popup carries the completion cue. A "200 OK · N ms" popup shows above or below the Queue node for 2.2 s. Completed requests increment `data-completed` and the "Requests sent" counter stays at the user's count.
- At most eight requests are in flight. A ninth send is ignored.
- The page fires one demo request automatically at 2.4 s of intro time. It does not count toward "Requests sent".

## Interaction

- Opening: at 350 ms the page becomes ready (`data-phase="ready"`). Links draw in with a 0.2 s stagger (0.5 s each, starting at 0.15 s). Nodes fade and scale in with a 0.2 s stagger (0.4 s each, starting 0.3 s after the same 0.15 s offset). Chrome elements fade up 10 px over 0.9 s. The title is delayed 0.1 s, the readout 0.2 s, the dock 0.35 s and the hint 0.6 s. The callout appears after 1.9 s.
- Total latency: the displayed number eases toward the sum of the six hops at rate 9 (`1 − e^(−dt × 9)`), with a snap within 0.5 ms.
- Selecting a service: click or keyboard Enter/Space on a chip, or click a node on the canvas. The selected chip gets an amber border, the inspector shows its name and description, and the slider shows its latency. The chip row scrolls to centre the selected chip on narrow layouts (smooth, unless reduced motion).
- Latency: the slider (1–400 ms, step 1), the − and + buttons (±10 ms, clamped to 1–400, disabled at the limits), and the value output all write the selected service's latency. Changes apply to the next request. The total, the culprit line, the chip values and the callout update on every change.
- Reset: restores all six services to their base latencies (Gateway 8, Auth 14, API 22, Cache 6, Database 64, Queue 10 ms). It is disabled when they already match.
- Hover: moving the pointer within 14 px (desktop) of a node shows a tooltip card (236 px wide, 12 px padding, 6 px radius) with the service name in serif, its latency, and a one-sentence description. The card sits 16 px above the node, or below it if that clips the top or dock. Keyboard focus on a chip shows the same card. The chip hover also shows it.
- Touch: a tap on a node selects it and keeps its card open for 2.8 s. The hit radius on touch is R + 26.
- Bottleneck callout: when the slowest hop is at least 40 ms, the page gets `is-hot`, a red callout reads "BOTTLENECK · N ms · share% of the request" (shortened under 900 px), and it is placed beside the slowest node. Candidates are tried in this order: above, below, right, left. The first one that stays inside the canvas and avoids labels and other nodes wins. If none fits, the callout is hidden and the readout still names the culprit. The callout is suppressed while the card for that same node is open.
- Escape: clears the hover card and any keyboard focus preview. It does not change the selection.
- Pointer follow: the page tracks pointer position for the ambient glow (rate 4). The pointer is not used for tilt.

## Data attributes for tests

`main.page` carries `data-phase` (loading → ready), `data-total-ms`, `data-slowest` (service id), `data-bottleneck` (service id or `none`), `data-requests` (sent count), `data-completed`, `data-inflight` and `data-selected`, plus class `is-hot`. Chips carry `aria-pressed`, `data-heat` (cool, warm, hot) and the node positions `data-x` and `data-y` in viewport pixels. `#callout` gets class `on` while visible.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once. The intro is skipped (the clock starts at 20 s, so everything is in its final state). There is no demo request, no per-frame animation, no pointer glow, no comet sparkle, no ember or ripple, no pulsing callout dot or ring, and no dashed selection spin. The canvas redraws only when the state changes. Sending a request completes instantly: `data-completed` increments, the links brighten, and the "200 OK · N ms" label appears beside Queue. CSS transitions on the chrome, chips, stepper and total are off, and the pill does not animate. The total jumps to its new value.

If Canvas 2D is unavailable the map is not drawn (the draw step returns early) and the page keeps running its state logic. The title, readout, chips, stepper and Send button are plain HTML and keep working, and `data-phase` still becomes ready. Requests are counted but do not animate. There is no WebGL and no network dependency.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, and no sideways scroll at 320, 390, 768, 844 and 1440 px.
- At all five viewports the h1, logo, dock, Send button, pill and readout stay inside the viewport, and the title does not overlap the readout.
- Send request makes a trail that reaches Queue and updates `data-requests` and `data-inflight`.
- The stepper changes the Cache latency from 6 to 16 ms (+10) and the total from 124 to 134 ms. Setting it to 200 ms makes Cache the culprit and shows the callout. Reset returns the total to 124 ms.
- A 120 ms Queue latency turns the page hot and names Queue. Dropping the slowest hop to 10 ms cools the page.
- Keyboard: Enter selects a chip, and the slider responds to ArrowRight, moving the value by one step (3 presses take Auth from 14 to 17 ms). Space selects a chip.
- Pointer: hovering a node shows its card (API), and clicking selects it. Leaving the canvas hides the card.
- Reduced motion: the page is ready at once, the total is 124 ms, sending completes at once with `data-completed="1"`, and the dock has no transition.

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/request-trails/website-prompt.md ./rebuilds/request-trails` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `3c1010a885454a9f33f241e7be37c907d53003f584a416aa06b624a3c79ed0d0`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0a0605" />
    <meta name="description" content="A backend portfolio where a request is a comet of light crossing six services. Slow one down and watch the bottleneck appear." />
    <title>Sam Vale — The Life of a Request</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-total-ms="124" data-slowest="database" data-bottleneck="database" data-requests="0" data-inflight="0" data-selected="database">
      <canvas id="map" aria-hidden="true"></canvas>

      <a class="logo" href="./">Sam Vale</a>
      <p class="role">Backend Developer</p>

      <header class="title">
        <h1>The Life of <em>a Request</em></h1>
        <p class="tagline">What happens after you press submit?</p>
      </header>

      <section class="readout" aria-label="Request timing">
        <p class="r-label">Total latency</p>
        <p class="r-total"><span id="total" aria-hidden="true">124</span><small>ms</small></p>
        <p class="r-slow" id="culprit" aria-live="polite">Slowest: Database, 64 ms of 124 ms</p>
        <p class="r-sent">Requests sent <b id="sent">0</b></p>
      </section>

      <div class="callout" id="callout" aria-hidden="true"><i></i><b>Bottleneck</b><span id="callout-text">64 ms · 52%</span></div>
      <div class="tip" id="tip" role="tooltip" aria-hidden="true"><b id="tip-name">Gateway</b><span id="tip-ms">8 ms</span><p id="tip-desc"></p></div>

      <section class="dock" aria-label="Request controls">
        <ol class="nodes" id="nodes" aria-label="Services, in the order a request visits them"></ol>
        <div class="foot">
          <div class="inspector" role="group" aria-labelledby="insp-name">
            <div class="insp-text">
              <h2 id="insp-name">Database</h2>
              <p id="insp-desc"></p>
            </div>
            <div class="stepper">
              <button id="less" type="button" aria-label="Remove 10 ms of latency">−</button>
              <input id="slider" type="range" min="1" max="400" step="1" value="64" aria-label="Latency in milliseconds" />
              <output id="value" for="slider">64 ms</output>
              <button id="more" type="button" aria-label="Add 10 ms of latency">+</button>
              <button id="reset" class="ghost" type="button">Reset</button>
            </div>
          </div>
          <button class="send" id="send" type="button">Send request</button>
        </div>
      </section>

      <p class="hint"><span class="wide">Click a service · slow it · send again</span><span class="narrow">Tap · slow · send</span></p>
      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `57262b7d8de4612123b80f6d8e5a360ad3c13e87bff26ab65b446cb00066d19d`

```json
{
  "name": "motion-request-trails",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-request-trails",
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
SHA-256: `0f26bf0cb914c82101cb9caece1c477be7497d38c0405d2ea38dcf2f8f28796b`

```json
{
  "name": "motion-request-trails",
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
SHA-256: `6db5ba74064266f2ee56752dcf9194369ceee9b30b0d67f5138bac850f5f3bae`

```typescript
import './style.css';

type P = { x: number; y: number };
type Link = { p0: P; c1: P; c2: P; p1: P; lut: number[]; len: number };
type Request = { t0: number; ms: number[]; cum: number[]; total: number; next: number; demo: boolean };
type Ember = { x: number; y: number; vx: number; vy: number; t0: number; life: number; h: number };

const NODES = [
  { id: 'gateway', name: 'Gateway', base: 8, desc: 'The front door. Terminates TLS, rate-limits and routes the request to the right service.' },
  { id: 'auth', name: 'Auth', base: 14, desc: 'Checks who you are: verifies the token and loads your permissions.' },
  { id: 'api', name: 'API', base: 22, desc: 'The business logic. Validates the payload and decides what data it needs.' },
  { id: 'cache', name: 'Cache', base: 6, desc: 'Remembers recent answers in memory so the database is asked less often.' },
  { id: 'database', name: 'Database', base: 64, desc: 'The source of truth. Disk reads, joins and locks make it the usual suspect.' },
  { id: 'queue', name: 'Queue', base: 10, desc: 'Hands slow work (emails, webhooks) to background workers so you never wait for it.' },
];

const SCALE = 14;
const BOTTLENECK_MS = 40;
const MAX_MS = 400;
const TRAIL_SECONDS = 0.34;
const SAMPLES = 34;
const LUT = 40;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const page = $('.page');
const canvas = $<HTMLCanvasElement>('#map');
const ctx = canvas.getContext('2d');
const title = $('.title');
const readout = $('.readout');
const dock = $('.dock');
const list = $('#nodes');
const sendButton = $<HTMLButtonElement>('#send');
const slider = $<HTMLInputElement>('#slider');
const lessButton = $<HTMLButtonElement>('#less');
const moreButton = $<HTMLButtonElement>('#more');
const resetButton = $<HTMLButtonElement>('#reset');
const valueOut = $('#value');
const totalEl = $('#total');
const culpritEl = $('#culprit');
const sentEl = $('#sent');
const calloutEl = $('#callout');
const calloutText = $('#callout-text');
const tipEl = $('#tip');
const tipName = $('#tip-name');
const tipMs = $('#tip-ms');
const tipDesc = $('#tip-desc');
const inspName = $('#insp-name');
const inspDesc = $('#insp-desc');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rootStyle = getComputedStyle(document.documentElement);
const SERIF = rootStyle.getPropertyValue('--serif').trim();
const MONO = rootStyle.getPropertyValue('--mono').trim();

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

const STOPS = [[255, 199, 102], [255, 122, 42], [255, 59, 47]];
const heatOf = (ms: number) => clamp((ms - 10) / 80, 0, 1);
function heatRGB(h: number) {
  const x = h * 2;
  const i = Math.min(1, Math.floor(x));
  const f = x - i;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

const ms = NODES.map(n => n.base);
let selected = 4;
let pointerIdx = -1;
let listIdx = -1;
let sent = 0;
let completed = 0;
let tracedTotal = 0;
let introDone = reduce;

let W = 0;
let H = 0;
let dpr = 1;
let R = 13;
let dockTop = 0;
let compact = false;
let topLimit = 0;
let origin: P = { x: 0, y: 0 };
let pts: P[] = [];
let sides: number[] = [];
let links: Link[] = [];
let nameFont = 11;
let msFont = 18;

let clock = reduce ? 20 : 0;
let displayTotal = 0;
let shownTotal = -1;
const requests: Request[] = [];
const embers: Ember[] = [];
const ripples: { x: number; y: number; t0: number; h: number }[] = [];
const popups: { x: number; y: number; t0: number; text: string }[] = [];
const pulse = NODES.map(() => 0);
let lightX = 0;
let lightY = 0;
let targetX = 0;
let targetY = 0;
let demoFired = reduce;
let touchTimer = 0;
let lastPointerType = 'mouse';

const buttons = NODES.map((node, i) => {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${node.name}</span><span class="ms"></span>`;
  button.addEventListener('click', () => select(i));
  button.addEventListener('pointerenter', () => { listIdx = i; refresh(); });
  button.addEventListener('pointerleave', () => { if (listIdx === i) listIdx = -1; refresh(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { listIdx = i; refresh(); } });
  button.addEventListener('blur', () => { if (listIdx === i) listIdx = -1; refresh(); });
  li.append(button);
  list.append(li);
  return button;
});

function totalMs() { return ms.reduce((a, b) => a + b, 0); }
function slowestIdx() { return ms.indexOf(Math.max(...ms)); }
const hoverIdx = () => (pointerIdx >= 0 ? pointerIdx : listIdx);

function bez(l: Link, t: number): P {
  const m = 1 - t;
  const a = m * m * m;
  const b = 3 * m * m * t;
  const c = 3 * m * t * t;
  const d = t * t * t;
  return { x: a * l.p0.x + b * l.c1.x + c * l.c2.x + d * l.p1.x, y: a * l.p0.y + b * l.c1.y + c * l.c2.y + d * l.p1.y };
}
function makeLink(p0: P, p1: P, bulge: number): Link {
  const dx = p1.x - p0.x;
  const flat = Math.abs(dx) < 2;
  const l: Link = {
    p0, p1,
    c1: flat ? { x: p0.x + bulge, y: p0.y } : { x: p0.x + dx * 0.5, y: p0.y },
    c2: flat ? { x: p1.x + bulge, y: p1.y } : { x: p1.x - dx * 0.5, y: p1.y },
    lut: [0], len: 0,
  };
  let prev = p0;
  for (let i = 1; i <= LUT; i++) {
    const p = bez(l, i / LUT);
    l.len += Math.hypot(p.x - prev.x, p.y - prev.y);
    l.lut.push(l.len);
    prev = p;
  }
  return l;
}
function at(l: Link, u: number): P {
  const target = clamp(u, 0, 1) * l.len;
  let lo = 0;
  let hi = LUT;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (l.lut[mid] <= target) lo = mid; else hi = mid;
  }
  const f = (target - l.lut[lo]) / ((l.lut[hi] - l.lut[lo]) || 1);
  return bez(l, (lo + f) / LUT);
}

function layout() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  const pixelWidth = Math.round(W * dpr);
  const pixelHeight = Math.round(H * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  const small = W < 600 || H < 500;
  R = small ? 9 : 13;
  nameFont = small ? 9.5 : 11;
  msFont = small ? 14 : 18;
  dockTop = dock.offsetTop;
  const top = Math.max(title.offsetTop + title.offsetHeight, readout.offsetTop + readout.offsetHeight) + 8;
  const bottom = dockTop - 8;
  const pad = small ? 38 : 48;
  const yMin = top + R + pad;
  const yMax = bottom - R - pad;
  const cy = (yMin + yMax) / 2;

  topLimit = top;
  compact = W < 900 || H < 500;
  const range = yMax - yMin;
  const nodePts: P[] = [];
  sides = [];
  if (W < 600 && range >= 200) {
    const cols = [0.27, 0.73];
    const rowsY = [yMin, (yMin + yMax) / 2, yMax];
    const xs = [cols[0], cols[1], cols[1], cols[0], cols[0], cols[1]];
    for (let i = 0; i < 6; i++) {
      const row = i >> 1;
      nodePts.push({ x: W * xs[i], y: rowsY[row] });
      sides.push(row === 0 ? -1 : 1);
    }
    origin = { x: W * 0.07, y: yMin };
  } else if (W < 600 && range >= 110) {
    const cols = [0.2, 0.5, 0.8];
    for (let i = 0; i < 6; i++) {
      const top1 = i < 3;
      nodePts.push({ x: W * (top1 ? cols[i] : cols[5 - i]), y: top1 ? yMin : yMax });
      sides.push(top1 ? -1 : 1);
    }
    origin = { x: W * 0.06, y: yMin };
  } else {
    const sx = Math.max(28, W * 0.07);
    const ex = W - Math.max(34, W * 0.07);
    const sp = (ex - sx) / 6;
    const amp = clamp(range / 2, 10, 112);
    const pattern = [-1, 0.8, -0.9, 0.9, -0.8, 0.7];
    for (let i = 0; i < 6; i++) {
      nodePts.push({ x: sx + sp * (i + 1), y: cy + pattern[i] * amp });
      sides.push(pattern[i] < 0 ? -1 : 1);
    }
    origin = { x: sx, y: cy + pattern[0] * amp * 0.15 };
  }
  pts = nodePts;
  const all = [origin, ...pts];
  links = pts.map((p, i) => makeLink(all[i], p, W * 0.2));
  pts.forEach((p, i) => { buttons[i].dataset.x = p.x.toFixed(1); buttons[i].dataset.y = p.y.toFixed(1); });
  refresh();
}

function nodeAt(x: number, y: number, reach: number) {
  let best = -1;
  let bestD = reach * reach;
  pts.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d <= bestD) { best = i; bestD = d; }
  });
  return best;
}

function placeOverlays() {
  const h = hoverIdx();
  if (h >= 0 && pts[h]) {
    const p = pts[h];
    tipEl.classList.add('on');
    tipEl.setAttribute('aria-hidden', 'false');
    const w = tipEl.offsetWidth;
    const th = tipEl.offsetHeight;
    let below = sides[h] < 0;
    let y = below ? p.y + R + 16 : p.y - R - 16 - th;
    if (y < 8 || y + th > dockTop - 8) { below = !below; y = below ? p.y + R + 16 : p.y - R - 16 - th; }
    tipEl.style.left = `${clamp(p.x - w / 2, 8, W - 8 - w).toFixed(1)}px`;
    tipEl.style.top = `${clamp(y, 8, H - 8 - th).toFixed(1)}px`;
  } else {
    tipEl.classList.remove('on');
    tipEl.setAttribute('aria-hidden', 'true');
  }

  const idx = slowestIdx();
  const show = ms[idx] >= BOTTLENECK_MS && introDone && h !== idx;
  const spot = show ? calloutSpot(idx, calloutEl.offsetWidth, calloutEl.offsetHeight) : null;
  calloutEl.classList.toggle('on', Boolean(spot));
  if (spot) {
    calloutEl.classList.toggle('side', spot.side);
    calloutEl.classList.toggle('below', spot.below);
    calloutEl.classList.toggle('above', !spot.below);
    calloutEl.style.left = `${spot.x.toFixed(1)}px`;
    calloutEl.style.top = `${spot.y.toFixed(1)}px`;
    calloutEl.style.setProperty('--lx', `${(pts[idx].x - spot.x).toFixed(1)}px`);
  }
}

type Box = { l: number; t: number; r: number; b: number };
const hits = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

function calloutSpot(idx: number, w: number, h: number) {
  const p = pts[idx];
  const blocked: Box[] = [{ l: origin.x - 16, t: origin.y - 16, r: origin.x + 48, b: origin.y + 26 }];
  pts.forEach((q, i) => {
    blocked.push({ l: q.x - R - 8, t: q.y - R - 8, r: q.x + R + 8, b: q.y + R + 8 });
    const up = sides[i] < 0;
    const nameY = up ? q.y - R - 10 : q.y + R + 17;
    const msY = up ? nameY - nameFont - 7 : nameY + msFont + 3;
    blocked.push({ l: q.x - 48, t: Math.min(nameY, msY) - msFont, r: q.x + 48, b: Math.max(nameY, msY) + 4 });
  });
  const cands = [
    { x: p.x - w / 2, y: p.y - R - 18 - h, side: false, below: false },
    { x: p.x - w / 2, y: p.y + R + 18, side: false, below: true },
    { x: p.x + R + 16, y: p.y - h / 2, side: true, below: false },
    { x: p.x - R - 16 - w, y: p.y - h / 2, side: true, below: false },
  ];
  for (const c of cands) {
    const x = clamp(c.x, 8, W - 8 - w);
    const box = { l: x, t: c.y, r: x + w, b: c.y + h };
    if (box.t < topLimit + 6 || box.b > dockTop - 6) continue;
    if (blocked.some(b => hits(b, box))) continue;
    return { ...c, x };
  }
  return null;
}

function refresh() {
  const total = totalMs();
  const idx = slowestIdx();
  const hot = ms[idx] >= BOTTLENECK_MS;
  const share = Math.round((ms[idx] / total) * 100);
  page.dataset.totalMs = String(total);
  page.dataset.slowest = NODES[idx].id;
  page.dataset.bottleneck = hot ? NODES[idx].id : 'none';
  page.dataset.requests = String(sent);
  page.dataset.completed = String(completed);
  page.dataset.inflight = String(requests.length);
  page.dataset.selected = NODES[selected].id;
  page.classList.toggle('is-hot', hot);

  culpritEl.textContent = hot
    ? `Slowest: ${NODES[idx].name}, ${ms[idx]} ms of ${total} ms (${share}%)`
    : `Healthy. Slowest hop: ${NODES[idx].name}, ${ms[idx]} ms of ${total} ms`;
  calloutText.textContent = compact ? `${ms[idx]} ms · ${share}%` : `${ms[idx]} ms · ${share}% of the request`;
  sentEl.textContent = String(sent);
  if (reduce) { displayTotal = total; }
  if (Math.round(displayTotal) !== shownTotal) { shownTotal = Math.round(displayTotal); totalEl.textContent = String(shownTotal); }

  buttons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === selected));
    button.dataset.heat = ms[i] >= BOTTLENECK_MS ? 'hot' : ms[i] >= 25 ? 'warm' : 'cool';
    button.querySelector('.ms')!.textContent = `${ms[i]} ms`;
  });
  const node = NODES[selected];
  inspName.textContent = node.name;
  inspDesc.textContent = node.desc;
  slider.value = String(ms[selected]);
  slider.style.setProperty('--p', `${((ms[selected] - 1) / (MAX_MS - 1)) * 100}%`);
  slider.setAttribute('aria-label', `${node.name} latency in milliseconds`);
  valueOut.textContent = `${ms[selected]} ms`;
  lessButton.setAttribute('aria-label', `Remove 10 ms from ${node.name}`);
  moreButton.setAttribute('aria-label', `Add 10 ms to ${node.name}`);
  lessButton.disabled = ms[selected] <= 1;
  moreButton.disabled = ms[selected] >= MAX_MS;
  resetButton.disabled = ms.every((v, i) => v === NODES[i].base);

  const h = hoverIdx();
  if (h >= 0) {
    tipName.textContent = NODES[h].name;
    tipMs.textContent = `${ms[h]} ms`;
    tipDesc.textContent = NODES[h].desc;
  }
  placeOverlays();
  if (reduce) draw();
}

function select(i: number) {
  selected = i;
  const button = buttons[i];
  if (list.scrollWidth > list.clientWidth) {
    list.scrollTo({ left: button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }
  refresh();
}

function setMs(value: number) {
  ms[selected] = clamp(Math.round(value), 1, MAX_MS);
  refresh();
}

function send(demo = false) {
  if (requests.length >= 8) return;
  if (!demo) sent++;
  const snapshot = ms.slice();
  const cum = [0];
  snapshot.forEach(v => cum.push(cum[cum.length - 1] + v));
  if (reduce) {
    completed++;
    tracedTotal = cum[6];
    refresh();
    return;
  }
  requests.push({ t0: clock, ms: snapshot, cum, total: cum[6], next: 0, demo });
  refresh();
}

function posAt(r: Request, T: number) {
  const t = clamp(T, 0, r.total);
  let k = 0;
  while (k < 5 && t > r.cum[k + 1]) k++;
  const u = clamp((t - r.cum[k]) / r.ms[k], 0, 1);
  return { ...at(links[k], u), k };
}

function update(dt: number) {
  clock += dt;
  displayTotal += (totalMs() - displayTotal) * (1 - Math.exp(-dt * 9));
  if (Math.abs(displayTotal - totalMs()) < 0.5) displayTotal = totalMs();
  if (Math.round(displayTotal) !== shownTotal) { shownTotal = Math.round(displayTotal); totalEl.textContent = String(shownTotal); }
  lightX += (targetX - lightX) * (1 - Math.exp(-dt * 4));
  lightY += (targetY - lightY) * (1 - Math.exp(-dt * 4));
  for (let i = 0; i < pulse.length; i++) pulse[i] *= Math.exp(-dt * 2.4);

  if (!introDone && clock > 1.9) { introDone = true; placeOverlays(); }
  if (!demoFired && clock > 2.4) { demoFired = true; send(true); }

  let changed = false;
  for (let n = requests.length - 1; n >= 0; n--) {
    const r = requests[n];
    const T = ((clock - r.t0) * 1000) / SCALE;
    while (r.next < 6 && T >= r.cum[r.next + 1]) {
      pulse[r.next] = 1;
      ripples.push({ x: pts[r.next].x, y: pts[r.next].y, t0: clock, h: heatOf(r.ms[r.next]) });
      r.next++;
    }
    const head = posAt(r, T);
    const h = heatOf(r.ms[head.k]);
    if (h > 0.3 && T < r.total && embers.length < 160 && Math.random() < dt * 60 * h) {
      embers.push({ x: head.x + (Math.random() - 0.5) * 6, y: head.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 36, vy: -10 - Math.random() * 26, t0: clock, life: 0.7 + Math.random() * 0.6, h });
    }
    if (T >= r.total + 4) {
      popups.push({ x: pts[5].x, y: pts[5].y, t0: clock, text: `200 OK · ${r.total} ms` });
      requests.splice(n, 1);
      completed++;
      changed = true;
    }
  }
  if (changed) refresh();
  for (let n = embers.length - 1; n >= 0; n--) if (clock - embers[n].t0 > embers[n].life) embers.splice(n, 1);
  for (let n = ripples.length - 1; n >= 0; n--) if (clock - ripples[n].t0 > 0.9) ripples.splice(n, 1);
  for (let n = popups.length - 1; n >= 0; n--) if (clock - popups[n].t0 > 2.2) popups.splice(n, 1);
}

function popupY(p: number) {
  const n = pts[5];
  const above = n.y - R - 32 - p * 10;
  const below = n.y + R + 30 + p * 10;
  const labelsBelow = sides[5] > 0;
  if (labelsBelow) return above > topLimit + 14 ? above : n.y + R + msFont + 52 + p * 10;
  return below;
}

function draw() {
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!pts.length) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const introT = reduce ? 99 : clock - 0.15;
  const hov = hoverIdx();

  if (!reduce) {
    const g = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, 260);
    g.addColorStop(0, 'rgba(255,140,60,0.09)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  links.forEach((l, i) => {
    const p = ease(clamp((introT - i * 0.2) / 0.5, 0, 1));
    if (p <= 0) return;
    const h = heatOf(ms[i]);
    const c = heatRGB(h);
    ctx.setLineDash(p < 1 ? [l.len * p, l.len] : []);
    ctx.beginPath();
    ctx.moveTo(l.p0.x, l.p0.y);
    ctx.bezierCurveTo(l.c1.x, l.c1.y, l.c2.x, l.c2.y, l.p1.x, l.p1.y);
    if (h > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(c, h * 0.11);
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.strokeStyle = reduce && completed ? rgba(c, 0.85) : rgba(c, 0.2 + h * 0.4);
    ctx.lineWidth = reduce && completed ? 2 : 1.2;
    ctx.stroke();
  });
  ctx.setLineDash([]);

  if (!reduce && introT > 1) {
    ctx.fillStyle = 'rgba(255,214,170,0.55)';
    links.forEach((l, i) => {
      const v = 3 / (ms[i] + 14);
      for (let k = 0; k < 3; k++) {
        const u = (clock * v + k / 3 + i * 0.17) % 1;
        const p = at(l, u);
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  const small = W < 600 || H < 500;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200,170,140,0.7)';
  const ap = ease(clamp(introT / 0.4, 0, 1));
  ctx.globalAlpha = ap;
  ctx.beginPath();
  ctx.arc(origin.x, origin.y, 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,170,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `${small ? 8.5 : 10}px ${MONO}`;
  ctx.fillText('CLIENT', origin.x, origin.y + 18);
  ctx.globalAlpha = 1;

  pts.forEach((p, i) => {
    const a = ease(clamp((introT - i * 0.2 - 0.3) / 0.4, 0, 1));
    if (a <= 0) return;
    const h = heatOf(ms[i]);
    const c = heatRGB(h);
    const isSel = i === selected;
    const isHov = i === hov;
    const hot = ms[i] >= BOTTLENECK_MS;
    const beat = hot && !reduce ? 0.5 + 0.5 * Math.sin(clock * 3) : 0;
    const glow = 0.1 + h * 0.3 + pulse[i] * 0.4 + (isHov ? 0.14 : 0) + (isSel ? 0.06 : 0) + beat * 0.08;
    const gr = R * (4 + h * 1.5 + pulse[i] * 1.2);
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
    g.addColorStop(0, rgba(c, glow));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - gr, p.y - gr, gr * 2, gr * 2);

    ctx.beginPath();
    ctx.arc(p.x, p.y, R * (0.6 + 0.4 * a), 0, Math.PI * 2);
    ctx.fillStyle = '#130a06';
    ctx.fill();
    ctx.strokeStyle = rgba(c, 0.9);
    ctx.lineWidth = isHov ? 2.4 : 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * (0.34 + pulse[i] * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = rgba(c, 0.55 + pulse[i] * 0.45);
    ctx.fill();

    if (isSel) {
      ctx.setLineDash([3, 5]);
      ctx.lineDashOffset = reduce ? 0 : -clock * 9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, R + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,226,184,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
    if (hot) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, R + 11 + beat * 5, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(c, 0.25 - beat * 0.12);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const up = sides[i] < 0;
    const nameY = up ? p.y - R - 10 : p.y + R + 17;
    const msY = up ? nameY - nameFont - 7 : nameY + msFont + 3;
    ctx.fillStyle = 'rgba(214,184,152,0.9)';
    ctx.font = `${nameFont}px ${MONO}`;
    ctx.fillText(NODES[i].name.toUpperCase(), p.x, nameY);
    ctx.fillStyle = rgba(h > 0.3 ? c : [255, 228, 196], 1);
    ctx.font = `${msFont}px ${SERIF}`;
    ctx.fillText(`${ms[i]} ms`, p.x, msY);
    ctx.globalAlpha = 1;
  });

  ctx.globalCompositeOperation = 'lighter';
  ripples.forEach(r => {
    const p = (clock - r.t0) / 0.9;
    ctx.beginPath();
    ctx.arc(r.x, r.y, R + p * 40, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(heatRGB(r.h), Math.pow(1 - p, 2) * 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  embers.forEach(e => {
    const age = clock - e.t0;
    const p = age / e.life;
    ctx.globalAlpha = Math.pow(1 - p, 1.5) * 0.9;
    ctx.fillStyle = rgba(heatRGB(clamp(e.h + 0.1, 0, 1)), 1);
    ctx.beginPath();
    ctx.arc(e.x + e.vx * age, e.y + e.vy * age, 1.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  const tau = ((TRAIL_SECONDS * 1000) / SCALE) / SAMPLES;
  requests.forEach(r => {
    const T = ((clock - r.t0) * 1000) / SCALE;
    if (T > r.total + 0.5) {
      const fade = clamp(1 - (T - r.total) / 3, 0, 1);
      if (fade <= 0) return;
    }
    const head = posAt(r, T);
    const finished = T >= r.total;
    let prev = head;
    for (let j = 1; j <= SAMPLES; j++) {
      const t = T - j * tau;
      if (t < 0) break;
      const p = posAt(r, t);
      const f = 1 - j / SAMPLES;
      const c = heatRGB(heatOf(r.ms[p.k]));
      const fadeOut = finished ? clamp(1 - (T - r.total) / 3, 0, 1) : 1;
      ctx.strokeStyle = rgba(c, Math.pow(f, 1.5) * 0.2 * fadeOut);
      ctx.lineWidth = 10 * f + 2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = rgba([255, 236, 210].map((v, n) => v * 0.4 + c[n] * 0.6), Math.pow(f, 1.3) * 0.95 * fadeOut);
      ctx.lineWidth = 3.4 * f + 0.4;
      ctx.stroke();
      prev = p;
    }
    if (!finished) {
      const h = heatOf(r.ms[head.k]);
      const c = heatRGB(h);
      const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 30);
      g.addColorStop(0, rgba(c, 0.8));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(head.x - 30, head.y - 30, 60, 60);
      ctx.fillStyle = 'rgba(255,246,232,1)';
      ctx.beginPath();
      ctx.arc(head.x, head.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalCompositeOperation = 'source-over';

  requests.forEach(r => {
    const T = ((clock - r.t0) * 1000) / SCALE;
    if (T >= r.total) return;
    const head = posAt(r, T);
    const c = heatRGB(heatOf(r.ms[head.k]));
    ctx.font = `${small ? 10 : 12}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(c.map(v => v * 0.5 + 127), 1);
    const x = clamp(head.x + 12, 4, W - 60);
    ctx.fillText(`${Math.round(T)} ms`, x, head.y - 12);
  });

  ctx.textAlign = 'center';
  ctx.font = `${small ? 11 : 13}px ${MONO}`;
  popups.forEach(pop => {
    const p = (clock - pop.t0) / 2.2;
    ctx.globalAlpha = Math.sin(clamp(p * 1.6, 0, 1) * Math.PI * 0.5) * (1 - Math.pow(p, 3));
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(pop.text, clamp(pop.x, 60, W - 60), popupY(p));
  });
  if (reduce && completed) {
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`200 OK · ${tracedTotal} ms`, clamp(pts[5].x, 60, W - 60), popupY(0));
  }
  ctx.globalAlpha = 1;
}

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointermove', event => {
  lastPointerType = event.pointerType;
  targetX = event.clientX;
  targetY = event.clientY;
  if (event.pointerType === 'touch') return;
  const i = nodeAt(event.clientX, event.clientY, R + 14);
  canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
  if (i !== pointerIdx) { pointerIdx = i; refresh(); }
});
canvas.addEventListener('pointerleave', () => {
  if (pointerIdx !== -1) { pointerIdx = -1; refresh(); }
});
canvas.addEventListener('click', event => {
  const i = nodeAt(event.clientX, event.clientY, R + (lastPointerType === 'touch' ? 26 : 14));
  if (i < 0) return;
  select(i);
  if (lastPointerType === 'touch') {
    pointerIdx = i;
    refresh();
    clearTimeout(touchTimer);
    touchTimer = window.setTimeout(() => { pointerIdx = -1; refresh(); }, 2800);
  }
});

sendButton.addEventListener('click', () => send(false));
slider.addEventListener('input', () => setMs(Number(slider.value)));
lessButton.addEventListener('click', () => setMs(ms[selected] - 10));
moreButton.addEventListener('click', () => setMs(ms[selected] + 10));
resetButton.addEventListener('click', () => { NODES.forEach((n, i) => { ms[i] = n.base; }); refresh(); });
addEventListener('keydown', event => {
  if (event.key === 'Escape') { pointerIdx = -1; listIdx = -1; refresh(); }
});

let layoutQueued = false;
function queueLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; layout(); });
}
addEventListener('resize', queueLayout);
new ResizeObserver(queueLayout).observe(dock);
new ResizeObserver(queueLayout).observe(title);

targetX = lightX = innerWidth / 2;
targetY = lightY = innerHeight * 0.55;
displayTotal = reduce ? totalMs() : 0;
layout();
refresh();
if (reduce) {
  draw();
} else {
  requestAnimationFrame(frame);
}
if (document.fonts) document.fonts.ready.then(queueLayout);
setTimeout(() => { page.dataset.phase = 'ready'; queueLayout(); }, reduce ? 0 : 350);
```

## File: `src/style.css`
SHA-256: `22917da674fd6ce73a6f0842e6e0ae841c8ae1a8c5f7e714f5f27b34cee45d4b`

```css
:root {
  --ink: #0a0605;
  --coal: #140c08;
  --ember: #ff7a2a;
  --amber: #ffc766;
  --red: #ff3b2f;
  --cream: #f6e6d0;
  --muted: #b39a82;
  --line: #ffffff1a;
  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", "DejaVu Serif", Georgia, serif;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --pad: clamp(20px, 4vw, 64px);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--ink); }
body { font-family: var(--mono); -webkit-font-smoothing: antialiased; }
button, input { font: inherit; color: inherit; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--cream);
  background:
    radial-gradient(70% 60% at 50% 55%, #2a1409 0%, #170b06 48%, var(--ink) 100%);
}
.page::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: radial-gradient(#ffffff0c 1px, transparent 1.2px);
  background-size: 28px 28px;
  mask-image: radial-gradient(75% 60% at 50% 52%, #000 0%, transparent 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.07; mix-blend-mode: screen; z-index: 6;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 0.85 0 0 0 0 0.7 0 0 0 1.6 -0.5'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
.page.is-hot::before { background-image: radial-gradient(#ff6a4a14 1px, transparent 1.2px); }

#map { position: absolute; inset: 0; z-index: 1; touch-action: manipulation; }

.logo, .role, .title, .readout, .dock, .hint {
  position: absolute; margin: 0; z-index: 3;
  opacity: 0; translate: 0 10px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo,
.page[data-phase="ready"] .role,
.page[data-phase="ready"] .title,
.page[data-phase="ready"] .readout,
.page[data-phase="ready"] .dock { opacity: 1; translate: 0 0; }
.page[data-phase="ready"] .hint { opacity: 0.55; translate: 0 0; }

.logo {
  top: 20px; left: var(--pad); color: var(--cream); text-decoration: none;
  font: 600 19px var(--serif); letter-spacing: -0.01em; font-style: italic;
}
.logo::before {
  content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 9px; border-radius: 50%;
  background: var(--ember); box-shadow: 0 0 10px 2px #ff7a2a99; vertical-align: 2px;
}
.logo:focus-visible, .pill:focus-visible { outline: 2px solid var(--amber); outline-offset: 4px; }
.role {
  top: 24px; right: var(--pad);
  font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
}

.title { top: 72px; left: var(--pad); max-width: min(560px, 52vw); transition-delay: 0.1s; }
h1 {
  margin: 0; font: 400 clamp(34px, 5.4vw, 84px)/0.98 var(--serif); letter-spacing: -0.03em;
  background: linear-gradient(180deg, #fff3e0 20%, #ffb866 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
}
h1 em { font-style: italic; }
.tagline { margin: 16px 0 0; font-size: clamp(12px, 1.1vw, 14px); letter-spacing: 0.04em; color: var(--muted); }

.readout { top: 66px; right: var(--pad); text-align: right; transition-delay: 0.2s; max-width: 340px; }
.r-label { margin: 0; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted); }
.r-total { margin: 2px 0 0; font: 400 clamp(52px, 6.4vw, 96px)/1 var(--serif); letter-spacing: -0.04em; color: var(--amber); font-variant-numeric: tabular-nums; transition: color 0.5s var(--ease), text-shadow 0.5s var(--ease); text-shadow: 0 0 40px #ff9a3c44; }
.r-total small { font: 400 14px var(--mono); letter-spacing: 0.08em; margin-left: 8px; color: var(--muted); }
.is-hot .r-total { color: #ff8a5a; text-shadow: 0 0 44px #ff3b2f66; }
.r-slow { margin: 10px 0 0; font-size: 12px; line-height: 1.5; color: var(--cream); }
.is-hot .r-slow { color: #ffb09a; }
.r-sent { margin: 4px 0 0; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.r-sent b { color: var(--cream); font-weight: 600; margin-left: 4px; }

.callout, .tip {
  position: absolute; z-index: 4; pointer-events: none; opacity: 0; transition: opacity 0.35s var(--ease);
}
.callout.on, .tip.on { opacity: 1; }
.callout {
  display: flex; align-items: center; gap: 10px; padding: 7px 12px; border-radius: 4px;
  background: #2a0b08e6; border: 1px solid #ff3b2f99; box-shadow: 0 0 28px -4px #ff3b2f88;
  font-size: 11px; letter-spacing: 0.04em; white-space: nowrap; color: #ffd9cf;
}
.callout b { color: #fff; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; font-size: 10.5px; }
.callout i { width: 7px; height: 7px; border-radius: 50%; background: var(--red); box-shadow: 0 0 10px var(--red); animation: beat 1.4s ease-in-out infinite; }
.callout::after {
  content: ""; position: absolute; left: var(--lx, 50%); width: 1px; height: 16px; background: linear-gradient(#ff3b2f, #ff3b2f00);
}
.callout.side::after { display: none; }
.callout.below::after { bottom: 100%; }
.callout.above::after { top: 100%; transform: scaleY(-1); }
@keyframes beat { 50% { opacity: 0.35; } }

.tip {
  width: 236px; padding: 12px 14px; border-radius: 6px; background: #1a0e09ec; border: 1px solid #ffc76644;
  box-shadow: 0 16px 40px -16px #000; backdrop-filter: blur(8px); z-index: 5;
}
.tip b { font: 600 17px var(--serif); color: var(--cream); }
.tip span { float: right; font-size: 12px; color: var(--amber); }
.tip p { margin: 6px 0 0; font-size: 11.5px; line-height: 1.5; color: var(--muted); clear: both; }

.dock {
  left: 50%; bottom: 56px; width: min(980px, calc(100% - 2 * var(--pad))); translate: -50% 10px;
  display: grid; gap: 10px; transition-delay: 0.35s;
}
.page[data-phase="ready"] .dock { translate: -50% 0; }

.nodes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.nodes button {
  all: unset; box-sizing: border-box; display: grid; grid-template-columns: auto 1fr; column-gap: 8px; row-gap: 2px; align-items: baseline;
  width: 100%; padding: 8px 10px; border-radius: 6px; cursor: pointer; border: 1px solid var(--line); background: #ffffff06;
  transition: background 0.25s var(--ease), border-color 0.25s var(--ease);
}
.nodes button:hover { background: #ffffff10; }
.nodes button:focus-visible { outline: 2px solid var(--amber); outline-offset: 2px; }
.nodes button[aria-pressed="true"] { border-color: #ffc766aa; background: #ffc76612; }
.nodes .n { font-size: 10px; color: var(--muted); }
.nodes .t { font-size: 12px; letter-spacing: 0.04em; color: var(--cream); }
.nodes .ms { grid-column: 2; font-size: 11px; color: var(--amber); font-variant-numeric: tabular-nums; }
.nodes button[data-heat="warm"] .ms { color: #ff9a4a; }
.nodes button[data-heat="hot"] .ms { color: #ff6a50; }
.nodes button[data-heat="hot"] { border-color: #ff3b2f66; }

.foot { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.inspector { display: flex; align-items: center; gap: 24px; min-width: 0; flex: 1; }
.insp-text { min-width: 0; flex: 1 1 200px; }
.insp-text h2 { margin: 0; font: 400 22px/1.1 var(--serif); font-style: italic; color: var(--cream); }
.insp-text p { margin: 4px 0 0; font-size: 11.5px; line-height: 1.45; color: var(--muted); max-width: 46ch; }

.stepper { display: flex; align-items: center; gap: 8px; flex: none; }
.stepper button {
  all: unset; box-sizing: border-box; width: 34px; height: 34px; display: grid; place-items: center; cursor: pointer;
  border-radius: 50%; border: 1px solid var(--line); font-size: 17px; line-height: 1; color: var(--cream);
  transition: background 0.25s var(--ease), opacity 0.25s;
}
.stepper button:hover:not(:disabled) { background: #ffffff14; }
.stepper button:disabled { opacity: 0.3; cursor: default; }
.stepper button.ghost { width: auto; padding: 0 10px; border-radius: 999px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.stepper button:focus-visible, .send:focus-visible, .stepper input:focus-visible { outline: 2px solid var(--amber); outline-offset: 3px; }
.stepper output { min-width: 58px; text-align: right; font: 400 20px var(--serif); color: var(--amber); font-variant-numeric: tabular-nums; }
.stepper input {
  --p: 15%; appearance: none; -webkit-appearance: none; width: 150px; height: 3px; border-radius: 2px; cursor: pointer;
  background: linear-gradient(90deg, var(--ember) var(--p), #ffffff22 var(--p));
}
.stepper input::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: var(--amber); border: 0; box-shadow: 0 0 12px #ffc766aa; }
.stepper input::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--amber); border: 0; box-shadow: 0 0 12px #ffc766aa; }

.send {
  all: unset; box-sizing: border-box; flex: none; cursor: pointer; padding: 14px 24px; border-radius: 999px;
  background: linear-gradient(180deg, #ffb866, #ff7a2a); color: #1a0a04; font: 700 12px var(--mono);
  letter-spacing: 0.14em; text-transform: uppercase; box-shadow: 0 0 36px -6px #ff7a2acc, inset 0 1px 0 #fff6;
  transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease);
}
.send:hover { transform: translateY(-1px); box-shadow: 0 0 46px -4px #ff7a2aee, inset 0 1px 0 #fff6; }
.send:active { transform: scale(0.97); }

.hint .narrow { display: none; }
.hint {
  left: 50%; bottom: 20px; translate: -50% 10px; white-space: nowrap; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;
  color: var(--muted); transition-delay: 0.6s;
}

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

@media (max-width: 1100px) {
  .nodes .n { display: none; }
  .nodes button { grid-template-columns: 1fr; }
  .nodes .ms { grid-column: 1; }
}

@media (max-width: 900px) {
  .title { max-width: calc(100% - 2 * var(--pad) - 290px); }
  .readout { max-width: 270px; }
  .insp-text p { display: none; }
  .inspector { gap: 14px; }
  .stepper input { width: 110px; }
}

@media (max-width: 760px) {
  .title { top: 56px; max-width: calc(100% - 2 * var(--pad) - 128px); }
  .tagline { margin-top: 8px; }
  .readout { top: 56px; max-width: none; }
  .r-total { font-size: 52px; }
  .r-total small { margin-left: 4px; font-size: 11px; }
  .r-slow { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .r-sent, .r-label { font-size: 10px; letter-spacing: 0.1em; }
  .role { display: none; }
  .foot { flex-direction: column-reverse; align-items: stretch; gap: 8px; }
  .inspector { gap: 10px; }
  .send { text-align: center; padding: 12px 20px; }
}

@media (max-width: 360px) {
  h1 { font-size: 26px; }
  .tagline { font-size: 10.5px; letter-spacing: 0.02em; }
}

@media (max-width: 600px) {
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
  .dock { bottom: 50px; gap: 8px; }
  .nodes { display: flex; overflow-x: auto; scrollbar-width: none; gap: 5px; }
  .nodes li { flex: 1 0 auto; }
  .nodes button { padding: 6px 10px; grid-template-columns: auto 1fr; column-gap: 6px; align-items: baseline; }
  .nodes .t { font-size: 11px; }
  .nodes .ms { grid-column: auto; font-size: 10px; }
  .inspector { flex-wrap: wrap; justify-content: space-between; }
  .insp-text { flex: 0 0 auto; }
  .insp-text h2 { font-size: 18px; }
  .stepper { gap: 6px; }
  .stepper button { width: 32px; height: 32px; }
  .stepper input { width: 84px; }
  .stepper output { min-width: 50px; font-size: 17px; }
  h1 { font-size: 30px; }
  .hint .wide { display: none; }
  .hint .narrow { display: inline; }
  .nodes { mask-image: linear-gradient(90deg, #000 88%, transparent); }
  .page[data-phase="ready"] .hint { translate: 0 0; }
  .callout { font-size: 10px; padding: 5px 9px; }
  .hint { display: none; }
}

@media (max-height: 500px) {
  .r-slow, .r-sent { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .insp-text { display: none; }
  .foot { justify-content: flex-end; }
  .inspector { flex: 0 1 auto; }
  .title { top: 54px; }
  h1 { font-size: 34px; }
  .tagline { margin-top: 6px; }
  .readout { top: 50px; }
  .r-total { font-size: 48px; }
  .dock { bottom: 14px; gap: 6px; }
  .hint { display: none; }
  .pill { bottom: 12px; }
  .insp-text p { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .title, .readout, .dock, .hint, .callout, .tip, .nodes button, .stepper button, .send, .r-total { transition: none; }
  .callout i { animation: none; }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `c92e962b49cfc58d984bf93194477601f8efed6147c25daae16d9c46f5fac9f2`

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
const total = page => page.locator('.page').getAttribute('data-total-ms').then(Number);

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#nodes li')).toHaveCount(6);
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
    for (const selector of ['h1', '.logo', '.dock', '.send', '.pill', '.readout']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    const readout = await page.locator('.readout').boundingBox();
    expect(title.y + title.height, 'title above controls').toBeLessThan(dock.y);
    const overlapsReadout = title.x < readout.x + readout.width && readout.x < title.x + title.width
      && title.y < readout.y + readout.height && readout.y < title.y + title.height;
    expect(overlapsReadout, 'title overlaps readout').toBe(false);
  });
}

test('send request fires a trail that reaches the end and updates the counter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-requests', '0');
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-requests', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-inflight', '1');
  await expect.poll(() => page.locator('.page').getAttribute('data-inflight')).toBe('0');
  await expect(page.locator('#sent')).toHaveText('1');
});

test('the stepper injects latency: the total and the culprit update live', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  expect(await total(page)).toBe(124);
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'database');
  await page.locator('#nodes').getByRole('button', { name: /Cache/ }).click();
  await page.getByRole('button', { name: /^Add 10 ms to Cache$/ }).click();
  await expect(page.locator('#value')).toHaveText('16 ms');
  expect(await total(page)).toBe(134);
  await page.locator('#slider').fill('200');
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'cache');
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'cache');
  await expect.poll(() => total(page)).toBe(318);
  await expect(page.locator('#callout')).toHaveClass(/on/);
  await expect(page.locator('#culprit')).toContainText('Cache');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(() => total(page)).toBe(124);
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'database');
  await expect(page.locator('#callout')).toHaveClass(/on/);
});

test('a slow hop turns the page hot, and a fast one cools it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveClass(/is-hot/);
  await expect(page.locator('#culprit')).toContainText('Database');
  await page.locator('#slider').fill('10');
  await expect(page.locator('.page')).toHaveAttribute('data-bottleneck', 'none');
  await expect(page.locator('.page')).not.toHaveClass(/is-hot/);
  await page.locator('#nodes').getByRole('button', { name: /Queue/ }).click();
  await page.locator('#slider').fill('120');
  await expect(page.locator('.page')).toHaveAttribute('data-slowest', 'queue');
  await expect(page.locator('.page')).toHaveClass(/is-hot/);
  await expect(page.locator('#culprit')).toContainText('Queue');
  await expect(page.locator('#nodes button').nth(5)).toHaveAttribute('data-heat', 'hot');
});

test('keyboard: the node list selects services and the slider keeps the state in step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const buttons = page.locator('#nodes button');
  await buttons.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'auth');
  await expect(page.locator('#insp-name')).toHaveText('Auth');
  await page.locator('#slider').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#value')).toHaveText('17 ms');
  expect(await total(page)).toBe(127);
  await buttons.nth(5).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'queue');
  await expect(buttons.nth(5)).toHaveAttribute('aria-pressed', 'true');
});

test('pointer: hovering a node shows what it does, and clicking it selects it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const map = page.locator('#map');
  const index = 2;
  const x = await page.locator('#nodes button').nth(index).getAttribute('data-x');
  const y = await page.locator('#nodes button').nth(index).getAttribute('data-y');
  const box = await map.boundingBox();
  await page.mouse.move(box.x + Number(x), box.y + Number(y));
  await expect(page.locator('#tip')).toHaveClass(/on/);
  await expect(page.locator('#tip-name')).toHaveText('API');
  await expect(page.locator('#tip-desc')).toContainText('business logic');
  await page.mouse.click(box.x + Number(x), box.y + Number(y));
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'api');
  await page.mouse.move(box.x + 700, box.y + 40);
  await expect(page.locator('#tip')).not.toHaveClass(/on/);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, sends without animating, and the transitions are off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await total(page)).toBe(124);
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-completed', '1');
    await expect(page.locator('.page')).toHaveAttribute('data-inflight', '0');
    await page.locator('#slider').fill('200');
    await expect.poll(() => total(page)).toBe(260);
    const transition = await page.locator('.dock').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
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
