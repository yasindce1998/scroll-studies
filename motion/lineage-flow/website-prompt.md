# From Raw to Reliable — Data Engineer motion portfolio prompt

## Concept

"From Raw to Reliable" is a full-screen portfolio hero for a fictional data engineer, Kai Brooks. One reported number, $1,284,300 of monthly revenue, is traced back through its lineage as a left-to-right Sankey. Particles flow along bezier bands from four raw source tables, through cleaning and joins, into the final metric. Band widths are proportional to row counts. Small quality gates on the bands drop the bad rows and show how many. Click the total and the whole upstream trace lights up. Break one source and the total visibly stops being reliable. Calm, precise, editorial.

## Look

| Token | Value | Used for |
|---|---|---|
| ink | #070d1c | Page background base |
| ink glow | #13244f, #0a2b33 | Corner gradients (top right blue, bottom left teal) |
| paper | #e8edf7 | Main text, metric node |
| muted | #93a1bf | Labels, hints, notes |
| mint | #4fe3b5 | stripe_charges lineage, logo dot, "Reliable", selected total |
| gold | #f2c46d | app_store_sales lineage |
| rose | #f29aab | partner_invoices lineage |
| slate | #8fb4e8 | fx_rates lineage and the dashed rate lookups |
| alert | #ff7a57 | Dropped rows, stale source, unreliable total |
| line | #ffffff1f | Hairlines and chip borders |

Fonts are system stacks, no downloads. Sans is `"Avenir Next", "SF Pro Display", "Segoe UI Variable Display", "Helvetica Neue", "Ubuntu Sans", "Liberation Sans", system-ui` with `font-variant-numeric: tabular-nums lining-nums`. Mono is `ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas`. The h1 is weight 600 at up to 68 px with -0.045em tracking, white to periwinkle gradient, and "Reliable" in a mint gradient. The background is two radial glows over a vertical #091129 to ink gradient, with a 5% noise overlay.

## Layout

Desktop (1440 x 900): a three-column grid with padding `84px var(--pad) 76px`, where `--pad` is `clamp(20px, 4vw, 64px)`.

- Top left: logo "Kai Brooks" with a mint dot. Top right: "DATA ENGINEER" in mono caps.
- Left column (260 to 400 px): h1, tagline "A total you can trace.", and the hint "Hover a band · Click any step · Break a source", vertically centred.
- Middle: the canvas stage. It fills the grid cell, with 112 px reserved on its right for the last column's labels.
- Right column (236 to 290 px), vertically centred: the metric name, the total as a button, the "Break a source" switch with a status note, and a live readout panel.
- Under the stage: the step list, four groups (Raw, Cleaned, Joined, Reported) of pill buttons, one per node.
- Bottom left: the white "How this page was made →" pill.

Portrait and phones (900 px wide or less in portrait, or 640 px or less): a single column. The title is on top, then the canvas, then the total beside the switch, then a fixed-height readout, then the step list as one horizontally scrolling row. The role label is hidden. Below 640 px the pill moves to the bottom right.

Short landscape (844 x 390): two columns. Title, total, switch and a compact readout sit on the left, and the canvas and a scrolling step list on the right.

## The Sankey

The canvas is drawn with Canvas 2D at up to 2x device pixel ratio. Eleven nodes sit in four columns, placed at `left + i x (lastX - left) / 3`. Each node is a 12 px bar (8 px on narrow screens). A node's height is its rows in (rows out for sources) times one shared scale, so every column fits. Nodes are centred vertically in their column with a gap of `clamp(22, 4.5% of height, 34)` px (14 px on narrow screens).

| Column | Nodes |
|---|---|
| Raw | stripe_charges 52,400 rows, partner_invoices 4,300, fx_rates 3,100, app_store_sales 18,200 |
| Cleaned | stg_charges, stg_invoices, stg_fx, stg_store |
| Joined | fct_web, fct_apps |
| Reported | monthly_revenue (72,500 in, 800 dropped, 71,700 out) |

Twelve bands join them. Each band is a polygon sampled at 48 points along a cubic bezier with control x at the midpoint, so top and bottom edges leave and arrive horizontally. A band starts as wide as the rows it carries and ends as wide as the rows that survive its gate. The dropped share shows as a coral cap at the foot of the node it enters. Fill is the origin source's colour at 26% alpha, fading to 75% of that at the far end. Two "rate lookup" links from stg_fx to fct_web and fct_apps are dashed 2 px slate lines with a slow marching offset, not bands.

Gates sit at 58% along any band that drops rows: a thin bracket 3 px wide, 3 px taller than the band at each end. Each band has an alert-coloured "bad" particle that falls 26 px below its gate at 34 px/s and fades. When a band is lit, its gate label appears as a dark rounded chip with the dropped count in coral, for example "−600".

Particles are 1.3 px bright dots with a 3.2 px soft halo. Each band has `clamp(round(rows / 2200), 3, 24)` of them, spread across 12% to 88% of the band width and moving at 0.11 to 0.18 of the band length per second, wrapping at the end.

The row model is conserved: for every node, rows in minus rows dropped equals rows out. The three source dollar figures sum to the total: stripe_charges $902,300 + partner_invoices $118,100 + app_store_sales $263,900 = $1,284,300. fx_rates carries no dollars of its own but prices every non-dollar row.

## Interaction

- Load: at 350 ms `data-phase` becomes "ready". A clip rect sweeps the canvas left to right over 1.6 s with cubic ease-out, bands and nodes fading in under it, while the total counts from $0 to $1,284,300 over 1.4 s. The text blocks fade up with 0.1 to 0.5 s stagger.
- Hover: moving over a band or node (4 to 5 px tolerance) isolates its lineage and dims everything else. A node lights its full upstream and downstream; a band lights only its own source's path to the total. Emphasis eases at `1 − e^(−dt × 9)`. A tooltip follows the pointer and shows rows in and out, and a gate's dropped count. Hovering or focusing a step button does the same.
- Click the total: selects `monthly_revenue`. All upstream bands light again from right to left over 1.1 s (the trace value grows from 0 to 1), the readout shows 72,500 in, −800 dropped, 71,700 out, and the checks it applies.
- Click any node, band or step button: the readout shows rows in, dropped and out, what the step is, and its checks, with failed or dropping checks in coral. Clicking again or pressing Escape clears the selection.
- "Break a source" is a switch (`role="switch"`). On, it makes app_store_sales stale (52 h old against a 24 h limit): its three bands, the nodes they pass through, the source's outline pulse and its "52 h old · SLA 24 h" label all turn coral, the total turns coral with a wavy underline and slow opacity pulse, and a line under it reads "$263,900 of this rests on a 52 h old source". app_store_sales is selected so the readout explains it. Off restores everything.
- Keyboard: Tab reaches every control. Inside the step list, arrow keys move focus between steps, Enter or Space selects, Escape clears. All controls have a 2 px visible focus ring.
- State is exposed on `.page`: `data-phase` (loading, ready), `data-selected` (a node or band id, or empty), `data-hover` (id or empty), `data-stale-source` (app_store_sales or empty), `data-total` (the displayed number, ending at 1284300) and `data-trust` (reliable or unreliable).
- A frame step never exceeds 50 ms.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once, the total shows $1,284,300 immediately, the canvas is fully revealed, particles do not move and the dashed lookups do not march, highlight emphasis jumps rather than eases, the trace does not sweep, all CSS transitions and the unreliable pulse are off, and the pill does not animate. Every interaction still works. There are no network requests and no external assets. If a canvas context cannot be created the readout, step list and total still work.

## Acceptance checklist

- No console errors, no third-party requests, no sideways scroll at 320, 390, 768, 844 and 1440 px wide.
- h1, logo, canvas, total, switch, step list and pill are all inside the viewport at all five sizes, and the title never overlaps the total.
- The total counts up to exactly $1,284,300 and `data-total` reaches 1284300.
- Clicking the total sets `data-selected` to monthly_revenue and shows the checks that drop 600 and 200 rows.
- The break switch sets `data-stale-source` to app_store_sales, `data-trust` to unreliable, shows the $263,900 note, and reverses cleanly.
- Hovering a step or band sets `data-hover` and dims unrelated steps.
- The step list can be operated entirely by keyboard.

## Rebuild and verify

1. Use `python3 tools/rebuild.py motion/lineage-flow/website-prompt.md ./rebuilds/lineage-flow` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

