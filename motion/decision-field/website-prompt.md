# Inside the Prediction — AI/ML Engineer motion portfolio prompt

# Inside the Prediction

## Concept

"Inside the Prediction" is a full-screen hero for a fictional AI/ML engineer, Casey Moore. Two classes of points sit on a probability field painted by a shader. One decision threshold cuts the field into "predict positive" and "predict negative". Drag the threshold and the boundary sweeps across the data. False positives and false negatives are counted live, and precision and recall update with them. The idea is that every classifier makes two kinds of mistake and the threshold only decides how many of each you pay for.

## Look

| Token | Value | Used for |
|---|---|---|
| night | #05040c | Page background, outside the field |
| ink | #f3f0fb | Main text, positive points, tooltip text |
| muted | #9a94b4 | Role label, hint, key labels, slider label |
| faint | #5e5879 | Reserved for quiet secondary text |
| iris | #6a4dff | Low end of the field ramp and the slider track |
| amber | #ffb42e | Hot end of the field, false-positive count, slider end, logo dot |
| hot | #ff8a3a | Mid-high field colour |
| line | #ffffff1f | Panel borders, stat dividers |
| panel | #0c0a1ad9 | Control panel background |

Field ramp, from low to high probability: #07041a at 0, #241a80 at 0.2, #6a4dff at 0.4, #d8508f at 0.5, #ff8a3a at 0.64, #ffb42e at 0.82, #ffe39a at 1. Adjacent stops are blended with a smoothstep.

