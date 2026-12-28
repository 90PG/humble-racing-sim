"""Blender source for the two five-door Swift Sports.

Use tools/blender-bg.py with an independent output directory after --.
Review the calibrated scenes and projections, then add --export to write game files.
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
sys.path[:0] = [str(HERE),str(HERE.parent)]
from blender_shell import js_array, scene_for
from body import INLAYS
from sport import Sport


def game_xyz(v):
    return tuple(round(c*1000,3) for c in (v.co.x,v.co.z,-v.co.y))


def parameters(m):
    s = m.section
    def profile(points):
        return [[z/1000,y/1000] for x,y,z in points]
    width = m.width/1000
    return dict(body=[[m.tail/1000,.46,.55],[-m.axle/1000,width,s.rear[2][1]/1000],
                      [m.axle/1000,width,s.front[2][1]/1000],[m.nose/1000,.397,.544]],
                sill=m.sill/1000,archLiners=True,
                cabin=[[s.base[0][1]/1000,.745,s.pillar[-1][2]/1000,s.base[0][2]/1000,
                        s.pillar[-1][0]/1000,s.pillar[-1][1]/1000],
                       [m.height/1000,s.brow[0][0]/1000,s.brow[-1][2]/1000,s.brow[0][2]/1000,
                        s.brow[-1][0]/1000,s.brow[-1][1]/1000]],
                windscreen=[s.cowl[0][1]/1000,s.cowl[-1][0]/1000,s.cowl[0][2]/1000,
                            m.height/1000,s.header[-1][0]/1000,s.header[0][2]/1000],
                roofline=profile(m.roofline),sideGlass=profile(m.side_glass))


def validate(mesh, m):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def tag(f):
        return mesh.materials[f.material_index].name
    def sample(f):
        return tag(f),[game_xyz(v) for v in f.verts]
    structural = [f for f in bm.faces if tag(f) not in INLAYS]
    bmesh.ops.recalc_face_normals(bm,faces=structural)
    bm.normal_update()
    for f in structural:
        for edge in f.edges:
            assert edge.is_manifold and edge.is_contiguous, ('open seam',sample(f))
    for f in bm.faces:
        if tag(f) in INLAYS and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        assert f.calc_area() >= 1e-7, ('degenerate',sample(f))
        if tag(f) in ('head','tail','mirror','fog'):
            sign = -1 if tag(f) in ('head','fog') else 1
            assert f.normal.y*sign>0, ('reversed',sample(f))
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j:
            a,b = bm.faces[i],bm.faces[j]
            assert not set(a.verts).isdisjoint(b.verts), ('intersection',sample(a),sample(b))
    # Sample the curved lamp surface rather than the centre of its bounding box.
    data = parameters(m)
    for key,(x,h) in zip(['headCenter','frontIndicator','rearIndicator'],m.section.signals):
        end = -1 if key=='rearIndicator' else 1
        point,_,index,_ = tree.ray_cast(Vector((x,-end*3,h)),Vector((0,end,0)))
        assert tag(bm.faces[index]) == ('head' if end==1 else 'tail')
        data[key] = [x,h,round(-point.y,6)]
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    xyz = [v for p in mesh.vertices for v in game_xyz(p)]
    parts = {}
    for poly in mesh.polygons:
        parts.setdefault(mesh.materials[poly.material_index].name,[]).extend(poly.vertices)
    assert len(mesh.polygons)<=1500
    assert max(xyz[3*i+1] for i in parts['roof'])==m.height
    assert max(abs(xyz[3*i]) for i in parts['paint'])==m.width
    assert (min(xyz[2::3]),max(xyz[2::3]))==(m.tail,m.nose)
    assert 2*m.axle==round(1000*m.spec['wheelbase'])
    assert m.nose-m.tail==round(1000*m.spec['bodyLength'])
    print(m.code,len(mesh.polygons),{key:len(ids)//3 for key,ids in parts.items()},flush=True)
    return data,dict(xyz=xyz,**parts)


def model(code, out, export):
    m = Sport(code)
    # The reference images are loaded into a fresh metric scene *before* lofting.
    views = {name:(*v['origin'],1000*v['px']/v['mm']) for name,v in m.calibration['views'].items()}
    scene,refs = scene_for(SimpleNamespace(code=code,images=views,views=m.calibration['source']),m.folder)
    m.build()
    mesh = bpy.data.meshes.new(code+' • folded sections')
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in m.vertices],[],m.faces)
    mesh.update()
    yellow = int(m.vehicle['paint']['options'][0]['hex'][1:],16)
    colours = dict(paint=yellow,frame=yellow,housing=yellow,roof=yellow,wing=yellow,
                   trim=0x212832,grille=0x0b1016,grilleSide=0x3c3c42,accent=0x20252b,
                   glass=0x34495b,mirror=0x667785,head=0xffffff,fog=0xf2f5f8,tail=0xe32032,
                   stop=0x86131d,red=0xe31e32,metal=0x939ea5,chrome=0xedf1f5)
    for name in dict.fromkeys(m.groups):
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = [(((colours[name]>>s)&255)/255)**2.2 for s in (16,8,0)]+[1]
        mesh.materials.append(mat)
    for poly,name in zip(mesh.polygons,m.groups,strict=True):
        poly.material_index = mesh.materials.find(name)
        poly.use_smooth = name=='glass'
    data,panels = validate(mesh,m)
    body = bpy.data.objects.new('Suzuki Swift Sport • '+code,mesh)
    scene.collection.objects.link(body)
    body['triangles'] = len(mesh.polygons)
    body['wheelbase_mm'] = m.axle*2
    body['track_mm'] = [round(t*1000) for t in m.spec['axleTracks']]
    body['reference'] = m.calibration['source']+' • page '+str(m.calibration['page'])
    bpy.context.view_layer.objects.active = body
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
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')))
    (out/(code+'-panels.json')).write_text(json.dumps(panels,separators=(',',':')))
    if export:
        rows = [k+':'+json.dumps(v,separators=(',',':')) for k,v in data.items()]
        indices = [k+':'+js_array(v,15 if k=='xyz' else 24) for k,v in panels.items()]
        source = ('// Swift Sport '+code+' · reference/blueprints/swift/sport_model.py · mm\n'
                  'export default {\n  '+',\n  '.join(rows)+',\n  mesh:{\n    '+
                  ',\n    '.join(indices).replace('\n  ','\n    ')+'\n  }\n};\n')
        (out/(code.lower()+'-mesh.mjs')).write_text(source)


if __name__=='__main__':
    args = sys.argv[sys.argv.index('--')+1:]
    destination = Path(args[0]).resolve()
    destination.mkdir(parents=True,exist_ok=True)
    for code in ('ZC32S','ZC33S'):
        model(code,destination,'--export' in args)
    print(destination)
