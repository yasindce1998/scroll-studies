#!/usr/bin/env python3
"""Recreate one Scroll / Studies site from its Markdown prompt in an empty directory."""

import argparse
import base64
import hashlib
from pathlib import Path, PurePosixPath
import re
from textwrap import wrap


BLOCK = re.compile(r"^## File: `([^`\n]+)`\nSHA-256: `([0-9a-f]{64})`\n\n(`{3,})([\w-]+)\n(.*?)^\3$", re.M | re.S)
FORMATS = {'.html': 'html', '.json': 'json', '.md': 'markdown', '.mjs': 'javascript',
           '.tsx': 'tsx', '.ts': 'typescript', '.css': 'css'}
BINARY = {'.png', '.jpg', '.glb', '.woff', '.woff2'}


def block(path: str, data: bytes) -> str:
    """Serialize a file in the same format that extract() verifies."""
    checksum = hashlib.sha256(data).hexdigest()
    suffix = Path(path).suffix
    if suffix in BINARY:
        encoding = 'base64'
        body = '\n'.join(wrap(base64.b64encode(data).decode('ascii'), 76)) + '\n'
    else:
        encoding = FORMATS.get(suffix, 'text')
        body = data.decode('utf-8')
        if not body.endswith('\n'):
            raise ValueError(f'Add a final newline to {path} before packaging')
    fence = '`' * max(3, 1 + max((len(run) for run in re.findall(r'`+', body)), default=0))
    return f'## File: `{path}`\nSHA-256: `{checksum}`\n\n{fence}{encoding}\n{body}{fence}\n'


def extract(prompt: Path, destination: Path) -> int:
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError(f"Build destination must be empty: {destination}")
    document = prompt.read_text(encoding="utf-8")
    matches = list(BLOCK.finditer(document))
    if not matches or len(matches) != len(re.findall(r"^## File: ", document, re.M)):
        raise ValueError("Missing or malformed file block")
    files: dict[PurePosixPath, bytes] = {}
    for match in matches:
        name, digest, _, encoding, body = match.groups()
        path = PurePosixPath(name)
        if not path.parts or path.is_absolute() or ".." in path.parts or "\\" in name or path in files:
            raise ValueError(f"Invalid or duplicate path: {name}")
        content = base64.b64decode(body.replace("\n", ""), validate=True) if encoding == "base64" else body.encode("utf-8")
        if hashlib.sha256(content).hexdigest() != digest:
            raise ValueError(f"Checksum mismatch: {name}")
        files[path] = content
    for path, content in files.items():
        target = destination.joinpath(*path.parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
    return len(files)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        count = extract(args.prompt, args.destination)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(f"Extracted {count} verified files into {args.destination}")
