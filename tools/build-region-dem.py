"""Offline terrain companions for split Japanese packs. Run with .map-cache/venv/bin/python."""
import base64
import gzip
import importlib.util
import json
from pathlib import Path
import numpy as np
import pack_codec

ROOT = Path(__file__).resolve().parents[1]
MAPS = ROOT / 'maps'


def save(region, grid, raw, source):
    assert len(raw) == grid[3] * grid[4] * 2
    data = dict(id=region, source=source, elevGrid=grid, elevData=base64.b64encode(raw).decode())
    encoded = pack_codec.encode_pack(data)
    path = MAPS / f'jp-dem-{region}.gz'
    path.write_bytes(gzip.compress(encoded, mtime=0))
    print(path.name, grid, path.stat().st_size)


def osaka():
    with gzip.open(MAPS / 'jp-osaka.gz') as f:
        header = f.read(12)
        assert header[:4] == b'RCPK'
        meta = json.loads(f.read(int.from_bytes(header[8:], 'little')))
        raw = f.read(2 * int.from_bytes(f.read(4), 'little'))
    save('osaka', meta['elevGrid'], raw, 'jp-osaka.gz')


def tokyo():
    spec = importlib.util.spec_from_file_location('dense', ROOT / 'tools/japan-terrain-dense.py')
    dense = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(dense)

    def cached(tx, ty):
        name = f'z12-{tx}-{ty}'
        path = dense.NPY / (name + '.npy')
        if path.exists():
            return np.load(path)
        if (dense.CACHE / (name + '.404')).exists():
            return None
        raise FileNotFoundError(name)

    grid = [155000, 62000, 40, 1751, 1251, 0, 10]
    x, z, step, cols, rows, _, scale = grid
    # Limit small-hole repair to one cell so waterfront elevations do not spread across Tokyo Bay.
    h = dense.gsi_ground(x, z, cols, rows, step, reader=cached, fill_steps=1)
    assert np.isfinite(h).all() and abs(h).max() * scale < 32767 and h.max() > 100
    save('tokyo', grid, np.rint(h * scale).astype('<i2').tobytes(), 'GSI dem z12')


if __name__ == '__main__':
    osaka()
    tokyo()
