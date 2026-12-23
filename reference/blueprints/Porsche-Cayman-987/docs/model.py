"""MY07 Porsche Cayman 2.7. Derive the common 987.1 shell from the S scene.
Run through tools/blender-bg.py with -- <output>. Rebuild 987.blend first if absent.
"""
import json
from pathlib import Path
import sys
from types import SimpleNamespace

import bpy
import bmesh

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent))
from blender_shell import scene_for

source = root.parent/'Porsche-Cayman-S-987'/'docs'/'987.blend'
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/'cayman98727'
out.mkdir(parents=True,exist_ok=True)
views = dict(front=(130.5,174,224/1.801),rear=(130,178,225/1.801),
             side=(286.5,175,302/2.415),top=(286.5,128,547/4.372))
scene,refs = scene_for(SimpleNamespace(code='987.1',views='US • MY07',images=views),root)
with bpy.data.libraries.load(str(source)) as (library,assets):
    assets.objects = [name for name in library.objects if name.startswith('Porsche ')]
obj, = assets.objects
scene.collection.objects.link(obj)
obj.name = 'Porsche Cayman 2.7 • 5MT'
mesh = obj.data
mesh.name = '987.1 • Cayman 2007'
bm = bmesh.new()
bm.from_mesh(mesh)


def point(v):
    return tuple(round(c*1000,3) for c in (v.co.x,v.co.z,-v.co.y))


def kind(f):
    return mesh.materials[f.material_index].name


def outlet(f):
    # The rear valance opening is wider. Keep that and both horizontal
    # grilles, removing only the two chrome tips and their dark centres.
    return kind(f) in ('metal','grille') and all(
        abs(x)<=123 and 285<h<385 and z<-2000 for x,h,z in map(point,f.verts))


tips = [f for f in bm.faces if outlet(f)]
assert len(tips)==16 and sum(kind(f)=='metal' for f in tips)==8
bmesh.ops.delete(bm,geom=tips,context='FACES')
# Broad central trapezoid, set into the bumper with a short polished lip.
# Both layers follow the two bumper facets. Their centrelines meet at X=0.
for tag,depth,outline in [
        ('metal',10,[(0,290),(74,290),(101,363),(89,380),(0,380)]),
        ('grille',14,[(0,302),(64,302),(86,355),(79,368),(0,368)])]:
    vertices = {}
    for side in (-1,1):
        loop = []
        for x,h in outline:
            z = -2150+38.875*x/437-.18*(h-620)-depth
            key = (side*x,-z,h)
            if key not in vertices:
                vertices[key] = bm.verts.new(tuple(t/1000 for t in key))
            loop.append(vertices[key])
        f = bm.faces.new(loop if side<0 else list(reversed(loop)))
        f.material_index = mesh.materials.find(tag)
bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
bm.normal_update()
groups = {}
for f in bm.faces:
    assert f.calc_area()>1e-7
    if outlet(f):
        assert f.normal.y>0
    groups.setdefault(kind(f),[]).append(tuple(map(point,f.verts)))
assert len(bm.faces)<=500 and not any(not v.link_faces for v in bm.verts)
bm.to_mesh(mesh)
bm.free()
mesh.update()
obj['variant'] = 'cayman98727'
obj['track_mm'] = [1490,1534]
obj['triangles'] = len(mesh.polygons)
for name in ('frame','roof','paint','housing'):
    mesh.materials[name].diffuse_color = (.63,.018,.021,1)
print(obj.name,len(mesh.polygons),{k:len(v) for k,v in groups.items()})
bpy.context.view_layer.objects.active = obj
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
for ref in refs.objects:
    path = '//../'+ref.name+'.png'
    ref.data.filepath_raw = path
    for packed in ref.data.packed_files:
        packed.filepath = path
bpy.ops.wm.save_as_mainfile(filepath=str(out/'98727.blend'),relative_remap=False)
(out/'draft.json').write_text(json.dumps(groups))
(out/'views.json').write_text(json.dumps(views))

# Only the replacement groups need new indices. The original 987 mesh
# provides all other panels, vertices, glass normals and window profiles.
base = root.parents[2]/'src/js/simulation/vehicle-dynamics/cayman987-mesh.mjs'
coords = json.loads(base.read_text().split('xyz:')[1].split(']')[0]+']')
points = {tuple(coords[i:i+3]):i//3 for i in range(0,len(coords),3)}
assert len(points)*3==len(coords)


def array(row):
    return '[\n    '+',\n    '.join(','.join(str(int(v)) if int(v)==v else str(v)
        for v in row[i:i+18]) for i in range(0,len(row),18))+'\n  ]'


overrides = []
for tag,tris in groups.items():
    if tag in ('grille','metal'):
        indices = [points.setdefault(p,len(points)) for tri in tris for p in tri]
        overrides.append('  '+tag+':'+array(indices))
    else:
        assert all(p in points for tri in tris for p in tri),tag
more = [v for p in list(points)[len(coords)//3:] for v in p]
assert len(more)==48
(out/'cayman98727-mesh.mjs').write_text(
    '// 987.1 2.7 中置单出尾管，由 reference/blueprints/Porsche-Cayman-987/docs/model.py 导出。\n'
    "import {cayman987Mesh} from './cayman987-mesh.mjs';\n\n"
    'export const cayman98727Mesh={\n  ...cayman987Mesh,\n  xyz:cayman987Mesh.xyz.concat('+
    array(more)+'),\n'+',\n'.join(overrides)+'\n};\n')