## File: `index.html`
SHA-256: `2929902d26666abeaeda57f670e1e0d334ea971e4e6cd9f3933e5c1e27e50774`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#070d1c" />
    <meta name="description" content="A data engineering portfolio where one reported number is traced back through cleaning and joins to the raw tables it came from." />
    <title>Kai Brooks — From Raw to Reliable</title>
  </head>
  <body>
    <main class="page" data-phase="loading" data-selected="" data-stale-source="" data-total="0" data-hover="">
      <a class="logo" href="./">Kai Brooks</a>
      <p class="role">Data Engineer</p>

      <div class="layout">
        <header class="intro">
          <h1>From Raw <br />to <em>Reliable</em></h1>
          <p class="tagline">A total you can trace.</p>
          <p class="hint">Hover a band · Click any step · Break a source</p>
        </header>

        <section class="stage" id="stage" aria-label="Lineage of the monthly revenue number, from raw tables to the reported total">
          <canvas id="flow" role="img" aria-label="Sankey diagram: four raw sources flow through cleaning and joins into one monthly revenue total. The step list below gives the same information."></canvas>
          <div class="tip" id="tip" aria-hidden="true"></div>
        </section>

        <aside class="aside">
          <div class="figure">
            <p class="metric-name"><span class="dot" aria-hidden="true"></span>monthly_revenue</p>
            <button class="total" id="total" type="button" aria-pressed="false" aria-label="Monthly revenue total. Trace it back to its sources.">
              <span class="amount" id="amount">$0</span>
            </button>
            <p class="delta" id="delta" hidden></p>
            <button class="break" id="break" type="button" role="switch" aria-checked="false">
              <span class="track" aria-hidden="true"><i></i></span>
              <span class="break-text">Break a source</span>
              <span class="break-note" id="break-note">All sources fresh</span>
            </button>
          </div>
          <div class="readout" id="readout" aria-live="polite" aria-atomic="true"></div>
        </aside>

        <nav class="steps" id="steps" aria-label="Steps in the lineage">
          <div class="group"><span class="group-name">Raw</span><div class="chips" data-col="0"></div></div>
          <div class="group"><span class="group-name">Cleaned</span><div class="chips" data-col="1"></div></div>
          <div class="group"><span class="group-name">Joined</span><div class="chips" data-col="2"></div></div>
          <div class="group"><span class="group-name">Reported</span><div class="chips" data-col="3"></div></div>
        </nav>
      </div>

      <a class="pill" href="./">How this page was made →</a>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

## File: `package-lock.json`
SHA-256: `de3ba72c49746a1e463f3b12734d336381bf825e0dcb1daa32621f1772d78c13`

```json
{
  "name": "motion-lineage-flow",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "motion-lineage-flow",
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
SHA-256: `3381708864ca50270e8940bc1778c9f95d9b4870a1306f5782854b6d280fc48f`

```json
{
  "name": "motion-lineage-flow",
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
SHA-256: `2aece30045d0bb1b02db0872eae94ff4041eb862303dbd3856d093878b44d2f3`

```typescript
export type Kind = 'source' | 'stage' | 'model' | 'metric';

export interface NodeDef {
  id: string;
  label: string;
  col: number;
  kind: Kind;
  color: string;
  note: string;
  checks: string[];
  synced?: string;
}

export interface LinkDef {
  id: string;
  from: string;
  to: string;
  rows: number;
  origin: string;
  lookup?: boolean;
  drop?: { rows: number; check: string };
}

export const COLORS = {
  mint: '#4fe3b5',
  gold: '#f2c46d',
  rose: '#f29aab',
  slate: '#8fb4e8',
  paper: '#e8edf7',
  alert: '#ff7a57',
};

export const TOTAL = 1284300;
export const DOLLARS: Record<string, number> = {
  stripe_charges: 902300,
  partner_invoices: 118100,
  app_store_sales: 263900,
};
export const STALE_SOURCE = 'app_store_sales';
export const STALE_AGE_HOURS = 52;
export const SLA_HOURS = 24;
export const COLUMN_NAMES = ['Raw', 'Cleaned', 'Joined', 'Reported'];
export const KIND_LABEL: Record<Kind, string> = {
  source: 'Raw source',
  stage: 'Cleaned table',
  model: 'Joined model',
  metric: 'Reported metric',
};

export const NODES: NodeDef[] = [
  { id: 'stripe_charges', label: 'stripe_charges', col: 0, kind: 'source', color: COLORS.mint, synced: '14 min ago',
    note: 'Card charges exactly as the payment processor sent them.', checks: ['Schema unchanged since last run'] },
  { id: 'partner_invoices', label: 'partner_invoices', col: 0, kind: 'source', color: COLORS.rose, synced: '5 h ago',
    note: 'Invoices raised by hand for partner accounts.', checks: ['Row count within 10% of last month'] },
  { id: 'fx_rates', label: 'fx_rates', col: 0, kind: 'source', color: COLORS.slate, synced: '1 h ago',
    note: 'Daily exchange rates. They price every row that is not in dollars.', checks: ['A rate for every active currency'] },
  { id: 'app_store_sales', label: 'app_store_sales', col: 0, kind: 'source', color: COLORS.gold, synced: '2 h ago',
    note: 'Daily sales reports from the app stores.', checks: ['Schema unchanged since last run'] },

  { id: 'stg_charges', label: 'stg_charges', col: 1, kind: 'stage', color: COLORS.mint,
    note: 'One clean row per card charge.', checks: ['Amounts are whole cents'] },
  { id: 'stg_invoices', label: 'stg_invoices', col: 1, kind: 'stage', color: COLORS.rose,
    note: 'One clean row per issued invoice.', checks: ['Amounts are positive'] },
  { id: 'stg_fx', label: 'stg_fx', col: 1, kind: 'stage', color: COLORS.slate,
    note: 'One rate per currency per day, with no gaps.', checks: ['No gaps in the month'] },
  { id: 'stg_store', label: 'stg_store', col: 1, kind: 'stage', color: COLORS.gold,
    note: 'One clean row per store transaction.', checks: ['Transaction ids are unique'] },

  { id: 'fct_web', label: 'fct_web', col: 2, kind: 'model', color: COLORS.mint,
    note: 'Web charges and invoices priced in dollars with each day\u2019s rate.', checks: ['One output row per input row'] },
  { id: 'fct_apps', label: 'fct_apps', col: 2, kind: 'model', color: COLORS.gold,
    note: 'Store sales priced in dollars with each day\u2019s rate.', checks: ['One output row per input row'] },

  { id: 'monthly_revenue', label: 'monthly_revenue', col: 3, kind: 'metric', color: COLORS.paper,
    note: 'Every surviving row, summed into one number.', checks: ['Ties to the finance close within $50'] },
];

export const LINKS: LinkDef[] = [
  { id: 'charges-raw', from: 'stripe_charges', to: 'stg_charges', rows: 52400, origin: 'stripe_charges', drop: { rows: 1100, check: 'charge_id is unique' } },
  { id: 'invoices-raw', from: 'partner_invoices', to: 'stg_invoices', rows: 4300, origin: 'partner_invoices', drop: { rows: 300, check: 'Not a draft invoice' } },
  { id: 'fx-raw', from: 'fx_rates', to: 'stg_fx', rows: 3100, origin: 'fx_rates' },
  { id: 'store-raw', from: 'app_store_sales', to: 'stg_store', rows: 18200, origin: 'app_store_sales', drop: { rows: 700, check: 'Currency is present' } },

  { id: 'charges-web', from: 'stg_charges', to: 'fct_web', rows: 51300, origin: 'stripe_charges', drop: { rows: 200, check: 'A rate exists for the currency' } },
  { id: 'invoices-web', from: 'stg_invoices', to: 'fct_web', rows: 4000, origin: 'partner_invoices', drop: { rows: 100, check: 'A rate exists for the currency' } },
  { id: 'fx-web', from: 'stg_fx', to: 'fct_web', rows: 2000, origin: 'fx_rates', lookup: true },
  { id: 'fx-apps', from: 'stg_fx', to: 'fct_apps', rows: 1100, origin: 'fx_rates', lookup: true },
  { id: 'store-apps', from: 'stg_store', to: 'fct_apps', rows: 17500, origin: 'app_store_sales' },

  { id: 'charges-total', from: 'fct_web', to: 'monthly_revenue', rows: 51100, origin: 'stripe_charges', drop: { rows: 600, check: 'Not a test-card charge' } },
  { id: 'invoices-total', from: 'fct_web', to: 'monthly_revenue', rows: 3900, origin: 'partner_invoices' },
  { id: 'store-total', from: 'fct_apps', to: 'monthly_revenue', rows: 17500, origin: 'app_store_sales', drop: { rows: 200, check: 'Not refunded within 14 days' } },
];

export const nodeById = new Map(NODES.map(node => [node.id, node]));
export const linkById = new Map(LINKS.map(link => [link.id, link]));

function reach(start: string, step: (id: string) => string[]) {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    for (const next of step(queue.pop()!)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

export const ancestors = (id: string) => reach(id, node => LINKS.filter(link => link.to === node).map(link => link.from));
export const descendants = (id: string) => reach(id, node => LINKS.filter(link => link.from === node).map(link => link.to));

export function nodeLineage(id: string) {
  const up = ancestors(id);
  const down = descendants(id);
  return new Set(LINKS.filter(link => up.has(link.to) || down.has(link.from)).map(link => link.id));
}

export function bandLineage(id: string) {
  const link = linkById.get(id)!;
  const set = new Set<string>([id]);
  const walkOrigin = (start: string, dir: 'up' | 'down') => {
    const queue = [start];
    const seen = new Set<string>([start]);
    while (queue.length) {
      const node = queue.pop()!;
      for (const next of LINKS) {
        if (next.origin !== link.origin || next.lookup) continue;
        if (dir === 'up' ? next.to !== node : next.from !== node) continue;
        set.add(next.id);
        const far = dir === 'up' ? next.from : next.to;
        if (!seen.has(far)) {
          seen.add(far);
          queue.push(far);
        }
      }
    }
  };
  walkOrigin(link.from, 'up');
  walkOrigin(link.to, 'down');
  return set;
}

export function endpoints(linkIds: Iterable<string>) {
  const set = new Set<string>();
  for (const id of linkIds) {
    const link = linkById.get(id)!;
    set.add(link.from);
    set.add(link.to);
  }
  return set;
}

export function originsOf(id: string) {
  return [...ancestors(id), id].filter(node => nodeById.get(node)!.kind === 'source');
}

export function dollarsOf(id: string) {
  return originsOf(id).reduce((sum, source) => sum + (DOLLARS[source] ?? 0), 0);
}

export const arrival = (link: LinkDef) => link.rows - (link.drop?.rows ?? 0);

export function nodeRows(id: string): { rowsIn: number | null; dropped: number; rowsOut: number } {
  const node = nodeById.get(id)!;
  if (node.kind === 'source') {
    const rowsOut = LINKS.filter(link => link.from === id).reduce((sum, link) => sum + link.rows, 0);
    return { rowsIn: null, dropped: 0, rowsOut };
  }
  const incoming = LINKS.filter(link => link.to === id && !link.lookup);
  const rowsIn = incoming.reduce((sum, link) => sum + link.rows, 0);
  const dropped = incoming.reduce((sum, link) => sum + (link.drop?.rows ?? 0), 0);
  return { rowsIn, dropped, rowsOut: rowsIn - dropped };
}

export function gatesOf(id: string) {
  return LINKS.filter(link => link.to === id && link.drop).map(link => ({ check: link.drop!.check, rows: link.drop!.rows }));
}

export const fmt = (value: number) => Math.round(value).toLocaleString('en-US');
export const money = (value: number) => `$${fmt(value)}`;
export const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
```

## File: `src/flow.ts`
SHA-256: `4498f46f73820575c3541d8644ccc591db7679fade72e2c6dbc72a38a91c3c58`

```typescript
import { COLORS, COLUMN_NAMES, LINKS, SLA_HOURS, STALE_AGE_HOURS, arrival, nodeById, nodeRows, type LinkDef } from './data';

const SAMPLES = 48;
const GATE_U = 0.58;
const LOOKUP_W = 3;
const MONO = 'ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';

export interface Band {
  id: string;
  link: LinkDef;
  color: string;
  xs: number[];
  top: number[];
  bot: number[];
  gate: { x: number; top: number; bot: number } | null;
}

export interface NodeBox {
  id: string;
  x: number;
  top: number;
  h: number;
  rejected: number;
  color: string;
}

export interface Layout {
  width: number;
  height: number;
  narrow: boolean;
  barW: number;
  nodes: Map<string, NodeBox>;
  bands: Band[];
  headers: { label: string; x: number }[];
}

interface Particle {
  band: Band;
  u: number;
  speed: number;
  lane: number;
  bad: boolean;
  fall: number;
}

export interface View {
  lit: Set<string>;
  litNodes: Set<string>;
  active: boolean;
  staleLinks: Set<string>;
  staleNodes: Set<string>;
  staleSource: string;
  intro: number;
  trace: number;
  animate: boolean;
}

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const m = 1 - t;
  return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
}

function rgba(hex: string, alpha: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha))})`;
}