Fonts are system stacks with no downloads. Sans is `"Helvetica Neue", "Ubuntu Sans", "Liberation Sans", Arial, system-ui`. Mono is `"Ubuntu Sans Mono", ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The title is weight 300 with the word "Prediction" at weight 600 and a 95° gradient from #c9b8ff through #ffd58a to #ffb42e. Labels are 10 to 11 px mono, uppercase, with 0.1 to 0.14 em tracking. Stat values are 26 px mono, or 20 px on narrow layouts.

## Layout

- Top left: logo "Casey Moore" with a 8 px amber to iris radial dot. Top right: "AI/ML ENGINEER" in 11 px mono caps (hidden under 760 px wide).
- Left, vertically centred: h1 "Inside the Prediction" (clamp 40 to 70 px, 38 px narrow), the tagline "One threshold. Two kinds of mistake." and a hint paragraph. The copy block is 28 vw wide, capped at 330 px.
- Centre: the field, a plot rectangle. On wide layouts it spans from the copy's right edge + 40 px to the panel's left edge − 40 px, with 96 px top and bottom margins (56 px when the viewport is under 560 px tall). On narrow layouts it spans the full width minus 20 px margins, between the bottom of the copy and the top of the panel, minus 16 px gaps.
- Right, vertically centred: a 264 px panel with the four stats in a 2×2 grid, a threshold slider with its value, two buttons ("Move the data" white, "Only mistakes" outlined) and a key listing Positive, Negative and Misclassified.
- Bottom left: white pill link "How this page was made →" (fixed, 20 px from the bottom and left, 12 px under 600 px wide).
- Narrow (under 1000 px wide, or landscape under 560 px tall handled as wide): the copy sits at the top, the hint is hidden, the field fills the middle, the panel becomes a full-width strip at the bottom with a 2×2 grid of stats on phones it is a 4-column row, and the key and role label are hidden.
- Short landscape (under 480 px tall): the panel narrows to 240 px, the key is hidden and the stats use compact spacing.

## The field

A full-screen-rect WebGL2 fragment shader (raw, no libraries) paints the plot rectangle. For each fragment, with the plot-local uv clamped to 0 to 1:

1. Logit `L = ((u − 0.5)·c + (v − 0.5)·s)·k + amp·sin(f1·u + p1)·cos(f2·v + p2)`, with fixed model values c = cos 0.7, s = sin 0.7, k = 11, amp = 0.7, f1 = 3.4, f2 = 2.9, p1 = 1.1, p2 = 0.4. The same formula runs in the 2D fallback.
2. Probability `p = sigmoid(L)`, coloured through the ramp above.
3. Contour lines every 0.75 logit units. The line phase drifts at 0.04 per second, and a line is drawn where the distance to the nearest contour is under half a derivative width. Lines blend 14% white over the field, which keeps them thin and calm.
4. The threshold boundary is drawn at `L = logit(threshold)`, with a pale core (#fff2d9, 1 px antialiased) and an amber halo that decays with distance over about ten derivative widths and reaches 22% opacity.
5. Film grain: ±0.0175 of a hash-based noise.
6. The rect fades from the page background in on load. Outside the rect, a faint iris glow (12% at its strongest) falls off with distance.

The 2D fallback draws the same field into a 160 × 160 offscreen canvas per frame (contours at 0.14, threshold band of width 0.05 logits, halo at 40%) and scales it into the plot rect.

The shown threshold logit eases toward the target with rate 14 (`1 − e^(−dt·14)`). `dt` is capped at 0.05 s.

## Points

There are 240 points. Each has a fixed true class (labels from a seeded generator, about 47% positive) and a position from `sample(seed)`. Positives are a warm white dot of radius 3.4 px. Negatives are a dark ink-violet dot (#14082c) with a 1 px light outline. Points are placed so that classes separate along the decision direction with noise. A misclassified point (false positive or false negative) gets a ring of radius 7 px with a dark halo under a light ring. False positives use a solid ring and false negatives a dashed ring. Hovering a point draws a 12 px outline.

Point positions ease toward the current seed's positions with rate 6. Point opacity eases toward 1, or toward 0.12 when "Only mistakes" is on and the point is correct, with rate 9. On first paint the points appear in a stagger over the intro: each point's appearance is `easeOut((p − hash(i)·0.5) / 0.5)`, where p runs 0 to 1 over the 2.4 s intro, and the radius grows from 35% to 100%.

## Interaction

- Threshold: an `<input type="range">` from 5 to 95 in steps of 1, default 50. The value is the threshold `t` in `[0.05, 0.95]`. A point is predicted positive when its score is at or above `t`.
- Keyboard on the slider: ArrowRight and ArrowUp add 1; ArrowLeft and ArrowDown subtract 1; PageUp adds 10; PageDown subtracts 10; Home sets 5; End sets 95. Native key handling is cancelled so the steps are exact.
- Pointer: dragging the thumb sets the threshold directly. The thumb has an 18 px white disc with an amber glow.
- Counts: `fp` = predicted positive and actually negative. `fn` = predicted negative and actually positive. Precision = tp / (tp + fp), recall = tp / (tp + fn), each defaulting to 1 when the denominator is 0. Values are shown to two decimals. The four readouts are in an `aria-live="polite"` region, and the slider's `aria-valuetext` reads "t: N false positives, N false negatives".
- "Move the data": increments the seed. Seed `n` yields a deterministic sample (`mulberry32(n·7919 + 13)`), so the same seed always produces the same points. Points glide to the new positions. True classes are fixed across seeds, so re-seeding moves the points without swapping their colours.
- "Only mistakes": a toggle button (`aria-pressed`). When on, correct points fade to 12% opacity so only the rings remain.
- Hover: the nearest point within 18 px of the pointer gets a tooltip 14 px from it, showing "score 0.xx" (the model's probability) and "actual +/−" with the verdict ("correct", "false positive" or "false negative"). The tooltip flips to the left edge when it would overflow the right side of the viewport.

Data attributes on `<main class="page">`, updated on every change: `data-threshold` (two decimals), `data-fp`, `data-fn`, `data-precision` and `data-recall` (two decimals), `data-seed`, `data-hover` (point index or −1), `data-mistakes` (on or off), `data-renderer` (webgl or canvas), `data-layout` (wide or narrow) and `data-plot` (the plot rect in px, used by the tests). `data-phase` becomes `ready` on the first animation frame.

## Reduced motion and errors

With `prefers-reduced-motion: reduce`, the page is ready on the first frame, the intro is skipped, the field's contour drift is off (time is fixed at 0), point positions and opacities jump to their targets, the threshold and boundary jump rather than ease, and the CSS transitions and the pill animation are off. Every control still works.

If WebGL2 is unavailable, or the shader fails to compile or link, the page replaces the canvas with a fresh 2D canvas and draws the same field with `getContext('2d')`. `data-renderer` reports which path ran. The rest of the page, including the points and the counts, is unchanged. There are no network requests and no external assets.

## Acceptance checklist

- No console errors, no third-party requests, and no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- At 320×568, 390×844, 768×1024, 844×390 and 1440×900: the title, logo, copy, panel, threshold, buttons and pill are on screen, and the copy and the panel do not overlap each other or the field.
- Arrow and page keys move the threshold by the stated steps and the fp and fn counts change in the expected directions.
- Dragging the slider lowers the threshold when moved left and raises it when moved right, with recall and precision moving in opposite directions.
- "Move the data" advances the seed. Reloading returns to seed 1 with the same counts.
- Hovering a point shows its score and verdict. Moving away hides the tooltip.
- "Only mistakes" toggles `aria-pressed` and `data-mistakes`, and leaves the counts unchanged.
- The displayed readouts match the `data-*` attributes.
- Without WebGL, the 2D fallback renders a non-blank field and the threshold still updates the counts.
- Reduced motion: no transitions on the copy, panel or logo, no pill animation, and the controls still work.

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/decision-field/website-prompt.md ./rebuilds/decision-field` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `4a5e71e314373bd074c977d389fefe8e4d535302f451e13d676bac458e226b6b`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#05040c" />
    <meta name="description" content="A two-class scatter on a shader-painted probability field. Drag one threshold and watch false positives, false negatives, precision and recall change." />
    <title>Casey Moore — Inside the Prediction</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-layout="wide" data-renderer="" data-threshold="0.50" data-fp="10" data-fn="17" data-precision="0.50" data-recall="0.50" data-seed="1" data-hover="-1" data-mistakes="off">
      <canvas class="field" id="field" aria-hidden="true"></canvas>
      <canvas class="points" id="points" aria-hidden="true"></canvas>

      <a class="logo" href="./">Casey Moore</a>
      <p class="role">AI/ML Engineer</p>

      <section class="copy" aria-labelledby="title">
        <h1 id="title">Inside the <span>Prediction</span></h1>
        <p class="tagline">One threshold. Two kinds of mistake.</p>
        <p class="hint">Drag the threshold or use the arrow keys. Hover a point to read its score.</p>
      </section>

      <section class="side" aria-label="Decision controls and readout">
        <dl class="stats" aria-live="polite">
          <div class="stat fp"><dt><span class="long">False positives</span><span class="short">FP</span></dt><dd id="fp">10</dd></div>
          <div class="stat fn"><dt><span class="long">False negatives</span><span class="short">FN</span></dt><dd id="fn">17</dd></div>
          <div class="stat"><dt>Precision</dt><dd id="precision">0.50</dd></div>
          <div class="stat"><dt>Recall</dt><dd id="recall">0.50</dd></div>
        </dl>

        <div class="threshold">
          <div class="threshold-head">
            <label for="threshold">Decision threshold</label>
            <output id="threshold-value" for="threshold">0.50</output>
          </div>
          <input id="threshold" type="range" min="5" max="95" step="1" value="50" aria-describedby="threshold-note" />
          <p class="sr" id="threshold-note">Predict positive when the score is at or above this value.</p>
        </div>

        <div class="actions">
          <button id="move" type="button">Move the data</button>
          <button id="mistakes" type="button" aria-pressed="false">Only mistakes</button>
        </div>

        <ul class="key" aria-hidden="true">
          <li><i class="dot pos"></i>Positive</li>
          <li><i class="dot neg"></i>Negative</li>
          <li><i class="ring"></i>Misclassified</li>
        </ul>
      </section>

      <p class="tip" id="tip" hidden></p>
      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `b4711cc4986ddd56ca905377643a508b3a65fd13f6a5edb3183474aa1325f3c1`

