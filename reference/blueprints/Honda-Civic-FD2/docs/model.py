"""2007 Honda Civic Type R FD2. Run in Blender with -- <output directory>.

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
    ('front',185,269,306/1.770,(q,0,0),(0,2.5,0)),
    ('rear',185,268,306/1.770,(q,0,2*q),(0,-2.5,0)),
    ('side',410.5,270,466/2.700,(q,0,q),(-1.2,0,0)),
    ('top',24+782*2240/4540,191.5,782/4.540,(0,0,q),(0,0,-.04))
]


def reference_planes(scene):
    refs = bpy.data.collections.new('FD2 • The-Blueprints 20017 • 2007 four-door')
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


def crease(z):
    return 856-.060*z


def flank(z,h):
    # Full width at the belt, turning in beyond either wheel arch.
    taper = .107*max(z-1568,0)-.093*min(z+1350,0)
    return 885-taper+.053*(h-crease(z))


def side(z,h):
    return flank(z,h),h,z


def shoulder(z,h):
    return 885-.78*(h-crease(z))


def belt(z):
    y = 944-.054*z
    return shoulder(z,y),y,z


def pillar(z,h):
    x,y,z = belt(z)
    return x-.474*(h-y),h,z


def crease_edge(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    code = 'FD2'
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 160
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
    nose = End(1,(405,620,2116,0,-.62),(405,620,2116,-.67,-.62),
               (665,620,1941.8,-1.17,-.62))
    tail = End(-1,(277,780,2210,0,-.16),(277,780,2210,-.102,-.16),
               (667,780,2170.22,-1.42,-.16))
    A,D = belt(1080),belt(-1660)
    F,K = side(1568,crease(1568)),side(-1350,crease(-1350))
    P,R = [e.edge(flank,crease_edge) for e in (nose,tail)]
    front_rim = [(0,425,2240),(256,425,2240),(590,425,2140),(736,425,2042)]
    rear_rim = [(0,586,-2300),(461,586,-2300),(682,586,-2258),(767,586,-2187)]

    def shelf(end,rim,height,outer):
        a = end.point(0,0,height)
        b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
        c = end.joint(2,495 if end.sign>0 else 661)
        d = end.edge(flank,outer)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2])
        paint(b,rim[2],rim[1])
        paint(c,rim[2],rim[3])
        corner = intersect(c,d,rim[3],lambda t:side(end.sign*1300+t*end.sign,rim[0][1]))
        rim.append(corner)
        paint(c,d,corner,rim[3])
        return a,b,c,d

    front_low = shelf(nose,front_rim,475,509)
    rear_low = shelf(tail,rear_rim,666,666)

    def lights(tag,low,high,bottom,top,ledge):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*([ledge] if i==2 else []))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    # Slim swept lenses. Keep the kink at the bottom of each headlamp
    # and a high outside corner where the white lens meets the fender.
    f0,f1,f2 = nose.point(0,0,665),nose.joint(1,665),nose.joint(2,716)
    ridge = nose.edge(shoulder,789)
    a,b = nose.joint(2,542),nose.joint(2,696)
    tip = nose.point(2,830,711)
    lights('head',front_low,(f0,f1,f2,P),[
        [nose.point(1,450,552),nose.point(1,587,565),a],
        [a,nose.point(2,764,559),nose.point(2,823,600),tip]
    ],[
        [nose.point(1,496,653),b],
        [b,nose.point(2,794,726),tip]
    ],ridge)

    # Wrap the rear combination lamp across both boot and quarter.
    back = [(0,1065,-1855),(392,1065,-1855),(612,1056,-1756)]
    r0,r1 = tail.point(0,0,1036),tail.joint(1,1036)
    corner = tail.edge(shoulder,1042)
    r2 = intersect(back[1],r1,corner,lambda h:tail.joint(2,h))
    a,b = tail.joint(2,736),tail.joint(2,935)
    tip = tail.point(2,796,742)
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,300,735),a],[a,tip]
    ],[
        [tail.point(1,353,866),tail.point(1,550,934),b],
        [b,tail.point(2,724,902),tail.point(2,769,816),tip]
    ],corner)

    # Close the apron around the recesses. The lower front lip kicks out
    # below the brake ducts. Rear valance and floor rise together aft of the cab.
    def rear_floor(z):
        return sill-.108*(z+980)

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

    recess = lower_edge(front_rim,.243,lambda z:223)
    toe = lower_edge(recess,-.71,lambda z:sill)
    heel = lower_edge(rear_rim,-.118,rear_floor)

    # A closed liner inside each opening. The axle and tyre sizes stay fixed.
    # The inner walls clear the full steering sweep, including at 40 mm drop.
    def arch(z,profile,inside):
        lip = [side(z+dz,h) for dz,h in profile]
        j = -1 if z>0 else 0
        x,h,t = lip[j]
        seam = side(t,351-.023*t)
        step = (seam[0]-13,seam[1]-30,t)
        lip[j] = (step[0]+.16*(step[1]-sill),h,t)
        path = list(lip)
        if z>0:
            path[-1:-1] = [seam,step]
        else:
            path[1:1] = [step,seam]
        a,b = [(inside,h,t) for x,h,t in (lip[0],lip[-1])]
        crown = (176 if z>0 else 192,892 if z>0 else 943,z)
        front,back = (1,5) if z>0 else (3,7)
        fan('trim',a,*path[:front+1],crown)
        fan('trim',b,*path[:back-1:-1],crown)
        fan('trim',crown,*path[front:back+1])
        face('trim',a,b,crown)
        return lip,[lip[0],a,b,lip[-1]],seam,step

    fw,ff,fs,ft = arch(1350,[(377,sill),(368,466),(218,653),(0,711),(-218,653),(-368,466),(-377,sill)],272)
    rw,rf,rs,rt = arch(-1350,[(370,sill),(364,460),(214,645),(0,704),
                           (-214,645),(-364,460),(-370,rear_floor(-1720))],301)
    # Long straight door skin. Share the change of plane with the first
    # edge of each arch instead of splitting the quarter diagonally.
    paint(front_rim[-1],front_low[-1],P,F,*fw[2::-1],toe[-1],recess[-1])
    paint(F,K,*rw[3:0:-1],rs,fs,*fw[5:1:-1])
    # Recess below the rising door crease, then flare the side skirt outward.
    paint(fs,rs,rt,ft)
    paint(ft,rt,rw[0],fw[-1])
    paint(K,R,rear_low[-1],rear_rim[-1],heel[-1],*rw[:2:-1])
    paint(ridge,P,F,K,R,corner,D,A)
    face('trim',*toe,*ff,*rf[:2],(0,sill,-980))
    face('trim',(0,sill,-980),*rf[1:],*heel[::-1])

    # The long screen reaches beyond the A-pillar. Its lower edge
    # follows the crown and returns toward the mirror in plan.
    cowl = [(0,907,1330),(409,907+40*105/410,1290),(704,903,1140)]
    rise = (0,802,1740)
    rib = (405,802,1740)
    paint(f0,f1,rib,rise)
    paint(f1,f2,rib)
    paint(f2,ridge,rib)
    paint(rib,rise,cowl[0],cowl[1])
    paint(rib,ridge,cowl[1])
    paint(ridge,*cowl[2:0:-1])
    paint(cowl[-1],ridge,A)

    # The roof has three broad planes. The A and C posts remain flat up
    # to the edges of the two screens. Bow only the four panes themselves.
    wind = [(0,1326,370),pillar(316,1306)]
    def screen(bottom,top,centre,outer):
        # A second row across the glass carries the crown out to both sides.
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        if bottom is cowl:
            face('glass',bottom[1],bottom[2],top[1])
            face('glass',bottom[1],top[1],outer)
            face('glass',outer,top[1],top[0])
        else:
            fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    screen(cowl,wind,(0,1134,850),(406,1135,788))
    peak = [(0,1410,-79),(0,1430,-575)]
    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))
    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])
    rear_top = (0,1374,-1170)
    a5 = roof_edge(peak[1],a4,rear_top,-1040)
    def post(z,h):
        return intersect(a5,D,back[-1],lambda x:(x,h,z))
    lintel = [rear_top,intersect(peak[1],a4,rear_top,lambda h:post(-1142,h))]
    screen(back,lintel,(0,1236,-1526),(390,1234,-1498))
    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)
    face('roof',peak[1],a4,a5,lintel[1],lintel[0])

    w = [pillar(z,h) for z,h in [
        (1005,898),(649,1076),(304,1241),(-72,1355),(-561,1372),
        (-918,1335),(-1140,1247),(-1256,1138),(-1270,1023)]]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[8],w[7],w[6])
    face('frame',D,A,w[0],w[8])
    face('frame',cowl[-1],A,a2)
    face('frame',D,a5,lintel[1],back[-1])
    def bow(z,h):
        return pillar(z,h)[0]+12,h,z
    p,t = bow(102,1112),bow(-760,1198)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[8],t)
    fan('glass',t,*w[3:])
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])

    # A continuous deck remains below the removable spoiler.
    paint(back[0],back[1],r1,r0)
    paint(back[1],r1,r2,corner)

    def deck(x,z):
        _,y,_ = intersect(back[1],r1,corner,lambda h:(x,h,z))
        return x,y-3,z
    # The wing feet run along the boot seam. Join white swept uprights
    # to the gloss black blade without a dividing cap at the junction.
    seat = [deck(536,-1905),deck(536,-2134),deck(608,-2134),deck(608,-1905)]
    lower = [(537,1198,-2090),(537,1218,-2265),(603,1218,-2265),(603,1198,-2090)]
    upper = [(x,h+29,z) for x,h,z in lower]
    face('wing',*seat)
    face('wing',*upper)
    for i in range(4):
        j = (i+1)%4
        fan('wing',seat[i],seat[j],lower[j],lower[i])
        if i!=0:
            face('wing',lower[i],lower[j],upper[j],upper[i])
    blade = [lower[0],lower[1],upper[1],upper[0]]
    for a,b in zip(blade,blade[1:]+blade[:1]):
        face('blade',a,b,(0,b[1]+15,b[2]-18),(0,a[1]+15,a[2]-18))

    # Short black stalk, painted cap and a single rear-facing mirror.
    mirror = [(x,h,661-.48*(x-815)) for x,h in
              [(840,921),(996,933),(983,1034),(836,1040)]]
    cap = (905,993,762)
    foot = (811,905,762)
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

    fore = panel(front_rim,.243)
    aft = panel(rear_rim,-.118)
    one = (1,)
    inset('grille',lambda x,h:nose.point(0,x,h)[2],
          [(-405,650),(-347,564),(0,513),(347,564),(405,650)],4,one)
    inset('grille',fore,[(-256,230),(256,230),(256,391),(-256,391)],4,one)
    inset('grille',fore,[(256,230),(395,230),(331,391),(256,391)],4)
    inset('grille',fore,[(514,279),(590,290),(590,377),(480,371)],4)
    inset('grille',fore,[(590,290),(709,309),(734,383),(590,377)],4)
    inset('accent',lambda x,h:tail.point(0,x,h)[2],
          [(-211,863),(-174,711),(174,711),(211,863)],-4,one)
    inset('grille',aft,[(-461,309),(461,309),(461,429),(-461,429)],-5,one)
    inset('grille',aft,[(461,309),(650,318),(552,422),(461,429)],-5)
    for layer,r,height in [('metal',62,-9),('grille',46,-14)]:
        inset(layer,aft,[(-531+r*math.cos(i*math.pi/3),367+r*math.sin(i*math.pi/3))
                         for i in range(6)],height,one)
    # Small red centre plates, without lettering.
    inset('red',lambda x,h:nose.point(0,x,h)[2],
          [(-45,627),(-37,554),(37,554),(45,627)],10,one)
    inset('red',lambda x,h:tail.point(0,x,h)[2],
          [(-43,977),(-36,912),(36,912),(43,977)],-5,one)
    finish = 'f3efe3'

    colors = dict(paint=finish, wing=finish, red='ce2333', blade='20242a', frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • 2007.03')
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
        return kind(f) not in ('accent','grille','metal','red')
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
        if not surface(f) and (f.normal.y*f.calc_center_median().y<0):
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
            if {kind(f),kind(g)}=={'paint','wing'}:
                assert all(v.co.z>1.015 for v in (f if kind(f)=='wing' else g).verts)
                continue
            base = f if kind(f)=='trim' else g
            assert {kind(f),kind(g)}=={'trim','frame'} and any(
                tuple(map(abs,game(v)))==foot for v in base.verts), (
                'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert 450<=len(bm.faces)<=550, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==885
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

    assert abs(high[0]-low[0]-1.992)<1e-6
    assert abs(high[1]-low[1]-4.540)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.430)<1e-6
    obj = bpy.data.objects.new('Honda Civic Type R • JDM',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2700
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
    (out/'fd2-mesh.mjs').write_text(
        '// 日规 FD2 Type R，2007 年。由 reference/blueprints/Honda-Civic-FD2/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1350。车顶和侧窗轮廓以米计。\n'
        'export const fd2Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const fd2Roofline='+profile(outline)+';\n'
        'export const fd2SideGlass='+profile(window)+';\n')


export()
