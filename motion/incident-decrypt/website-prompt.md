# The Incident Timeline — Cybersecurity Analyst motion portfolio prompt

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

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/incident-decrypt/website-prompt.md ./rebuilds/incident-decrypt` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `4c18e670e2403e33a55d5fd5d57488a84cd1e24f59bb2c9c855ec24ccc185036`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#030504" />
    <meta name="description" content="A breach timeline whose events are ciphertext until you scrub to them. Drag the scan line and watch the evidence decrypt." />
    <title>Morgan Ellis — The Incident Timeline</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-event-index="0" data-decrypted="0" data-filter="all" data-verify="idle" data-scrub="idle">
      <div class="sweep" aria-hidden="true"></div>
      <div class="grain" aria-hidden="true"></div>
      <a class="logo" href="./">Morgan Ellis</a>
      <p class="role">Cybersecurity Analyst</p>

      <div class="deck">
      <header class="title">
        <p class="kicker">Case INC-0314 · Finance network</p>
        <h1 aria-label="The Incident Timeline"><span class="ln">The Incident</span><span class="ln">Timeline</span></h1>
        <p class="tagline">Show your evidence.<i class="caret" aria-hidden="true"></i></p>
      </header>

      <section class="readout" id="readout" data-state="cipher" data-sev="low" aria-label="Focused event">
        <div class="r-top">
          <span class="r-id" id="f-id">EVT-0001</span>
          <span class="chip" id="chip">Encrypted</span>
        </div>
        <dl class="r-meta">
          <div><dt>time</dt><dd id="f-time"></dd></div>
          <div><dt>source</dt><dd id="f-source"></dd></div>
          <div><dt>severity</dt><dd class="sev"><span id="f-sev"></span><span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span></dd></div>
        </dl>
        <h2 class="r-title" id="f-title"></h2>
        <p class="r-detail" id="f-detail"></p>
        <div class="r-hash">
          <div class="hrow"><span class="hlabel">SHA-256</span><div class="bar" aria-hidden="true"><i id="bar"></i></div></div>
          <code class="hash" id="f-hash"></code>
        </div>
        <div class="r-verify">
          <button class="btn" id="verify" type="button">Verify hash</button>
          <p class="verdict" id="verdict" aria-live="polite">Sealed record. Scrub to decrypt.</p>
        </div>
      </section>

      <section class="timeline" aria-labelledby="tl-title">
        <div class="tl-head">
          <h2 class="tl-title" id="tl-title">Timeline · 2026-03-14 · UTC</h2>
          <p class="hint">Drag the scan line · ← → Home End</p>
        </div>
        <div class="tools">
          <div class="filters" role="group" aria-label="Filter by severity">
            <span class="flabel">Severity</span>
            <button type="button" data-f="all" aria-pressed="true">All<b>8</b></button>
            <button type="button" data-f="low" aria-pressed="false">Low<b>2</b></button>
            <button type="button" data-f="med" aria-pressed="false">Med<b>2</b></button>
            <button type="button" data-f="high" aria-pressed="false">High<b>2</b></button>
            <button type="button" data-f="crit" aria-pressed="false">Crit<b>2</b></button>
          </div>
          <p class="count"><b id="count" aria-live="polite">0 of 8 decrypted</b><button class="link" id="relock" type="button">Re-encrypt</button></p>
        </div>
        <div class="track" id="track">
          <div class="rail" id="rail" role="slider" tabindex="0" aria-label="Scrub the incident timeline" aria-valuemin="1" aria-valuemax="8" aria-valuenow="1" aria-valuetext="Event 1 of 8, encrypted"></div>
          <div class="line" aria-hidden="true"></div>
          <div class="fill" aria-hidden="true"></div>
          <div class="beam" aria-hidden="true"><span class="stamp" id="stamp">02:14:07Z</span></div>
          <div class="markers" id="markers"></div>
        </div>
      </section>
      </div>

      <p class="sr" id="announce" aria-live="polite"></p>
      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `e4df86d521bbb5b205c84a222fdbef754a6a38094450666f636ef0538121e81c`

```json
{
  "name": "motion-incident-decrypt",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-incident-decrypt",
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
SHA-256: `e3c6bf390cc864ec1e980ebffdf31118e8702a0d372538f51fec4ba84a611811`

```json
{
  "name": "motion-incident-decrypt",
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

## File: `src/data.ts`
SHA-256: `dc4d96b7571908b5a3fcfadfdd83b317233f25af76df50753cf9a01ff0edbe24`

```typescript
import { sha256 } from './sha256';

export type Severity = 'low' | 'med' | 'high' | 'crit';

export interface IncidentEvent {
  id: string;
  date: string;
  time: string;
  source: string;
  severity: Severity;
  title: string;
  detail: string;
  hash: string;
  seconds: number;
}

const raw: Array<Omit<IncidentEvent, 'id' | 'hash' | 'seconds' | 'date'>> = [
  { time: '02:14:07Z', source: 'idp-auth', severity: 'low', title: 'Credential stuffing', detail: '41 failed logins against svc-backup from 203.0.113.58 in three minutes.' },
  { time: '02:19:33Z', source: 'idp-auth', severity: 'med', title: 'Account takeover', detail: 'svc-backup signs in from 203.0.113.58 after a lockout reset. Legacy auth, so MFA never ran.' },
  { time: '02:26:48Z', source: 'edr-agent', severity: 'med', title: 'Encoded PowerShell', detail: 'powershell -enc spawned by outlook.exe on FIN-WS-014. Payload staged in the temp folder.' },
  { time: '02:41:15Z', source: 'dc-01', severity: 'high', title: 'Kerberoasting', detail: 'Service tickets requested for six accounts in 40 seconds, all from FIN-WS-014.' },
  { time: '03:02:09Z', source: 'file-srv', severity: 'high', title: 'Bulk file read', detail: '12,904 files read from the finance share in nine minutes, all by svc-backup.' },
  { time: '03:17:36Z', source: 'fw-egress', severity: 'crit', title: 'Data exfiltration', detail: '4.1 GB sent to 203.0.113.58:443 over TLS. The egress alert threshold was 500 MB.' },
  { time: '03:22:50Z', source: 'backup-01', severity: 'crit', title: 'Backups destroyed', detail: 'Backup catalog deleted and shadow copies purged. Recovery points before 03:22Z are gone.' },
  { time: '03:29:04Z', source: 'soc-pager', severity: 'low', title: 'Containment', detail: 'FIN-WS-014 isolated, svc-backup disabled, credentials rotated. Evidence preserved.' },
];

export const DATE = '2026-03-14';

export const canonical = (event: Omit<IncidentEvent, 'hash' | 'seconds'>) =>
  [event.id, `${event.date}T${event.time}`, event.source, event.severity, event.title, event.detail].join('|');

export const events: IncidentEvent[] = raw.map((entry, index) => {
  const id = `EVT-${String(index + 1).padStart(4, '0')}`;
  const base = { ...entry, id, date: DATE };
  const [h, m, s] = entry.time.slice(0, 8).split(':').map(Number);
  return { ...base, hash: sha256(canonical(base)), seconds: h * 3600 + m * 60 + s };
});

export const severityLabel: Record<Severity, string> = { low: 'LOW', med: 'MED', high: 'HIGH', crit: 'CRIT' };
```

## File: `src/main.ts`
SHA-256: `741d53a71f4c6447a5bd4dc3fbd1d69e15796e3debb4a77880d7b751688dad48`

```typescript
import './style.css';
import { events, severityLabel, type IncidentEvent, type Severity } from './data';
import { Field, GLYPHS, HEX } from './scramble';

type Filter = 'all' | Severity;
type VerifyState = 'idle' | 'running' | 'ok' | 'blocked';

interface Entry {
  event: IncidentEvent;
  index: number;
  pos: number;
  time: Field;
  source: Field;
  sev: Field;
  title: Field;
  detail: Field;
  hash: Field;
  fields: Field[];
  marker: HTMLElement;
  ttl: HTMLElement;
}

const N = events.length;
const STEP = 1 / (N - 1);
const LANE = 28;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CHIP = { cipher: 'Encrypted', decoding: 'Decrypting', clear: 'Decrypted' } as const;

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const page = $('.page');
const track = $('#track');
const rail = $('#rail');
const markerHost = $('#markers');
const stamp = $('#stamp');
const count = $('#count');
const relock = $<HTMLButtonElement>('#relock');
const verifyButton = $<HTMLButtonElement>('#verify');
const verdict = $('#verdict');
const readout = $('#readout');
const bar = $('#bar');
const announce = $('#announce');
const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.filters button'));
const out = {
  id: $('#f-id'),
  chip: $('#chip'),
  time: $('#f-time'),
  source: $('#f-source'),
  sev: $('#f-sev'),
  title: $('#f-title'),
  detail: $('#f-detail'),
  hash: $('#f-hash'),
};

const group = (hash: string) => hash.match(/.{1,8}/g)!.join(' ');
const pad = (n: number) => String(n).padStart(2, '0');

const entries: Entry[] = events.map((event, index) => {
  const seed = (index + 1) * 7919;
  const marker = document.createElement('div');
  marker.className = 'mk';
  marker.dataset.row = index % 2 ? 'down' : 'up';
  marker.dataset.sev = event.severity;
  marker.style.setProperty('--pos', (index * STEP).toFixed(4));
  marker.innerHTML = `<span class="dot"></span><span class="lab"><b>${pad(index + 1)}</b> <span class="ttl"></span></span>`;
  markerHost.append(marker);
  const time = new Field(event.time, seed + 1);
  const source = new Field(event.source, seed + 2);
  const sev = new Field(severityLabel[event.severity], seed + 3);
  const title = new Field(event.title, seed + 4, GLYPHS, 0.6);
  const detail = new Field(event.detail, seed + 5);
  const hash = new Field(group(event.hash), seed + 6, HEX);
  return {
    event, index, pos: index * STEP,
    time, source, sev, title, detail, hash,
    fields: [time, source, sev, title, detail, hash],
    marker,
    ttl: marker.querySelector<HTMLElement>('.ttl')!,
  };
});

let live = false;
let dragging = false;
let clock = 0;
let scrub = 0;
let target = 0;
let focus = 0;
let lastFocus = -1;
let filter: Filter = 'all';
let verifyState: VerifyState = 'idle';
let verifying: { field: Field; index: number } | null = null;

const indexOf = (position: number) => Math.min(N - 1, Math.max(0, Math.round(position * (N - 1))));
const visible = (index: number) => filter === 'all' || entries[index].event.severity === filter;

function nearestVisible(index: number) {
  for (let d = 0; d < N; d++) {
    if (index - d >= 0 && visible(index - d)) return index - d;
    if (index + d < N && visible(index + d)) return index + d;
  }
  return index;
}

function stepVisible(from: number, direction: number) {
  let i = from + direction;
  while (i >= 0 && i < N && !visible(i)) i += direction;
  return i >= 0 && i < N ? i : from;
}

function snap() {
  target = nearestVisible(indexOf(target)) * STEP;
}

function decodeDue() {
  let launched = 0;
  for (const entry of entries) {
    if (entry.title.begun || scrub < entry.pos - STEP / 2) continue;
    for (const field of entry.fields) field.begin(clock + launched * 0.07, reduce);
    launched++;
  }
}

function setText(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

function pointToTarget(clientX: number) {
  const box = track.getBoundingClientRect();
  const x0 = box.left + LANE;
  const x1 = box.right - LANE;
  target = Math.min(1, Math.max(0, (clientX - x0) / (x1 - x0)));
}

function describe(index: number) {
  const entry = entries[index];
  return `Event ${index + 1} of ${N}${entry.title.begun ? `, ${entry.event.title}, ${severityLabel[entry.event.severity]}` : ', encrypted'}`;
}

function verdictText(entry: Entry) {
  if (verifyState === 'running') return 'Recomputing SHA-256 over the sealed fields…';
  if (verifyState === 'ok') return `Verified. Recomputed digest matches ${entry.event.id}.`;
  if (verifyState === 'blocked') return 'Decrypt this record before verifying. Scrub to it.';
  return entry.title.begun ? 'Sealed, not yet verified. Press Verify hash.' : 'Sealed record. Scrub to decrypt it.';
}

function render() {
  const entry = entries[focus];
  if (focus !== lastFocus) {
    lastFocus = focus;
    verifying = null;
    verifyState = 'idle';
    page.dataset.eventIndex = String(focus);
  }
  if (verifying && verifying.field.state(clock) === 'clear') {
    verifying = null;
    verifyState = 'ok';
  }
  if (verifyState === 'blocked' && entry.title.begun) verifyState = 'idle';

  const decoded = entries.filter(item => item.title.begun).length;
  page.dataset.decrypted = String(decoded);
  page.dataset.verify = verifyState;
  page.dataset.filter = filter;
  setText(count, `${decoded} of ${N} decrypted`);

  const state = entry.detail.state(clock);
  readout.dataset.state = state;
  readout.dataset.sev = state === 'cipher' ? '' : entry.event.severity;
  setText(out.chip, CHIP[state]);
  setText(out.id, entry.event.id);
  setText(out.time, entry.time.value(clock));
  setText(out.source, entry.source.value(clock));
  setText(out.sev, entry.sev.value(clock));
  setText(out.title, entry.title.value(clock));
  setText(out.detail, entry.detail.value(clock));
  const hashField = verifying ? verifying.field : entry.hash;
  setText(out.hash, hashField.value(clock));
  bar.style.setProperty('--p', hashField.progress(clock).toFixed(3));
  setText(verdict, verdictText(entry));
  verifyButton.disabled = verifyState === 'running';

  track.style.setProperty('--p', scrub.toFixed(4));
  setText(stamp, `SCAN ${pad(focus + 1)}/${N}`);
  const valuetext = `Event ${focus + 1} of ${N}, ${entry.title.begun ? (entry.title.state(clock) === 'clear' ? 'decrypted' : 'decrypting') : 'encrypted'}`;
  if (rail.getAttribute('aria-valuetext') !== valuetext) {
    rail.setAttribute('aria-valuenow', String(focus + 1));
    rail.setAttribute('aria-valuetext', valuetext);
  }

  entries.forEach((item, i) => {
    setText(item.ttl, item.title.value(clock));
    item.marker.dataset.begun = String(item.title.begun);
    item.marker.dataset.hidden = String(!visible(i));
    item.marker.dataset.focus = String(i === focus);
  });
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  const wall = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  clock += wall;
  if (reduce) scrub = target;
  else scrub += (target - scrub) * (1 - Math.exp(-dt * (dragging ? 18 : 9)));
  if (live) decodeDue();
  focus = nearestVisible(indexOf(scrub));
  render();
  requestAnimationFrame(frame);
}

let previous = performance.now();

for (const entry of entries) entry.marker.dataset.begun = 'false';

track.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  dragging = true;
  page.dataset.scrub = 'dragging';
  rail.focus({ preventScroll: true });
  pointToTarget(event.clientX);
  event.preventDefault();
});