```json
{
  "name": "motion-decision-field",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-decision-field",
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
SHA-256: `eaff9372184721074c79a215315386c549b0b4065075a3d3358bb1fe2fad2e27`

```json
{
  "name": "motion-decision-field",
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

## File: `src/field-2d.ts`
SHA-256: `b95ae930ce30b19f37c7f66ee25d69d734ec60a7666a14ff9e12e7d706ab2da7`

```typescript
import { logit, ramp, sigmoid } from './model';
import type { FieldFrame, FieldRenderer } from './field';

const RES = 160;

export function createCanvasField(canvas: HTMLCanvasElement): FieldRenderer {
  const ctx = canvas.getContext('2d')!;
  const buffer = document.createElement('canvas');
  buffer.width = RES;
  buffer.height = RES;
  const bctx = buffer.getContext('2d')!;
  const image = bctx.createImageData(RES, RES);
  const rgb: [number, number, number] = [0, 0, 0];
  let width = 0;
  let height = 0;
  let scale = 1;

  return {
    resize(nextWidth, nextHeight, nextScale) {
      width = nextWidth;
      height = nextHeight;
      scale = nextScale;
      const pixelWidth = Math.max(1, Math.round(width * scale));
      const pixelHeight = Math.max(1, Math.round(height * scale));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    },
    draw(frame: FieldFrame) {
      const data = image.data;
      for (let j = 0; j < RES; j++) {
        for (let i = 0; i < RES; i++) {
          const u = (i + 0.5) / RES;
          const v = 1 - (j + 0.5) / RES;
          const l = logit(u, v);
          ramp(sigmoid(l), rgb);
          const g = l / 0.75;
          const dl = 0.5 - Math.abs((g - Math.floor(g)) - 0.5);
          const line = dl < 0.06 ? 0.14 : 0;
          const dt = Math.abs(l - frame.logitThreshold);
          const band = dt < 0.05 ? 1 : 0;
          const halo = Math.exp(-dt / 0.5) * 0.4;
          let r = rgb[0] * 255;
          let gg = rgb[1] * 255;
          let b = rgb[2] * 255;
          r += (255 - r) * line;
          gg += (255 - gg) * line;
          b += (255 - b) * line;
          r += (255 - r) * band;
          gg += (242 - gg) * band;
          b += (217 - b) * band;
          r += (255 - r) * halo;
          gg += (184 - gg) * halo;
          b += (92 - b) * halo;
          const o = (j * RES + i) * 4;
          data[o] = r;
          data[o + 1] = gg;
          data[o + 2] = b;
          data[o + 3] = 255;
        }
      }
      bctx.putImageData(image, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#05040c';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = frame.intro;
      ctx.drawImage(buffer, frame.x, frame.y, frame.w, frame.h);
      ctx.globalAlpha = 1;
    },
  };
}
```

## File: `src/field-gl.ts`
SHA-256: `c6fb3ca5f2710257aa34bcea8a3560b742a16a0c26cf18af04274364f44d4b32`

```typescript
import { MODEL, RAMP_T, rampRgb } from './model';
import type { FieldFrame, FieldRenderer } from './field';

const VERT = `#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec4 uRect;
uniform vec4 uM1;
uniform vec4 uM2;
uniform vec3 uRamp[7];
uniform float uRampT[7];
uniform float uLT;
uniform float uTime;
uniform float uIntro;
out vec4 fragColor;

float logitAt(vec2 uv) {
  float lin = ((uv.x - 0.5) * uM1.x + (uv.y - 0.5) * uM1.y) * uM1.z;
  return lin + uM1.w * sin(uM2.x * uv.x + uM2.z) * cos(uM2.y * uv.y + uM2.w);
}

vec3 rampAt(float t) {
  vec3 col = uRamp[0];
  for (int i = 1; i < 7; i++) {
    col = mix(col, uRamp[i], smoothstep(uRampT[i - 1], uRampT[i], t));
  }
  return col;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = (px - uRect.xy) / uRect.zw;
  vec2 c = clamp(uv, 0.0, 1.0);
  vec3 bg = vec3(0.0196, 0.0157, 0.0471);
  vec3 iris = vec3(0.42, 0.30, 1.0);

  float dOut = length(max(abs(uv - 0.5) - 0.5, 0.0) * uRect.zw);
  vec3 outside = bg + iris * exp(-dOut / 140.0) * 0.12 * uIntro;

  float L = logitAt(c);
  float p = 1.0 / (1.0 + exp(-L));
  vec3 f = rampAt(p);

  float g = L / 0.75 + uTime * 0.04;
  float dl = 0.5 - abs(fract(g) - 0.5);
  float dg = fwidth(g);
  float contour = 1.0 - smoothstep(dg * 0.5, dg * 1.5, dl);
  f = mix(f, vec3(1.0), contour * 0.14);

  float dt = abs(L - uLT);
  float wl = fwidth(L);
  float core = 1.0 - smoothstep(wl * 0.5, wl * 1.5, dt);
  float halo = exp(-dt / (wl * 10.0 + 1e-4));
  f += vec3(1.0, 0.72, 0.36) * halo * 0.22;
  f = mix(f, vec3(1.0, 0.95, 0.85), core);

  float n = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453);
  f += (n - 0.5) * 0.035;

  vec3 inside = mix(bg, f, uIntro);
  float inMask = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  fragColor = vec4(mix(outside, inside, inMask), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function createGlField(canvas: HTMLCanvasElement): FieldRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const vert = compile(gl, gl.VERTEX_SHADER, VERT);
  const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRect = gl.getUniformLocation(program, 'uRect');
  const uM1 = gl.getUniformLocation(program, 'uM1');
  const uM2 = gl.getUniformLocation(program, 'uM2');
  const uRamp = gl.getUniformLocation(program, 'uRamp[0]');
  const uRampT = gl.getUniformLocation(program, 'uRampT[0]');
  const uLT = gl.getUniformLocation(program, 'uLT');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uIntro = gl.getUniformLocation(program, 'uIntro');

  const rampFlat = new Float32Array(rampRgb.length * 3);
  rampRgb.forEach((rgb, i) => rampFlat.set(rgb, i * 3));
  const rampT = new Float32Array(RAMP_T);
  gl.uniform4f(uM1, MODEL.c, MODEL.s, MODEL.k, MODEL.amp);
  gl.uniform4f(uM2, MODEL.f1, MODEL.f2, MODEL.p1, MODEL.p2);
  gl.uniform3fv(uRamp, rampFlat);
  gl.uniform1fv(uRampT, rampT);

  let viewHeight = 0;
  let scale = 1;

  return {
    resize(width, height, nextScale) {
      scale = nextScale;
      viewHeight = height;
      const pixelWidth = Math.max(1, Math.round(width * scale));
      const pixelHeight = Math.max(1, Math.round(height * scale));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(frame: FieldFrame) {
      const { x, y, w, h } = frame;
      gl.uniform4f(uRect, x * scale, (viewHeight - (y + h)) * scale, w * scale, h * scale);
      gl.uniform1f(uLT, frame.logitThreshold);
      gl.uniform1f(uTime, frame.time);
      gl.uniform1f(uIntro, frame.intro);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
```

## File: `src/field.ts`
SHA-256: `817debf7baadf83b2e3dcebf6933bd76943172ebcc3dd1b1c4c9c6fdf97760b7`

```typescript
export type FieldFrame = {
  x: number;
  y: number;
  w: number;
  h: number;
  logitThreshold: number;
  time: number;
  intro: number;
};

export interface FieldRenderer {
  resize(width: number, height: number, scale: number): void;
  draw(frame: FieldFrame): void;
}
```

## File: `src/main.ts`
SHA-256: `47afe023c71fd4fef649101164e501f690fb3c28b079029516957d5177161acd`

```typescript
import './style.css';
import { N, labels, sample, score, toLogit } from './model';
import { createGlField } from './field-gl';
import { createCanvasField } from './field-2d';
import type { FieldRenderer } from './field';

type Rect = { x: number; y: number; w: number; h: number };
type Coords = { u: Float32Array; v: Float32Array };

const TAU = Math.PI * 2;
const POS = '#f7f3ff';
const NEG = '#14082c';
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };

const page = document.querySelector<HTMLElement>('.page')!;
const copy = document.querySelector<HTMLElement>('.copy')!;
const side = document.querySelector<HTMLElement>('.side')!;
const slider = document.querySelector<HTMLInputElement>('#threshold')!;
const readout = document.querySelector<HTMLElement>('#threshold-value')!;
const fpOut = document.querySelector<HTMLElement>('#fp')!;
const fnOut = document.querySelector<HTMLElement>('#fn')!;
const precisionOut = document.querySelector<HTMLElement>('#precision')!;
const recallOut = document.querySelector<HTMLElement>('#recall')!;
const moveButton = document.querySelector<HTMLButtonElement>('#move')!;
const mistakeButton = document.querySelector<HTMLButtonElement>('#mistakes')!;
const pointCanvas = document.querySelector<HTMLCanvasElement>('#points')!;
const pointCtx = pointCanvas.getContext('2d')!;
const tip = document.querySelector<HTMLElement>('#tip')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function freshFieldCanvas(current: HTMLCanvasElement): HTMLCanvasElement {
  const next = document.createElement('canvas');
  next.id = 'field';
  next.className = 'field';
  next.setAttribute('aria-hidden', 'true');
  current.replaceWith(next);
  return next;
}

function createRenderer(): FieldRenderer {
  let canvas = document.querySelector<HTMLCanvasElement>('#field')!;
  try {
    const gl = createGlField(canvas);
    if (gl) {
      page.dataset.renderer = 'webgl';
      return gl;
    }
  } catch {
    // fall through to the 2D canvas below
  }
  canvas = freshFieldCanvas(canvas);
  page.dataset.renderer = 'canvas';
  return createCanvasField(canvas);
}

const renderer = createRenderer();

let plot: Rect = { x: 0, y: 0, w: 1, h: 1 };
let viewW = 0;
let viewH = 0;
let dpr = 1;

let seed = 1;
const cur: Coords = { u: new Float32Array(N), v: new Float32Array(N) };
const goal: Coords = { u: new Float32Array(N), v: new Float32Array(N) };
const scores = new Float32Array(N);
const alpha = new Float32Array(N).fill(1);
const kind = new Uint8Array(N);

let threshold = 0.5;
let shownLogit = toLogit(0.5);
let mistakesOnly = false;
let intro = reduce ? 1 : 0;
let clock = 0;
let last = 0;
let hovered = -1;
let measured = '';
let pointerX = -1;
let pointerY = -1;

const hash = (i: number) => (i * 0.61803398875) % 1;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function box(el: HTMLElement) {
  return { left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight };
}

function layout() {
  viewW = innerWidth;
  viewH = innerHeight;
  const wide = viewW >= 1000 || (viewW > viewH && viewH < 560);
  page.dataset.layout = wide ? 'wide' : 'narrow';
  const c = box(copy);
  const s = box(side);
  measured = `${c.top},${c.bottom},${s.top},${s.left}`;
  if (wide) {
    const margin = viewH < 560 ? 56 : 96;
    const left = c.right + 40;
    const right = s.left - 40;
    plot = { x: left, y: margin, w: Math.max(160, right - left), h: viewH - margin * 2 };
  } else {
    const top = c.bottom + 16;
    const bottom = s.top - 16;
    plot = { x: 20, y: top, w: viewW - 40, h: Math.max(120, bottom - top) };
  }
  dpr = Math.min(devicePixelRatio || 1, 2);
  page.dataset.plot = [plot.x, plot.y, plot.w, plot.h].map(n => Math.round(n)).join(',');
  renderer.resize(viewW, viewH, Math.min(devicePixelRatio || 1, 1.5));
  pointCanvas.width = Math.round(viewW * dpr);
  pointCanvas.height = Math.round(viewH * dpr);
}

function setSeed(next: number, instant: boolean) {
  seed = next;
  const data = sample(seed);
  goal.u.set(data.u);
  goal.v.set(data.v);
  if (instant) {
    cur.u.set(data.u);
    cur.v.set(data.v);
  }
  for (let i = 0; i < N; i++) scores[i] = score(goal.u[i], goal.v[i]);
  page.dataset.seed = String(seed);
  update();
}

function update() {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < N; i++) {
    const predicted = scores[i] >= threshold;
    const actual = labels[i] === 1;
    kind[i] = predicted && !actual ? 1 : !predicted && actual ? 2 : 0;
    if (predicted && actual) tp++;
    if (kind[i] === 1) fp++;
    if (kind[i] === 2) fn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const t = threshold.toFixed(2);
  page.dataset.threshold = t;
  page.dataset.fp = String(fp);
  page.dataset.fn = String(fn);
  page.dataset.precision = precision.toFixed(2);
  page.dataset.recall = recall.toFixed(2);
  readout.textContent = t;
  fpOut.textContent = String(fp);
  fnOut.textContent = String(fn);
  precisionOut.textContent = precision.toFixed(2);
  recallOut.textContent = recall.toFixed(2);
  slider.setAttribute('aria-valuetext', `${t}: ${fp} false positives, ${fn} false negatives`);
}

function setThreshold(percent: number) {
  const clamped = Math.min(95, Math.max(5, Math.round(percent)));
  threshold = clamped / 100;
  slider.value = String(clamped);
  update();
}

slider.addEventListener('input', () => setThreshold(Number(slider.value)));
slider.addEventListener('keydown', event => {
  if (event.key === 'Home') {
    event.preventDefault();
    setThreshold(5);
    return;
  }
  if (event.key === 'End') {
    event.preventDefault();
    setThreshold(95);
    return;
  }
  const step = STEP[event.key];
  if (step === undefined) return;
  event.preventDefault();
  setThreshold(Math.round(threshold * 100) + step);
});

moveButton.addEventListener('click', () => setSeed(seed + 1, false));

mistakeButton.addEventListener('click', () => {
  mistakesOnly = !mistakesOnly;
  mistakeButton.setAttribute('aria-pressed', String(mistakesOnly));
  page.dataset.mistakes = mistakesOnly ? 'on' : 'off';
});

addEventListener('pointermove', event => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});
document.documentElement.addEventListener('pointerleave', () => {
  pointerX = -1;
  pointerY = -1;
});
addEventListener('resize', layout);
new ResizeObserver(layout).observe(copy);
new ResizeObserver(layout).observe(side);
document.fonts.ready.then(layout);
function toScreen(i: number) {
  return { x: plot.x + cur.u[i] * plot.w, y: plot.y + (1 - cur.v[i]) * plot.h };
}

function pick(): number {
  if (pointerX < 0) return -1;
  let best = -1;
  let bestD = 18 * 18;
  for (let i = 0; i < N; i++) {
    const p = toScreen(i);
    const d = (p.x - pointerX) ** 2 + (p.y - pointerY) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

const VERDICT = ['correct', 'false positive', 'false negative'];

function showTip(i: number) {
  const p = toScreen(i);
  const actual = labels[i] === 1 ? '+' : '−';
  tip.innerHTML = `<b>score ${scores[i].toFixed(2)}</b><span>actual ${actual} · ${VERDICT[kind[i]]}</span>`;
  tip.dataset.kind = String(kind[i]);
  tip.hidden = false;
  let x = p.x + 14;
  if (x + tip.offsetWidth > viewW - 8) x = p.x - 14 - tip.offsetWidth;
  const y = Math.min(viewH - tip.offsetHeight - 8, Math.max(8, p.y - 14));
  tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

function drawPoints(p: number) {
  pointCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pointCtx.clearRect(0, 0, viewW, viewH);
  for (let i = 0; i < N; i++) {
    const appear = easeOut(clamp01((p - hash(i) * 0.5) / 0.5));
    if (appear <= 0) continue;
    const { x, y } = toScreen(i);
    const r = 3.4 * (0.35 + 0.65 * appear);
    pointCtx.globalAlpha = alpha[i] * appear;
    pointCtx.beginPath();
    pointCtx.arc(x, y, r, 0, TAU);
    if (labels[i]) {
      pointCtx.fillStyle = POS;
      pointCtx.fill();
    } else {
      pointCtx.fillStyle = NEG;
      pointCtx.fill();
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = 'rgba(243, 239, 255, 0.8)';
      pointCtx.stroke();
    }
    if (kind[i]) {
      pointCtx.beginPath();
      pointCtx.arc(x, y, 7, 0, TAU);
      pointCtx.lineWidth = 2.4;
      pointCtx.strokeStyle = 'rgba(8, 4, 16, 0.5)';
      pointCtx.setLineDash([]);
      pointCtx.stroke();
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = '#fff6e4';
      pointCtx.setLineDash(kind[i] === 2 ? [3, 2.5] : []);
      pointCtx.stroke();
      pointCtx.setLineDash([]);
    }
    if (i === hovered) {
      pointCtx.beginPath();
      pointCtx.arc(x, y, 12, 0, TAU);
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = '#ffffff';
      pointCtx.globalAlpha = 1;
      pointCtx.stroke();
    }
  }
  pointCtx.globalAlpha = 1;
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const signature = `${box(copy).top},${box(copy).bottom},${box(side).top},${box(side).left}`;
  if (signature !== measured) layout();
  if (reduce) {
    shownLogit = toLogit(threshold);
    cur.u.set(goal.u);
    cur.v.set(goal.v);
    for (let i = 0; i < N; i++) alpha[i] = mistakesOnly && kind[i] === 0 ? 0.12 : 1;
  } else {
    clock += dt;
    intro = Math.min(1, intro + dt / 2.4);
    shownLogit += (toLogit(threshold) - shownLogit) * (1 - Math.exp(-dt * 14));
    const move = 1 - Math.exp(-dt * 6);
    const fade = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < N; i++) {
      cur.u[i] += (goal.u[i] - cur.u[i]) * move;
      cur.v[i] += (goal.v[i] - cur.v[i]) * move;
      const target = mistakesOnly && kind[i] === 0 ? 0.12 : 1;
      alpha[i] += (target - alpha[i]) * fade;
    }
  }
  const eased = 1 - Math.pow(1 - intro, 3);
  renderer.draw({
    x: plot.x,
    y: plot.y,
    w: plot.w,
    h: plot.h,
    logitThreshold: shownLogit,
    time: reduce ? 0 : clock,
    intro: eased,
  });

  const h = pick();
  if (h !== hovered) {
    hovered = h;
    page.dataset.hover = String(h);
    if (h >= 0) showTip(h);
    else tip.hidden = true;
  } else if (h >= 0) {
    showTip(h);
  }
  drawPoints(eased);
  requestAnimationFrame(frame);
}

setSeed(seed, true);
layout();
requestAnimationFrame(t => {
  last = t;
  page.dataset.phase = 'ready';
  frame(t);
});
```

## File: `src/model.ts`
SHA-256: `128192eea2b4d5cfa6376a61af521601df542872d946632282e8f2387ea9d9a9`

```typescript
export const N = 240;

export type Model = { c: number; s: number; k: number; amp: number; f1: number; f2: number; p1: number; p2: number };

// the fitted model is fixed; "Move the data" re-samples the points, not the field
export const MODEL: Model = {
  c: Math.cos(0.7), s: Math.sin(0.7), k: 11, amp: 0.7, f1: 3.4, f2: 2.9, p1: 1.1, p2: 0.4,
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function logit(u: number, v: number, m: Model = MODEL): number {
  const lin = ((u - 0.5) * m.c + (v - 0.5) * m.s) * m.k;
  return lin + m.amp * Math.sin(m.f1 * u + m.p1) * Math.cos(m.f2 * v + m.p2);
}

export const sigmoid = (l: number) => 1 / (1 + Math.exp(-l));
export const score = (u: number, v: number) => sigmoid(logit(u, v));
export const toLogit = (t: number) => Math.log(t / (1 - t));

// true classes are fixed for every seed, so re-seeding moves points without swapping their colours
const classRng = mulberry32(2024);
export const labels: Uint8Array = Uint8Array.from({ length: N }, () => (classRng() < 0.47 ? 1 : 0));

export function sample(seed: number): { u: Float32Array; v: Float32Array } {
  const r = mulberry32(seed * 7919 + 13);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-9))) * Math.cos(2 * Math.PI * r());
  const { c, s } = MODEL;
  const u = new Float32Array(N);
  const v = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const side = labels[i] ? 1 : -1;
    const along = gauss() * 0.17;
    const across = side * 0.15 + gauss() * 0.11;
    u[i] = Math.min(0.97, Math.max(0.03, 0.5 + c * across - s * along));
    v[i] = Math.min(0.97, Math.max(0.03, 0.5 + s * across + c * along));
  }
  return { u, v };
}

// field colour ramp, shared by the shader and the 2D fallback
export const RAMP_T = [0, 0.2, 0.4, 0.5, 0.64, 0.82, 1];
export const RAMP_C = ['#07041a', '#241a80', '#6a4dff', '#d8508f', '#ff8a3a', '#ffb42e', '#ffe39a'];

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const rampRgb = RAMP_C.map(hexToRgb);

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function ramp(t: number, out: [number, number, number]) {
  let [r, g, b] = rampRgb[0];
  for (let i = 1; i < rampRgb.length; i++) {
    const k = smooth(RAMP_T[i - 1], RAMP_T[i], t);
    r += (rampRgb[i][0] - r) * k;
    g += (rampRgb[i][1] - g) * k;
    b += (rampRgb[i][2] - b) * k;
  }
  out[0] = r; out[1] = g; out[2] = b;
}
```

## File: `src/style.css`
SHA-256: `bd6f05dc822939e8f0e69b20b76c2120de259c157e06b8ed2d6d5a2e83350d30`

```css
:root {
  --night: #05040c;
  --ink: #f3f0fb;
  --muted: #9a94b4;
  --faint: #5e5879;
  --iris: #6a4dff;
  --amber: #ffb42e;
  --hot: #ff8a3a;
  --line: #ffffff1f;
  --panel: #0c0a1ad9;
  --sans: "Helvetica Neue", "Ubuntu Sans", "Liberation Sans", Arial, system-ui, sans-serif;
  --mono: "Ubuntu Sans Mono", ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--night); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; }
button, input, output { font: inherit; color: inherit; }
[hidden] { display: none !important; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--ink); background: var(--night);
  touch-action: none;
}

