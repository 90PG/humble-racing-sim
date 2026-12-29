#!/usr/bin/env python3
"""Combine game map data from existing web builds into a new read-only source.

Run from the project root. On APFS, use copy-on-write clones so the terrain
does not need another multi-GB allocation. No scripts, databases or saves.
"""
import argparse
import ctypes
import errno
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

ASSET = re.compile(r"(?:(?:dem8|profiles|nav|corr/tiles)/)?[\w-]+\.gz(?:\.part\d+)?", re.ASCII)
LIMIT = 26 * 1024 * 1024


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def copy_asset(source, target):
    if sys.platform == "darwin":
        clone = ctypes.CDLL(None, use_errno=True).clonefile
        clone.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint]
        if clone(os.fsencode(source.resolve()), os.fsencode(target), 0) == 0:
            return "cloned"
        error = ctypes.get_errno()
        if error not in {errno.ENOTSUP, errno.EXDEV, errno.ENOSYS, errno.EINVAL}:
            raise OSError(error, os.strerror(error), str(source))
    shutil.copyfile(source, target)
    return "copied"


def build(destination, stages):
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("Choose a new output folder")
    roots = [path / "data" for path in stages]
    done = {}
    stats = dict(cloned=0, copied=0, bytes=0)

    def add(name, size, sha, sources):
        if name in done and done[name] != sha:
            name = f"map-alternative-{sha}.gz"
        if done.get(name) == sha:
            return
        for source in sources:
            if not source.is_file():
                continue
            length = source.stat().st_size
            if (size and size != length) or length > LIMIT or digest(source) != sha:
                continue
            target = temp / name
            target.parent.mkdir(parents=True, exist_ok=True)
            stats[copy_asset(source, target)] += 1
            if digest(target) != sha:
                raise OSError("Map changed during copy: " + name)
            done[name] = sha
            stats["bytes"] += length
            return
        raise FileNotFoundError("Missing or incompatible map data: " + name)

    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as work:
        temp = Path(work) / "pack"
        for root in roots:
            index = root / "local-map-index.gz"
            with gzip.open(index) as stream:
                manifest = json.loads(stream.read(12 * 1024 * 1024))
            if manifest.get("version") != 1 or not manifest.get("files"):
                raise ValueError("Invalid map index")
            h = digest(index)
            add(f"local-map-index-{h}.gz", index.stat().st_size, h, [index])
            for name, (length, sha) in manifest["files"].items():
                if (not ASSET.fullmatch(name) or not re.fullmatch("[a-f0-9]{64}", sha)
                        or not isinstance(length, int) or not 0 <= length <= LIMIT):
                    raise ValueError("Invalid map entry")
                # Prefer the permanent local sources over a staging directory.
                add(name, length, sha, [
                    Path("maps") / name.replace("dem8/", "nz-dem8/"),
                    Path(".zcode-site/stage-wellington/data") / name,
                    root / name, *(other / name for other in roots if other != root),
                ])
        temp.rename(destination)
    return dict(files=len(done), **stats)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("stages", nargs="+", type=Path)
    args = parser.parse_args()
    print(json.dumps(build(args.destination, args.stages)))
