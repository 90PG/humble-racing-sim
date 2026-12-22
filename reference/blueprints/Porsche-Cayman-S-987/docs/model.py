"""Porsche Cayman S. blender -b --factory-startup -P model.py -- output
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
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/'cayman987'
out.mkdir(parents=True,exist_ok=True)
car,code,label = 'cayman987','987','Cayman S 2006'
axle,length,height = 1207.5,4372,1305
front,rear = 2250,2122
q = math.pi/2
views = [
    ('front',130.5,174,224/1.801,(q,0,0),(0,2.6,0)),
    ('rear',130,178,225/1.801,(q,0,2*q),(0,-2.6,0)),
    ('side',286.5,175,302/2.415,(q,0,q),(-1.2,0,0)),
    ('top',5+547*front/length,128,547/4.372,(0,0,q),(0,0,-.05))
]

def reference_planes(scene):
    refs = bpy.data.collections.new('987 • 2006')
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
    sill = 150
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

    # Two lens planes share a horizontal lower edge. Continue both planes
    # down to the bumper crease to avoid a sliver under the wraparound.
    inboard,lens_break,outer = (460,686,-2020),(700,686,-1930),(824,686,-1694)
    tip_inner,crown,tip_outer = (529,806,-1844.125),(700,834,-1745),(824,776,-1581.5)
    # Extend the inboard lens edge down to the bumper at x=437. This
    # leaves a single planar triangle between the lamp and boot lid.
    tail = [(0,646,-rear),(437,646,-2078.625),(700,646,-1980),(824,646,-1744)]
    deck = [(0,793,-2055),(437,793,-2011.625),tip_inner]

    # Front and plan views constrain the almond-shaped lens on one plane.
    def lens(x,y):
        return x,y,1910-.46*(x-530)-1.17*(y-600)
    light = [lens(x,y) for x,y in [
        (471,646),(500,612),(568,596),(658,605),(729,642),
        (762,700),(754,762),(705,801),(636,795),(551,750)]]
    nose = [(0,560,front),(418,560,2134),(699,560,2004.74),lens(805,596)]
    corner = (338,627,2010)
    # Carry each lens edge back to a separate rail over the axle.
    # Intersect adjacent flat panels at a given longitudinal station.
    def plane(p,q,r):
        x,y,z = np.array([p,q,r]).T
        return np.linalg.solve(np.array([x,z,np.ones(3)]).T,y)
    def station(first,second,z=axle):
        dx,dz,offset = first-second
        x = -(offset+dz*z)/dx
        return (x,first@[x,z,1],z)

    g,h,i,j = light[6:]
    cowl_corner = (676,865,745)
    # A crowned bonnet falls into the shut line on either side. Intersect
    # its outer panel with the lamp plane so the narrow return stays flat.
    cowl = [(0,901,937),(411,888,883),cowl_corner]
    hood = plane(corner,cowl[0],cowl[1])
    shoulder = (538,hood@[538,1260,1],1260)
    inner = station(hood,plane(light[0],light[1],j),1926)
    rising = plane(j,i,shoulder)
    top = plane(i,h,(724,863,axle))
    bevel = plane(h,g,(748,863,axle))
    ridge = station(rising,top)
    crown_front = station(top,bevel)
    cap = plane(ridge,crown_front,cowl_corner)
    A = (790,cap@[790,592,1],592)

    fender_end=(812,815,779)

    # Arch lip, outer flare and recessed inboard wall. Local offsets run
    # from the bumper towards the door at both ends.
    def arch(sign):
        x = 875 if sign>0 else 900.5
        outside = [(x-49,181,388),(x-20,360,388),(x-9,533,348),
                   (x-3,677,215),(x,739,0),(x-4,677,-215),
                   (x-15,533,-348),(x-29,360,-388),(x-55,sill,-388)]
        flare = [(x-63,196,433),(x-28,399,433),(x-20,562,399),
                 (x-41,748,253),(x-63,818,0),(x-54,786,-252),
                 (x-42,620,-397),(x-55,422,-452),(792,sill,-466)]
        def points(row):
            return [(x,h,sign*(axle+dz)) for x,h,dz in row]
        lip = points(outside)
        rim = points(flare)
        if sign>0:
            flank = plane(g,lip[3],lip[4])
            roll = station(bevel,flank)
            rim[:8]=[lip[0],lip[1],nose[3],g,roll,*lip[5:8]]
        else:
            rim[:5]=[(827,252,-1640),(868,431,-1640),outer,
                     tip_outer,(825,916,-1207.5)]
        inside = [(425,h,z) for x,h,z in lip]
        if sign>0:
            strip('paint',lip[1:5],rim[1:5])
            paint(roll,lip[4],fender_end)
            paint(lip[4],lip[5],fender_end)
            paint(lip[7],lip[8],rim[8])
        else:
            strip('paint',lip,rim)
        strip('trim',lip,inside)
        fan('trim',inside[0],*inside[1:])
        return rim,[rim[0],lip[0],inside[0],inside[-1],lip[-1],rim[-1]]

    f,ff = arch(1)
    r,rr = arch(-1)
    B = (789,891,-736)
    D = (733,899.342,-1456)
    lower = [(801,232,665),(801,232,-665)]
    belt = [(822.5,683,705),(841,699,-703)]
    paint(f[8],*lower,r[8])
    paint(*lower,belt[1],belt[0])
    paint(*belt,B,A)
    for a,L,H,T in [(f,lower[0],belt[0],A),(r,lower[1],belt[1],B)]:
        fan('paint',L,a[8],a[7],H)
        end = (fender_end,T) if a is f else (T,)
        fan('paint',H,a[7],a[6],a[5],*end)
    # Recess on the door ahead of the rear arch.
    face('grille',(853,666,-548),(861,661,-735),(853,537,-718),
         (839,405,-553),(836,394,-438))

    # Bumper, bonnet and trunk stations are independent of the two lens
    # sweeps. The last point of each light is shared with the outer wing.
    def opposite(p):
        x,y,z=p
        return -x,y,z

    def bumper(edge,base,a,floor):
        strip('paint',base,edge)
        paint(base[-1],edge[-1],a[1],a[0])
        # Use the existing wheel well corners to span the underside.
        fan('trim',floor[2],*base,*floor[:2])
        face('trim',base[0],floor[2],opposite(floor[2]),sides=(1,))
        face('trim',*floor[3:])

    chin = [(x,201,z-53*(h-201)/359) for x,h,z in nose]
    bumper(nose,chin,f,ff)
    skirt = [(x,268,z+91) for x,h,z in tail]
    bumper(tail,skirt,r,rr)
    floor = [ff[2],ff[3],rr[3],rr[2]]
    for a,b in zip(floor,floor[1:]):
        face('trim',a,b,opposite(b),opposite(a),sides=(1,))
    face('trim',ff[3],f[8],r[8],rr[3])

    # The bonnet crease lies inboard of the entire lamp.
    a,b,c,d,e,outer_edge,g,h,i,j = light
    face('head',*light)
    paint(nose[0],nose[1],corner)
    face('paint',nose[0],corner,opposite(corner),sides=(1,))
    fan('paint',nose[1],corner,inner,b,c)
    # Keep the bumper crease horizontal from the low point to the corner.
    # The lens rises away from it, with the intervening paint on the lens plane.
    paint(nose[1],nose[2],nose[3],c)
    fan('paint',nose[3],c,d,e,outer_edge,g)
    fan('paint',inner,b,a,j)
    paint(inner,j,shoulder)
    strip('paint',[j,i,h,g],[shoulder,ridge,crown_front,f[4]])

    face('tail',inboard,lens_break,crown,tip_inner)
    face('tail',lens_break,outer,tip_outer,crown)
    paint(tail[0],tail[1],deck[1],deck[0])
    paint(tail[1],inboard,deck[1])
    paint(inboard,tip_inner,deck[1])
    paint(tail[1],tail[2],lens_break,inboard)
    paint(tail[2],tail[3],outer,lens_break)
    paint(tail[3],r[1],outer)

    # Four independent panes. The lower corners of the front and rear
    # screens meet the sill of the window opening through the A/C pillars.
    back = [(0,941,-1424),(393,927,-1390),(530,920,-1331)]
    face('paint',corner,cowl[0],opposite(corner),sides=(1,))
    paint(corner,cowl[0],cowl[1])
    paint(corner,inner,shoulder,cowl[1])
    paint(shoulder,cowl[1],cowl[2])
    paint(shoulder,ridge,cowl_corner)
    blend=plane(crown_front,f[4],fender_end)
    peak=station(cap,blend,766)
    paint(ridge,crown_front,peak,cowl_corner)
    paint(cowl_corner,peak,A)
    paint(crown_front,f[4],fender_end,peak)
    paint(peak,fender_end,A)

    strip('paint',back,deck[:3])
    fan('paint',D,back[-1],tip_inner,crown,tip_outer,r[4],B)
    paint(B,r[4],r[5])
    front_glass = [(0,1226,214),(357,1215,200),(601,1178,163)]
    rear_glass = [(0,1237,-718),(354,1222,-706),(605,1183,-684)]
    # Three intermediate points per screen. Preserve the complete perimeter
    # and taper the fore-aft crown towards the pillars.
    def screen(bottom,top,rise):
        mid = [(x,y+offset,z) for (x,y,z),offset in
               zip((np.array(bottom[:2])+top[:2])/2,(rise,rise*.85))]
        strip('glass',bottom[:2],mid)
        strip('glass',mid,top[:2])
        fan('glass',mid[1],bottom[1],bottom[2],top[2],top[1])
    screen(cowl,front_glass,24)
    screen(back,rear_glass,22)
    roof = [(0,1305,-254),(360,1296,-254),(577,1254,-254)]
    strip('roof',front_glass,roof)
    strip('roof',roof,rear_glass)
    outline = [A,cowl[2],front_glass[2],roof[2],rear_glass[2],back[2],D,B]
    w = [(770,875,501),(700,1017,295),(635,1137,96),
         (609,1200,-196),(627,1172,-596),(690,1091,-854),
         (720,1021,-874),(769,893,-624)]
    strip('frame',outline+[A],w+[w[0]])
    fan('glass',(705,1040,-170),*w,w[0])

    # Each mirror has a painted cap, a flat reflecting face and a black
    # pedestal ending just inside the door skin.
    mirror = [(853,878,283),(978,884,246),(967,985,250),(857,981,282)]
    cap = [(862,888,426),(946,907,393),(941,972,395),(863,975,425)]
    foot = (787,823,415)
    face('mirror',*mirror)
    strip('housing',mirror[1:],cap[1:])
    face('housing',*cap)
    fan('trim',foot,cap[0],cap[3],mirror[3],mirror[0],mirror[1],cap[1],cap[0])

    # Grille and lower valance sit on their corresponding bumper planes.
    def detail(tag,row,rake,offset,points):
        x0,h0,z0 = row[0]
        x1,_,z1 = row[1]
        face(tag,*[(x,h,z0+offset+(x-x0)*(z1-z0)/(x1-x0)+rake*(h-h0)) for x,h in points])
    detail('grille',nose,53/359,3,[(0,267),(221,267),(270,385),(0,385)])
    detail('grille',nose,53/359,3,[(294,284),(418,284),(418,497),(354,472)])
    detail('grille',nose[1:],53/359,3,[(418,284),(632,298),(699,438),(656,497),(418,497)])
    detail('accent',tail,-91/378,-4,[(0,426),(281,426),(309,592),(0,592)])
    detail('grille',tail,-91/378,-5,[(0,269),(138,269),(159,399),(0,399)])
    detail('grille',tail,-91/378,-5,[(181,294),(437,294),(437,363),(210,372)])
    detail('grille',tail[1:],-91/378,-5,[(437,294),(601,294),(564,355),(437,363)])
    for radius,depth,tag in [(57,-9,'metal'),(42,-13,'grille')]:
        detail(tag,tail,-91/378,depth,[(65+radius*math.cos(i*math.pi/3),
                 335+radius*.84*math.sin(i*math.pi/3)) for i in range(6)])

    finish = 'd8ad29'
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
            if abs(c.y)<1.2:
                outward = f.normal.x*c.x
            else:
                outward = f.normal.y*c.y
            if outward<0:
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
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==900.5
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

    assert abs(high[0]-low[0]-1.956)<1e-6
    assert abs(high[1]-low[1]-length/1000)<1e-6, (low,high)
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-height/1000)<1e-6
    obj = bpy.data.objects.new('Porsche '+label,mesh)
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
        '// 美规 Porsche '+label+'。由 reference/blueprints/Porsche-Cayman-S-987/docs/model.py 导出。\n'
        '// 顶点单位 mm，车头 +Z，前后轴 Z = ±'+str(axle)+'。车顶和侧窗轮廓单位 m。\n'
        'export const '+car+'Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const '+car+'Roofline='+profile(outline)+';\n'
        'export const '+car+'SideGlass='+profile(window)+';\n')


export()