.field, .points {
  position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block;
}
.points { pointer-events: none; }

.logo, .role, .copy, .side, .hint {
  position: absolute; margin: 0; z-index: 3;
  opacity: 0; translate: 0 10px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo,
.page[data-phase="ready"] .role,
.page[data-phase="ready"] .copy,
.page[data-phase="ready"] .side { opacity: 1; translate: 0 0; }

.logo {
  top: 20px; left: clamp(20px, 4vw, 64px); color: inherit; text-decoration: none;
  font-weight: 600; font-size: 16px; letter-spacing: -0.01em;
}
.logo::before {
  content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #fff, var(--amber) 60%, var(--iris));
  vertical-align: 1px;
}
.role {
  top: 23px; right: clamp(20px, 4vw, 64px);
  font: 11px var(--mono); letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted);
}

.copy {
  left: clamp(20px, 4vw, 64px); top: 50%; width: min(330px, 28vw);
  translate: 0 calc(-50% + 10px); transition-delay: 0.15s;
}
.page[data-phase="ready"] .copy { translate: 0 -50%; }

h1 {
  margin: 0; font-weight: 300; font-size: clamp(40px, 4.6vw, 70px); line-height: 0.98; letter-spacing: -0.035em;
  color: #fff;
}
h1 span {
  font-weight: 600;
  background: linear-gradient(95deg, #c9b8ff 0%, #ffd58a 60%, #ffb42e 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.tagline { margin: 22px 0 0; font-size: clamp(15px, 1.2vw, 17px); line-height: 1.4; color: var(--ink); letter-spacing: -0.01em; }
.copy .hint {
  position: static; margin: 26px 0 0; max-width: 28ch; font-size: 13px; line-height: 1.55; color: #b4aecf;
  opacity: 1; translate: none;
}

.side {
  right: clamp(20px, 4vw, 64px); top: 50%; width: 264px;
  translate: 0 calc(-50% + 10px); transition-delay: 0.3s;
  padding: 20px; border-radius: 16px; background: var(--panel); border: 1px solid var(--line);
  backdrop-filter: blur(12px);
}
.page[data-phase="ready"] .side { translate: 0 -50%; }

.stats { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; margin: 0; background: var(--line); border-radius: 10px; overflow: hidden; }
.stat { margin: 0; padding: 12px 12px 13px; background: #0c0a1a; }
.stat dt { font: 10px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.stat dt .short { display: none; }
.stat dd { margin: 6px 0 0; font: 500 26px var(--mono); letter-spacing: -0.04em; font-variant-numeric: tabular-nums; color: #fff; }
.stat.fp dd { color: var(--amber); }
.stat.fn dd { color: #d7cdff; }

.threshold { margin-top: 20px; }
.threshold-head { display: flex; align-items: baseline; justify-content: space-between; }
.threshold label { font: 11px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
#threshold-value { font: 500 15px var(--mono); color: #fff; font-variant-numeric: tabular-nums; }
#threshold {
  -webkit-appearance: none; appearance: none; width: 100%; height: 20px; margin: 10px 0 0; background: transparent; cursor: pointer;
}
#threshold::-webkit-slider-runnable-track {
  height: 4px; border-radius: 2px;
  background: linear-gradient(90deg, var(--iris), #c46cc0 50%, var(--amber));
}
#threshold::-moz-range-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, var(--iris), #c46cc0 50%, var(--amber)); }
#threshold::-webkit-slider-thumb {
  -webkit-appearance: none; width: 18px; height: 18px; margin-top: -7px; border-radius: 50%;
  background: #fff; border: 0; box-shadow: 0 0 0 4px #ffffff1a, 0 0 18px #ffb42e66;
}
#threshold::-moz-range-thumb {
  width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 0 0 4px #ffffff1a, 0 0 18px #ffb42e66;
}
#threshold:focus-visible { outline: none; }
#threshold:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px var(--night), 0 0 0 4px #fff; }
#threshold:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 2px var(--night), 0 0 0 4px #fff; }

.sr {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

.actions { display: grid; gap: 8px; margin-top: 18px; }
.actions button {
  all: unset; box-sizing: border-box; display: block; text-align: center; cursor: pointer;
  padding: 10px 12px; border-radius: 999px; font: 500 13px var(--sans); letter-spacing: -0.005em;
  border: 1px solid var(--line); color: var(--ink); transition: background 0.3s var(--ease), border-color 0.3s var(--ease), color 0.3s var(--ease);
}
.actions button:hover { background: #ffffff0f; }
#move { background: #fff; color: #0a0814; border-color: transparent; font-weight: 600; }
#move:hover { background: #ffe9c2; }
#mistakes[aria-pressed="true"] { background: #ffb42e1f; border-color: #ffb42e88; color: #ffd98a; }
.actions button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }

.key { list-style: none; margin: 18px 0 0; padding: 14px 0 0; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 8px 14px; }
.key li { display: flex; align-items: center; gap: 7px; font: 10px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; color: #b4aecf; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.dot.pos { background: #f7f3ff; }
.dot.neg { background: #14082c; box-shadow: inset 0 0 0 1px #f3f0fb; }
.key .ring { width: 12px; height: 12px; border-radius: 50%; border: 1.4px dashed #fff; flex: none; }

.tip {
  position: absolute; left: 0; top: 0; z-index: 5; margin: 0; pointer-events: none; white-space: nowrap;
  display: grid; gap: 2px; padding: 7px 10px; border-radius: 7px; background: #0b0917e6; border: 1px solid #ffffff24;
  font: 11px var(--mono); color: var(--ink); box-shadow: 0 10px 30px -10px #000c;
}
.tip b { font-weight: 600; font-variant-numeric: tabular-nums; }
.tip span { color: var(--muted); }
.tip[data-kind="1"] b { color: var(--amber); }
.tip[data-kind="2"] b { color: #d7cdff; }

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
.pill:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }

.page[data-layout="narrow"] .copy { top: 58px; translate: 0 10px; width: calc(100% - 40px); }
.page[data-layout="narrow"][data-phase="ready"] .copy { translate: 0 0; }
.page[data-layout="narrow"] h1 { font-size: 38px; }
.page[data-layout="narrow"] .tagline { margin-top: 8px; font-size: 14px; }
.page[data-layout="narrow"] .copy .hint { display: none; }
.page[data-layout="narrow"] .side {
  top: auto; bottom: 64px; left: 20px; right: 20px; width: auto; translate: 0 10px; padding: 14px;
}
.page[data-layout="narrow"][data-phase="ready"] .side { translate: 0 0; }
.page[data-layout="narrow"] .stat dd { font-size: 20px; }
.page[data-layout="narrow"] .stat dt .long { display: none; }
.page[data-layout="narrow"] .stat dt .short { display: inline; }
.page[data-layout="narrow"] .stats { grid-template-columns: repeat(4, 1fr); }
.page[data-layout="narrow"] .stat { padding: 9px 8px 10px; }
.page[data-layout="narrow"] .threshold { margin-top: 12px; }
.page[data-layout="narrow"] .actions { grid-template-columns: 1fr 1fr; margin-top: 12px; }
.page[data-layout="narrow"] .actions button { padding: 9px 8px; font-size: 12px; }
.page[data-layout="narrow"] .key { display: none; }
.page[data-layout="narrow"] .role { display: none; }

@media (max-width: 600px) {
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
}

@media (max-height: 560px) and (min-width: 600px) {
  .copy .hint { display: none; }
}

@media (max-height: 480px) and (min-width: 600px) {
  .side { width: 240px; padding: 12px; }
  .stat { padding: 8px 10px; }
  .stat dd { margin-top: 2px; font-size: 20px; }
  .stat dt .long { display: none; }
  .stat dt .short { display: inline; }
  .threshold { margin-top: 12px; }
  .actions { margin-top: 12px; gap: 6px; }
  .actions button { padding: 7px 10px; }
  .key { display: none; }
}

@media (max-width: 360px) {
  .page[data-layout="narrow"] h1 { font-size: 32px; }
  .page[data-layout="narrow"] .copy { top: 48px; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .copy, .side, .hint, .actions button { transition: none; }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `49ed17bb39d346ea21e199035be8b80be9f2f9f3f6876cb5091cd288abf36a99`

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
const attr = (page, name) => page.locator('.page').getAttribute(`data-${name}`);
const num = async (page, name) => Number(await attr(page, name));

async function plotRect(page) {
  const [x, y, w, h] = (await attr(page, 'plot')).split(',').map(Number);
  return { x, y, w, h };
}

test('no console errors, no third-party requests, no sideways scroll', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1')) external.push(request.url()); });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('h1')).toHaveText('Inside the Prediction');
  await expect(page.locator('.pill')).toHaveAttribute('href', './');
  expect(['webgl', 'canvas']).toContain(await attr(page, 'renderer'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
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
    for (const selector of ['h1', '.logo', '.tagline', '.side', '#threshold', '#move', '#mistakes', '.pill']) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y, `${selector} top`).toBeGreaterThanOrEqual(-0.5);
      expect(box.x + box.width, `${selector} right`).toBeLessThanOrEqual(width + 0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const copy = await page.locator('.copy').boundingBox();
    const side = await page.locator('.side').boundingBox();
    const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlaps(copy, side)).toBe(false);
    const plot = await plotRect(page);
    const rect = { x: plot.x, y: plot.y, width: plot.w, height: plot.h };
    expect(overlaps(rect, copy)).toBe(false);
    expect(overlaps(rect, side)).toBe(false);
  });
}

test('arrow keys and page keys move the threshold and the error counts follow', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const slider = page.locator('#threshold');
  await slider.focus();
  expect(await attr(page, 'threshold')).toBe('0.50');
  const fp0 = await num(page, 'fp');
  const fn0 = await num(page, 'fn');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.51');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.49');
  await page.keyboard.press('PageDown');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.39');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.19');
  expect(await num(page, 'fp')).toBeGreaterThan(fp0);
  expect(await num(page, 'fn')).toBeLessThan(fn0);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.89');
  expect(await num(page, 'fp')).toBeLessThan(fp0);
  expect(await num(page, 'fn')).toBeGreaterThan(fn0);
  await expect(page.locator('#fp')).toHaveText(String(await num(page, 'fp')));
  await expect(page.locator('#threshold-value')).toHaveText('0.89');
});

test('dragging the slider sweeps precision and recall in opposite directions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const slider = page.locator('#threshold');
  const rest = () => page.locator('.side').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished.catch(() => null))));
  await rest();
  let box = await slider.boundingBox();
  let y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.5, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.15, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => num(page, 'threshold')).toBeLessThan(0.3);
  const lowRecall = await num(page, 'recall');
  const lowPrecision = await num(page, 'precision');
  await rest();
  box = await slider.boundingBox();
  y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.15, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.85, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => num(page, 'threshold')).toBeGreaterThan(0.7);
  expect(await num(page, 'recall')).toBeLessThan(lowRecall);
  expect(await num(page, 'precision')).toBeGreaterThanOrEqual(lowPrecision);
});

