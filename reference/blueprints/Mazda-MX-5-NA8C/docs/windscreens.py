"""python3 tools/blender-bg.py -t 2 --python-exit-code 1 -P reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py

Open NA and NB windscreens. Millimetres from the axle midpoint, +Y up, +Z forward.
One pane and header in local coordinates, two sets of mounting feet and returns.
"""
import sys
from pathlib import Path
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

refs = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(refs))
from blender_shell import Skin, scene_for


def side_plane(foot, corner, sill):
    # The fixed quarter light and its narrow rear channel lie in one plane.
    x,y,z = foot
    ax,ay,az = (a-b for a,b in zip(corner,foot))
    bx,by,bz = (a-b for a,b in zip(sill,foot))
    k = ay*bz-az*by
    dy, dz = (ax*bz-az*bx)/k, (ay*bx-ax*by)/k
    return lambda h,d: (x+dy*(h-y)+dz*(d-z),h,d)


def windscreen(nb):
    # Work in the installed NA6/NA8 position. The two outlines previously
    # met only after averaging in the renderer. Build the actual shared
    # glazing here, before fitting the frame or checking for intersections.
    def seat(points):
        return [(x,y+33,z-42) for x,y,z in points] if nb else points

    lower = seat([(0,855.0125,640.0605),(108.8475,852.9245,633.3545),(221.5485,850.629,626.5045),
                  (324.7525,845.513,602.797),(447.45,839.9475,573.7625),(541.022,830.096,512.6085),
                  (659.102,820.5305,428.6135)])
    upper = seat([(0,1168.242,106.308),(175.0385,1162.611,102.195),(348.958,1147.415,86.414),
                  (532.207,1121.989,57.705)])
    posts = seat([(614.932,934.757,323.4945),(572.347,1031.894,185.1695)])
    header = seat([(567.1385,1117.073,2.497),(540.189,1162.915,-17.939),(358.816,1187.853,10.879),
                   (181.669,1201.6,30.082),(0,1207,35.165)])
    if nb:
        outer = [(0,819.947,644.4),(233.52,819.473,621.207),(467.817,821.751,547.922),
                 (609.746,820.078,452.862),(692.402,807.224,385.082),(637.78,963.568,220.302),
                 (567.413,1101.648,55.012),*header]
        foot, corner, sill = (663.424,824.46,336.625),(525.919,1149.531,-96.814),(658,838,6)
        side = side_plane(foot,corner,sill)
        inner = [(0,828,433),(612,826,370),foot,
                 side(954.545,186.851),side(1058.756,73.819),side(1137.291,-73.74),corner,
                 (338.772,1175.982,-73.815),(171.929,1192.222,-52.11),(0,1197.246,-47.429)]
        channel = side(838,-14)
    else:
        # NA: the side photos constrain the rake and top, the fitted cowl
        # and door cap constrain the post and quarter-light feet separately.
        outer = [(0,810,693),(238,809,678),(486,807,614),(626,801,484),
                 (693.224,793.835,398.774),(636.079,952.772,242.648),(596.519,1042.723,114.796),*header]
        foot, corner, sill = (676.539,796,345.097),(554.477,1098.367,-73.586),(676,787,40)
        side = side_plane(foot,corner,sill)
        inner = [(0,804,418),(601,802,383),foot,
                 side(924.71,201.735),side(1008.997,92.802),side(1095.465,-41.408),corner,
                 (355.711,1146.318,-24.417),(178.027,1160.887,-4.49),(0,1167.028,1.212)]
        channel = side(787,16)

    # Two intermediate cross sections between the cowl and header.
    centres = [(y,z) for x,y,z in seat([(0,963.5,466.5),(0,1069,287)])]
    rows = []
    for (y,z),(w,h,d) in zip(centres,posts,strict=True):
        rows.append([(w*j/3,y+(h-y)*(j/3)**2,z+(d-z)*(j/3)**2) for j in range(4)])
    skin = Skin()
    for j in range(3):
        a,b,c = lower[2*j:2*j+3]
        d,e = rows[0][j:j+2]
        skin.face('glass',a,b,d)
        skin.face('glass',d,b,e)
        skin.face('glass',b,c,e)
    for a,b in [(rows[0],rows[1]),(rows[1],upper)]:
        for j in range(3):
            skin.face('glass',a[j],a[j+1],b[j+1])
            skin.face('glass',a[j],b[j+1],b[j])
    glass = [*lower,*posts,*reversed(upper)]

    def join(a,b,steps,material):
        # Advance one edge of a or b per triangle, or both (=) for a quad.
        i = j = 0
        for step in steps:
            if step=='=' and material=='paint':
                # The diagonal of a single painted panel must be invisible.
                p,q,r,s = map(Vector,(a[i],a[i+1],b[j+1],b[j]))
                assert abs((q-p).cross(s-p).normalized().dot(r-p)) < .02
            if step in 'a=':
                skin.face(material,a[i],a[i+1],b[j])
                i += 1
            if step in 'b=':
                skin.face(material,a[i],b[j+1],b[j])
                j += 1
        assert i == len(a)-1 and j == len(b)-1

    # Close the triangular cross-section around the whole opening, including
    # the two feet of the posts. The pane shares every edge of the inner seam.
    # Advance the cowl first at the foot of the post. The opposite diagonal
    # pierces the NA inner return once both cars use the same pane.
    join(glass[:7],outer[:5],'a=a=ab=','trim')
    # Retain the NB post bevels as triangulated in the installed mesh.
    join(glass[6:],outer[4:],'abababb===' if nb else '===b===','paint')
    join(outer[:5],inner[:3],'a=a=','trim')
    join(outer[4:8],inner[2:6],'==ab' if nb else '===','paint')
    # Two separate bevels where the header turns down into the post.
    skin.face('paint',outer[7],outer[8],inner[6])
    skin.face('paint',outer[7],inner[6],inner[5])
    join(outer[8:],inner[6:],'ababab' if nb else '===','paint')
    join(glass[:7],inner[:3],'aaa=a=','trim')
    join(glass[6:],inner[2:],'===b===','trim')
    skin.face('quarter',sill,foot,inner[3])
    skin.face('quarter',sill,inner[3],inner[4])
    skin.face('quarter',sill,inner[4],inner[5])
    skin.face('divider',sill,inner[5],corner)
    skin.face('divider',sill,corner,channel)
    return skin, [round(n/1000,7) for n in (outer[-1][1],outer[7][0],outer[7][2])]


