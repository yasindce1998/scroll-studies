# Seven Layers — Frontend Developer motion portfolio prompt

## Concept

"Seven Layers" is a full-screen portfolio hero for a fictional frontend developer, Alex Lin. One small analytics dashboard ("Northwind") floats in a dark indigo room, tilted like an isometric blueprint, and comes apart into seven stacked sheets: canvas, layout, surfaces, content, type, controls, and motion and focus. The point is that an interface is a stack of decisions, and you can pull each one out and look at it. Calm, precise, a little playful. Nothing loud.

## Look

| Token | Value | Used for |
|---|---|---|
| night | #090a0f | Page background |
| panel | #12141c | Control pill background |
| paper | #eceef6 | Main text |
| muted | #8b90a3 | Tagline, labels, hint |
| lime | #c6ff3d | Logo mark, Layout layer, Collapse button |
| layer hues | #6f7dff, #c6ff3d, #ff7ab8, #ffb347, #3de0c5, #a98bff, #ff5d5d | Canvas, Layout, Surfaces, Content, Type, Controls, Motion and focus |

Fonts are system stacks, no downloads: sans is `ui-sans-serif, Inter, "Helvetica Neue", Arial, system-ui`; mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The page background is a radial gradient from #1a1d3a through #0d0e18 to night, with a 48 px faint grid masked to the middle, and a fine noise overlay at 6% opacity.

## Layout

- Top left: the logo "Alex Lin" with a lime diamond. Top right: "FRONTEND DEVELOPER" in mono caps.
- Left, vertically centred: the title "Seven Layers" (up to 78 px, gradient white to lavender) and the tagline "Interfaces you can take apart."
- Centre: the stack, centred at 53% across and 51% down.
- Right, vertically centred: a 250 px panel listing the seven layers as buttons ("01 Canvas" … "07 Motion & focus") with a one-line description underneath.
- Bottom centre: a pill with a SPREAD slider and a lime button that reads Collapse or Explode, and under it the hint "Move to tilt · Scroll to pull apart".
- Bottom left: a white pill link "How this page was made →" that fades up at 4 s.
- Under 760 px wide: the title moves to the top, the layer list becomes a horizontally scrolling row of chips above the controls, the role label is hidden, and the stack is centred at 47% down.

## The stack

Seven 640 × 400 layers share one 3D context. The stack is rotated `rotateX(58deg) rotateZ(-36deg)` plus tilt, scaled to fit, and each layer sits at `translateZ((index − 3) × gap)` where `gap = 1.5px + spread × 84px`. At spread 0 the layers are flat and form one believable dashboard. As spread rises, each layer shows its hue as a border and tinted fill, and a mono caption (for example "03 · SURFACES") appears at its top left.

1. Canvas: a dark rounded sheet with a faint dot grid.
2. Layout: dashed hue-coloured boxes with their pixel sizes (120×400 sidebar, 488×40 top bar, three 152×84 stat cards, 300×216 chart, 176×216 list).
3. Surfaces: the filled cards and sidebar.
4. Content: an inline SVG with the avatar, three sparklines, ten bars with a line over them, five legend dots and five row pills.
5. Type: every label and number: nav items, "Revenue $48.2k", "Signups 2,481", "Uptime 99.9%", "Weekly signups", "Top pages" and its five routes.
6. Controls: a 7D / 30D / 90D segmented control (30D selected), an Export button, a switch and a "View all" link.
7. Motion and focus: a red focus ring around Export, a ripple, an "Export CSV · ⌘E" tooltip and a cursor arrow.

## Interaction

- Opening: at 350 ms the page becomes ready. The layers fade in with a 90 ms stagger and slide in from 120 px away, while the spread eases from 0 to a resting value of 0.62.
- Spread is one number from 0 to 1. The slider sets it, the wheel adds `deltaY × 0.0014`, and the button toggles between 0 and 0.62. It eases toward its target with `1 − e^(−dt × 3.2)`.
- Tilt: the pointer position (−1…1) eases at rate 3 into `rotateX = −y × 7°` and `rotateZ = x × 12°`. After 1.8 s with no pointer movement the tilt drifts on its own: x = 0.55 sin(0.45 t), y = 0.4 cos(0.33 t).
- Inspect: hovering or focusing a layer button, or clicking it to pin it, lifts that layer 30 px, gives it a glow in its hue and dims the other six to 16% opacity. Clicking the pinned button or pressing Escape clears it. Picking a layer while the stack is flat re-opens it to 0.62.
- The stack exposes `data-spread` and `data-tilt-x` for tests, and the page exposes `data-phase` and `data-active`.
- A frame step never exceeds 50 ms.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, the spread starts at its resting value and jumps rather than eases, the tilt never drifts, all CSS transitions on the layers and text are off, the ripple is a still ring, and the pill does not animate. There are no network requests and no external assets, so there is nothing to fail loading.

## Acceptance checklist

