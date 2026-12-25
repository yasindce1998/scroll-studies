# Release Line — DevOps Engineer motion portfolio prompt

## Concept

"Release Line" is a full-screen portfolio hero for a fictional DevOps engineer, Jordan Reed. A build, drawn as a small yellow cube labelled `a4f9c21`, rides a glowing isometric conveyor through four glass gates: Build, Test, Security scan and Deploy. Each gate lights, scans with a cyan beam and passes or blocks. You press "Ship it" to start a run, flip a switch under any gate to make it fail, and watch the line halt in red and the build roll back to the start. A speed control replays the run at 0.5×, 1×, 2× or 4×. The point is that a release has to earn its way to production. Calm, industrial, precise.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #031416 | Page base, button and switch wells |
| deep | #061d21 | Floor plate (#041a1e in SVG) |
| paper | #e6fbff | Headline, main text |
| muted | #7fa3a8 | Tagline, labels, idle gate text |
| dim | #6a9096 | Hint line |
| yellow | #ffd60a | Logo mark, "Line", Ship it, idle token, hazard stripe |
| cyan | #29e6ff | Scan beam, passed gates, shipped token, speed selection |
| red | #ff4d4d | Armed switch, blocked gate, failed token, alarm vignette |

Fonts are system stacks, no downloads. Display sans is `Bahnschrift, "DIN Alternate", "Arial Narrow", "Ubuntu Sans", ui-sans-serif, Arial, sans-serif`, set uppercase at weight 800 with `font-stretch: 75%` for the headline (85% on buttons and gate names) so it reads as a condensed industrial face wherever a variable width axis exists. Mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`.

Background: radial gradient centred at 62% / 46% from #0b3a40 through #052026 (42%) to ink, a 56 px cyan hairline grid at 4% alpha masked to the same centre, a cyan radial glow behind the conveyor (turns red after a blocked run) and a fine noise overlay at 7% opacity.

## Layout

Desktop (above 1100 px, or landscape):

- Top left: logo "Jordan Reed" with a yellow square. Top right: "DEVOPS ENGINEER" in mono caps.
- Left, vertically centred, 380 px wide (max 27vw): the h1 "Release / Line" (up to 112 px, "Line" in yellow), the tagline "How a release earns its way to production.", a 6 px yellow hazard stripe, the mono hint "Ship a build · flip a gate to break it · keys 1–4", the live status line with a 2 px cyan (red when blocked) left rule, and the speed group (0.5×, 1×, 2×, 4×).
- Stage: left 430 px, right 40 px, top 64 px, bottom 214 px. A mono stamp (Standby, Shipped, or "Blocked at <gate>") sits at its top left and the run counter ("RUNS 00") at its top right.
- Dock along the bottom (left 430, right 40, bottom 64, 96 px tall): the yellow Ship it button (220 px) and four gate cards, each with number, name, state word and a fail switch.
- Bottom left: the white pill "How this page was made →".

Below 760 px wide the side block moves to the top (h1 up to 48 px, hint hidden), the stage fills the middle, and the dock stacks: full-width Ship it above a 2 × 2 grid of gate cards. Short phones (height 620 or less) shrink type and cards further and hide the hazard stripe. Landscape phones (height 480 or less) keep two columns with a 280 px side block. Portrait tablets (601–1100 px) use the stacked layout with a 72 px headline and a 2 × 2 gate grid. The pill moves to the bottom right under 600 px. The SVG gate labels are hidden below 760 px because the cards already name each gate.

## The conveyor

An inline SVG (viewBox 0 40 1000 660) draws an isometric scene from one function `iso(x, y, z) = (500 + (x − y) × 0.866, 385 + (x + y) × 0.5 − z)`.

- Floor plate 800 × 280 at z = −18 with a 50 unit cyan hairline grid.
- Belt 760 × 220, 18 deep: dark teal top (#0f4248 to #041a1e feel), near-black sides, cyan edge lines, a dashed yellow start pad on the left and a dashed cyan exit pad on the right, and four dashed flow lines that scroll (0.9 s linear loop) only while a run is in progress.
- Four glass gates at x = −210, −70, 70, 210, each 256 wide (y ±128) and 150 tall, drawn as a translucent cyan pane with a 1.6 px frame and a mono floor label ("01 BUILD" … "04 DEPLOY") in front of the belt.
- Gate states: idle (muted cyan frame), armed (red dashed frame and red label), scanning (brighter pane, cyan frame, a 3 px glowing beam sweeping from floor to top), pass (cyan frame and label), fail (red pane, 2.4 px red frame, red label).
- The build token is a 56 × 56 × 52 cube with three faces (top #ffd60a, sides #e7b90a and #c9a400) and a floating mono chip "a4f9c21" with a coloured outline. Tone: yellow while moving, red when blocked, cyan when shipped.

## Interaction

- Ship it starts a run; while running the button is disabled (`aria-disabled`), reads "Running…" and shows a muted amber. Gate switches are locked during a run.
- Each switch (`role="switch"`, `aria-label="Make <gate> fail"`) arms a gate in red. Keys 1 to 4 toggle the same switches. If several are armed, the first one on the line blocks.
- A run is a queue of timed steps, advanced each frame by `dt × 1000 × speed` ms (dt capped at 0.05 s): 240 ms fade out, 320 ms fade in at the start pad; per gate 620 ms roll in (ease-out quartic), 640 ms scan (beam rises 0 to 100%), then 300 ms pass. A blocked gate holds 900 ms in red with the alarm vignette pulsing (1.2 s), then the cube rolls back to the start over 1400 ms (ease-in-out cubic) and turns yellow again. A clean run ends with a 900 ms ease-out roll to the exit and a cyan cube.
- Speed buttons set the multiplier (0.5, 1, 2, 4) and use `aria-pressed`.
- The pointer position is smoothed with `value += (target − value) × (1 − exp(−dt × 3))` and exposed as `--px` and `--py` on the SVG.
- Status text is an `aria-live="polite"` line: for example "Test: scanning build a4f9c21." and "Rolled back. Test stopped build a4f9c21; nothing reached production."
- Page state: `data-phase` (loading, then ready at 350 ms), `data-stage` (idle, build, test, scan, deploy, rollback, shipped), `data-result` (idle, shipped, blocked), `data-runs`, `data-running`, `data-speed`, `data-alarm`, `data-blocked` (gate index or −1). Each gate card exposes `data-state` and `data-armed`.
- Entrance: at 350 ms logo, side block, stage and dock fade up 10 px with 0.9 s `cubic-bezier(0.22, 1, 0.36, 1)`, staggered 0.1 to 0.3 s; the pill fades up at 4 s.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, all CSS transitions are off, the flow lines and alarm pulse do not animate, the pill does not animate, and a run jumps through every step in one frame to its final state (shipped or blocked, rolled back) instead of animating. Everything still works and all state attributes update. There are no network requests and no external assets.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- Title block never overlaps the dock; Ship it, the gate cards, logo, pill and scene stay inside the viewport at all five sizes.
- Ship it with no armed gate ends with `data-result="shipped"`, `data-stage="shipped"`, `data-runs` incremented and all four gates in state `pass`.
- Arming Test and shipping ends `data-result="blocked"`, `data-blocked="1"`, gate 2 `fail`, gates 3 and 4 still `idle`, status mentions nothing reached production, stamp reads "Blocked at Test".
- Keys 1 to 4 and Enter on a switch toggle gates; Enter on Ship it starts a run.
- Speed buttons update `data-speed` and `aria-pressed`.
- Reduced motion: transitions are 0 s, the alarm has no animation, runs still complete.

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/release-conveyor/website-prompt.md ./rebuilds/release-conveyor` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `9166dcc3f57bad6f80a9ba40363d45c74f05314267d19ae2d7cce64a318299f4`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#031416" />
    <meta name="description" content="A DevOps portfolio where a build rides a glowing conveyor through four release gates. Ship it, or make a gate fail and watch the rollback." />
    <title>Jordan Reed — Release Line</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-stage="idle" data-result="idle" data-runs="0" data-running="false" data-speed="1" data-alarm="off" data-blocked="-1">
      <div class="glow" aria-hidden="true"></div>
      <div class="alarm" aria-hidden="true"></div>
      <a class="logo" href="./">Jordan Reed</a>
      <p class="role">DevOps Engineer</p>

      <section class="stage" id="stage" aria-label="An isometric conveyor carrying a build through four release gates: Build, Test, Security scan and Deploy">
        <div class="scene" id="wrap">
          <svg id="scene" aria-hidden="true" focusable="false"></svg>
        </div>
        <p class="stamp" id="stamp" data-tone="idle" aria-hidden="true"><i></i><span id="stampText">Standby</span></p>
        <p class="runs">Runs <b id="runs">00</b></p>
      </section>

      <div class="side">
        <header class="title">
          <h1><span>Release</span> <span class="accent">Line</span></h1>
          <p class="tagline">How a release earns its way to production.</p>
          <i class="hazard" aria-hidden="true"></i>
          <p class="hint">Ship a build · flip a gate to break it · keys 1–4</p>
        </header>
        <p class="status" id="status" aria-live="polite">Build a4f9c21 is queued. Press Ship it to start.</p>
        <div class="speed" role="group" aria-label="Replay speed">
          <span class="slabel" aria-hidden="true">Speed</span>
          <button type="button" data-speed="0.5" aria-pressed="false">0.5×</button>
          <button type="button" data-speed="1" aria-pressed="true">1×</button>
          <button type="button" data-speed="2" aria-pressed="false">2×</button>
          <button type="button" data-speed="4" aria-pressed="false">4×</button>
        </div>
      </div>

      <div class="dock">
        <button class="ship" id="ship" type="button" aria-disabled="false"><span id="shipLabel">Ship it</span><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 4l9 8-9 8M13 4l9 8-9 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square" /></svg></button>

        <ul class="gates" aria-label="Release gates: switch one on to make it fail">
          <li class="gate" data-i="0" data-state="idle" data-armed="false">
            <span class="gname"><i class="n">01</i>Build</span>
            <span class="gstate" id="gs0">Idle</span>
            <button class="sw" type="button" role="switch" aria-checked="false" aria-label="Make Build fail" data-i="0"><span class="knob"></span><em></em></button>
          </li>
          <li class="gate" data-i="1" data-state="idle" data-armed="false">
            <span class="gname"><i class="n">02</i>Test</span>
            <span class="gstate" id="gs1">Idle</span>
            <button class="sw" type="button" role="switch" aria-checked="false" aria-label="Make Test fail" data-i="1"><span class="knob"></span><em></em></button>
          </li>
          <li class="gate" data-i="2" data-state="idle" data-armed="false">
            <span class="gname"><i class="n">03</i>Security scan</span>
            <span class="gstate" id="gs2">Idle</span>
            <button class="sw" type="button" role="switch" aria-checked="false" aria-label="Make Security scan fail" data-i="2"><span class="knob"></span><em></em></button>
          </li>
          <li class="gate" data-i="3" data-state="idle" data-armed="false">
            <span class="gname"><i class="n">04</i>Deploy</span>
            <span class="gstate" id="gs3">Idle</span>
            <button class="sw" type="button" role="switch" aria-checked="false" aria-label="Make Deploy fail" data-i="3"><span class="knob"></span><em></em></button>
          </li>
        </ul>

      </div>

      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `161e561020a2c7d63a08ae7a10419fd8adea7c557d5abaaa72f2363ecb16a74b`

