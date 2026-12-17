"""Rebuild the Mākara 29 front triangle. Blender --background --python frame.py.

Geometry reference: Specialized Stumpjumper EVO Comp (S3), product 199749.
Reach 448 mm and stack 626 mm locate the head tube relative to the bottom
bracket. Tube sections and joints are original approximations. See README.md.
"""
from pathlib import Path
from math import tau, sin, cos
import bpy
from mathutils import Vector

# Side elevations in metres, forward Z, up Y. Blender: forward Y, up Z.
# Each station defines an oval tube with separately tapered sides.
here = Path(__file__).resolve().parent
parts = {
    "down": [(.313,.876,.031,.040),(.297,.818,.035,.043),(.240,.737,.036,.047),
             (.030,.504,.038,.050),(-.102,.378,.036,.042),(-.17,.341,.035,.033)],
    "top": [(-.253,.688,.021,.018),(-.199,.705,.023,.020),(.114,.857,.026,.024),
            (.207,.911,.029,.028),(.287,.939,.031,.037)],
    "head": [(.326,.864,.036,.036),(.318,.881,.035,.035),(.285,.951,.030,.030),
             (.276,.968,.033,.033)],
    "seat": [(-.172,.34,.029,.031),(-.181,.418,.026,.024),(-.219,.528,.022,.024),
             (-.249,.656,.021,.021),(-.262,.735,.021,.021)],
    "brace": [(-.232,.585,.016,.014),(-.209,.671,.019,.016),(-.16,.728,.019,.016)],
    "mount": [(.069,.558,.022,.011),(.039,.586,.018,.016),(.021,.595,.018,.013)]
}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system='METRIC'
scene.name='Mākara 29'
material=bpy.data.materials.new('Clay')
material.diffuse_color=(.87,.126,.022,1)
digits=10000
output=[]
for name,stations in parts.items():
    verts,faces=[],[]
    count=12
    for i,(z,y,rx,r) in enumerate(stations):
        a,b=stations[max(0,i-1)],stations[min(len(stations)-1,i+1)]
        d=Vector((b[0]-a[0],b[1]-a[1])).normalized()
        for j in range(count):
            v=tau*j/count
            verts.append((cos(v)*rx,z-d.y*r*sin(v),y+d.x*r*sin(v)))
            if i:
                p=(i-1)*count+j
                q=(i-1)*count+(j+1)%count
                faces.append((p,q,q+count,p+count))
    faces.extend([tuple(range(count-1,-1,-1)),tuple(range(len(verts)-count,len(verts)))])
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.flip_normals()
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth=len(polygon.vertices)==4
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    # XZY changes handedness. Reverse once for the game's coordinate system.
    for tri in mesh.loop_triangles:
        for i in reversed(tri.vertices):
            x,z,y=mesh.vertices[i].co
            output.extend(round(k*digits) for k in (x,y,z))
scene.render.resolution_x=1400
scene.render.resolution_y=900
root=here.parents[2]
(root/'.map-cache/makara').mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'.map-cache/makara/frame.blend'))
target=root/'src/js/simulation/vehicle-dynamics/mtb-frame.mjs'
lines=[','.join(map(str,output[i:i+27])) for i in range(0,len(output),27)]
target.write_text('// Blender mesh in tenths of a millimetre. Regenerate with reference/makara-peak/bike/frame.py\n'
                  'export const framePositions=[\n  '+',\n  '.join(lines)+'\n];\n')