- No console errors, no third-party requests, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- Seven layers in the order Canvas, Layout, Surfaces, Content, Type, Controls, Motion & focus.
- The title never overlaps the controls; the stack never overlaps the title at 1440 × 900.
- Collapse brings spread below 0.05 and the button reads Explode; the slider reaches 1.00 and 0.00; scrolling the wheel reopens it.
- Moving the pointer to the left or right of the page tilts the stack that way.
- Each of the seven buttons, by keyboard focus, lights its own layer and dims the other six.

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/exploded-ui/website-prompt.md ./rebuilds/exploded-ui` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `773a08bc8b81fe6108cf43caf160efadc97a497ca9a35b6777daf9ee86b96b7e`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#090a0f" />
    <meta name="description" content="A frontend portfolio where one interface comes apart into seven layers. Move to tilt it, scroll to pull it apart." />
    <title>Alex Lin — Seven Layers</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-active="-1">
      <a class="logo" href="./">Alex Lin</a>
      <p class="role">Frontend Developer</p>

      <section class="stage" aria-label="A dashboard interface pulled apart into seven layers">
        <div class="rig">
          <div class="stack" id="stack" data-spread="0.00" data-tilt-x="0.0">
            <div class="layer" data-name="Canvas" style="--hue: #6f7dff">
              <div class="plane"></div>
              <span class="tag">01 · Canvas</span>
              <div class="floor"></div>
            </div>

            <div class="layer" data-name="Layout" style="--hue: #c6ff3d">
              <div class="plane"></div>
              <span class="tag">02 · Layout</span>
              <div class="wire" style="--x:0px;--y:0px;--w:120px;--h:400px"><i>120×400</i></div>
              <div class="wire" style="--x:136px;--y:16px;--w:488px;--h:40px"><i>488×40</i></div>
              <div class="wire" style="--x:136px;--y:72px;--w:152px;--h:84px"><i>152×84</i></div>
              <div class="wire" style="--x:300px;--y:72px;--w:152px;--h:84px"><i>152×84</i></div>
              <div class="wire" style="--x:464px;--y:72px;--w:160px;--h:84px"><i>160×84</i></div>
              <div class="wire" style="--x:136px;--y:168px;--w:300px;--h:216px"><i>300×216</i></div>
              <div class="wire" style="--x:448px;--y:168px;--w:176px;--h:216px"><i>176×216</i></div>
            </div>

            <div class="layer" data-name="Surfaces" style="--hue: #ff7ab8">
              <div class="plane"></div>
              <span class="tag">03 · Surfaces</span>
              <div class="surface side" style="--x:0px;--y:0px;--w:120px;--h:400px"></div>
              <div class="surface" style="--x:136px;--y:16px;--w:488px;--h:40px"></div>
              <div class="surface" style="--x:136px;--y:72px;--w:152px;--h:84px"></div>
              <div class="surface" style="--x:300px;--y:72px;--w:152px;--h:84px"></div>
              <div class="surface" style="--x:464px;--y:72px;--w:160px;--h:84px"></div>
              <div class="surface" style="--x:136px;--y:168px;--w:300px;--h:216px"></div>
              <div class="surface" style="--x:448px;--y:168px;--w:176px;--h:216px"></div>
            </div>

            <div class="layer" data-name="Content" style="--hue: #ffb347">
              <div class="plane"></div>
              <span class="tag">04 · Content</span>
              <svg class="art" viewBox="0 0 640 400" width="640" height="400" aria-hidden="true">
                <circle cx="28" cy="30" r="11" fill="#c6ff3d" />
                <rect x="14" y="78" width="92" height="22" rx="8" fill="#ffffff" opacity=".1" />
                <g fill="#ffffff" opacity=".35">
                  <circle cx="24" cy="89" r="3" /><circle cx="24" cy="125" r="3" /><circle cx="24" cy="161" r="3" /><circle cx="24" cy="197" r="3" />
                </g>
                <rect x="152" y="26" width="150" height="20" rx="10" fill="#ffffff" opacity=".1" />
                <circle cx="606" cy="36" r="10" fill="#ffb347" />
                <g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline stroke="#c6ff3d" points="236,140 246,130 256,134 266,120 274,124 282,110" />
                  <polyline stroke="#6f7dff" points="400,142 410,134 420,138 430,124 440,128 448,114" />
                  <polyline stroke="#ff7ab8" points="564,144 576,138 588,130 598,134 608,120 616,114" />
                </g>
                <g fill="#6f7dff">
                  <rect x="156" y="306" width="18" height="54" rx="4" opacity="0.5" />
                  <rect x="184" y="284" width="18" height="76" rx="4" opacity="0.5" />
                  <rect x="212" y="298" width="18" height="62" rx="4" opacity="0.5" />
                  <rect x="240" y="262" width="18" height="98" rx="4" opacity="0.7" />
                  <rect x="268" y="276" width="18" height="84" rx="4" opacity="0.5" />
                  <rect x="296" y="244" width="18" height="116" rx="4" opacity="0.7" />
                  <rect x="324" y="256" width="18" height="104" rx="4" opacity="0.7" />
                  <rect x="352" y="230" width="18" height="130" rx="4" opacity="1" />
                  <rect x="380" y="268" width="18" height="92" rx="4" opacity="0.5" />
                  <rect x="408" y="292" width="18" height="68" rx="4" opacity="0.5" />
                </g>
                <polyline fill="none" stroke="#c6ff3d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="165,296 193,274 221,288 249,252 277,266 305,234 333,246 361,220 389,258 417,282" />
                <g>
                  <circle cx="470" cy="226" r="6" fill="#ff7ab8" />
                  <circle cx="470" cy="256" r="6" fill="#ffb347" />
                  <circle cx="470" cy="286" r="6" fill="#6f7dff" />
                  <circle cx="470" cy="316" r="6" fill="#c6ff3d" />
                  <circle cx="470" cy="346" r="6" fill="#ffffff" opacity=".6" />
                </g>
                <g fill="#ffffff" opacity=".18">
                  <rect x="568" y="220" width="38" height="12" rx="6" />
                  <rect x="568" y="250" width="30" height="12" rx="6" />
                  <rect x="568" y="280" width="34" height="12" rx="6" />
                  <rect x="568" y="310" width="26" height="12" rx="6" />
                  <rect x="568" y="340" width="22" height="12" rx="6" />
                </g>
              </svg>
            </div>

            <div class="layer" data-name="Type" style="--hue: #3de0c5">
              <div class="plane"></div>
              <span class="tag">05 · Type</span>
              <p class="t" style="--x:46px;--y:20px;font-weight:700;font-size:12px">Northwind</p>
              <p class="t nav" style="--x:38px;--y:79px">Overview</p>
              <p class="t nav" style="--x:38px;--y:115px">Reports</p>
              <p class="t nav" style="--x:38px;--y:151px">Team</p>
              <p class="t nav" style="--x:38px;--y:187px">Billing</p>
              <p class="t" style="--x:16px;--y:362px;font-size:11px;opacity:.55">Dark</p>
              <p class="t" style="--x:152px;--y:26px;font-size:12px;opacity:.55">Search anything…</p>
              <p class="t lab" style="--x:152px;--y:80px">Revenue</p>
              <p class="t num" style="--x:152px;--y:100px">$48.2k</p>
              <p class="t lab" style="--x:316px;--y:80px">Signups</p>
              <p class="t num" style="--x:316px;--y:100px">2,481</p>
              <p class="t lab" style="--x:480px;--y:80px">Uptime</p>
              <p class="t num" style="--x:480px;--y:100px">99.9%</p>
              <p class="t" style="--x:152px;--y:178px;font-weight:600;font-size:13px">Weekly signups</p>
              <p class="t" style="--x:464px;--y:178px;font-weight:600;font-size:13px">Top pages</p>
              <p class="t row" style="--x:484px;--y:216px">/pricing</p>
              <p class="t row" style="--x:484px;--y:246px">/docs</p>
              <p class="t row" style="--x:484px;--y:276px">/changelog</p>
              <p class="t row" style="--x:484px;--y:306px">/blog</p>
              <p class="t row" style="--x:484px;--y:336px">/about</p>
            </div>

            <div class="layer" data-name="Controls" style="--hue: #a98bff">
              <div class="plane"></div>
              <span class="tag">06 · Controls</span>
              <span class="seg" style="--x:316px;--y:176px"><b>7D</b><b data-on>30D</b><b>90D</b></span>
              <span class="btn" style="--x:516px;--y:22px">Export</span>
              <span class="switch" style="--x:70px;--y:358px"><i></i></span>
              <span class="link" style="--x:472px;--y:360px">View all</span>
            </div>

            <div class="layer" data-name="Motion &amp; focus" style="--hue: #ff5d5d">
              <div class="plane"></div>
              <span class="tag">07 · Motion &amp; focus</span>
              <span class="ring" style="--x:510px;--y:16px;--w:78px;--h:40px"></span>
              <span class="ripple" style="--x:550px;--y:38px"></span>
              <span class="tip" style="--x:496px;--y:-18px">Export CSV · ⌘E</span>
              <svg class="cursor" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" style="--x:548px;--y:36px">
                <path d="M4 2l16 9-7 2-3 7z" fill="#fff" stroke="#0b0d12" stroke-width="1.5" stroke-linejoin="round" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      <header class="title">
        <h1>Seven Layers</h1>
        <p class="tagline">Interfaces you can take apart.</p>
      </header>

      <aside class="panel">
        <ol class="legend" aria-label="Layers">
          <li><button type="button" data-i="0"><span class="n">01</span><span class="t">Canvas</span></button></li>
          <li><button type="button" data-i="1"><span class="n">02</span><span class="t">Layout</span></button></li>
          <li><button type="button" data-i="2"><span class="n">03</span><span class="t">Surfaces</span></button></li>
          <li><button type="button" data-i="3"><span class="n">04</span><span class="t">Content</span></button></li>
          <li><button type="button" data-i="4"><span class="n">05</span><span class="t">Type</span></button></li>
          <li><button type="button" data-i="5"><span class="n">06</span><span class="t">Controls</span></button></li>
          <li><button type="button" data-i="6"><span class="n">07</span><span class="t">Motion &amp; focus</span></button></li>
        </ol>
        <p class="detail" id="detail" aria-live="polite">Pick a layer to see what lives there.</p>
      </aside>

      <div class="controls">
        <label for="spread">Spread</label>
        <input id="spread" type="range" min="0" max="100" value="0" />
        <button id="toggle" type="button">Collapse</button>
      </div>

      <p class="hint">Move to tilt · Scroll to pull apart</p>
      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `d2b89c871dd19e95ae146d3a378f96b2bc0e815cbdb655ba94c8a51656b1ddac`

```json
{
  "name": "motion-exploded-ui",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-exploded-ui",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/-/rollup-android-arm-eabi-4.69.3.tgz",
      "integrity": "sha512-WDG3WNktJVR+OTqdP/OrBg2b+JXXIgIZ+Ppzp7gjaRK9C59fn3vcFhUqjtxiscE9lygTYP3EFxY9xTLUfEFRaw==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm64/-/rollup-android-arm64-4.69.3.tgz",
      "integrity": "sha512-D5NgwE943sMSNRGoWFg9r2jPUG7EWk0/BYNgG3C/lIHAqY1M+GTA7EvQtCAJxKUv6gtb4lBOvx/0+8GS6yOIdA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-x64/-/rollup-android-x64-4.69.3.tgz",
      "integrity": "sha512-qT8AKzfYdZfAsoI/UFggqr1ghJfhW9GgGgDHTrYDviKvgGzqcteSjfaK0AwwJtbnbLu+FrMGF7RlGXfrZ1uFuA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-arm64/-/rollup-darwin-arm64-4.69.3.tgz",
      "integrity": "sha512-UdQ9EDKcIyJEyQ7rKcxwfTVZt4SoM4o2NxTEWb6WFSK2SDEJKMEXjkEd6csGOfzKnr8xBUAtOLN7WnocRSjqdQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-x64/-/rollup-darwin-x64-4.69.3.tgz",
      "integrity": "sha512-i1a4Erge+lLWo3sSlwX9LU/KK4CkaLZe7kvCc6Fc8NNKiW6mRcXcebRze9pPdGyfdA5SVcnl9pxekXK4O+Gbcw==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/-/rollup-freebsd-arm64-4.69.3.tgz",
      "integrity": "sha512-w30OkToJS0ed5UEqXBu61gg8/adzmcnvOc7qoZi+92FsOYtVmLlQGHeVqBn9GGiruk2aiDJpd1fMHwZhOhj8rw==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-x64/-/rollup-freebsd-x64-4.69.3.tgz",
      "integrity": "sha512-Ze4Bo4axd2xzxG72ltgQtOcRuY1zyw47Z8bye5gDwgehBglMA0AQwGy2dL1MZ4ZutjdImwVc8jbL/geawm3wjA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/-/rollup-linux-arm-gnueabihf-4.69.3.tgz",
      "integrity": "sha512-hzMaEmx1VYvlfesicuLSI58962aaPvwK+J8Ksi1Qqy6GfM/Nsq8IDKYzw/Mg3DI5JlCwnuEcPj9ymzsAtk+sPA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/-/rollup-linux-arm-musleabihf-4.69.3.tgz",
      "integrity": "sha512-EZRv+RnscDTuXinvItllk8VNO81mdYjWlupt1QexTPOuSt9UDkRHH6C2ArJBiNyaHqxA/dDAuK3vWAFKLmMgAA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/-/rollup-linux-arm64-gnu-4.69.3.tgz",
      "integrity": "sha512-8TNXGRkMqZ7QIL3KvpL0MXGE1ueqWnm1I40CQijo6G/CCKzoMUOsMdVmfgjPGl/G22+FtQMb3+6Moc6obmZ5vQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/-/rollup-linux-arm64-musl-4.69.3.tgz",
      "integrity": "sha512-VWRKTMZq9N9EWxDRYgLAxE4Ory+O9ZO7+m0RjWlTjhtEF9V9ts/fnfgEjDisF2wYmmJA40c98HuREBlIT29S+w==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/-/rollup-linux-loong64-gnu-4.69.3.tgz",
      "integrity": "sha512-UNm9BN6OuckVOAYvsDT0JHGQF3Lt7gjcrZL5JzmR8JvzfMb4SGjUcWtBL+fkUjdwT81vsBvUyZMZCman6dwNxw==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/-/rollup-linux-loong64-musl-4.69.3.tgz",
      "integrity": "sha512-8w6fC76ChAodM1ZAEdpNlIkV7jq+HDHpa1xawVfOdwFsgWVWQkKcYa36bFlo58PWxfinMEuMWnyyWl4Ro3mjZA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/-/rollup-linux-ppc64-gnu-4.69.3.tgz",
      "integrity": "sha512-5J/hPeDhQ8hZLRpmaNpzI5G4fT0qQQC47uj1dwCdJwd8/yk8v0aiZJ0V+Sw4HGiScgMBANKVZyrzedHqRCilIQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/-/rollup-linux-ppc64-musl-4.69.3.tgz",
      "integrity": "sha512-MBOWof2RZbbM2gTUagZsEwmIUAesxvB2zxnX3Af4M69NVdqDvGEXGkV8zYfXjLoJjiU7J1mzDHABmXhz5jMlZQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/-/rollup-linux-riscv64-gnu-4.69.3.tgz",
      "integrity": "sha512-pzpggub9hyhZ89uAcXORCg6loWFoQOoTFatNpcJuiCqRdQvQa1oK37eG+vnVdFbULAzIuRlMZu23l3433OZi1g==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/-/rollup-linux-riscv64-musl-4.69.3.tgz",
      "integrity": "sha512-kUlaRxOwQKcdLSo2CrHpTVFZaKrrEONZz6yDmX2UUgzSsIUvNPGlgGEQ6mxBwCYWzIrXWtu0nILkYIc+5dZWDA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/-/rollup-linux-s390x-gnu-4.69.3.tgz",
      "integrity": "sha512-N/xL1PKN8D+CIX6/Mdnkr/T5FuZVzov5JbzQiGGaMlsVdPBi9If0qN8E91p3ex/JT9nCYKe9WNrKeml7xi87lg==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/-/rollup-linux-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-uBpTadP1uQZZvVe+AV4dsTwNfs1H92Ra231OcHW2PVOYdW83PS899Wr3bXGbJO5erxWVfiZ70oPnhCPJ5utL3A==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/-/rollup-linux-x64-musl-4.69.3.tgz",
      "integrity": "sha512-4MWQvR0w9Ao4REGwJoFZxKKtU//Bd6vl0wIexJaG0EhxbrzMdIKotNkih+qJxlZjdJHf6/W3ETZ0CrEXeNTTcQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openbsd-x64/-/rollup-openbsd-x64-4.69.3.tgz",
      "integrity": "sha512-GC5b98fZgnb4MD0GSO/7XFVK7z2m/geaVS4CATdb7QA1VetuXhQJxTdlJblk4uriCmS9oexARH2fVbWR+FQOLA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/-/rollup-openharmony-arm64-4.69.3.tgz",
      "integrity": "sha512-jrsZxYM1Zyr0QXuHVHoRGC6tvqakkr96Vvy2eM8HYqxtmlWpjITW7pCEzDkg/X/IjLuUdyGJ693E4WJ5NcUXxQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/-/rollup-win32-arm64-msvc-4.69.3.tgz",
      "integrity": "sha512-SnAwiYVNy5lfxVL7BQhtg3UbrAvAhSSonI342A5JbrznG6t8VvvkCDyLRXypQsRBvxIBVDrelpgR9yDIAlwS4w==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/-/rollup-win32-ia32-msvc-4.69.3.tgz",
      "integrity": "sha512-85tt4vmTGSq04BsY0FKnYif4JHD2aR+MeoC1cUbdZkTvjOIYO3iHmPTpOf2nOympL6yZngvJjLmeoBzUsGUJmA==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/-/rollup-win32-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-IpRuzCYcIfSNxcqHertICkJ7JSHM74TeN5lGleOE1jGK9dPphyIB2EfFud/8oZRrt3CVd3z10UIRzLJQflnVcg==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/-/rollup-win32-x64-msvc-4.69.3.tgz",
      "integrity": "sha512-dyv+ETPjCDTn03T5ZAnk+OvB+4+yg1onKgTb7jjv9LQ8KEwcvUkZmIPtNTdreULsKX0Amaod6C2W1iSFseTiwQ==",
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
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/rollup/-/rollup-4.69.3.tgz",
      "integrity": "sha512-IvHhlznYBMqePMsPb0Z5QLJIweHo4L6gQb5XC1cfmRDMNLfnx3bCLzcepRQFjVi5jXer4areo5CjcqSvab5ftA==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "@types/estree": "^1.0.10"
      },
      "bin": {
        "rollup": "dist/bin/rollup"
      },
      "engines": {
        "node": ">=18.0.0",
        "npm": ">=8.0.0"
      },
      "optionalDependencies": {
        "@rollup/rollup-android-arm-eabi": "4.69.3",
        "@rollup/rollup-android-arm64": "4.69.3",
        "@rollup/rollup-android-x64": "4.69.3",
        "@rollup/rollup-darwin-arm64": "4.69.3",
        "@rollup/rollup-darwin-x64": "4.69.3",
        "@rollup/rollup-freebsd-arm64": "4.69.3",
        "@rollup/rollup-freebsd-x64": "4.69.3",
        "@rollup/rollup-linux-arm-gnueabihf": "4.69.3",
        "@rollup/rollup-linux-arm-musleabihf": "4.69.3",
        "@rollup/rollup-linux-arm64-gnu": "4.69.3",
        "@rollup/rollup-linux-arm64-musl": "4.69.3",
        "@rollup/rollup-linux-loong64-gnu": "4.69.3",
        "@rollup/rollup-linux-loong64-musl": "4.69.3",
        "@rollup/rollup-linux-ppc64-gnu": "4.69.3",
        "@rollup/rollup-linux-ppc64-musl": "4.69.3",
        "@rollup/rollup-linux-riscv64-gnu": "4.69.3",
        "@rollup/rollup-linux-riscv64-musl": "4.69.3",
        "@rollup/rollup-linux-s390x-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-musl": "4.69.3",
        "@rollup/rollup-openbsd-x64": "4.69.3",
        "@rollup/rollup-openharmony-arm64": "4.69.3",
        "@rollup/rollup-win32-arm64-msvc": "4.69.3",
        "@rollup/rollup-win32-ia32-msvc": "4.69.3",
        "@rollup/rollup-win32-x64-gnu": "4.69.3",
        "@rollup/rollup-win32-x64-msvc": "4.69.3",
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
SHA-256: `f22f58d8982fd141bb62bae4bf372456ca5dce8e73bf9537fd7b98b9ef0a875c`

```json
{
  "name": "motion-exploded-ui",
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
SHA-256: `c8cd0490697e3894f075a374a7a8e972016b5ccb3eaaea89106210cd87357b2a`

```typescript
import './style.css';

const page = document.querySelector<HTMLElement>('.page')!;
const stack = document.querySelector<HTMLElement>('#stack')!;
const layers = Array.from(stack.querySelectorAll<HTMLElement>('.layer'));
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.legend button'));
const slider = document.querySelector<HTMLInputElement>('#spread')!;
const toggle = document.querySelector<HTMLButtonElement>('#toggle')!;
const detail = document.querySelector<HTMLElement>('#detail')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REST = 0.62;
const notes = [
  'The base: a near-black surface and a faint grid. Everything else sits on top of it.',
  'Seven boxes and their sizes. Layout decides where things go before anything is drawn.',
  'Cards, panels and the sidebar: the filled shapes that group related content.',
  'Charts, icons and the avatar. Pictures that carry data, with no words attached.',
  'Every label, number and nav item. Type sets hierarchy more than colour does.',
  'The parts you can operate: a segmented control, a button, a switch and a link.',
  'Focus ring, ripple, tooltip and cursor. The feedback that says it heard you.',
];

let spread = reduce ? REST : 0;
let target = REST;
let pinned = -1;
let hovered = -1;
let px = 0;
let py = 0;
let tx = 0;
let ty = 0;
let lastMove = -1e9;
let time = 0;

layers.forEach((layer, index) => {
  layer.style.setProperty('--k', String(index - 3));
  layer.style.setProperty('--i', String(index));
});

function fit() {
  const w = innerWidth;
  const h = innerHeight;
  const narrow = w <= 760;
  const scale = narrow ? Math.min(w * 0.92 / 760, h * 0.42 / 770) : Math.min(w * 0.5 / 760, h * 0.78 / 790);
  stack.style.setProperty('--s', scale.toFixed(3));
  const rig = stack.parentElement!;
  rig.style.top = narrow ? '47%' : '51%';
  rig.style.left = narrow ? '50%' : '53%';
}

function paint() {
  stack.style.setProperty('--sp', spread.toFixed(3));
  stack.dataset.spread = spread.toFixed(2);
  stack.style.setProperty('--rx', `${(-ty * 7).toFixed(2)}deg`);
  stack.style.setProperty('--rz', `${(tx * 12).toFixed(2)}deg`);
  stack.dataset.tiltX = tx.toFixed(1);
  slider.value = String(Math.round(spread * 100));
  toggle.textContent = target < 0.15 ? 'Explode' : 'Collapse';
}

function activate() {
  const active = hovered >= 0 ? hovered : pinned;
  page.dataset.active = String(active);
  layers.forEach((layer, index) => {
    layer.dataset.state = active < 0 ? '' : index === active ? 'on' : 'dim';
  });
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
  detail.textContent = active < 0 ? 'Pick a layer to see what lives there.' : notes[active];
}

buttons.forEach((button, index) => {
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    pinned = pinned === index ? -1 : index;
    if (pinned >= 0 && target < 0.3) set(REST);
    activate();
  });
  button.addEventListener('pointerenter', () => { hovered = index; activate(); });
  button.addEventListener('pointerleave', () => { hovered = -1; activate(); });
  button.addEventListener('focus', () => { hovered = index; activate(); });
  button.addEventListener('blur', () => { hovered = -1; activate(); });
});