function sample(band: Band, u: number) {
  const f = Math.min(1, Math.max(0, u)) * SAMPLES;
  const i = Math.min(SAMPLES - 1, Math.floor(f));
  const k = f - i;
  const lerp = (arr: number[]) => arr[i] + (arr[i + 1] - arr[i]) * k;
  return { x: lerp(band.xs), top: lerp(band.top), bot: lerp(band.bot) };
}

const columns: string[][] = [[], [], [], []];
for (const node of nodeById.values()) columns[node.col].push(node.id);

export function computeLayout(width: number, height: number, reserve: number): Layout {
  const narrow = width < 640;
  const padTop = narrow ? 26 : 34;
  const padBottom = narrow ? 18 : 8;
  const barW = narrow ? 8 : 12;
  const gap = narrow ? 14 : Math.max(22, Math.min(34, height * 0.045));
  const availH = height - padTop - padBottom;

  const heightRows = (id: string) => {
    const rows = nodeRows(id);
    return rows.rowsIn ?? rows.rowsOut;
  };
  let scale = Infinity;
  for (const column of columns) {
    const sum = column.reduce((total, id) => total + heightRows(id), 0);
    scale = Math.min(scale, (availH - (column.length - 1) * gap) / sum);
  }

  const left = 4;
  const lastX = width - reserve - barW - 4;
  const colX = [0, 1, 2, 3].map(i => left + (i * (lastX - left)) / 3);

  const nodes = new Map<string, NodeBox>();
  columns.forEach((column, col) => {
    const colH = column.reduce((total, id) => total + heightRows(id) * scale, 0) + (column.length - 1) * gap;
    let y = padTop + (availH - colH) / 2;
    for (const id of column) {
      const h = heightRows(id) * scale;
      nodes.set(id, { id, x: colX[col], top: y, h, rejected: nodeRows(id).dropped * scale, color: nodeById.get(id)!.color });
      y += h + gap;
    }
  });

  const outY = new Map<string, number>();
  const inY = new Map<string, number>();
  const slots = new Map<string, number>();
  for (const [id, box] of nodes) {
    outY.set(id, box.top);
    inY.set(id, box.top);
  }

  const bands: Band[] = LINKS.map(link => {
    const from = nodes.get(link.from)!;
    const to = nodes.get(link.to)!;
    const x0 = from.x + barW;
    const x1 = to.x;
    const xm = (x0 + x1) / 2;
    const y0 = outY.get(link.from)!;
    let w0: number;
    let w1: number;
    let yt: number;
    if (link.lookup) {
      w0 = LOOKUP_W;
      w1 = LOOKUP_W;
      outY.set(link.from, y0 + link.rows * scale);
      const slot = slots.get(link.to) ?? 0;
      slots.set(link.to, slot + 1);
      yt = to.top + 6 + slot * 9;
    } else {
      w0 = link.rows * scale;
      w1 = arrival(link) * scale;
      outY.set(link.from, y0 + w0);
      yt = inY.get(link.to)!;
      inY.set(link.to, yt + w1);
    }
    const xs: number[] = [];
    const top: number[] = [];
    const bot: number[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      xs.push(cubic(x0, xm, xm, x1, u));
      top.push(cubic(y0, y0, yt, yt, u));
      bot.push(cubic(y0 + w0, y0 + w0, yt + w1, yt + w1, u));
    }
    const band: Band = { id: link.id, link, color: nodeById.get(link.origin)!.color, xs, top, bot, gate: null };
    if (link.drop && link.drop.rows > 0 && !link.lookup) band.gate = sample(band, GATE_U);
    return band;
  });

  return { width, height, narrow, barW, nodes, bands, headers: COLUMN_NAMES.map((label, i) => ({ label, x: colX[i] })) };
}

