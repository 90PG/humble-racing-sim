"""Audi SQ7 TDI. See the model README for background export instructions.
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
    # Belt line and rocker run continuously between the wheel openings.
    # All the door and quarter panel vertices between them lie at x=960.
    F = (960,1003,928)
    R = (960,1068,-1840)
    paint(A,F,R,B)
    paint(F,R,r[3],r[4],r[5],r[-1],f[-1])
    paint(f[-1],r[-1],rr[-1],ff[-1])
    paint(f[-1],front_lip[-2],ff[-1])
    paint(r[-1],rear_lip[-2],rr[-1])
    fan('paint',F,*f[3:])


    # Front/rear fascia rows. Lens returns are part of the shoulder,
    # with a shared front edge on the hood and tailgate respectively.
    nose = [
        [(0,293,2380),(438,287,2360),(844,281,2195),(921,269,2050)],
        [(0,430,2476),(398,430,2462),(896,410,2102),f[0]],
        [(530,780,2400)],[(0,934,2414)]]
    splitter = [(0,375,2476),(444,375,2440),(846,366,2268)]
    # The return below the lens follows its 0.135 plan slope down
    # to the exhaust panel, without a diagonal through the rear face.
    # Intersect the lower bevel with the bumper plane at the centreline.
    slope = (53-11*14/492)/220
    lip_y = 738-(503*14/492)/(52/68-slope)
    lip_z = -2526+(lip_y-738)*52/68
    tail = [
        [(470,280,-2451.07),(810,318,-2426.07),(870,326,-2195)],
        [(0,518,-2593),(492,518,-2579),(808.5,518,-2536.27),(893,390,-2220)],
        [(0,lip_y,lip_z),(503,738,-2526),(823,738,-2481.65),(893,738,-2220)],
        [(0,974,-2486.61)],[(0,1110,-2476)]]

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
    lamp(nose,((554,805),(793,819,2288.912),(891,831)),
              ((449,923),(785,956,2224),(897,966)),(-.36275,-2.82))
    nose[3].insert(1,(414,934,2398))
    lamp(tail,((433,974),(805,966,-2438),(868,952)),
              ((350,1115),(779,1123,-2410),(860,1114)),(.135,3.81))
    floor = []
    for rows,outer,rim,base,end,tag in [
            (nose,f,front_lip,ff,A,'head'),(tail,r,rear_lip,rr,B,'tail')]:
        for lo,hi in zip(rows[:-2],rows[1:-1]):
            if tag=='head' and lo is rows[0]:
                # Carry the lower lip across the width and back into the arch.
                strip('paint',lo[:3],splitter)
                paint(lo[2],lo[3],hi[3],splitter[2])
                paint(splitter[2],hi[3],hi[2])
                strip('trim',splitter[:2],hi[:2])
            elif tag=='head':
                # The far bumper disappears too early in oblique views if
                # the opening runs straight from the grille to the arch.
                # Fold it around the shoulder, keeping both facets planar.
                def vent(x,y):
                    slope = -.39 if x<=824 else (lo[2][2]-2302)/(lo[2][0]-824)
                    return (x,y,2302+slope*(x-824)-.054*(y-410))
                k,i = vent(468,410),vent(529,588)
                lower,upper = vent(824,410),vent(824,618)
                j = vent(872,623)
                strip('trim',[k,lower,lo[2]],[i,upper,j])
                paint(k,lo[1],splitter[1])
                paint(k,splitter[1],splitter[2],lower)
                paint(lower,splitter[2],lo[2])
                paint(lo[1],k,i,hi[0])
                paint(i,hi[0],hi[1])
                paint(i,hi[1],hi[2],upper)
                paint(upper,hi[2],j)
                paint(j,hi[2],hi[3])
                paint(lo[2],j,hi[3],lo[3])
            elif lo is rows[0]:
                # The silver lower valance wraps around both pairs of outlets.
                belt = [(0,473,-2569),(492,473,-2554.25),(808.5,455,-2501.62)]
                strip('paint',belt,hi[:3])
                face('surround',lo[0],belt[0],belt[1])
                face('surround',lo[0],belt[0],(-lo[0][0],*lo[0][1:]),sides=(1,))
                strip('surround',lo[:2],belt[1:])
                paint(lo[1],belt[2],hi[2])
                paint(lo[1],hi[2],hi[3],lo[2])
            elif hi is rows[-2]:
                # Outer lip, sloping sides and a flat mounting pad. Keep
                # the continuous tailgate skin around the recessed opening.
                lip = [lo[0],lo[1],hi[1],hi[0]]
                pad = [(0,821,-2474),(264,821,-2474),(264,933,-2458),(0,933,-2458)]
                strip('paint',lip,pad)
                face('trim',*pad)
                strip('paint',lo[1:],hi[1:])
            else:
                strip('paint',lo,hi)
        if tag=='tail':
            strip('paint',rows[-2][:2],rows[-1][:2])
        if tag=='head':
            paint(rows[2][0],rows[2][1],rows[3][2],rows[3][1])
        strip(tag,rows[-2][-3:],rows[-1][-3:])
        corner = [row[-1] for row in rows]
        # At the front the bumper ends directly on the arch.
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
            paint(outer[0],corner[2],outer[1])
            paint(outer[1],corner[2],corner[3],brow)
            paint(brow,corner[3],tip)
            paint(brow,tip,end,F)
            paint(brow,outer[1],outer[2])
            paint(brow,outer[2],outer[3],F)
        edge = rows[0]+base
        hub = edge[0]
        fan('trim',hub,*edge[1:-2])
        floor.append([hub,*base[1:]])
    for hub,outer,inner,_ in floor:
        face('trim',hub,outer,inner)
    face('trim',floor[0][0],ff[2],rr[2])
    face('trim',floor[0][0],rr[2],(-rr[2][0],*rr[2][1:]),sides=(1,))
    rear_base = floor[1][0]
    face('trim',rr[2],rear_base,(-rear_base[0],*rear_base[1:]),(-rr[2][0],*rr[2][1:]),sides=(1,))
    paint(ff[2],rr[2],rr[3],ff[3])

    cowl = [(0,1197,1188),(540,1185,1165),(795,1155,1040),A]
    hatch = [(0,1225,-2384),(460,1220,-2377),(737,1215,-2305),B]
    hood = [(0,1090,2000),(786,1068,1820),(938,1002,1635)]
    def transition(tag,wide,narrow):
        face(tag,wide[0],wide[1],narrow[0])
        strip(tag,wide[1:],narrow)
    # Hood ridges run from the top of the grille to the scuttle.
    h0,h1,h2 = hood
    n0,n1,n2,n3,n4 = nose[-1]
    # Short leading bevel before the longer slope up to the windscreen.
    lead = [(0,1007,2310),(431,1001,2285)]
    strip('paint',[n0,n1],lead)
    paint(*lead,h0)
    paint(h0,lead[1],cowl[1],cowl[0])
    paint(n1,n2,lead[1])
    paint(lead[1],n2,h1,cowl[1])
    paint(n2,n3,h1)
    paint(n3,n4,h2,h1)
    paint(cowl[1],cowl[2],h1)
    paint(cowl[2],A,h2,h1)

    strip('paint',tail[-1],hatch)
    wind = [(0,1631,413),(490,1621,372),(626,1600,314)]
    crown = [(0,1741,-330),(653,1709,-360)]
    brow = [(0,1685,-1843),(640,1650,-1776)]
    back = [(0,1590,-1940),(491,1583,-1905),(641,1558,-1870)]

    def screen(lower,upper,middle):
        # An interior row bows outward in both directions without
        # subdividing the adjacent pillars.
        strip('glass',lower[:2],middle)
        strip('glass',middle,upper[:2])
        fan('glass',middle[1],lower[1],lower[2],upper[2],upper[1])

    screen(cowl,wind,[(0,1436,801),(515,1421,769)])
    # Flatten the roof after the header without moving the windscreen.
    header = [(0,1711,112),(647,1676,43)]
    transition('roof',wind,header)
    strip('roof',header,crown)
    strip('roof',crown,brow)
    peak = [(0,1637,-2060),(641,1602,-1990)]
    strip('roof',brow,peak)
    transition('trim',back,peak)
    face('paint',brow[-1],peak[-1],back[-1])
    screen(hatch,back,[(0,1423,-2162),(475,1414,-2141)])
    outline = [A,cowl[2],wind[2],crown[1],brow[1],back[2],hatch[2],B]
    w = [(876,1145,887),(835,1220,824),(690,1552,298),(684,1646,-344),
         (691,1590,-1480),(742,1514,-1620),(838,1252,-1868),(856,1201,-1834)]
    strip('frame',outline[:3],w[:3])
    fan('frame',header[1],outline[2],w[2],w[3],outline[3])
    strip('frame',outline[3:],w[3:])
    outline.insert(3,header[1])
    face('frame',B,A,w[0],w[7])
    # Separate crowns over the two rows of seats, sharing one pane.
    forward,aft = (801,1390,125),(798,1390,-1160)
    fan('glass',forward,*w[:4],aft,w[7],w[0])
    fan('glass',aft,*w[3:])

    mirror = [(914,1170,447),(1106,1186,390),(1077,1302,420),(930,1310,448)]
    low,high = (1098,1196,614),(1066,1280,604)
    foot = (886,1060,571)
    face('mirror',*mirror)
    face('housing',mirror[1],mirror[2],high,low)
    face('housing',mirror[2],mirror[3],high)
    # Close the inboard corner of the cap, visible in both end views.
    root = (931,1265,660)
    face('housing',mirror[3],high,root)
    face('housing',root,high,low)
    face('housing',mirror[0],mirror[3],root,low)
    fan('trim',foot,low,mirror[0],mirror[1],low)

    # One gently raked plane spans the opening. No centre ridge.
    def opposite(p):
        return (-p[0],*p[1:])
    outer = [nose[1][1],nose[2][0],nose[3][1]]
    inner = [(x,y,2461-.11*(y-452)) for x,y in [(377,452),(485,768),(385,910)]]
    strip('surround',outer,inner)
    for row,a,b in [(nose[1],outer[0],inner[0]),(nose[3],outer[2],inner[2])]:
        face('surround',row[0],a,b)
        face('surround',row[0],b,opposite(b),sides=(1,))
    face('trim',*inner,*map(opposite,reversed(inner)),sides=(1,))

    # Shallow dark opening between the two pairs of exhaust tips.
    face('grille',(-463,305,-2472),(463,305,-2472),(431,410,-2541),(-431,410,-2541),sides=(1,))
    # Keep each outlet on the lower bumper plane, including in profile.
    for x in (530,662):
        for tag,pad,offset in [('metal',0,4),('grille',11,7)]:
            face(tag,*[(a,b,-2579+.135*(a-492)-.55*(b-518)-offset) for a,b in [
                (x+pad,335+pad),(x+126-pad,335+pad),(x+119-pad,426-pad),(x+6+pad,426-pad)]])
    finish = '3673ae'
    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5', surround='adb6bc')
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
    (out/'draft-glass.json').write_text(json.dumps([
        glass_normals[p].tolist() for tri in triangles['glass'] for p in tri]))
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
