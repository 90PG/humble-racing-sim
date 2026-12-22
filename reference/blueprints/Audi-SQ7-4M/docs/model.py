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
            (938,275,445),(966,422,445),(980,616,391),(984,776,237),
            (984,842,0),(984,776,-237),(980,616,-391),(966,422,-445),(936,sill,-445)]]
        # The recessed liner needs only a rectangular inboard wall.
        # Spend the saved vertices on the arch flare and shoulder instead.
        a,b = [(390,h,z) for _,h,z in (lip[0],lip[-1])]
        u,v = (390,882,a[2]),(390,882,b[2])
        face('trim',a,u,v,b)
        face('trim',a,u,lip[1],lip[0])
        fan('trim',u,*lip[1:5])
        face('trim',u,v,lip[4])
        fan('trim',v,*lip[4:8])
        face('trim',b,v,lip[7],lip[8])

        outer = [(960,y,sign*(axle+z)) for y,z in [
            (390,518),(657,456),(858,272),(932,0),
            (858,-272),(657,-456),(390,-518)]]
        strip('paint',lip[1:8],outer)
        return outer,[lip[0],a,b,lip[-1]],lip

    f,ff,front_lip = arch(1)
    r,rr,rear_lip = arch(-1)
    A,B = (914,1110,928),(918,1175,-1840)
    def shoulder(z):
        t = (928-z)/2768
        return (914+4*t,1110+65*t,z)
    C = shoulder(-1053)

    # Belt line and rocker run continuously between the wheel openings.
    # All the door and quarter panel vertices between them lie at x=960.
    F = (960,1003,928)
    R = (960,1068,-1840)
    M = (960,C[1]-107,C[2])
    paint(A,F,M,C)
    paint(C,M,R,B)
    paint(F,M,r[-1],f[-1])
    paint(f[-1],r[-1],rr[-1],ff[-1])
    paint(f[-1],front_lip[-2],ff[-1])
    paint(r[-1],rear_lip[-2],rr[-1])
    fan('paint',F,*f[3:])
    fan('paint',M,*r[3:])
    paint(M,r[3],R)

    # Front/rear fascia rows. Lens returns are part of the shoulder,
    # with a shared front edge on the hood and tailgate respectively.
    nose = [
        [(0,315,2400),(510,315,2385),(827,321,2315),(901,329,2110)],
        [(0,380,2476),(520,380,2461),(827,425,2338),(931,425,2130)],
        [(0,804,2458)],[(0,937,2410)]]
    # The return below the lens follows its 0.135 plan slope down
    # to the exhaust panel, without a diagonal through the rear face.
    tail = [
        [(0,264,-2485),(470,280,-2489.15),(810,302,-2451.83),(870,303,-2240)],
        [(0,518,-2593),(492,518,-2579),(808.5,518,-2536.27),(893,390,-2220)],
        [(0,738,-2540),(503,738,-2526),(823,738,-2481.65),(893,738,-2220)],
        [(0,975,-2508)],[(0,1110,-2476)]]

    # Use the shared fold and the slopes in plan to intersect the
    # front/rear outline with the two planes of each lens.
    def lamp(rows,lower,upper,slopes):
        b,e = lower[1],upper[1]
        for row,(inner,fold,outer) in zip(rows[-2:],(lower,upper)):
            def point(x,y,slope):
                t = (y-b[1])/(e[1]-b[1])
                fx = b[0]+t*(e[0]-b[0])
                fz = b[2]+t*(e[2]-b[2])
                return (x,y,fz+slope*(x-fx))
            row.extend([point(*inner,slopes[0]),fold,point(*outer,slopes[1])])

    lamp(nose,((532,798),(823,814,2296),(891,830)),
              ((407,938),(810,974,2255),(897,977)),(-.24,-4.45))
    lamp(tail,((433,974),(805,966,-2438),(868,952)),
              ((350,1115),(779,1123,-2410),(860,1114)),(.135,3.81))
    floor = []
    for rows,outer,rim,base,end,tag in [
            (nose,f,front_lip,ff,A,'head'),(tail,r,rear_lip,rr,B,'tail')]:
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
        paint(corner[0],corner[1],outer[0],rim[0])
        paint(outer[0],rim[1],rim[0])
        if tag=='tail':
            # The lamp returns to the side at the same incline as the
            # upper quarter fold. The bumper has its own lower corner.
            # Intersect the outer lamp edge with the plane of the side.
            # The upper and lower panels meet on a horizontal line.
            _,h,z = corner[3]
            _,top,depth = corner[4]
            t = (R[1]-h)/(top-h)
            run = (R[2]-z-t*(depth-z))/(960-corner[3][0]+t*(corner[3][0]-corner[4][0]))
            high = (960,h,z+run*(960-corner[3][0]))
            low = (960,738,corner[2][2]+run*(960-corner[2][0]))
            paint(outer[0],corner[1],corner[2],low)
            paint(low,corner[2],corner[3],high)
            paint(high,corner[3],corner[4],R)
            paint(R,corner[4],end)
            paint(low,outer[0],outer[1])
            paint(low,outer[1],high)
            paint(high,outer[1],outer[2],R)
            paint(R,outer[2],outer[3])
        else:
            tip = (938,1002,1635)
            brow = (960,945,1749.697)
            paint(outer[0],corner[1],corner[2],outer[1])
            paint(outer[1],corner[2],corner[3],brow)
            paint(brow,corner[3],tip)
            paint(brow,tip,end,F)
            paint(brow,outer[1],outer[2])
            paint(brow,outer[2],outer[3],F)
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

    # Singleframe border, outboard ducts and paired outlets.
    for tag,offset,dx in [('metal',2,0),('grille',3,17)]:
        outline_xy = [(0,453+dx),(390-dx,453+dx),(488-dx,774),
                      (400-dx,926-dx),(0,926-dx)]
        face(tag,*[(x,y,2475+offset-(y-380)*.042-x*.029) for x,y in outline_xy])
    face('grille',(505,439,2468),(829,439,2346),(820,638,2330),(573,616,2415))
    face('grille',(0,329,-2524),(510,329,-2512),(510,468,-2568),(0,468,-2581))
    # Keep each outlet on the lower bumper plane, including in profile.
    for x in (548,677):
        for tag,pad,offset in [('metal',0,4),('grille',11,7)]:
            face(tag,*[(a,b,-2579+.135*(a-492)-.39*(b-518)-offset) for a,b in [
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
