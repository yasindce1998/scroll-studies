# Designed in Iterations — UI/UX Designer motion portfolio prompt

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

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/iteration-morph/website-prompt.md ./rebuilds/iteration-morph` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `5b8f43565ed9448384de87d68aa5842d124b841d346a1b18ee88fbbcb2d2fed5`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#f4efe3" />
    <meta name="description" content="Robin Park, product designer. One pricing card goes through five design iterations, with critique notes at each step. Scrub the timeline to see the cost become clear." />
    <title>Robin Park — Designed in Iterations</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-iteration="1" data-critique-open="-1" data-compare="off">
      <header class="top">
        <a class="logo" href="./">Robin Park</a>
        <p class="role">Product &amp; UX design</p>
      </header>

      <section class="intro">
        <h1>Designed in <span class="mark">Iterations<svg class="squiggle" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 11 C 52 3, 104 14, 160 7 S 262 4, 296 9" /></svg></span></h1>
        <p class="tagline">Make the cost clear before the commitment.</p>
        <div class="stage-note" aria-live="polite">
          <p class="kicker">Iteration <span id="num">01</span> of 05</p>
          <p class="name" id="name">Rough draft</p>
          <p class="detail" id="detail">A wireframe. Everything has the same weight, so nothing leads.</p>
        </div>
        <p class="hint">Hover a pin to read feedback · Drag the timeline or press ← → to step</p>
      </section>

      <section class="stage" id="stage" aria-label="A pricing card at five design iterations, with critique notes">
        <div class="fit" id="fit">
          <article class="card" id="card" role="group" aria-label="Pricing card, iteration 1 of 5">
            <svg class="sketch" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M9 10 C 120 4, 262 14, 392 8 S 397 150, 391 292 C 270 298, 130 290, 10 296 S 5 150, 9 10 Z" /></svg>
            <div class="card-head">
              <span class="plan" data-q="which plan is this?">Plan name</span>
              <span class="badge">Most teams</span>
            </div>
            <div class="price-row" data-q="where is the price?">
              <span class="price">$XX</span>
              <span class="unit"></span>
            </div>
            <ul class="feats" data-q="what do I actually get?">
              <li><span class="tick" aria-hidden="true"></span><span class="ft">Feature one</span></li>
              <li><span class="tick" aria-hidden="true"></span><span class="ft">Feature two</span></li>
            </ul>
            <div class="toggle" data-q="monthly or yearly?"><span class="switch" aria-hidden="true"><i></i></span><span class="tg">Billed yearly · save 20%</span></div>
            <div class="rows">
              <div class="row row-1" data-q="what does it cost?"><span class="k"></span><b class="v"></b></div>
              <div class="row row-2"><span class="k"></span><b class="v"></b></div>
              <div class="row row-3" data-q="what is due today?"><span class="k"></span><b class="v"></b></div>
            </div>
            <span class="btn" data-q="what happens when I press this?">Submit</span>
            <p class="fine" data-q="is the fine print buried?">lorem ipsum dolor</p>
          </article>
          <div class="ghost" id="ghost" aria-hidden="true" inert></div>
        </div>

        <div class="annot">
          <p class="card-tag" id="card-tag" aria-hidden="true">v1 · Rough draft</p>
          <svg class="marks" aria-hidden="true">
            <path class="hl" data-slot="0" pathLength="1" />
            <path class="hl" data-slot="1" pathLength="1" />
          </svg>
          <button class="pin" type="button" data-slot="0" data-magnet="read" aria-expanded="false" aria-controls="note-0">1</button>
          <button class="pin" type="button" data-slot="1" data-magnet="read" aria-expanded="false" aria-controls="note-1">2</button>
          <aside class="note" id="note-0" data-slot="0" data-open="false" aria-hidden="true"><b class="nl"></b><span class="nt"></span></aside>
          <aside class="note" id="note-1" data-slot="1" data-open="false" aria-hidden="true"><b class="nl"></b><span class="nt"></span></aside>
        </div>
      </section>

      <div class="dock">
        <div class="dock-head">
          <span class="label">Timeline</span>
          <button id="compare" class="compare" type="button" aria-pressed="false" aria-disabled="true" data-magnet="compare"><span class="box" aria-hidden="true"></span>Compare with previous</button>
        </div>
        <div class="track" id="track" role="slider" tabindex="0" aria-label="Iteration" aria-valuemin="1" aria-valuemax="5" aria-valuenow="1" aria-valuetext="Rough draft" data-magnet="scrub">
          <span class="rail" aria-hidden="true"></span>
          <span class="tickmark" style="--i:0" aria-hidden="true"></span><span class="tickmark" style="--i:1" aria-hidden="true"></span><span class="tickmark" style="--i:2" aria-hidden="true"></span><span class="tickmark" style="--i:3" aria-hidden="true"></span><span class="tickmark" style="--i:4" aria-hidden="true"></span>
          <span class="fill" aria-hidden="true"></span>
          <span class="knob" aria-hidden="true"></span>
        </div>
        <ol class="stops">
          <li style="--i:0"><button type="button" data-stop="0" aria-label="Iteration 1: Rough draft" aria-pressed="true" data-magnet="jump"><span class="n">01</span>Rough</button></li>
          <li style="--i:1"><button type="button" data-stop="1" aria-label="Iteration 2: Louder price" aria-pressed="false" data-magnet="jump"><span class="n">02</span>Price</button></li>
          <li style="--i:2"><button type="button" data-stop="2" aria-label="Iteration 3: The total" aria-pressed="false" data-magnet="jump"><span class="n">03</span>Total</button></li>
          <li style="--i:3"><button type="button" data-stop="3" aria-label="Iteration 4: Reassurance" aria-pressed="false" data-magnet="jump"><span class="n">04</span>Trust</button></li>
          <li style="--i:4"><button type="button" data-stop="4" aria-label="Iteration 5: Honest and polished" aria-pressed="false" data-magnet="jump"><span class="n">05</span>Polish</button></li>
        </ol>
      </div>

      <div class="cursor" id="cursor" data-state="off" aria-hidden="true">
        <span class="ring" id="ring"></span>
        <span class="dot" id="dot"></span>
        <span class="sticker" id="sticker"></span>
      </div>
      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `9cb36240532449aa127aaf752940718704442b4b1323cfbfcfd5a0e3acfc7f2b`

```json
{
  "name": "motion-iteration-morph",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-iteration-morph",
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
SHA-256: `19a4329467afa65e3ec23a1f95dc353eb10a8ce3700c0f617269e58e3ea448a1`

```json
{
  "name": "motion-iteration-morph",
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
SHA-256: `5be0bb7c5accb95caf8950dc012e0d5aedbc7d84232276a1c9b8364254609a2e`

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
  use: { baseURL, browserName, colorScheme: 'light', locale: 'en-US', deviceScaleFactor: 1 },
  webServer: { command: `npm run preview -- --port ${port}`, url: baseURL, reuseExistingServer: false },
});
```

## File: `public/fonts/caveat.woff2`
SHA-256: `891951df5e8b5b0f0bc760d31375405e795c666b5add70437de12d4a6482b33f`

```base64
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
```

## File: `public/fonts/fraunces-italic.woff2`
SHA-256: `066710ce7ed235a339d3d6cdcc8b55c0bea5632232662d83aacea25852108271`

```base64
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
OahsTfCX6ko+Aw==
```

## File: `public/fonts/fraunces.woff2`
SHA-256: `7234ed860a9cc83045413c4faee63c960a8f2d1917adcf728119307d56e0d783`

```base64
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
```

## File: `public/fonts/hanken-grotesk.woff2`
SHA-256: `e9201eddf1d41d0b62253295d869ce3cf65768f7102b797f02c7f8c876b4a9d5`

```base64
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
```

## File: `src/content.ts`
SHA-256: `69cd463c8751c9159b594d82f8a3fb24a1c94d06908c57e28766d59f78b8bfd3`

```typescript
export interface Critique {
  target: string;
  side: 'l' | 'r';
  label: string;
  text: string;
}

export const stops = [
  { name: 'Rough draft', note: 'A wireframe. Everything has the same weight, so nothing leads.' },
  { name: 'Louder price', note: 'The price takes the size. The unit and the promise are still missing.' },
  { name: 'The total', note: 'One line that says what a month really costs.' },
  { name: 'Reassurance', note: 'A billing switch and a cancel promise move closer to the decision.' },
  { name: 'Honest and polished', note: 'Same card, plainer words: $0 due today, in the loudest spot.' },
];

export const copy = {
  plan: ['Plan name', 'Team', 'Team', 'Team', 'Team'],
  price: ['$XX', '$24', '$24', '$24', '$24'],
  unit: ['', '/mo', 'per seat / month', 'per seat / month', 'per seat / month'],
  feats: [
    ['Feature one', 'Feature two'],
    ['Unlimited projects', 'Priority support'],
    ['Unlimited projects', 'Shared libraries'],
    ['Unlimited projects', 'Shared libraries'],
    ['Unlimited projects', 'Shared libraries'],
  ],
  row1: [['', ''], ['', ''], ['Total per month', '$120'], ['5 seats × $24', '$120'], ['5 seats × $24', '$120']],
  row2: [['', ''], ['', ''], ['', ''], ['Billed monthly', ''], ['14-day free trial', '−$120']],
  row3: [['', ''], ['', ''], ['', ''], ['', ''], ['Due today', '$0']],
  btn: ['Submit', 'Continue', 'Continue', 'Start plan', 'Start free for 14 days'],
  fine: ['lorem ipsum dolor', 'Terms apply.', 'Terms apply.', 'Cancel anytime.', 'No card needed. Cancel anytime.'],
};

export const critiques: Critique[][] = [
  [
    { target: '.price-row', side: 'r', label: 'price', text: 'Where is the price? I had to hunt for it. The cost is the whole decision.' },
    { target: '.btn', side: 'l', label: 'button', text: '“Submit” what? Say what happens when I press this.' },
  ],
  [
    { target: '.price-row', side: 'r', label: 'price', text: 'Better. But $24 of what? Per seat? Per month? Add the unit.' },
    { target: '.feats', side: 'l', label: 'features', text: 'Two bullets, neither about money. Keep what changes the decision.' },
  ],
  [
    { target: '.row-1', side: 'r', label: 'total', text: 'Now I can see a real monthly total. No maths in my head.' },
    { target: '.btn', side: 'l', label: 'button', text: 'Still says “Continue”. Name the commitment, not the click.' },
  ],
  [
    { target: '.toggle', side: 'r', label: 'billing switch', text: 'Monthly or yearly belongs before the price, not after it.' },
    { target: '.fine', side: 'l', label: 'fine print', text: '“Cancel anytime” is buried at 10px. Lift it next to the button.' },
  ],
  [
    { target: '.btn', side: 'r', label: 'button', text: '“Start free for 14 days” says what it costs: nothing, today.' },
    { target: '.row-3', side: 'l', label: 'due today', text: 'Due today: $0. That one line is the whole point of the card.' },
  ],
];
```

## File: `src/main.ts`
SHA-256: `e39b76f1ac829eb0ad51643d2622ddebadcc35dedf0d590e6a692c4765143ce1`

```typescript
import './style.css';
import { LAST, sample } from './tracks';
import { copy, critiques, stops } from './content';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const $$ = <T extends Element>(selector: string) => Array.from(document.querySelectorAll<T>(selector));

const page = $<HTMLElement>('.page');
const stage = $<HTMLElement>('#stage');
const fit = $<HTMLElement>('#fit');
const card = $<HTMLElement>('#card');
const cardTag = $<HTMLElement>('#card-tag');
const annot = $<HTMLElement>('.annot');
const track = $<HTMLElement>('#track');
const compare = $<HTMLButtonElement>('#compare');
const num = $<HTMLElement>('#num');
const nameEl = $<HTMLElement>('#name');
const detail = $<HTMLElement>('#detail');
const pins = $$<HTMLButtonElement>('.pin');
const notes = $$<HTMLElement>('.note');
const marks = $$<SVGPathElement>('.hl');
const stopButtons = $$<HTMLButtonElement>('.stops button');
const cursor = $<HTMLElement>('#cursor');
const cursorDot = $<HTMLElement>('#cursor .dot');
const cursorRing = $<HTMLElement>('#cursor .ring');
const cursorSticker = $<HTMLElement>('#cursor .sticker');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowQuery = matchMedia('(max-width: 760px), (max-width: 900px) and (min-height: 521px)');
const fineQuery = matchMedia('(hover: hover) and (pointer: fine)');

const ghost = card.cloneNode(true) as HTMLElement;
ghost.removeAttribute('id');
ghost.removeAttribute('role');
ghost.removeAttribute('aria-label');
ghost.classList.add('ghost');
ghost.setAttribute('aria-hidden', 'true');
ghost.inert = true;
card.after(ghost);

const rows = [copy.row1, copy.row2, copy.row3];
const questions: [string, string][] = [
  ['.plan', 'which plan is this?'],
  ['.price-row', 'where is the price?'],
  ['.feats', 'what do I get?'],
  ['.toggle', 'monthly or yearly?'],
  ['.row-1', 'what does it cost?'],
  ['.row-3', 'what is due today?'],
  ['.btn', 'what happens if I press this?'],
  ['.fine', 'is this buried?'],
];

const timers: number[] = [];
let t = reduce ? LAST : 0;
let goal = t;
let shown = -1;
let dragging = false;
let compareOn = false;
let pinned = -1;
let hovered = -1;
let focused = -1;
let last = performance.now();
let px = -1e4;
let py = -1e4;
let dotX = px;
let dotY = py;
let ringX = px;
let ringY = py;
let magnetEl: HTMLElement | null = null;
let cursorState = 'off';
let stickerText = '';

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value));
}

function setText(el: Element, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

function fill(root: HTMLElement, index: number) {
  const q = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const qa = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  setText(q('.plan'), copy.plan[index]);
  setText(q('.price'), copy.price[index]);
  setText(q('.unit'), copy.unit[index]);
  qa('.ft').forEach((el, i) => setText(el, copy.feats[index][i]));
  qa('.row .k').forEach((el, i) => setText(el, rows[i][index][0]));
  qa('.row .v').forEach((el, i) => setText(el, rows[i][index][1]));
  setText(q('.btn'), copy.btn[index]);
  setText(q('.fine'), copy.fine[index]);
}

function box(x: number, y: number, w: number, h: number, r = 12) {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

function sync(cur: number) {
  shown = cur;
  page.dataset.iteration = String(cur + 1);
  card.setAttribute('aria-label', `Pricing card, iteration ${cur + 1} of 5`);
  setText(cardTag, `v${cur + 1} · ${stops[cur].name}`);
  num.textContent = `0${cur + 1}`;
  setText(nameEl, stops[cur].name);
  setText(detail, stops[cur].note);
  fill(card, cur);
  fill(ghost, Math.max(0, cur - 1));
  stopButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === cur)));
  track.setAttribute('aria-valuenow', String(cur + 1));
  track.setAttribute('aria-valuetext', stops[cur].name);
  compare.setAttribute('aria-disabled', String(cur === 0));
  if (cur === 0 && compareOn) toggleCompare();
  pins.forEach((_, slot) => {
    const critique = critiques[cur][slot];
    setText(notes[slot].querySelector('.nl')!, critique.label);
    setText(notes[slot].querySelector('.nt')!, critique.text);
  });
}

function refreshOpen() {
  const next = pinned >= 0 ? pinned : hovered >= 0 ? hovered : focused;
  page.dataset.critiqueOpen = String(next);
  pins.forEach((pin, i) => pin.setAttribute('aria-expanded', String(i === next)));
  notes.forEach((note, i) => {
    note.dataset.open = String(i === next);
    note.setAttribute('aria-hidden', String(i !== next));
  });
  marks.forEach((mark, i) => { mark.dataset.on = String(i === next); });
}

function toggleCompare() {
  compareOn = !compareOn;
  compare.setAttribute('aria-pressed', String(compareOn));
  page.dataset.compare = compareOn ? 'on' : 'off';
}

function cancelWalk() {
  timers.splice(0).forEach(id => clearTimeout(id));
}

function goTo(index: number) {
  cancelWalk();
  goal = clamp(index, 0, LAST);
}

function walk() {
  [1, 2, 3, 4].forEach((stop, i) => timers.push(window.setTimeout(() => { goal = stop; }, 700 + i * 950)));
}

function scrubTo(clientX: number) {
  const rect = track.getBoundingClientRect();
  const f = clamp((clientX - rect.left) / rect.width, 0, 1) * LAST;
  const n = Math.round(f);
  goal = Math.abs(f - n) < 0.08 ? n : f;
}

function setCursor(state: string, text = '') {
  if (state !== cursorState) {
    cursorState = state;
    cursor.dataset.state = state;
  }
  if (text !== stickerText) {
    stickerText = text;
    cursorSticker.textContent = text;
  }
}

function classify(target: Element | null) {
  magnetEl = target?.closest<HTMLElement>('[data-magnet]') ?? null;
  if (magnetEl) {
    setCursor('ring');
    return;
  }
  if (target?.closest('.card')) {
    const hit = questions.find(([selector]) => target.closest(selector));
    setCursor('sticker', hit ? hit[1] : 'and?');
    return;
  }
  setCursor('dot');
}

pins.forEach((pin, slot) => {
  pin.addEventListener('click', () => { pinned = pinned === slot ? -1 : slot; refreshOpen(); });
  pin.addEventListener('pointerenter', () => { hovered = slot; refreshOpen(); });
  pin.addEventListener('pointerleave', () => { hovered = -1; refreshOpen(); });
  pin.addEventListener('focus', () => { focused = slot; refreshOpen(); });
  pin.addEventListener('blur', () => { focused = -1; refreshOpen(); });
});
notes.forEach((note, slot) => {
  note.addEventListener('pointerenter', () => { hovered = slot; refreshOpen(); });
  note.addEventListener('pointerleave', () => { hovered = -1; refreshOpen(); });
});

stopButtons.forEach((button, index) => button.addEventListener('click', () => goTo(index)));
compare.addEventListener('click', () => { if (shown > 0) toggleCompare(); });

track.addEventListener('pointerdown', event => {
  cancelWalk();
  dragging = true;
  track.dataset.drag = 'true';
  track.setPointerCapture(event.pointerId);
  scrubTo(event.clientX);
});
track.addEventListener('pointermove', event => { if (dragging) scrubTo(event.clientX); });
const release = () => {
  if (!dragging) return;
  dragging = false;
  track.dataset.drag = 'false';
  goal = Math.round(goal);
};
track.addEventListener('pointerup', release);
track.addEventListener('pointercancel', release);

addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  if (event.key in step) {
    event.preventDefault();
    goTo(Math.round(goal) + step[event.key]);
  } else if (event.key === 'Home') {
    goTo(0);
  } else if (event.key === 'End') {
    goTo(LAST);
  } else if (event.key === 'Escape') {
    pinned = -1;
    hovered = -1;
    refreshOpen();
  }
});

addEventListener('pointermove', event => {
  px = event.clientX;
  py = event.clientY;
  classify(event.target as Element);
});
addEventListener('pointerdown', () => cancelWalk());
document.documentElement.addEventListener('pointerleave', () => setCursor('off'));

function layout() {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const cw = card.offsetWidth;
  const ch = card.offsetHeight;
  const s = narrowQuery.matches
    ? Math.min(1, (W * 0.84) / cw, (H * 0.9) / ch)
    : Math.min(1, (H * 0.9) / ch, (W - 60) / cw);
  fit.style.left = `${W / 2}px`;
  fit.style.top = `${H / 2}px`;
  fit.style.transform = `scale(${s.toFixed(3)})`;
  const ar = annot.getBoundingClientRect();
  const cr = card.getBoundingClientRect();
  cardTag.style.translate = `${cr.left - ar.left}px ${cr.top - ar.top - 30}px`;
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (reduce) {
    t = goal;
  } else {
    t += (goal - t) * (1 - Math.exp(-dt * 7));
    if (Math.abs(goal - t) < 0.0005) t = goal;
  }
  const cur = clamp(Math.round(t), 0, LAST);
  if (cur !== shown) sync(cur);

  apply(card, sample(t));
  apply(ghost, sample(Math.max(0, t - 1)));
  layout();

  const ar = annot.getBoundingClientRect();
  const cr = card.getBoundingClientRect();
  const narrow = narrowQuery.matches;
  pins.forEach((pin, slot) => {
    const critique = critiques[cur][slot];
    const target = card.querySelector<HTMLElement>(critique.target)!;
    const r = target.getBoundingClientRect();
    const out = 14;
    const ax = (critique.side === 'r' ? cr.right + out : cr.left - out) - ar.left;
    const ay = r.top + r.height / 2 - ar.top;
    pin.style.translate = `${ax}px ${ay}px`;
    const note = notes[slot];
    const nw = note.offsetWidth;
    const nh = note.offsetHeight;
    const nx = narrow ? 12 : clamp(critique.side === 'r' ? ax + 22 : ax - 22 - nw, 8, ar.width - nw - 8);
    const ny = narrow ? (ay > ar.height * 0.5 ? 8 : ar.height - nh - 8) : clamp(ay - 24, 8, ar.height - nh - 8);
    note.style.translate = `${nx}px ${ny}px`;
    marks[slot].setAttribute('d', box(r.left - ar.left - 8, r.top - ar.top - 8, r.width + 16, r.height + 16));
  });

  track.style.setProperty('--p', String(t / LAST));
  moveCursor(dt);
  requestAnimationFrame(frame);
}

function apply(el: HTMLElement, vars: Record<string, string>) {
  for (const key in vars) el.style.setProperty(`--${key}`, vars[key]);
}

function moveCursor(dt: number) {
  let tx = px;
  let ty = py;
  if (magnetEl) {
    const r = magnetEl.getBoundingClientRect();
    tx = px + (r.left + r.width / 2 - px) * 0.3;
    ty = py + (r.top + r.height / 2 - py) * 0.3;
  }
  if (reduce) {
    dotX = tx;
    dotY = ty;
    ringX = tx;
    ringY = ty;
  } else {
    dotX += (tx - dotX) * (1 - Math.exp(-dt * 30));
    dotY += (ty - dotY) * (1 - Math.exp(-dt * 30));
    ringX += (dotX - ringX) * (1 - Math.exp(-dt * 12));
    ringY += (dotY - ringY) * (1 - Math.exp(-dt * 12));
  }
  cursorDot.style.translate = `${dotX}px ${dotY}px`;
  cursorRing.style.translate = `${ringX}px ${ringY}px`;
  cursorSticker.style.translate = `${ringX}px ${ringY}px`;
}

page.dataset.cursor = fineQuery.matches ? 'on' : 'off';
sync(clamp(Math.round(t), 0, LAST));
refreshOpen();
requestAnimationFrame(frame);

setTimeout(() => {
  page.dataset.phase = 'ready';
  if (!reduce) walk();
}, reduce ? 0 : 350);
```

## File: `src/style.css`
SHA-256: `b78727df7abc845e84046cabe313567ec5bf8e255857365071cc2df2a4438d83`

```css
@font-face {
  font-family: "Fraunces";
  src: url("/fonts/fraunces.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Fraunces";
  src: url("/fonts/fraunces-italic.woff2") format("woff2");
  font-weight: 100 900;
  font-style: italic;
  font-display: swap;
}
@font-face {
  font-family: "Hanken Grotesk";
  src: url("/fonts/hanken-grotesk.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: "Caveat";
  src: url("/fonts/caveat.woff2") format("woff2");
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}

:root {
  --paper: #f4efe3;
  --paper-2: #fffdf8;
  --ink: #1b1a17;
  --ink-2: #3a3833;
  --muted: #6b675a;
  --coral: #ff5a3c;
  --coral-soft: #ffd9cf;
  --lilac: #cdbdf7;
  --lilac-soft: #e7defc;
  --line: #1b1a1726;
  --serif: "Fraunces", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  --sans: "Hanken Grotesk", ui-sans-serif, "Helvetica Neue", Arial, system-ui, sans-serif;
  --hand: "Caveat", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--paper); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; }
button { font: inherit; color: inherit; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--ink);
  background:
    radial-gradient(46% 56% at 70% 48%, #fffdf8 0%, #f8f3e7 58%, transparent 100%),
    radial-gradient(30% 36% at 88% 14%, #e7defc88 0%, transparent 100%),
    radial-gradient(28% 34% at 56% 96%, #ffd9cf66 0%, transparent 100%),
    var(--paper);
}
.page::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image:
    linear-gradient(#1b1a1709 1px, transparent 1px),
    linear-gradient(90deg, #1b1a1709 1px, transparent 1px);
  background-size: 32px 32px;
  -webkit-mask-image: radial-gradient(60% 70% at 66% 50%, #000 0%, transparent 100%);
  mask-image: radial-gradient(60% 70% at 66% 50%, #000 0%, transparent 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 45; opacity: 0.07; mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.1 0 0 0 0 0.1 0 0 0 0 0.09 0 0 0 1.4 -0.35'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
.page[data-cursor="on"] :is(.stage, .dock, .intro, .top, .pin, .track, .stops button, .compare) { cursor: none; }

.top, .intro, .stage, .dock {
  opacity: 0; translate: 0 12px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] :is(.top, .intro, .stage, .dock) { opacity: 1; translate: 0 0; }
.page[data-phase="ready"] .intro { transition-delay: 0.1s; }
.page[data-phase="ready"] .dock { transition-delay: 0.45s; }

.top {
  position: absolute; z-index: 5; top: 26px; left: clamp(20px, 4vw, 56px); right: clamp(20px, 4vw, 56px);
  display: flex; justify-content: space-between; align-items: baseline; pointer-events: none;
}
.logo {
  pointer-events: auto; color: inherit; text-decoration: none;
  font-family: var(--serif); font-weight: 600; font-size: 20px; letter-spacing: -0.01em; font-variation-settings: "opsz" 24;
}
.logo::before {
  content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 9px; border-radius: 50%;
  background: var(--coral); box-shadow: 4px 3px 0 -1px var(--lilac);
}
.role { margin: 0; font: 12px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }

.intro {
  position: absolute; z-index: 4; left: clamp(20px, 4vw, 56px); top: 50%; translate: 0 calc(-50% + 12px);
  width: min(500px, 36vw);
}
.page[data-phase="ready"] .intro { translate: 0 -50%; }
h1 {
  margin: 0; font-family: var(--serif); font-weight: 420; font-size: clamp(52px, 6.2vw, 96px); line-height: 0.96;
  letter-spacing: -0.035em; font-variation-settings: "opsz" 144; color: var(--ink);
}
h1 .mark { position: relative; font-style: italic; color: var(--coral); white-space: nowrap; }
.squiggle { position: absolute; left: 0; bottom: -0.1em; width: 100%; height: 0.18em; overflow: visible; }
.squiggle path {
  fill: none; stroke: var(--coral); stroke-width: 3; stroke-linecap: round; vector-effect: non-scaling-stroke;
  stroke-dasharray: 1; stroke-dashoffset: 1;
}
.page[data-phase="ready"] .squiggle path { animation: draw 1s var(--ease) 0.7s forwards; }
@keyframes draw { to { stroke-dashoffset: 0; } }

.tagline {
  margin: 22px 0 0; font-family: var(--serif); font-style: italic; font-size: clamp(19px, 1.7vw, 26px); line-height: 1.25;
  letter-spacing: -0.01em; color: var(--ink-2); max-width: 22em; font-variation-settings: "opsz" 36;
}
.stage-note { margin: 34px 0 0; padding-top: 18px; border-top: 1px solid var(--line); max-width: 380px; min-height: 9.5em; }
.kicker { margin: 0; font: 12px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.kicker span { color: var(--coral); font-weight: 700; }
.name {
  margin: 6px 0 0; font-family: var(--serif); font-weight: 500; font-size: 30px; line-height: 1.1;
  letter-spacing: -0.02em; font-variation-settings: "opsz" 48;
}
.detail { margin: 8px 0 0; font-size: 15px; line-height: 1.5; color: var(--muted); }
.hint {
  margin: 22px 0 0; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted);
  line-height: 1.7; max-width: 360px;
}

.stage { position: absolute; z-index: 2; left: 40%; right: 0; top: 64px; bottom: 150px; }
.annot { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.card-tag {
  position: absolute; left: 0; top: 0; margin: 0; font: 12px var(--mono); letter-spacing: 0.1em; text-transform: uppercase;
  color: var(--muted); white-space: nowrap;
}

.fit { position: absolute; width: 0; height: 0; pointer-events: none; transform-origin: 0 0; }
.fit > * { pointer-events: auto; }

.card {
  position: absolute; left: 0; top: 0; translate: -50% -50%;
  display: flex; flex-direction: column; gap: calc(var(--gap) * 1px);
  width: calc(var(--w) * 1px); padding: calc(var(--padY) * 1px) calc(var(--padX) * 1px);
  border-radius: calc(var(--radius) * 1px); background: var(--bg); border: 1px solid var(--bc);
  box-shadow:
    0 calc(var(--shY) * 1px) calc(var(--shB) * 1px) rgb(27 26 23 / var(--shA)),
    0 calc(var(--shY) * 1.6px) calc(var(--shB) * 1.4px) rgb(205 189 247 / calc(var(--shA) * 2.2));
  color: var(--ink); pointer-events: auto; font-family: var(--sans);
}
.card.ghost {
  pointer-events: none; opacity: 0; background: transparent; box-shadow: none; border: 1.5px dashed var(--coral);
  transition: opacity 0.5s var(--ease);
}
.card.ghost > * { visibility: hidden; }
.page[data-compare="on"] .card.ghost { opacity: 0.7; }

.sketch { position: absolute; inset: -6px; width: calc(100% + 12px); height: calc(100% + 12px); overflow: visible; pointer-events: none; opacity: var(--sketch); }
.sketch path {
  fill: none; stroke: var(--ink); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke;
  stroke-dasharray: 1; stroke-dashoffset: 0;
}
.page[data-phase="ready"] .sketch path { animation: sketchin 1.4s var(--ease) 0.2s both; }
@keyframes sketchin { from { stroke-dashoffset: 1; } }

.card-head { display: flex; justify-content: space-between; align-items: center; min-height: 22px; }
.plan {
  font-size: calc(var(--planSize) * 1px); font-weight: 700; letter-spacing: calc(var(--planLs) * 1em);
  text-transform: uppercase; color: var(--planColor);
}
.badge {
  padding: 4px 10px; border-radius: 999px; background: var(--coral-soft); color: var(--ink);
  font: 700 11px var(--sans); letter-spacing: 0.04em;
  opacity: var(--badge); scale: calc(0.7 + var(--badge) * 0.3); transform-origin: right center;
}
.price-row { display: flex; align-items: baseline; gap: 8px; min-height: 1em; }
.price {
  font-family: var(--serif); font-size: calc(var(--priceSize) * 1px); line-height: 1; font-weight: var(--priceWeight);
  letter-spacing: -0.03em; color: var(--priceColor); font-variation-settings: "opsz" 96; white-space: nowrap;
}
.unit { font-size: calc(var(--unitSize) * 1px); color: var(--muted); opacity: var(--unit); white-space: nowrap; }
.feats { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.feats li { display: flex; align-items: center; gap: 10px; }
.tick { position: relative; flex: none; width: 20px; height: 20px; display: grid; place-items: center; }
.tick::before {
  content: ""; width: calc(var(--tickSize) * 1px); height: calc(var(--tickSize) * 1px);
  border-radius: calc(var(--tickRadius) * 1px); background: var(--tickBg);
}
.tick::after {
  content: ""; position: absolute; left: 50%; top: 50%; width: 9px; height: 5px; margin: -4px 0 0 -5px;
  border-left: 2px solid var(--ink); border-bottom: 2px solid var(--ink);
  rotate: -45deg; scale: var(--check); opacity: var(--check);
}
.ft { font-size: calc(var(--featSize) * 1px); color: var(--featColor); line-height: 1.3; }
.toggle {
  display: flex; align-items: center; gap: 10px; overflow: hidden; white-space: nowrap;
  height: calc(var(--toggle) * 24px); opacity: var(--toggle); font-size: 13px; color: var(--ink-2);
}
.switch { flex: none; position: relative; width: 32px; height: 18px; border-radius: 9px; background: var(--lilac); }
.switch i { position: absolute; right: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px #1b1a1740; }
.rows { border-top: 1px dashed #1b1a174d; padding-top: calc(var(--bd1) * 8px); display: grid; gap: 0; }
.row {
  display: flex; justify-content: space-between; align-items: baseline; gap: 12px; overflow: hidden; white-space: nowrap;
  font-size: 13px; color: var(--ink-2);
}
.row-1 { height: calc(var(--bd1) * 22px); opacity: var(--bd1); }
.row-2 { height: calc(var(--bd2) * 22px); opacity: var(--bd2); }
.row-3 {
  height: calc(var(--bd3) * 36px); opacity: var(--bd3); align-items: center;
  font-family: var(--serif); font-size: 19px; color: var(--ink); font-variation-settings: "opsz" 36;
}
.row .v { font-weight: 700; font-size: 13.5px; }
.row-3 .v {
  font-size: 22px; font-weight: 600; padding: 0 4px; border-radius: 3px;
  background: linear-gradient(transparent 52%, #ff5a3c59 52%, #ff5a3c59 92%, transparent 92%);
}
.btn {
  display: grid; place-items: center; text-align: center; white-space: nowrap; height: calc(var(--btnH) * 1px);
  border-radius: calc(var(--btnR) * 1px); background: var(--btnBg); color: var(--btnFg);
  border: calc(var(--btnBw) * 1px) solid #6b675a; font-size: calc(var(--btnSize) * 1px);
  font-weight: var(--btnWeight); letter-spacing: 0.005em; margin-top: 2px;
}
.fine {
  margin: 0; text-align: center; font-size: calc(var(--fineSize) * 1px); color: var(--fineColor); line-height: 1.3; min-height: 1.3em;
}

.hl {
  fill: none; stroke: var(--coral); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round;
  stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0.9; transition: stroke-dashoffset 0.6s var(--ease), opacity 0.2s;
}
.hl[data-on="true"] { stroke-dashoffset: 0; }
.marks { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }

.pin {
  all: unset; box-sizing: border-box; position: absolute; left: 0; top: 0; z-index: 5; pointer-events: auto; cursor: pointer;
  width: 28px; height: 28px; margin: -14px 0 0 -14px; border-radius: 50%; display: grid; place-items: center;
  background: var(--coral); color: var(--ink); font: 700 13px var(--sans);
  box-shadow: 0 0 0 3px var(--paper-2), 0 8px 14px -6px #ff5a3c99;
  transition: scale 0.3s var(--ease);
}
.pin:hover, .pin[aria-expanded="true"] { scale: 1.14; }
.pin:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.pin::after {
  content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid var(--coral); opacity: 0;
  animation: ping 2.8s ease-out 1.8s infinite;
}
@keyframes ping { 0% { transform: scale(0.9); opacity: 0.7; } 70%, 100% { transform: scale(1.8); opacity: 0; } }

.note {
  position: absolute; left: 0; top: 0; z-index: 6; width: 188px; padding: 10px 14px 12px;
  border-radius: 4px 4px 14px 4px; background: var(--lilac); color: var(--ink);
  box-shadow: 0 1px 0 #1b1a170f, 0 16px 24px -16px #1b1a1794;
  opacity: 0; pointer-events: none; transform: translateY(6px) rotate(-2deg) scale(0.96); transform-origin: top left;
  transition: opacity 0.35s var(--ease), transform 0.5s var(--ease);
}
.note[data-slot="1"] { background: var(--coral-soft); }
.note[data-open="true"] { opacity: 1; pointer-events: auto; transform: translateY(0) rotate(-1deg) scale(1); }
.note[data-slot="1"][data-open="true"] { transform: translateY(0) rotate(1.2deg) scale(1); }
.nl { display: block; font: 700 24px/1 var(--hand); letter-spacing: 0.01em; }
.nt { display: block; margin-top: 4px; font: 600 21px/1.12 var(--hand); }

.ghost-note-spacer { display: none; }

.dock { position: absolute; z-index: 5; left: calc(40% + 40px); right: 40px; bottom: 56px; }
.dock-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.label { font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.compare {
  all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 9px;
  padding: 7px 14px 7px 11px; border-radius: 999px; border: 1px solid var(--line); background: #fffdf8cc;
  font: 11px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink);
  transition: background 0.25s, border-color 0.25s, opacity 0.25s;
}
.compare:hover { border-color: #1b1a1766; }
.compare[aria-pressed="true"] { background: var(--coral-soft); border-color: var(--coral); }
.compare[aria-disabled="true"] { opacity: 0.45; }
.compare .box {
  width: 13px; height: 13px; border-radius: 4px; border: 1.5px solid var(--ink); transition: background 0.25s, border-color 0.25s;
}
.compare[aria-pressed="true"] .box { background: var(--coral); border-color: var(--coral); }

.track { position: relative; height: 38px; margin: 0 34px; cursor: pointer; touch-action: none; outline: none; }
.rail { position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: #1b1a1726; border-radius: 1px; }
.tickmark {
  position: absolute; top: 50%; left: calc(var(--i) * 25%); width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px;
  border-radius: 50%; background: var(--paper-2); border: 1.5px solid #1b1a1766;
}
.fill {
  position: absolute; left: 0; top: 50%; height: 3px; margin-top: -1.5px; width: calc(var(--p, 0) * 100%);
  background: var(--coral); border-radius: 2px;
}
.knob {
  position: absolute; top: 50%; left: calc(var(--p, 0) * 100%); width: 24px; height: 24px; margin: -12px 0 0 -12px;
  border-radius: 50%; background: var(--coral); border: 3px solid var(--ink); box-shadow: 0 6px 12px -4px #1b1a1766;
  transition: scale 0.25s var(--ease);
}
.track[data-drag="true"] .knob { scale: 1.18; }
.track:focus-visible .knob { outline: 2px solid var(--ink); outline-offset: 4px; }
.stops { list-style: none; position: relative; margin: 0 34px; padding: 0; height: 46px; }
.stops li { position: absolute; top: 0; left: calc(var(--i) * 25%); translate: -50% 0; }
.stops button {
  all: unset; box-sizing: border-box; cursor: pointer; display: grid; justify-items: center; gap: 2px; min-width: 60px; padding: 6px 4px;
  border-radius: 10px; font: 600 13px var(--sans); color: var(--muted); transition: color 0.25s, background 0.25s;
}
.stops button .n { font: 10px var(--mono); letter-spacing: 0.1em; color: #8a8678; }
.stops button:hover { color: var(--ink); background: #1b1a170d; }
.stops button[aria-pressed="true"] { color: var(--ink); }
.stops button[aria-pressed="true"] .n { color: var(--coral); font-weight: 700; }
.track:focus-visible, .compare:focus-visible, .stops button:focus-visible, .logo:focus-visible, .pill:focus-visible {
  outline: 2px solid var(--ink); outline-offset: 3px; border-radius: 6px;
}

.cursor { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 60; pointer-events: none; opacity: 0; transition: opacity 0.25s; }
.cursor[data-state]:not([data-state="off"]) { opacity: 1; }
.cursor .dot {
  position: absolute; left: -4px; top: -4px; width: 8px; height: 8px; border-radius: 50%; background: var(--coral);
  transition: transform 0.3s var(--ease), opacity 0.2s;
}
.cursor .ring {
  position: absolute; left: -18px; top: -18px; width: 36px; height: 36px; border-radius: 50%; border: 1.5px solid #1b1a1766;
  opacity: 0; transform: scale(0.5); transition: transform 0.4s var(--ease), opacity 0.3s;
}
.cursor[data-state="ring"] .ring { opacity: 1; transform: scale(1); }
.cursor[data-state="ring"] .dot { transform: scale(0.5); }
.cursor .sticker {
  position: absolute; left: 14px; top: 12px; padding: 6px 12px 7px; border-radius: 3px 3px 10px 3px; background: var(--lilac);
  font: 700 19px/1 var(--hand); color: var(--ink); white-space: nowrap; box-shadow: 0 10px 18px -10px #1b1a17bb;
  opacity: 0; transform: scale(0.4) rotate(-6deg); transform-origin: left top; transition: transform 0.4s var(--ease), opacity 0.25s;
}
.cursor[data-state="sticker"] .sticker { opacity: 1; transform: scale(1) rotate(-3deg); }
.cursor[data-state="sticker"] .dot, .cursor[data-state="sticker"] .ring { opacity: 0; }

.pill {
  position: fixed; z-index: 50; bottom: 20px; left: 20px; padding: 8px 12px; border-radius: 6px;
  background: rgba(255, 255, 255, 0.72); color: #1b1a17; text-decoration: none;
  font: 12px var(--mono); letter-spacing: 0.04em; border: 1px solid rgba(27, 26, 23, 0.14);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px -12px rgba(27, 26, 23, 0.3);
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease), color 0.2s var(--ease);
  animation: rise 0.6s var(--ease) 4s both;
}
.pill:hover { background: rgba(255, 255, 255, 0.94); border-color: rgba(27, 26, 23, 0.26); color: #111; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }

@media (max-width: 1180px) and (min-width: 901px) {
  .intro { width: min(400px, 36vw); }
  h1 { font-size: clamp(48px, 5.8vw, 72px); }
  .stage-note { min-height: 0; }
  .stage { left: 42%; }
  .dock { left: calc(42% + 24px); right: 24px; }
}

@media (max-width: 760px), (max-width: 900px) and (min-height: 521px) {
  .page { display: flex; flex-direction: column; }
  .role { display: none; }
  .intro { position: static; flex: none; width: auto; translate: 0 12px; margin: 60px 20px 0; }
  .page[data-phase="ready"] .intro { translate: 0 0; }
  h1 { font-size: clamp(38px, 10.5vw, 72px); }
  .tagline { margin-top: 10px; font-size: clamp(17px, 4.2vw, 22px); max-width: none; }
  .stage-note { margin-top: 12px; padding-top: 10px; max-width: none; min-height: 0; display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .kicker { white-space: nowrap; }
  .name { margin: 0; font-size: 20px; }
  .detail, .hint { display: none; }
  .stage { position: relative; left: auto; right: auto; top: auto; bottom: auto; flex: 1 1 0; min-height: 200px; margin-top: 10px; }
  .dock { position: relative; left: auto; right: auto; bottom: auto; flex: none; margin: 0 clamp(16px, 4vw, 40px) 64px; }
  .note, .note[data-open="true"] { width: calc(100% - 24px); pointer-events: none; }
  .pin { width: 30px; height: 30px; margin: -15px 0 0 -15px; }
  .cursor { display: none; }
  .marks, .card-tag { display: none; }
}

@media (max-width: 600px) {
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
  .dock { margin-bottom: 46px; }
  .stage-note .kicker { font-size: 11px; }
}

@media (max-width: 760px) and (max-height: 700px) {
  .intro { margin-top: 48px; }
  .tagline { margin-top: 6px; }
  .stage-note { display: none; }
  .stops button { padding: 3px 2px; }
  .track { height: 30px; }
  h1 { font-size: 34px; }
}

@media (min-width: 761px) and (max-width: 900px) and (max-height: 520px) {
  .top { top: 14px; }
  .role { display: none; }
  .intro { top: 46px; translate: 0 12px; width: min(300px, 34vw); }
  .page[data-phase="ready"] .intro { translate: 0 0; }
  h1 { font-size: 36px; }
  .tagline { margin-top: 8px; font-size: 15px; }
  .stage-note { margin-top: 10px; padding-top: 8px; min-height: 0; }
  .name { font-size: 18px; margin-top: 2px; }
  .detail, .hint, .kicker { display: none; }
  .stage { left: 36%; top: 16px; bottom: 8px; }
  .dock { left: 24px; right: auto; width: min(300px, 34vw); bottom: 62px; }
  .label { display: none; }
  .track { height: 28px; margin: 0 24px; }
  .stops { margin: 0 24px; height: 36px; }
  .stops button { min-width: 48px; padding: 2px; font-size: 12px; }
  .compare { padding: 5px 10px; font-size: 10px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; }
  .squiggle path, .sketch path { stroke-dashoffset: 0; }
  .pill { animation: none; }
}
```

## File: `src/tracks.ts`
SHA-256: `ee3b8d681351a40c4c69246f1f81d69fd888dec0108074df9e3e3467dd72c9b6`

```typescript
const numbers: Record<string, number[]> = {
  w: [330, 344, 358, 368, 380],
  padX: [18, 20, 22, 24, 26],
  padY: [16, 18, 20, 22, 24],
  radius: [2, 6, 12, 18, 26],
  gap: [9, 11, 13, 15, 18],
  shY: [0, 0, 2, 14, 28],
  shB: [0, 0, 6, 30, 60],
  shA: [0, 0, 0.06, 0.1, 0.14],
  sketch: [1, 0.55, 0, 0, 0],
  planSize: [11, 11.5, 12, 12, 12],
  planLs: [0, 0.04, 0.08, 0.12, 0.14],
  badge: [0, 0, 0, 0, 1],
  priceSize: [18, 40, 46, 54, 62],
  priceWeight: [400, 520, 500, 460, 400],
  unit: [0, 0.6, 1, 1, 1],
  unitSize: [11, 12, 13, 13, 14],
  featSize: [13, 13.5, 14, 14.5, 14.5],
  tickSize: [6, 8, 10, 12, 14],
  tickRadius: [0, 2, 5, 9, 9],
  check: [0, 0, 0.4, 1, 1],
  toggle: [0, 0, 0, 1, 1],
  bd1: [0, 0, 1, 1, 1],
  bd2: [0, 0, 0, 1, 1],
  bd3: [0, 0, 0, 0, 1],
  btnH: [38, 42, 46, 50, 54],
  btnR: [2, 4, 8, 14, 27],
  btnBw: [2, 1, 0, 0, 0],
  btnSize: [13, 13.5, 14, 14.5, 15],
  btnWeight: [400, 500, 560, 600, 640],
  fineSize: [10, 10.5, 11, 11, 12],
};

const colours: Record<string, string[]> = {
  bg: ['#f1ecdf', '#fbf8f0', '#fffdf8', '#fffdf8', '#ffffff'],
  bc: ['#9c967f', '#cfc8b4', '#e3dccb', '#ebe5d6', '#ece6d8'],
  planColor: ['#4a4740', '#6b675a', '#6b675a', '#4a4740', '#1b1a17'],
  priceColor: ['#8a8678', '#1b1a17', '#1b1a17', '#1b1a17', '#1b1a17'],
  featColor: ['#6b675a', '#55514a', '#3a3833', '#3a3833', '#2c2a25'],
  tickBg: ['#d3ccba', '#c9c1ad', '#e4defa', '#cdbdf7', '#cdbdf7'],
  btnBg: ['#e0d9c8', '#2c2a25', '#2c2a25', '#1b1a17', '#ff5a3c'],
  btnFg: ['#6b675a', '#fffdf8', '#fffdf8', '#fffdf8', '#1b1a17'],
  fineColor: ['#8a8678', '#8a8678', '#6b675a', '#6b675a', '#4a4740'],
};

const parsed = Object.fromEntries(
  Object.entries(colours).map(([key, list]) => [
    key,
    list.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))),
  ]),
);

export const LAST = 4;

export function sample(t: number): Record<string, string> {
  const index = Math.min(LAST - 1, Math.max(0, Math.floor(t)));
  const f = Math.min(1, Math.max(0, t - index));
  const e = f * f * (3 - 2 * f);
  const out: Record<string, string> = {};
  for (const [key, list] of Object.entries(numbers)) {
    out[key] = (list[index] + (list[index + 1] - list[index]) * e).toFixed(3);
  }
  for (const [key, list] of Object.entries(parsed)) {
    const a = list[index];
    const b = list[index + 1];
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * e));
    out[key] = `rgb(${c[0]} ${c[1]} ${c[2]})`;
  }
  return out;
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `a6b47285a7428d461983f6274df53bb311380bad003cf76c17bd04af04d78485`

```javascript
import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [844, 390], [1440, 900]];

