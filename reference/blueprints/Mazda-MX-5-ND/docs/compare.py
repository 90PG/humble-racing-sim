"""Refresh the offline viewer. Pass a workdir and optionally the old and pre-pocket assemblies."""
import base64
import gzip
import json
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
page = root/'checks'/'model-compare.html'
work = Path(sys.argv[1])
previous = page.read_text()


def read(path):
    return json.loads(path.read_text())


def pack(data):
    """Flatten triangles to non-indexed geometry. Keep facet normals discontinuous."""
    return {name:[v for tri in faces for point in tri for v in point] for name,faces in data.items()}


def body(data):
    return pack({name:faces for name,faces in data.items() if not name.startswith('wheel') and name!='rim'})


pattern = r'(<script id="assemblies" type="application/octet-stream">)([^<]*)(</script>)'
prior = json.loads(gzip.decompress(base64.b64decode(re.search(pattern,previous).group(2))))
if len(sys.argv)>2:
    old = read(Path(sys.argv[2]))
    records = {'old':body(old),'old-rim':pack({'rim':old['rim']})}
else:
    records = {key:prior[key] for key in ('old','old-rim')}
assert sum(map(len,records['old'].values()))==510*9
# Keep the previous ND3 SP as well, so the rear pocket can be compared
# without also changing the headlamps, wheels or ride height.
records['before'] = body(read(Path(sys.argv[3]))) if len(sys.argv)>3 else prior['before']
records['lift'] = {'old':0,'before':0}
for id in ('nd','nd220','nd115','nd120','nd215','nd315','nd320','nd12r'):
    data = read(work/'game'/(id+'.json'))
    wheel = '16' if id.endswith('15') else '17'
    records[wheel] = pack({name:faces for name,faces in data.items() if name.startswith('wheel')})
    records[id+'-rim'] = pack({'rim':data['rim']})
    panels = body(data)
    assert all(points and len(points)%9==0 for points in panels.values())
    ref = records.setdefault('late' if id in ('nd','nd315','nd320','nd12r') else 'early',panels)
    shift = round(panels['paint'][1]-ref['paint'][1])
    for name,coords in panels.items():
        assert len(coords)==len(ref[name])
        assert all(abs(val-ref[name][i]-(shift if i%3==1 else 0))<.002 for i,val in enumerate(coords))
    records['lift'][id] = shift/1000
assert records['before']['glass']==body(read(work/'game'/'nd320.json'))['glass']
records['normals'] = pack({'glass':read(work/'game'/'nd-glass-normals.json')})['glass']
encoded = base64.b64encode(gzip.compress(json.dumps(records,separators=(',',':')).encode(),mtime=0)).decode()
page.write_text(re.sub(pattern,lambda m:m[1]+encoded+m[3],previous))
