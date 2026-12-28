"""Build the E9x shells from the BMW dimensioned elevations.

From the repository root use python3 tools/blender-bg.py --python-exit-code 1
-P reference/blueprints/BMW-E92-335i/docs/model.py -- OUTPUT [TRIM ...]
Only OUTPUT is written. Review before copying assets to their final locations.
"""
import json
from math import pi
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_ray_tri

sys.path.insert(0,str(Path(__file__).resolve().parent))
from e9x_refs import DIMS, TRIMS, calibrations, directory
from panels import Body

COLOURS = dict(paint='497ead',roof='497ead',wing='497ead',frame='497ead',head='f7fbff',tail='ed192c',stop='86131d',
               mirror='65768c',housing='497ead',grille='0b1016',trim='24282f',
               metal='a6afb9',fog='edf1f5',seat='333942',glass='253345',surround='707885')


def xyz(point):
    x,y,z = point
    return Vector((x,-z,y))


def world(v):
    return xyz(v)/1000


def game(v):
    return tuple(round(value*1000,3) for value in (v.co.x,v.co.z,-v.co.y))


def refs(scene,code):
    collection = bpy.data.collections.new(code+' • BMW orthographic references')
    scene.collection.children.link(collection)
    q = pi/2
    views = {'front':((q,0,0),(0,2.6,0)), 'rear':((q,0,pi),(0,-2.6,0)),
             'side':((q,0,q),(-1.2,0,0)), 'top':((0,0,q),(0,0,-.05))}
    for name,u,v,k in calibrations(code):
        pic = bpy.data.images.load(str(directory(code)/(name+'.png')))
        w,h = pic.size
        item = bpy.data.objects.new(name,None)
        collection.objects.link(item)
        item.empty_display_type = 'IMAGE'
        item.data = pic
        item.rotation_euler,item.location = views[name]
        item.empty_image_offset = (-u/w,v/h-1)
        item.empty_display_size = max(w,h)/(k*1000)
        item.empty_image_depth = 'BACK'
        item.empty_image_side = 'FRONT'
        item.show_empty_image_perspective = False
        item.show_empty_image_only_axis_aligned = True
        item.hide_render = item.hide_select = True
        item.color[3] = .58


def build(code,out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs(scene,code)
    body = Body(code)
    mesh = bpy.data.meshes.new(code+' • indexed body')
    materials = list(COLOURS)
    for name,hexcode in COLOURS.items():
        material = bpy.data.materials.new(name)
        if code=='e92m3' and name=='roof':
            hexcode = '252934'
        elif body.open and name=='seat':
            hexcode = 'c9ab83'
        elif body.open and name=='frame':
            hexcode = '20252b'
        material.diffuse_color = (*[(n/255)**2.2 for n in bytes.fromhex(hexcode)],1)
        mesh.materials.append(material)
    bm = bmesh.new()
    vertices = {}
    host = bm.faces.layers.int.new('skin')
    moving = bm.faces.layers.int.new('rear_module')
    def kind(f):
        return materials[f.material_index]

    for index,(mat,ring,axis) in enumerate(body.faces):
        # Decorative inserts can abut a bend in the skin without welding
        # an unrelated edge or averaging its hard normal.
        verts = []
        for p in ring:
            key = (p,axis)
            if key not in vertices:
                vertices[key] = bm.verts.new(world(p))
            verts.append(vertices[key])
        f = bm.faces.new(verts)
        f.material_index = materials.index(mat)
        f[host] = int(axis is None)
        f[moving] = int(body.open and index in body.module)
        if axis:
            f.normal_update()
            if f.normal.dot(xyz(axis))<0:
                f.normal_flip()
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if f[host]])
    bm.normal_update()
    for e in bm.edges:
        if any(f[host] for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('seam',code,[game(v) for v in e.verts])
    # Remove only straight centre seams on coplanar panels. Keep all corners
    # at material changes, glass and the hood dome.
    joins = [e for e in bm.edges if e.is_contiguous and all(abs(v.co.x)<1e-7 for v in e.verts)
             and kind(e.link_faces[0])==kind(e.link_faces[1])!='glass' and e.calc_face_angle()<1e-5]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if abs(v.co.x)<1e-7 and len(v.link_edges)==2 and
              sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=unused)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    triangles = {}
    module = {}
    for f in bm.faces:
        name = kind(f)
        tri = [game(v) for v in f.verts]
        assert f.calc_area()>1e-9, ('degenerate',code,name,tri)
        if name in ('head','tail','stop','mirror'):
            assert f.normal.y*(-1 if name=='head' else 1)>0, ('inverted',code,name,tri)
        if f[moving]:
            module.setdefault(name,[]).append(len(triangles.get(name,())))
        triangles.setdefault(name,[]).append(tri)
        f.smooth = name=='glass'
    # Only the glass is smooth. Average within the pane, never into its seal.
    for e in bm.edges:
        e.smooth = all(kind(f)=='glass' for f in e.link_faces)
    # Review clashes outside intentional joins at roof rails, seat pads and mirror bases.
    bm.faces.index_update()
    tree = BVHTree.FromBMesh(bm)
    clashes = []
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).intersection(g.verts):
            continue
        clashes.append((kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts]))
    (out/(code+'-contacts.json')).write_text(json.dumps(clashes))
    print(code,len(bm.faces),{k:len(v) for k,v in triangles.items()},flush=True)
    assert len(bm.faces)<=1500
    assert abs(max(v.co.z for v in bm.verts)*1000-body.profile_height)<.001
    assert abs(2*max(abs(x) for tri in triangles['paint'] for x,y,z in tri)-body.width)<.001
    z = [z for tri in triangles['paint'] for x,y,z in tri]
    assert abs(max(z)-min(z)-body.length)<.001
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new('BMW '+code[:3].upper()+' '+code[3:].replace('m','M'),mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = body.hub*2
    obj['variants'] = ', '.join(k for k,v in TRIMS.items() if v==code)
    obj['triangles'] = len(mesh.polygons)
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.77)
            view.region_3d.view_distance = 6
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    # Paths stay valid after moving the reviewed scene back to docs/.
    for pic in bpy.data.images:
        if pic.filepath:
            pic.filepath = '//../'+Path(pic.filepath).name
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False,compress=True)
    (out/(code+'-body.json')).write_text(json.dumps(triangles))
    (out/(code+'-tips.json')).write_text(json.dumps(body.tips))
    return export(body,triangles,module)


