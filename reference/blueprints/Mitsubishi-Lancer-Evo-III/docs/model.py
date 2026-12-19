"""1995 Lancer Evolution III GSR. Run in Blender with -- <output directory>.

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
    ('front',256,406,383/1.700,(q,0,0),(0,2.5,0)),
    ('rear',264,406,383/1.700,(q,0,2*q),(0,-2.5,0)),
    ('side',485.75,444,565.5/2.510,(q,0,q),(-1.2,0,0)),
    ('top',14.5+967*2100/4310,217.5,967/4.310,(0,0,q),(0,0,-.04))
]


def reference_planes(scene):
    refs = bpy.data.collections.new('Evo III • Outlines 3741 • shared body, competition equipment excluded')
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
    return 840-.042*z


def flank(z,h):
    # Full width at the belt, turning in beyond either wheel arch.
    taper = .112*max(z-1465,0)-.052*min(z+1255,0)
    return 850-taper+.045*(h-crease(z))


def side(z,h):
    return flank(z,h),h,z


def shoulder(z,h):
    return 850-.80*(h-crease(z))


def belt(z):
    y = 935-.028*z
    return shoulder(z,y),y,z


def pillar(z,h):
    x,y,z = belt(z)
    return x-.452*(h-y),h,z


def crease_edge(z):
    return solve(lambda h:flank(z,h)-shoulder(z,h))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    code = 'CE9A'
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 180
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
    nose = End(1,(333,620,1960,0,-.295),(333,620,1960,-.27,-.295),
               (650,620,1874.41,-1.53,-.295))
    tail = End(-1,(283,780,2152,0,-.048),(283,780,2152,-.132,-.048),
               (663,780,2101.84,-1.40,-.048))
    A,D = belt(810),belt(-1430)
    F,K = side(1465,crease(1465)),side(-1255,crease(-1255))
    P,R = [e.edge(flank,crease_edge) for e in (nose,tail)]
    front_rim = [(0,527,2100),(313,527,2100),(662,527,2009),(740,527,1953)]
    rear_rim = [(0,610,-2210),(430,610,-2210),(729,610,-2135),(771,610,-2080)]

    def shelf(end,rim,height,outer):
        a = end.point(0,0,height)
        b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
        c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
        d = end.edge(flank,outer)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        paint(c,rim[2],rim[3])
        corner = intersect(c,d,rim[3],lambda t:side(end.sign*1300+t*end.sign,rim[0][1]))
        rim.append(corner)
        paint(c,d,corner,rim[3])
        return a,b,c,d

    front_low = shelf(nose,front_rim,564,571)
    rear_low = shelf(tail,rear_rim,654,658)

    def lights(tag,low,high,bottom,top,ledge):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*([ledge] if i==2 else []))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    # The bonnet has a short, steeper leading slope and two heat extractors.
    f0,f1,f2 = nose.point(0,0,744),nose.joint(1,744),nose.joint(2,757)
    ridge = nose.edge(shoulder,842)
    a,b = nose.joint(2,603),nose.joint(2,733)
    tip = nose.point(2,779,646)
    lights('head',front_low,(f0,f1,f2,P),[
        [nose.point(1,341,600),a],
        [a,nose.point(2,738,609),nose.point(2,773,625),tip]
    ],[
        [nose.point(1,367,696),nose.point(1,397,714),b],
        [b,nose.point(2,712,719),nose.point(2,762,689),tip]
    ],ridge)

    # The rear quarter reaches the red lens above the bumper step.
    back = [(0,1006,-1687),(392,1005,-1656),(630,995,-1523)]
    r0,r1 = tail.point(0,0,976),tail.joint(1,976)
    corner = tail.edge(shoulder,980)
    r2 = intersect(back[1],r1,corner,lambda h:tail.joint(2,h))
    a,b = tail.joint(2,703),tail.joint(2,855)
    tip = tail.point(2,790,780)
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,302,697),a],
        [a,tail.point(2,737,711),tail.point(2,775,735),tip]
    ],[
        [tail.point(1,294,859),b],
        [b,tail.point(2,740,850),tail.point(2,775,823),tip]
    ],corner)

    # Close the apron around the recesses. The lower front lip kicks out
    # below the brake ducts. Rear valance and floor rise together aft of the cab.
    def rear_floor(z):
        return sill-.096*(z+890)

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

    recess = lower_edge(front_rim,.124,lambda z:267)
    toe = lower_edge(recess,-.32,lambda z:sill)
    heel = lower_edge(rear_rim,-.114,rear_floor)

    # A closed liner inside each opening. The axle and tyre sizes stay fixed.
    # The inner walls clear the full steering sweep, including at 40 mm drop.
    def arch(z,profile,inside):
        lip = [side(z+dz,h) for dz,h in profile]
        j = -1 if z>0 else 0
        x,h,t = lip[j]
        seam = side(t,304)
        lip[j] = (seam[0]+16,h,t)
        path = list(lip)
        path.insert(len(path)-1 if z>0 else 1,seam)
        a,b = [(inside,h,t) for x,h,t in (lip[0],lip[-1])]
        crown = (176 if z>0 else 192,892 if z>0 else 943,z)
        front,back = (1,5) if z>0 else (2,6)
        fan('trim',a,*path[:front+1],crown)
        fan('trim',b,*path[:back-1:-1],crown)
        fan('trim',crown,*path[front:back+1])
        face('trim',a,b,crown)
        return lip,[lip[0],a,b,lip[-1]],seam

    fw,ff,fs = arch(1255,[(370,sill),(363,462),(210,657),(0,714),(-218,648),(-359,467),(-365,sill)],272)
    rw,rf,rs = arch(-1255,[(365,sill),(355,462),(225,626),(0,702),
                           (-178,653),(-358,465),
                           (-365,rear_floor(-1620))],301)
    # Long straight door skin. Share the change of plane with the first
    # edge of each arch instead of splitting the quarter diagonally.
    paint(front_rim[-1],front_low[-1],P,F,*fw[2::-1],toe[-1],recess[-1])
    paint(F,K,*rw[3:0:-1],rs,fs,*fw[5:1:-1])
    paint(fs,rs,rw[0],fw[-1])
    paint(K,R,rear_low[-1],rear_rim[-1],heel[-1],*rw[:2:-1])
    paint(ridge,P,F,K,R,corner,D,A)
    face('trim',*toe,*ff,*rf[:2],(0,sill,-890))
    face('trim',(0,sill,-890),*rf[1:],*heel[::-1])

    # Bonnet ridge and broad centre panel. The E-CE9A has two vents near
    # the leading edge and one smaller duct on the right (local -X).
    cowl = [(0,947,1038),(409,947+33*107/552,1005),(707,926,853)]
    rise = (0,840,1590)
    rib = (432,840,1590)
    paint(f0,f1,rib,rise)
    paint(f1,f2,rib)
    paint(f2,ridge,rib)
    paint(rib,rise,cowl[0],cowl[1])
    paint(rib,ridge,cowl[1])
    paint(ridge,*cowl[2:0:-1])
    paint(cowl[-1],ridge,A)

    # The roof has three broad planes. The A and C posts remain flat up
    # to the edges of the two screens. Bow only the four panes themselves.
    wind = [(0,1366,252),pillar(161,1322)]
    def screen(bottom,top,centre,outer):
        # A second row across the glass carries the crown out to both sides.
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    screen(cowl,wind,(0,1172,665),(406,1170,608))
    peak = [(0,1411,-125),(0,1420,-546)]
    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))
    a2 = wind[1]
    a3 = roof_edge(*wind,peak[0],peak[0][2])
    a4 = roof_edge(*peak,a3,peak[1][2])
    rear_top = (0,1380,-1060)
    a5 = roof_edge(peak[1],a4,rear_top,-906)
    def post(z,h):
        return intersect(a5,D,back[-1],lambda x:(x,h,z))
    lintel = [rear_top,intersect(peak[1],a4,rear_top,lambda h:post(-980,h))]
    screen(back,lintel,(0,1221,-1392),(390,1217,-1340))
    face('roof',wind[0],a2,a3,peak[0])
    face('roof',*peak,a4,a3)
    face('roof',peak[1],a4,a5,lintel[1],lintel[0])

    w = [pillar(z,h) for z,h in [
        (696,929),(439,1122),(151,1295),(-63,1336),(-586,1341),
        (-838,1328),(-936,1287),(-1202,1036),(-1229,979)]]
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[8],w[7],w[6])
    face('frame',D,A,w[0],w[8])
    face('frame',cowl[-1],A,a2)
    face('frame',D,a5,lintel[1],back[-1])
    def bow(z,h):
        return pillar(z,h)[0]+12,h,z
    p,t = bow(68,1131),bow(-731,1178)
    fan('glass',p,t,w[3],w[2],w[1],w[0],w[8],t)
    fan('glass',t,*w[3:])
    paint(back[1],corner,back[2])
    paint(D,corner,back[2])

    # Twin-level Evolution III spoiler. Each forward-swept end plate grows
    # out of the deck. The centre brace joins the upper and lower blades.
    seat = [(592,995,-1810),(592,976,-2076),(660,976,-2076),(660,995,-1837)]
    lip0,lip1 = (0,995,-1810),(0,976,-2076)
    paint(back[0],back[1],lip0)
    fan('paint',back[1],lip0,seat[0],seat[3],corner)
    paint(seat[2],seat[3],corner)
    paint(seat[2],corner,r2)
    paint(lip1,r0,r1,seat[1])
    fan('paint',r1,seat[1],seat[2],r2)

    def rect(x,y,front,rear):
        return [(x,y,front),(x,y,rear)]
    # The return on the front of each fin extends almost to the backlight.
    # The inboard base edges are also the ends of the lower crossbar.
    foot = rect(592,1042,-1810,-2076)
    inner = rect(592,1197,-1926,-2076)
    top = rect(592,1225,-1926,-2076)
    outer = rect(660,1225,-1926,-2076)
    paint(seat[2],seat[3],outer[0],outer[1])
    for i in (0,1):
        fan('paint',seat[3-i],seat[i],foot[i],inner[i],top[i],outer[i])
    paint(*outer,*top[::-1])
    paint(*foot,*inner[::-1])
    # Leave two clear apertures either side of the centre brace. The
    # short edges on either side terminate directly in the crossbars.
    brace = rect(22,1042,-1810,-2076)+rect(22,1197,-1926,-2076)[::-1]
    centre = [(0,h,z) for _,h,z in brace]
    paint(*brace)
    paint(foot[0],foot[1],brace[1],brace[0])
    paint(inner[0],inner[1],brace[2],brace[3])
    for i in (0,1):
        paint(brace[i],brace[3-i],centre[3-i],centre[i])
        paint(inner[i],brace[3-i],centre[3-i],(0,*top[i][1:]),top[i])
        paint(foot[i],brace[i],centre[i],(lip0,lip1)[i],seat[i])
    paint(*top,(0,*top[1][1:]),(0,*top[0][1:]))

    # Short black stalk, painted cap and a single rear-facing mirror.
    mirror = [(x,h,567-.58*(x-809)) for x,h in
              [(802,934),(957,950),(946,1057),(822,1067)]]
    cap = (873,1014,663)
    foot = (761,920,706)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

    # Three large front openings, the two low ducts and rear plate recess.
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

    fore = panel(front_rim,.124)
    aft = panel(rear_rim,-.114)
    one = (1,)
    inset('grille',lambda x,h:nose.point(0,x,h)[2],
          [(-320,687),(-270,601),(270,601),(320,687)],4,one)
    inset('grille',fore,[(-313,298),(313,298),(313,492),(-313,492)],4,one)
    inset('grille',fore,[(313,298),(365,313),(365,478),(313,492)],4)
    inset('grille',fore,[(433,298),(661,360),(661,494),(433,494)],4)
    inset('accent',panel(recess,-.32),[(330,203),(569,207),(596,246),(360,246)],4)
    inset('accent',lambda x,h:tail.point(0,x,h)[2],
          [(-275,856),(-245,695),(245,695),(275,856)],-4,one)
    for cx in (482,565):
        for layer,r,height in [('metal',38,-6),('grille',30,-10)]:
            inset(layer,aft,[(cx+r*math.cos(i*math.pi/3),349+r*math.sin(i*math.pi/3))
                             for i in range(6)],height,one)
    # Two bonnet extractors and the smaller duct on the right-hand side.
    def hood(x,z):
        return intersect(rise,rib,f0,lambda h:(x,h,z))
    face('accent',*[(x,h+3,z) for x,h,z in
          [hood(46,1653),hood(351,1653),hood(330,1810),hood(46,1810)]])

    def duct(x,z):
        return intersect(rib,ridge,cowl[1],lambda h:(x,h,z))
    face('grille',*[(x,h+3,z) for x,h,z in
        [duct(451,1388),duct(533,1388),duct(552,1547),duct(459,1547)]],sides=(-1,))
    finish = 'e4c734'

    colors = dict(paint=finish, frame=finish, roof=finish, housing=finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • 1995.02')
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
        return kind(f) not in ('accent','grille','metal')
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
        if not surface(f) and (f.normal.z<0 if f.calc_center_median().z>.735 else f.normal.y*f.calc_center_median().y<0):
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
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==850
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

    assert abs(high[0]-low[0]-1.914)<1e-6
    assert abs(high[1]-low[1]-4.310)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.420)<1e-6
    obj = bpy.data.objects.new('Mitsubishi Lancer Evolution III GSR',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2510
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
    (out/'evo3-mesh.mjs').write_text(
        '// 日规 CE9A GSR，1995 年。由 reference/blueprints/Mitsubishi-Lancer-Evo-III/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1255。车顶和侧窗轮廓以米计。\n'
        'export const evo3Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const evo3Roofline='+profile(outline)+';\n'
        'export const evo3SideGlass='+profile(window)+';\n')


export()
