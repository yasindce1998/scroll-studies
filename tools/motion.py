#!/usr/bin/env python3
"""Package, audit, and verify the motion portfolio projects in motion/."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import socket
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

from rebuild import block, extract

ROOT = Path(__file__).resolve().parents[1]
MOTION = ROOT / 'motion'
CATALOG = json.loads((MOTION / 'catalog.json').read_text(encoding='utf-8'))
IGNORED_DIRS = {'node_modules', 'dist', 'test-results', 'playwright-report'}
COMPANIONS = {'spec.md', 'website-prompt.md', 'preview.png'}

CAPTURE = '''
import { chromium } from '@playwright/test';
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
await page.goto(url);
await page.waitForSelector('.page[data-phase="ready"]', { timeout: 60000 });
await page.mouse.move(900, 380);
await page.waitForTimeout(6500);
await page.screenshot({ path: out });
await browser.close();
'''


def project_files(slug: str) -> dict[str, bytes]:
    base = MOTION / slug
    files = {}
    for path in sorted(base.rglob('*')):
        relative = path.relative_to(base)
        if not path.is_file() or IGNORED_DIRS & set(relative.parts) or relative.as_posix() in COMPANIONS:
            continue
        files[relative.as_posix()] = path.read_bytes()
    return files


def prompt_text(slug: str) -> str:
    entry = CATALOG[slug]
    spec = (MOTION / slug / 'spec.md').read_text(encoding='utf-8').rstrip() + '\n'
    path = f'motion/{slug}/website-prompt.md'
    steps = f'''
## Rebuild and verify

1. Use `python3 tools/rebuild.py {path} ./rebuilds/{slug}` from the collection root, or create each file below from its fenced block. Copy the text exactly. Every block carries a SHA-256.
2. In the extracted directory, use Node 26.10.0 and npm 11.19.1. Run `npm ci`, `npm run lint`, and `npm run build`, then `npm run dev` or `npm run preview` to look at it.
3. Run `npx playwright install chromium` if needed, then `npm test`. `PORT=4174 npm test` selects another port, and `BROWSER=firefox npm test` or `BROWSER=webkit npm test` picks another engine. These tests check behavior and layout; there are no screenshot baselines.
4. Edit the name, role and copy at the top of `index.html` to make it your own.

## Source files

'''
    body = '\n'.join(block(name, data) for name, data in project_files(slug).items())
    return f"# {entry['title']} — {entry['role']} motion portfolio prompt\n\n" + spec + steps + body


def png_size(path: Path) -> tuple[int, int]:
    header = path.read_bytes()[:24]
    if header[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError(f'{path.name} is not a PNG')
    return struct.unpack('>II', header[16:24])


def audit(slug: str) -> str:
    base = MOTION / slug
    for name in ('spec.md', 'package.json', 'package-lock.json', 'index.html', 'preview.png'):
        if not (base / name).is_file():
            raise ValueError(f'missing {name}')
    if png_size(base / 'preview.png') != (1440, 900):
        raise ValueError('preview.png must be 1440x900')
    prompt = base / 'website-prompt.md'
    if not prompt.is_file() or prompt.read_text(encoding='utf-8') != prompt_text(slug):
        raise ValueError('website-prompt.md is out of sync with the project; run tools/motion.py --refresh')
    with TemporaryDirectory(prefix=f'motion-{slug}-') as scratch:
        clean = Path(scratch) / slug
        count = extract(prompt, clean)
        expected = project_files(slug)
        actual = {p.relative_to(clean).as_posix(): p.read_bytes() for p in clean.rglob('*') if p.is_file()}
        if actual != expected:
            raise ValueError('extraction does not match the project files')
    return f'{slug}: {count} verified files'


def run(directory: Path, *command: str, **env: str) -> str:
    result = subprocess.run(command, cwd=directory, env={**os.environ, **env}, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, check=False)
    if result.returncode:
        raise RuntimeError(f'{directory.name}: {" ".join(command)} failed\n{result.stdout}')
    return result.stdout


def free_port() -> str:
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        return str(listener.getsockname()[1])


def build(project: Path, offline: bool) -> None:
    run(project, 'npm', 'ci', '--no-audit', '--no-fund', *(['--offline'] if offline else []))
    run(project, 'npm', 'run', 'lint')
    run(project, 'npm', 'run', 'build')


def capture_preview(project: Path, destination: Path) -> None:
    port = free_port()
    server = subprocess.Popen(['npm', 'run', 'preview', '--', '--port', port], cwd=project,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        script = project / 'capture-preview.mjs'
        script.write_text(CAPTURE, encoding='utf-8')
        run(project, 'node', script.name, f'http://127.0.0.1:{port}/', str(destination))
    finally:
        server.terminate()
        server.wait(timeout=15)


def verify(slug: str, browser: str, offline: bool, preview: bool) -> str:
    prompt = MOTION / slug / 'website-prompt.md'
    with TemporaryDirectory(prefix=f'motion-{slug}-') as scratch:
        clean = Path(scratch) / slug
        count = extract(prompt, clean)
        build(clean, offline)
        result = run(clean, 'npm', 'test', PORT=free_port(), BROWSER=browser)
        if preview:
            capture_preview(clean, MOTION / slug / 'preview.png')
        summary = next((line.strip() for line in reversed(result.splitlines()) if ' passed' in line), 'tests passed')
        return f'{slug}: {count} verified files; {browser}: {summary}'


def audit_readme() -> None:
    document = (ROOT / 'README.md').read_text(encoding='utf-8')
    missing = [f'motion/{slug}/website-prompt.md' for slug in CATALOG if f'motion/{slug}/website-prompt.md' not in document]
    if missing:
        raise ValueError(f'README.md is missing links to: {", ".join(missing)}')


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs', nargs='*', metavar='PROJECT', help='limit to specific projects (default: all)')
    parser.add_argument('--browser', choices=('chromium', 'firefox', 'webkit'), default='chromium')
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--offline', action='store_true')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--audit', action='store_true', help='check prompts, previews, and the README without Node.js')
    mode.add_argument('--refresh', action='store_true', help='rewrite website-prompt.md from the project files')
    mode.add_argument('--preview', action='store_true', help='capture a new preview.png after the tests pass (Chromium)')
    args = parser.parse_args()
    slugs = args.slugs or list(CATALOG)
    if set(slugs) - CATALOG.keys():
        parser.error(f'Projects: {", ".join(CATALOG)}')
    if args.jobs < 1:
        parser.error('--jobs must be at least 1')
    if args.preview and args.browser != 'chromium':
        parser.error('Previews are captured with Chromium')

    if args.refresh:
        for slug in slugs:
            (MOTION / slug / 'website-prompt.md').write_text(prompt_text(slug), encoding='utf-8')
            print(f'{slug}: prompt written', flush=True)
        return 0

    failed = False
    if args.audit and not args.slugs:
        try:
            audit_readme()
        except (ValueError, OSError) as error:
            failed = True
            print(error, file=sys.stderr)
    task = audit if args.audit else lambda slug: verify(slug, args.browser, args.offline, args.preview)
    with ThreadPoolExecutor(max_workers=1 if args.audit else args.jobs) as pool:
        jobs = {slug: pool.submit(task, slug) for slug in slugs}
        for slug, job in jobs.items():
            try:
                print(job.result(), flush=True)
            except (RuntimeError, ValueError, OSError) as error:
                failed = True
                print(f'{slug}: {error}', file=sys.stderr, flush=True)
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
