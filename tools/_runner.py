"""Shared subprocess, port, and lockfile-cached npm helpers for collection tools."""

import atexit
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
from tempfile import TemporaryDirectory
import threading

_CACHE_LOCK = threading.Lock()
_KEY_LOCKS: dict[str, threading.Lock] = {}
_EPHEMERAL_CACHE: TemporaryDirectory | None = None


def run(directory: Path, *command: str, **overrides: str | int | None) -> str:
    environment = dict(os.environ)
    for key, value in overrides.items():
        if value is not None:
            environment[key] = str(value)
    result = subprocess.run(command, cwd=directory, env=environment, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, check=False)
    if result.returncode:
        raise RuntimeError(f'{directory.name}: {" ".join(command)} failed\n{result.stdout}')
    return result.stdout


def free_port() -> int:
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        return listener.getsockname()[1]


def _cache_root() -> Path:
    configured = os.environ.get('SCROLL_STUDIES_NM_CACHE')
    if configured:
        path = Path(configured)
        path.mkdir(parents=True, exist_ok=True)
        return path
    global _EPHEMERAL_CACHE
    with _CACHE_LOCK:
        if _EPHEMERAL_CACHE is None:
            _EPHEMERAL_CACHE = TemporaryDirectory(prefix='scroll-studies-nm-')
            atexit.register(_EPHEMERAL_CACHE.cleanup)
        return Path(_EPHEMERAL_CACHE.name)


def _deps_key(lockfile: Path) -> str:
    data = json.loads(lockfile.read_text(encoding='utf-8'))
    packages = data.get('packages', {})
    root = packages.get('', {})
    payload = {
        'dependencies': root.get('dependencies', {}),
        'devDependencies': root.get('devDependencies', {}),
        'optionalDependencies': root.get('optionalDependencies', {}),
        'packages': {name: meta for name, meta in packages.items() if name != ''},
    }
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode('utf-8')).hexdigest()[:16]


def _clone_tree(source: Path, destination: Path) -> None:
    def link_or_copy(src: str, dst: str) -> None:
        try:
            os.link(src, dst)
        except OSError:
            shutil.copy2(src, dst)

    shutil.copytree(source, destination, symlinks=True, copy_function=link_or_copy)


def install_deps(project: Path, offline: bool = False) -> None:
    """Install dependencies, reusing a cached node_modules per resolved lockfile graph."""
    lockfile = project / 'package-lock.json'
    pkg = project / 'package.json'
    if not lockfile.is_file() or not pkg.is_file():
        run(project, 'npm', 'ci', '--no-audit', '--no-fund', *(['--offline'] if offline else []))
        return
    key = _deps_key(lockfile)
    with _CACHE_LOCK:
        key_lock = _KEY_LOCKS.setdefault(key, threading.Lock())
    entry = _cache_root() / key
    cached = entry / 'node_modules'
    with key_lock:
        if not (entry / '.ready').is_file():
            if entry.exists():
                shutil.rmtree(entry)
            entry.mkdir(parents=True)
            shutil.copyfile(pkg, entry / 'package.json')
            shutil.copyfile(lockfile, entry / 'package-lock.json')
            run(entry, 'npm', 'ci', '--no-audit', '--no-fund', *(['--offline'] if offline else []))
            (entry / '.ready').touch()
    target = project / 'node_modules'
    if target.exists():
        shutil.rmtree(target)
    _clone_tree(cached, target)


def build(project: Path, offline: bool = False) -> None:
    install_deps(project, offline)
    run(project, 'npm', 'run', 'lint')
    run(project, 'npm', 'run', 'build')
