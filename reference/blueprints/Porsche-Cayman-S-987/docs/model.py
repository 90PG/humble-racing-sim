"""Porsche Cayman S. python3 tools/blender-bg.py --factory-startup -P model.py -- output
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
front,rear = 2222,2150
q = math.pi/2
views = [
    ('front',130.5,174,224/1.801,(q,0,0),(0,2.6,0)),
    ('rear',130,178,225/1.801,(q,0,2*q),(0,-2.6,0)),
    ('side',286.5,175,302/2.415,(q,0,q),(-1.2,0,0)),
    ('top',286.5,128,547/4.372,(0,0,q),(0,0,-.05))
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

    # Two lens planes meet at the bumper fold. Continue both planes
    # down to the bumper crease to avoid a sliver under the wraparound.
    # DSC6146/6147: short inner return, rising brow and swept outer point.
    # Both halves follow the rake of the bumper above its crease.
    def brow(x,y):
        slope = .375 if x<=700 else 236/124
        return x,y,-1930+slope*(x-700)+1.25*(y-686)
    inboard,lens_break,outer = brow(495,690),brow(700,686),brow(824,686)
    heel,crest = brow(479,706),brow(612,812)
    crown,wrap,tip_outer = brow(700,840),brow(771,811),brow(824,776)

    # Trace the tailgate below the spoiler. Only the bumper sets rear overhang.
    tail = [(0,620,-rear),(437,620,-2111.125),(700,646,-1980),outer]

    # Front and plan views constrain the almond-shaped lens on one plane.
    def lens(x,y):
        return x,y,1910-.46*(x-530)-1.17*(y-600)
    light = [lens(x,y) for x,y in [
        (471,646),(500,612),(568,596),(658,605),(729,642),
        (762,700),(756,751),(711,801),(636,795),(551,750)]]
    # Plan view: a gentle turn from the flat centre, then a steeper
    # return around the outside of the intake to the wheel arch.
    nose = [(210,520,front),(365,520,2186),(610,520,2074),(723,520,1984),lens(790,596)]
    # Break the slope below the lamps before it flattens into the bonnet.
    # A common rake keeps each bevel planar as its height tapers outboard.
    roll_edge = [(x,y+rise,z-rise*51/48)
                 for (x,y,z),rise in zip(nose[:-1],(48,54,42,31))]
    bridge = (236.705,611,2100)
    centre = (0,717,1835)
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
    # Use the drawing station to set the slope without splitting the panel.
    hood = plane((338,647,2010),cowl[0],cowl[1])
    shoulder = (538,hood@[538,1260,1],1260)
    # Intersect the bonnet return and lens plane at a fixed lateral offset.
    dx,dz,k = hood-plane(light[0],light[1],j)
    inner_z = -(383*dx+k)/dz
    inner = (383,hood@[383,inner_z,1],inner_z)
    rising = plane(j,i,shoulder)
    top = plane(i,h,(724,863,axle))
    bevel = plane(h,g,(766,863,axle))
    ridge = station(rising,top)
    crown_front = station(top,bevel)
    cap = plane(ridge,crown_front,cowl_corner)
    A = (790,cap@[790,592,1],592)

    B = (789,891,-736)
    # Intersect the hatch edge with the inner lens, so the return from
    # the glass to the lamp stays planar on both sides of its diagonal.
    back = [(0,941,-1424),(393,927,-1390),(530,920,-1354)]
    deck = [(0,767,-1976),(437,767,-1937.125)]
    hatch = plane(back[1],back[2],deck[1])
    tip_inner = brow(529,(hatch@[529,brow(529,0)[2],1])/(1-1.25*hatch[1]))
    deck.append(tip_inner)
    # Intersect the two door planes along one uninterrupted shoulder.
    upper_door = plane(A,B,(834,754,0))
    def door_width(y):
        return 818+.035*(y-292)
    def waist(z):
        dx,dz,k = upper_door
        y = (dx*door_width(0)+dz*z+k)/(1-.035*dx)
        return door_width(y),y,z
    lower = [(818,292,520),(818,292,-625)]
    belt = [waist(690),waist(-768)]

    def on_side(panel,y,z):
        dx,dz,k = panel
        return ((y-dz*z-k)/dx,y,z)

    def intersection(a,b,c):
        delta = np.array([a,b])-c
        x,z = np.linalg.solve(delta[:,:2],-delta[:,2])
        return x,c@[x,z,1],z

    # Use the bumper skins, excluding both plates and the rear spoiler.
    front_rake = .17
    rear_rake = -.18
    chin = [(x,224,z-front_rake*(h-224)) for x,h,z in nose]
    def on_panel(row,rake,x,h):
        x0,h0,z0 = row[0]
        x1,h1,z1 = row[1]
        return z0+rake*(h-h0)+(x-x0)*(z1-z0-rake*(h1-h0))/(x1-x0)
    skirt = [(x,268,z+rear_rake*(268-h)) for x,h,z in tail]
    # The bumper turns directly at the lamp corner. The lower corner
    # slides inboard along the same plane to meet the wheel arch.
    skirt[-1] = (798,268,on_panel(tail[2:],rear_rake,798,268))

    # Arch lip, outer flare and recessed inboard wall. Local offsets run
    # from the bumper towards the door at both ends.
    def arch(sign):
        front_end = sign>0
        idx = 0 if front_end else 1
        x = 875 if front_end else 900.5
        # DSC6147: use a short, level crown instead of a single apex.
        rise = 724 if front_end else 730
        def arch_point(panel,h,dz):
            return on_side(panel,h,sign*(axle+dz))

        p4 = (x,rise,sign*(axle+(85 if front_end else 78)))
        shoulder = A if front_end else B
        corner = nose[-1] if front_end else outer
        lens_edge = g if front_end else tip_outer
        flank = plane(shoulder,belt[idx],p4)
        # Share one facet from the lamp to the lip and one below it.
        # The joint continues the lower lamp corner towards the wheel.
        curve = plane(corner,lens_edge,p4)
        if front_end:
            # DSC6132/6152: the front bumper joint stays almost level
            # below the lens. Turn into the arch below its upper bevel.
            p3 = arch_point(curve,610,293)
            roll = intersection(bevel,flank,curve)
            edge = plane(corner,chin[-1],p3)
            p2 = arch_point(edge,488,366)
        else:
            p3 = arch_point(curve,652,246)
            roll = intersection(flank,curve,np.array([0,0,924]))
            edge = plane(corner,skirt[-1],p3)
            p2 = arch_point(edge,535,345)
        p0,p1 = arch_point(edge,181,388),arch_point(edge,360,388)
        p5 = arch_point(flank,rise,-78)
        panel = plane(lower[idx],belt[idx],p5)
        p6 = arch_point(panel,652,-246)
        p7,p8 = arch_point(panel,535,-345),arch_point(panel,360,-388)
        p9 = (802,sill,sign*(axle-388))
        lip = [p0,p1,p2,p3,p4,p5,p6,p7,p8,p9]
        fan('paint',corner,p1,p2,p3)
        paint(p3,p4,roll,lens_edge,corner)
        paint(p4,p5,belt[idx],shoulder,roll)
        fan('paint',belt[idx],p5,p6,p7,p8)
        fan('paint',lower[idx],p9,p8,belt[idx])
        # Keep the outer lip. Two high corners span each wheel well.
        # Share a floor vertex across the axle, offset towards the
        # bumper for clearance at the taller end of the opening.
        toe = (0,sill,sign*(axle+(42 if front_end else 63)))
        end = (330,655 if front_end else 730,sign*(axle+480))
        door = (330,755,sign*(axle-480))
        fan('trim',end,toe,*lip[:5],door)
        face('trim',door,p4,p5)
        fan('trim',door,*lip[5:],toe)
        face('trim',toe,end,door)
        return lip,roll,toe

    f,front_roll,ft = arch(1)
    r,rear_roll,rt = arch(-1)
    paint(f[-1],*lower,r[-1])
    paint(*lower,belt[1],belt[0])
    paint(*belt,B,A)
    # Recess on the door ahead of the rear arch.
    face('grille',*((door_width(y)+3,y,z) for y,z in [
        (665,-587),(665,-744),(610,-730),(411,-551),(399,-461)]))

    # Bumper, bonnet and trunk stations are independent of the two lens
    # sweeps. The last point of each light is shared with the outer wing.
    def opposite(p):
        x,y,z=p
        return -x,y,z

    for edge,base,rim,toe in [(nose,chin,f,ft),(tail,skirt,r,rt)]:
        strip('paint',base,edge)
        paint(base[-1],edge[-1],rim[1],rim[0])
        fan('trim',toe,*base,rim[0])
    face('trim',ft,chin[0],opposite(chin[0]),sides=(1,))
    face('trim',ft,f[-1],r[-1],rt)

    # The bonnet crease lies inboard of the entire lamp.
    a,b,c,d,e,outer_edge,g,h,i,j = light
    face('head',*light)
    for low,high in [(chin[0],nose[0]),(nose[0],roll_edge[0]),(roll_edge[0],bridge)]:
        face('paint',low,high,opposite(high),opposite(low),sides=(1,))
    strip('paint',nose[:-1],roll_edge)
    face('paint',bridge,centre,opposite(bridge),sides=(1,))
    paint(roll_edge[0],roll_edge[1],bridge)
    paint(bridge,roll_edge[1],inner)
    paint(bridge,inner,centre)
    fan('paint',roll_edge[1],inner,b,c)
    fan('paint',c,*roll_edge[1:],nose[-1])
    paint(roll_edge[-1],nose[-2],nose[-1])
    fan('paint',nose[-1],c,d,e,outer_edge,g)
    fan('paint',inner,b,a,j)
    paint(inner,j,shoulder)
    strip('paint',[j,i,h,g],[shoulder,ridge,crown_front,front_roll])

    face('tail',inboard,lens_break,crown,crest,tip_inner,heel)
    face('tail',lens_break,outer,tip_outer,wrap,crown)
    # Match the height and sweep of both ends of the central bumper edge.
    paint(tail[0],tail[1],deck[1],deck[0])
    fan('paint',tail[1],inboard,heel,deck[1])
    paint(deck[1],heel,tip_inner)
    paint(tail[1],tail[2],lens_break,inboard)
    paint(tail[2],outer,lens_break)

    # Four independent panes. The lower corners of the front and rear
    # screens meet the sill of the window opening through the A/C pillars.
    paint(centre,inner,cowl[0])
    paint(inner,cowl[0],cowl[1])
    paint(inner,shoulder,cowl[1])
    paint(shoulder,cowl[1],cowl[2])
    paint(shoulder,ridge,cowl_corner)
    paint(ridge,crown_front,A,cowl_corner)
    paint(crown_front,front_roll,A)

    strip('paint',back,deck[:3])
    # DSC6130/6147: the shoulder drops gently behind the axle before
    # turning into the lamp. Carry the two lens edges up to the hatch
    # as flat strips. Their planes meet the shoulder at the C-pillar.
    haunch = on_side(plane(rear_roll,wrap,tip_outer),918,-1500)
    shoulder_plane = plane(rear_roll,B,haunch)
    D = intersection(plane(back[2],tip_inner,crest),plane(crest,crown,haunch),shoulder_plane)
    paint(back[2],tip_inner,crest,D)
    paint(D,crest,crown,haunch)
    paint(haunch,crown,wrap)
    paint(haunch,wrap,tip_outer,rear_roll)
    paint(haunch,rear_roll,B,D)
    front_glass = [(0,1226,214),(357,1215,200),(601,1178,163)]
    rear_glass = [(0,1237,-718),(354,1214,-737),(550,1168,-758)]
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
    # The side drawing has a short level roof, with the shoulders lower
    # than the centre. Two cross sections replace the pointed apex.
    leading = [(0,1305,-103),(577,1256,-103)]
    trailing = [(0,1305,-385),(577,1256,-385)]
    for screen_edge,row in [(front_glass,leading),(rear_glass,trailing)]:
        fan('roof',screen_edge[1],screen_edge[0],*row,screen_edge[2])
    strip('roof',leading,trailing)
    outline = [A,cowl[2],front_glass[2],leading[1],trailing[1],rear_glass[2],back[2],D,B]
    # One rear corner per side window. Keep the upper return in the
    # same plane as the trailing roof edge to avoid a diagonal highlight.
    tip = (705,1055,-868)
    upper = on_side(plane(trailing[1],rear_glass[2],tip),1177,-596)
    w = [(770,875,501),(700,1017,295),(635,1137,96),
         (609,1210,-196),upper,tip,(769,893,-624)]
    strip('frame',outline[:4],w[:4])
    face('frame',leading[1],trailing[1],w[3])
    face('frame',w[3],trailing[1],w[4])
    face('frame',trailing[1],w[4],rear_glass[2])
    face('frame',rear_glass[2],upper,tip)
    # Carry the lower edge of the side glass all the way to the hatch.
    # Put the thin sill return below the pillar, not through its highlight.
    corner = station(plane(rear_glass[2],back[2],tip),plane(tip,w[-1],D),-1160)
    face('frame',tip,rear_glass[2],back[2],corner)
    face('frame',corner,back[2],D)
    face('frame',tip,corner,D,w[-1])
    face('frame',w[-1],D,B)
    face('frame',B,A,w[0],w[-1])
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
        face(tag,*[(x,h,on_panel(row,rake,x,h)+offset) for x,h in points])
    # A single trapezoid crosses the flat centre of the bumper.
    face('grille',*((x,h,front+front_rake*(h-520)+3)
                    for x,h in [(-179,267),(179,267),(210,380),(-210,380)]),sides=(1,))
    # Split the original intake at the two folds in the bumper skin.
    def cut(x,a,b):
        return (x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))
    lo,lower_corner,upper_corner,outer_top,hi = (294,284),(610,298),(699,438),(656,497),(365,472)
    bottom = cut(hi[0],lo,lower_corner)
    top_edge = cut(lower_corner[0],hi,outer_top)
    detail('grille',nose,front_rake,3,[lo,bottom,hi])
    detail('grille',nose[1:],front_rake,3,[bottom,lower_corner,top_edge,hi])
    detail('grille',nose[2:],front_rake,3,[lower_corner,upper_corner,outer_top,top_edge])
    detail('accent',tail,rear_rake,-1.5,[(0,426),(281,426),(309,578),(0,578)])
    detail('grille',tail,rear_rake,-5,[(0,269),(138,269),(159,399),(0,399)])
    detail('grille',tail,rear_rake,-5,[(181,294),(437,294),(437,363),(210,372)])
    detail('grille',tail[1:],rear_rake,-5,[(437,294),(601,294),(564,355),(437,363)])
    for radius,depth,tag in [(57,-9,'metal'),(42,-13,'grille')]:
        detail(tag,tail,rear_rake,depth,[(65+radius*math.cos(i*math.pi/3),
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
    assert len(bm.faces)<=500, code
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
    pane = [[glass_normals[p].round(6).tolist() for p in tri] for tri in triangles['glass']]
    (out/'glass-normals.json').write_text(json.dumps(pane))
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
