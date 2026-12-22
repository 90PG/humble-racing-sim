"""BMW X7 xDrive30d. blender -b --factory-startup -P model.py -- output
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
        flare = [(943,288,503),(975,438,506),(982,663,461),
                 (985,849,286),(980,922,0),(985,849,-286),
                 (982,663,-461),(973,438,-506),(950,265,-506)]

        def points(row):
            return [(x,h,sign*(axle+dz)) for x,h,dz in row]
        lip = points(outside)
        rim = points(flare)

        inside = [(425,h,z) for x,h,z in lip]
        strip('paint',lip,rim)
        strip('trim',lip,inside)
        fan('trim',inside[0],*inside[1:])
        return rim,[rim[0],lip[0],inside[0],inside[-1],lip[-1],rim[-1]]

    f,ff = arch(1)
    r,rr = arch(-1)
    A,B = (914,1132,891),(920,1185,-1770)
    D = (900,1205,-2180)
    lower = [(975,385,895),(975,385,-895)]
    belt = [(981,930,882),(981,972,-934)]
    paint(f[8],*lower,r[8])
    paint(*lower,belt[1],belt[0])
    paint(*belt,B,A)
    for a,L,H,T in [(f,lower[0],belt[0],A),(r,lower[1],belt[1],B)]:
        fan('paint',L,a[8],a[7],H)
        fan('paint',H,a[7],a[6],a[5],T)

    def bumper(edge,base,a,floor):
        strip('paint',base,edge)
        paint(base[-1],edge[-1],a[1],a[0])
        center = (0,221,floor[2][2])
        fan('trim',center,*base,*floor[:3])
        fan('trim',(0,221,0),center,*floor[2:])

    nose = [(0,810,front-5.2),(445,810,2410),(745,810,2326),(959,810,2080)]
    chin = [(x,330,z-64) for x,h,z in nose]
    bumper(nose,chin,f,ff)
    tail = [(0,972,-rear),(235,972,-2714),(742,972,-2668),(951,972,-2390)]
    skirt = [(x,410,z+75) for x,h,z in tail]
    bumper(tail,skirt,r,rr)
    face('trim',(0,221,0),f[8],r[8])
    brow = [(0,1030,front),(445,1030,2410),(752,1030,2300),(920,1035,1960)]
    deck = [(0,1150,-2668),(235,1150,-2658),(741,1150,-2624),(931,1150,-2180)]
    def lamp(group,edge,upper,a,b,c,d,e,g):
        paint(edge[0],edge[1],upper[1],upper[0])
        paint(edge[1],a,g,upper[1])
        paint(edge[1],edge[2],b,a)
        paint(edge[2],edge[3],c,b)
        paint(edge[3],d,c)
        paint(upper[1],g,e,upper[2])
        paint(upper[2],e,d,upper[3])
        face(group,a,b,e,g)
        face(group,b,c,d,e)
        return d

    tip = lamp('head',nose,brow,(467,864,2409),(736,866,2340),
               (920,904,2175),(945,983,2045),(744,990,2324),(485,971,2405))
    fan('paint',f[2],f[1],nose[-1],tip,f[3])
    paint(tip,brow[-1],f[4],f[3])
    end = lamp('tail',tail,deck,(331,990,-2717),(720,990,-2687),
               (937,1002,-2425),(954,1097,-2230),(748,1120,-2650),(399,1120,-2670))
    fan('paint',r[2],r[1],tail[-1],end,r[3])
    paint(end,deck[-1],r[3])
    cowl = [(0,1163,1150),(465,1151,1094),(827,1125,914)]
    back = [(0,1210,-2632),(418,1205,-2622),(786,1194,-2505)]
    hood = [(0,1112,1640),(510,1107,1620),(822,1068,1520)]
    strip('paint',brow[:3],hood)
    strip('paint',hood,cowl)
    paint(brow[2],brow[3],f[4],hood[2])
    fan('paint',hood[2],f[4],f[5],A,cowl[2])
    strip('paint',back,deck[:3])
    fan('paint',D,back[-1],deck[2],deck[3],r[3],r[4],B)
    paint(B,r[4],r[5])
    front_glass = [(0,1715,426),(430,1707,400),(724,1640,275)]
    rear_glass = [(0,1750,-2350),(446,1740,-2344),(720,1685,-2270)]
    strip('glass',cowl,front_glass)
    strip('glass',back,rear_glass)
    roof = [(0,1805,-775),(474,1798,-775),(737,1754,-775)]
    strip('roof',front_glass,roof)
    strip('roof',roof,rear_glass)
    outline = [A,cowl[2],front_glass[2],roof[2],rear_glass[2],back[2],D,B]
    w = [(905,1163,745),(843,1375,488),(764,1585,205),
         (761,1645,-768),(759,1642,-1735),(862,1382,-1935),
         (899,1260,-1848),(915,1212,-1650)]
    strip('frame',outline+[A],w+[w[0]])
    fan('glass',w[7],*w[:7])

    # Each mirror has a painted cap, a flat reflecting face and a black
    # pedestal ending just inside the door skin.
    mirror = [(955,1200,502),(1109,1209,484),(1092,1350,486),(928,1341,502)]
    cap = [(962,1212,657),(1087,1232,625),(1075,1325,621),(941,1330,658)]
    foot = (910,1085,635)
    face('mirror',*mirror)
    strip('housing',mirror[1:],cap[1:])
    face('housing',*cap)
    fan('trim',foot,cap[0],cap[3],mirror[3],mirror[0],mirror[1],cap[1],cap[0])

    # Grille and lower valance sit on their corresponding bumper planes.
    def detail(tag,row,rake,offset,points):
        x0,h0,z0 = row[0]
        x1,_,z1 = row[1]
        face(tag,*[(x,h,min(front,z0+offset+(x-x0)*(z1-z0)/(x1-x0)+rake*(h-h0))) for x,h in points])
    # Twin kidneys, lower intake, bumper corners and exhaust surrounds.
    for group,offset,x0,x1,y0,y1 in [('metal',5,7,430,682,1015),('grille',7,28,411,703,995)]:
        detail(group,nose,0,offset,[(x0,y0+32),(x0+31,y0),(x1-83,y0),
            (x1,y0+90),(x1,y1-53),(x1-58,y1),(x0+34,y1),(x0,y1-36)])
    for x in (148,278):
        detail('metal',nose,0,9,[(x,706),(x+12,706),(x+12,992),(x,992)])
    detail('grille',nose,64/480,4,[(0,390),(438,390),(388,533),(0,533)])
    detail('grille',nose[1:],64/480,4,[(470,390),(745,390),(745,681),(620,667)])
    detail('accent',tail,-75/562,-4,[(0,775),(206,775),(230,915),(0,915)])
    for tag,z,x,h in [('metal',-4,148,58),('grille',-7,127,41)]:
        detail(tag,tail[1:],-75/562,z,[(570-x,540-h),(570+x-32,540-h),
            (570+x,540+h),(570-x+35,540+h)])
    finish = '47637a'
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
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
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
