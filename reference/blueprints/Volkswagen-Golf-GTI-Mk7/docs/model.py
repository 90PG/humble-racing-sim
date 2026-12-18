"""Five-door Volkswagen Golf VII. Blender -b --python-exit-code 1 -P model.py -- <output>

Control points are (lateral, height above ground, forward) in millimetres.
Both versions are generated together. See each README for the survey.
"""
import json
import math
import sys
import tempfile
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import bpy
import numpy as np

root = Path(__file__).resolve().parents[2]
out = (Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv
       else Path(tempfile.mkdtemp(prefix='GolfVII-')))
out.mkdir(parents=True, exist_ok=True)

def build(golf_r):
    folder = root/('Volkswagen-Golf-R-Mk7' if golf_r else 'Volkswagen-Golf-GTI-Mk7')
    code = 'Golf7R' if golf_r else 'GTI7'
    drop = 6 if golf_r else 0
    wheelbase = 2630 if golf_r else 2631
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = bpy.data.collections.new(code+' • UK December 2013 • PDF p. 45')
    scene.collection.children.link(refs)
    # Pixel origin and px/m. Use the actual overhang at the front of the
    # asymmetric plan. The side and top drawings both face left.
    q = math.pi/2
    views = [
        ('front',559.5,652,713.5/1.799,(q,0,0),(0,2.4,0)),
        ('rear',511.5,652,706/1.799,(q,0,2*q),(0,-2.4,0)),
        ('side',1125.5,877 if golf_r else 873,1061000/wheelbase,(q,0,q),(-1.2,0,0)),
        ('top',189+1715*(2190/4276 if golf_r else 2185.5/4268),691.5,
         1715/(4.276 if golf_r else 4.268),(0,0,q),(0,0,-.04))
    ]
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

    # Build both halves from identical edges. All dimensions refer to exterior
    # surfaces, including the front and rear lights, which replace the sheet metal.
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

    def band(group, a, b):
        assert len(a)==len(b)
        for i in range(1,len(a)):
            fan(group,a[i-1],a[i],b[i],b[i-1])

    def paint(*p):
        face('paint',*p)

    # All photographs are perspective. Only the four corresponding orthographic
    # drawings and the factory specification determine dimensions.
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


    def lights(group,low,high,bottom,top,ledge):
        # Cut the lens out of its two host planes and keep every outline edge.
        paint(low[0],low[1],high[1],high[0])
        paint(low[1],high[1],top[0][0],bottom[0][0])
        for i,(lo,hi) in enumerate(zip(bottom,top),1):
            face(group,*lo,*hi[::-1])
            paint(low[i],*lo,low[i+1])
            paint(high[i],*hi,high[i+1],*(ledge if i==2 else ()))
        paint(low[3],high[3],top[-1][-1],bottom[-1][-1])


    # The GTI and R share the upper shell, with the R set 6 mm lower.
    # Work in GTI heights until the final conversion to Blender metres.
    sill = 194
    hub = 1315.5
    front_z, rear_z = (2190,2086) if golf_r else (2185.5,2082.5)

    def crease(z):
        return 854-.035*z

    def width(z):
        return 899.5+.006*(z-hub)

    def flank(z,h):
        return (width(z)+.048*(h-crease(z))
                -.076*max(z-hub,0)+.045*min(z+hub,0))

    def side(z,h):
        return flank(z,h),h,z

    def shoulder(z,h):
        return width(z)-1.14*(h-crease(z))

    def pillar(z,h):
        return 803-.52*(h-935)-.006*z,h,z

    def belt(z):
        return pillar(z,solve(lambda h:shoulder(z,h)-pillar(z,h)[0]))

    def fold(z):
        return solve(lambda h:flank(z,h)-shoulder(z,h))

    # The lens outline wraps around the second and third planes, not the
    # bumper below it. The upper grille sits entirely between the inner tips.
    nose = End(1,(0,600,2130,-.074,-.4),(415,600,2091,-.47,-.4),
               (795,733,1667,-1.60,-.9))
    tail = End(-1,(0,875,2017,-.045,.01),(350,875,1985,-.335,-.18),
               (800,805,1648,-1.55,-.15))

    A,D = belt(943),belt(-1448)
    F,R = (end.edge(flank,fold) for end in (nose,tail))
    P,Q = (side(z,crease(z)) for z in (hub,-hub))

    front_rim = [(0,518,front_z),(443,518,front_z-30),(551,518,front_z-65),
                 nose.point(2,743,518),nose.edge(flank,518)]
    rear_rim = [(0,594,-rear_z),(352,594,23-rear_z),(632,594,106-rear_z)]

    def bevel(end,rim,y,outer):
        a = end.point(0,0,y)
        b = intersect(a,*rim[:2],lambda h:end.joint(1,h))
        c = intersect(b,*rim[1:3],lambda h:end.joint(2,h))
        d = end.edge(flank,outer)
        paint(a,b,rim[1],rim[0])
        paint(b,c,rim[2],rim[1])
        if end is tail:
            # Follow the separate plan of the bumper. Both returns are
            # on one facet under the light, including the corner at 771.
            rim.append(intersect(c,d,rim[2],lambda h:(771,h,234-rear_z)))
            rim.append(intersect(c,d,rim[2],lambda h:side(-1746,h)))
            paint(c,*rim[2:],d)
        else:
            fan('paint',c,*rim[2:],d)
        return a,b,c,d

    front_low = bevel(nose,front_rim,545,518)
    rear_low = bevel(tail,rear_rim,631,748)

    cowl = [(0,978,1130),(406,976,1095),(726,970,985)]
    f0,f1 = nose.point(0,0,706),nose.joint(1,703)
    rise,crown = (0,815,1920),(0,920,1550)
    guide = intersect(f0,f1,rise,lambda h:(520,h,1840))
    high = intersect(rise,guide,crown,lambda z:intersect(*cowl[:2],crown,lambda h:(610,h,z)))
    ridge = intersect(high,*cowl[1:],lambda h:nose.edge(shoulder,h))
    f2 = intersect(f0,f1,rise,lambda h:nose.joint(2,h))
    rib = intersect(f2,high,ridge,lambda x:intersect(f0,f1,rise,
            lambda h:intersect(rise,crown,high,lambda z:(x,h,z))))
    back = [(0,1019,-1923),(401,1021,-1890)]
    r0,r2 = tail.point(0,0,957),tail.joint(2,980)
    r1 = intersect(*back,r0,lambda h:tail.joint(1,h))
    corner = intersect(r1,r2,back[1],lambda x:tail.point(2,x,1014))
    back.append(corner)

    # Upper, lower and tip stations refer to the outside of the cover. The
    # GTI red strip stops at the grille. It is not a second colour in the lamp.
    a,b = nose.joint(2,600),nose.joint(2,756)
    tip = nose.point(2,796,734)
    lights('head',front_low,(f0,f1,f2,F),[
        [nose.point(1,418,606),nose.point(1,542,590),a],
        [a,nose.point(2,776,612),nose.point(2,795,639),tip]
    ],[
        [nose.point(1,461,690),b],
        [b,nose.point(2,716,777),nose.point(2,749,773),tip]
    ],(ridge,))

    a,b = tail.joint(2,820),tail.joint(2,970)
    tip = tail.point(2,800,807)
    lights('tail',rear_low,(r0,r1,r2,R),[
        [tail.point(1,350,884),tail.point(1,556,825),a],
        [a,tip]
    ],[
        [tail.point(1,350,884),tail.point(1,386,935),tail.point(1,420,950),b],
        [b,tail.point(2,701,974),tail.point(2,760,892),tip]
    ],(corner,))

    # A distinct break separates the bonnet crown from each light. All
    # joints between the three longitudinal grades are solved on both planes.
    paint(f0,f1,f2,rib,rise)
    paint(rise,rib,high,crown)
    paint(crown,high,cowl[1],cowl[0])
    paint(f2,ridge,high,rib)
    paint(ridge,cowl[2],cowl[1],high)
    paint(cowl[2],ridge,A)
    paint(ridge,F,P,Q,R,D,A)
    paint(R,corner,D)

    # Each screen has a crowned middle row and an uninterrupted boundary.
    def screen(bottom,top,centre,outer):
        fan('glass',centre,bottom[0],bottom[1],outer,top[0])
        fan('glass',outer,bottom[1],bottom[2],top[1],top[0])

    wind = [(0,1348,329),pillar(277,1324)]
    screen(cowl,wind,(0,1186,724),(407,1180,679))

    # A short header, two roof facets and the small spoiler over the hatch.
    def roof_edge(a,b,c,z):
        return intersect(a,b,c,lambda h:pillar(z,h))

    p0,p1 = (0,1419,5),(0,1442,-501)
    a2 = wind[1]
    a3 = roof_edge(*wind,p0,p0[2])
    a4 = roof_edge(p0,p1,a3,p1[2])
    a5 = pillar(-1458,1379)
    turn = intersect(p1,a4,a5,lambda h:(0,h,a5[2]))
    def post(z,h):
        return intersect(a5,D,corner,lambda x:(x,h,z))
    lip = [(0,1360,-1676),intersect(turn,a5,(0,1360,-1676),lambda h:post(-1620,h))]
    lintel = [(0,1302,-1632),post(-1551,1283)]
    paint(back[0],r0,r1,back[1])
    paint(back[1],r1,r2,corner)
    screen(back,lintel,(0,1177,-1793),(388,1175,-1748))
    face('roof',wind[0],a2,a3,p0)
    face('roof',p0,p1,a4,a3)
    face('roof',p1,a4,a5,turn)
    face('roof',turn,a5,lip[1],lip[0])
    band('trim',lip,lintel)

    w = [pillar(z,h) for z,h in [
        (877,915),(560,1120),(301,1247),(104,1319),(-195,1353),
        (-670,1351),(-1128,1321),(-1192,1295),(-1300,1064),(-1284,1013)]]
    face('frame',cowl[-1],A,a2)
    face('frame',A,a2,a3,w[3],w[2],w[1],w[0])
    face('frame',a3,a4,a5,w[6],w[5],w[4],w[3])
    face('frame',a5,D,w[9],w[8],w[7],w[6])
    face('frame',D,A,w[0],w[9])
    face('frame',D,a5,lip[1],lintel[1],corner)

    def bow(z,h):
        return pillar(z,h)[0]+18,h,z
    u,v = bow(75,1123),bow(-843,1170)
    fan('glass',u,v,w[4],w[3],w[2],w[1],w[0],w[9],v)
    fan('glass',v,*w[4:])

    # The lower bumper has its own plan, independently of the sweep of the
    # glass. Intersect the last facet with both the floor and the outer wing.
    def lower_edge(rim,rake,floor):
        def base(p):
            x,y,z = p
            d = solve(lambda t:t-z-rake*(floor(t)-y))
            return x,floor(d),d
        line = list(map(base,rim[:-1]))
        end = 1200 if rim is front_rim else -2300
        line.append(intersect(*rim[-2:],line[-1],lambda t:side(end+t,floor(end+t))))
        for i in range(len(rim)-1):
            paint(rim[i],rim[i+1],line[i+1],line[i])
        return line

    def rear_floor(z):
        return sill-.054*(z+940)

    toe = lower_edge(front_rim,.129,lambda z:sill)
    heel = lower_edge(rear_rim,-.162,rear_floor)

    # Wheel openings include travel for steering and the 40 mm suspension
    # drop. The inboard point is above the shoulder of the largest tyre.
    def arch(z,inner,span,apex,heights,offsets):
        lip = [side(z+dz,h) for h,dz in zip(heights,offsets)]
        a = (inner,sill,z+span)
        b = (inner,sill if z>0 else rear_floor(z-span),z-span)
        u = (*apex,z)
        fan('trim',a,lip[0],lip[1],u)
        fan('trim',b,lip[-1],lip[-2],u)
        fan('trim',u,*lip[1:-1])
        face('trim',a,b,u)
        return lip,[lip[0],a,b,lip[-1]]

    front,front_base = arch(hub,435,466,(84,927),
        [sill,433,578,677,716,677,578,433,sill],[382,378,298,169,0,-169,-298,-378,-382])
    rear,rear_base = arch(-hub,520,521,(330,930),
        [sill,423,566,663,704,663,566,423,rear_floor(-hub-377)],[377,365,286,163,0,-163,-286,-365,-377])
    paint(toe[-1],front_rim[-1],F,P,*front[4::-1])
    paint(P,Q,*rear[4::-1],*front[:3:-1])
    paint(Q,R,rear_low[-1],rear_rim[-1],heel[-1],*rear[:3:-1])
    front_centre = (0,sill,hub-466)
    rear_centre = (0,*rear_base[1][1:])
    rear_end = (0,*rear_base[2][1:])
    face('trim',*toe,*front_base[:3],front_centre)
    face('trim',front_centre,*front_base[2:],*rear_base[:2],rear_centre)
    face('trim',rear_centre,*rear_base[1:3],rear_end)
    face('trim',rear_end,*rear_base[2:],*heel[::-1])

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


    # The short stalk seats on the narrow ledge below the window. The five
    # corners of the mirror itself are on one rearward-facing plane.
    mirror = [(x,h,597-.565*(x-826)) for x,h in
              [(826,935),(988,950),(1013.5,994),(979,1043),(837,1074)]]
    cap = (902,1010,751)
    foot = (811,899,812)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:])
    fan('trim',foot,cap,mirror[-1],mirror[0],mirror[1],cap)

    # Grille trim stops at the inner tips of the white covers. Split the
    # inserts at the panel joints to keep them flat and close to the skin.
    def grille(x,h):
        return nose.point(0 if x<=edge else 1,x,h)[2]
    edge = nose.joint(1,604)[0]
    inset('grille',grille,[(0,608),(edge,608),(edge,694),(0,694)],3)
    inset('grille',grille,[(edge,608),(415,608),(458,694),(edge,694)],3)
    stripe = 'metal' if golf_r else 'red'
    inset(stripe,grille,[(0,621),(edge,621),(edge,639),(0,639)],6)
    inset(stripe,grille,[(edge,621),(422,621),(431,639),(edge,639)],6)

    front_panel = panel(front_rim,.129)
    def opening(outline):
        inset('grille',front_panel,outline,3)

    if golf_r:
        opening([(0,266),(443,266),(443,421),(0,421)])
        opening([(443,266),(542,266),(461,407),(443,421)])
        opening([(556,448),(743,455),(743,288),(635,288)])
        opening([(743,288),(786,290),(805,457),(743,455)])
        inset('metal',front_panel,[(603,354),(743,356),(743,370),(597,368)],6)
        inset('metal',front_panel,[(743,356),(797,357),(800,371),(743,370)],6)
    else:
        opening([(0,303),(443,303),(443,448),(0,448)])
        opening([(443,303),(474,323),(527,449),(443,448)])
        opening([(743,458),(807,462),(789,301),(743,284)])
        for i in range(3):
            x,h = 553+17*i,310+47*i
            opening([(x,h),(743,h+6),(743,h+25),(x+8,h+13)])

    bumper = panel(rear_rim,-.162)
    # The dark valance runs across the bottom and steps up to the
    # exhausts. Each finish follows the underlying bumper facet.
    inset('accent',bumper,[(0,256),(352,255),(352,374),(0,374)],-3)
    inset('accent',bumper,[(352,255),(616,254),(616,304),(550,365),(352,374)],-3)
    inset('accent',bumper,[(0,445),(260,445),(260,553),(0,553)],-3)
    for x in ([400,502] if golf_r else [492]):
        for group,r,offset in [('metal',47,-6),('grille',39,-9)]:
            inset(group,bumper,[(x+r*math.cos(i*math.pi/3),
                 (302 if golf_r else 294)+.88*r*math.sin(i*math.pi/3)) for i in range(6)],offset)

    # Build the editable, metre-scale Blender mesh and export its triangles.
    finish = '2353ae' if golf_r else 'e0e3e7'
    colors = dict(paint=finish, frame=finish, roof=finish, housing='bbc5ce' if golf_r else finish,
                  glass='34495b', trim='212832', head='ffffff', tail='e32032', red='e31e32',
                  mirror='667785', grille='0b1016', accent='212832', metal='939ea5')
    mesh = bpy.data.meshes.new(code+' • five-door hatchback')
    mesh.from_pydata([(x/1000,-z/1000,(y-drop)/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        if bpy.app.version < (5,0,0):
            mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = mat.diffuse_color
        shader.inputs['Roughness'].default_value = .19 if tag=='glass' else .42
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
        if not surface(f) and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate face',group,tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof':
            assert f.normal.z>.8, ('folded roof',tri)
        if group=='frame':
            assert f.normal.z>0, ('folded window frame',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

    # Only the two mirror feet enter the frame. Check triangles without a shared
    # vertex, so the intentional common edges on the shell don't count as clashes.
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            assert {kind(f),kind(g)}=={'trim','frame'}, ('intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
            base = f if kind(f)=='trim' else g
            assert any(tuple(map(abs,game(v)))==(foot[0],foot[1]-drop,foot[2]) for v in base.verts), ('unexpected overlap',i,j)
            contacts.add(base.calc_center_median().x>0)
    assert len(contacts)==2, 'detached mirror'
    assert all(-rear_z<=game(v)[2]<=front_z for v in bm.verts), 'trim outside bumper envelope'
    assert max(abs(x) for tri in triangles['paint'] for x,y,z in tri)==899.5, 'body width'
    assert 450 <= len(bm.faces) <= 550, 'triangle budget'
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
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
    assert abs(high[0]-low[0]-2.027)<1e-6, ('width with mirrors',low,high)
    assert abs(high[1]-low[1]-(front_z+rear_z)/1000)<1e-6, ('length',low,high)
    assert abs(low[2]-(sill-drop)/1000)<1e-6 and abs(high[2]-(1442-drop)/1000)<1e-6, ('body height',low,high)
    obj = bpy.data.objects.new(code+' • Golf VII • five-door',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = '2014 EU R • 4MOTION • 6MT' if golf_r else '2013 EU GTI • 6MT'
    obj['triangles'] = len(mesh.polygons)
    obj['wheelbase_mm'] = wheelbase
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
    (out/(code+'.json')).write_text(json.dumps(triangles))

    coords,groups = {},{}
    for tag,tris in triangles.items():
        groups[tag] = [coords.setdefault(p,len(coords)) for tri in tris for p in tri]
    rows = [f'{i}:'+json.dumps(glass_normals[p].round(6).tolist(),separators=(',',':'))
            for p,i in coords.items() if p in glass_normals]
    def profile(points):
        return json.dumps([[round(z/1000,6),round((y-drop)/1000,6)] for x,y,z in points],separators=(',',':'))

    outline = [A,cowl[-1],a2,a3,a4,a5,lip[1],lintel[1],corner,D]
    return [a for p in coords for a in p], groups, rows, profile(outline), profile(w)

def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'


# The shell and normal tables are shared. Check the actual BMesh indices
# before reusing them. Keep both coordinate tables as exported, so the
# 6 mm difference in ride height is also present in the editable files.
gti, r = build(False), build(True)
common = ('paint','head','tail','glass','roof','trim','frame','mirror','housing')
assert all(gti[1][k]==r[1][k] for k in common) and gti[2]==r[2], 'shell topology diverged'
source = """// Blender 生成。取点及导出见 reference/blueprints/Volkswagen-Golf-GTI-Mk7/docs/model.py。
// 共用车壳索引和玻璃法线。坐标单位 mm，车轴中点为原点，GTI / R 半轴距 1315.5 / 1315。
const golf7Shell={
"""
parts = ['  '+k+':'+js_array(gti[1][k],24) for k in common]
parts.append('  glassNormals:{\n    '+',\n    '.join(gti[2])+'\n  }')
source += ',\n'.join(parts)+'\n};\n'
for name,(xyz,groups,_,outline,window) in [('gti7',gti),('golf7r',r)]:
    parts = ['  ...golf7Shell','  xyz:'+js_array(xyz,15)]
    parts.extend('  '+k+':'+js_array(values,24) for k,values in groups.items() if k not in common)
    source += '\nexport const '+name+'Mesh={\n'+',\n'.join(parts)+'\n};\n'
    source += f'export const {name}Roofline={outline};\n'
    source += f'export const {name}SideGlass={window};\n'
(out/'golf7-mesh.mjs').write_text(source)
print('Golf VII output',out)
