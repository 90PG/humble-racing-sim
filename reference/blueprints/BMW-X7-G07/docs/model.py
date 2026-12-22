"""BMW X7 xDrive30d. python3 tools/blender-bg.py -P reference/blueprints/BMW-X7-G07/docs/model.py -- output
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
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/'x7g07'
out.mkdir(parents=True,exist_ok=True)
car,code,label = 'x7g07','G07','X7 xDrive30d 2019'
axle,length,height = 1552.5,5151,1805
front,rear = 2426.5,2724.5
q = math.pi/2
views = [
    ('front',424,693,718/2,(q,0,0),(0,2.6,0)),
    ('rear',535,693,718/2,(q,0,2*q),(0,-2.6,0)),
    ('side',906,690,1117/3.105,(q,0,q),(-1.2,0,0)),
    ('top',37+1854*front/length,421,1854/5.151,(0,0,q),(0,0,-.05))
]

def reference_planes(scene):
    refs = bpy.data.collections.new('G07 • 2019')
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
    sill = 221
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

    # Arch lip, outer flare and recessed inner wall. Local offsets run
    # from the bumper towards the door at both ends.
    def arch(sign):
        outside = [(963,274,460),(987,394,460),(996,603,416),
                   (1000,791,260),(1000,866,0),(1000,791,-260),
                   (996,603,-416),(985,394,-460),(964,265,-460)]

        def points(row):
            return [(x,h,sign*(axle+dz)) for x,h,dz in row]
        lip = points(outside)
        # Only the crown needs a separate break in the fender.
        if sign>0:
            lip[2:4] = points([(987,603,416),(990,791,260)])
        rim = lip.copy()
        rim[4] = waist(sign*axle)
        if sign<0:
            rim[3] = return_panel(997,-1890)

        # Keep extra steering clearance up front. The fixed rear wheels
        # only need a single high point on the inboard wall.
        ceiling = [(425,912,460),(425,912,-460)] if sign>0 else [(425,1240,0)]
        inside = points([(425,274,460),*ceiling,(425,265,-460)])
        strip('paint',lip[2:7],rim[2:7])
        fan('trim',inside[0],*lip[:3],inside[1])
        if sign>0:
            fan('trim',inside[1],*lip[2:5],inside[2])
            fan('trim',inside[2],*lip[4:7],inside[3])
        else:
            fan('trim',inside[1],*lip[2:7],inside[-1])
        fan('trim',inside[-1],*lip[6:])
        fan('trim',inside[0],*inside[1:])
        return rim,[lip[0],inside[0],inside[-1],lip[-1]]

    # The door and the tops of both wings share a straight rising crease.
    def side(y,z):
        return (1000+.035*(y-1000),y,z)

    def waist(z):
        return side(938-.023*z,z)

    def shoulder(y,z):
        return (side(y,z)[0]-.403*(y-waist(z)[1]),y,z)

    # A second plane takes over at the rear window, above the rear axle.
    def return_panel(y,z):
        x,_,_ = shoulder(y,z)
        join = -axle-(y-waist(-axle)[1])*115/(1225-waist(-axle)[1])
        return (x+.098*(z-join),y,z)

    def panel(p,q,r):
        # Define x from the shared boundaries of the panel.
        a,b,c = np.cross(np.subtract(q,p),np.subtract(r,p))
        return lambda y,z: (p[0]-(b*(y-p[1])+c*(z-p[2]))/a,y,z)

    f,ff = arch(1)
    r,rr = arch(-1)
    A,B = shoulder(1132,891),shoulder(1225,-axle-115)
    D = return_panel(1252,-2050)
    lower = [side(385,895),side(385,-895)]
    belt = [waist(882),waist(-934)]
    paint(f[8],*lower,r[8])
    paint(*lower,belt[1],belt[0])
    paint(*belt,B,A)
    for a,L,H,T in [(f,lower[0],belt[0],A),(r,lower[1],belt[1],B)]:
        fan('paint',L,a[8],a[7],H)
        fan('paint',H,a[7],a[6],a[5],a[4],T)

    def bumper(edge,base,a,floor,center):
        strip('paint',base,edge)
        paint(base[-1],edge[-1],a[1],a[0])
        fan('trim',center,*base,*floor[:2])
        face('trim',center,floor[1],floor[2])
        return center

    # A single chamfer carries the headlamp tip down to the arch.
    tip = (949,952,1858)
    wing = panel(f[4],tip,f[3])
    nose = [(0,810,front),(412,810,2380),(838,810,2210),wing(810,2080)]
    chin = [(0,315,front-12),(412,315,2368),(838,291,2197.42),(925,329,2090)]
    front_floor = bumper(nose,chin,f,ff,(0,252,2180))
    # Peak depth is at the bumper rub strip, well below the tailgate.
    tail = [(0,1010,-2652),(235,1010,-2642.926),(834,1010,-2460),return_panel(1010,-2175)]
    rail = [(0,620,-rear),(505,620,-2705),(845,620,-2565),(942,620,-2255)]
    skirt = [(x,403,z+58) for x,h,z in rail]
    rear_floor = bumper(rail,skirt,r,rr,(0,221,rr[1][2]))
    strip('paint',tail,rail)
    floor_front = [front_floor,ff[2],ff[3]]
    floor_rear = [rear_floor,rr[2],rr[3]]
    strip('trim',floor_front,floor_rear)
    brow = [(0,1004,2381),(412,1028,2356),(770,1040,2142),wing(1040,1800)]
    # Stations follow the outline from the grille to the outermost
    # point, then back to the hood. The lower edge dips below the brow.
    a,b,c = (424,875,2360),(527,880,2324),(610,855,2277)
    d = (879,887,2053)
    e,g = (872,1015,1943),(423,963,2351)
    paint(nose[0],nose[1],brow[1],brow[0])
    paint(nose[1],a,g,brow[1])
    fan('paint',nose[1],nose[2],c,b,a)
    paint(nose[2],nose[3],d,c)
    paint(nose[3],tip,d)
    ridge = (777,1008,2151)
    paint(brow[1],g,ridge,brow[2])
    paint(brow[2],ridge,e)
    paint(brow[2],e,tip,brow[3])
    face('head',a,b,g)
    face('head',b,c,ridge,g)
    face('head',c,d,ridge)
    face('head',d,e,ridge)
    face('head',d,tip,e)
    fan('paint',nose[-1],tip,f[3],f[2],f[1])
    paint(tip,brow[-1],f[4])
    paint(tip,f[4],f[3])
    # Tailgate point, lower chamfer, wrap-around end and raised shoulder.
    end = return_panel(1132,-2225)
    def lens(y,z):
        return (end[0]+.30*(z+2225)-.25*(y-1132),y,z)
    a,b,c = (269,1152,-2647),(399,1059,-2608),lens(1054,-2425)
    d = lens(1077,-2320)
    e,g = lens(1217,-2354),(619,1223,-2587)
    # The rear-facing part and the wraparound use separate planes.
    rear_lens = panel(b,c,g)
    h = rear_lens(1152,-2594)
    upper = lens(1187,-2260)
    back = [(0,1292,-2620),(425,1290,-2578),(744,1300,-2480)]
    ledge = panel(D,back[-1],upper)
    deck = [(0,1245,-2655),(235,1245,-2650),ledge(1245,-2504),ledge(1245,-2290)]
    paint(tail[0],tail[1],deck[1],deck[0])
    paint(tail[1],a,deck[1])
    paint(tail[1],tail[2],b,a)
    fan('paint',tail[2],tail[3],d,c,b)
    corner = lens(1096,-2245)
    paint(tail[3],corner,d)
    paint(tail[3],end,corner)
    fan('paint',deck[1],a,h,g,deck[2])
    joint = lens(1224,-2524)
    paint(deck[2],g,joint)
    paint(deck[2],joint,e)
    paint(deck[2],e,deck[3])
    paint(deck[3],e,upper)
    paint(deck[3],upper,D)
    face('tail',a,b,h)
    face('tail',b,c,g,h)
    face('tail',d,corner,end)
    face('tail',c,d,end)
    face('tail',c,end,upper,e)
    face('tail',c,e,joint,g)
    paint(r[1],rail[-1],tail[-1],r[2])
    paint(r[2],tail[-1],r[3])
    paint(tail[-1],end,r[3])
    paint(end,upper,D)
    paint(end,D,r[3])
    cowl = [(0,1238,1150),(465,1222,1040),(795,1232,914)]
    hood = [(0,1152,2043),(510,1144,1960),shoulder(1100,1520)]
    strip('paint',brow[:3],hood)
    strip('paint',hood,cowl)
    paint(brow[2],brow[3],hood[2])
    paint(brow[3],f[4],A,hood[2])
    paint(hood[2],A,cowl[2])
    strip('paint',back,deck[:3])
    fan('paint',back[-1],deck[2],deck[3],D)
    paint(D,r[3],r[4],B)

    front_glass = [(0,1715,265),(430,1707,236),(609,1666,146)]
    # Roof lip is independent of the recessed, tapered rear screen.
    lip = [(0,1740,-2346),(455,1736,-2316),(584,1705,-2254)]
    rear_glass = [(0,1718,-2262),(410,1710,-2229),(532,1690,-2218)]
    bend = (607,1610,-2261)
    strip('glass',cowl,front_glass)
    strip('glass',back,rear_glass)
    face('glass',rear_glass[2],bend,back[2])
    strip('trim',lip,rear_glass)
    roof = [(0,1805,-450),(516,1798,-450),(586,1794,-450)]
    aft = [(490,1782,-1710),(558,1773,-1710)]
    # The silver rails replace the outer strip of roof. Their feet
    # share edges with the roof skin, including the tapered ends.
    strip('roof',front_glass[:2],roof[:2])
    start,stop = (566,1730,121),(511,1754,-2018)
    for edge,tip,base in [(front_glass,start,roof[1:]),(lip,stop,aft)]:
        fan('roof',tip,base[0],edge[1],edge[2],base[1])
    leading = [roof[1],(551,1860,-450),roof[2]]
    trailing = [aft[0],(524,1845,-1710),aft[1]]
    strip('surround',leading,trailing)
    fan('surround',start,*leading)
    fan('surround',stop,*trailing)
    face('roof',roof[0],roof[1],aft[0])
    face('roof',aft[0],lip[1],lip[0])
    x,y,z = aft[0]
    face('roof',roof[0],aft[0],lip[0],(-x,y,z),sides=(1,))
    face('trim',lip[2],rear_glass[2],bend)
    outline = [A,cowl[2],front_glass[2],roof[2],aft[1],lip[2],bend,back[2],D,B]
    pillar = panel(D,bend,back[-1])
    w = [shoulder(1163,745),(795,1375,470),(690,1585,161),
         (637,1688,-768),pillar(1669,-1735),pillar(1410,-1914),
         pillar(1320,-1904),shoulder(1270,-1650)]
    strip('frame',outline+[A],w[:5]+[w[4]]+w[4:]+[w[0]])
    fan('glass',w[7],*w[:7])

    # Each mirror has a painted cap, a flat reflecting face and a black
    # pedestal ending just inside the door skin.
    mirror = [(955,1200,502),(1109,1209,484),(1092,1350,486),(928,1341,502)]
    cap = [(948,1274,657),(1087,1232,625),(1075,1325,621)]
    foot = (910,1085,635)
    face('mirror',*mirror)
    strip('housing',mirror[1:],cap[1:]+[cap[0]])
    face('housing',*cap)
    fan('trim',foot,cap[0],mirror[3],mirror[0],mirror[1],cap[1],cap[0])

    # Grille and lower valance sit on their corresponding bumper planes.
    def detail(tag,row,rake,offset,points):
        x0,h0,z0 = row[0]
        x1,_,z1 = row[1]
        face(tag,*[(x,h,min(front,z0+offset+(x-x0)*(z1-z0)/(x1-x0)+rake*(h-h0))) for x,h in points])
    # Twin kidneys, lower intake, bumper corners and exhaust surrounds.
    # The top of each kidney follows the bonnet return.
    mid = [(16,810,front),(416,810,2386)]
    face('grille',(16,685,2425),(332,685,2392),mid[1],mid[0])
    face('grille',*mid,(416,961,2366),(350,1001,2367),(16,1001,2390))
    detail('grille',nose,10/420,3,[(0,405),(412,405),(380,541),(0,541)])
    detail('grille',nose[1:],10/420,4,[(484,426),(790,426),(836,469),(836,689),(798,730),(677,695)])
    face('accent',(-248,978,-2663),(248,978,-2663),(248,1108,-2658),(-248,1108,-2658),sides=(1,))
    for tag,z,x,h in [('metal',-4,141,55),('grille',-7,117,38)]:
        detail(tag,rail[1:],-58/217,z,[(682-x+34,472-h),(682+x,472-h),
            (682+x-12,472+h),(682-x,472+h)])
    finish = '47637a'
    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  surround='adb6bc', mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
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
    assert len(bm.faces)<=500, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==1000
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

    assert abs(high[0]-low[0]-2.218)<1e-6
    assert abs(high[1]-low[1]-length/1000)<1e-6, (low,high)
    assert abs(low[2]-sill/1000)<1e-6
    assert max(p[1] for tri in triangles['roof'] for p in tri)==height
    assert abs(high[2]-1.860)<1e-6
    obj = bpy.data.objects.new('BMW '+label,mesh)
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
        '// 欧规 BMW '+label+'。由 reference/blueprints/BMW-X7-G07/docs/model.py 导出。\n'
        '// 顶点单位 mm，车头 +Z，前后轴 Z = ±'+str(axle)+'。车顶和侧窗轮廓单位 m。\n'
        'export const '+car+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+car+'Roofline='+profile(outline)+';\n'
        'export const '+car+'SideGlass='+profile(window)+';\n')


export()
