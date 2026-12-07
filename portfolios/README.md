# Developer portfolios

[← Scroll / Studies](../README.md)

These 11 sites are the original ScrollTide portfolio collection. Pick a `website-prompt.md` for the role you want. It contains the complete project source, inline artwork, pinned dependencies, Playwright tests, and three PNG baselines. The adjacent `reference/` folder lets you inspect the screenshots without extracting the project.

| Role | Rebuild prompt | Desktop scene |
| --- | --- | --- |
| Frontend Developer | [Under the UI](frontend/website-prompt.md) | [Preview](frontend/reference/1440x900-scene.png) |
| Backend Developer | [The Life of a Request](backend/website-prompt.md) | [Preview](backend/reference/1440x900-scene.png) |
| DevOps Engineer | [Release Line](devops/website-prompt.md) | [Preview](devops/reference/1440x900-scene.png) |
| Cybersecurity Analyst | [The Incident Timeline](cybersecurity/website-prompt.md) | [Preview](cybersecurity/reference/1440x900-scene.png) |
| UI/UX Designer | [Designed in Iterations](ui-ux/website-prompt.md) | [Preview](ui-ux/reference/1440x900-scene.png) |
| QA / Test Automation Engineer | [Catch It Before Release](qa/website-prompt.md) | [Preview](qa/reference/1440x900-scene.png) |
| Full-Stack Developer | [One Click, End to End](full-stack/website-prompt.md) | [Preview](full-stack/reference/1440x900-scene.png) |
| Mobile App Developer | [Offline First](mobile/website-prompt.md) | [Preview](mobile/reference/1440x900-scene.png) |
| Data Engineer | [From Raw to Reliable](data/website-prompt.md) | [Preview](data/reference/1440x900-scene.png) |
| AI/ML Engineer | [Inside the Prediction](ai-ml/website-prompt.md) | [Preview](ai-ml/reference/1440x900-scene.png) |
| Site Reliability Engineer | [The Outage Clock](sre/website-prompt.md) | [Preview](sre/reference/1440x900-scene.png) |

## Rebuild locally

Each role has the same layout in the collection:

```text
portfolios/
├── README.md
└── <role>/
    ├── website-prompt.md     # standalone distribution file
    ├── package-lock.json     # copy of the lockfile embedded in the prompt
    └── reference/
        ├── README.md
        ├── 1440x900-hero.png
        ├── 1440x900-scene.png
        └── 390x844-demo.png
```

Extraction creates a project root with `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `playwright.config.mjs`, `src/`, `tests/`, and `reference/`. Full-Stack also includes `server.mjs` for its local booking API. The artwork is embedded in the source, so there is no separate asset directory to download.

From the collection root, for example:

```sh
python3 tools/rebuild.py portfolios/qa/website-prompt.md ./rebuilds/qa
cd rebuilds/qa
npm ci
npm run lint
npm run build
npx playwright install chromium
npm test
npm run preview
```

Use Python 3.10 or newer for the extractor, and Node.js 26.10.0 and npm 11.19.1 to match the reference toolchain. The extractor refuses to overwrite a nonempty directory and verifies every file against its SHA-256. `npm test` starts and stops its own server; if port 4173 is already occupied, use `PORT=4174 npm test`. Screenshot baselines were captured with Linux system fonts; rendering can differ on other platforms. Set your identity and contact details in `src/content.ts` before publishing.

### Test Firefox and WebKit

From an extracted project after building it:

```sh
npx playwright install firefox webkit
BROWSER=firefox npm test
BROWSER=webkit npm test
```

On a supported Linux host missing browser libraries, use `npx playwright install-deps firefox webkit`. The Firefox and WebKit runs use the same behavior and layout checks as Chromium. Screenshot assertions run in Chromium only, using the supplied Linux baselines.

## Verification

All 11 published prompts were extracted into clean directories and passed `npm ci`, `npm run lint`, `npm run build`, and `npm test`. The tests cover six viewport sizes down to 320 px, reduced motion, forward and reverse scroll checkpoints, and role-specific interactions. The Full-Stack package also tests its SQLite booking API.

| Headless browser on Linux | Playwright tests passed | Screenshot comparisons |
| --- | ---: | ---: |
| Chromium 159.0.8154.6 | 46 | 33 |
| Firefox 159.0 | 46 | — |
| WebKit 27.2 | 46 | — |

The [CI workflow](../.github/workflows/ci.yml) repeats these checks on pull requests and pushes to `main`.

## Maintain the collection

The authored source lives under [`source/portfolios/`](../source/portfolios/). From the repository root:

```sh
python3 tools/verify_portfolios.py --audit         # Check all prompt checksums and source sync
python3 tools/verify_portfolios.py frontend        # Rebuild and test the published frontend prompt
python3 tools/verify_portfolios.py --refresh frontend  # Repackage with existing screenshots
python3 tools/verify_portfolios.py --capture frontend  # Repackage with new Chromium screenshots
```

Use `--browser firefox` or `--browser webkit` to verify the published prompt in another engine. To install browsers, run `npm ci` inside `source/portfolios/` and use `npx playwright install` with the browsers you need.
