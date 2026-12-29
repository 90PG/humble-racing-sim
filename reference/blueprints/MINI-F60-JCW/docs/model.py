"""2019 MINI Countryman JCW ALL4 F60. Run in Blender with -- <output directory>.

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
    ('front',484,762,836/1.822,(q,0,0),(0,2.8,0)),
    ('rear',489.5,762,836/1.822,(q,0,2*q),(0,-2.8,0)),
    ('side',1041,754,1222/2.670,(q,0,q),(-1.2,0,0)),
    ('top',1059,476.5,1980/4.299,(0,0,q),(0,0,-.04))
]
def reference_planes(scene):
    refs = bpy.data.collections.new('F60 • MINI • five-door')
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
    code = 'F60'
    (out/'views.json').write_text(json.dumps({v[0]:v[1:4] for v in views}))
    sill = 165
    sys.path.insert(0, str(folder/'docs'))
    from body import sections
    panels, outer, w = sections()
    vertices, faces, materials = {}, [], []
    for tag, points in panels:
        ids = [vertices.setdefault(tuple(round(c, 3) for c in p), len(vertices)) for p in points]
        assert len(ids) == len(set(ids)), (tag, points)
        faces.append(ids)
        materials.append(tag)
    # Same C19 body and Chili Red roof, mirror caps and spoiler as the garage.
    colors = dict(paint='153730', frame='212832', roof='bc2028', housing='bc2028',
                  glass='34495b', trim='212832', head='ffffff', tail='e32032',
                  hardtop='20242a', mirror='667785', grille='0b1016', accent='212832',
                  red='e31e32', surround='adb6bc', metal='939ea5', wing='bc2028')
    mesh = bpy.data.meshes.new(code+' • 2019')
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        rgb = [c/255 for c in bytes.fromhex(col)]
        mat.diffuse_color = [c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,materials):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def surface(f):
        return kind(f) not in ('accent','metal')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
    bm.normal_update()
    # A millimetre control net in the game uses metres in Blender.
    # Keep the design folds, merge only strictly coplanar same-material
    # faces. Store editable polygons and triangulate a separate export.
    def warped(f):
        return max(abs((v.co-f.verts[0].co).dot(f.normal)) for v in f.verts) > 5e-6

    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts)>3 and warped(f)],
                          quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.normal_update()
    joins = [e for e in bm.edges if e.is_manifold and e.is_contiguous
             and kind(e.link_faces[0]) == kind(e.link_faces[1])
             and (e.link_faces[0].normal-e.link_faces[1].normal).length < 1e-5]
    bmesh.ops.dissolve_edges(bm, edges=joins, use_verts=False)
    unused = [v for v in bm.verts if len(v.link_edges)==2 and
              sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    if unused:
        bmesh.ops.dissolve_verts(bm, verts=unused)
    bm.normal_update()
    for f in bm.faces:
        if not surface(f):
            c = f.calc_center_median()
            if f.normal.dot(Vector((c.x,c.y,0))) < 0:
                f.normal_flip()
        assert not warped(f), (kind(f), [game(v) for v in f.verts])
    bm.to_mesh(mesh)
    mesh.update()
    assert not mesh.validate(verbose=True)
    print('editable', len(mesh.vertices), 'vertices', len(mesh.polygons), 'faces')
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='BEAUTY')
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
        tri = [game(v) for v in f.verts]
        triangles.setdefault(group,[]).append(tri)
        assert len(tri) == 3 and f.calc_area() >= .0001, ('sliver', group, tri)
        if group in ('head','tail','mirror'):
            assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
        if group=='roof':
            assert f.normal.z>0, ('folded roof',tri)
    for e in bm.edges:
        if any(surface(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])
    # Check each connected shell independently, including the closed
    # spoiler, left and right rails, mirror pods and scuttles.
    pending = {f for f in bm.faces if surface(f)}
    components = 0
    while pending:
        components += 1
        component = [pending.pop()]
        volume = 0
        for f in component:
            a,b,c = (v.co for v in f.verts)
            volume += a.dot(b.cross(c))
            for e in f.edges:
                for neighbour in e.link_faces:
                    if neighbour in pending:
                        pending.remove(neighbour)
                        component.append(neighbour)
        assert volume > 0, ('inside-out shell', kind(component[0]))
    assert components == 8, ('disconnected shell', components)
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if not set(f.verts).isdisjoint(g.verts):
            continue
        kinds = {kind(f), kind(g)}
        if 'wing' in kinds and kinds.intersection({'roof','hardtop','frame'}):
            base = f if kind(f)!='wing' else g
            contacts.add(('wing', base.calc_center_median().x>0))
        elif kinds == {'roof','trim'}:
            base = f if kind(f)=='trim' else g
            centre = base.calc_center_median()
            contacts.add(('rail', centre.x>0, centre.y>.5))
        elif kinds == {'paint','trim'} and any(
                965<=game(v)[1]<=991 and 500<=game(v)[2]<=625 for v in (*f.verts,*g.verts)):
            contacts.add(('mirror', f.calc_center_median().x>0))
        else:
            raise ValueError(('intersection', kind(f), kind(g),
                              [game(v) for v in f.verts], [game(v) for v in g.verts]))
    assert len(contacts) == 8, ('missing mounting points', sorted(contacts))
    print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
    count = len(bm.faces)
    # Two cutouts with octagonal sleeves add 160 triangles on assembly.
    assert count+160 <= 1500, ('body budget', count+160)
    bm.free()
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

    assert abs(high[0]-low[0]-2.002)<1e-6
    assert abs(high[1]-low[1]-4.299)<1e-6
    assert abs(low[2]-sill/1000)<1e-6 and abs(high[2]-1.557)<1e-6
    obj = bpy.data.objects.new('MINI JCW ALL4',mesh)
    scene.collection.objects.link(obj)
    obj['variant'] = code
    obj['triangles'] = count
    obj['wheelbase_mm'] = 2670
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
    return triangles,glass_normals,outer,w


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
    (out/'f60-mesh.mjs').write_text(
        '// MINI Countryman JCW ALL4 F60 · reference/blueprints/MINI-F60-JCW/docs/model.py\n'
        '// Vertex positions in mm, profiles in m. Front +Z, up +Y.\n'
        'export const f60Mesh={\n'+',\n'.join(lines)+'\n};\n\n'
        'export const f60Roofline='+profile(outline)+';\n'
        'export const f60SideGlass='+profile(window)+';\n')


export()
