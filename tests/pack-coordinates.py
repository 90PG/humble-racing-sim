"""Regression check for cumulative coordinate drift in RCPK v1 and v2."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from pack_codec import decode_pack, encode_pack


def check(block):
    roads, buildings = [], []
    for i in range(500):
        x, z = 166233.8 + i * 6.4, -24530.1 - i * 3.2
        roads.append([i+1, 0, 6.8, 0, 2, 1, 2, [x, z, 0, i+1, x+6.4, z-3.2, 0, i+2]])
        buildings.append([x, z, 4, 7, 3, 0])
    result = decode_pack(encode_pack(dict(roads=roads, buildings=buildings), block=block))
    for row in result['roads']:
        points = roads[row[0]-1][7]
        assert row[7] == list(map(round, points)), (block, row)
    assert sorted(b[:2] for b in result['buildings']) == sorted([round(x), round(z)] for x, z, *_ in buildings)
    assert len(result['roads']) == len(roads)


for size in (0, 800):
    check(size)
print('RCPK v1/v2 road and building coordinates OK')