test('Move the data re-seeds deterministically', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const read = async () => `${await attr(page, 'seed')}:${await attr(page, 'fp')}:${await attr(page, 'fn')}:${await attr(page, 'precision')}`;
  const first = await read();
  await page.getByRole('button', { name: 'Move the data' }).click();
  await expect(page.locator('.page')).toHaveAttribute('data-seed', '2');
  const second = await read();
  expect(second).not.toBe(first);
  await expect(page.locator('#fn')).toHaveText(await attr(page, 'fn'));
  await page.reload();
  await ready(page);
  expect(await read()).toBe(first);
  await page.getByRole('button', { name: 'Move the data' }).click();
  expect(await read()).toBe(second);
});

test('hovering a point shows its score and verdict', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await settle(page);
  const plot = await plotRect(page);
  await expect(page.locator('#tip')).toBeHidden();
  let found = false;
  for (let j = 0; j < 14 && !found; j++) {
    for (let i = 0; i < 14 && !found; i++) {
      await page.mouse.move(plot.x + (plot.w * (i + 0.5)) / 14, plot.y + (plot.h * (j + 0.5)) / 14);
      found = (await num(page, 'hover')) >= 0;
    }
  }
  expect(found).toBe(true);
  await expect(page.locator('#tip')).toBeVisible();
  await expect(page.locator('#tip')).toContainText(/score 0\.\d\d/);
  await expect(page.locator('#tip')).toContainText(/correct|false positive|false negative/);
  await page.mouse.move(10, 880);
  await expect(page.locator('#tip')).toBeHidden();
});