function set(value: number) {
  target = Math.min(1, Math.max(0, value));
  if (reduce) { spread = target; paint(); }
}

slider.addEventListener('input', () => set(Number(slider.value) / 100));
toggle.addEventListener('click', () => set(target < 0.15 ? REST : 0));
addEventListener('wheel', event => set(target + event.deltaY * 0.0014), { passive: true });
addEventListener('keydown', event => {
  if (event.key === 'Escape') { pinned = -1; activate(); }
});

addEventListener('pointermove', event => {
  px = (event.clientX / innerWidth) * 2 - 1;
  py = (event.clientY / innerHeight) * 2 - 1;
  lastMove = performance.now();
});
addEventListener('resize', fit);

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  time += dt;
  if (!reduce) {
    spread += (target - spread) * (1 - Math.exp(-dt * 3.2));
    const idle = now - lastMove > 1800;
    const gx = idle ? Math.sin(time * 0.45) * 0.55 : px;
    const gy = idle ? Math.cos(time * 0.33) * 0.4 : py;
    tx += (gx - tx) * (1 - Math.exp(-dt * 3));
    ty += (gy - ty) * (1 - Math.exp(-dt * 3));
  }
  paint();
  requestAnimationFrame(frame);
}

fit();
activate();
paint();
requestAnimationFrame(frame);
setTimeout(() => {
  page.dataset.phase = 'ready';
  if (!reduce) target = REST;
}, reduce ? 0 : 350);
```

## File: `src/style.css`
SHA-256: `5d73968f8ba0fcbca31eccd9c19e217d276f18a61087573b1f81d2cea2757fc8`

```css
:root {
  --night: #090a0f;
  --panel: #12141c;
  --paper: #eceef6;
  --muted: #8b90a3;
  --lime: #c6ff3d;
  --line: #ffffff1f;
  --sans: ui-sans-serif, "Inter", "Helvetica Neue", Arial, system-ui, sans-serif;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--night); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; }
