"""Plane intersections and panel joins for the two early MX-5 generations."""
import numpy as np

X,Y,Z,W = np.eye(4)


def plane(a,b,c):
    n = np.cross(np.subtract(b,a),np.subtract(c,a))
    return np.r_[n,-n@a]


def distance(plane,p):
    return plane[:3] @ p + plane[3]


def meet(*planes):
    a = np.array(planes)
    return np.linalg.solve(a[:,:3], -a[:,3])


def mirror(p):
    return np.array([-p[0],p[1],p[2]])


def bridge(skin,a,b,group='paint'):
    skin.face(group,mirror(a),a,b,mirror(b),full=True)


def opening(skin,a,b,rim):
    """Replace the middle of a panel with an opening, on both sides of X=0."""
    bridge(skin,a,rim[0])
    bridge(skin,b,rim[-1])
    skin.paint(a,*rim,b)


def partition(contour,a,b):
    # The same edge in elevation intersects both the bezel and the paint.
    # Its X may change with height, e.g. on the corner of the NB.
    def side(p):
        return p[0]-a[0]-(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1])
    for j,p in enumerate(contour):
        if side(p) > 0:
            assert j > 0, (a,b,contour)
            q = contour[j-1]
            v = q + (p-q)*(-side(q)/(side(p)-side(q)))
            return contour[:j]+[v], [v]+contour[j:]
    return contour, []


def lens(skin,top,bottom,upper,lower,group,breaks=None):
    """Cut one continuous lens across all the planes of the body."""
    start = True
    upper,lower = [list(map(np.array,line)) for line in (upper,lower)]
    for i,(left,right,low,high) in enumerate(zip(top,top[1:],bottom,bottom[1:])):
        extra = (breaks or {}).get(i,[])
        if not upper or upper[0][0] > max(right[0],high[0]):
            skin.paint(left,*extra,right,high,low)
            continue
        u,upper = partition(upper,right,high)
        v,lower = partition(lower,right,high)
        assert bool(upper) == bool(lower)
        normal = np.cross(right-left,low-left)
        def surface(p):
            d = (left@normal-p@normal[:2])/normal[2]
            return np.array([*p,d])
        a,b = [list(map(surface,line)) for line in (u,v)]
        if start:
            skin.paint(left,*extra,right,*reversed(a),*b,high,low)
        elif not upper:
            skin.paint(left,*extra,right,high,low,*b,*reversed(a))
        else:
            skin.paint(left,*extra,right,*reversed(a))
            skin.paint(low,high,*reversed(b))
        skin.face(group,*a,*reversed(b))
        start = False
    assert not upper and not lower


def side_marker(top,bottom,flank,height,start,end):
    # Amber reflector spanning the last crease of the front bumper. The
    # long edges meet exactly at that crease. 1.6 mm proud of the paint.
    a,b = map(np.array,(top[-1],bottom[-1]))
    across = top[-2]-a
    def section(h):
        x,_,z = a+(b-a)*((h-a[1])/(b[1]-a[1]))
        tip = x+(end-z)*across[0]/across[2]
        return [[flank(start,h)+1.6,h,start], [x+1.6,h,z], [tip+1.6,h,end]]
    low,high = section(height-16),section(height+16)
    return [(low[i],high[i],high[i+1],low[i+1]) for i in (0,1)]


