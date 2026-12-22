"""Nissan Pulsar GTI-R RNN14, Japan, 1991. See ../README.md for measurements.

Run via tools/blender-bg.py with -- <independent output directory>.
The design coordinates are (lateral, up, forward) in mm from the ground
under the axle midpoint. Blender uses metres, Z up and the nose towards -Y.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
q = math.pi/2

# Ground and centre marks in the original crops, pixels per metre. The
# end elevations are auxiliary only. Never stretch them to match the roof.
views = [
    ('front',194,277,313/1.690,(q,0,0),(0,2.2,0)),
    ('rear',189,278,284/1.690,(q,0,2*q),(0,-2.3,0)),
    ('side',377,272,418/2.430,(q,0,q),(-1.1,0,0)),
    ('top',32+684*2030/3975,170,684/3.975,(0,0,q),(0,0,-.04))
]


def drawing(name):
    return ('auxiliary/' if name in ('front','rear') else '') + name + '.png'


def reference_planes(scene):
    refs = bpy.data.collections.new('RNN14 • Sunny 3930 • front and rear approximate')
    scene.collection.children.link(refs)
    for name,u,v,scale,angles,location in views:
        pic = bpy.data.images.load(str(folder/drawing(name)))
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
    return 802-.032*z


# The flare begins above the inner haunch of each wheel arch. All three
# side planes meet the common shoulder at the same height for a given x.
def rise(z):
    return 16*min(1,max(0,(abs(z)-941)/424))


def flank(z,h):
    taper = .184*max(0,z-1365)+.145*max(0,-1365-z)
    return 829+rise(z)-taper+.055*(h-crease(z)+rise(z)*67/65)


def joint(z):
    return side(z,crease(z)-rise(z)*67/65)


def side(z,h):
    return flank(z,h),h,z


def pillar(z,h):
    return 764-.476*(h-crease(z)-67),h,z


def belt(z):
    return pillar(z,crease(z)+67)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = reference_planes(scene)
    code = 'RNN14'
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    vertices, faces, materials = {}, [], []
    # Mirror the half shell, welding by exact position across materials.
    def face(group,*points,sides=(1,-1)):
        for sign in sides:
            ids = []
            for x,y,z in points:
                p = tuple(round(a,3) for a in (x*sign,y,z))
                if not ids or vertices.get(p)!=ids[-1]:
                    ids.append(vertices.setdefault(p,len(vertices)))
            if ids[0]==ids[-1]:
                ids.pop()
            assert len(ids)>=3 and len(set(ids))==len(ids), (group,points)
            faces.append(ids)
            materials.append(group)

    def fan(group,pole,*chain):
        for a,b in zip(chain,chain[1:]):
            face(group,pole,a,b)

    def paint(*points):
        face('paint',*points)

    # Three planes at each end. The corner lights wrap back to the wheel
    # arches on the very same planes as their painted surrounds.
    nose = End(1,(330,620,1970,0,-.185),(330,620,1970,-.235,-.185),
               (656,620,1893.39,-1.48,-.185))
    tail = End(-1,(377,740,1878,0,-.061),(377,740,1878,-.155,-.061),
               (696,740,1828.555,-1.64,-.061))
    A,B = belt(774),belt(-1694)
    F,E,H,K = map(joint,(1365,941,-941,-1365))
    ridge = (465,806,1560)
    fender = ridge,F,A
    P = intersect(*fender,lambda h:nose.edge(flank,h))
    R = intersect(F,K,A,lambda h:tail.edge(flank,h))

    # Each bumper has its own turning points in plan. Its three facets
    # run parallel to the lens seats so that the rubber belt stays level.
    def shelf(end,height,y,depth,inner,outer):
        rim = [(0,y,depth),(inner,y,depth),
               (outer,y,depth+end.sign*(outer-inner)*end.planes[1][3])]
        a,b,c,d = end.point(0,0,height),end.joint(1,height),end.joint(2,height),end.edge(flank,height)
        corner = intersect(c,d,rim[2],lambda z:side(end.sign*(1600+z),y))
        rim.append(corner)
        face('trim',a,b,rim[1],rim[0])
        face('trim',b,c,rim[2],rim[1])
        face('trim',c,d,corner,rim[2])
        return rim,(a,b,c,d)

    front,front_low = shelf(nose,551,495,2030,382,672)
    rear,rear_low = shelf(tail,573,511,-1945,245,702)

    def lamps(tag,low,high,bottom,top):
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(tag,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1])
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])

    f0,f1,f2 = nose.point(0,0,725),nose.joint(1,725),intersect(*fender,lambda h:nose.joint(2,h))
    a,b = nose.joint(2,573),nose.joint(2,700)
    lamps('head',front_low,(f0,f1,f2,P),
          [[nose.point(1,348,574),a],[a,nose.point(2,763,582)]],
          [[nose.point(1,385,699),b],
           [b,nose.point(2,746,691),nose.point(2,767,664)]])
    r0,r1,r2 = tail.point(0,0,883),tail.joint(1,883),tail.joint(2,875)
    a,b = tail.joint(2,648),tail.joint(2,849)
    lamps('tail',rear_low,(r0,r1,r2,R),
          [[tail.point(1,486,644),a],[a,tail.point(2,781,664)]],
          [[tail.point(1,496,740),tail.point(1,578,829),b],
           [b,tail.point(2,775,833)]])

    # The front air dam folds back in, then out at the chin. The rear
    # valance and underfloor turn up together behind the axle.
    sill = 191
    def apron(rim,rake,bottom):
        def foot(p):
            x,h,z = p
            return x,bottom,z+rake*(bottom-h)
        row = list(map(foot,rim[:-1]))
        t = 1700 if rim[0][2]>0 else -1700
        row.append(intersect(*rim[-2:],row[-1],lambda z:side(t+(z if t>0 else -z),bottom)))
        for a,b,c,d in zip(rim,rim[1:],row,row[1:]):
            paint(a,b,d,c)
        return row

    chin = apron(front,.241,263)
    lip = apron(chin,-.278,sill)
    lower = apron(rear,-.066,383)
    heel = apron(lower,-.585,257)

    # The arch lip changes plane at the flare stations. A triangulated
    # liner joins each aperture to the undertray without a second loop.
    def arch(sign):
        heights = ([sill,419,559,639,669,639,559,419,sill] if sign>0 else
                   [257,407,532,611,641,611,532,407,sill])
        offsets = [355,342,274,150,0,-150,-274,-342,-355]
        arc = [side(sign*(1215+d),h) for d,h in zip(offsets,heights)]
        depth = 302 if sign>0 else 488
        a,b = [(depth,h,t) for _,h,t in (arc[0],arc[-1])]
        crown = (125,876,sign*1215)
        fan('trim',a,arc[0],arc[1],crown)
        fan('trim',b,arc[8],arc[7],crown)
        fan('trim',crown,*arc[1:8])
        face('trim',a,b,crown)
        return arc,[arc[0],a,b,arc[-1]]

    fw,ff = arch(1)
    rw,rf = arch(-1)
    rf.reverse()
    paint(front[-1],front_low[-1],P,F,*fw[3::-1],lip[-1],chin[-1])
    paint(rear[-1],rear_low[-1],R,K,*rw[3::-1],heel[-1],lower[-1])
    paint(F,E,*fw[6:2:-1])
    paint(K,H,*rw[6:2:-1])
    paint(E,H,*rw[6:],*fw[:5:-1])
    paint(F,E,H,K,R,B,A)
    face('trim',*lip,*ff,*rf[:1],rf[1],(0,sill,-860))
    face('trim',(0,sill,-860),rf[1],rf[2],(0,257,-1570))
    face('trim',(0,257,-1570),*rf[2:],*heel[::-1])

    # Intercooler fairing. The intake is part of the bonnet, from its
    # leading ramp to the high flat crown just in front of the wipers.
    cowl = [(0,893,975),None,intersect(*fender,lambda h:(677,h,821))]
    cowl[1] = intersect(ridge,(0,806,1560),cowl[0],lambda h:(438,h,938))
    def bonnet(x,z):
        return intersect(f0,f1,ridge,lambda h:(x,h,z))
    def rear_bonnet(x,z):
        return intersect(ridge,(0,806,1560),cowl[0],lambda h:(x,h,z))
    inlet = bonnet(196,1797)
    root = (270,806,1560)
    back = rear_bonnet(256,1064)
    crown = (252,907,1107)
    brow = (218,898,1590)
    paint(f0,f1,ridge,root,inlet,bonnet(0,1797))
    paint(f1,f2,ridge)
    paint(f2,P,F,A,cowl[-1],ridge)
    paint(ridge,cowl[-1],cowl[1])
    paint(root,ridge,cowl[1],cowl[0],rear_bonnet(0,1064),back)
    paint(root,inlet,brow)
    paint(root,brow,crown)
    paint(root,crown,back)
    def mid(p):
        return (0,*p[1:])
    paint(inlet,brow,mid(brow),mid(inlet))
    paint(brow,crown,mid(crown),mid(brow))
    paint(crown,back,mid(back),mid(crown))

    # Rear quarters meet the glass on a short ledge, set in from the tail lamps.
    backlight = [(0,921,-1824),(379,925,-1810),(615,936,-1732)]
    paint(backlight[0],r0,r1)
    fan('paint',backlight[1],backlight[0],r1,r2,backlight[2])
    fan('paint',B,backlight[2],r2,R)

    # Roof planes have a constant crossfall. The side posts and the window
    # perimeter are on a single plane. The four panes alone have camber.
    def edge(a,b,z):
        def at(h):
            x = pillar(z,h)[0]
            return a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-.065*x
        return pillar(z,solve(lambda h:h-at(h)))

    peak = (0,1400,-488)
    fore = (0,1355,230)
    aft = (0,1365,-1396)
    wind = [fore,(503,1322.305,230)]
    lintel = [(0,1317,-1496),(475,1286.125,-1496)]
    a2 = edge(fore,peak,149)
    a3 = edge(peak,aft,-488)
    a4 = edge(peak,aft,-1396)
    face('roof',*wind,a2,a3,peak)
    face('roof',peak,a3,a4,aft)
    face('roof',aft,a4,*reversed(lintel))
    fan('frame',cowl[-1],A,a2,wind[-1])
    fan('frame',backlight[-1],B,a4,lintel[-1])
    # Side glass outline from the three-door, continuous as in the garage.
    w = [pillar(z,h) for z,h in [
        (636,879),(170,1223),(-40,1290),(-510,1318),(-1042,1296),
        (-1216,1265),(-1301,1184),(-1356,981),(-1320,925)]]
    face('frame',A,a2,a3,*w[3::-1])
    face('frame',a3,a4,*w[5:2:-1])
    face('frame',a4,B,*w[8:4:-1])
    face('frame',B,A,w[0],w[-1])
    def bowed(z,h):
        return pillar(z,h)[0]+15,h,z
    centre = bowed(-490,1100)
    fan('glass',centre,*w,w[0])

    def screen(bottom,top,centre,outer):
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        fan('glass',outer,bottom[1],bottom[2],top[1],top[0])
    screen(cowl,wind,(0,1159,602),(415,1150,577))
    centre = (0,1127,-1691)
    fan('glass',centre,backlight[0],backlight[1],lintel[1],lintel[0])
    face('glass',backlight[1],backlight[2],lintel[1])

    # Removable hatch visor with a raked trailing edge and integral end
    # supports. The roof and the backlight stay closed with the wing off.
    tip = [(0,1359,-1388),(0,1362,-1778),(0,1316,-1713),(0,1336,-1415)]
    outer = [(564,1322,-1355),(602,1333,-1730),(578,1290,-1663),(573,1284,-1488)]
    for j in range(4):
        fan('wing',outer[j],outer[j-1],tip[j-1],tip[j])
    fan('wing',outer[0],*outer[1:])

    # Body-coloured mirrors with a short dark stalk at the door triangle.
    mirror = [(x,h,548-.55*(x-810)) for x,h in
              [(792,890),(921,904),(926,1003),(805,1012)]]
    cap = (802,914,630)
    tip = (920,993,560)
    toe = (923,919,562)
    foot = (734,874,674)
    face('mirror',*mirror)
    fan('housing',cap,mirror[0],mirror[3],mirror[2],tip,toe,mirror[1])
    fan('housing',tip,mirror[2],mirror[1],toe)
    fan('trim',foot,cap,mirror[0],mirror[1],cap)

    # Insets are drawn parallel to each plate. Split at changes of rake.
    def inset(name,plane,points):
        face(name,*(plane(x,h) for x,h in points))

    def front_panel(i):
        a,b = front[i:i+2]
        slope = (b[2]-a[2])/(b[0]-a[0])
        return lambda x,h:(x,h,a[2]+(x-a[0])*slope+.241*(h-a[1])+3)

    inset('grille',lambda x,h:(x,h,nose.point(0,x,h)[2]+3),
          [(29,587),(287,587),(323,663),(73,663)])
    # Three rows across the centre and one opening at either side of the apron.
    middle = front_panel(0)
    for h in [269,343,417]:
        face('grille',middle(-361,h),middle(361,h),middle(365,h+60),middle(-365,h+60),sides=(1,))
    # The dark openings wrap around the 672 mm fold on each side.
    inset('grille',front_panel(1),[(569,303),(672,303),(672,407),(547,407)])
    inset('grille',front_panel(2),[(672,303),(720,303),(725,407),(672,407)])
    def rear_panel(x,h,offset):
        return x,h,tail.point(0,x,h)[2]-offset
    face('accent',*(rear_panel(x,h,3) for x,h in
                    [(-273,626),(273,626),(288,823),(-288,823)]),sides=(1,))
    inset('accent',lambda z,h:(flank(z,h)+3,h,z),[(866,471),(-866,490),(-866,534),(866,515)])
    # 330 × 165 mm plates. The front plate clears the centre intake by 3 mm.
    for panel,y in [(lambda x,h:(x,h,middle(0,h)[2]+3),304),
                    (lambda x,h:rear_panel(x,h,7),642)]:
        face('chrome',panel(-165,y),panel(165,y),panel(165,y+165),panel(-165,y+165),sides=(1,))
    # Only one pull per side on the N14 three-door.
    inset('accent',lambda z,h:(flank(z,h)+3,h,z),
          [(-215,708),(-354,712),(-366,770),(-224,766)])
    # The large intake has four openings on the sloping leading face.
    def ramp(x,z):
        return x,inlet[1]+(brow[1]-inlet[1])*(z-inlet[2])/(brow[2]-inlet[2])+3,z
    for x in [9,111]:
        inset('grille',ramp,[(x,1780),(x+80,1780),(x+89,1602),(x,1602)])
    def vent(x,z):
        return x,rear_bonnet(x,z)[1]+3,z
    inset('grille',vent,[(329,1410),(414,1410),(423,1160),(330,1170)])

    colors = dict(paint='485361',frame='485361',roof='485361',wing='485361',housing='485361',
                  glass='34495b',trim='212832',head='ffffff',tail='e32032',mirror='667785',
                  grille='0b1016',accent='212832',chrome='edf1f5')
    mesh = bpy.data.meshes.new(code+' • 1991')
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
        return kind(f) not in ('accent','grille','chrome')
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
        if not surface(f):
            p = f.calc_center_median()
            direction = Vector((p.x,0,0) if abs(p.y)<1 else (0,0,1) if p.z>.75 and p.y<0 else (0,p.y,0))
            if f.normal.dot(direction)<0:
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
    # Only the mirror stalks and the roof visor enter the main shell.
    # Check both attachments without allowing the visor into the glass.
    mounts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if not set(f.verts).isdisjoint(g.verts):
            continue
        pair = {kind(f),kind(g)}
        if pair=={'trim','frame'}:
            stalk = f if kind(f)=='trim' else g
            assert any(tuple(map(abs,game(v)))==foot for v in stalk.verts), 'trim through pillar'
            mounts.add(('mirror',math.copysign(1,stalk.calc_center_median().x)))
        else:
            assert pair in ({'wing','frame'},{'wing','roof'}), ('intersection',pair,i,j)
            wing = f if kind(f)=='wing' else g
            mounts.add(('wing',math.copysign(1,wing.calc_center_median().x)))
    assert mounts=={(part,s) for part in ['wing','mirror'] for s in [-1,1]}, mounts
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    assert len(bm.faces)<=500, code
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==845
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

    assert abs(high[0]-low[0]-1.852)<1e-6
    assert abs(high[1]-low[1]-3.975)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.400)<1e-6
    obj = bpy.data.objects.new('Nissan Pulsar GTI-R RA',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = 2430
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
        path = '//../'+drawing(ref.name)
        ref.data.filepath_raw = path
        for embedded in ref.data.packed_files:
            embedded.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)

    (out/'draft.json').write_text(json.dumps(triangles))
    outline = [A,cowl[-1],wind[1],a2,a3,a4,lintel[1],backlight[-1],B]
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
    (out/'gtir-mesh.mjs').write_text(
        '// 日规 Pulsar GTI-R RNN14，1991 年。由 reference/blueprints/Nissan-Pulsar-GTI-R/docs/model.py 导出。\n'
        '// 车头 +Z，顶点以毫米计，前后轴 Z = ±1215。车顶和侧窗轮廓以米计。\n'
        'export const gtirMesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const gtirRoofline='+profile(outline)+';\n'
        'export const gtirSideGlass='+profile(window)+';\n')


export()
