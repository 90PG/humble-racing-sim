"""Fit GD3, GE8 RS, GK5 RS and GS4 HOME. Blender 5.3, no game runtime needed.

blender -b --factory-startup --python-exit-code 1 -P docs/model.py -- OUT
Each stations.py describes a different shell, in mm (left, up, forward).
The reference origin is on the road halfway between the axles.
"""
import json
import math
from pathlib import Path
import runpy
import sys
import tempfile
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def solve(error, t=0):
    """Solve a linear equation such as the intersection of two folds."""
    a = error(t)
    return t + a / (a - error(t + 1))


def plane_height(a,b,c,x,z):
    # In the game's millimetre coordinates +Y is up and +Z is forward.
    ax,ay,az = a
    bx,by,bz = b
    cx,cy,cz = c
    det = (bx-ax)*(cz-az)-(bz-az)*(cx-ax)
    u = ((x-ax)*(cz-az)-(z-az)*(cx-ax))/det
    v = ((bx-ax)*(z-az)-(bz-az)*(x-ax))/det
    return ay+u*(by-ay)+v*(cy-ay)


def scene_for(c, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = bpy.data.collections.new(c.code + ' • JDM & shared five-door elevations')
    scene.collection.children.link(refs)
    q = math.pi/2
    bases = dict(front=((q,0,0), (0,2.6,0)), rear=((q,0,2*q), (0,-2.6,0)),
                 side=((q,0,q), (-1.17,0,0)), top=((0,0,q), (0,0,-.05)))
    for name, (u, v, scale) in c.images.items():
        pic = bpy.data.images.load(str(folder / (name + '.png')))
        w, h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = 'IMAGE'
        ref.data = pic
        ref.rotation_euler, ref.location = bases[name]
        ref.empty_image_offset = (-u/w, v/h-1)
        ref.empty_display_size = max(w,h)/scale
        ref.empty_image_depth = 'BACK'
        ref.empty_image_side = 'FRONT'
        ref.show_empty_image_perspective = False
        ref.show_empty_image_only_axis_aligned = True
        ref.hide_render = ref.hide_select = True
        ref.color[3] = .72
    return scene, refs


class Skin:
    """A half shell. Both sides share the same centreline and exact seam vertices."""
    def __init__(self):
        self.vertices, self.faces, self.groups = {}, [], []

    def face(self, group, *points, full=False):
        for side in ((1,) if full else (1,-1)):
            indices = []
            for x, h, z in points:
                key = tuple(round(a, 4) for a in (x*side, h, z))
                k = self.vertices.setdefault(key, len(self.vertices))
                if not indices or k != indices[-1]:
                    indices.append(k)
            if indices[-1] == indices[0]:
                indices.pop()
            if len(indices) > 2:
                assert len(set(indices)) == len(indices), (group, points)
                self.faces.append(indices)
                self.groups.append(group)

    def paint(self, *points):
        self.face('paint', *points)

    def fan(self, group, pivot, *boundary):
        for a, b in zip(boundary, boundary[1:]):
            self.face(group, pivot, a, b)


class End:
    """Facets defined by the half-plan at one height and each panel's rake."""
    def __init__(self, sign, height, contour, rakes):
        self.sign = sign
        self.height = height
        self.panels = [(x, d, (d1-d)/(x1-x), rake)
                       for (x,d), (x1,d1), rake in zip(contour[:-1], contour[1:], rakes, strict=True)]

    def point(self, index, x, h):
        x0, d, sweep, rake = self.panels[index]
        return x, h, self.sign*(d+sweep*(x-x0)+rake*(h-self.height))

    def joint(self, i, h):
        x = solve(lambda x: self.point(i-1,x,h)[2] - self.point(i,x,h)[2])
        return self.point(i, x, h)

    def corner(self, flank, h):
        z = solve(lambda z: self.point(-1,flank(z,h),h)[2]-z, 1700*self.sign)
        return flank(z,h), h, z

    def row(self, h, flank):
        return [self.point(0,0,h), *(self.joint(i,h) for i in range(1,len(self.panels))), self.corner(flank,h)]

    def insert(self, skin, group, contour, inset=2):
        # Clip a trim polygon at each change of plane, and offset it in Z only.
        for i in range(len(self.panels)):
            poly = contour
            for edge, direction in ((i,1), (i+1,-1)):
                if edge in (0, len(self.panels)) or not poly:
                    continue
                def distance(x, y):
                    return direction*(x-self.joint(edge,y)[0])
                clipped = []
                for a,b in zip(poly, poly[1:]+poly[:1]):
                    f, g = distance(*a), distance(*b)
                    if f >= 0:
                        clipped.append(a)
                    if f*g < 0:
                        clipped.append(tuple(u + (v-u)*f/(f-g) for u,v in zip(a,b)))
                poly = clipped
            if len(poly) >= 3:
                skin.face(group, *((x,y,self.point(i,x,y)[2]+self.sign*inset) for x,y in poly))

    def surround(self, skin, tag, low, high, lens):
        # The upper and lower edge of a lamp cross one wing fold. The lens
        # replaces the metal between these edges, leaving no overlapping paint.
        lower, upper = lens
        a,b = [[self.point(1,*p) for p in line] + [self.joint(2,y)] +
               [self.point(2,*p) for p in outer] for line,y,outer in lens]
        skin.paint(low[0],low[1],high[1],high[0])
        skin.paint(low[1],a[0],b[0],high[1])
        for i in [1,2]:
            u,v = [(pts[:len(row[0])+1] if i==1 else pts[len(row[0]):])
                   for pts,row in [(a,lower),(b,upper)]]
            skin.face(tag, *u, *reversed(v))
            skin.paint(low[i],*u,low[i+1])
            skin.paint(high[i],*v,high[i+1])
        skin.paint(low[-1],high[-1],b[-1],a[-1])


def body(c):
    skin = Skin()
    paint, face, fan = skin.paint, skin.face, skin.fan
    length, width, height, wb, nose_length = c.size
    half = wb/2
    front_z, rear_z = half+nose_length, length-half-nose_length
    fx, rx, lean, front_cut, back_cut = c.side
    front_arch, rear_arch = half+fx, -half-rx
    def crease(z):
        return c.crease[0]+c.crease[1]*z

    tuck = getattr(c,'door_inset',0)
    def flank(z,h):
        # Narrower doors meet the flare at the inner arch crown.
        inset = tuck*max(0,min(1,(front_arch-z)/(fx+rx),(z-rear_arch)/(fx+rx)))
        return width/2 - inset + lean*(h-crease(z)) - front_cut*max(z-front_arch,0) + back_cut*min(z-rear_arch,0)

    def side(z,h):
        return flank(z,h),h,z

    def belt(z):
        return c.belt[0]+c.belt[1]*z

    def pillar(z,h):
        return c.belt[2]-c.belt[3]*(h-belt(z)),h,z

    A,B = [pillar(z,belt(z)) for z in c.posts]
    F,R = [side(z,crease(z)) for z in (front_arch,rear_arch)]
    # Cut a triangular mounting pad into the shoulder. Its upper edge is
    # shared with the window frame, the other two edges with the door.
    my,mz,reach = c.mirror
    seat_front,seat_rear = [pillar(z,belt(z)) for z in (mz+48,mz-48)]
    t = 30/(belt(mz)-crease(mz))
    seat_base = (A[0]+t*(F[0]-tuck-A[0]),belt(mz)-30,mz)
    front_door,rear_door = F,R
    if tuck:
        front_door,rear_door = [side(z,crease(z)) for z in (half-rx,-half+fx)]
        paint(F,A,front_door)
        paint(R,B,rear_door)
    paint(front_door,rear_door,B,seat_rear,seat_base,seat_front,A)

    # The two headlamp planes continue down to the bumper. The lower
    # panels use the same plan at the break, avoiding diagonal transition faces.
    chest, inset, rake, brow_y, outer = c.nose
    pitch,base_y = c.bumper
    plan = [(x,front_z-d) for x,d in inset]
    nose = End(1,chest,plan,[rake]*3)
    front = End(1,chest,plan,[pitch]*3)
    low = nose.row(chest,flank)
    lip = front.row(base_y,flank)
    for i in range(3):
        paint(low[i],low[i+1],lip[i+1],lip[i])

    # Intersect the hood with each headlamp panel before cutting out the
    # lens. The grille, brow and windshield thus share a few flat panels.
    c0,(cx,_,cz),c2 = c.cowl
    p0 = nose.point(0,0,brow_y[0])
    p2 = nose.joint(2,brow_y[1])
    p3 = nose.point(2,*outer)
    if c.code in ('GD3','GS4'):
        # The front of the hood pitches down from the lamp shoulder.
        crown = (0,plane_height(c0,c2,p2,0,p2[2]),p2[2])
        c1 = (cx,plane_height(c0,c2,p2,cx,cz),cz)
        paint(crown,p2,c2,c1,c0)
        hood_back = [crown]
    else:
        crown = c0
        c1 = (cx,plane_height(p0,p2,c0,cx,cz),cz)
        paint(p2,c2,c1)
        hood_back = [c1,c0]
    cowl = [c0,c1,c2]

    def brow_offset(h):
        x,_,z = nose.joint(1,h)
        return h-plane_height(p0,p2,crown,x,z)
    p1 = nose.joint(1,solve(brow_offset,brow_y[0]))
    hood = [p0,p1,p2,p3]
    paint(p0,p1,p2,*hood_back)
    paint(p2,p3,c2)
    nose.surround(skin,'head',low,hood,c.head)

    level,plan,rakes,bottom,upper,high_x = c.hatch
    hatch = End(-1,level,plan,rakes)
    below = hatch.row(bottom,flank)
    deck = [hatch.point(0,0,upper[0]),hatch.joint(1,upper[1]),hatch.joint(2,upper[2]),
            hatch.point(2,high_x,upper[3])]
    hatch.surround(skin,'tail',below,deck,c.tail)
    y,profile,rake,base_y = c.valance
    rear = End(-1,y,[(x,rear_z-d) for x,d in profile],[rake]*4)
    step,heel = [rear.row(h,flank) for h in (y,base_y)]
    for i in range(4):
        paint(step[i],step[i+1],heel[i+1],heel[i])
        paint(below[i],step[i],step[i+1])
        if i<3:
            paint(below[i],below[i+1],step[i+1])
    # Horizontal sill, open arches, recessed wheel tubs. A 40 mm body drop
    # and a steered 215 section must both fit behind the front opening.
    def arch(z,inner):
        foot = lip[-1][1] if z>0 else heel[-1][1]
        h0,h1 = (foot,c.sill) if z>0 else (c.sill,foot)
        d = c.arch
        offsets = [350,344,251,fx,-rx,-251,-344,-350]
        heights = [h0,437+d,595+d,668+d,668+d,595+d,437+d,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
        a,b = (inner,h0,z+350),(inner,h1,z-350)
        u,v = (inner,730,z+350),(inner,730,z-350)
        fan('trim',u,a,*ring[:4],v)
        fan('trim',v,b,*ring[:2:-1])
        face('trim',a,b,v,u)
        return ring,[ring[0],a,b,ring[-1]]

    f,pf = arch(half,432)
    r,pr = arch(-half,583)
    paint(F,low[-1],lip[-1],*f[:4])
    paint(front_door,rear_door,*r[3::-1],*f[:3:-1])
    paint(F,front_door,f[4],f[3])
    paint(R,rear_door,r[3],r[4])
    paint(R,below[-1],step[-1],heel[-1],*r[:3:-1])
    # One continuous front floor under the engine and sills. The rear
    # floor rises to the bumper between the two wheel tubs.
    def floor(*points):
        face('trim',*points,*[(-x,h,z) for x,h,z in reversed(points)],full=True)
    floor(*lip,pf[0],pf[1],pf[2],pf[3],pr[0],pr[1])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])
    paint(F,low[-1],hood[-1])
    paint(R,below[-1],deck[-1])
    paint(F,p3,A)
    paint(A,p3,c2)

    # The shoulder at the rear remains unbroken until it turns into the lamp.
    back = c.back
    D = c.post_base
    fan('paint',deck[1],deck[0],back[0],back[1])
    paint(R,deck[3],B)
    if c.code=='GK5':
        # The RS lamp climbs beside the backlight, up to the upper seal.
        # Close the jamb alongside the glass instead of running a ledge
        # through it from the bottom of the hatch.
        D = deck[3]
        paint(deck[1],back[1],back[2])
        paint(deck[1],back[2],deck[2])
    else:
        paint(deck[1],deck[2],back[1])
        paint(back[1],deck[2],back[2])
        paint(back[2],deck[2],D)
        paint(deck[2],deck[3],D)
        paint(B,deck[3],D)


    # Roof panels continue over the hatch to the actual lip, then return to
    # the upper glass seal. The RS spoiler is part of the same closed solid.
    brow, peak, after, root, fly = c.roof
    def roof(a,b,x,z):
        return x, a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])-c.roll*x, z
    def rail(a,b,z):
        h = solve(lambda y: roof(a,b,pillar(z,y)[0],z)[1]-y)
        return pillar(z,h)

    r1 = rail(brow,peak,c.rail[0])
    r2 = rail(brow,peak,peak[2])
    r3 = rail(peak,after,after[2])
    r4 = rail(after,root,root[2])
    front_top = [brow,roof(brow,peak,*c.rail[1])]
    lip_top = [fly,roof(root,fly,*c.rail[2])]
    lip_under = [(x,h-c.sp_depth,z+4) for x,h,z in lip_top]
    lintel = c.lintel
    face('roof',peak,*front_top,r1,r2)
    face('roof',peak,r2,r3,after)
    if c.code=='GS4':
        # HOME has a 1540 mm roof antenna above the 1515 mm roof panel.
        tip = (0,height,-1288)
        fin = [roof(after,root,x,z) for x,z in [(0,-1120),(33,-1288),(0,root[2])]]
        face('roof',after,r3,r4,*reversed(fin))
        fan('roof',tip,*fin)
    else:
        face('roof',after,r3,r4,root)
    face('roof',root,*lip_top,r4)
    face('roof',lip_top[0],lip_top[1],lip_under[1],lip_under[0])
    face('roof',r4,lip_top[-1],lip_under[-1])
    fan('trim',lintel[0],*lip_under,lintel[-1])
    face('trim',r4,lip_under[-1],lintel[-1])
    fan('glass',c.front_mid,*cowl,*reversed(front_top))
    fan('glass',c.rear_mid,*back,*reversed(lintel))
    fan('frame',cowl[-1],A,r1,front_top[-1])
    if c.code=='GK5':
        paint(deck[2],back[-1],lintel[-1])
        paint(deck[2],lintel[-1],D)
        paint(D,lintel[-1],r4)
    else:
        fan('frame',back[-1],D,r4,lintel[-1])
    face('frame',D,r4,B)
    w = [pillar(z,y) for z,y in c.window]
    face('frame',A,r1,r2,*w[3::-1])
    face('frame',r2,r3,r4,*w[5:2:-1])
    face('frame',r4,B,*w[9:4:-1])
    face('frame',B,seat_rear,seat_front,A,w[0],w[-1])

    def glass_mid(z,h):
        return pillar(z,h)[0]+21,h,z
    u,v = [glass_mid(*pt) for pt in c.window_mid]
    fan('glass',u,v,*w[4::-1],v)
    face('glass',v,w[0],w[-1])
    fan('glass',v,*w[4:])

    # Mirror glass and cap share their perimeter. Seat the short black stem
    # on the outer door panel just below the front quarter light.
    mirror = [(x,my+dh,mz-.52*(x-818)) for x,dh in
              [(815,-45),(reach-14,-37),(reach,31),(reach-71,72),(819,68)]]
    cap = (906,my+16,mz+98)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:],mirror[0])
    # Close the short stalk onto shared vertices without penetrating the glass.
    for p,q,a,b in [(seat_front,seat_base,cap,mirror[1]),
                    (seat_base,seat_rear,mirror[1],mirror[0]),
                    (seat_rear,seat_front,mirror[0],cap)]:
        face('trim',p,q,a)
        face('trim',q,a,b)
    for group,plane,contour in c.trim:
        [nose,front,hatch,rear][plane].insert(skin,group,contour)

    def profile(points):
        return [[round(z/1000,6),round(h/1000,6)] for x,h,z in points]
    outer = [A,cowl[-1],front_top[-1],r1,r2,r3,r4]
    if c.code!='GK5':
        outer.extend([lintel[-1],back[-1]])
    outer.extend([D,B])
    def metres(row):
        return [round(v/1000,6) for v in row]
    def section(p):
        x,h,z = p
        return metres((z,x,h))
    skin.physics = dict(
        body=[section(p) for p in (step[0],R,F,low[0])],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((peak[1],r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((cowl[0][1],cowl[2][0],cowl[0][2],height,front_top[1][0],brow[2])),
        roofline=profile(outer),sideGlass=profile(w))
    skin.stations = dict(front=front_z,rear=rear_z,lo=low,hood=hood,deck=deck,below=below,
                         step=step,rail=[r1,r2,r3,r4],A=A,B=B,foot=[seat_front,seat_base,seat_rear],wing=lip_top)
    return skin


def build(c, folder, out):
    scene, refs = scene_for(c,folder)
    skin = body(c)
    colors = dict(paint=c.color,roof=c.color,frame=c.color,housing=c.color,mirror='667785',
                  trim='212832',glass='34495b',head='ffffff',tail='e32032',grille='0b1016',accent='212832')
    mesh = bpy.data.meshes.new(c.code+' shell')
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in skin.vertices],[],skin.faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,skin.groups,strict=True):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
        if not poly.use_smooth and len(poly.vertices)>3:
            points = [mesh.vertices[i].co for i in poly.vertices]
            err = max(abs((p-points[0]).dot(poly.normal)) for p in points)
            assert err<=.00001, (c.code,'non-planar panel',group,poly.index,err)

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
    # Adjacent coplanar faces at the mirror plane form one panel.
    joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts) and len(e.link_faces)==2
             and kind(e.link_faces[0])==kind(e.link_faces[1]) and e.calc_face_angle()<1e-4]
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2 and
              sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    bmesh.ops.dissolve_verts(bm,verts=unused)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    groups = {}
    for f in bm.faces:
        tag = kind(f)
        if not surface(f) and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        groups.setdefault(tag,[]).append(tri)
        assert f.calc_area()>=1e-7, (c.code,'degenerate',tag,tri)
        if tag in ('head','tail','mirror'):
            assert f.normal.y*(-1 if tag=='head' else 1)>0, (c.code,'reversed',tag,tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, (c.code,'seam',[game(v) for v in e.verts])
    counts = {k:len(v) for k,v in groups.items()}
    assert len(bm.faces) <= 500, (c.code, len(bm.faces))
    assert set(counts) >= {'paint','roof','frame','glass','head','tail','mirror'}, (c.code, counts)
    print(c.code,len(bm.faces),counts)
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j:
            f,g = bm.faces[i],bm.faces[j]
            assert not set(f.verts).isdisjoint(g.verts), (c.code,'intersection',kind(f),kind(g),i,j)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    # Guard the CAD output against accidental scale, centering, or four-view drift.
    game_vertices = [(round(v.co.x*1000,3), round(v.co.z*1000,3), round(-v.co.y*1000,3)) for v in mesh.vertices]
    _, ys, zs = zip(*game_vertices)
    length,width,height,wb,overhang = c.size
    nose = wb/2 + overhang
    assert abs(max(zs)-nose)<.01 and abs(min(zs)-(nose-length))<.01, (c.code,'overhang')
    assert min(ys)>0 and abs(max(ys)-height)<.01, (c.code,'height')
    halfwidth = max(abs(x) for tri in groups['paint'] for x,h,z in tri)
    assert abs(halfwidth-width/2)<.01, (c.code,'body width',halfwidth)
    obj = bpy.data.objects.new('Honda Fit • '+c.code+' • '+c.version,mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = c.size[3]
    obj['track_mm'] = c.tracks
    obj['triangles'] = len(mesh.polygons)
    obj['reference'] = c.reference
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.75)
            view.region_3d.view_distance = 5.6
            view.region_3d.view_rotation = Vector((7,-8,3)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for pic in refs.objects:
        pic.data.filepath = '//../'+pic.name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(c.code+'.blend')))
    (out/(c.code+'.json')).write_text(json.dumps(groups,separators=(',',':')))
    (out/(c.code+'-meta.json')).write_text(json.dumps(skin.stations,indent=2))

    def array(values,stride):
        def number(v):
            return str(int(v)) if int(v)==v else str(v)
        rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'
    coords, indices = {},{}
    for tag,tris in groups.items():
        indices[tag] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
    lines = ['export const '+c.key+'Mesh={\n  xyz:'+array([v for p in coords for v in p],15)]
    lines.extend('  '+tag+':'+array(index,24) for tag,index in indices.items())
    module = ',\n'.join(lines)+'\n};\n'
    module += 'export const '+c.key+'Shape={\n  mesh:'+c.key+'Mesh,sill:'+str(c.sill/1000)+',archLiners:true,\n'
    module += ',\n'.join('  '+name+':'+json.dumps(row,separators=(',',':')) for name,row in skin.physics.items())
    module += '\n};\n'
    return module


args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = Path(args[0]).resolve() if args else Path(tempfile.mkdtemp(prefix='fit-'))
out.mkdir(parents=True,exist_ok=True)
base = Path(__file__).resolve().parents[2]
source = '// Blender • reference/blueprints/Honda-Fit-GD3/docs/model.py • mm, +Z forward, Y up.\n'
for code in ('GD3','GE8','GK5','GS4'):
    folder = base / ('Honda-Fit-'+code)
    script = folder/'docs/stations.py'
    assert script.is_file(), ('missing station file', script)
    spec = SimpleNamespace(**{k:v for k,v in runpy.run_path(str(script)).items() if not k.startswith('_')})
    source += '\n// '+code+' '+spec.version+'\n'+build(spec,folder,out)
(out/'fit-mesh.mjs').write_text(source)
