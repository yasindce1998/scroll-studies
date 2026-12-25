#!/usr/bin/env python3
"""Build the static gallery, live demos, and source ZIPs from published prompts."""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from html import escape
from pathlib import Path, PurePosixPath
import shutil
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

import json

from _runner import install_deps
from build import ROOT, SIZES, editions, run
from package_portfolios import CATALOG
from rebuild import extract

TEMPLATE = ROOT / 'source' / 'gallery'
REPOSITORY = 'https://github.com/yasindce1998/scroll-studies'


@dataclass(frozen=True)
class Entry:
    path: PurePosixPath
    title: str
    description: str
    group: str
    label: str
    live: bool = True
    tags: tuple[str, ...] = ()

    @property
    def slug(self):
        return self.path.name

    @property
    def preview(self):
        return f'previews/{self.slug}.png'

    @property
    def download(self):
        return f'downloads/{self.slug}.zip'

    @property
    def demo(self):
        return f'{self.path}/'

    @property
    def prompt(self):
        return f'{REPOSITORY}/blob/main/{self.path}/website-prompt.md'

    @property
    def prompt_text(self):
        return f'prompts/{self.slug}.txt'


def story_tags(category, site):
    tags = []
    if site.get('motion'):
        tags.append('Animated')
    if category == 'music-sound':
        tags.append('Web Audio')
    return tuple(tags)


def catalog():
    stories = [Entry(PurePosixPath('stories', category, site['slug']), site['title'],
                     site['deck'], 'story', site['category'], tags=story_tags(category, site))
               for category, site in editions()]
    portfolios = [Entry(PurePosixPath('portfolios', slug), record[0], record[9],
                         'portfolio', record[1], live=slug != 'full-stack',
                         tags=('Local server',) if slug == 'full-stack' else ())
                  for slug, record in CATALOG.items()]
    motion = json.loads((ROOT / 'motion' / 'catalog.json').read_text(encoding='utf-8'))
    motion = [Entry(PurePosixPath('motion', slug), record['title'], record['description'], 'motion', record['role'])
              for slug, record in motion.items()]
    entries = stories + portfolios + motion
    if len({entry.slug for entry in entries}) != len(entries):
        raise ValueError('Gallery entries must have unique slugs for downloads and previews')
    return entries


def quickstart(entry):
    instructions = 'Edit `src/content.ts` to change the copy.'
    checks = 'Screenshot comparisons use Linux Chromium baselines.'
    node_line = '**Node.js 22+** and **npm**'
    if entry.group == 'motion':
        instructions = 'Change the name, role and copy in `index.html`, and the look in `src/style.css`.'
        checks = 'These checks cover behavior and layout; there are no screenshot baselines.'
    if not entry.live:
        node_line = '**Node.js 26.10.0** and **npm 11.19.1**'
        instructions = (
            'The dev server runs the booking API and stores bookings in SQLite. '
            'Restart it with `BOOKING_DB=:memory: npm run dev` in a POSIX shell '
            '(or `$env:BOOKING_DB = ":memory:"; npm run dev` in PowerShell) to start with a fresh booking slot.'
        )
    return f'''# {entry.title}

{entry.description}

Open a terminal in this folder with {node_line}:

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. {instructions}

To verify the production build, stop the dev server and run:

```sh
npm run lint
npm run build
npx playwright install chromium
npm test
```

The tests start their own preview server. {checks}

[Original rebuild prompt]({entry.prompt}) · [Scroll / Studies on GitHub]({REPOSITORY})
'''


def package_entry(entry, output, offline):
    with TemporaryDirectory(prefix=f'gallery-{entry.slug}-') as directory:
        project = Path(directory) / entry.slug
        prompt = ROOT / entry.path / 'website-prompt.md'
        extract(prompt, project)
        shutil.copyfile(prompt, output / entry.prompt_text)
        image = ROOT / entry.path / 'preview.png' if entry.group == 'motion' else project / 'reference' / SIZES[0]
        shutil.copyfile(image, output / entry.preview)
        (project / 'README.md').write_text(quickstart(entry), encoding='utf-8')
        shutil.copyfile(ROOT / 'LICENSE', project / 'LICENSE')
        with ZipFile(output / entry.download, 'w', compression=ZIP_DEFLATED) as archive:
            for file in sorted(project.rglob('*')):
                if file.is_file():
                    archive.write(file, file.relative_to(project.parent).as_posix())

        if entry.live:
            install_deps(project, offline)
            # Each demo is served below its own path, including on a GitHub project site.
            run(project, 'npm', 'run', 'build', '--', '--base=./')
            shutil.copytree(project / 'dist', output / entry.path)


