"""Shared Blender helpers for calibrated, closed half-shells. Input units are mm."""
import json
import math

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
    refs = bpy.data.collections.new(c.code + ' • ' + getattr(c,'views','JDM & shared five-door elevations'))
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
    def __init__(self, finishes=None):
        self.vertices, self.faces, self.groups = {}, [], []
        self.finishes = finishes or {}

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

    def surround(self, skin, tag, low, high, lens, centre=True, border=()):
        # The upper and lower edge of a lamp cross one wing fold. The lens
        # replaces the metal between these edges, leaving no overlapping paint.
        lower, upper = lens
        a,b = [[self.point(1,*p) for p in line] + [self.joint(2,y)] +
               [self.point(2,*p) for p in outer] for line,y,outer in lens]
        if centre:
            skin.paint(low[0],low[1],high[1],high[0])
        skin.paint(low[1],a[0],b[0],high[1],*border)
        for i in [1,2]:
            u,v = [(pts[:len(row[0])+1] if i==1 else pts[len(row[0]):])
                   for pts,row in [(a,lower),(b,upper)]]
            skin.face(tag, *u, *reversed(v))
            skin.paint(low[i],*u,low[i+1])
            skin.paint(high[i],*v,high[i+1])
        skin.paint(low[-1],high[-1],b[-1],a[-1])


def build_mesh(c, folder, out, body, name, limit=550, *, glass_normals=None):
    """Build and validate the packed Blender file before serializing game data."""
    scene, refs = scene_for(c,folder)
    skin = body(c)
    colors = dict(paint=c.color,roof=c.color,frame=c.color,housing=c.color,mirror='667785',
                  trim='212832',glass='34495b',head='ffffff',tail='e32032',grille='0b1016',accent='212832',metal='939ea5')
    if skin.physics.get('blackPillars'):
        colors['frame'] = colors['trim']
    if 'chrome' in skin.finishes.values():
        colors['chrome'] = 'edf1f5'
    if 'wing' in skin.groups:
        colors['wing'] = c.color
    if 'indicator' in skin.groups:
        colors['indicator'] = f"{skin.physics['indicatorColor']:06x}"
    if 'wingStop' in skin.groups:
        colors['wingStop'] = colors['tail']
    if 'fog' in skin.groups or 'fog' in skin.finishes.values():
        colors['fog'] = colors['head']
    if 'stop' in skin.groups:
        colors['stop'] = '86131d'
    if 'red' in skin.groups or 'red' in skin.finishes.values():
        colors['red'] = 'e31e32'
    # Closed parts such as exhaust sleeves need surface normals and seam
    # checks even when they share an in-game finish with a flat decal.
    colors.update({part:colors[tag] for part,tag in skin.finishes.items()})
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
            assert err<=.00001, (c.code,'non-planar panel',group,poly.index,err,points)

    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def surface(f):
        return kind(f) not in ('accent','grille','metal','red','stop','fog','handle')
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
        if not surface(f):
            # The door pulls face left and right, including on the rear doors.
            axis = 0 if tag=='handle' else 1
            if f.normal[axis]*f.calc_center_median()[axis]<0:
                f.normal_flip()
        tri = [game(v) for v in f.verts]
        groups.setdefault(skin.finishes.get(tag,tag),[]).append(tri)
        assert f.calc_area()>=1e-7, (c.code,'degenerate',tag,tri)
        if tag in ('head','tail','mirror'):
            assert f.normal.y*(-1 if tag=='head' else 1)>0, (c.code,'reversed',tag,tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, (c.code,'seam',[game(v) for v in e.verts])
    counts = {k:len(v) for k,v in groups.items()}
    assert len(bm.faces) <= limit, (c.code, len(bm.faces))
    assert set(counts) >= {'paint','roof','frame','glass','head','tail','mirror'}, (c.code, counts)
    print(c.code,len(bm.faces),counts)
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j:
            f,g = bm.faces[i],bm.faces[j]
            assert not set(f.verts).isdisjoint(g.verts), (c.code,'intersection',kind(f),kind(g),[game(v) for v in f.verts],[game(v) for v in g.verts])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    # Guard the CAD output against accidental scale, centering, or four-view drift.
    game_vertices = [(round(v.co.x*1000,3), round(v.co.z*1000,3), round(-v.co.y*1000,3)) for v in mesh.vertices]
    if glass_normals is not None and hasattr(skin,'glass_normals'):
        # Blender needs loop normals at the glass/frame seam. Export the
        # same directions by vertex index for the game's glass batch only.
        glass_normals.update(skin.glass_normals(groups['glass']))
        corners = [(0,0,0)] * len(mesh.loops)
        for poly in mesh.polygons:
            if poly.material_index == mesh.materials.find('glass'):
                for i in poly.loop_indices:
                    x,y,z = glass_normals[game_vertices[mesh.loops[i].vertex_index]]
                    corners[i] = (x,-z,y)
        mesh.normals_split_custom_set(corners)
    _, ys, zs = zip(*game_vertices)
    length,width,height,wb,overhang = c.size
    nose = wb/2 + overhang
    assert abs(max(zs)-nose)<.01 and abs(min(zs)-(nose-length))<.01, (c.code,'overhang')
    assert min(ys)>0 and abs(max(ys)-height)<.01, (c.code,'height')
    halfwidth = max(abs(x) for tri in groups['paint'] for x,h,z in tri)
    assert abs(halfwidth-width/2)<.01, (c.code,'body width',halfwidth)
    obj = bpy.data.objects.new(name+' • '+c.code+' • '+c.version,mesh)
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

    return groups,skin.physics


def js_array(values,stride,prefix=None):
    def number(v):
        return str(int(v)) if int(v)==v else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    if prefix:
        rows.insert(0,'...'+prefix)
    return '[\n    '+',\n    '.join(rows)+'\n  ]'


def build(c, folder, out, body, name, limit=550):
    normals = {}
    groups,physics = build_mesh(c,folder,out,body,name,limit,glass_normals=normals)
    coords, indices = {},{}
    for tag,tris in groups.items():
        indices[tag] = [coords.setdefault(tuple(p),len(coords)) for tri in tris for p in tri]
    lines = ['export const '+c.key+'Mesh={\n  xyz:'+js_array([v for p in coords for v in p],15)]
    lines.extend('  '+tag+':'+js_array(index,24) for tag,index in indices.items())
    if normals:
        rows = [str(i)+':'+json.dumps(normals[p],separators=(',',':')) for p,i in coords.items() if p in normals]
        lines.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    module = ',\n'.join(lines)+'\n};\n'
    module += 'export const '+c.key+'Shape={\n  mesh:'+c.key+'Mesh,sill:'+str(c.sill/1000)+',archLiners:true,\n'
    module += ',\n'.join('  '+name+':'+json.dumps(row,separators=(',',':')) for name,row in physics.items())
    module += '\n};\n'
    return module
