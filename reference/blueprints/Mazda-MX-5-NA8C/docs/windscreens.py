"""python3 tools/blender-bg.py -t 2 --python-exit-code 1 -P reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py

Open NA and NB windscreens. Millimetres from the axle midpoint, +Y up, +Z forward.
The game registers both tracings onto a common pane in early-roadster-glass.mjs.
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
    # Work from the centre of the cowl up the right post to the centre of
    # the header. Outer is the paint crease, inner the return to the cabin.
    if nb:
        lower = [(0,882.669,593.192),(106.802,880.048,584.548),(218.214,877.067,575.731),
                 (320.262,871.264,549.727),(439.045,863.984,519.916),(536.276,852.764,466.162),
                 (652.261,840.221,401.09)]
        upper = [(0,1208.694,57.173),(170.845,1203.796,53.375),(339.411,1188.628,42.834),
                 (511.822,1164.352,22.495)]
        outer = [(0,819.947,644.4),(233.52,819.473,621.207),(467.817,821.751,547.922),
                 (609.746,820.078,452.862),(692.402,807.224,385.082),(637.78,963.568,220.302),
                 (567.413,1101.648,55.012),(549.751,1159.336,-33.884),(523.305,1198.321,-48.858),
                 (343.438,1223.378,-27.112),(172.065,1235.324,-9.499),(0,1240,-5.162)]
        foot, corner, sill = (663.424,824.46,336.625),(525.919,1149.531,-96.814),(658,838,6)
        side = side_plane(foot,corner,sill)
        inner = [(0,828,433),(612,826,370),foot,
                 side(954.545,186.851),side(1058.756,73.819),side(1137.291,-73.74),corner,
                 (338.772,1175.982,-73.815),(171.929,1192.222,-52.11),(0,1197.246,-47.429)]
        channel = side(838,-14)
        posts = [(599.718,960.478,293.034),(558.621,1061.357,154.315)]
    else:
        lower = [(0,813.356,644.929),(110.893,811.801,640.161),(224.883,810.191,635.278),
                 (329.243,805.762,613.867),(455.855,801.911,585.609),(545.768,793.428,517.055),
                 (665.943,786.84,414.137)]
        upper = [(0,1113.666,113.376),(179.232,1107.322,108.957),(358.505,1092.375,88.089),
                 (552.593,1065.503,50.866)]
        outer = [(0,779.044,693.311),(238.214,778.983,678.446),(485.967,777.305,614.377),
                 (625.965,774.076,483.918),(694.901,765.963,379.373),(660.211,912.196,207.44),
                 (612.386,1001.635,87.007),(584.526,1060.81,-3.122),(557.073,1113.509,-29.02),
                 (374.194,1138.328,6.87),(191.273,1153.876,27.663),(0,1160,33.492)]
        foot, corner, sill = (649.17,775.049,329.434),(529.024,1064.112,-55.864),(674,769,65)
        side = side_plane(foot,corner,sill)
        # Leave clearance over the rear edge of the sloping bonnet.
        # These two points belong to the dashboard, not the common glass.
        inner = [(0,782,404),(601,781,366),foot,
                 side(877.975,191.902),side(970.887,75.712),side(1048.942,-38.192),corner,
                 (355.51,1088.181,-21.495),(178.106,1102.945,-1.515),(0,1109.305,4.292)]
        channel = side(769,44)
        posts = [(630.146,895.036,311.955),(586.073,988.431,174.024)]

    # Sweep through two intermediate sections. The lower seal has additional
    # points where it turns more sharply towards the posts in plan.
    centres = [(1001,422),(1109,242)] if nb else [(912,469),(1015,290)]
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
    join(glass[6:],outer[4:],'===b===','paint')
    join(outer[:5],inner[:3],'a=a=','trim')
    join(outer[4:8],inner[2:6],'===','paint')
    # Two separate bevels where the header turns down into the post.
    skin.face('paint',outer[7],outer[8],inner[6])
    skin.face('paint',outer[7],inner[6],inner[5])
    join(outer[8:],inner[6:],'===','paint')
    join(glass[:7],inner[:3],'aaa=a=','trim')
    join(glass[6:],inner[2:],'===b===','trim')
    skin.face('quarter',sill,foot,inner[3])
    skin.face('quarter',sill,inner[3],inner[4])
    skin.face('quarter',sill,inner[4],inner[5])
    skin.face('divider',sill,inner[5],corner)
    skin.face('divider',sill,corner,channel)
    return skin, [round(n/1000,6) for n in (outer[-1][1],outer[7][0],outer[7][2])]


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