def card(entry):
    title = escape(entry.title)
    lead = entry.demo if entry.live else '#run-full-stack'
    action = 'Try live' if entry.live else 'Run locally'
    badges = ' '.join(f'<span class="badge">{escape(tag)}</span>' for tag in entry.tags)
    tags_attr = '|'.join(entry.tags)
    return f'''<li class="card" data-group="{entry.group}" data-label="{escape(entry.label)}" data-tags="{escape(tags_attr)}">
  <a class="cover" href="{lead}" aria-label="{action}: {title}">
    <img src="{entry.preview}" alt="" width="1440" height="900" loading="lazy" decoding="async">
  </a>
  <div class="card-body">
    <p class="eyebrow">{escape(entry.label)}{f' {badges}' if badges else ''}</p>
    <h3>{title}</h3>
    <p class="description">{escape(entry.description)}</p>
    <div class="actions">
      <a class="launch" href="{lead}" aria-label="{action}: {title}">{action} <span aria-hidden="true">↗</span></a>
      <a href="{entry.download}" download aria-label="Download source: {title}">Download source</a>
      <button class="copy-prompt" type="button" aria-label="Copy prompt: {title}" hidden>Copy prompt</button>
      <a class="prompt-text" href="{entry.prompt_text}" aria-label="Open prompt: {title}">Open prompt</a>
    </div>
    <p class="copy-status" role="status"></p>
  </div>
</li>'''


def option(group, label):
    return f'<option value="{group}:{escape(label)}">{escape(label)}</option>'


def render(entries, output):
    stories = [entry for entry in entries if entry.group == 'story']
    portfolios = [entry for entry in entries if entry.group == 'portfolio']
    motion = [entry for entry in entries if entry.group == 'motion']
    categories = list(dict.fromkeys(entry.label for entry in stories))
    features = list(dict.fromkeys(tag for entry in entries for tag in entry.tags))
    featured = next(entry for entry in stories if entry.slug == 'cut-on-the-bias')
    full_stack = next(entry for entry in portfolios if not entry.live)
    markers = {
        'STORY_COUNT': str(len(stories)),
        'PORTFOLIO_COUNT': str(len(portfolios)),
        'MOTION_COUNT': str(len(motion)),
        'ENTRY_COUNT': str(len(entries)),
        'STORY_OPTIONS': '\n'.join(option('story', label) for label in categories),
        'PORTFOLIO_OPTIONS': '\n'.join(option('portfolio', entry.label) for entry in portfolios),
        'FEATURE_OPTIONS': '\n'.join(f'<option value="{escape(tag)}">{escape(tag)}</option>' for tag in features),
        'STORY_CARDS': '\n'.join(map(card, stories)),
        'PORTFOLIO_CARDS': '\n'.join(map(card, portfolios)),
        'MOTION_OPTIONS': '\n'.join(option('motion', entry.label) for entry in motion),
        'MOTION_CARDS': '\n'.join(map(card, motion)),
        'FEATURE_PATH': featured.demo,
        'FEATURE_IMAGE': featured.preview,
        'FULL_STACK_ZIP': full_stack.download,
        'REPOSITORY': REPOSITORY,
    }
    document = (TEMPLATE / 'index.html').read_text(encoding='utf-8')
    for name, value in markers.items():
        document = document.replace(f'{{{{{name}}}}}', value)
    (output / 'index.html').write_text(document, encoding='utf-8')
    for name in ('gallery.css', 'gallery.js'):
        shutil.copyfile(TEMPLATE / name, output / name)
    shutil.copyfile(ROOT / '.github' / 'scroll-studies.svg', output / 'logo.svg')
    (output / '.nojekyll').touch()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=Path('dist/scroll-studies'), help='new or empty output directory')
    parser.add_argument('--jobs', type=int, default=2)
    parser.add_argument('--offline', action='store_true', help='build with a populated npm cache')
    args = parser.parse_args()
    if args.jobs < 1:
        parser.error('--jobs must be at least 1')
    output = args.output.resolve()
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        parser.error(f'Output directory must be empty: {output}')

    entries = catalog()
    with TemporaryDirectory(prefix='scroll-studies-gallery-') as directory:
        staging = Path(directory) / 'gallery'
        (staging / 'previews').mkdir(parents=True)
        (staging / 'downloads').mkdir()
        (staging / 'prompts').mkdir()
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            builds = {pool.submit(package_entry, entry, staging, args.offline): entry for entry in entries}
            for build in as_completed(builds):
                entry = builds[build]
                try:
                    build.result()
                except (ValueError, OSError, RuntimeError) as error:
                    raise SystemExit(f'{entry.path}: {error}') from error
                print(f'{entry.path}: {"demo and ZIP" if entry.live else "ZIP and local quickstart"}', flush=True)
        render(entries, staging)
        shutil.copytree(staging, output, dirs_exist_ok=True)
    print(f'Gallery ready at {output}: {sum(entry.live for entry in entries)} live demos and {len(entries)} source ZIPs')


if __name__ == '__main__':
    main()
