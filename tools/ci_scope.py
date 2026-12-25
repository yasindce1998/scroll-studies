#!/usr/bin/env python3
"""Determine which collections/projects CI needs to test for a pull request."""

import argparse
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
STORY_CATEGORIES = {
    'fashion-textiles', 'architecture-interiors', 'food-drink', 'music-sound',
    'print-typography', 'photography-film', 'nature-ecosystems', 'sports-movement',
    'craft-materials', 'cities-infrastructure', 'history-archaeology', 'data-journalism',
}
SHARED_ALL = ('.github/', 'tools/', 'source/model.py', 'source/art.py', 'source/assets/')
DOC_ONLY = ('.gitattributes', 'README.md', 'CONTRIBUTING.md', 'LICENSE', 'portfolios/README.md')


def changed_files(base: str, head: str) -> list[str]:
    result = subprocess.run(
        ['git', 'diff', '--name-only', f'{base}...{head}'],
        cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True,
    )
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


def scope(paths: list[str]) -> dict[str, object]:
    """Return selection flags for stories, portfolios, motion, and gallery."""
    all_stories = False
    all_portfolios = False
    all_motion = False
    run_gallery = False
    story_categories: set[str] = set()
    story_slugs: set[str] = set()
    portfolio_slugs: set[str] = set()
    motion_slugs: set[str] = set()

    for path in paths:
        if path in DOC_ONLY or path.endswith('.md') and not path.endswith('website-prompt.md'):
            continue
        if path.startswith(SHARED_ALL):
            return {
                'all_stories': True, 'all_portfolios': True, 'all_motion': True, 'run_gallery': True,
                'story_categories': [], 'story_slugs': [], 'portfolio_slugs': [], 'motion_slugs': [],
            }
        if path.startswith('source/gallery/'):
            run_gallery = True
            continue
        if path.startswith('source/web/'):
            if path == 'source/web/gallery-smoke.mjs':
                run_gallery = True
            else:
                all_stories = True
                run_gallery = True
            continue
        if path.startswith('source/editions/'):
            stem = Path(path).stem.replace('_', '-')
            if stem in STORY_CATEGORIES:
                story_categories.add(stem)
                run_gallery = True
            else:
                all_stories = True
                run_gallery = True
            continue
        if path.startswith('source/portfolios/'):
            parts = Path(path).parts
            if len(parts) >= 4 and parts[2] == 'roles':
                portfolio_slugs.add(Path(parts[3]).stem)
                run_gallery = True
            elif len(parts) >= 4 and parts[2] == 'tests' and parts[3] == 'full-stack-api.spec.mjs':
                portfolio_slugs.add('full-stack')
            elif len(parts) >= 4 and parts[2] == 'tests' and parts[3] != 'portfolio.spec.mjs':
                portfolio_slugs.add(Path(parts[3]).stem)
            elif len(parts) >= 3 and parts[2] == 'server.mjs':
                portfolio_slugs.add('full-stack')
            else:
                all_portfolios = True
                run_gallery = True
            continue
        parts = Path(path).parts
        if len(parts) >= 3 and parts[0] == 'stories':
            if (ROOT / 'stories' / parts[1] / parts[2]).is_dir():
                story_slugs.add(parts[2])
            else:
                all_stories = True
            run_gallery = True
            continue
        if len(parts) >= 2 and parts[0] == 'portfolios':
            if (ROOT / 'portfolios' / parts[1]).is_dir():
                portfolio_slugs.add(parts[1])
            else:
                all_portfolios = True
            run_gallery = True
            continue
        if len(parts) >= 2 and parts[0] == 'motion':
            if parts[1] == 'catalog.json' or not (ROOT / 'motion' / parts[1]).is_dir():
                all_motion = True
            else:
                motion_slugs.add(parts[1])
            run_gallery = True
            continue
        return {
            'all_stories': True, 'all_portfolios': True, 'all_motion': True, 'run_gallery': True,
            'story_categories': [], 'story_slugs': [], 'portfolio_slugs': [], 'motion_slugs': [],
        }

    return {
        'all_stories': all_stories,
        'all_portfolios': all_portfolios,
        'all_motion': all_motion,
        'run_gallery': run_gallery,
        'story_categories': sorted(story_categories),
        'story_slugs': sorted(story_slugs),
        'portfolio_slugs': sorted(portfolio_slugs),
        'motion_slugs': sorted(motion_slugs),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default=os.environ.get('BASE_SHA', ''))
    parser.add_argument('--head', default=os.environ.get('HEAD_SHA', 'HEAD'))
    parser.add_argument('--full', action='store_true', help='force running all collections')
    parser.add_argument('--github-output', type=Path, help='append outputs to GITHUB_OUTPUT file')
    args = parser.parse_args()

    if args.full or not args.base:
        result = {
            'all_stories': True, 'all_portfolios': True, 'all_motion': True, 'run_gallery': True,
            'story_categories': [], 'story_slugs': [], 'portfolio_slugs': [], 'motion_slugs': [],
        }
    else:
        try:
            result = scope(changed_files(args.base, args.head))
        except subprocess.CalledProcessError:
            result = {
                'all_stories': True, 'all_portfolios': True, 'all_motion': True, 'run_gallery': True,
                'story_categories': [], 'story_slugs': [], 'portfolio_slugs': [], 'motion_slugs': [],
            }

    all_stories = bool(result['all_stories'])
    story_categories = [] if all_stories else result['story_categories']
    story_slugs = [] if all_stories else result['story_slugs']
    run_stories = all_stories or bool(story_categories or story_slugs)

    run_portfolios = bool(result['all_portfolios'] or result['portfolio_slugs'])
    portfolio_args = '' if result['all_portfolios'] else ' '.join(result['portfolio_slugs'])
    run_motion = bool(result['all_motion'] or result['motion_slugs'])
    motion_args = '' if result['all_motion'] else ' '.join(result['motion_slugs'])

    outputs = {
        'run_stories': str(run_stories).lower(),
        'all_stories': str(all_stories).lower(),
        'story_categories': ' '.join(story_categories),
        'story_slug_args': ' '.join(f'--site {slug}' for slug in story_slugs),
        'run_portfolios': str(run_portfolios).lower(),
        'portfolio_args': portfolio_args,
        'run_motion': str(run_motion).lower(),
        'motion_args': motion_args,
        'run_gallery': str(bool(result['run_gallery'])).lower(),
    }
    if args.github_output:
        with args.github_output.open('a', encoding='utf-8') as handle:
            for key, value in outputs.items():
                handle.write(f'{key}={value}\n')
    print(json.dumps(outputs, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