def export(scene,name,skin,station,axis=None):
    """Check the open attachment loop, orient faces and export indexed mm."""
    import bpy
    import bmesh
    from mathutils.bvhtree import BVHTree
    from collections import Counter
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in skin.vertices],[],skin.faces)
    mesh.update()
    assert not mesh.validate()
    decals = ('amber','reflector')
    colors = dict(floor=(.016,.019,.024),amber=(1,.31,.015),reflector=(.71,.01,.01),paint=(.47,.056,.03),tail=(.81,.02,.03),head=(1,1,1),
                  grille=(.014,.019,.024),trim=(.02,.03,.04),metal=(.31,.36,.38))
    groups = list(dict.fromkeys(skin.groups))
    for group in groups:
        mat = bpy.data.materials.new(group)
        mat.diffuse_color = (*colors[group],1)
        mesh.materials.append(mat)
    for face,tag in zip(mesh.polygons,skin.groups,strict=True):
        face.material_index = groups.index(tag)
        face.use_smooth = False
        points = [mesh.vertices[i].co for i in face.vertices]
        error = max(abs((p-points[0]).dot(face.normal)) for p in points)
        if tag not in ('metal','trim'):
            assert error < .000003,(name,tag,face.index,error,points)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # Keep the coordinates shared with the side panels at source precision.
    # Triangulation may change face indices but must not move the vertices.
    coords = list(skin.vertices)
    def mm(v):
        return coords[v.index]
    def seam(v):
        if isinstance(station,int):
            return abs(mm(v)[2]-station)<.001
        return any(np.linalg.norm(np.subtract(mm(v),p))<.001 for p in station)
    for e in bm.edges:
        marker = all(groups[f.material_index] in decals for f in e.link_faces)
        assert e.is_manifold or e.is_boundary and (marker or all(map(seam,e.verts))), [mm(v) for v in e.verts]
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.normal_update()
    if axis:
        # The side parts are two disjoint, mirrored islands.
        for sign in (-1,1):
            half = [f for f in bm.faces if sign*f.calc_center_median().x>0]
            material = 'trim' if axis=='glass' else 'paint'
            face = max((f for f in half if groups[f.material_index]==material),key=lambda f:f.calc_area())
            if (face.normal.y if axis=='glass' else face.normal.x*sign)<0:
                bmesh.ops.reverse_faces(bm,faces=half)
    else:
        end = 'tail' if 'tail' in groups else 'head' if 'head' in groups else 'grille'
        anchor = max((f for f in bm.faces if groups[f.material_index]==end),key=lambda f:f.calc_area())
        if anchor.normal.y*(1 if end=='tail' else -1) < 0:
            bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
    # Reflectors are separate islands. Their faces must point outwards
    # independently of the end used for the rest of the clip.
    for f in bm.faces:
        if groups[f.material_index] in decals and f.normal.x*f.calc_center_median().x<0:
            f.normal_flip()
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='FIXED',ngon_method='BEAUTY')
    bm.normal_update()
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j:
            a,b = bm.faces[i],bm.faces[j]
            assert not set(a.verts).isdisjoint(b.verts), (name,[mm(v) for v in a.verts],[mm(v) for v in b.verts])
    assert min(f.calc_area() for f in bm.faces) > 1e-9
    assert all(e.is_contiguous or e.is_boundary for e in bm.edges)
    print(name,len(bm.faces),dict(Counter(groups[f.material_index] for f in bm.faces)))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)

    def array(values,stride):
        chunks = [','.join(values[i:i+stride]) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(chunks)+'\n  ]'
    actual = [(v.co.x*1000,v.co.z*1000,-v.co.y*1000) for v in mesh.vertices]
    assert np.allclose(actual,coords,rtol=0,atol=.0003),name
    xyz = [str(int(k)) if k == int(k) else str(k) for point in coords for k in point]
    lines = ['export const '+name+'={','  xyz:'+array(xyz,15)+',']
    for j,group in enumerate(groups):
        indices = [str(i) for f in mesh.polygons if f.material_index == j for i in f.vertices]
        lines.append('  '+group+':'+array(indices,24)+',')
    return '\n'.join(lines)+'\n};\n'


def mouth(skin, panels, profile, depth, paint='paint', fog=()):
    """Remove the intake from every front facet in XY. Collect each edge
    where the opening crosses a crease and continue that loop into the car.
    Coordinates in profile go anticlockwise, seen from the front.
    """
    def cross(a,b):
        return a[0]*b[1]-a[1]*b[0]
    def edges(loop):
        return zip(loop,loop[1:]+loop[:1])
    def key(p):
        return tuple(np.round(p[:2],5))

    def segments(path,clip,inside):
        for p,q in path:
            splits = [0,1]
            for a,b in edges(clip):
                det = cross(q-p,b-a)
                if abs(det) < 1e-8:
                    continue
                t = cross(a-p,b-a)/det
                u = cross(a-p,q-p)/det
                # A crease can end exactly at a vertex of the intake.
                # Include either endpoint even if u rounds just outside
                # the segment. Coincident cuts are merged by key() below.
                if 0 < t < 1 and -1e-9 <= u <= 1+1e-9:
                    splits.append(t)
            points = [p+t*(q-p) for t in sorted(splits)]
            for a,b in zip(points,points[1:]):
                if key(a) == key(b):
                    continue
                m = (a+b)/2
                if all(cross(y-x,m-x)>=-1e-6 for x,y in edges(clip)) == inside:
                    yield a,b

    def loops(pairs):
        out = {key(a):(a,b) for a,b in pairs}
        while out:
            start = p = next(iter(out))
            loop = []
            while True:
                a,b = out.pop(p)
                loop.append(a)
                p = key(b)
                if p == start:
                    break
            yield loop

    rim = []
    openings = [list(map(np.array,loop)) for loop in (profile,*fog)]
    for quad in panels:
        a,b,c,d = map(np.array,quad)
        face = [a[:2],b[:2],c[:2],d[:2]]
        normal = np.cross(b-a,c-a)
        assert normal[2] > 0 and abs(normal@(d-a)) < .001
        def project(p):
            return np.array([*p,(a@normal-p@normal[:2])/normal[2]])
        sides = list(edges(face))
        boundary = []
        for contour in openings:
            cuts = list(segments(edges(contour),face,True))
            rim.extend((project(p),project(q)) for p,q in cuts)
            sides = list(segments(sides,contour,False))
            boundary.extend((q,p) for p,q in cuts)
        for loop in loops(sides+boundary):
            skin.face(paint,*map(project,loop),full=True)

    for outline in loops(rim):
        mid = np.mean(outline,axis=0)
        if abs(mid[0]) > 460:
            # A shallow blind fog light socket in the facelift bumper.
            for a,b in edges(outline):
                skin.face('grille',a,b,mid-[0,0,9],full=True)
            continue
        focus = np.array([0,320,depth-1250])
        back = [p+(focus-p)*((depth-p[2])/(focus[2]-p[2])) for p in outline]
        assert min(p[2] for p in outline) > depth
        for (a,b),(c,d) in zip(edges(outline),edges(back)):
            skin.face('grille',a,b,d,c,full=True)
        skin.face('grille',*back,full=True)


def strip(a,b):
    """Planar panels, from the lower half section to the upper one."""
    yield [mirror(a[0]),a[0],b[0],mirror(b[0])]
    for i in range(1,len(a)):
        quad = [a[i-1],a[i],b[i],b[i-1]]
        yield quad
        yield list(map(mirror,reversed(quad)))
