#!/usr/bin/env python3
"""Package the story editions and verify clean extractions before publication."""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from html import escape
from importlib import import_module
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from package_portfolios import CATALOG as PORTFOLIO_CATALOG
from rebuild import block, extract

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'source'
STORIES = ROOT / 'stories'
WEB = SOURCE / 'web'
sys.path.insert(0, str(SOURCE))

CATEGORIES = {
    'fashion-textiles': 'Fashion & Textiles', 'architecture-interiors': 'Architecture & Interiors',
    'food-drink': 'Food & Drink', 'music-sound': 'Music & Sound',
    'print-typography': 'Print & Typography', 'photography-film': 'Photography & Film',
    'nature-ecosystems': 'Nature & Ecosystems', 'sports-movement': 'Sports & Movement',
    'craft-materials': 'Craft & Materials', 'cities-infrastructure': 'Cities & Infrastructure',
    'history-archaeology': 'History & Archaeology', 'data-journalism': 'Data Journalism',
}
SIZES = ('1440x900-hero.png', '1440x900-scene.png', '390x844-demo.png')


def run(directory, *command, **overrides):
    environment = {**os.environ, **overrides}
    result = subprocess.run(command, cwd=directory, env=environment, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, check=False)
    if result.returncode:
        raise RuntimeError(f'{" ".join(command)} failed\n{result.stdout}')
    return result.stdout


def build(project, offline):
    run(project, 'npm', 'ci', '--no-audit', '--no-fund', *(['--offline'] if offline else []))
    run(project, 'npm', 'run', 'lint')
    run(project, 'npm', 'run', 'build')


def free_port():
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        return str(listener.getsockname()[1])


def editions(selection=()):
    for volume, (category, label) in enumerate(CATEGORIES.items(), 1):
        if selection and category not in selection:
            continue
        sites = import_module(f'editions.{category.replace("-", "_")}').SITES
        assert len(sites) == 3 and len({site['slug'] for site in sites}) == 3, category
        for issue, site in enumerate(sites, 1):
            yield category, {**site, 'category': label, 'volume': f'{volume:02}', 'issue': f'{issue:02}'}


def audit_catalog(readme, required):
    document = readme.read_text(encoding='utf-8')
    targets = re.findall(r'\]\(([^)\s]+)\)', document)
    targets += re.findall(r'''\b(?:src|href)=["']([^"']+)["']''', document)
    links = set()
    for target in targets:
        url = urlsplit(target)
        if url.scheme or url.netloc or not url.path:
            continue
        path = (readme.parent / unquote(url.path)).resolve()
        if not path.is_relative_to(ROOT) or not path.exists():
            raise ValueError(f'{readme.relative_to(ROOT)}: broken link to {target}')
        links.add(path)

    for path in required:
        if ROOT / path not in links:
            raise ValueError(f'{readme.relative_to(ROOT)}: missing link to {path}')
    print(f'{readme.relative_to(ROOT)}: {len(links)} local links verified')


