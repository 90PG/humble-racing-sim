"""2019 MINI Countryman JCW ALL4 F60. Run in Blender with -- <output directory>.

Control points are in mm, X to the right in front view, Y up, Z forward.
The four orthographic reference images stay at their original aspect ratios.
"""
import json
import math
import sys
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import bpy
import numpy as np

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
q = math.pi/2


# u and v locate the intersection of the two-axle midpoint and the road
# in each view. Scale in px/m. See the measurement table in ../README.md.
views = [
    ('front',484,762,836/1.822,(q,0,0),(0,2.8,0)),
    ('rear',489,762,836/1.822,(q,0,2*q),(0,-2.8,0)),
    ('side',1041,754,1222/2.670,(q,0,q),(-1.2,0,0)),
    ('top',1059,477,1980/4.299,(0,0,q),(0,0,-.04))
]
def reference_planes(scene):
    refs = bpy.data.collections.new('F60 • MINI • five-door')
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
    code = 'F60'
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 165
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

    def strip(tag,a,b):
        for i in range(1,len(a)):
            fan(tag,a[i-1],a[i],b[i],b[i-1])

    # Sill, flared arch lips and recessed inner liners.
    def seat(sign,x,y):
        if sign>0:
            return (x,y,2066-.56*(x-485)-(y-610)*.54)
        return (x,y,-(2023-.40*(x-485)-(y-625)*25/475))

    def flank(z):
        if z==-1845: return seat(-1,877,1098)
        return (877,1045-.029*z,z)
    def base(z):
        return (877,165,z)
    def floor(z):
        return (480,165,z)
    A,D = flank(825),flank(-1845)
    F,R = (877,978,1335),flank(-1335)
    for sign,pole in [(1,F),(-1,R)]:
        def arch(width,r):
            return [(width,165,sign*(1335-r))]+[
                (width,345+r*math.sin(i*math.pi/6),sign*(1335-r*math.cos(i*math.pi/6)))
                for i in range(7)]+[(width,165,sign*(1335+r))]
        lip,well = arch(911,410),arch(480,410)
        edge = arch(877,510)
        for i in (3,4,5):
            edge[i]=(911,*edge[i][1:])
        strip('trim',edge,lip)
        strip('trim',lip,well)
        face('trim',*well)
        face('trim',floor(sign*825),edge[0],lip[0],well[0])
        face('trim',floor(sign*1845),edge[-1],lip[-1],well[-1])
        H=seat(1,877,876)
        for upper,chain in [(flank(sign*825),edge[1:5]),(D if sign<0 else H,edge[7:3:-1])]:
            fan('paint',upper,*chain,pole)
        face('trim',floor(sign*825),well[0],well[-1],floor(sign*1845),
             (0,165,sign*1845),(0,165,sign*825))
    paint(A,flank(-825),(877,345,-825),(877,345,825))
    face('trim',(877,345,825),(877,345,-825),base(-825),base(825))
    face('trim',base(825),base(-825),floor(-825),(0,165,-825),(0,165,825),floor(825))

    # Each lens shares its perimeter with the adjacent bonnet, wing and bumper.
    def end(sign,corner,points):
        front=sign>0
        length=2171 if front else 2128
        height=610 if front else 625
        lower=[(0,165,sign*(length-55)),(485,165,sign*(length-55)),(783,165,sign*(length-152)),base(sign*1845)]
        rim=[(0,509,sign*length),(485,509,sign*length),(807,509,sign*(length-110)),(877,345,sign*1845)]
        mid=[(0,height,sign*(length-105)),(485,height,sign*(length-105)),seat(sign,843,height)]
        strip('paint' if front else 'trim',lower,rim)
        strip("paint",rim,mid+[rim[-1]])
        paint(mid[-1],rim[-1],corner)
        fan('trim',floor(sign*1845),(0,165,sign*1845),*lower)
        upper=[(0,919,1899.14),seat(1,485,919),seat(1,788,947)] if front else [
            (0,1100,-1998),(485,1100,-1998),seat(-1,790,1100)]
        paint(mid[0],mid[1],upper[1],upper[0])
        a,b,c,d,e,f,g,h=[seat(sign,*xy) for xy in points]
        fan('paint',mid[1],upper[1],a,b,c,mid[2])
        fan('paint',mid[2],c,d,e,corner)
        fan('paint',corner,e,f,upper[2])
        fan('paint',upper[2],f,g,h,upper[1])
        paint(upper[1],h,a)
        fan('head' if front else 'tail',b,c,d,e,f,g,h,a)
        return upper

    nose=end(1,H,[(535,842),(525,782),(607,695),(775,695),
                  (831,741),(817,863),(769,914),(617,902)])
    tail=end(-1,D,[(618,979),(600,749),(627,712),(757,712),
                   (792,746),(772,980),(724,1034),(661,1034)])
    # Broad curved screens with a continuous side pane and black pillars.
    cowl=[(0,1033,1125),(465,1033,1085),(765,1033,981)]
    back=[(0,1100,-1998),(485,1100,-1998),(731,1100,-1876)]
    strip('paint',nose,cowl)
    paint(nose[2],H,F)
    paint(nose[2],F,cowl[2])
    paint(F,A,cowl[2])
    fan('paint',back[2],tail[2],D,R,flank(-825))
    paint(tail[1],tail[2],back[2])
    lintel=[(0,1460,530),(465,1460,482),(586,1460,440)]
    hatch=[(0,1400,-1695),(485,1400,-1660),(628,1400,-1630)]
    strip('glass',cowl,lintel)
    strip('glass',back,hatch)
    rail=[(645,1502,330),(665,1510,-240),(665,1504,-1210),(665,1472,-1560)]
    crown=[(0,1516,350),(0,1557,-240),(0,1548,-1210),(0,1495,-1610)]
    strip('roof',rail,crown)
    fan('roof',rail[0],lintel[2],lintel[1],lintel[0],crown[0])
    tip=[(0,1432,-1820),(655,1432,-1745)]
    strip('roof',[crown[-1],rail[-1]],tip)
    fan('roof',tip[1],rail[-1],hatch[2],hatch[1],hatch[0],tip[0])
    outer=[A,cowl[2],lintel[2],*rail,hatch[2],back[2],flank(-825)]
    # The rear quarter light steps down behind the rear door. Keep a
    # single pane across the side, with a shallow bow in both directions.
    def pane(y,z):
        x=810-.33*(y-1050)-.00027*(y-1230)**2-.000006*(z+510)**2
        return (x,y,z)
    w=[pane(y,z) for y,z in [
        (1051,757),(1436,222),(1447,-240),(1443,-942),(1431,-985),
        (1374,-1070),(1371,-1525),(1127,-1772),(1101,-825)]]
    door,quarter=pane(1250,-510),pane(1240,-1310)
    fan('glass',door,w[8],*w[:6],quarter,w[8])
    fan('glass',quarter,*w[5:])
    for i,j,k,l in [(0,1,0,2),(1,2,2,4),(2,3,4,5),(3,4,5,5),(4,5,5,5),
                    (5,6,5,6),(6,7,6,7),(7,8,7,8),(8,0,8,9)]:
        fan('hardtop' if i<8 else 'frame',w[i],*outer[k:l+1],w[j])
    face('frame',w[0],outer[9],outer[0])

    # Raised longitudinal roof rails taper into two mounts each.
    mounts=[(596,1494,250),(596,1474,-1440)]
    def rail_section(z):
        return [(572,1556,z),(620,1556,z),(596,1528,z),(572,1556,z)]
    first,last=rail_section(74),rail_section(-1230)
    strip('trim',first,last)
    fan('trim',mounts[0],*first)
    fan('trim',mounts[1],*last)

    mirror=[(x,h,524-.32*(x-825)) for x,h in
            [(859,1065),(982,1066),(1001,1116),(966,1190),(858,1179)]]
    cap=(902,1103,643)
    foot=(798,1024,632)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

    def inset(tag,z,xy,once=False):
        face(tag,*[(x,y,z(abs(x),y)) for x,y in xy],sides=(1,) if once else (1,-1))
    def opening(x,y):
        return 2073-(y-610)*.54
    inset('grille',opening,[(-477,614),(-510,661),(-406,798),(-319,820),
                            (319,820),(406,798),(510,661),(477,614)],True)
    def bumper(x,y):
        return 2177+(y-509)*55/344
    inset('grille',bumper,[(-410,243),(-362,463),(362,463),(410,243)],True)
    inset('grille',lambda x,y:bumper(x,y)-.336*(x-485),
          [(452,240),(486,445),(775,436),(746,244)])
    inset('accent',lambda x,y:-2028+(y-1100)*.052,
          [(-334,961),(-292,773),(292,773),(334,961)],True)
    inset('grille',lambda x,y:-2137-(y-509)*55/344+.34*(x-485),
          [(580+57*math.cos(i*math.pi/3),314+53*math.sin(i*math.pi/3)) for i in range(6)])
    finish='679498'
    colors = dict(paint=finish, frame=finish, roof="252931", housing="252931",
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  hardtop="252931", mirror="667785", grille='0b1016', accent='212832')
    mesh = bpy.data.meshes.new(code+' • 2019')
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
        return kind(f) not in ('accent','grille')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    # Reuse the triangle budget of the flat floor for the curved side glass.
    interior = [v for v in bm.verts if tuple(map(abs,game(v))) in (floor(825),floor(1845))]
    bmesh.ops.dissolve_verts(bm,verts=interior)
    bm.normal_update()
    # Merge coplanar faces at the centre plane.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
             and len(e.link_faces)==2 and kind(e.link_faces[0])==kind(e.link_faces[1])
             and e.calc_face_angle()<1e-4]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
              and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=unused)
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
        if not surface(f) and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='paint' and min(p[0] for p in tri)>500:
            assert f.normal.x>=-1e-5, ('inverted flank',tri)
        if group=='roof' and min(p[2] for p in tri)>-1630:
            assert f.normal.z>0, ('folded roof',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    supports = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            base = f if kind(f)=='trim' else g
            if {kind(f),kind(g)}=={'trim','roof'}:
                support = next(v for v in base.verts if (abs(game(v)[0]),*game(v)[1:]) in mounts)
                supports.add(game(support))
                continue
            assert 'trim' in (kind(f),kind(g)) and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(supports)==4, 'detached roof rail'
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert 450<=len(bm.faces)<=550, code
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

    assert abs(high[0]-low[0]-2.002)<1e-6
    assert abs(high[1]-low[1]-4.299)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.557)<1e-6
    obj = bpy.data.objects.new('MINI JCW ALL4',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2670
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
    outline = outer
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
    (out/'f60-mesh.mjs').write_text(
        '// MINI Countryman JCW ALL4，2019 年。由 reference/blueprints/MINI-F60-JCW/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1335。车顶和侧窗轮廓以米计。\n'
        'export const f60Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const f60Roofline='+profile(outline)+';\n'
        'export const f60SideGlass='+profile(window)+';\n')


export()