def numbers(data,width=27):
    lines = []
    for i in range(0,len(data),width):
        lines.append(','.join(str(int(x)) if x==int(x) else str(x) for x in data[i:i+width]))
    return '[\n      '+',\n      '.join(lines)+'\n    ]'


def export(body,parts,module):
    index,groups = {},{}
    for key,tris in parts.items():
        groups[key] = [index.setdefault(p,len(index)) for tri in tris for p in tri]
    out = ['export const '+body.code+'Shape={','  mesh:{',
           '    xyz:'+numbers([n for p in index for n in p],18)+',']
    for key,data in groups.items():
        out.append('    '+key+':'+numbers(data)+',')
    out.append('  },')
    def emit(key,data):
        def unit(v):
            return [unit(x) for x in v] if isinstance(v,(list,tuple)) else round(v/1000,6)
        out.append('  '+key+':'+json.dumps(unit(data),separators=(',',':'))+',')
    a,d = body.belt
    emit('body',[[-body.back,315,body.deck[0][1]],[body.rz,body.rx,body.deck[-1][1]],
                 [-body.hub,body.w,851],[a[2],body.w-8,a[1]],[body.hub,body.w-5,775],
                 [body.fz,body.fx,740],[body.front,310,body.brow[0][1]]])
    emit('sill',body.bottom)
    # Locate the beams and traffic signals on the actual wraparound lens.
    def light(name,x,y):
        sign = 1 if name=='head' else -1
        origin,direction = Vector((x,y,3000*sign)),Vector((0,0,-sign))
        hits = [intersect_ray_tri(*(Vector(p) for p in face),direction,origin)
                for face in parts[name]]
        depths = [p.z for p in hits if p is not None]
        assert depths, ('missing signal seat',body.code,name,x,y)
        return [x,y,max(depths,key=abs)]
    emit('headCenter',light('head',615,634))
    emit('frontIndicator',light('head',766 if body.two_door or body.m else 789,673))
    emit('rearIndicator',light('tail',727 if body.sedan else 713,803))
    emit('indicatorSize',[60,30])
    if body.open:
        # Indices in the expanded material batches, after triangulation.
        out.append('  rearModule:'+json.dumps(module,separators=(',',':'))+',')
        emit('cabin',[[908,678,-1288,560,678,994],[body.profile_height,625,-1082,56,609,980]])
        emit('cockpit',[-1288,560,678])
        emit('windscreen',[976,721,945,body.profile_height,625,56])
        emit('seat',-117)
    else:
        front,back = body.roof_edges[0],body.roof_edges[-1]
        emit('cabin',[[a[1],a[0],d[2],a[2],d[0],d[1]],
                      [body.profile_height,body.roof_edges[len(body.roof_edges)//2-1][0],back[2],front[2],back[0],back[1]]])
        emit('windscreen',[*body.screen_base,body.profile_height])
        emit('roofline',[[z,y] for x,y,z in body.roofline])
        emit('sideGlass',[[z,y] for x,y,z in body.window])
    out.append('};')
    return '\n'.join(out)


if __name__=='__main__':
    path,*codes = sys.argv[sys.argv.index('--')+1:]
    target = Path(path).resolve()
    target.mkdir(parents=True,exist_ok=True)
    for code in dict.fromkeys(TRIMS[c] for c in (codes or DIMS)):
        module = build(code,target)
        note = '// BMW '+code[:3].upper()+' — reference/blueprints/BMW-E92-335i/docs/model.py, mm.\n'
        (target/(code+'-mesh.mjs')).write_text(note+module+'\n')
    print(target)