```json
{
  "name": "motion-release-conveyor",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-release-conveyor",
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
SHA-256: `eeaf52198f9223c1e0b9092592146b51ebdf54734bd94e9c545ef98947420f65`

```json
{
  "name": "motion-release-conveyor",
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
SHA-256: `02089703e1081462ecc1c802b7e2beaf2cc4506cf6a855b5aa2b645e9ab58f8c`

```typescript
import './style.css';
import { createScene, GATE_X, PAD_X, EXIT_X, type GateVisual, type Tone } from './scene';

type Step = { ms: number; enter?: () => void; tween?: (p: number) => void; t?: number; started?: boolean };

const page = document.querySelector<HTMLElement>('.page')!;
const svg = document.querySelector<SVGSVGElement>('#scene')!;
const ship = document.querySelector<HTMLButtonElement>('#ship')!;
const shipLabel = document.querySelector<HTMLElement>('#shipLabel')!;
const statusEl = document.querySelector<HTMLElement>('#status')!;
const stamp = document.querySelector<HTMLElement>('#stamp')!;
const stampText = document.querySelector<HTMLElement>('#stampText')!;
const runsEl = document.querySelector<HTMLElement>('#runs')!;
const gateEls = Array.from(document.querySelectorAll<HTMLLIElement>('.gate'));
const switches = Array.from(document.querySelectorAll<HTMLButtonElement>('.sw'));
const gateStates = Array.from(document.querySelectorAll<HTMLElement>('.gstate'));
const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.speed button'));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = createScene(svg);
const KEYS = ['build', 'test', 'scan', 'deploy'];
const NAMES = ['Build', 'Test', 'Security scan', 'Deploy'];
const VISUAL_LABEL: Record<GateVisual, string> = { idle: 'Idle', armed: 'Armed to fail', scanning: 'Scanning', pass: 'Passed', fail: 'Blocked' };

const armed = [false, false, false, false];
let speed = 1;
let running = false;
let runs = 0;
let queue: Step[] = [];
let pointerX = 0;
let pointerY = 0;
let smoothX = 0;
let smoothY = 0;
let previous = performance.now();

function easeOut(p: number) { return 1 - Math.pow(1 - p, 4); }
function easeInOut(p: number) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

function setGateVisual(i: number, visual: GateVisual) {
  gateEls[i].dataset.state = visual;
  scene.setGate(i, visual);
  gateStates[i].textContent = VISUAL_LABEL[visual];
}

function resetGates() {
  armed.forEach((on, i) => setGateVisual(i, on ? 'armed' : 'idle'));
}

function setSwitch(i: number, on: boolean) {
  armed[i] = on;
  switches[i].setAttribute('aria-checked', String(on));
  gateEls[i].dataset.armed = String(on);
  if (!running) setGateVisual(i, on ? 'armed' : 'idle');
}

function setStatus(text: string) {
  statusEl.textContent = text;
}

function setStamp(tone: Tone, text: string) {
  stamp.dataset.tone = tone;
  stampText.textContent = text;
}

function setStage(stage: string) {
  page.dataset.stage = stage;
}

function setTone(tone: Tone) {
  scene.setTone(tone);
}

function setAlarm(on: boolean) {
  page.dataset.alarm = on ? 'on' : 'off';
}

function startRun() {
  if (running) return;
  running = true;
  page.dataset.running = 'true';
  page.dataset.result = 'idle';
  page.dataset.blocked = '-1';
  ship.setAttribute('aria-disabled', 'true');
  shipLabel.textContent = 'Running';
  const blockAt = armed.indexOf(true);
  const steps: Step[] = [];

  steps.push({
    ms: 240,
    enter: () => {
      setStage('idle');
      setAlarm(false);
      setStatus('Build a4f9c21 is leaving the line for a fresh run.');
      resetGates();
      setTone('idle');
    },
    tween: p => scene.setTokenOpacity(1 - p),
  });
  steps.push({
    ms: 320,
    enter: () => scene.setToken(PAD_X),
    tween: p => scene.setTokenOpacity(p),
  });

  for (let i = 0; i < GATE_X.length; i++) {
    const from = i === 0 ? PAD_X : GATE_X[i - 1];
    const to = GATE_X[i];
    const blocked = i === blockAt;
    steps.push({
      ms: 620,
      enter: () => {
        setStage(KEYS[i]);
        setStatus(`${NAMES[i]}: the build rolls into the gate.`);
      },
      tween: p => scene.setToken(lerp(from, to, easeOut(p))),
    });
    steps.push({
      ms: 640,
      enter: () => {
        setGateVisual(i, 'scanning');
        setStatus(`${NAMES[i]}: scanning build a4f9c21.`);
      },
      tween: p => scene.setBeam(i, p),
    });
    steps.push({
      ms: blocked ? 900 : 300,
      enter: () => {
        scene.setBeam(i, null);
        setGateVisual(i, blocked ? 'fail' : 'pass');
        if (blocked) {
          setTone('fail');
          setAlarm(true);
          page.dataset.blocked = String(i);
          setStatus(`${NAMES[i]} failed. The line is halted.`);
        } else {
          setStatus(`${NAMES[i]} passed.`);
        }
      },
    });
    if (blocked) {
      steps.push({
        ms: 1400,
        enter: () => {
          setStage('rollback');
          setStatus('Rolling back to the last good build.');
        },
        tween: p => scene.setToken(lerp(to, PAD_X, easeInOut(p))),
      });
      steps.push({
        ms: 260,
        enter: () => setTone('idle'),
      });
      break;
    }
  }

  if (blockAt < 0) {
    steps.push({
      ms: 900,
      enter: () => {
        setStage('shipped');
        setTone('pass');
        setStatus('Build a4f9c21 cleared every gate and is live.');
      },
      tween: p => scene.setToken(lerp(GATE_X[GATE_X.length - 1], EXIT_X, easeOut(p))),
    });
  }

  steps.push({
    ms: 0,
    enter: () => finishRun(blockAt),
  });
  queue = steps;
}

function finishRun(blockAt: number) {
  running = false;
  page.dataset.running = 'false';
  setAlarm(false);
  runs++;
  page.dataset.runs = String(runs);
  runsEl.textContent = String(runs).padStart(2, '0');
  ship.setAttribute('aria-disabled', 'false');
  shipLabel.textContent = 'Ship it';
  if (blockAt < 0) {
    page.dataset.result = 'shipped';
    setStamp('pass', 'Shipped');
  } else {
    page.dataset.result = 'blocked';
    setStamp('fail', `Blocked at ${NAMES[blockAt]}`);
    setStatus(`Rolled back. ${NAMES[blockAt]} stopped build a4f9c21; nothing reached production.`);
  }
}

function advance(dt: number) {
  if (!queue.length) return;
  let budget = reduce ? Infinity : dt * 1000 * speed;
  while (queue.length) {
    const step = queue[0];
    if (!step.started) {
      step.started = true;
      step.t = 0;
      step.enter?.();
    }
    const t = step.t ?? 0;
    const use = Math.min(step.ms - t, budget);
    step.t = t + use;
    budget -= use;
    step.tween?.(step.ms ? Math.min(1, step.t / step.ms) : 1);
    if (step.t < step.ms) break;
    queue.shift();
  }
}

function toggleGate(i: number) {
  if (running) return;
  setSwitch(i, !armed[i]);
}

switches.forEach((button, i) => button.addEventListener('click', () => toggleGate(i)));
ship.addEventListener('click', startRun);
speedButtons.forEach(button => button.addEventListener('click', () => {
  speed = Number(button.dataset.speed);
  page.dataset.speed = String(speed);
  speedButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
}));

addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key >= '1' && event.key <= '4') toggleGate(Number(event.key) - 1);
});

addEventListener('pointermove', event => {
  pointerX = (event.clientX / innerWidth) * 2 - 1;
  pointerY = (event.clientY / innerHeight) * 2 - 1;
});

function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  advance(dt);
  if (!reduce) {
    const k = 1 - Math.exp(-dt * 3);
    smoothX += (pointerX - smoothX) * k;
    smoothY += (pointerY - smoothY) * k;
  }
  svg.style.setProperty('--px', smoothX.toFixed(3));
  svg.style.setProperty('--py', smoothY.toFixed(3));
  requestAnimationFrame(frame);
}

for (const i of [0, 1, 2, 3]) setGateVisual(i, 'idle');
setStamp('idle', 'Standby');
scene.setToken(PAD_X);
scene.setTokenOpacity(1);
requestAnimationFrame(frame);
setTimeout(() => { page.dataset.phase = 'ready'; }, reduce ? 0 : 350);
```

## File: `src/scene.ts`
SHA-256: `191d5b4fc2c5b922762f26ba2519d8a1c29b84399f3114d107fdd0c8a964f6ef`

```typescript
export type Tone = 'idle' | 'pass' | 'fail';
export type GateVisual = 'idle' | 'armed' | 'scanning' | 'pass' | 'fail';

export const GATE_X = [-210, -70, 70, 210];
export const PAD_X = -350;
export const EXIT_X = 350;
export const STOP = 56;

const GATE_Y = 128;
const GATE_H = 150;
const BELT_X = 380;
const BELT_Y = 110;
const DEPTH = 18;
const HALF = 28;
const TOKEN_H = 52;
const LABELS = ['01 BUILD', '02 TEST', '03 SCAN', '04 DEPLOY'];
const NS = 'http://www.w3.org/2000/svg';

type Point = [number, number, number];

function iso(x: number, y: number, z: number): [number, number] {
  return [500 + (x - y) * 0.866, 385 + (x + y) * 0.5 - z];
}

function pts(...points: Point[]): string {
  return points.map(p => iso(p[0], p[1], p[2]).map(v => v.toFixed(1)).join(',')).join(' ');
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag) as SVGElementTagNameMap[K];
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
}

function line(parent: Element, cls: string, a: Point, b: Point) {
  const [x1, y1] = iso(...a);
  const [x2, y2] = iso(...b);
  return el('line', { class: cls, x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) }, parent);
}

export function createScene(svg: SVGSVGElement) {
  svg.setAttribute('viewBox', '0 40 1000 660');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const defs = el('defs', {}, svg);
  const glow = el('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 4, result: 'b' }, glow);
  const merge = el('feMerge', {}, glow);
  el('feMergeNode', { in: 'b' }, merge);
  el('feMergeNode', { in: 'SourceGraphic' }, merge);

  const floor = el('g', { class: 'floor' }, svg);
  el('polygon', { class: 'floor-plate', points: pts([-400, -140, -DEPTH], [400, -140, -DEPTH], [400, 140, -DEPTH], [-400, 140, -DEPTH]) }, floor);
  for (let x = -400; x <= 400; x += 50) line(floor, 'grid', [x, -140, -DEPTH], [x, 140, -DEPTH]);
  for (let y = -140; y <= 140; y += 50) line(floor, 'grid', [-400, y, -DEPTH], [400, y, -DEPTH]);

  const belt = el('g', { class: 'belt' }, svg);
  el('polygon', { class: 'side-y', points: pts([-BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, -DEPTH], [-BELT_X, BELT_Y, -DEPTH]) }, belt);
  el('polygon', { class: 'side-x', points: pts([BELT_X, -BELT_Y, 0], [BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, -DEPTH], [BELT_X, -BELT_Y, -DEPTH]) }, belt);
  el('polygon', { class: 'deck', points: pts([-BELT_X, -BELT_Y, 0], [BELT_X, -BELT_Y, 0], [BELT_X, BELT_Y, 0], [-BELT_X, BELT_Y, 0]) }, belt);
  el('polygon', { class: 'pad', points: pts([-380, -92, 0.6], [-322, -92, 0.6], [-322, 92, 0.6], [-380, 92, 0.6]) }, belt);
  el('polygon', { class: 'pad exit', points: pts([322, -92, 0.6], [380, -92, 0.6], [380, 92, 0.6], [322, 92, 0.6]) }, belt);
  for (const y of [-74, -24, 26, 76]) line(belt, 'flow', [-372, y, 0.8], [372, y, 0.8]);
  line(belt, 'edge', [-BELT_X, -BELT_Y, 0.8], [BELT_X, -BELT_Y, 0.8]);
  line(belt, 'edge', [-BELT_X, BELT_Y, 0.8], [BELT_X, BELT_Y, 0.8]);
  line(belt, 'edge', [BELT_X, -BELT_Y, 0.8], [BELT_X, BELT_Y, 0.8]);

  const gates = GATE_X.map((x, i) => {
    const group = el('g', { class: 'rig-gate', 'data-i': i, 'data-state': 'idle' }, svg);
    el('polygon', { class: 'glass', points: pts([x, -GATE_Y, 0], [x, GATE_Y, 0], [x, GATE_Y, GATE_H], [x, -GATE_Y, GATE_H]) }, group);
    el('polyline', { class: 'frame', points: pts([x, -GATE_Y, 0], [x, -GATE_Y, GATE_H], [x, GATE_Y, GATE_H], [x, GATE_Y, 0]) }, group);
    const [lx, ly] = iso(x, GATE_Y + 58, -DEPTH);
    const label = el('text', { class: 'glabel', x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': 'middle' }, group);
    label.textContent = LABELS[i];
    const beam = el('line', { class: 'beam' }, group);
    return { group, beam, x };
  });

  const token = el('g', { class: 'token', 'data-tone': 'idle' }, svg);
  const sideX = el('polygon', { class: 'face face-x' }, token);
  const sideY = el('polygon', { class: 'face face-y' }, token);
  const top = el('polygon', { class: 'face face-top' }, token);
  const chip = el('g', { class: 'chip' }, token);
  el('rect', { x: -70, y: -17, width: 140, height: 30, rx: 6 }, chip);
  const chipText = el('text', { class: 'chip-text', 'text-anchor': 'middle', y: 4 }, chip);
  chipText.textContent = 'a4f9c21';

  function placeToken(x: number) {
    const h = HALF;
    top.setAttribute('points', pts([x - h, -h, TOKEN_H], [x + h, -h, TOKEN_H], [x + h, h, TOKEN_H], [x - h, h, TOKEN_H]));
    sideX.setAttribute('points', pts([x + h, -h, 0], [x + h, h, 0], [x + h, h, TOKEN_H], [x + h, -h, TOKEN_H]));
    sideY.setAttribute('points', pts([x - h, h, 0], [x + h, h, 0], [x + h, h, TOKEN_H], [x - h, h, TOKEN_H]));
    const [cx, cy] = iso(x, 0, TOKEN_H + 40);
    chip.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);
  }

  placeToken(PAD_X);

  return {
    setGate(i: number, visual: GateVisual) {
      gates[i].group.dataset.state = visual;
    },
    setBeam(i: number, progress: number | null) {
      const beam = gates[i].beam;
      if (progress === null) {
        beam.style.display = 'none';
        return;
      }
      const z = progress * GATE_H;
      const [x1, y1] = iso(gates[i].x, -GATE_Y, z);
      const [x2, y2] = iso(gates[i].x, GATE_Y, z);
      beam.style.display = '';
      beam.setAttribute('x1', x1.toFixed(1));
      beam.setAttribute('y1', y1.toFixed(1));
      beam.setAttribute('x2', x2.toFixed(1));
      beam.setAttribute('y2', y2.toFixed(1));
    },
    setToken(x: number) {
      placeToken(x);
    },
    setTone(tone: Tone) {
      token.dataset.tone = tone;
    },
    setTokenOpacity(opacity: number) {
      token.style.opacity = opacity.toFixed(3);
    },
  };
}
```

## File: `src/style.css`
SHA-256: `906c972859b24d1a761aa0ce475d70e3248dcc002276bfa9ba1da844df97c7d8`

```css
:root {
  --ink: #031416;
  --deep: #061d21;
  --bed: #0a2a30;
  --paper: #e6fbff;
  --muted: #7fa3a8;
  --dim: #6a9096;
  --yellow: #ffd60a;
  --cyan: #29e6ff;
  --red: #ff4d4d;
  --hair: #29e6ff26;
  --sans: "Bahnschrift", "DIN Alternate", "Arial Narrow", "Ubuntu Sans", ui-sans-serif, Arial, sans-serif;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--ink); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; }
button { font: inherit; color: inherit; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--paper);
  background:
    radial-gradient(70% 60% at 62% 46%, #0b3a40 0%, #052026 42%, var(--ink) 100%);
  --alarm: 0;
}
.page::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image:
    linear-gradient(#29e6ff0a 1px, transparent 1px),
    linear-gradient(90deg, #29e6ff0a 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: radial-gradient(75% 65% at 62% 46%, #000 0%, transparent 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.07; mix-blend-mode: screen;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -0.5'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}

.glow {
  position: absolute; z-index: 0; pointer-events: none; width: 70vmin; height: 70vmin;
  left: 62%; top: 44%; translate: -50% -50%; border-radius: 50%;
  background: radial-gradient(closest-side, #29e6ff1f, transparent 70%);
  transition: background 0.8s var(--ease);
}
.page[data-result="blocked"] .glow { background: radial-gradient(closest-side, #ff4d4d26, transparent 70%); }
.alarm {
  position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(120% 90% at 60% 50%, transparent 55%, #ff4d4d40 100%);
  transition: opacity 0.4s var(--ease);
}
.page[data-alarm="on"] .alarm { opacity: 1; animation: pulse 1.2s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: 0.45; } }

.page > * { z-index: 2; }
.page > .glow, .page > .alarm { z-index: 0; }
.logo, .role, .side, .stage, .dock, .pill {
  position: absolute; margin: 0;
  opacity: 0; translate: 0 10px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo,
.page[data-phase="ready"] .role,
.page[data-phase="ready"] .side,
.page[data-phase="ready"] .stage,
.page[data-phase="ready"] .dock { opacity: 1; translate: 0 0; }
.page[data-phase="ready"] .stage { transition-delay: 0.15s; }
.page[data-phase="ready"] .dock { transition-delay: 0.3s; }

.logo {
  top: 22px; left: clamp(20px, 4vw, 64px); color: inherit; text-decoration: none;
  font-weight: 700; font-size: 16px; letter-spacing: 0.04em; text-transform: uppercase;
}
.logo::before {
  content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 10px;
  background: var(--yellow); translate: 0 -1px;
}
.role {
  top: 25px; right: clamp(20px, 4vw, 64px);
  font: 12px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted);
}

.side {
  left: clamp(20px, 4vw, 64px); top: 50%; width: min(380px, 27vw);
  translate: 0 calc(-50% + 10px);
}
.page[data-phase="ready"] .side { translate: 0 -50%; transition-delay: 0.1s; }

h1 {
  margin: 0; font-weight: 800; text-transform: uppercase; line-height: 0.86;
  font-size: clamp(60px, 7.2vw, 112px); letter-spacing: -0.01em; font-stretch: 75%;
  color: var(--paper);
}
h1 span { display: block; }
h1 .accent { color: var(--yellow); }
.tagline { margin: 22px 0 0; font-size: clamp(16px, 1.3vw, 19px); line-height: 1.35; color: var(--muted); max-width: 22em; }
.hazard {
  display: block; height: 6px; margin-top: 28px; width: 100%; max-width: 300px;
  background: repeating-linear-gradient(-45deg, var(--yellow) 0 12px, transparent 12px 20px);
  clip-path: polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
  opacity: 0.9;
}
.hint { margin: 16px 0 0; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--dim); }

.statusbar { margin-top: 36px; display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.status {
  margin: 32px 0 0; font-size: 15px; line-height: 1.45; color: var(--paper); min-height: 4.4em;
  padding-left: 14px; border-left: 2px solid var(--cyan);
  transition: border-color 0.4s var(--ease);
}
.page[data-result="blocked"] .status { border-color: var(--red); }
.page[data-result="shipped"] .status { border-color: var(--cyan); }
.runs {
  margin: 0; font: 12px var(--mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); white-space: nowrap;
}
.runs b { color: var(--paper); font-weight: 700; font-size: 20px; letter-spacing: 0; margin-left: 6px; }

.speed { margin-top: 26px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.slabel { font: 11px var(--mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); margin-right: 8px; }
.speed button {
  all: unset; box-sizing: border-box; min-width: 48px; padding: 8px 10px; text-align: center; cursor: pointer;
  font: 600 12px var(--mono); letter-spacing: 0.04em; color: var(--muted);
  border: 1px solid #29e6ff33; border-radius: 4px; background: #031416;
  transition: color 0.25s, border-color 0.25s, background 0.25s;
}
.speed button:hover { color: var(--paper); border-color: #29e6ff80; }
.speed button[aria-pressed="true"] { color: var(--ink); background: var(--cyan); border-color: var(--cyan); }
.speed button:focus-visible, .ship:focus-visible, .sw:focus-visible, .pill:focus-visible, .logo:focus-visible {
  outline: 2px solid var(--paper); outline-offset: 3px;
}

.stage { left: 430px; right: 40px; top: 64px; bottom: 214px; z-index: 1; pointer-events: none; }
.scene { position: absolute; inset: 0; }
#scene { width: 100%; height: 100%; overflow: visible; display: block; }

.stamp {
  position: absolute; left: 0; top: 0; margin: 0; display: flex; align-items: center; gap: 10px;
  font: 700 13px var(--mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
}
.stamp i { width: 9px; height: 9px; border-radius: 50%; background: var(--dim); }
.stamp[data-tone="pass"] { color: var(--cyan); }
.stamp[data-tone="pass"] i { background: var(--cyan); box-shadow: 0 0 12px var(--cyan); }
.stamp[data-tone="fail"] { color: var(--red); }
.stamp[data-tone="fail"] i { background: var(--red); box-shadow: 0 0 12px var(--red); }
.stamp[data-tone="idle"] i { background: var(--yellow); }
.stage .runs { position: absolute; right: 0; top: 0; }
.stage .runs b { color: var(--paper); }

.dock {
  left: 430px; right: 40px; bottom: 64px; height: 96px; display: grid;
  grid-template-columns: 220px minmax(0, 1fr); gap: 16px; pointer-events: auto;
}

.ship {
  all: unset; box-sizing: border-box; cursor: pointer; position: relative;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 0 22px; border-radius: 4px;
  background: var(--yellow); color: var(--ink);
  font: 800 26px/1 var(--sans); letter-spacing: 0.02em; text-transform: uppercase; font-stretch: 85%;
  box-shadow: 0 0 0 1px #ffd60a66, 0 14px 40px -12px #ffd60a80;
  transition: transform 0.25s var(--ease), box-shadow 0.25s var(--ease), background 0.25s;
}
.ship:hover { transform: translateY(-2px); box-shadow: 0 0 0 1px #ffd60a99, 0 18px 46px -10px #ffd60a99; }
.ship:active { transform: translateY(1px); }
.ship[aria-disabled="true"] { background: #6e6310; color: #1a1c10; cursor: progress; box-shadow: none; transform: none; }
.ship svg { flex: none; }
.ship[aria-disabled="true"] span::after { content: "…"; }

.gates { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.gate {
  position: relative; display: grid; grid-template-columns: 1fr auto; grid-template-areas: "name sw" "state sw";
  align-content: center; column-gap: 10px; row-gap: 6px; padding: 14px 14px 14px 16px;
  border: 1px solid #29e6ff2e; border-radius: 4px; background: #04181bcc;
  transition: border-color 0.4s var(--ease), background 0.4s var(--ease), box-shadow 0.4s var(--ease);
}
.gate::before {
  content: ""; position: absolute; left: -1px; top: -1px; width: 14px; height: 14px;
  border-left: 2px solid var(--cyan); border-top: 2px solid var(--cyan); opacity: 0.8;
}
.gname { grid-area: name; display: flex; align-items: baseline; gap: 8px; font-weight: 700; font-size: 17px; line-height: 1; text-transform: uppercase; font-stretch: 85%; letter-spacing: 0.01em; }
.gname .n { flex: none; font: 600 11px var(--mono); color: var(--muted); font-style: normal; letter-spacing: 0.06em; }
.gstate { grid-area: state; font: 11px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }

.sw {
  all: unset; box-sizing: border-box; grid-area: sw; cursor: pointer; align-self: center;
  position: relative; width: 44px; height: 24px; border-radius: 2px;
  background: #031416; border: 1px solid #29e6ff47;
  transition: background 0.3s var(--ease), border-color 0.3s var(--ease);
}
.sw .knob {
  position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 1px; background: var(--muted);
  transition: translate 0.35s var(--ease), background 0.3s var(--ease);
}
.sw em { display: none; }
.sw[aria-checked="true"] { background: var(--red); border-color: var(--red); }
.sw[aria-checked="true"] .knob { translate: 20px 0; background: #031416; }

.gate[data-armed="true"] { border-color: var(--red); background: #1a0a0ccc; }
.gate[data-state="scanning"] { border-color: var(--cyan); box-shadow: inset 0 0 0 1px #29e6ff33, 0 0 28px -8px #29e6ff99; }
.gate[data-state="pass"] { border-color: var(--cyan); }
.gate[data-state="fail"] { border-color: var(--red); background: #2a0808dd; box-shadow: 0 0 36px -6px #ff4d4d99; }
.gate[data-state="fail"] .gstate { color: var(--red); }
.gate[data-state="pass"] .gstate, .gate[data-state="scanning"] .gstate { color: var(--cyan); }
.gate[data-armed="true"] .gstate { color: var(--red); }
.gate:has(.sw:focus-visible) { outline: 2px solid var(--paper); outline-offset: 3px; }

#scene .floor-plate { fill: #041a1e; stroke: #29e6ff1f; }
#scene .grid { stroke: #29e6ff14; stroke-width: 1; }
#scene .deck { fill: url(#deck-fill); stroke: none; }
#scene .side-x, #scene .side-y { fill: #021012; stroke: none; }
#scene .edge { stroke: #29e6ff66; stroke-width: 1.2; }
#scene .pad { fill: #ffd60a0f; stroke: #ffd60a66; stroke-width: 1; stroke-dasharray: 4 4; }
#scene .pad.exit { fill: #29e6ff0f; stroke: #29e6ff66; }
#scene .flow { stroke: #29e6ff26; stroke-width: 2; stroke-dasharray: 8 18; }
.page[data-running="true"] #scene .flow { animation: flow 0.9s linear infinite; }
@keyframes flow { to { stroke-dashoffset: -26; } }

#scene .rig-gate .glass { fill: #29e6ff0a; stroke: none; transition: fill 0.4s var(--ease); }
#scene .rig-gate .frame { fill: none; stroke: #29e6ff59; stroke-width: 1.6; stroke-linejoin: round; transition: stroke 0.4s var(--ease); }
#scene .rig-gate .beam { stroke: var(--cyan); stroke-width: 3; display: none; filter: url(#glow); }
#scene .rig-gate .glabel { font: 600 13px var(--mono); letter-spacing: 0.08em; fill: var(--muted); transition: fill 0.4s var(--ease); }
#scene .rig-gate[data-state="armed"] .frame { stroke: var(--red); stroke-dasharray: 6 5; }
#scene .rig-gate[data-state="armed"] .glabel { fill: var(--red); }
#scene .rig-gate[data-state="scanning"] .glass { fill: #29e6ff1a; }
#scene .rig-gate[data-state="scanning"] .frame { stroke: var(--cyan); }
#scene .rig-gate[data-state="scanning"] .glabel { fill: var(--cyan); }
#scene .rig-gate[data-state="pass"] .glass { fill: #29e6ff14; }
#scene .rig-gate[data-state="pass"] .frame { stroke: var(--cyan); }
#scene .rig-gate[data-state="pass"] .glabel { fill: var(--cyan); }
#scene .rig-gate[data-state="fail"] .glass { fill: #ff4d4d1f; }
#scene .rig-gate[data-state="fail"] .frame { stroke: var(--red); stroke-width: 2.4; }
#scene .rig-gate[data-state="fail"] .glabel { fill: var(--red); }

#scene .token { transition: opacity 0.2s linear; }
#scene .token .face { stroke: #031416; stroke-width: 1.2; stroke-linejoin: round; }
#scene .token .face-top { fill: var(--yellow); }
#scene .token .face-x { fill: #c9a400; }
#scene .token .face-y { fill: #e7b90a; }
#scene .token[data-tone="pass"] .face-top { fill: var(--cyan); }
#scene .token[data-tone="pass"] .face-x { fill: #14a8c2; }
#scene .token[data-tone="pass"] .face-y { fill: #1cc4df; }
#scene .token[data-tone="fail"] .face-top { fill: var(--red); }
#scene .token[data-tone="fail"] .face-x { fill: #a52828; }
#scene .token[data-tone="fail"] .face-y { fill: #c93a3a; }
#scene .chip rect { fill: #031416; stroke: var(--cyan); stroke-width: 1.2; }
#scene .token[data-tone="fail"] .chip rect { stroke: var(--red); }
#scene .token[data-tone="pass"] .chip rect { stroke: var(--cyan); }
#scene .token[data-tone="idle"] .chip rect { stroke: var(--yellow); }
#scene .chip-text { font: 700 14px var(--mono); fill: var(--paper); letter-spacing: 0.04em; }

.pill {
  position: fixed; left: 20px; bottom: 20px; z-index: 7; padding: 8px 12px; border-radius: 6px;
  background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.9); text-decoration: none;
  font: 12px var(--mono); letter-spacing: 0.04em; border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px -12px rgba(0, 0, 0, 0.65);
  opacity: 1; translate: 0 0;
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease), color 0.2s var(--ease);
  animation: rise 0.6s var(--ease) 4s both;
}
.pill:hover { background: rgba(255, 255, 255, 0.14); border-color: rgba(255, 255, 255, 0.28); color: #fff; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }

@media (max-width: 760px) and (min-height: 481px) {
  .logo { top: 18px; font-size: 14px; }
  .role { display: none; }
  .side { left: 20px; right: 20px; top: 56px; width: auto; translate: 0 10px; }
  .page[data-phase="ready"] .side { translate: 0 0; }
  h1 { font-size: clamp(34px, 11vw, 48px); }
  .tagline { margin-top: 8px; font-size: 14px; }
  .hazard { margin-top: 12px; max-width: 160px; }
  .hint { display: none; }
  .statusbar { margin-top: 14px; }
  .status { margin-top: 12px; font-size: 13px; min-height: 0; }
  .speed { margin-top: 12px; }
  .stage { left: 20px; right: 20px; top: 272px; bottom: 286px; }
  .stamp { font-size: 11px; }
  .runs { font-size: 11px; }
  .runs b { font-size: 16px; }
  .dock { left: 20px; right: 20px; bottom: 52px; height: auto; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .ship { height: 52px; font-size: 22px; }
  .gates { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  #scene .glabel { display: none; }
  .gate { padding: 10px 10px 10px 12px; row-gap: 4px; }
  .gname { font-size: 14px; }
  .sw { width: 38px; height: 20px; }
  .sw .knob { width: 14px; height: 14px; top: 2px; left: 2px; }
  .sw[aria-checked="true"] .knob { translate: 18px 0; }
}

@media (max-height: 480px) and (min-width: 600px) {
  .logo { top: 14px; font-size: 13px; }
  .role { display: none; }
  .side { left: 20px; top: 46px; width: 280px; translate: 0 0; }
  .page[data-phase="ready"] .side { translate: 0 0; }
  h1 { font-size: 40px; }
  .tagline { margin-top: 8px; font-size: 13px; }
  .hazard, .hint { display: none; }
  .statusbar { margin-top: 12px; display: block; }
  .status { margin-top: 12px; font-size: 12px; min-height: 0; }
  .runs { margin-top: 6px; font-size: 11px; }
  .speed { margin-top: 10px; }
  .stage { left: 300px; right: 20px; top: 40px; bottom: 124px; }
  .stamp { font-size: 11px; }
  .dock { left: 20px; right: 20px; bottom: 52px; height: auto; grid-template-columns: 150px minmax(0, 1fr); gap: 10px; }
  .ship { height: 60px; font-size: 20px; padding: 0 14px; }
  .gates { gap: 8px; }
  .gate { padding: 8px 10px 8px 12px; row-gap: 3px; }
  .gname { font-size: 14px; }
  .gstate { font-size: 10px; }
  .sw { width: 36px; height: 18px; }
  .sw .knob { width: 12px; height: 12px; top: 2px; left: 2px; }
  .sw[aria-checked="true"] .knob { translate: 18px 0; }
}

@media (min-width: 601px) and (max-width: 1100px) and (orientation: portrait) {
  .side { top: 84px; left: 32px; right: 32px; width: auto; translate: 0 0; }
  .page[data-phase="ready"] .side { translate: 0 0; }
  h1 { font-size: 72px; }
  .tagline { margin-top: 14px; font-size: 18px; }
  .hazard, .hint { display: none; }
  .status { margin-top: 20px; min-height: 0; font-size: 15px; }
  .speed { margin-top: 20px; }
  .stage { left: 32px; right: 32px; top: 380px; bottom: 324px; }
  .dock { left: 32px; right: 32px; bottom: 64px; height: auto; grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .ship { height: 60px; font-size: 24px; }
  .gates { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
}

@media (max-width: 760px) and (max-height: 620px) {
  .logo { top: 14px; font-size: 13px; }
  .side { top: 40px; }
  h1 { font-size: 30px; }
  .tagline { margin-top: 6px; font-size: 13px; line-height: 1.3; }
  .hazard { display: none; }
  .status { margin-top: 8px; font-size: 12px; line-height: 1.4; min-height: 0; }
  .speed { margin-top: 8px; }
  .speed button { min-width: 40px; padding: 6px 8px; font-size: 11px; }
  .stage { left: 20px; right: 20px; top: 216px; bottom: 206px; }
  .stamp { font-size: 10px; }
  .runs { font-size: 10px; }
  .runs b { font-size: 14px; }
  .dock { bottom: 52px; gap: 8px; grid-template-columns: minmax(0, 1fr); }
  .ship { height: 40px; font-size: 18px; padding: 0 14px; }
  .gates { gap: 6px; }
  .gate { padding: 6px 8px 6px 10px; row-gap: 2px; }
  .gname { font-size: 13px; }
  .gstate { font-size: 9px; }
  .sw { width: 32px; height: 16px; }
  .sw .knob { width: 10px; height: 10px; top: 2px; left: 2px; }
  .sw[aria-checked="true"] .knob { translate: 14px 0; }
}

@media (max-width: 600px) {
  .pill { bottom: 12px; left: auto; right: 12px; padding: 8px 10px; font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .side, .stage, .dock, .glow, .alarm, .ship, .gate, .sw .knob, .sw, .status, .speed button, #scene .token, .gstate { transition: none; }
  .page[data-alarm="on"] .alarm { animation: none; opacity: 1; }
  .page[data-running="true"] #scene .flow { animation: none; }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `29b6f61a8ca793f1273b3a2039a4e4f612f821ef55f6a990e4e76c5f9dd14502`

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
const result = page => page.locator('.page').getAttribute('data-result');
const stage = page => page.locator('.page').getAttribute('data-stage');
const runs = page => page.locator('.page').getAttribute('data-runs');

async function setSpeed(page, label) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-speed', label.replace('×', ''));
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.gate')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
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
    for (const selector of ['h1', '.logo', '.ship', '.gates', '.pill', '#scene']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.side').boundingBox();
    const dock = await page.locator('.dock').boundingBox();
    expect(title.y + title.height, 'title block above the dock').toBeLessThanOrEqual(dock.y + 0.5);
  });
}

test('Ship it runs the line to shipped and counts the run', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-result', 'idle');
  await setSpeed(page, '4×');
  await page.getByRole('button', { name: 'Ship it' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-running', 'true');
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('shipped');
  await expect(page.locator('.page')).toHaveAttribute('data-stage', 'shipped');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-running', 'false');
  for (let i = 0; i < 4; i++) await expect(page.locator(`.gate[data-i="${i}"]`)).toHaveAttribute('data-state', 'pass');
  await expect(page.locator('#status')).toContainText('live');
});

test('a gate switched to fail halts the line, rolls back and blocks the build', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setSpeed(page, '4×');
  const testSwitch = page.getByRole('switch', { name: 'Make Test fail' });
  await testSwitch.click();
  await expect(testSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.gate[data-i="1"]')).toHaveAttribute('data-state', 'armed');
  await page.getByRole('button', { name: 'Ship it' }).click();
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('blocked');
  await expect(page.locator('.page')).toHaveAttribute('data-stage', 'rollback');
  await expect(page.locator('.page')).toHaveAttribute('data-blocked', '1');
  await expect(page.locator('.page')).toHaveAttribute('data-alarm', 'off');
  await expect(page.locator('.gate[data-i="1"]')).toHaveAttribute('data-state', 'fail');
  await expect(page.locator('.gate[data-i="2"]')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.gate[data-i="3"]')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
  await expect(page.locator('#status')).toContainText('nothing reached production');
  await expect(page.locator('#stampText')).toHaveText('Blocked at Test');
});

test('the keyboard flips gates with keys 1 to 4 and ship with Enter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await setSpeed(page, '4×');
  await page.keyboard.press('3');
  await expect(page.getByRole('switch', { name: 'Make Security scan fail' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('3');
  await expect(page.getByRole('switch', { name: 'Make Security scan fail' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'Make Deploy fail' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('switch', { name: 'Make Deploy fail' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Ship it' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => result(page), { timeout: 30_000 }).toBe('blocked');
  expect(await page.locator('.page').getAttribute('data-blocked')).toBe('3');
  await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
});

test('replay speed sets the pace and reports it with aria-pressed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const pressed = label => page.getByRole('button', { name: label, exact: true });
  await expect(pressed('1×')).toHaveAttribute('aria-pressed', 'true');
  await setSpeed(page, '0.5×');
  await expect(pressed('0.5×')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('1×')).toHaveAttribute('aria-pressed', 'false');
  await setSpeed(page, '4×');
  await expect(pressed('4×')).toHaveAttribute('aria-pressed', 'true');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, runs jump with no transitions, and the line still works', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    const transition = await page.locator('.gate').first().evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.getByRole('switch', { name: 'Make Test fail' }).click();
    await page.getByRole('button', { name: 'Ship it' }).click();
    await expect.poll(() => result(page), { timeout: 15_000 }).toBe('blocked');
    await expect(page.locator('.page')).toHaveAttribute('data-runs', '1');
    const alarm = await page.locator('.alarm').evaluate(el => getComputedStyle(el).animationName);
    expect(alarm).toBe('none');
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
