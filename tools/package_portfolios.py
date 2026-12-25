#!/usr/bin/env python3
"""Assemble standalone rebuild prompts from the authored portfolio files."""

import argparse
from html import escape
import json
from pathlib import Path
import re

from rebuild import block

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'source' / 'portfolios'
PORTFOLIOS = ROOT / 'portfolios'
CATALOG = json.loads((SOURCE / 'catalog.json').read_text())
SANS = "Arial, Helvetica, sans-serif"
DISPLAY = {'frontend': SANS, 'backend': 'Georgia, serif', 'devops': SANS, 'cybersecurity': SANS, 'ui-ux': 'Georgia, serif', 'qa': SANS, 'full-stack': SANS, 'mobile': 'Georgia, serif', 'data': SANS, 'ai-ml': SANS, 'sre': 'Georgia, serif'}


def assemble(slug: str, capture: bool, destination: Path | None = None) -> None:
    title, role, headline, name, paper, ink, accent, height, story, intro, demo_title, demo_intro, steps, projects = CATALOG[slug]
    index = f'{list(CATALOG).index(slug) + 1:02}'
    destination = destination if destination is not None else PORTFOLIOS / slug
    destination.mkdir(exist_ok=True)
    content = dict(title=title.upper(), index=index, role=role, headline=headline, name=name, email='', resume='', description=intro,
                   story=dict(title=story, intro=intro, height=height, steps=steps), demo=[demo_title, demo_intro], projects=projects,
                   contactLine='Get in touch.')
    package = json.loads((SOURCE / 'package.json').read_text())
    lockfile = json.loads((SOURCE / 'package-lock.json').read_text())
    package['name'] = lockfile['name'] = lockfile['packages']['']['name'] = f'scrolltide-{slug}'
    if slug == 'full-stack':
        package['engines'] = {'node': '>=26.10.0'}
        lockfile['packages']['']['engines'] = {'node': '>=26.10.0'}
        package['scripts']['dev'] = 'node server.mjs dev'
        package['scripts']['preview'] = 'node server.mjs preview'
    index_html = f'''<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="{paper}" />
    <meta name="description" content="{escape(intro, quote=True)}" />
    <title>{escape(title)} — {escape(role)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
'''
    special = ''
    config = (SOURCE / 'playwright.config.mjs').read_text()
    if slug == 'full-stack':
        special = '\nThe portfolio has a local SQLite-backed API. By default the preview persists bookings in `~/.local/state/scrolltide-full-stack/bookings.sqlite` (or below `XDG_STATE_HOME`). Provide a different filename via `BOOKING_DB` for a fresh replay. Browser tests use temporary or test-only storage.\n'
        config = config.replace('reuseExistingServer: false', 'reuseExistingServer: false, env: { BOOKING_DB: ":memory:" }')
    theme = (
        f':root {{\n  --paper: {paper};\n  --ink: {ink};\n  --accent: {accent};\n'
        f'  --signal: {"#FFC26B" if slug == "devops" else "#A23E2A"};\n  --display: {DISPLAY[slug]};\n'
        f'  --display-weight: {700 if DISPLAY[slug] == SANS else 500};\n}}\n'
    )
    files = {
        'index.html': index_html,
        'package.json': json.dumps(package, indent=2) + '\n',
        'package-lock.json': json.dumps(lockfile, indent=2) + '\n',
        'playwright.config.mjs': config,
        'tsconfig.json': (SOURCE / 'tsconfig.json').read_text(),
        'src/content.ts': '// Replace this sample identity and add a real email before publishing.\nexport const content = ' + json.dumps(content, ensure_ascii=False, indent=2) + ';\n',
        'src/main.tsx': (SOURCE / 'src/main.tsx').read_text(),
        'src/kit.tsx': (SOURCE / 'src/kit.tsx').read_text(),
        'src/role.tsx': (SOURCE / 'roles' / f'{slug}.tsx').read_text(),
        'src/style.css': (SOURCE / 'src/style.css').read_text() + '\n' + theme,
        'tests/portfolio.spec.mjs': (SOURCE / 'tests/portfolio.spec.mjs').read_text(),
        'tests/behavior.mjs': (SOURCE / 'tests' / f'{slug}.mjs').read_text(),
    }
    if slug == 'full-stack':
        files['server.mjs'] = (SOURCE / 'server.mjs').read_text()
        api_test = SOURCE / 'tests' / 'full-stack-api.spec.mjs'
        if api_test.exists():
            files['tests/api.spec.mjs'] = api_test.read_text()
    checks = ', '.join(re.findall(r'\[\s*(0?\.\d+),', files['tests/behavior.mjs']))
    if not capture:
        reference = destination / 'reference'
        for shot in sorted(reference.glob('*.png')):
            files[f'reference/{shot.name}'] = shot.read_bytes()
        files['reference/README.md'] = (reference / 'README.md').read_text()
    node_version = 'Node.js 26.10.0 and npm 11.19.1' if slug == 'full-stack' else 'Node.js 22+ and npm'
    intro_text = f'''# {title.upper()} — {role} Portfolio Rebuild Prompt

Restore this finished site in the current empty project directory. Each `## File:` block is authoritative for its path. Write all text verbatim, excluding fences; decode base64 blocks to bytes. Preserve the supplied lockfile, implementation, copy, accessibility attributes, and artwork. Every illustration is local inline SVG or HTML/CSS. There is no asset download or external runtime dependency.

## What you’re rebuilding

{headline} {intro}

The project is an editable sample portfolio. Identity, contact, and project copy live in `src/content.ts`. Scroll moves a deterministic desktop scene; phones, short viewports, and reduced-motion users get a normal-flow transcript and the same working demo.

## Build and verify

1. Extract every file below. If the companion extractor is available, run `python3 tools/rebuild.py portfolios/{slug}/website-prompt.md ./rebuilds/{slug}` from the repository root, then enter the new directory. The extractor verifies every SHA-256. The prompt can also be used on its own by writing each block.
2. Use {node_version}, then run `npm ci`, `npm run lint`, and `npm run build`.
3. Install the pinned test browser with `npx playwright install chromium` if it is not cached. Run `npm test`; the suite starts a production preview on port 4173 (`PORT` can select a different port for tests). For manual inspection run `npm run preview`.
4. Use the included headless Chromium baselines at device scale 1. For a platform with different system fonts, report visual discrepancies separately; don't regenerate the supplied screenshots as a substitute for checking them.
5. Optional cross-browser verification: install with `npx playwright install firefox webkit`, then run `BROWSER=firefox npm test` and `BROWSER=webkit npm test`. Both configurations run the behavior and layout checks. Screenshot assertions use Chromium only.
{special}
## Acceptance checks

- The ordered sections are intro, case study, interactive demo, selected work, and contact. Deep-link `#demo` and verify the Work link skips the scene.
- The browser suite checks 320×568, 390×844, 768×1024, 1440×900, 844×390, and 960×680; it tests live resizing, reduced motion, text and control bounds, and forward/reverse scrubbing.
- The scene check verifies visible states{f' at p = {checks}' if checks else ' at the positions listed in `tests/behavior.mjs`'}, then seeks back to the initial checkpoint. The role-specific behavior and mobile capture setup are executable in `tests/behavior.mjs`.
- Compare the desktop hero, a desktop scene frame, and a mobile demo checkpoint with the included PNGs. Wait for fonts, decoded images, and painted frames. Report actual passes, failures, and unavailable checks.

## Source and reference files

'''
    document = intro_text + '\n'.join(block(path, data.encode('utf-8') if isinstance(data, str) else data) for path, data in files.items())
    (destination / 'website-prompt.md').write_text(document, encoding='utf-8')
    if not capture:
        (destination / 'package-lock.json').write_text(files['package-lock.json'], encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('roles', choices=list(CATALOG), nargs='+')
    parser.add_argument('--capture', action='store_true', help='write an interim prompt before screenshots exist')
    args = parser.parse_args()
    for role in args.roles:
        assemble(role, args.capture)