addEventListener('pointermove', event => {
  if (dragging) pointToTarget(event.clientX);
});

function release() {
  if (!dragging) return;
  dragging = false;
  page.dataset.scrub = 'idle';
  snap();
  announce.textContent = describe(nearestVisible(indexOf(target)));
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);

rail.addEventListener('keydown', event => {
  const current = nearestVisible(indexOf(target));
  let next: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = stepVisible(current, 1);
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = stepVisible(current, -1);
  else if (event.key === 'Home') next = nearestVisible(0);
  else if (event.key === 'End') next = nearestVisible(N - 1);
  if (next === null) return;
  event.preventDefault();
  target = next * STEP;
  announce.textContent = describe(next);
});

filterButtons.forEach(button => {
  button.addEventListener('click', () => {
    filter = button.dataset.f as Filter;
    filterButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    snap();
    const shown = entries.filter((_, i) => visible(i)).length;
    announce.textContent = `${filter === 'all' ? 'All severities' : severityLabel[filter]}: ${shown} events shown.`;
  });
});

verifyButton.addEventListener('click', () => {
  const entry = entries[focus];
  if (verifyState === 'running') return;
  if (!entry.title.begun) {
    verifyState = 'blocked';
    return;
  }
  verifyState = 'running';
  const field = new Field(group(entry.event.hash), (focus + 1) * 104729, HEX, 1.2, 0.035, 0.25);
  field.begin(clock, reduce);
  verifying = { field, index: focus };
});

