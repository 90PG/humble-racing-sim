"""2004 Toyota Crown Majesta C-type UZS186. Run in Blender with -- <output directory>.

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
# Watabe car15.pdf, p. 1. Extract at 8 px/pt with watabe.py.
views = [
    ('front',(453.96-388)*8,(215.88-126)*8,101.76*8/1.795,(q,0,0),(0,2.8,0)),
    ('rear',(453.96-388)*8,(371.52-282)*8,101.76*8/1.795,(q,0,2*q),(0,-2.8,0)),
    ('side',(178.56-35)*8,(371.52-282)*8,161.76*8/2.850,(q,0,q),(-1.2,0,0)),
    ('top',(48.24-35+280.56*2300/4950)*8,(165-103)*8,280.56*8/4.950,(0,0,q),(0,0,-.04))
]


def reference_planes(scene):
    refs = bpy.data.collections.new('UZS186 • Watabe car15.pdf • S180 four-door')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(folder/'watabe'/(name+'.png')))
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


def solve(fn,lo=0,hi=1000):
    a,b=fn(lo),fn(hi)
    return lo+(hi-lo)*a/(a-b)

class End:
    # Each facet is given by one surveyed point and the two slopes of the
    # plane in front/rear view. Adjacent paint and glass use its intersections.
    def __init__(self,sign,*planes):
        self.sign,self.planes=sign,planes

    def point(self,i,x,h):
        x0,y0,d,rake,lean=self.planes[i]
        return x,h,self.sign*(d+rake*(x-x0)+lean*(h-y0))

    def joint(self,i,h):
        x=solve(lambda x:self.point(i-1,x,h)[2]-self.point(i,x,h)[2])
        return self.point(i,x,h)

    def edge(self,plane,height):
        def error(z):
            h=height(z) if callable(height) else height
            return z-self.point(-1,plane(z,h),h)[2]
        z=self.sign*1600
        for i in range(3):
            z=solve(error,z,z+1)
        h=height(z) if callable(height) else height
        return plane(z,h),h,z

def intersect(a,b,c,line):
    # Plane through three points. The lamp seat has no horizontal edge.
    u,v,w = (q-p for p,q in zip(a,b))
    r,s,t = (q-p for p,q in zip(a,c))
    normal = (v*t-w*s,w*r-u*t,u*s-v*r)
    def error(h):
        return sum(n*(q-p) for n,p,q in zip(normal,a,line(h)))
    return line(500+100*error(500)/(error(500)-error(600)))


def width_datum(z):
    return 861-.043*z


def flank(z,h):
    # Full width at the belt, turning in beyond either wheel arch.
    taper = .099*max(z-1655,0)-.076*min(z+1655,0)
    return 897.5-taper+.061*(h-width_datum(z))


def side(z,h):
    return flank(z,h),h,z


def shoulder(z,h):
    return 897.5-.75*(h-width_datum(z))


def belt(z):
    y = 963-.033*z
    return shoulder(z,y),y,z


def pillar(z,h):
    x,y,z = belt(z)
    return x-.493*(h-y),h,z


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    code = 'UZS186'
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


    # Project both sets of lenses onto the surrounding sheet metal.
    # Lamp seats and bumpers sweep back independently in plan.
    nose = End(1,(408,620,2148,0,-.77),(408,620,2148,-.33,-.77),
               (620,620,2078.04,-.56,-.77))
    tail = End(-1,(373,750,2583,0,-.39),(373,750,2583,-.38,-.39),
               (785,750,2352,-1.135,-.725))
    A,D = belt(924),belt(-1825)
    # The door crease starts behind the front axle and flattens near the tail.
    W,M,K = side(1290,774),side(-59,844),side(-1655,888)
    F = side(1655,width_datum(1655))
    P,R = nose.edge(flank,765),tail.edge(flank,896)
    front_rim = [(0,475,2300),(265,475,2300),(620,475,2182.85)]
    rear_bend = tail.joint(2,650)
    rear_rim = [(0,578,-2650),(373,578,-2650),
                (rear_bend[0],578,rear_bend[2]-28)]

    def shelf(end,rim,height):
        # Carry the creases under each lamp through to the bumper.
        a = end.point(0,0,height)
        b = end.joint(1,height)
        c = end.joint(2,height)
        d = end.edge(flank,height)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        corner = intersect(c,d,rim[2],lambda t:side(end.sign*1300+t*end.sign,rim[0][1]))
        rim.append(corner)
        paint(c,d,corner,rim[2])
        return a,b,c,d

    front_low = shelf(nose,front_rim,549)
    rear_low = shelf(tail,rear_rim,650)

    def lights(tag,low,high,bottom,top,ledge,split=None):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            if i==2 and split is not None:
                j = hi.index(split)
                paint(high[i],*hi[:j+1])
                paint(*hi[j:],high[i+1],ledge)
            else:
                paint(high[i],*hi,high[i+1],*([ledge] if i==2 else []))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    # Use the entire clear cover. The brow dips between the high outboard
    # crown and the shorter inboard shoulder. The inner U is part of the lens.
    f0,f1 = nose.point(0,0,811),nose.joint(1,811)
    ridge = nose.point(2,757,840)
    # The leading bevel meets both lamp seats in one plane.
    rib = (450,871,ridge[2])
    f2 = intersect(f1,rib,ridge,lambda h:nose.joint(2,h))
    return_edge = nose.point(2,861,802)
    a,b = nose.joint(2,624),nose.joint(2,782)
    lights('head',front_low,(f0,f1,f2,P),[
        [nose.point(1,436,631),nose.point(1,449,616),a],
        [a,nose.point(2,819,633),nose.point(2,826,643)]
    ],[
        [nose.point(1,463,685),nose.point(1,499,727),nose.point(1,548,760),b],
        [b,nose.point(2,680,810),nose.point(2,720,831),ridge,
         nose.point(2,789,821),nose.point(2,813,795),nose.point(2,828,754)]
    ],return_edge,split=ridge)

    # Tall, slanted quarter lamps. Leave a broad painted boot lid inboard.
    back = [(0,1104,-1992),(412,1104,-1992),(703,1085,-1888)]
    r0,r1 = tail.point(0,0,1054),tail.joint(1,1054)
    corner = tail.edge(shoulder,1062)
    r2 = intersect(back[1],r1,corner,lambda h:tail.joint(2,h))
    # The boot cut climbs outboard. The lower return stays well aft
    # of the upper tip so the whole lens leans forwards in side view.
    a = tail.joint(2,703)
    b = tail.joint(2,solve(lambda y:tail.joint(2,y)[0]-(509+.67*(y-767))))
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,461,703),a],
        [a,tail.point(2,757,706),tail.point(2,779,724),tail.point(2,785,749)]
    ],[
        [tail.point(1,509,767),b],
        [b,tail.point(2,615,924),tail.point(2,644,948),tail.point(2,669,957),tail.point(2,735,957),
         tail.point(2,765,945),tail.point(2,781,914),tail.point(2,785,870)]
    ],corner)

    def rear_floor(z):
        return sill-.075*(z+1033)

    def lower_edge(rim,rake,floor):
        def base(p):
            x,h,z = p
            d = solve(lambda t:t-z-rake*(floor(t)-h))
            return x,floor(d),d
        low = list(map(base,rim[:-1]))
        z0 = 1240 if rim[0][2]>0 else -2400
        low.append(intersect(*rim[-2:],low[-1],lambda t:side(z0+t,floor(z0+t))))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],low[i+1],low[i])
        return low

    recess = lower_edge(front_rim,.111,lambda z:223)
    toe = lower_edge(recess,.68,lambda z:sill)
    heel = lower_edge(rear_rim,-.154,rear_floor)

    # A closed liner inside each opening. The axle and tyre sizes stay fixed.
    # The inner walls clear the full steering sweep, including at 40 mm drop.
    def arch(z,profile,inside):
        lip = [side(z+dz,h) for dz,h in profile]
        j = -1 if z>0 else 0
        x,h,t = lip[j]
        seam = side(t,494-.008*t)
        step = (seam[0]-8,seam[1]-28,t)
        lip[j] = (step[0]-.105*(step[1]-sill),h,t)
        path = list(lip)
        if z>0:
            path[-1:-1] = [seam,step]
        else:
            path[1:1] = [step,seam]
        a,b = [(inside,h,t) for x,h,t in (lip[0],lip[-1])]
        crown = (185 if z>0 else 197,902 if z>0 else 962,z)
        front,back = (1,5) if z>0 else (3,7)
        fan('trim',a,*path[:front+1],crown)
        fan('trim',b,*path[:back-1:-1],crown)
        fan('trim',crown,*path[front:back+1])
        face('trim',a,b,crown)
        return lip,[lip[0],a,b,lip[-1]],seam,step

    fw,ff,fs,ft = arch(1425,[(392,sill),(381,495),(230,663),(0,728),(-230,663),(-381,495),(-392,sill)],212)
    rw,rf,rs,rt = arch(-1425,[(392,sill),(376,512),(230,662),(0,726),
                           (-230,662),(-376,512),(-392,rear_floor(-1817))],234)
    # Long straight door skin. Share the change of plane with the first
    # edge of each arch instead of splitting the quarter diagonally.
    paint(front_rim[-1],front_low[-1],P,F,*fw[2::-1],toe[-1],recess[-1])
    paint(F,W,M,K,*rw[4:0:-1],rs,fs,*fw[5:1:-1])
    # Fold the door skin along the lower crease and tuck the sill in.
    paint(fs,rs,rt,ft)
    paint(ft,rt,rw[0],fw[-1])
    paint(K,R,rear_low[-1],rear_rim[-1],heel[-1],*rw[:3:-1])
    # The bonnet shut line starts at the actual crown of the clear lens.
    brow = (754,922,1400)
    # Carry the outer lamp edge back to the A-pillar alongside the shut line.
    wing = (865,832,1655)
    shoulder_mid = (841,886,1400)
    fan('paint',wing,return_edge,P,F,W,shoulder_mid,brow,ridge,return_edge)
    paint(brow,shoulder_mid,A)
    paint(shoulder_mid,W,A)
    paint(A,W,M)
    paint(A,M,D)
    fan('paint',D,M,K,R,corner)
    face('trim',*toe,*ff,*rf[:2],(0,sill,-1033))
    face('trim',(0,sill,-1033),*rf[1:],*heel[::-1])

    # Transverse folds roll the broad centre down to the grille. Continue
    # the same side slope across the first two panels, without a diagonal.
    rise = (0,rib[1],rib[2])
    base = (0,1012,1045)
    # Intersect the long centre plane with the side panel so the crease
    # runs outwards all the way to the screen.
    centre = intersect(rise,rib,base,lambda h:(0,h,brow[2]))
    waist = intersect(rib,ridge,brow,lambda x:(x,centre[1],brow[2]))
    inner = intersect(rise,rib,base,lambda h:(530,h,1005))
    cowl = [base,inner,(732,967,910)]
    paint(f0,f1,rib,rise)
    paint(f1,f2,ridge,rib)
    paint(rise,rib,waist,inner,base)
    paint(rib,ridge,brow,waist)
    fan('paint',brow,waist,inner,cowl[2],A)

    wind = [(0,1384,305),pillar(243,1350)]
    def screen(bottom,top,centre,outer):
        # A second row across the glass carries the crown out to both sides.
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        if bottom is cowl:
            face('glass',bottom[1],bottom[2],top[1])
            face('glass',bottom[1],top[1],outer)
            face('glass',outer,top[1],top[0])
        else:
            fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    screen(cowl,wind,(0,1212,689),(424,1204,637))
    peak = [(0,1457,-65),(0,1465,-612)]
    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))
    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])
    rear_top = (0,1387,-1310)
    a5 = roof_edge(peak[1],a4,rear_top,-1010)
    lintel = [rear_top,intersect(peak[1],a4,rear_top,lambda h:(566,h,-1264))]
    screen(back,lintel,(0,1268,-1655),(401,1265,-1621))
    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)
    face('roof',peak[1],a4,a5,lintel[1],lintel[0])

    w = [pillar(z,h) for z,h in [
        (819,960),(568,1119),(260,1288),(-82,1373),(-612,1392),
        (-963,1352),(-1164,1260),(-1320,1128),(-1382,1034)]]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[8],w[7],w[6])
    face('frame',D,A,w[0],w[8])
    face('frame',cowl[-1],A,a2)
    fan('frame',a5,lintel[1],back[-1],D)
    def bow(z,h):
        return pillar(z,h)[0]+12,h,z
    p,t = bow(102,1112),bow(-760,1198)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[8],t)
    fan('glass',t,*w[3:])
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])

    paint(back[0],back[1],r1,r0)
    paint(back[1],r1,r2,corner)

    # Door mirrors mounted just below the leading tips of the side windows.
    mirror = [(x,h,628-.44*(x-840)) for x,h in
              [(853,966),(1014,974),(1003,1093),(846,1095)]]
    cap = (921,1040,761)
    foot = (805,949,833)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

    # Openings follow each bumper plane separately.
    def inset(group,project,outline,offset,sides=(1,-1)):
        face(group,*[(x,y,project(x,y)+offset) for x,y in outline],sides=sides)

    def panel(rim,rake):
        def depth(x,h):
            x = abs(x)
            for a,b in zip(rim,rim[1:]):
                if x<=b[0]:
                    return a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])+rake*(h-a[1])
            raise ValueError(x)
        return depth

    fore = panel(front_rim,.111)
    aft = panel(rear_rim,-.154)
    one = (1,)
    def grille(x,h):
        return nose.point(0,x,h)[2]

    # One plain opening, with no emblem, surround or slats.
    inset('grille',grille,[(-395,777),(-340,630),(-262,581),(0,558),
                          (262,581),(340,630),(395,777)],4,one)
    inset('grille',fore,[(-265,275),(265,275),(265,398),(-265,398)],4,one)
    inset('grille',fore,[(265,275),(451,275),(393,398),(265,398)],4)
    inset('grille',fore,[(620,277),(738,293),(767,388),(620,388)],4)
    # Keep the number plate recess and the two exhaust silhouettes plain.
    def boot(x,h):
        return tail.point(0,x,h)[2]
    inset('accent',boot,[(-320,920),(-234,701),(234,701),(320,920)],-5,one)
    inset('grille',aft,[(561+70*math.cos(i*math.pi/3),335+44*math.sin(i*math.pi/3))
                        for i in range(6)],-6)
    finish = 'bfc3c4'

    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832')
    mesh = bpy.data.meshes.new(code+' • 2004.07')
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        if group!='glass' and len(poly.vertices)>3:
            # Flat plates must stay coplanar before splitting into triangles.
            points = [mesh.vertices[i].co for i in poly.vertices]
            assert max(abs((p-points[0]).dot(poly.normal)) for p in points)<.00001, (group,points)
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
    # Remove only vertices on straight edges through the centre plane.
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
        assert a<0 and 4*a*c>b*b, 'inward curved glass'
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
                        assert edge.is_convex, ('inverted glass crease',game(edge.verts[0]))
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
            assert {kind(f),kind(g)}=={'trim','frame'} and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert 450<=len(bm.faces)<=550, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==897.5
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

    assert abs(high[0]-low[0]-2.028)<1e-6
    assert abs(high[1]-low[1]-4.950)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.465)<1e-6
    obj = bpy.data.objects.new('Toyota Crown Majesta C-type • JDM',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2850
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
        path = '//../watabe/'+ref.name+'.png'
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    outline = [A,cowl[-1],a2,a3,a4,a5,lintel[1],back[-1],D]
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
    (out/'uzs186-mesh.mjs').write_text(
        '// 日规 Crown Majesta C-type，2004 年。由 reference/blueprints/Toyota-Crown-Majesta-S180/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1425。车顶和侧窗轮廓以米计。\n'
        'export const uzs186Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const uzs186Roofline='+profile(outline)+';\n'
        'export const uzs186SideGlass='+profile(window)+';\n')


export()