export class Flow {
  layout: Layout | null = null;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private emph = new Map<string, number>();
  private nodeEmph = new Map<string, number>();
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number, reserve: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(width, height, reserve);
    this.particles = [];
    for (const band of this.layout.bands) {
      if (band.link.lookup) continue;
      const count = Math.min(24, Math.max(3, Math.round(band.link.rows / 2200)));
      for (let i = 0; i < count; i++) this.particles.push(this.spawn(band, false));
      if (band.gate) {
        const bad = Math.max(1, Math.min(4, Math.round(band.link.drop!.rows / 400)));
        for (let i = 0; i < bad; i++) this.particles.push(this.spawn(band, true));
      }
    }
  }

  private spawn(band: Band, bad: boolean): Particle {
    return {
      band,
      u: bad ? Math.random() * GATE_U : Math.random(),
      speed: 0.11 + Math.random() * 0.07,
      lane: 0.12 + Math.random() * 0.76,
      bad,
      fall: 0,
    };
  }

  update(dt: number, view: View) {
    const layout = this.layout;
    if (!layout) return;
    this.time += dt;
    const rate = view.animate ? 1 - Math.exp(-dt * 9) : 1;
    for (const band of layout.bands) {
      const mid = band.xs[SAMPLES / 2] / layout.width;
      const lit = view.lit.has(band.id) && mid >= 1 - view.trace - 0.0001;
      const target = view.active ? (lit ? 1 : 0) : 0.5;
      const value = this.emph.get(band.id) ?? 0.5;
      this.emph.set(band.id, value + (target - value) * rate);
    }
    for (const id of layout.nodes.keys()) {
      const target = view.active ? (view.litNodes.has(id) ? 1 : 0.25) : 1;
      const value = this.nodeEmph.get(id) ?? 1;
      this.nodeEmph.set(id, value + (target - value) * rate);
    }
    if (!view.animate) return;
    for (const particle of this.particles) {
      particle.u += particle.speed * dt;
      if (particle.bad) {
        if (particle.u >= GATE_U) {
          particle.u = GATE_U;
          particle.fall += dt * 34;
          if (particle.fall > 26) {
            particle.u = Math.random() * 0.3;
            particle.fall = 0;
          }
        }
      } else if (particle.u >= 1) {
        particle.u -= 1;
      }
    }
  }

  draw(view: View) {
    const layout = this.layout;
    if (!layout) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, layout.width, layout.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, layout.width * Math.min(1, view.intro) + 1, layout.height);
    ctx.clip();
    for (const band of layout.bands) this.drawBand(band, view);
    for (const particle of this.particles) this.drawParticle(particle, view);
    for (const band of layout.bands) this.drawGate(band, view);
    ctx.restore();

    for (const node of layout.nodes.values()) this.drawNode(node, view);
    this.drawHeaders(view);
  }

  private drawHeaders(view: View) {
    const layout = this.layout!;
    const ctx = this.ctx;
    ctx.font = `600 ${layout.narrow ? 9 : 10}px ${MONO}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(COLORS.paper, 0.4 * view.intro);
    layout.headers.forEach((header, i) => {
      const right = layout.narrow && i === 3;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(header.label.toUpperCase(), right ? header.x + layout.barW : header.x, 10);
    });
    ctx.textAlign = 'left';
  }

  private drawBand(band: Band, view: View) {
    const ctx = this.ctx;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const color = stale ? COLORS.alert : band.color;
    const alpha = (view.active ? 0.05 + e * 0.46 : 0.26) * (0.35 + 0.65 * view.intro);

    if (band.link.lookup) {
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.lineDashOffset = -this.time * (view.animate ? 14 : 0);
      ctx.strokeStyle = rgba(COLORS.slate, 0.25 + e * 0.6);
      ctx.lineWidth = LOOKUP_W - 1;
      ctx.beginPath();
      band.xs.forEach((x, i) => {
        const y = (band.top[i] + band.bot[i]) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    const gradient = ctx.createLinearGradient(band.xs[0], 0, band.xs[SAMPLES], 0);
    gradient.addColorStop(0, rgba(color, alpha * 1.15));
    gradient.addColorStop(1, rgba(color, alpha * 0.75));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.top[i]) : ctx.lineTo(x, band.top[i])));
    for (let i = SAMPLES; i >= 0; i--) ctx.lineTo(band.xs[i], band.bot[i]);
    ctx.closePath();
    ctx.fill();

    if (view.active && e > 0.6) {
      ctx.strokeStyle = rgba(color, 0.55 * e);
      ctx.lineWidth = 1;
      ctx.beginPath();
      band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.top[i]) : ctx.lineTo(x, band.top[i])));
      ctx.stroke();
      ctx.beginPath();
      band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.bot[i]) : ctx.lineTo(x, band.bot[i])));
      ctx.stroke();
    }
  }

  private drawGate(band: Band, view: View) {
    const gate = band.gate;
    if (!gate) return;
    const layout = this.layout!;
    const ctx = this.ctx;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const strength = view.active ? 0.25 + e * 0.7 : 0.55;
    ctx.strokeStyle = rgba(stale ? COLORS.alert : COLORS.paper, strength * view.intro);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(gate.x - 3, gate.top - 3);
    ctx.lineTo(gate.x, gate.top - 3);
    ctx.lineTo(gate.x, gate.bot + 3);
    ctx.lineTo(gate.x - 3, gate.bot + 3);
    ctx.stroke();

    if (layout.narrow || !band.link.drop) return;
    const shown = view.active ? Math.max(0, (e - 0.55) / 0.45) : 0;
    if (shown <= 0.02) return;
    const text = `\u2212${band.link.drop.rows.toLocaleString('en-US')}`;
    ctx.font = `600 10px ${MONO}`;
    const w = ctx.measureText(text).width + 10;
    const x = gate.x + 6;
    const y = gate.bot + 8;
    ctx.fillStyle = rgba('#070d1c', 0.82 * shown);
    ctx.beginPath();
    ctx.roundRect(x, y, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = rgba(COLORS.alert, shown);
    ctx.fillText(text, x + 5, y + 11.5);
  }

  private drawParticle(particle: Particle, view: View) {
    const band = particle.band;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const pos = sample(band, particle.u);
    let x = pos.x;
    let y = pos.top + (pos.bot - pos.top) * particle.lane;
    let alpha = (view.active ? 0.15 + e * 0.8 : 0.6) * (0.3 + 0.7 * view.intro);
    let color = stale ? COLORS.alert : band.color;
    if (particle.bad) {
      const gate = band.gate!;
      x = gate.x;
      y = gate.top + (gate.bot - gate.top) * particle.lane + particle.fall;
      alpha *= Math.max(0, 1 - particle.fall / 26);
      color = COLORS.alert;
    }
    const ctx = this.ctx;
    ctx.fillStyle = rgba(color, alpha * 0.28);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(stale || particle.bad ? '#ffd2c4' : '#f4fffb', alpha);
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawNode(node: NodeBox, view: View) {
    const layout = this.layout!;
    const ctx = this.ctx;
    const e = this.nodeEmph.get(node.id) ?? 1;
    const isSource = view.staleSource === node.id;
    const suspect = view.staleNodes.has(node.id);
    const alpha = (0.3 + 0.7 * e) * (0.2 + 0.8 * view.intro);
    const w = layout.barW;
    const body = node.h - node.rejected;
    const tint = suspect ? COLORS.alert : node.color;

    ctx.fillStyle = rgba(tint, alpha);
    ctx.beginPath();
    ctx.roundRect(node.x, node.top, w, Math.max(2, body), 2);
    ctx.fill();
    if (node.rejected > 0.5) {
      ctx.fillStyle = rgba(COLORS.alert, alpha * 0.8);
      ctx.fillRect(node.x, node.top + body + 1, w, Math.max(1, node.rejected - 1));
    }

    if (isSource) {
      const pulse = view.animate ? 0.5 + 0.5 * Math.sin(this.time * 3) : 1;
      ctx.strokeStyle = rgba(COLORS.alert, 0.5 + 0.5 * pulse);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(node.x - 4, node.top - 4, w + 8, node.h + 8, 4);
      ctx.stroke();
    }

    const def = nodeById.get(node.id)!;
    const right = layout.narrow && def.col === 3;
    ctx.font = `${suspect ? 600 : 500} ${layout.narrow ? 9 : 11}px ${MONO}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillStyle = rgba(suspect ? COLORS.alert : COLORS.paper, (0.3 + 0.65 * e) * (0.2 + 0.8 * view.intro));
    const below = layout.narrow && def.col === 3;
    ctx.fillText(def.label, right ? node.x + w : node.x, below ? node.top + node.h + 12 : node.top - (layout.narrow ? 5 : 9));
    if (isSource && !layout.narrow) {
      ctx.fillStyle = rgba(COLORS.alert, 0.95);
      ctx.fillText(`${STALE_AGE_HOURS} h old \u00b7 SLA ${SLA_HOURS} h`, node.x + w + 14, node.top + node.h / 2 + 4);
    }
    ctx.textAlign = 'left';
  }

  hitNode(x: number, y: number) {
    if (!this.layout) return null;
    for (const node of this.layout.nodes.values()) {
      if (x >= node.x - 5 && x <= node.x + this.layout.barW + 5 && y >= node.top - 2 && y <= node.top + node.h + 2) return node.id;
    }
    return null;
  }

  hitBand(x: number, y: number) {
    if (!this.layout) return null;
    let best: { id: string; d: number } | null = null;
    for (const band of this.layout.bands) {
      if (band.link.lookup) continue;
      for (let i = 0; i < SAMPLES; i++) {
        const x0 = band.xs[i];
        const x1 = band.xs[i + 1];
        if (x < x0 || x > x1) continue;
        const k = (x - x0) / (x1 - x0 || 1);
        const top = band.top[i] + (band.top[i + 1] - band.top[i]) * k;
        const bot = band.bot[i] + (band.bot[i + 1] - band.bot[i]) * k;
        if (y >= top - 2 && y <= bot + 2) {
          const d = Math.abs(y - (top + bot) / 2);
          if (!best || d < best.d) best = { id: band.id, d };
        }
      }
    }
    return best?.id ?? null;
  }

  bandPoint(id: string) {
    const band = this.layout?.bands.find(item => item.id === id);
    if (!band) return null;
    const pos = sample(band, 0.3);
    return { x: pos.x, y: (pos.top + pos.bot) / 2 };
  }

  nodePoint(id: string) {
    const node = this.layout?.nodes.get(id);
    if (!node) return null;
    return { x: node.x + this.layout!.barW / 2, y: node.top + node.h / 2 };
  }
}
```

## File: `src/main.ts`
SHA-256: `74bbe01c3bde04860f5b83a81b06cbccb3f32c6751e9f4621cb6bb9250009a8d`

```typescript
import './style.css';
import {
  DOLLARS, KIND_LABEL, LINKS, NODES, SLA_HOURS, STALE_AGE_HOURS, STALE_SOURCE, TOTAL,
  ancestors, bandLineage, endpoints, fmt, gatesOf, linkById, money, nodeById, nodeLineage, nodeRows,
} from './data';
import { Flow, type View } from './flow';

