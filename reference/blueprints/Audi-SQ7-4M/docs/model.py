"""Audi SQ7 TDI. blender -b --factory-startup -P model.py -- output
Coordinates in millimetres: X right in front elevation, Y up, Z forward.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/'sq7'
out.mkdir(parents=True,exist_ok=True)
car,code,label = 'sq7','4M','SQ7 TDI 2017'
axle,length,height = 1498,5069,1741
front,rear = 2476,2593
q = math.pi/2
views = [
    ('front',228,341,356/1.968,(q,0,0),(0,2.8,0)),
    ('rear',226,328,356/1.968,(q,0,2*q),(0,-2.8,0)),
    ('side',471,341,542/2.996,(q,0,q),(-1.3,0,0)),
    ('top',26+915*front/length,210,915/5.069,(0,0,q),(0,0,-.05))
]

def reference_planes(scene):
    refs = bpy.data.collections.new('4M • 2017')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(folder/(name+'.png')))
        w,h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = 'IMAGE'
        ref.data = pic
        ref.location = location
        ref.rotation_euler = angles
        ref.empty_image_offset = (-u/w, v/h-1)
        ref.empty_display_size = max(w,h)/scale
        ref.empty_image_depth = 'BACK'
        ref.empty_image_side = 'FRONT'
        ref.show_empty_image_perspective = False
        ref.show_empty_image_only_axis_aligned = True
        ref.hide_render = ref.hide_select = True
        ref.color[3] = .62
    return refs


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 250
    vertices, faces, materials = {}, [], []
    def face(group, *points, sides=(1,-1)):
        for side in sides:
            ids = []
            for x,y,z in points:
                p = tuple(round(a,3) for a in (x*side,y,z))
                if not ids or vertices.get(p) != ids[-1]:
                    ids.append(vertices.setdefault(p,len(vertices)))
            if ids[0] == ids[-1]:
                ids.pop()
            if len(ids) >= 3:
                assert len(set(ids)) == len(ids), points
                faces.append(ids)
                materials.append(group)

    def fan(group, pole, *chain):
        for a,b in zip(chain,chain[1:]):
            face(group,pole,a,b)

    def paint(*p):
        face('paint',*p)
    def strip(group,a,b):
        assert len(a)==len(b)
        for i in range(len(a)-1):
            face(group,a[i],a[i+1],b[i+1],b[i])

    # Wheel openings, from bumper to sill. The cut extends inboard
    # beyond the steering envelope, leaving a continuous floor.
    def arch(sign):
        lip = [(x,y,sign*(axle+z)) for x,y,z in [
            (942,275,445),(967,422,445),(980,616,391),(984,776,237),
            (984,842,0),(984,776,-237),(980,616,-391),(967,422,-445),(942,sill,-445)]]
        inner = [(390,y,z) for x,y,z in lip]
        strip('trim',lip,inner)
        fan('trim',inner[0],*inner[1:])
        return lip,[lip[0],inner[0],inner[-1],lip[-1]]

    f,ff = arch(1)
    r,rr = arch(-1)
    A,B = (914,1110,928),(918,1175,-1840)
    def shoulder(z):
        t = (928-z)/2768
        return (914+4*t,1110+65*t,z)
    C = shoulder(-1053)
    fan('paint',A,*f[4:])
    fan('paint',C,*r[4:])
    paint(C,r[4],B)
    paint(f[-1],r[-1],C,A)

    # Front/rear fascia rows. Lens returns are part of the shoulder,
    # with a shared front edge on the hood and tailgate respectively.
    nose = [
        [(0,315,2400),(510,315,2385),(827,321,2315),(904,329,2210)],
        [(0,380,2476),(520,380,2461),(868,425,2390),(952,425,2230)],
        [(0,804,2458),(530,804,2443),(864,824,2368),(964,832,2010)],
        [(0,937,2410),(424,937,2395),(864,976,2318),(952,963,1908)]]
    tail = [
        [(0,264,-2485),(470,280,-2463),(821,302,-2415),(922,303,-2240)],
        [(0,518,-2593),(492,518,-2579),(890,518,-2510),(965,518,-2330)],
        [(0,738,-2540),(503,738,-2526),(897,738,-2460),(970,738,-2320)],
        [(0,975,-2508),(467,975,-2494),(855,966,-2450),(966,961,-2220)],
        [(0,1110,-2476),(385,1110,-2470),(855,1120,-2420),(949,1110,-2125)]]
    # Two planes per lamp. Fold at the common vertical edge, then
    # inset the lens on each plane to share normals with its painted rim.
    for rows,depth,rake,slopes in [(nose,2368,-.31,(-.22,-3.9)),
                                    (tail,-2450,.16,(.12,2.12))]:
        lo,hi = rows[-2:]
        for row in (lo,hi):
            for i in range(1,4):
                x,y,_ = row[i]
                z = depth + (y-lo[2][1])*rake + (x-lo[2][0])*slopes[i==3]
                row[i] = (x,y,z)
    floor = []
    for rows,lip,base,end,tag in [(nose,f,ff,A,'head'),(tail,r,rr,B,'tail')]:
        for lo,hi in zip(rows[:-2],rows[1:-1]):
            strip('paint',lo,hi)
        strip('paint',rows[-2][:2],rows[-1][:2])
        a,b,c = rows[-2][1:]
        d,e,g = rows[-1][1:]
        def inset(p):
            return tuple(.92*x+.04*(y+z) for x,y,z in zip(p,b,e))
        for quad in [(a,b,e,d),(b,c,g,e)]:
            inner = list(map(inset,quad))
            face(tag,*inner)
            for i in range(4):
                if {quad[i-1],quad[i]}!={b,e}:
                    paint(quad[i-1],quad[i],inner[i],inner[i-1])
        corner = [row[-1] for row in rows]
        paint(*corner[:2],lip[1],lip[0])
        fan('paint',lip[1],*corner[1:-1],lip[2])
        paint(*corner[-2:],lip[3],lip[2])
        if tag=='tail':
            paint(corner[-1],end,lip[4],lip[3])
        else:
            tip = (938,1002,1635)
            paint(corner[-1],tip,lip[4],lip[3])
            paint(tip,end,lip[4])
        edge = rows[0]+base
        hub = (0,260,base[0][2])
        fan('trim',hub,*edge[:-2])
        floor.append([hub,*base[1:]])
    for hub,outer,inner,_ in floor:
        face('trim',hub,outer,inner)
    face('trim',floor[0][0],ff[2],rr[2],floor[1][0])
    paint(ff[2],rr[2],rr[3],ff[3])

    cowl = [(0,1197,1188),(540,1185,1165),(795,1155,1040),A]
    hatch = [(0,1225,-2384),(460,1220,-2377),(737,1215,-2305),B]
    hood = [(0,1084,2000),(510,1074,1930),(807,1030,1820),(938,1002,1635)]
    strip('paint',nose[-1],hood)
    strip('paint',hood,cowl)

    strip('paint',tail[-1],hatch)
    wind = [(0,1631,413),(490,1621,372),(626,1600,314)]
    crown = [(0,1741,-265),(520,1731,-285),(653,1699,-298)]
    brow = [(0,1664,-1843),(490,1657,-1827),(640,1630,-1776)]
    back = [(0,1572,-1940),(491,1565,-1920),(645,1543,-1870)]
    strip('glass',cowl[:3],wind)
    strip('roof',wind,crown)
    strip('roof',crown,brow)
    peak = [(0,1624,-2074),(490,1617,-2054),(641,1590,-2004)]
    strip('roof',brow,peak)
    strip('trim',peak,back)
    face('paint',brow[-1],peak[-1],back[-1])
    strip('glass',back,hatch[:3])
    outline = [A,cowl[2],wind[2],crown[2],brow[2],back[2],hatch[2],B]
    w = [(876,1145,887),(835,1220,824),(690,1552,298),(684,1635,-289),
         (694,1576,-1480),(742,1514,-1620),(851,1240,-1870),(861,1213,-1820)]
    strip('frame',outline,w)
    face('frame',B,C,w[7])
    face('frame',C,A,w[0],w[7])
    fan('glass',w[7],*w[:7])

    mirror = [(914,1178,486),(1106,1197,442),(1077,1307,467),(930,1314,489)]
    cap = [(930,1188,662),(1082,1205,553),(1056,1289,575),(937,1294,645)]
    foot = (886,1060,571)
    face('mirror',*mirror)
    strip('housing',mirror[1:],cap[1:])
    face('housing',*cap)
    fan('trim',foot,cap[0],cap[3],mirror[3],mirror[0],mirror[1],cap[1],cap[0])

    # Singleframe border, horizontal bars, outboard ducts and paired outlets.
    for tag,z,dx in [('metal',2474,0),('grille',2475,22)]:
        face(tag,(0,453+dx,z),(390-dx,453+dx,z-(390-dx)*.029),(488-dx,774,z-(488-dx)*.029),
             (400-dx,926-dx,z-(400-dx)*.029),(0,926-dx,z))
    for y in [515,602,689,776,855]:
        width = 351+(y-515)*.27 if y<800 else 410
        face('metal',(0,y,2476),(width,y,2476-width*.029),(width,y+13,2476-width*.029),(0,y+13,2476))
    face('grille',(505,439,2468),(877,439,2395),(873,638,2395),(573,616,2455))
    face('grille',(0,329,-2524),(510,329,-2512),(510,468,-2568),(0,468,-2581))
    for x in (548,677):
        for tag,pad,z in [('metal',0,-2570),('grille',11,-2574)]:
            face(tag,*[(a,b,z+(a-548)*.18) for a,b in [
                (x+pad,350+pad),(x+118-pad,350+pad),(x+109-pad,432-pad),(x+6+pad,432-pad)]])
    finish = '3673ae'
    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • '+label)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def surface(f):
        return kind(f) not in ('accent','grille','metal')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.normal_update()
    # Fit one quadratic per pane, in its own tangent plane. Using the slope
    # of the same surface at every vertex avoids kinks in reflected lines at
    # long diagonals. Keep the actual curvature in the mesh, including at
    # the outer windscreen stations. Never mix glass with a pillar or roof.
    def pane_normals(faces):
        points = sorted({game(v) for f in faces for v in f.verts})
        normal = np.sum([np.array(f.normal)*f.calc_area() for f in faces],axis=0)
        axis = np.array([normal[0],normal[2],-normal[1]]) / np.linalg.norm(normal)
        across = np.cross([0,1,0],axis)
        across /= np.linalg.norm(across)
        basis = np.array([across,np.cross(axis,across),axis])
        u,v,h = ((points-np.mean(points,axis=0)) @ basis.T).T
        system = np.column_stack((u*u,u*v,v*v,u,v,np.ones_like(u)))
        a,b,c,d,e,_ = np.linalg.lstsq(system,h,rcond=None)[0]
        normals = np.column_stack((-(2*a*u+b*v+d),-(b*u+2*c*v+e),np.ones_like(u))) @ basis
        normals /= np.linalg.norm(normals,axis=1,keepdims=True)
        normals[abs(normals)<1e-9] = 0
        return dict(zip(points,normals))

    glass_normals = {}
    pending = {f for f in bm.faces if kind(f)=='glass'}
    while pending:
        pane = [pending.pop()]
        for f in pane:
            for edge in f.edges:
                for other in edge.link_faces:
                    if other in pending:
                        pending.remove(other)
                        pane.append(other)
        glass_normals.update(pane_normals(pane))

    triangles = {}
    for f in bm.faces:
        group = kind(f)
        if not surface(f):
            c = f.calc_center_median()
            side_vent = abs(c.y)<1.2
            if (f.normal.x*c.x if side_vent else f.normal.y*c.y)<0:
                f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof':
            assert f.normal.z>0, ('folded roof',tri)
        if group=='frame':
            assert f.normal.z>0, ('folded window frame',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            base = f if kind(f)=='trim' else g
            assert 'trim' in (kind(f),kind(g)) and {kind(f),kind(g)} & {'paint','frame'} and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert len(bm.faces)<=550, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==984
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # Blender stores custom normals per face corner, including at the shared
    # glass/frame seam. Zero leaves Blender's flat normal on the other parts.
    corner_normals = [(0,0,0)] * len(mesh.loops)
    for poly in mesh.polygons:
        if poly.material_index == mesh.materials.find('glass'):
            for i in poly.loop_indices:
                point = game(mesh.vertices[mesh.loops[i].vertex_index])
                x,y,z = glass_normals[point]
                corner_normals[i] = (x,-z,y)
    mesh.normals_split_custom_set(corner_normals)
    low = [min(v.co[axis] for v in mesh.vertices) for axis in range(3)]
    high = [max(v.co[axis] for v in mesh.vertices) for axis in range(3)]

    assert abs(high[0]-low[0]-2.212)<1e-6
    assert abs(high[1]-low[1]-length/1000)<1e-6, (low,high)
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
    obj = bpy.data.objects.new('Audi '+label,mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2*axle
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.77)
            view.region_3d.view_distance = 6
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    # Keep the scene portable when it is moved from the export folder into docs/.
    for ref in refs.objects:
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    return triangles,glass_normals,outline,w


groups,normals,outline,window = build()


def export():
    def number(v):
        return str(int(v)) if v==int(v) else str(v)

    def array(values,stride):
        rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    def profile(points):
        return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))

    coords = {}
    lines = []
    for tag,faces in groups.items():
        indices = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
        lines.append('  '+tag+':'+array(indices,24))
    lines.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    rows = [f'{coords[p]}:'+json.dumps(normals[p].round(6).tolist(),separators=(',',':'))
            for p in coords if p in normals]
    lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    (out/(car+'-mesh.mjs')).write_text(
        '// 德规 Audi '+label+'。由 reference/blueprints/Audi-SQ7-4M/docs/model.py 导出。\n'
        '// 顶点单位 mm，车头 +Z，前后轴 Z = ±'+str(axle)+'。车顶和侧窗轮廓单位 m。\n'
        'export const '+car+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+car+'Roofline='+profile(outline)+';\n'
        'export const '+car+'SideGlass='+profile(window)+';\n')


export()