button, input { font: inherit; color: inherit; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--paper);
  background:
    radial-gradient(60% 55% at 50% 52%, #1a1d3a 0%, #0d0e18 55%, var(--night) 100%);
  touch-action: none;
}
.page::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image:
    linear-gradient(#ffffff08 1px, transparent 1px),
    linear-gradient(90deg, #ffffff08 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(70% 60% at 50% 52%, #000 0%, transparent 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.06; mix-blend-mode: screen;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -0.5'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}

.logo, .role, .title, .panel, .controls, .hint {
  position: absolute; margin: 0; z-index: 3;
  opacity: 0; translate: 0 10px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo,
.page[data-phase="ready"] .role,
.page[data-phase="ready"] .title,
.page[data-phase="ready"] .panel,
.page[data-phase="ready"] .controls { opacity: 1; translate: 0 0; }
.page[data-phase="ready"] .hint { opacity: 0.5; translate: 0 0; }

.logo {
  top: 20px; left: clamp(20px, 4vw, 64px); color: inherit; text-decoration: none;
  font-weight: 700; font-size: 18px; letter-spacing: -0.02em;
}
.logo::before {
  content: ""; display: inline-block; width: 9px; height: 9px; margin-right: 8px;
  background: var(--lime); border-radius: 2px; rotate: 45deg;
}
.role {
  top: 22px; right: clamp(20px, 4vw, 64px);
  font-family: var(--mono); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted);
}

.title { top: 50%; left: clamp(20px, 4vw, 64px); translate: 0 calc(-50% + 10px); width: min(340px, 30vw); transition-delay: 0.15s; }
.page[data-phase="ready"] .title { translate: 0 -50%; }
h1 {
  margin: 0; font-size: clamp(40px, 5.2vw, 78px); line-height: 0.95; letter-spacing: -0.045em; font-weight: 750;
  background: linear-gradient(180deg, #fff 30%, #9aa0c4 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
}
.tagline { margin: 18px 0 0; font-size: clamp(15px, 1.25vw, 18px); color: var(--muted); letter-spacing: -0.01em; }

.stage { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.rig {
  position: absolute; left: 50%; top: 50%; width: 0; height: 0; perspective: 2200px;
}
.stack {
  --sp: 0; --rx: 0deg; --rz: 0deg; --s: 0.8;
  --gap: calc(1.5px + var(--sp) * 84px);
  position: absolute; left: 0; top: 0; width: 0; height: 0; transform-style: preserve-3d;
  transform: translateY(calc(var(--sp) * 8px)) scale(var(--s)) rotateX(calc(58deg + var(--rx))) rotateZ(calc(-36deg + var(--rz)));
}

.layer {
  --k: 0; --lift: 0px;
  position: absolute; left: -320px; top: -200px; width: 640px; height: 400px;
  transform-style: preserve-3d;
  transform: translateZ(calc(var(--k) * var(--gap) + var(--lift)));
  opacity: 0;
  transition: opacity 0.6s var(--ease), translate 0.6s var(--ease), filter 0.5s var(--ease);
  transition-delay: calc(var(--i, 0) * 90ms);
  translate: 0 0 120px;
}
.page[data-phase="ready"] .layer { opacity: 1; translate: 0 0 0; }
.page[data-phase="ready"] .layer[data-state="dim"] { opacity: 0.16; transition-delay: 0s; }
.layer[data-state="on"] { --lift: 30px; transition-delay: 0s; }

.plane {
  position: absolute; inset: 0; border-radius: 16px;
  border: 1px solid color-mix(in srgb, var(--hue) calc(var(--sp, 0) * 75%), transparent);
  background: color-mix(in srgb, var(--hue) calc(var(--sp, 0) * 7%), transparent);
}
.layer:first-child .plane { background: #0e1018; border-color: #ffffff14; box-shadow: 0 0 0 1px #00000040; }
.layer[data-state="on"] .plane { background: color-mix(in srgb, var(--hue) 14%, transparent); box-shadow: 0 0 60px -10px var(--hue); }
.layer:first-child[data-state="on"] .plane { background: #151826; }
.floor {
  position: absolute; inset: 14px; border-radius: 12px; pointer-events: none;
  background-image: radial-gradient(#ffffff0f 1px, transparent 1.2px); background-size: 20px 20px;
}
.tag {
  position: absolute; left: 0; bottom: calc(100% + 10px); white-space: nowrap;
  font-family: var(--mono); font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase;
  color: var(--hue); opacity: calc(var(--sp, 0) * 1.4 - 0.2);
  transform: translateZ(0.1px);
}

.wire, .surface, .t, .seg, .btn, .switch, .link, .ring, .ripple, .tip, .cursor, .art { position: absolute; left: var(--x, 0); top: var(--y, 0); }
.art { left: 0; top: 0; overflow: visible; }
.wire {
  width: var(--w); height: var(--h); border: 1px dashed var(--hue); border-radius: 6px;
  opacity: calc(var(--sp, 0) * 1.2);
}
.wire i {
  position: absolute; right: 4px; bottom: 3px; font: normal 9px var(--mono); color: var(--hue); opacity: 0.85;
}
.surface { width: var(--w); height: var(--h); border-radius: 10px; background: #181b27; border: 1px solid #ffffff14; }
.surface.side { border-radius: 0 12px 12px 0; background: #131621; border-left: 0; }

.t { margin: 0; color: #e9ebf5; font-size: 12px; line-height: 1; white-space: nowrap; letter-spacing: -0.005em; }
.t.nav { font-size: 12px; color: #c4c8da; }
.t.lab { font: 10px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: #8b90a3; }
.t.num { font-size: 22px; font-weight: 700; letter-spacing: -0.03em; }
.t.row { font: 11px var(--mono); color: #aeb3c8; }

.seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 8px; background: #ffffff10; }
.seg b { font: 600 10px var(--mono); padding: 4px 8px; border-radius: 6px; color: #aeb3c8; }
.seg b[data-on] { background: #a98bff; color: #0b0d12; }
.btn { padding: 8px 14px; border-radius: 8px; background: #6f7dff; color: #fff; font-size: 12px; font-weight: 600; line-height: 1; }
.switch { width: 34px; height: 18px; border-radius: 9px; background: var(--lime); }
.switch i { position: absolute; right: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: #0b0d12; }
.link { font-size: 12px; color: #a98bff; text-decoration: underline; text-underline-offset: 3px; line-height: 1; }

.ring { width: var(--w); height: var(--h); border-radius: 12px; border: 2px solid #ff5d5d; box-shadow: 0 0 24px #ff5d5d66; }
.ripple { width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; border: 2px solid #ff5d5d; animation: ripple 2.4s ease-out infinite; }
.tip { padding: 6px 9px; border-radius: 7px; background: #ff5d5d; color: #0b0d12; font: 600 11px var(--mono); white-space: nowrap; }
.cursor { filter: drop-shadow(0 3px 6px #0008); }
@keyframes ripple { 0% { transform: scale(0.4); opacity: 1; } 70%, 100% { transform: scale(4.6); opacity: 0; } }

.panel { right: clamp(20px, 4vw, 64px); top: 50%; translate: 0 calc(-50% + 10px); width: 250px; transition-delay: 0.3s; }
.page[data-phase="ready"] .panel { translate: 0 -50%; }
.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.legend button {
  all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%;
  padding: 10px 12px; border-radius: 10px; cursor: pointer; border: 1px solid transparent;
  transition: background 0.25s, border-color 0.25s;
  pointer-events: auto;
}
.legend button:hover { background: #ffffff0d; }
.legend button:focus-visible { outline: 2px solid var(--lime); outline-offset: 2px; }
.legend button[aria-pressed="true"] { background: #ffffff12; border-color: var(--line); }
.legend .n { font: 11px var(--mono); color: #9ea4bd; }
.legend .t { position: static; font-size: 14px; letter-spacing: -0.01em; color: var(--paper); }
.legend li::before { content: none; }
.legend li { position: relative; }
.legend li:nth-child(1) button[aria-pressed="true"] .n { color: #6f7dff; }
.legend li:nth-child(2) button[aria-pressed="true"] .n { color: #c6ff3d; }
.legend li:nth-child(3) button[aria-pressed="true"] .n { color: #ff7ab8; }
.legend li:nth-child(4) button[aria-pressed="true"] .n { color: #ffb347; }
.legend li:nth-child(5) button[aria-pressed="true"] .n { color: #3de0c5; }
.legend li:nth-child(6) button[aria-pressed="true"] .n { color: #a98bff; }
.legend li:nth-child(7) button[aria-pressed="true"] .n { color: #ff5d5d; }
.detail { margin: 16px 12px 0; font-size: 13px; line-height: 1.5; color: var(--muted); min-height: 3em; }

.controls {
  left: 50%; bottom: 58px; translate: -50% 10px; display: flex; align-items: center; gap: 14px;
  padding: 10px 14px; border-radius: 999px; background: #12141cd9; border: 1px solid var(--line);
  backdrop-filter: blur(10px); transition-delay: 0.45s; pointer-events: auto;
}
.page[data-phase="ready"] .controls { translate: -50% 0; }
.controls label { font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.controls button {
  all: unset; box-sizing: border-box; font: 600 11px var(--mono); letter-spacing: 0.06em; text-transform: uppercase;
  padding: 7px 12px; border-radius: 999px; background: var(--lime); color: #0b0d12; cursor: pointer;
}
.controls button:focus-visible, .controls input:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
#spread { appearance: none; -webkit-appearance: none; width: 180px; height: 4px; border-radius: 2px; background: #ffffff22; cursor: pointer; }
#spread::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 0; }
#spread::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 0; }

.hint { left: 50%; bottom: 22px; translate: -50% 10px; white-space: nowrap; font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: #a7adc4; transition-delay: 0.6s; }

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
  .title { width: min(260px, 26vw); }
  .panel { width: 210px; }
}

@media (max-width: 760px) {
  .title { top: 64px; translate: 0 10px; width: calc(100% - 40px); }
  .page[data-phase="ready"] .title { translate: 0 0; }
  h1 { font-size: 40px; }
  .tagline { margin-top: 8px; font-size: 15px; }
  .panel { top: auto; bottom: 112px; left: 0; right: 0; width: auto; translate: 0 10px; }
  .page[data-phase="ready"] .panel { translate: 0 0; }
  .legend { display: flex; gap: 6px; overflow-x: auto; padding: 0 20px; scrollbar-width: none; }
  .legend li { flex: none; }
  .legend button { padding: 8px 12px; border-color: var(--line); }
  .legend .n { display: none; }
  .legend .t { font-size: 12px; white-space: nowrap; }
  .detail { margin: 10px 20px 0; font-size: 12px; min-height: 0; }
  .controls { bottom: 56px; padding: 8px 12px; gap: 10px; }
  #spread { width: 110px; }
  .hint { bottom: 62px; display: none; }
  .role { display: none; }
}

@media (max-width: 600px) {
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .title, .panel, .controls, .hint, .layer { transition: none; }
  .ripple { animation: none; opacity: 0.6; transform: scale(2.2); }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `098a05609c31f5eeace00c78de469243cce1bd4e3bbb757eda943955aa459137`

```javascript
import { expect, test } from '@playwright/test';

const viewports = [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]];
const names = ['Canvas', 'Layout', 'Surfaces', 'Content', 'Type', 'Controls', 'Motion & focus'];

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
const spread = async page => Number(await page.locator('#stack').getAttribute('data-spread'));

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  expect(await page.locator('.layer').count()).toBe(7);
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
    for (const selector of ['h1', '.logo', '.controls', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('.title').boundingBox();
    const controls = await page.locator('.controls').boundingBox();
    expect(title.y + title.height).toBeLessThan(controls.y);
  });
}

test('the interface opens, then collapses and explodes with the button and slider', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect.poll(() => spread(page)).toBeGreaterThan(0.5);
  await page.getByRole('button', { name: 'Collapse' }).click();
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
  await expect(page.getByRole('button', { name: 'Explode' })).toBeVisible();
  await page.locator('#spread').fill('100');
  await expect.poll(() => spread(page)).toBeGreaterThan(0.95);
  await page.locator('#spread').fill('0');
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
});

test('scrolling pulls the layers apart', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Collapse' }).click();
  await expect.poll(() => spread(page)).toBeLessThan(0.05);
  await page.mouse.move(700, 450);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 120);
  await expect.poll(() => spread(page)).toBeGreaterThan(0.4);
});

test('the pointer tilts the stack toward it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const tilt = async () => Number(await page.locator('#stack').getAttribute('data-tilt-x'));
  for (let x = 1300; x >= 100; x -= 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeLessThan(-0.3);
  for (let x = 100; x <= 1300; x += 100) await page.mouse.move(x, 450);
  await expect.poll(tilt).toBeGreaterThan(0.3);
});

test('each layer can be inspected by keyboard and dims the others', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const buttons = page.locator('.legend button');
  await expect(buttons).toHaveCount(7);
  for (const [index, name] of names.entries()) {
    await expect(buttons.nth(index)).toContainText(name);
    await buttons.nth(index).focus();
    await expect(page.locator('.page')).toHaveAttribute('data-active', String(index));
    await expect(page.locator('.layer').nth(index)).toHaveAttribute('data-state', 'on');
    await expect(page.locator('.layer[data-state="dim"]')).toHaveCount(6);
    await expect(page.locator('#detail')).not.toHaveText('Pick a layer to see what lives there.');
  }
  await buttons.nth(4).click();
  await buttons.nth(4).blur();
  await expect(buttons.nth(4)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.layer').nth(4)).toHaveAttribute('data-state', 'on');
  await page.keyboard.press('Escape');
  await expect(page.locator('.page')).toHaveAttribute('data-active', '-1');
});

test('the layers keep a stable depth order', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const order = await page.locator('.layer').evaluateAll(layers => layers.map(layer => layer.dataset.name));
  expect(order).toEqual(names);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('opens immediately at rest with no idle drift', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    expect(await spread(page)).toBeCloseTo(0.62, 2);
    await page.waitForTimeout(1200);
    expect(await page.locator('#stack').getAttribute('data-tilt-x')).toBe('0.0');
    await page.locator('#spread').fill('100');
    await expect.poll(() => spread(page)).toBeGreaterThan(0.95);
    const transition = await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration);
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