const page = document.querySelector<HTMLElement>('.page')!;
const stage = document.querySelector<HTMLElement>('#stage')!;
const canvas = document.querySelector<HTMLCanvasElement>('#flow')!;
const tip = document.querySelector<HTMLElement>('#tip')!;
const totalButton = document.querySelector<HTMLButtonElement>('#total')!;
const amount = document.querySelector<HTMLElement>('#amount')!;
const delta = document.querySelector<HTMLElement>('#delta')!;
const breakButton = document.querySelector<HTMLButtonElement>('#break')!;
const breakNote = document.querySelector<HTMLElement>('#break-note')!;
const readout = document.querySelector<HTMLElement>('#readout')!;
const steps = document.querySelector<HTMLElement>('#steps')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const METRIC = 'monthly_revenue';
const EMPTY = 'Click the total, or any step, to see the rows it takes in, the rows it drops and the checks that decide.';
const none = new Set<string>();

const flow = new Flow(canvas);
let selected = '';
let hovered = '';
let stale = '';
let intro = reduce ? 1 : 0;
let trace = reduce ? 1 : 1;
let ready = false;
let countStart = 0;
let shown = reduce ? TOTAL : 0;
let renderedKey = '';

const staleLinkSet = new Set(LINKS.filter(link => link.origin === STALE_SOURCE).map(link => link.id));
const staleNodeSet = endpoints(staleLinkSet);

const chips = new Map<string, HTMLButtonElement>();
for (const node of NODES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.dataset.id = node.id;
  button.style.setProperty('--c', node.color);
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = `<i aria-hidden="true"></i><span>${node.label}</span>`;
  button.addEventListener('click', () => select(selected === node.id ? '' : node.id));
  button.addEventListener('focus', () => hover(`n:${node.id}`));
  button.addEventListener('blur', () => hover(''));
  button.addEventListener('pointerenter', () => hover(`n:${node.id}`));
  button.addEventListener('pointerleave', () => hover(''));
  steps.querySelector(`.chips[data-col="${node.col}"]`)!.append(button);
  chips.set(node.id, button);
}

function hover(key: string) {
  if (hovered === key) return;
  hovered = key;
  sync();
}

function select(id: string) {
  if (selected === id) return;
  selected = id;
  if (id === METRIC && !reduce) trace = 0;
  sync();
}

function focusOf(key: string) {
  if (key.startsWith('n:')) {
    const id = key.slice(2);
    const links = nodeLineage(id);
    return { links, nodes: endpoints(links) };
  }
  const links = bandLineage(key.slice(2));
  return { links, nodes: endpoints(links) };
}

function activeKey() {
  if (hovered) return hovered;
  if (!selected) return '';
  return linkById.has(selected) ? `l:${selected}` : `n:${selected}`;
}

function view(): View {
  const key = activeKey();
  let lit = none;
  let litNodes = none;
  let active = false;
  if (key) {
    const focus = focusOf(key);
    lit = focus.links;
    litNodes = focus.nodes;
    active = true;
  } else if (stale) {
    lit = staleLinkSet;
    litNodes = staleNodeSet;
    active = true;
  }
  return {
    lit,
    litNodes,
    active,
    staleLinks: stale ? staleLinkSet : none,
    staleNodes: stale ? staleNodeSet : none,
    staleSource: stale,
    intro,
    trace,
    animate: !reduce,
  };
}

function cell(label: string, value: string, bad = false) {
  return `<div><dt>${label}</dt><dd${bad ? ' class="bad"' : ''}>${value}</dd></div>`;
}

function check(label: string, value: string, bad = false) {
  return `<li><span>${label}</span><b class="${bad ? 'bad' : ''}">${value}</b></li>`;
}

function nodeReadout(id: string) {
  const node = nodeById.get(id)!;
  const rows = nodeRows(id);
  const isStale = stale === id;
  const feedsStale = !!stale && !isStale && ancestors(id).has(STALE_SOURCE) || (!!stale && id === METRIC);
  const checks: string[] = [];
  if (node.kind === 'source') {
    checks.push(isStale
      ? check(`Fresh within ${SLA_HOURS} h`, `${STALE_AGE_HOURS} h old`, true)
      : check(`Fresh within ${SLA_HOURS} h`, `synced ${node.synced}`));
  }
  for (const gate of gatesOf(id)) {
    checks.push(check(gate.check, `\u2212${fmt(gate.rows)} rows`, gate.rows > 0));
  }
  for (const item of node.checks) checks.push(check(item, 'passed'));
  let warn = '';
  if (isStale) warn = `<p class="r-warn">${STALE_SOURCE} last synced ${STALE_AGE_HOURS} h ago. ${money(DOLLARS[STALE_SOURCE])} of the total rests on it.</p>`;
  else if (feedsStale) warn = `<p class="r-warn">Built on ${STALE_SOURCE}, which is ${STALE_AGE_HOURS} h old. ${money(DOLLARS[STALE_SOURCE])} here is unverified.</p>`;
  const cells = rows.rowsIn === null
    ? cell('Rows out', fmt(rows.rowsOut))
    : cell('In', fmt(rows.rowsIn)) + cell('Dropped', rows.dropped ? `\u2212${fmt(rows.dropped)}` : '0', rows.dropped > 0) + cell('Out', fmt(rows.rowsOut));
  return `<p class="r-kind">${KIND_LABEL[node.kind]}</p>
    <p class="r-name"><i style="--c:${node.color}"></i>${node.label}</p>
    <p class="r-note">${node.note}</p>
    <dl class="r-rows">${cells}</dl>
    <ul class="r-checks">${checks.join('')}</ul>${warn}`;
}