relock.addEventListener('click', () => {
  for (const entry of entries) for (const field of entry.fields) field.reset();
  verifying = null;
  verifyState = 'idle';
  scrub = 0;
  target = 0;
  announce.textContent = 'Record re-encrypted. Scrub to decrypt.';
});

setTimeout(() => {
  live = true;
  page.dataset.phase = 'ready';
}, reduce ? 0 : 350);

render();
requestAnimationFrame(frame);
```

## File: `src/scramble.ts`
SHA-256: `2ac2f6de3e6d52c7547bcd38baa5587800fbf8b134091a31f637e96be0a338da`

```typescript
export const GLYPHS = '0123456789abcdefABCDEF#$%&*+<>/\\|=~?!@^';
export const HEX = '0123456789abcdef';

const mix = (a: number, b: number, c: number) => {
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  return x >>> 0;
};

export const glyph = (seed: number, i: number, bucket: number, pool = GLYPHS) => pool[mix(seed, i, bucket) % pool.length];
export const hexGlyph = (seed: number, i: number, bucket: number) => glyph(seed, i, bucket, HEX);

export type FieldState = 'cipher' | 'decoding' | 'clear';

/** Text that is ciphertext until decoded, one character at a time, left to right. */
export class Field {
  private start: number | null = null;
  private readonly offsets: number[];
  private readonly total: number;
  private readonly base: string;

