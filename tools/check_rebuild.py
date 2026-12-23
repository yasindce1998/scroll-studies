#!/usr/bin/env python3
"""Round-trip check: extract every published prompt with rebuild.py and compare it with its companion files."""

from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from rebuild import extract

ROOT = Path(__file__).resolve().parent.parent
REQUIRED = ('package.json', 'package-lock.json')


def check(prompt: Path) -> str:
    with TemporaryDirectory(prefix='check-rebuild-') as temp:
        destination = Path(temp) / 'site'
        count = extract(prompt, destination)  # Raises ValueError on malformed blocks or checksum mismatches.
        extracted = sorted(path.relative_to(destination).as_posix() for path in destination.rglob('*') if path.is_file())
        if len(extracted) != count:
            raise ValueError(f'extracted {len(extracted)} files but the prompt declares {count}')
        missing = [name for name in REQUIRED if name not in extracted]
        if missing:
            raise ValueError(f'missing from extraction: {", ".join(missing)}')
        companion = prompt.parent / 'package-lock.json'
        if not companion.is_file():
            raise ValueError(f'no package-lock.json beside {prompt.name}')
        if (destination / 'package-lock.json').read_bytes() != companion.read_bytes():
            raise ValueError('package-lock.json differs from the lockfile beside the prompt')
    return f'{count} files, checksums and lockfile match'


def main() -> int:
    prompts = sorted([*ROOT.glob('stories/*/*/website-prompt.md'), *ROOT.glob('portfolios/*/website-prompt.md'),
                      *ROOT.glob('motion/*/website-prompt.md')])
    if not prompts:
        print('No website-prompt.md files found', file=sys.stderr)
        return 1
    failures = 0
    for prompt in prompts:
        name = prompt.parent.relative_to(ROOT).as_posix()
        try:
            print(f'ok   {name}: {check(prompt)}')
        except (ValueError, OSError) as error:
            failures += 1
            print(f'FAIL {name}: {error}')
    print(f'{len(prompts) - failures}/{len(prompts)} prompts round-trip cleanly')
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
