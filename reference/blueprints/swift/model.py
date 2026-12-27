"""Build the two Japanese five-door Swifts in separate, calibrated Blender scenes.

Run via tools/blender-bg.py, passing an independent output directory after --.
No project files or approved snapshots are written by this script.
"""
import json
from pathlib import Path
import sys
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from blender_shell import js_array, scene_for
from body import BASE, BROW, C_SIDE, INLAYS, build

# Crop origin of the centreline / road, pixels per m. The left-facing side
# view and plan share the midpoint between the two axles, not the body centre.
CALIBRATION = json.loads((HERE/'calibration.json').read_text())
VIEWS = {name:(*view['origin'],1000*view['px']/view['mm'])
         for name,view in CALIBRATION['views'].items()}


def to_game(v):
    return tuple(round(c*1000,3) for c in (v.co.x,v.co.z,-v.co.y))


def game_shape(m, mesh, signals):
    # The game uses the imported mesh for all shown panels. The small
    # profile arrays supply camera, bounds and glazing checks.
    def profile(points):
        return [[round(z/1000,6),round(y/1000,6)] for x,y,z in points]
    # The rollover contacts need both ends of the roof. Keep the back
    # width and height at the same C-pillar stations as the painted shell.
    def station(height,width,front,back):
        x,y,z = back
        return [round(v/1000,6) for v in (height,width,z,front[2],x,y)]
    cabin = [station(BASE[0][1],max(x for x,_,_ in BASE),BASE[0],C_SIDE[-1]),
             station(1510,BROW[2][0],BROW[0],BROW[-1])]
    model = dict(body=[[m.tail/1000,.48,.554],[-1.195,.845,.967],
                       [1.195,.845,.834],[m.nose/1000,.42,.486]],
                 sill=m.sill/1000,archLiners=True,
                 cabin=cabin,
                 windscreen=[1.001,.718,1.1,1.51,.565,.479],
                 roofline=profile(m.roofline),sideGlass=profile(m.side_glass),**signals)
    xyz = [c for v in mesh.vertices for c in to_game(v)]
    parts = {}
    for face in mesh.polygons:
        name = mesh.materials[face.material_index].name
        parts.setdefault(name,[]).extend(face.vertices)
    assert len(mesh.polygons) <= 1500
    assert max(abs(xyz[i*3]) for i in parts['paint']) == 845
    # Catalogue height excludes the flexible aerial.
    assert max(xyz[1::3]) == 1715
    assert (max(xyz[i*3+1] for i in parts['roof']),min(xyz[2::3]),max(xyz[2::3])) == (1510,m.tail,m.nose)
    assert m.nose-m.tail == round(m.spec['bodyLength']*1000)
    assert m.spec['wheelbase'] == 2.39
    print(m.code,len(mesh.polygons),{name:len(ids)//3 for name,ids in parts.items()})
    entries = [key+':'+json.dumps(v,separators=(',',':')) for key,v in model.items()]
    groups = ['xyz:'+js_array(xyz,15)]+[key+':'+js_array(ids,24) for key,ids in parts.items()]
    return ('// Suzuki Swift '+m.code+' · reference/blueprints/swift/model.py · mm\n'
            'export default {\n  '+',\n  '.join(entries)+',\n  mesh:{\n    '+
            ',\n    '.join(groups).replace('\n  ','\n    ')+'\n  }\n};\n')


def export(sport, out):
    m = build(sport)
    calibration = SimpleNamespace(code=m.code,images=VIEWS,views='MZ/EZ • shared 5-door shell')
    scene,refs = scene_for(calibration,m.folder)
    mesh = bpy.data.meshes.new(m.code+' • panels')
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in m.vertices],[],m.faces)
    mesh.update()
    paint = int(next(c['paint'] for c in CALIBRATION['models'] if c['code']==m.code)[1:],16)
    colors = dict(stop=0x86131d,paint=paint,roof=paint,frame=paint,housing=paint,wing=paint,
                  trim=0x212832,glass=0x34495b,head=0xffffff,tail=0xe32032,grille=0x0b1016,
                  mirror=0x667785,metal=0x939ea5,fog=0xf2f5f8,chrome=0xedf1f5,
                  grilleSide=0x3c3c42,accent=0x20252b)
    for tag in dict.fromkeys(m.groups):
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(((colors[tag]>>n)&255)/255)**2.2 for n in (16,8,0)]+[1]
        mesh.materials.append(mat)
    for poly,tag in zip(mesh.polygons,m.groups,strict=True):
        poly.material_index = mesh.materials.find(tag)
        poly.use_smooth = tag=='glass'

    bm = bmesh.new()
    bm.from_mesh(mesh)
    def tag(f):
        return mesh.materials[f.material_index].name
    def sample(f):
        return tag(f),[to_game(v) for v in f.verts]
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if tag(f) not in INLAYS])
    bm.normal_update()
    for e in bm.edges:
        if any(tag(f) not in INLAYS for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('seam',[to_game(v) for v in e.verts])
    for f in bm.faces:
        assert f.calc_area() >= 1e-7, ('degenerate',sample(f))
        if tag(f) in INLAYS and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        if tag(f) in ('head','tail','mirror','fog'):
            assert f.normal.y*(-1 if tag(f) in ('head','fog') else 1)>0, ('reversed',sample(f))
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i < j:
            f,g = bm.faces[i],bm.faces[j]
            assert not set(f.verts).isdisjoint(g.verts), ('intersection',sample(f),sample(g))
    # Actual outer lens depth at the beam and turn signal positions. A
    # bounding-box centre sits behind the swept outer part of these lenses.
    signals = {}
    for key,x,h,end in [('headCenter',.596,.686,1),('frontIndicator',.679,.649,1),
                        ('rearIndicator',.691,.905,-1)]:
        point,_,index,_ = tree.ray_cast(Vector((x,-end*3,h)),Vector((0,end,0)))
        assert tag(bm.faces[index]) == ('head' if end==1 else 'tail')
        signals[key] = [x,h,round(-point.y,6)]
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    module = game_shape(m,mesh,signals)
    obj = bpy.data.objects.new('Suzuki Swift '+('Sport' if sport else '1.5 XS')+' • '+m.code,mesh)
    scene.collection.objects.link(obj)
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2390
    obj['track_mm'] = [round(t*1000) for t in m.spec['axleTracks']]
    obj['reference'] = 'Archweb MZ/EZ 5-door, Suzuki Japan and Goo-net launch photos'
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.75)
            view.region_3d.view_distance = 5.6
            view.region_3d.view_rotation = Vector((7,-9,3)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for pic in refs.objects:
        pic.data.filepath = '//../'+pic.name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(m.code+'.blend')))
    (out/(m.code.lower()+'-mesh.mjs')).write_text(module)


if __name__ == '__main__':
    directory = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    directory.mkdir(parents=True,exist_ok=True)
    for is_sport in [False,True]:
        export(is_sport,directory)
    print(directory)