test('the mistakes toggle is a pressed button and keeps the counts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const button = page.getByRole('button', { name: 'Only mistakes' });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const fp = await attr(page, 'fp');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'on');
  expect(await attr(page, 'fp')).toBe(fp);
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'off');
});

test('the readouts and data attributes agree', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.locator('#threshold').fill('35');
  await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.35');
  await expect(page.locator('#threshold-value')).toHaveText('0.35');
  await expect(page.locator('#fp')).toHaveText(await attr(page, 'fp'));
  await expect(page.locator('#fn')).toHaveText(await attr(page, 'fn'));
  await expect(page.locator('#precision')).toHaveText(await attr(page, 'precision'));
  await expect(page.locator('#recall')).toHaveText(await attr(page, 'recall'));
  const precision = await num(page, 'precision');
  const recall = await num(page, 'recall');
  expect(precision).toBeGreaterThanOrEqual(0);
  expect(precision).toBeLessThanOrEqual(1);
  expect(recall).toBeGreaterThanOrEqual(0);
  expect(recall).toBeLessThanOrEqual(1);
});

test.describe('without WebGL', () => {
  test('falls back to the 2D canvas and still works', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
        return original.call(this, type, ...rest);
      };
    });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.page')).toHaveAttribute('data-renderer', 'canvas');
    await page.locator('#threshold').fill('30');
    await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.30');
    await expect.poll(() => page.evaluate(() => {
      const canvas = document.querySelector('#field');
      const ctx = canvas.getContext('2d');
      const px = ctx.getImageData(Math.round(canvas.width * 0.7), Math.round(canvas.height * 0.5), 1, 1).data;
      return px[0] + px[1] + px[2];
    })).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('jumps to state with no entrance or easing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    for (const selector of ['.logo', '.copy', '.side']) {
      const transition = await page.locator(selector).evaluate(el => getComputedStyle(el).transitionDuration);
      expect(transition, selector).toBe('0s');
    }
    expect(await page.locator('.pill').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    await expect(page.locator('.side')).toHaveCSS('opacity', '1');
    await page.locator('#threshold').fill('20');
    await expect(page.locator('.page')).toHaveAttribute('data-threshold', '0.20');
    await page.getByRole('button', { name: 'Only mistakes' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-mistakes', 'on');
    await page.getByRole('button', { name: 'Move the data' }).click();
    await expect(page.locator('.page')).toHaveAttribute('data-seed', '2');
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