def files_for(site):
    manifest = json.loads((WEB / 'package.json').read_text())
    lock = json.loads((WEB / 'package-lock.json').read_text())
    manifest['name'] = lock['name'] = lock['packages']['']['name'] = f"scroll-studies-{site['slug']}"
    palette = site['palette']
    colors = dict(zip(('paper', 'ink', 'accent', 'wash', 'mat', 'light'), palette[:6], strict=True))
    serif = palette[6] == 'serif'
    colors.update(rule='color-mix(in srgb, var(--ink) 28%, transparent)',
                  display='Georgia, serif' if serif else 'Arial, Helvetica, sans-serif', weight='500' if serif else '750')
    theme = ':root {\n' + ''.join(f'  --{k}: {v};\n' for k, v in colors.items()) + '}\n'
    files = {file.relative_to(WEB).as_posix(): file.read_bytes()
             for folder in ('src', 'tests') for file in sorted((WEB / folder).glob('*')) if file.is_file()}
    if site['slug'] == 'the-long-platform':
        files['public/penn-station.jpg'] = (SOURCE / 'assets' / 'penn-station.jpg').read_bytes()
    files['src/style.css'] += theme.encode()
    content = {key: val for key, val in site.items() if key not in ('palette', 'slug', 'motion')}
    types = '''type View = { title: string; note: string; art: string };
type StoryContent = {
  title: string; deck: string; layout: string; visual: string; cover: string; frames: View[];
  demoTitle: string; demoIntro: string; control: string; options: View[]; sources: string[][];
  method: string; category: string; volume: string; issue: string;
  audio: Parameters<typeof import('./audio').AudioDesk>[0]['definition'];
  lab: Parameters<typeof import('./lab').Lab>[0]['definition'];
  table: { caption: string; headings: string[]; rows: string[][] } | null;
};
'''
    config = json.dumps(content, ensure_ascii=False, indent=2)
    files['src/content.ts'] = (types + 'export const content: StoryContent = ' + config + ';\n').encode()
    files['tests/behavior.json'] = (json.dumps({key: [view['title'] for view in site[key]] for key in ('frames', 'options')}, ensure_ascii=False, indent=2) + '\n').encode()
    if site.get('motion'):
        files.update({f'src/motion.{ext}': (WEB / 'motion' / f'motion.{ext}').read_bytes() for ext in ('ts', 'css')})
        files['tests/motion.spec.mjs'] = (WEB / 'motion' / 'motion.spec.mjs').read_bytes()
    script = '<script type="module" src="/src/motion.ts"></script>' if site.get('motion') else ''
    files['index.html'] = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="{colors['paper']}" />
  <meta name="description" content="{escape(site['deck'], quote=True)}" />
  <title>{escape(site['title'])} — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script>{script}</body>
</html>
'''.encode()
    files.update({name: (json.dumps(value, indent=2) + '\n').encode() for name, value in (('package.json', manifest), ('package-lock.json', lock))})
    files.update({name: (WEB / name).read_bytes() for name in ('playwright.config.mjs', 'tsconfig.json')})
    return files


MOTION = '''## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

'''


def write_prompt(category, site, files, destination, reference=None):
    name = f"stories/{category}/{site['slug']}/website-prompt.md"
    sequence = '\n'.join(f"{i}. **{frame['title']}** — {frame['note']}" for i, frame in enumerate(site['frames'], 1))
    intro = f'''# {site['title']} — Website rebuild prompt

**Scroll / Studies · Vol. {site['volume']}.{site['issue']} · {site['category']}**

Rebuild this finished editorial site in an empty directory. {site['deck']}

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

{sequence}

{MOTION if site.get('motion') else ''}## Interactive activity: {site['demoTitle']}

