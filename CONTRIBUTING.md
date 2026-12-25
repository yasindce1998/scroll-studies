# Contributing to Scroll / Studies

[← Scroll / Studies](README.md)

## Before you start

- **Do not edit any `website-prompt.md` by hand.** Every published prompt under `stories/` and `portfolios/` is generated from `source/` by the tools in `tools/`, and every prompt under `motion/` is generated from its own project folder. The same goes for the `package-lock.json` and `reference/` files next to each prompt. Edit the source, then regenerate. The audits fail if a prompt no longer matches its source.
- **Python 3.10 or newer.** The tools use only the standard library. CI runs Python 3.12, and both `--audit` commands also pass on 3.10.
- **Node.js 22+ and npm** for building or testing static sites (**Node.js 26.10.0** for `full-stack`'s SQLite server). The audits don't need Node.
- **Screenshot baselines are Linux Chromium only.** Chromium is the only browser that compares the three reference PNGs. Firefox and WebKit run only the behavior and layout checks. Capture or compare baselines only on Linux, with the fonts CI uses: install `fonts-dejavu-core fonts-dejavu-mono fonts-ubuntu` and set `FONTCONFIG_FILE=$PWD/.github/fontconfig.xml`. Other platforms render text differently, so don't commit screenshots captured there.

Run every command below from the repository root.

## Install the test browsers

```sh
cd source/web
npm ci
npx playwright install chromium   # add firefox webkit if you need them
cd ../..
```

On a Linux host that is missing browser libraries, use `npx playwright install --with-deps chromium`.

## Change a story

The editorial sites come from two places:

- `source/editions/<category>.py` holds the copy, illustrations, and activity settings for the three editions in that category. The filename is the category slug with `_` in place of `-`, for example `source/editions/food_drink.py` for `stories/food-drink/`. Each file must define exactly three `SITES`. Shared helpers are in `source/model.py` and `source/art.py`, and media files are in `source/assets/`.
- `source/web/` holds the runtime, styles, and Playwright tests that every story shares. A change here affects all 36 prompts.

1. Edit the source.
2. Build and test one story from its published prompt. This extracts the prompt into a temporary folder, then runs `npm ci`, `lint`, `build`, and `npm test`:

   ```sh
   python3 tools/build.py --site cut-on-the-bias
   ```

   Pass a category instead to test all three editions in it (`python3 tools/build.py food-drink`). Add `--browser firefox` or `--browser webkit` to choose the engine. Until you regenerate the prompt, this tests the copy that's already published, not your edits.
3. Regenerate the prompt. Stories have no option that keeps the existing screenshots, so `--publish` always captures new Chromium references. It then tests a clean extraction and writes the result to `stories/<category>/<slug>/`:

   ```sh
   python3 tools/build.py --publish --site cut-on-the-bias   # one edition
   python3 tools/build.py --publish fashion-textiles         # one category
   python3 tools/build.py --publish                          # all 36 (after editing source/web/)
   ```

   `--publish` only works with Chromium.

## Change a portfolio

Portfolio source is in `source/portfolios/`. Each role's title, copy, and project list are in `catalog.json`, and each role has its own `roles/<role>.tsx` and `tests/<role>.mjs`. The shared `src/`, `tests/portfolio.spec.mjs`, and configs apply to all 11 portfolios. `server.mjs` and `tests/full-stack-api.spec.mjs` apply only to Full-Stack.

1. Edit the source.
2. Regenerate the prompt and test a clean extraction:

   ```sh
   python3 tools/verify_portfolios.py --refresh frontend   # keep the existing screenshots
   python3 tools/verify_portfolios.py --capture frontend   # capture new Chromium screenshots
   ```

   Leave out the role to process all 11. `--refresh` re-checks your changes against the committed baselines. If it fails because the page now looks different on purpose, use `--capture`. Both options only work with Chromium.
3. Build and test a published prompt without changing anything:

   ```sh
   python3 tools/verify_portfolios.py frontend
   ```

## Change a motion portfolio

Each folder in `motion/` is the project itself: edit its `src/`, `tests/` and `spec.md` directly. Only `website-prompt.md` and `preview.png` are generated, so don't edit those by hand. `motion/catalog.json` lists the projects and drives the gallery.

1. Build and test it with its own scripts: `npm run lint`, `npm run build`, then `PORT=<free port> BROWSER=chromium npm test` (also `firefox`, `webkit`). Tests serve `dist/`, so build first.
2. Keep it self-contained: bundled fonts and assets, pinned versions, a lockfile, no CDN and no requests outside `127.0.0.1`.
3. Regenerate and verify from the repo root:

   ```sh
   python3 tools/motion.py exploded-ui --refresh    # rewrite website-prompt.md
   python3 tools/motion.py exploded-ui --preview    # capture preview.png (Chromium, Linux fonts)
   python3 tools/motion.py --audit                  # check every prompt, preview and README link
   ```

   Run previews one project at a time: two captures at once can time out.

## Change the gallery

The gallery template is in `source/gallery/` (`index.html`, `gallery.css`, `gallery.js`). It's built from the published prompts, so update stories, portfolios and motion projects first. The build needs Node because it runs `npm ci` and `npm run build` for every live demo. The output directory must be new or empty:

```sh
python3 tools/build_gallery.py --output dist/scroll-studies
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000/scroll-studies/`. With the server still running, run the smoke test from a second terminal. It needs `npm ci` in `source/web/` first:

```sh
node source/web/gallery-smoke.mjs http://127.0.0.1:8000/scroll-studies/
```

## Common options

| Option | `build.py` | `verify_portfolios.py` | `build_gallery.py` |
| --- | :---: | :---: | :---: |
| `--browser {chromium,firefox,webkit}` (default `chromium`) | ✓ | ✓ | — |
| `--jobs N` (default `2`) | ✓ | ✓ | ✓ |
| `--offline` (`npm ci --offline`, needs a populated npm cache) | ✓ | ✓ | ✓ |
| `--audit` | ✓ | ✓ | — |

With no category, site, or role, `build.py` and `verify_portfolios.py` process the whole collection.

## Before you commit

1. Run both audits and the round-trip check without arguments. They're quick and read-only, and CI runs the same commands:

   ```sh
   python3 tools/build.py --audit
   python3 tools/verify_portfolios.py --audit
   python3 tools/motion.py --audit
   python3 tools/check_rebuild.py   # extracts every prompt with rebuild.py
   ```

   The audits check embedded SHA-256 checksums and companion files, and confirm every prompt matches `source/`. `build.py --audit` also checks the local links in `README.md` and `portfolios/README.md`, but only when you run it without a category or `--site`.
2. Commit the source changes along with every regenerated `website-prompt.md`, `package-lock.json`, and `reference/` folder.
3. If you add, rename, or remove a site, update the catalog tables in `README.md` (and in `portfolios/README.md` for portfolios). The audit fails on broken or missing links.
