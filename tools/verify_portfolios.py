#!/usr/bin/env python3
"""Capture references and test a clean rebuild of each requested portfolio."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory

from _runner import build, free_port, run
from package_portfolios import CATALOG, PORTFOLIOS, assemble
from rebuild import extract

REFERENCES = ('1440x900-hero.png', '1440x900-scene.png', '390x844-demo.png')


def verify(role: str, capture: bool, refresh: bool, offline: bool, browser: str, audit: bool) -> str:
    target = PORTFOLIOS / role
    prompt = target / 'website-prompt.md'
    with TemporaryDirectory(prefix=f'portfolio-{role}-') as scratch:
        root = Path(scratch)
        release = root / 'release'
        if capture:
            assemble(role, capture=True, destination=root)
            capture_project = root / 'capture'
            extract(root / 'website-prompt.md', capture_project)
            build(capture_project, offline)
            run(capture_project, 'npm', 'run', 'capture', PORT=free_port(), BROWSER='chromium')
            release.mkdir()
            reference = release / 'reference'
            reference.mkdir(exist_ok=True)
            for image in sorted((capture_project / 'reference').glob('*.png')):
                shutil.copyfile(image, reference / image.name)
            chromium_version = run(capture_project, 'node', '--input-type=module', '-e',
                                   'import { chromium } from "@playwright/test"; const browser = await chromium.launch(); console.log(browser.version()); await browser.close();').strip()
            node = run(capture_project, 'node', '-v').strip()
            npm = run(capture_project, 'npm', '-v').strip()
            behavior = (capture_project / 'tests' / 'behavior.mjs').read_text(encoding='utf-8')
            checkpoint = re.search(r'^export const heroFrame = (0?\.\d+);$', behavior, re.M)
            if not checkpoint:
                raise ValueError('Define a numeric heroFrame in tests/behavior.mjs')
            scene = f'{float(checkpoint.group(1)):.2f}'
            (reference / 'README.md').write_text(
                f'# {CATALOG[role][0]} — screenshot references\n\n'
                f'Headless Chromium {chromium_version} on Linux; Node {node}, npm {npm}. '
                'CSS pixels, device scale 1, light color scheme, en-US, system fonts.\n\n'
                '- `1440x900-hero.png`: top of the page at desktop size.\n'
                f'- `1440x900-scene.png`: desktop scroll scene, p = {scene}.\n'
                '- `390x844-demo.png`: mobile demo as set by `mobileState` in `tests/behavior.mjs`.\n\n'
                'Compare using `npm test` against the production build. The reference capture '
                'waits for fonts, decoded images, and painted frames.\n', encoding='utf-8')
        if refresh or audit:
            shutil.copytree(target / 'reference', release / 'reference')
        if capture or refresh:
            assemble(role, capture=False, destination=release)
            prompt = release / 'website-prompt.md'
        clean = root / 'clean'
        count = extract(prompt, clean)
        companions = ['package-lock.json', *(f'reference/{name}' for name in (*REFERENCES, 'README.md'))]
        for companion in companions:
            if (prompt.parent / companion).read_bytes() != (clean / companion).read_bytes():
                raise ValueError(f'Companion file differs from its embedded copy: {companion}')
        if audit:
            assemble(role, capture=False, destination=release)
            if prompt.read_bytes() != (release / prompt.name).read_bytes():
                raise ValueError('Published prompt is out of sync with its source')
            return f'{role}: {count} verified files'
        build(clean, offline)
        result = run(clean, 'npm', 'test', PORT=free_port(), BROWSER=browser)
        if capture or refresh:
            shutil.copytree(release, target, dirs_exist_ok=True)
        summary = next((line.strip() for line in reversed(result.splitlines()) if ' passed' in line), 'tests passed')
        return f'{role}: {count} hash-verified files; npm ci, lint, build, and {browser} Playwright passed ({summary}).'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('roles', nargs='*', metavar='ROLE', help='limit checks to specific roles (default: all)')
    packaging = parser.add_mutually_exclusive_group()
    packaging.add_argument('--capture', action='store_true', help='package the current source with new screenshots')
    packaging.add_argument('--refresh', action='store_true', help='package the current source with existing screenshots')
    packaging.add_argument('--audit', action='store_true', help='verify prompt checksums, companion files, and source sync without Node.js')
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--browser', choices=('chromium', 'firefox', 'webkit'), default='chromium')
    arguments = parser.parse_args()
    roles = arguments.roles or list(CATALOG)
    if set(roles) - CATALOG.keys():
        parser.error(f'Roles: {", ".join(CATALOG)}')
    if arguments.jobs < 1:
        parser.error('--jobs must be at least 1')
    if (arguments.capture or arguments.refresh) and arguments.browser != 'chromium':
        parser.error('Packaging requires Chromium to compare the screenshots after extraction')
    errors = []
    with ThreadPoolExecutor(max_workers=arguments.jobs) as pool:
        jobs = {role: pool.submit(verify, role, arguments.capture, arguments.refresh,
                                  arguments.offline, arguments.browser, arguments.audit) for role in roles}
        for role, job in jobs.items():
            try:
                print(job.result(), flush=True)
            except (RuntimeError, OSError, ValueError) as error:
                errors.append(role)
                print(f'{role}: {error}', file=sys.stderr, flush=True)
    if errors:
        raise SystemExit(1)