  constructor(
    readonly text: string,
    private readonly seed: number,
    private readonly pool = GLYPHS,
    span = 1.05,
    maxStep = 0.02,
    jitter = 0.2,
  ) {
    const step = Math.min(maxStep, span / Math.max(text.length, 1));
    this.offsets = Array.from(text, (_, i) => i * step + ((mix(seed, i, 77) % 1000) / 1000) * jitter);
    this.total = Math.max(0, ...this.offsets) + 0.08;
    this.base = Array.from(text, (c, i) => (c === ' ' ? ' ' : glyph(seed, i, 0, pool))).join('');
  }

  begin(at: number, instant = false) {
    if (this.start === null) this.start = instant ? at - this.total : at;
  }

  reset() {
    this.start = null;
  }

  get begun() {
    return this.start !== null;
  }

  progress(clock: number) {
    if (this.start === null) return 0;
    return Math.min(1, Math.max(0, (clock - this.start) / this.total));
  }

  state(clock: number): FieldState {
    if (this.start === null || clock < this.start) return 'cipher';
    return clock >= this.start + this.total ? 'clear' : 'decoding';
  }

  value(clock: number): string {
    const state = this.state(clock);
    if (state === 'clear') return this.text;
    let out = '';
    if (state === 'cipher') {
      const bucket = Math.floor(clock * 7);
      for (let i = 0; i < this.text.length; i++) {
        if (this.text[i] === ' ') out += ' ';
        else out += mix(this.seed, i, bucket + 9000) % 100 < 9 ? glyph(this.seed, i, bucket, this.pool) : this.base[i];
      }
      return out;
    }
    const bucket = Math.floor(clock * 30);
    const age = clock - (this.start ?? 0);
    for (let i = 0; i < this.text.length; i++) {
      if (this.text[i] === ' ') out += ' ';
      else out += age >= this.offsets[i] ? this.text[i] : glyph(this.seed, i, bucket, this.pool);
    }
    return out;
  }
}
```

## File: `src/sha256.ts`
SHA-256: `6f09cb60a5c30f745bc6747f2aae2bb411255cba2e5b09444cfa9219d89b5290`

```typescript
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const length = bytes.length;
  const padded = ((length + 9 + 63) >> 6) << 6;
  const buffer = new Uint8Array(padded);
  buffer.set(bytes);
  buffer[length] = 0x80;
  const view = new DataView(buffer.buffer);
  view.setUint32(padded - 8, Math.floor((length * 8) / 2 ** 32));
  view.setUint32(padded - 4, (length * 8) >>> 0);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < padded; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K[i] + w[i]) | 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return Array.from(h, value => value.toString(16).padStart(8, '0')).join('');
}
```

## File: `src/style.css`
SHA-256: `68bad047954e1937e3cff2edc87a9aa31dccb8feb3ec0d1d2270dfce83fcae4e`

```css
:root {
  --night: #030504;
  --ink: #06100a;
  --phos: #7dff9c;
  --phos-hi: #d4ffe0;
  --phos-dim: #3fa866;
  --phos-faint: #17402a;
  --muted: #6f9a7d;
  --body: #a9d8b6;
  --alert: #ff2e8b;
  --line: rgba(125, 255, 156, 0.18);
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --lane: 28px;
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--night); }
body { font-family: var(--mono); -webkit-font-smoothing: antialiased; }
button, input { font: inherit; color: inherit; }
p, h1, h2, dl, dd { margin: 0; }
::selection { background: var(--phos); color: var(--night); }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--phos); font-size: 13px; line-height: 1.5;
  background:
    radial-gradient(70% 62% at 50% 38%, #0a1a10 0%, #050a07 58%, var(--night) 100%);
  touch-action: pan-y;
}
.page::before {
  content: ""; position: absolute; inset: 0; z-index: 4; pointer-events: none; opacity: 0.55;
  background-image: repeating-linear-gradient(to bottom, transparent 0 2px, #00000059 2px 3px);
}
.page::after {
  content: ""; position: absolute; inset: 0; z-index: 4; pointer-events: none;
  background:
    radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, #000000a6 100%);
}
.grain {
  position: absolute; inset: 0; z-index: 4; pointer-events: none; opacity: 0.05; mix-blend-mode: screen;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.49 0 0 0 0 1 0 0 0 0 0.61 0 0 0 1.4 -0.4'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
.sweep {
  position: absolute; left: 0; right: 0; top: -200px; height: 200px; z-index: 3; pointer-events: none;
  background: linear-gradient(180deg, transparent, #7dff9c0d 50%, transparent);
  animation: sweep 11s linear infinite;
}
@keyframes sweep { to { translate: 0 calc(100dvh + 200px); } }

.logo, .role, .deck, .pill { z-index: 5; }
.logo, .role {
  position: absolute; margin: 0;
  opacity: 0; translate: 0 8px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo, .page[data-phase="ready"] .role { opacity: 1; translate: 0 0; }

.logo {
  top: 20px; left: clamp(20px, 4vw, 64px); color: var(--phos-hi); text-decoration: none;
  font-weight: 700; font-size: 14px; letter-spacing: 0.04em;
}
.logo::before {
  content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 10px; vertical-align: 1px;
  background: var(--phos); box-shadow: 0 0 10px var(--phos);
}
.role {
  top: 22px; right: clamp(20px, 4vw, 64px);
  font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
}

.deck {
  position: absolute; top: 96px; bottom: 56px; left: clamp(20px, 4vw, 64px); right: clamp(20px, 4vw, 64px);
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 420px); grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas: "title readout" "timeline timeline";
  column-gap: 48px; row-gap: 24px;
}
.title, .readout, .timeline {
  opacity: 0; translate: 0 10px; transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .title, .page[data-phase="ready"] .readout, .page[data-phase="ready"] .timeline { opacity: 1; translate: 0 0; }
.page[data-phase="ready"] .readout { transition-delay: 0.12s; }
.page[data-phase="ready"] .timeline { transition-delay: 0.24s; }

.title { grid-area: title; align-self: start; min-width: 0; }
.kicker {
  font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted);
}
h1 {
  margin: 16px 0 0; font-weight: 700; font-size: clamp(40px, 5.8vw, 88px); line-height: 0.94; letter-spacing: -0.045em;
  color: var(--phos-hi); text-shadow: 0 0 28px #7dff9c40, 0 0 2px #7dff9c60;
}
h1 .ln { display: block; white-space: nowrap; }
.tagline {
  margin-top: 20px; font-size: clamp(16px, 1.45vw, 21px); letter-spacing: -0.01em; color: #9fd6ae;
}
.caret {
  display: inline-block; width: 0.5em; height: 1em; margin-left: 6px; vertical-align: -0.12em; background: var(--phos);
  box-shadow: 0 0 10px var(--phos); animation: blink 1.1s steps(1) infinite;
}
@keyframes blink { 50% { opacity: 0; } }

.readout {
  grid-area: readout; justify-self: end; width: 100%; max-width: 420px; align-self: start;
  padding: 18px 20px 20px; border: 1px solid var(--line); border-radius: 6px;
  background: linear-gradient(180deg, #08160dcc, #040a06d9);
  box-shadow: 0 0 0 1px #00000099, 0 0 48px -14px #7dff9c40;
  backdrop-filter: blur(6px);
}
.readout[data-sev="crit"] { border-color: #ff2e8b66; box-shadow: 0 0 0 1px #00000099, 0 0 48px -14px #ff2e8b59; }
.r-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.r-id { font-size: 12px; letter-spacing: 0.08em; color: var(--muted); }
.chip {
  font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; padding: 3px 7px; border-radius: 3px;
  border: 1px solid #3fa86680; color: var(--phos-dim); white-space: nowrap;
}
.readout[data-state="decoding"] .chip { color: var(--phos); border-color: var(--phos); animation: blink 0.5s steps(1) infinite; }
.readout[data-state="clear"] .chip { color: var(--phos-hi); border-color: var(--phos); background: #7dff9c1a; }

.r-meta {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
  margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--line);
}
.r-meta dt { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); }
.r-meta dd { margin-top: 4px; min-height: 1.5em; font-size: 13px; color: var(--phos-hi); white-space: nowrap; overflow: hidden; text-overflow: clip; }
.sev { display: flex; align-items: center; gap: 8px; }
.meter { display: inline-flex; gap: 3px; }
.meter i { width: 5px; height: 11px; background: #17402a; border-radius: 1px; }
.readout[data-sev="low"] .meter i:nth-child(-n+1),
.readout[data-sev="med"] .meter i:nth-child(-n+2),
.readout[data-sev="high"] .meter i:nth-child(-n+3),
.readout[data-sev="crit"] .meter i { background: var(--phos); }
.readout[data-sev="crit"] .meter i { background: var(--alert); box-shadow: 0 0 8px #ff2e8b80; }
.readout[data-sev="crit"] #f-sev { color: var(--alert); }

.r-title { margin-top: 18px; font-size: 17px; font-weight: 700; line-height: 1.3; letter-spacing: -0.01em; color: var(--phos-hi); min-height: 1.3em; }
.r-detail { margin-top: 8px; font-size: 12.5px; line-height: 1.6; color: var(--body); min-height: 3.2em; }

.dec { transition: color 0.3s var(--ease); }
.readout[data-state="cipher"] .dec { color: var(--phos-dim); opacity: 0.8; }
.readout[data-state="decoding"] .dec { color: #c2ffd2; }

.r-hash { margin-top: 14px; }
.hrow { display: flex; align-items: center; gap: 12px; }
.hlabel { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); white-space: nowrap; }
.bar { position: relative; flex: 1; height: 2px; background: #7dff9c1f; overflow: hidden; }
.bar i { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--p, 0) * 100%); background: var(--phos); box-shadow: 0 0 8px var(--phos); }
.hash {
  display: block; margin-top: 8px; font-family: var(--mono); font-size: 11px; line-height: 1.55;
  color: var(--phos-dim); overflow-wrap: anywhere; min-height: 3.1em;
}
.readout[data-state="clear"] .hash { color: var(--body); }

.r-verify { display: flex; align-items: center; gap: 14px; margin-top: 14px; flex-wrap: wrap; }
.btn {
  padding: 9px 14px; border-radius: 4px; border: 1px solid #7dff9c80; background: #7dff9c14;
  color: var(--phos-hi); font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer;
  transition: background 0.25s var(--ease), border-color 0.25s var(--ease);
}
.btn:hover { background: #7dff9c29; border-color: var(--phos); }
.btn:focus-visible, .rail:focus-visible, .filters button:focus-visible, .link:focus-visible, .logo:focus-visible, .pill:focus-visible {
  outline: 2px solid var(--phos-hi); outline-offset: 3px;
}
.verdict { font-size: 11.5px; line-height: 1.4; color: var(--muted); min-width: 0; }
.page[data-verify="ok"] .verdict { color: var(--phos); }

.timeline { grid-area: timeline; align-self: end; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.tl-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.tl-title { font-size: 11px; font-weight: 400; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted); }
.hint { font-size: 11px; letter-spacing: 0.06em; color: var(--muted); }
.tools { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; }
.filters { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.flabel { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); margin-right: 4px; }
.filters button {
  padding: 5px 9px; border-radius: 4px; border: 1px solid #7dff9c33; background: transparent; cursor: pointer;
  color: var(--body); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;
  transition: background 0.25s var(--ease), border-color 0.25s var(--ease), color 0.25s var(--ease);
}
.filters button b { margin-left: 6px; font-weight: 400; color: var(--muted); }
.filters button:hover { border-color: #7dff9c80; }
.filters button[aria-pressed="true"] { background: #7dff9c1f; border-color: var(--phos); color: var(--phos-hi); }
.filters button[aria-pressed="true"] b { color: var(--phos); }
.count { font-size: 11px; color: var(--muted); letter-spacing: 0.04em; white-space: nowrap; }
.count b { font-weight: 700; color: var(--phos); }
.link {
  margin-left: 12px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--phos);
  font-size: 11px; letter-spacing: 0.04em; text-decoration: underline; text-underline-offset: 3px;
}

.track {
  position: relative; height: 128px; touch-action: none; cursor: grab; user-select: none;
  border-top: 1px solid #7dff9c14; border-bottom: 1px solid #7dff9c14;
  --p: 0;
}
.page[data-scrub="dragging"] .track { cursor: grabbing; }
.rail { position: absolute; inset: 0; outline-offset: -2px; border-radius: 4px; }
.line, .fill {
  position: absolute; left: var(--lane); top: 64px; height: 1px;
}
.line { width: calc(100% - var(--lane) * 2); background: #7dff9c33; }
.fill {
  width: calc((100% - var(--lane) * 2) * var(--p)); height: 2px; top: 63px; background: var(--phos);
  box-shadow: 0 0 10px #7dff9c99;
}
.beam {
  position: absolute; top: 0; bottom: 0; width: 1px; pointer-events: none;
  left: calc(var(--lane) + (100% - var(--lane) * 2) * var(--p));
  background: linear-gradient(180deg, transparent, var(--phos) 14%, var(--phos) 86%, transparent);
  box-shadow: 0 0 10px 1px #7dff9c66;
}
.beam::before {
  content: ""; position: absolute; top: 0; bottom: 0; left: -22px; width: 44px;
  background: linear-gradient(90deg, transparent, #7dff9c1a, transparent);
}
.stamp {
  position: absolute; top: 0; left: 0; transform: translateX(-50%); white-space: nowrap;
  font-size: 10px; letter-spacing: 0.08em; color: var(--phos-hi); background: var(--night);
  padding: 2px 6px; border: 1px solid #7dff9c66; border-radius: 3px;
}

.markers { position: absolute; inset: 0; }
.mk {
  position: absolute; top: 64px; left: calc(var(--lane) + (100% - var(--lane) * 2) * var(--pos)); width: 0; height: 0;
  transition: opacity 0.4s var(--ease);
}
.mk[data-hidden="true"] { opacity: 0.2; }
.mk .dot {
  position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; border: 1px solid var(--phos-dim);
  background: var(--night); rotate: 45deg; transition: background 0.4s var(--ease), border-color 0.4s var(--ease), box-shadow 0.4s var(--ease), scale 0.3s var(--ease);
}
.mk[data-begun="true"] .dot { background: var(--phos); border-color: var(--phos); box-shadow: 0 0 10px #7dff9c80; }
.mk[data-sev="crit"][data-begun="true"] .dot { background: var(--alert); border-color: var(--alert); box-shadow: 0 0 12px #ff2e8b99; }
.mk[data-sev="crit"] .dot { border-color: #ff2e8b99; }
.mk[data-focus="true"] .dot { scale: 1.5; }
.mk::after {
  content: ""; position: absolute; left: -1px; width: 1px; top: -22px; height: 12px; background: #7dff9c2e;
}
.mk[data-row="up"]::after { top: 6px; height: 0; }
.mk .lab {
  position: absolute; left: 0; transform: translateX(-50%); white-space: nowrap;
  font-size: 10px; letter-spacing: 0.04em; color: var(--phos-dim);
}
.mk[data-row="up"] .lab { bottom: 16px; }
.mk[data-row="down"] .lab { top: 16px; }
.mk .lab { padding: 0 4px; background: var(--night); }
.mk:first-child .lab { transform: none; left: -5px; }
.mk:last-child .lab { transform: translateX(calc(-100% + 5px)); }
.mk[data-begun="true"] .lab { color: var(--phos-hi); }
.mk[data-focus="true"] .lab { color: var(--phos); text-shadow: 0 0 8px #7dff9c80; }
.mk[data-sev="crit"][data-begun="true"] .lab { color: var(--alert); }

.sr {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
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

@media (max-width: 899px) and (min-height: 561px) {
  .role { display: none; }
  .deck {
    top: 64px; left: 20px; right: 20px; bottom: 56px;
    grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr);
    grid-template-areas: "title" "readout" "timeline";
    row-gap: 16px;
  }
  .readout { justify-self: stretch; max-width: none; }
  .timeline { align-self: end; }
  h1 { font-size: clamp(34px, 9vw, 56px); }
  .tagline { margin-top: 12px; }
  .track { height: 112px; }
  .line, .fill { top: 56px; }
  .fill { top: 55px; }
  .mk { top: 56px; }
  .beam { }
  .tl-head .hint { display: none; }
  .filters button b { display: none; }
}

@media (max-width: 599px) and (min-height: 561px) {
  .flabel { display: none; }
  .r-detail { min-height: 0; }
  .pill { bottom: 12px; left: auto; right: 12px; padding: 6px 9px; font-size: 11px; }
  .page { overflow-y: auto; }
  .deck {
    position: relative; top: auto; bottom: auto; left: auto; right: auto; min-height: 100%;
    padding: 64px 20px 72px; grid-template-rows: auto;
  }
  .mk .ttl { display: none; }
  .mk[data-focus="true"] .ttl { display: inline; }
  .timeline { align-self: stretch; padding-bottom: 64px; }
  .readout { padding: 14px 16px 16px; }
  .r-detail { font-size: 12px; }
  h1 { font-size: clamp(30px, 9vw, 44px); }
  .deck { padding-top: 56px; }
}

@media (max-height: 560px) {
  .logo, .role { display: none; }
  .logo { display: block; }
  .deck {
    top: 56px; bottom: 52px; left: 20px; right: 20px;
    grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas: "title readout" "timeline readout";
    column-gap: 24px; row-gap: 12px;
  }
  .readout { grid-row: 1 / span 2; justify-self: stretch; max-width: none; align-self: center; padding: 14px 16px; }
  .timeline { align-self: end; }
  .kicker, .tl-head { display: none; }
  h1 { font-size: clamp(28px, 4.2vw, 48px); margin-top: 0; }
  .tagline { margin-top: 10px; font-size: 15px; }
  .r-detail { min-height: 0; font-size: 12px; }
  .r-meta { margin-top: 10px; padding-top: 8px; }
  .r-title { margin-top: 10px; }
  .r-hash { margin-top: 10px; }
  .r-verify { margin-top: 10px; }
  .track { height: 110px; }
  .line, .fill { top: 62px; }
  .fill { top: 61px; }
  .mk { top: 62px; }
  .pill { bottom: 12px; }
}

@media (max-width: 899px), (max-height: 560px) {
  .mk .ttl { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .sweep, .caret, .readout[data-state="decoding"] .chip { animation: none; }
  .caret { opacity: 1; }
  .logo, .role, .title, .readout, .timeline, .mk, .mk .dot, .dec, .filters button, .btn, .bar i, .fill, .beam, .chip {
    transition: none;
  }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `b2f500a1df5d655db81e0a65591591db18e87ee80f73ee076e2a0561f90a80e9`

```javascript
import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const decrypted = async page => Number(await page.locator('.page').getAttribute('data-decrypted'));
const eventIndex = async page => Number(await page.locator('.page').getAttribute('data-event-index'));
const marker = (page, index) => page.locator('.mk').nth(index).locator('.dot');

async function center(locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.mk')).toHaveCount(8);
  await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const selector of ['h1', '.logo', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
    }
    const rects = {};
    for (const selector of ['h1', '.readout', '.track']) rects[selector] = await page.locator(selector).boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(rects.h1, rects['.readout']), 'title vs readout').toBe(false);
    expect(overlaps(rects.h1, rects['.track']), 'title vs track').toBe(false);
    expect(overlaps(rects['.readout'], rects['.track']), 'readout vs track').toBe(false);
  });
}

test('scrub with the keyboard decrypts every event passed, and Home and End jump', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => decrypted(page)).toBe(1);
  await page.locator('#rail').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => eventIndex(page)).toBe(5);
  await expect.poll(() => decrypted(page)).toBe(6);
  await expect(page.locator('#rail')).toHaveAttribute('aria-valuenow', '6');
  await page.keyboard.press('End');
  await expect.poll(() => eventIndex(page)).toBe(7);
  await expect.poll(() => decrypted(page)).toBe(8);
  await page.keyboard.press('Home');
  await expect.poll(() => eventIndex(page)).toBe(0);
  await expect(page.locator('#rail')).toHaveAttribute('aria-valuetext', /Event 1 of 8/);
});

test('clicking a marker or dragging the track scrubs to that event', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await marker(page, 2).click();
  await expect.poll(() => eventIndex(page)).toBe(2);
  await expect.poll(() => decrypted(page)).toBe(3);
  const from = await center(marker(page, 2));
  const to = await center(marker(page, 5));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, from.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => eventIndex(page)).toBe(5);
  await expect.poll(() => decrypted(page)).toBe(6);
});

test('the severity filter narrows the timeline and moves focus into it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: /^Crit/ }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-filter', 'crit');
  await expect(page.getByRole('button', { name: /^Crit/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mk[data-hidden="true"]')).toHaveCount(6);
  await expect.poll(() => eventIndex(page)).toBe(5);
  await page.getByRole('button', { name: /^All/ }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-filter', 'all');
  await expect(page.locator('.mk[data-hidden="true"]')).toHaveCount(0);
});

test('verify hash animates a checksum for the focused event and re-encrypt resets', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
  await page.locator('#verify').click();
  await expect(page.locator('.page')).toHaveAttribute('data-verify', 'ok');
  await expect(page.locator('#verdict')).toContainText('Verified');
  await page.locator('#relock').click();
  await expect.poll(() => decrypted(page)).toBe(1);
  await expect(page.locator('.page')).toHaveAttribute('data-verify', 'idle');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the timeline opens decrypted with no drift, transitions or sweep', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.readout')).toHaveAttribute('data-state', 'clear');
    await expect.poll(() => decrypted(page)).toBe(1);
    expect(await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
    expect(await page.locator('.sweep').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await page.locator('#rail').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => eventIndex(page)).toBe(1);
    await expect.poll(() => decrypted(page)).toBe(2);
    await page.locator('#verify').click();
    await expect(page.locator('.page')).toHaveAttribute('data-verify', 'ok');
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