function bandReadout(id: string) {
  const link = linkById.get(id)!;
  const from = nodeById.get(link.from)!;
  const to = nodeById.get(link.to)!;
  const dropped = link.drop?.rows ?? 0;
  const checks = link.drop ? `<ul class="r-checks">${check(link.drop.check, dropped ? `\u2212${fmt(dropped)} rows` : 'passed', dropped > 0)}</ul>` : '';
  const warn = stale && link.origin === STALE_SOURCE ? `<p class="r-warn">These rows come from ${STALE_SOURCE}, ${STALE_AGE_HOURS} h old.</p>` : '';
  const note = link.lookup ? 'Exchange rates joined onto each priced row.' : `Rows that started in ${link.origin}.`;
  return `<p class="r-kind">${link.lookup ? 'Rate lookup' : 'Band'}</p>
    <p class="r-name"><i style="--c:${from.color}"></i>${from.label} \u2192 ${to.label}</p>
    <p class="r-note">${note}</p>
    <dl class="r-rows">${cell('In', fmt(link.rows))}${cell('Dropped', dropped ? `\u2212${fmt(dropped)}` : '0', dropped > 0)}${cell('Out', fmt(link.rows - dropped))}</dl>${checks}${warn}`;
}

function renderReadout() {
  const stamp = `${selected}|${stale}`;
  if (stamp === renderedKey) return;
  renderedKey = stamp;
  if (!selected) readout.innerHTML = `<p class="r-empty">${EMPTY}</p>`;
  else readout.innerHTML = linkById.has(selected) ? bandReadout(selected) : nodeReadout(selected);
}

function renderTotal() {
  const unreliable = !!stale;
  page.dataset.trust = unreliable ? 'unreliable' : 'reliable';
  totalButton.setAttribute('aria-pressed', String(selected === METRIC));
  delta.hidden = !unreliable;
  if (unreliable) delta.textContent = `${money(DOLLARS[STALE_SOURCE])} of this rests on a ${STALE_AGE_HOURS} h old source`;
  breakButton.setAttribute('aria-checked', String(unreliable));
  breakNote.textContent = unreliable ? `${STALE_SOURCE} is ${STALE_AGE_HOURS} h old` : 'All sources fresh';
}

function sync() {
  const key = activeKey();
  const focus = key ? focusOf(key) : null;
  page.dataset.selected = selected;
  page.dataset.hover = hovered.slice(2);
  page.dataset.staleSource = stale;
  for (const [id, chip] of chips) {
    chip.setAttribute('aria-pressed', String(selected === id));
    chip.dataset.lit = !focus || focus.nodes.has(id) ? '1' : '0';
    if (stale === id) chip.dataset.stale = '';
    else delete chip.dataset.stale;
  }
  renderReadout();
  renderTotal();
}

function setStale(on: boolean) {
  stale = on ? STALE_SOURCE : '';
  if (on && !selected) selected = STALE_SOURCE;
  else if (!on && selected === STALE_SOURCE) selected = '';
  sync();
}

totalButton.addEventListener('click', () => select(selected === METRIC ? '' : METRIC));
breakButton.addEventListener('click', () => setStale(!stale));
addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    selected = '';
    hover('');
  }
});
steps.addEventListener('keydown', event => {
  const list = [...chips.values()];
  const index = list.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  list[(index + step + list.length) % list.length].focus();
});

function pointIn(event: PointerEvent | MouseEvent) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width };
}

function target(x: number, y: number) {
  const node = flow.hitNode(x, y);
  if (node) return `n:${node}`;
  const band = flow.hitBand(x, y);
  return band ? `l:${band}` : '';
}

function showTip(key: string, x: number, y: number, w: number) {
  if (!key) {
    tip.dataset.on = '0';
    return;
  }
  let html: string;
  if (key.startsWith('n:')) {
    const node = nodeById.get(key.slice(2))!;
    const rows = nodeRows(node.id);
    html = `<b>${node.label}</b><br><span class="dim">${rows.rowsIn === null ? `${fmt(rows.rowsOut)} rows out` : `${fmt(rows.rowsIn)} in \u00b7 ${fmt(rows.rowsOut)} out`}</span>`;
  } else {
    const link = linkById.get(key.slice(2))!;
    const dropped = link.drop?.rows ?? 0;
    html = `<b>${link.from} \u2192 ${link.to}</b><br><span class="dim">${fmt(link.rows)} rows</span>${dropped ? `<br><span class="bad">\u2212${fmt(dropped)} \u00b7 ${link.drop!.check}</span>` : ''}`;
  }
  tip.innerHTML = html;
  tip.dataset.on = '1';
  const left = Math.max(0, Math.min(w - tip.offsetWidth, x + 14));
  const top = Math.max(0, y - tip.offsetHeight - 12);
  tip.style.transform = `translate(${left}px, ${top}px)`;
}

canvas.addEventListener('pointermove', event => {
  const { x, y, w } = pointIn(event);
  const key = target(x, y);
  canvas.dataset.cursor = key ? 'pointer' : '';
  hover(key);
  showTip(key, x, y, w);
});
canvas.addEventListener('pointerleave', () => {
  canvas.dataset.cursor = '';
  hover('');
  showTip('', 0, 0, 0);
});
canvas.addEventListener('click', event => {
  const { x, y } = pointIn(event);
  const key = target(x, y);
  const id = key.slice(2);
  select(key && id === selected ? '' : id);
});

function resize() {
  const width = Math.max(120, Math.floor(stage.clientWidth));
  const height = Math.max(100, Math.floor(stage.clientHeight));
  flow.resize(width, height, width < 640 ? 4 : 112);
}
new ResizeObserver(resize).observe(stage);

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (ready && !reduce) {
    intro = Math.min(1, intro + dt / 1.6);
    if (trace < 1) trace = Math.min(1, trace + dt / 1.1);
  }
  if (ready) {
    const k = reduce ? 1 : Math.min(1, (now - countStart) / 1400);
    shown = Math.round(TOTAL * (1 - Math.pow(1 - k, 3)));
  }
  const state = view();
  flow.update(dt, state);
  flow.draw({ ...state, intro: 1 - Math.pow(1 - intro, 3) });
  if (String(shown) !== page.dataset.total) {
    page.dataset.total = String(shown);
    amount.textContent = money(shown);
  }
  requestAnimationFrame(frame);
}

resize();
sync();
amount.textContent = money(shown);
page.dataset.total = String(shown);
requestAnimationFrame(frame);
setTimeout(() => {
  ready = true;
  countStart = performance.now();
  page.dataset.phase = 'ready';
}, reduce ? 0 : 350);

(window as unknown as { __lineage: unknown }).__lineage = { bandPoint: (id: string) => flow.bandPoint(id), nodePoint: (id: string) => flow.nodePoint(id) };
```

## File: `src/style.css`
SHA-256: `918450665ec286e330a9b2615d75717d5f5408eb462ef62c522c7aa068d4ddb8`

```css
:root {
  --ink: #070d1c;
  --ink-2: #0c1530;
  --paper: #e8edf7;
  --muted: #93a1bf;
  --mint: #4fe3b5;
  --gold: #f2c46d;
  --rose: #f29aab;
  --alert: #ff7a57;
  --line: #ffffff1f;
  --sans: "Avenir Next", "SF Pro Display", "Segoe UI Variable Display", "Helvetica Neue", "Ubuntu Sans", "Liberation Sans", system-ui, sans-serif;
  --mono: ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --pad: clamp(20px, 4vw, 64px);
}

* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--ink); }
body { font-family: var(--sans); -webkit-font-smoothing: antialiased; font-variant-numeric: tabular-nums lining-nums; }
button { font: inherit; color: inherit; }