const ready = page => expect(page.locator('.page')).toHaveAttribute('data-phase', 'ready');
const iteration = page => page.locator('.page').getAttribute('data-iteration');
const box = page => async selector => page.locator(selector).boundingBox();

async function settle(page) {
  await ready(page);
  await expect.poll(() => iteration(page), { timeout: 12_000 }).toBe('5');
}

const transitionsSettled = page => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await Promise.all(
    document.getAnimations()
      .filter(animation => animation instanceof CSSTransition)
      .map(animation => animation.finished.catch(() => null)),
  );
});

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page);
  await transitionsSettled(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

for (const [width, height] of viewports) {
  test(`layout fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await expect.poll(() => iteration(page), { timeout: 12_000 }).toBe('5');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const at = box(page);
    for (const selector of ['h1', '.logo', '.dock', '.pill', '#card']) {
      const b = await at(selector);
      expect(b, selector).not.toBeNull();
      expect(b.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(b.x + b.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(b.y + b.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await at('h1');
    const dock = await at('.dock');
    expect(title.y + title.height, 'title above timeline').toBeLessThanOrEqual(dock.y + 0.5);
    const pill = await at('.pill');
    expect(dock.y + dock.height, 'timeline clear of pill').toBeLessThanOrEqual(pill.y + 0.5);
  });
}

test('hovering a critique pin opens its note, and leaving closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  const pin = page.locator('.pin[data-slot="0"]');
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '-1');
  await pin.hover();
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '0');
  await expect(page.locator('#note-0')).toHaveAttribute('data-open', 'true');
  await expect(page.locator('#note-0 .nt')).toContainText('Start free for 14 days');
  await expect(page.locator('#note-1')).toHaveAttribute('data-open', 'false');
  await page.mouse.move(20, 880);
  await expect(page.locator('.page')).toHaveAttribute('data-critique-open', '-1');
});

test('arrow keys step through the five iterations and the buttons match', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  await page.locator('.track').focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => iteration(page)).toBe('4');
  await expect(page.locator('.stops button[data-stop="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#name')).toHaveText('Reassurance');
  await page.keyboard.press('Home');
  await expect.poll(() => iteration(page)).toBe('1');
  await expect(page.locator('#compare')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => iteration(page)).toBe('2');
});

test('clicking a stop morphs the card, and the timeline scrubber sets the stage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  await page.locator('.stops button[data-stop="1"]').click();
  await expect.poll(() => iteration(page)).toBe('2');
  await expect(page.locator('#card .price')).toHaveText('$24');
  await expect(page.locator('#card .btn')).toHaveText('Continue');
  const track = page.locator('.track');
  const b = await track.boundingBox();
  await page.mouse.move(b.x + 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => iteration(page)).toBe('3');
  await page.mouse.move(b.x + b.width * 0.98, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => iteration(page)).toBe('5');
});

test('the compare toggle shows the previous iteration as a ghost', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  const compare = page.locator('#compare');
  await page.locator('.stops button[data-stop="2"]').click();
  await expect.poll(() => iteration(page)).toBe('3');
  await expect(compare).toHaveAttribute('aria-disabled', 'false');
  await compare.click();
  await expect(compare).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-compare', 'on');
  await expect(page.locator('.card.ghost .price')).toHaveText('$24');
  await page.keyboard.press('Home');
  await expect.poll(() => iteration(page)).toBe('1');
  await expect(compare).toHaveAttribute('aria-pressed', 'false');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the card is final at once with no walk-through, no drift and no transitions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await iteration(page)).toBe('5');
    await page.waitForTimeout(1500);
    expect(await iteration(page)).toBe('5');
    const transition = await page.locator('#card').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    const pill = await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName);
    expect(pill).toBe('none');
    await page.locator('.stops button[data-stop="0"]').click();
    await expect(page.locator('.page')).toHaveAttribute('data-iteration', '1');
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