def model(code):
    nb = code == 'NB'
    folder = refs / ('Mazda-MX-5-NB1' if nb else 'Mazda-MX-5-NA8C')
    scale = 271/1.68 if nb else 236/1.675
    if nb:
        images = dict(side=(321,213,366/2.27), front=(156,215,scale), rear=(161,219,scale),
                      top=(15+1.935*638/3.96,161,638/3.96))
    else:
        images = dict(side=(281.5,172,321/2.265), front=(131,169,scale), rear=(139,183,scale),
                      top=(284.35,133,556/3.955))
    scene, image_refs = scene_for(SimpleNamespace(code=code, views='Open roadster', images=images), folder)
    skin, top = windscreen(nb)
    mesh = bpy.data.meshes.new(code+' windscreen')
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in skin.vertices],[],skin.faces)
    assert not mesh.validate()
    mesh.update()
    materials = dict(paint='c83a32' if nb else '164d39',trim='212832',
                     glass='6992a6',quarter='6992a6',divider='212832')
    for tag,colour in materials.items():
        mat = bpy.data.materials.new(tag)
        alpha = dict(glass=.53,quarter=.27).get(tag,1)
        mat.diffuse_color = [(int(colour[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[alpha]
        mesh.materials.append(mat)
    for p,group in zip(mesh.polygons,skin.groups,strict=True):
        p.material_index = mesh.materials.find(group)
        p.use_smooth = group=='glass'

    bm = bmesh.new()
    bm.from_mesh(mesh)
    frame = {mesh.materials.find(tag) for tag in ('paint','trim')}
    lateral = {mesh.materials.find(tag) for tag in ('quarter','divider')}
    glass = mesh.materials.find('glass')
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if f.material_index in frame])
    for f in bm.faces:
        if f.material_index==glass and f.normal.y>0:
            f.normal_flip()
        if f.material_index in lateral and f.normal.x*f.calc_center_median().x<0:
            f.normal_flip()
    bm.normal_update()
    assert all(f.calc_area()>1e-7 for f in bm.faces)
    assert all(f.normal.y<0 for f in bm.faces if f.material_index==glass)
    for edge in bm.edges:
        metal = sum(f.material_index in frame for f in edge.link_faces)
        panes = sum(f.material_index==glass for f in edge.link_faces)
        assert metal in (0,2)
        assert panes==0 or (metal,panes) in ((2,1),(0,2))
    bvh = BVHTree.FromBMesh(bm)
    bm.faces.ensure_lookup_table()
    for a,b in bvh.overlap(bvh):
        assert set(bm.faces[a].verts).intersection(bm.faces[b].verts), (code,a,b)
    bm.to_mesh(mesh)
    bm.free()
    scene.collection.objects.link(bpy.data.objects.new(mesh.name,mesh))
    bpy.context.preferences.filepaths.save_version = 0
    (folder/'docs').mkdir(exist_ok=True)
    for ref in image_refs.objects:
        ref.data.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'docs'/(code+'-windscreen.blend')))
    indices = {tag:[i for p in mesh.polygons if p.material_index==mesh.materials.find(tag) for i in p.vertices]
               for tag in materials}
    return indices, top, [x for v in skin.vertices for x in v]


def array(values, stride):
    rows = [','.join(f'{v:g}' if int(v)==v else str(v) for v in values[i:i+stride])
            for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'


na, na_top, na_xyz = model('NA')
nb, nb_top, nb_xyz = model('NB')
assert na == nb
lines = ['// Generated by reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py',
         'const faces={']
lines.extend(f'  {k}:{array(v,24)},' for k,v in na.items())
lines.append('};')
for name,top,xyz in [('na',na_top,na_xyz),('nb',nb_top,nb_xyz)]:
    lines.append(f'export const {name}Windscreen={{...faces,top:{top},xyz:{array(xyz,15)}}};')
out = refs.parents[1]/'src/js/simulation/vehicle-dynamics/mx5-windscreens.mjs'
out.write_text('\n'.join(lines)+'\n')