.page {
  position: fixed; inset: 0; overflow: hidden; color: var(--paper);
  background:
    radial-gradient(55% 60% at 78% 8%, #13244f 0%, transparent 70%),
    radial-gradient(50% 55% at 4% 100%, #0a2b33 0%, transparent 70%),
    linear-gradient(180deg, #091129 0%, var(--ink) 100%);
}
.page::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.05; mix-blend-mode: screen;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -0.5'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}

.logo, .role, .intro, .aside, .steps, .stage {
  opacity: 0; translate: 0 10px;
  transition: opacity 0.9s var(--ease), translate 0.9s var(--ease);
}
.page[data-phase="ready"] .logo,
.page[data-phase="ready"] .role,
.page[data-phase="ready"] .intro,
.page[data-phase="ready"] .aside,
.page[data-phase="ready"] .steps,
.page[data-phase="ready"] .stage { opacity: 1; translate: 0 0; }
.intro { transition-delay: 0.1s; }
.stage { transition-delay: 0.05s; }
.aside { transition-delay: 0.3s; }
.steps { transition-delay: 0.5s; }

.logo {
  position: absolute; z-index: 4; top: 22px; left: var(--pad); color: inherit; text-decoration: none;
  font-weight: 650; font-size: 18px; letter-spacing: -0.02em;
}
.logo::before {
  content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 9px; vertical-align: 1px;
  background: var(--mint); border-radius: 50%; box-shadow: 0 0 0 3px #4fe3b522;
}
.logo:focus-visible { outline: 2px solid var(--mint); outline-offset: 4px; border-radius: 4px; }
.role {
  position: absolute; z-index: 4; margin: 0; top: 25px; right: var(--pad);
  font-family: var(--mono); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted);
}

.layout {
  position: absolute; inset: 0; z-index: 2; padding: 84px var(--pad) 76px;
  display: grid; column-gap: clamp(20px, 2.4vw, 40px); row-gap: 14px;
  grid-template-columns: clamp(260px, 27vw, 400px) minmax(0, 1fr) clamp(236px, 19vw, 290px);
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas: "intro stage aside" "intro steps steps";
}
.intro { grid-area: intro; align-self: center; }
.stage { grid-area: stage; position: relative; min-height: 0; min-width: 0; }
.aside { grid-area: aside; align-self: center; min-width: 0; }
.steps { grid-area: steps; }

h1 {
  margin: 0; font-size: clamp(40px, 4.4vw, 68px); line-height: 0.98; letter-spacing: -0.045em; font-weight: 600;
  background: linear-gradient(180deg, #ffffff 30%, #a9b7d8 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
}
h1 em {
  font-style: normal; font-weight: 600;
  background: linear-gradient(90deg, var(--mint) 0%, #b7f7e0 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
}
.tagline { margin: 20px 0 0; font-size: clamp(16px, 1.3vw, 20px); color: var(--paper); opacity: 0.78; letter-spacing: -0.01em; }
.hint { margin: 28px 0 0; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); line-height: 1.7; }

#flow { display: block; touch-action: manipulation; cursor: default; }
#flow[data-cursor="pointer"] { cursor: pointer; }
.tip {
  position: absolute; left: 0; top: 0; z-index: 3; pointer-events: none; opacity: 0;
  padding: 9px 11px; border-radius: 8px; background: #0b1430ee; border: 1px solid var(--line);
  font: 11px/1.5 var(--mono); color: var(--paper); white-space: nowrap; backdrop-filter: blur(8px);
  transition: opacity 0.2s var(--ease);
}
.tip[data-on="1"] { opacity: 1; }
.tip b { font-weight: 600; }
.tip .bad { color: var(--alert); }
.tip .dim { color: var(--muted); }

.figure { display: grid; justify-items: start; gap: 8px; }
.metric-name { margin: 0; display: flex; align-items: center; gap: 8px; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.metric-name .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--paper); }
.total {
  all: unset; box-sizing: border-box; cursor: pointer; border-radius: 10px; padding: 2px 6px; margin: -2px -6px;
  display: block; position: relative;
}
.total:focus-visible { outline: 2px solid var(--mint); outline-offset: 4px; }
.amount {
  display: block; font-size: clamp(34px, 3.2vw, 48px); line-height: 1.05; font-weight: 600; letter-spacing: -0.035em; color: #fff;
  transition: color 0.4s var(--ease);
}
.total[aria-pressed="true"] .amount { color: var(--mint); }
.total::after {
  content: ""; position: absolute; left: 6px; right: 6px; bottom: -2px; height: 2px; border-radius: 1px;
  background: linear-gradient(90deg, var(--mint), transparent); opacity: 0; transition: opacity 0.4s var(--ease);
}
.total[aria-pressed="true"]::after, .total:hover::after { opacity: 0.9; }
.page[data-trust="unreliable"] .amount {
  color: var(--alert); text-decoration: underline wavy var(--alert) 1.5px; text-underline-offset: 7px; animation: waver 2.6s ease-in-out infinite;
}
.page[data-trust="unreliable"] .total[aria-pressed="true"] .amount { color: var(--alert); }
@keyframes waver { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
.delta { margin: 0; font: 600 12px var(--mono); letter-spacing: 0.02em; color: var(--alert); }
.delta[hidden] { display: none; }

.break {
  all: unset; box-sizing: border-box; cursor: pointer; margin-top: 10px; min-height: 32px;
  display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: center; justify-items: start;
}
.break .track {
  grid-row: 1 / span 2; position: relative; width: 38px; height: 22px; border-radius: 11px; background: #ffffff1c;
  border: 1px solid var(--line); transition: background 0.3s var(--ease), border-color 0.3s var(--ease);
}
.break .track i {
  position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--paper);
  transition: translate 0.35s var(--ease), background 0.3s var(--ease);
}
.break[aria-checked="true"] .track { background: #ff7a5733; border-color: var(--alert); }
.break[aria-checked="true"] .track i { translate: 16px 0; background: var(--alert); }
.break:focus-visible .track { outline: 2px solid #fff; outline-offset: 3px; }
.break-text { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; }
.break-note { font: 11px var(--mono); color: var(--muted); letter-spacing: 0.02em; }
.break[aria-checked="true"] .break-note { color: var(--alert); }

.readout { margin-top: 22px; font-size: 13px; line-height: 1.5; color: var(--muted); min-height: 0; }
.readout .r-kind { margin: 0 0 4px; font: 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.readout .r-name { margin: 0; font: 600 17px var(--mono); letter-spacing: -0.02em; color: var(--paper); display: flex; align-items: center; gap: 9px; }
.readout .r-name i { width: 8px; height: 8px; border-radius: 50%; background: var(--c, var(--paper)); flex: none; }
.readout .r-note { margin: 8px 0 0; }
.readout .r-rows { margin: 12px 0 0; display: grid; grid-template-columns: repeat(3, auto); justify-content: start; gap: 4px 22px; }
.readout .r-rows div { display: grid; gap: 2px; }
.readout dt { font: 10px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
.readout dd { margin: 0; font-size: 18px; font-weight: 600; color: var(--paper); letter-spacing: -0.02em; }
.readout dd.bad { color: var(--alert); }
.readout .r-checks { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 5px; font: 11px var(--mono); }
.readout .r-checks li { display: flex; justify-content: space-between; gap: 12px; color: var(--paper); opacity: 0.85; }
.readout .r-checks li b { font-weight: 600; color: var(--muted); }
.readout .r-checks li b.bad { color: var(--alert); }
.readout .r-warn { margin: 12px 0 0; color: var(--alert); font-size: 12.5px; }
.readout .r-empty { margin: 0; max-width: 28ch; }

.steps { display: grid; grid-template-columns: 1.7fr 1.7fr 1.1fr 1fr; gap: 18px; align-items: start; min-width: 0; }
.group { display: grid; gap: 6px; min-width: 0; }
.group-name { font: 10px var(--mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip {
  all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 7px; min-height: 28px; padding: 5px 10px;
  border-radius: 999px; border: 1px solid var(--line); font: 11px var(--mono); color: var(--paper); cursor: pointer; white-space: nowrap;
  transition: background 0.25s var(--ease), border-color 0.25s var(--ease), opacity 0.25s var(--ease);
}
.chip i { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
.chip:hover { background: #ffffff0f; }
.chip:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; }
.chip[aria-pressed="true"] { background: #ffffff1c; border-color: #ffffff66; }
.chip[data-lit="0"] { opacity: 0.4; }
.chip[data-stale] i { background: var(--alert); box-shadow: 0 0 0 3px #ff7a5740; }
.chip[data-stale] { border-color: #ff7a5788; }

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

@media (max-width: 1100px) and (min-width: 901px) {
  .steps { grid-template-columns: 1.8fr 1.8fr 1fr 1fr; gap: 12px; }
}

@media (max-width: 900px) and (orientation: portrait), (max-width: 640px) {
  .layout {
    padding: 56px 16px 52px; row-gap: 8px; grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(130px, 1fr) auto auto;
    grid-template-areas: "intro" "stage" "aside" "steps";
  }
  .role { display: none; }
  .intro { align-self: start; }
  h1 { font-size: clamp(32px, 9vw, 54px); }
  h1 br { display: none; }
  .tagline { margin-top: 6px; font-size: 15px; }
  .hint { display: none; }
  .aside { align-self: stretch; }
  .figure { grid-template-columns: 1fr auto; align-items: center; column-gap: 12px; row-gap: 2px; }
  .metric-name { grid-column: 1 / -1; }
  .amount { font-size: clamp(30px, 8vw, 44px); }
  .total { grid-column: 1; grid-row: 2; }
  .delta { grid-column: 1; grid-row: 3; font-size: 11px; }
  .break { grid-column: 2; grid-row: 2 / span 2; margin-top: 0; grid-template-columns: auto; row-gap: 3px; justify-items: end; }
  .break .track { grid-row: auto; }
  .break-text { font-size: 12px; }
  .break-note { font-size: 10px; }
  .readout { margin-top: 8px; height: 86px; overflow: hidden; font-size: 12px; }
  .readout .r-kind, .readout .r-note { display: none; }
  .readout .r-name { font-size: 14px; }
  .readout .r-rows { margin-top: 6px; gap: 2px 18px; }
  .readout dd { font-size: 15px; }
  .readout .r-checks { margin-top: 6px; font-size: 10px; grid-template-columns: 1fr; gap: 2px; }
  .readout .r-warn { margin-top: 6px; font-size: 12px; }
  .steps { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none; }
  .steps::-webkit-scrollbar { display: none; }
  .group { grid-auto-flow: column; align-items: center; gap: 8px; flex: none; }
  .group-name { writing-mode: horizontal-tb; }
  .chips { flex-wrap: nowrap; }
}

@media (max-width: 900px) and (orientation: portrait) and (min-width: 641px) {
  .layout { padding: 70px var(--pad) 72px; row-gap: 12px; grid-template-rows: auto minmax(200px, 1fr) auto auto; }
  .hint { display: block; margin-top: 10px; }
  .readout { height: auto; min-height: 96px; overflow: visible; }
  .readout .r-note { display: block; }
}

@media (orientation: landscape) and (max-height: 600px) and (min-width: 641px) {
  .layout {
    padding: 56px var(--pad) 50px; column-gap: 22px; row-gap: 8px;
    grid-template-columns: clamp(220px, 30vw, 300px) minmax(0, 1fr);
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    grid-template-areas: "intro stage" "aside stage" "aside stage" "aside steps";
  }
  .role { top: 25px; }
  .intro { align-self: start; }
  h1 { font-size: 30px; }
  .tagline { margin-top: 6px; font-size: 14px; }
  .hint { display: none; }
  .aside { align-self: start; }
  .figure { gap: 4px; }
  .amount { font-size: 30px; }
  .break { margin-top: 4px; }
  .readout { margin-top: 8px; font-size: 12px; height: 78px; overflow: hidden; }
  .readout .r-kind, .readout .r-note { display: none; }
  .readout .r-name { font-size: 14px; }
  .readout .r-rows { margin-top: 6px; }
  .readout dd { font-size: 15px; }
  .readout .r-checks { margin-top: 6px; font-size: 10px; gap: 2px; }
  .steps { display: flex; gap: 14px; overflow-x: auto; scrollbar-width: none; }
  .steps::-webkit-scrollbar { display: none; }
  .group { grid-auto-flow: column; align-items: center; gap: 8px; flex: none; }
  .chips { flex-wrap: nowrap; }
}

@media (max-width: 600px) {
  .pill { padding: 6px 9px; font-size: 11px; bottom: 12px; left: auto; right: 12px; }
}

@media (max-height: 640px) and (max-width: 640px) {
  .readout .r-checks { display: none; }
  .readout { height: 60px; }
}

@media (prefers-reduced-motion: reduce) {
  .logo, .role, .intro, .aside, .steps, .stage, .tip, .chip, .break .track, .break .track i, .amount, .total::after { transition: none; }
  .page[data-trust="unreliable"] .amount { animation: none; }
  .pill { animation: none; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `6a58ff7dce84154991641300e16488cb29decfecf9db50bdbd8357717ad2bde5`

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
const total = page => page.locator('.page').getAttribute('data-total');

async function hoverBand(page, id) {
  const point = await page.evaluate(bandId => window.__lineage.bandPoint(bandId), id);
  const box = await page.locator('#flow').boundingBox();
  await page.mouse.move(box.x + point.x, box.y + point.y);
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
  await settle(page);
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
    for (const selector of ['h1', '.logo', '#flow', '#total', '#break', '.steps', '.pill']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.x, `${selector} left`).toBeGreaterThanOrEqual(-0.5);
      expect(box.y + box.height, `${selector} bottom`).toBeLessThanOrEqual(height + 0.5);
    }
    const title = await page.locator('h1').boundingBox();
    const amount = await page.locator('#total').boundingBox();
    const overlaps = title.x < amount.x + amount.width && amount.x < title.x + title.width
      && title.y < amount.y + amount.height && amount.y < title.y + title.height;
    expect(overlaps, 'title overlaps the total').toBe(false);
  });
}

test('clicking the total traces every upstream band and reports the total', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.page')).toHaveAttribute('data-total', '1284300');
  expect(await total(page)).toBe('1284300');
  await page.locator('#total').click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'monthly_revenue');
  await expect(page.locator('#total')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#readout')).toContainText('Not a test-card charge');
  await page.locator('#total').click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
});

test('the break toggle makes one source stale and shows the total as unreliable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const toggle = page.locator('#break');
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', '');
  await toggle.click();
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', 'app_store_sales');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.page')).toHaveAttribute('data-trust', 'unreliable');
  await expect(page.locator('#delta')).toBeVisible();
  await expect(page.locator('#delta')).toContainText('$263,900');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'app_store_sales');
  await expect(page.locator('#readout')).toContainText('52 h');
  await toggle.click();
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
  await expect(page.locator('.page')).toHaveAttribute('data-stale-source', '');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
});

test('hovering a band or node isolates its lineage path', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await page.locator('.chip[data-id="stg_store"]').hover();
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'stg_store');
  await expect(page.locator('.chip[data-id="fx_rates"]')).toHaveAttribute('data-lit', '0');
  await expect(page.locator('.chip[data-id="app_store_sales"]')).toHaveAttribute('data-lit', '1');
  await expect(page.locator('.chip[data-id="monthly_revenue"]')).toHaveAttribute('data-lit', '1');
  await page.mouse.move(2, 2);
  await expect(page.locator('.page')).toHaveAttribute('data-hover', '');
  await hoverBand(page, 'store-apps');
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'store-apps');
  await expect(page.locator('.chip[data-id="stg_store"]')).toHaveAttribute('data-lit', '1');
  await expect(page.locator('.chip[data-id="stripe_charges"]')).toHaveAttribute('data-lit', '0');
  await page.locator('#flow').click({ position: { x: 1, y: 1 } });
  await hoverBand(page, 'charges-web');
  await page.locator('#flow').click({ position: await page.evaluate(() => window.__lineage.bandPoint('charges-web')) });
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'charges-web');
  await expect(page.locator('#readout')).toContainText('A rate exists for the currency');
});

test('the keyboard list selects steps and arrows move focus between them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  const first = page.locator('.chip[data-id="stripe_charges"]');
  await first.focus();
  await expect(page.locator('.page')).toHaveAttribute('data-hover', 'stripe_charges');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.chip[data-id="partner_invoices"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', 'partner_invoices');
  await expect(page.locator('#readout')).toContainText('Invoices raised by hand');
  await page.keyboard.press('Escape');
  await expect(page.locator('.page')).toHaveAttribute('data-selected', '');
});

test('the total counts up to its final value and reads as a currency', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#amount')).toHaveText('$1,284,300');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the page is ready at once, the total is final, and transitions are off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('.page')).toHaveAttribute('data-total', '1284300');
    const transition = await page.locator('.logo').evaluate(el => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
    await page.locator('#break').click();
    await expect(page.locator('.page')).toHaveAttribute('data-stale-source', 'app_store_sales');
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