{site['demoIntro']} The controls expose {', '.join(option['title'] for option in site['options'])}. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py {name} ./rebuilds/{site['slug']}` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
2. In the extracted directory, use Node 26.10.0 and npm 11.19.1. Run `npm ci`, `npm run lint`, and `npm run build`. Run `npm run preview` for manual use.
3. Run `npx playwright install chromium` if required, then `npm test`. `PORT=4174 npm test` selects another port. The test suite checks layout down to 320 px, narrow and reduced-motion alternatives, keyboard operation, and forward/reverse scroll. Chromium compares the three included Linux baselines.
4. Optional: `npx playwright install firefox webkit`, then `BROWSER=firefox npm test` and `BROWSER=webkit npm test` for behavior and layout without the Chromium screenshots. On supported Linux distributions use `npx playwright install-deps firefox webkit` if libraries are unavailable.

## Source and reference files

'''
    payload = dict(files)
    if reference:
        payload.update({f'reference/{p.name}': p.read_bytes() for p in sorted(reference.iterdir())})
    destination.mkdir(parents=True, exist_ok=True)
    prompt = destination / 'website-prompt.md'
    prompt.write_text(intro + '\n'.join(block(path, data) for path, data in payload.items()), encoding='utf-8')
    if reference:
        (destination / 'package-lock.json').write_bytes(files['package-lock.json'])
        shutil.copytree(reference, destination / 'reference', dirs_exist_ok=True)
    return prompt


def run_edition(category, site, browser, publish, offline, audit):
    target = STORIES / category / site['slug']
    with TemporaryDirectory(prefix=f"story-{site['slug']}-") as tmp:
        root = Path(tmp)
        prompt = target / 'website-prompt.md'
        if publish:
            files = files_for(site)
            draft = write_prompt(category, site, files, root / 'draft')
            working = root / 'capture'
            extract(draft, working)
            build(working, offline)
            run(working, 'npm', 'run', 'capture', PORT=free_port(), BROWSER='chromium')
            reference = working / 'reference'
            assert {p.name for p in reference.glob('*.png')} == set(SIZES)
            (reference / 'README.md').write_text(
                f"# {site['title']} — screenshot references\n\n"
                'Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.\n\n'
                '- `1440x900-hero.png`: desktop opening.\n'
                '- `1440x900-scene.png`: desktop plate 03 at 62% progress.\n'
                '- `390x844-demo.png`: mobile activity with its second comparison selected.\n', encoding='utf-8')
            prompt = write_prompt(category, site, files, root / 'release', reference)
        clean = root / 'clean'
        count = extract(prompt, clean)
        expected = files_for(site)
        companions = [f'reference/{name}' for name in (*SIZES, 'README.md')]
        actual = {path.relative_to(clean).as_posix() for path in clean.rglob('*') if path.is_file()}
        if actual != expected.keys() | set(companions):
            raise ValueError('Prompt does not contain the expected set of files')
        for file, data in expected.items():
            if (clean / file).read_bytes() != data:
                raise ValueError(f'Published prompt is out of sync with its source: {file}')
        for file in ['package-lock.json', *companions]:
            if (clean / file).read_bytes() != (prompt.parent / file).read_bytes():
                raise ValueError(f'Companion differs from the prompt: {file}')
        if audit:
            return f"{category}/{site['slug']}: {count} verified files"
        build(clean, offline)
        result = run(clean, 'npm', 'test', PORT=free_port(), BROWSER=browser)
        if publish:
            shutil.copytree(prompt.parent, target, dirs_exist_ok=True)
        summary = next((line.strip() for line in reversed(result.splitlines()) if ' passed' in line), 'tests passed')
        return f"{category}/{site['slug']}: {count} verified files; {browser}: {summary}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('categories', nargs='*', metavar='CATEGORY')
    parser.add_argument('--browser', choices=('chromium', 'firefox', 'webkit'), default='chromium')
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--offline', action='store_true')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--publish', action='store_true', help='capture and publish new prompts and screenshots')
    mode.add_argument('--audit', action='store_true', help='verify prompt checksums, source sync, and the README catalog without Node.js')
    parser.add_argument('--site', action='append', default=[], help='limit to specific site slugs')
    args = parser.parse_args()
    if set(args.categories) - CATEGORIES.keys():
        parser.error(f'Categories: {", ".join(CATEGORIES)}')
    if args.jobs < 1:
        parser.error('--jobs must be at least 1')
    if args.publish and args.browser != 'chromium':
        parser.error('Publishing requires Chromium for the reference captures')
    tasks = [(category, site) for category, site in editions(args.categories) if not args.site or site['slug'] in args.site]
    if not tasks:
        parser.error('No matching editions')
    if args.audit and not (args.categories or args.site):
        try:
            stories = [f'stories/{category}/{site["slug"]}/{name}' for category, site in tasks
                       for name in ('website-prompt.md', f'reference/{SIZES[0]}')]
            portfolios = [f'portfolios/{role}/{name}' for role in PORTFOLIO_CATALOG
                          for name in ('website-prompt.md', f'reference/{SIZES[1]}')]
            audit_catalog(ROOT / 'README.md', stories + portfolios)
            audit_catalog(ROOT / 'portfolios' / 'README.md', portfolios)
        except (ValueError, OSError) as error:
            print(error, file=sys.stderr)
            return 1
    failed = False
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        jobs = {pool.submit(run_edition, category, site, args.browser, args.publish, args.offline, args.audit): site['slug']
                for category, site in tasks}
        for job in as_completed(jobs):
            try:
                print(job.result(), flush=True)
            except (RuntimeError, ValueError, OSError, AssertionError) as error:
                failed = True
                print(f'{jobs[job]}: {error}', file=sys.stderr, flush=True)
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
