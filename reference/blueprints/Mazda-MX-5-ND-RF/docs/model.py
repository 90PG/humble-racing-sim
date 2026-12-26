"""Blender source for the ND RF. Pass the export directory after --."""
from pathlib import Path
import json
import math
import sys

root = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(root/'docs'),str(root.parent/'Mazda-MX-5-ND'/'docs')]
import importlib.util

spec = importlib.util.spec_from_file_location('roadster',root.parent/'Mazda-MX-5-ND/docs/model.py')
roadster = importlib.util.module_from_spec(spec)
spec.loader.exec_module(roadster)
import bpy
import roof

# Mazda Japan dimensions p.12. All four crops retain the vector scale.
views = dict(front=((207.57-137)*8,(532.416-450)*8,100.65*8/1.735),
             rear=((634.69-565)*8,(531.972-450)*8,100.62*8/1.735),
             side=((411.996-290)*8,(531.975-450)*8,134.002*8/2.310),
             top=((300.6+227.39*1910/3915-290)*8,(380.018-320)*8,227.39*8/3.915))

# Mazda Japan p.12, RF plan and rear view. The middle of the lid starts
# 44 mm behind the lamp. Its two lateral folds run up to the buttresses.
front = (616,891,-974)
shoulder = (212,927.6,-1411.5)
hip = (679.4659,870,-1450)
door = (713.7159,862,-803)
haunch = (653,918,-1150)


def lid_edge(lip_end):
    # Share every point between the opening and the moving canopy. Project
    # the plan onto the two sloping sides of the boot without a diagonal fold.
    def point(x,d):
        h = roadster.plane_height(shoulder,lip_end,hip,x,-d)
        return x,round(h,3),-d
    return [shoulder,point(472,1395),point(496,1492),point(508,1540),
            point(550,1574),point(616,1492)]


def well(skin,shelf,c,arch,rim):
    assert c==door and arch==haunch
    _,notch,bend,foot,tip,rear = rim
    # Leave room behind the visible lip for the full-length front panel.
    # The aft wall stays at 1492 mm. Its centre turns forward under the lid
    # while its outer ends follow the two points of the raised canopy.
    under = (shoulder[0],909,rear[2])
    corner = (550,831,rear[2])
    floor = [(616,732),(398,732),(398,440)]
    roadster.roof_bay(skin,shelf,c,arch,front,rear,floor,[under,bend,corner])
    def other(p):
        return -p[0],p[1],p[2]
    skin.face('trim',other(shoulder),shoulder,under,other(under),full=True)
    skin.fan('trim',under,shoulder,notch,bend)
    skin.fan('trim',corner,bend,foot,tip,rear)


def game_data(panels,out):
    # Preserve the material islands and common vertices. Only the side glass
    # has a second shape. All other parts rotate/translate as rigid bodies.
    def dump(data):
        return json.dumps(data,separators=(',',':'))

    def flat(points):
        return [round(x,4) for p in points for x in p]

    rows = []
    for name,groups in panels.items():
        points,indices = roof.indexed(groups)
        fields = {'xyz':flat(points),**indices}
        if name=='doors':
            fields['down'] = flat(map(roof.glass_down,points))
        rows.append('  '+name+':{\n    '+',\n    '.join(k+':'+dump(v) for k,v in fields.items())+'\n  }')
    guides = ['  '+name+':'+dump(rows) for name,rows in roof.guides.items()]
    rig = dict(anchors=roof.anchors,pivots=roof.pivots,swing=roof.swing,drive=roof.drive,x=roof.arm_x)
    (out/'nd-rf-roof.mjs').write_text(
        '// Mazda MX-5 RF · reference/blueprints/Mazda-MX-5-ND-RF/docs/roof.py\n'
        '// XYZ mm, forward +Z. Guide points are [distance aft, height, rotation in degrees].\n'
        'export const rfPanels={\n'+',\n'.join(rows)+'\n};\n'
        'export const rfGuides={\n'+',\n'.join(guides)+'\n};\n'
        'export const rfRig='+dump(rig)+';\n')


def assemble(scene,out,rim):
    panels = roof.make(front,rim,haunch)
    game_data(panels,out)
    collection = bpy.data.collections.new('RF · Power retractable roof')
    scene.collection.children.link(collection)
    mats = {tag:bpy.data.materials[tag] for tag in ('paint','glass')}
    for name,key in [('roof','paint'),('stop','tail'),('seal','trim'),('black','housing')]:
        mat = bpy.data.materials[key].copy()
        mat.name = 'RF '+name
        mats[name] = mat
    mats['glass'].diffuse_color[3] = .42
    mats['seal'].diffuse_color = (.008,.01,.015,1)

    def vertex(p):
        x,h,z = p
        return x/1000,-z/1000,h/1000

    def part(name,points,groups):
        mesh = bpy.data.meshes.new('RF '+name)
        faces,slots = [],[]
        for slot,(key,index) in enumerate(groups.items()):
            mesh.materials.append(mats[key])
            for i in range(0,len(index),3):
                faces.append(index[i:i+3])
                slots.append(slot)
        mesh.from_pydata([vertex(p) for p in points],[],faces)
        mesh.update()
        for f,slot in zip(mesh.polygons,slots,strict=True):
            assert f.area>1e-8,(name,f.index)
            f.material_index = slot
            f.use_smooth = mesh.materials[slot]==mats['glass']
        obj = bpy.data.objects.new('RF '+name,mesh)
        collection.objects.link(obj)
        return obj

    objects = {}
    for name,groups in panels.items():
        points,indices = roof.indexed(groups)
        node = objects[name] = part(name,points,indices)
        if name=='doors':
            node.shape_key_add(name='Closed')
            drop = node.shape_key_add(name='Clear seals · 40 mm')
            for v,p in zip(drop.data,points,strict=True):
                v.co = vertex(roof.glass_down(p))

    def rail(i,x,a,b):
        half = math.dist(a,b)/2
        radius = 7 if i>=4 else 10
        # The paired rails share one transform across the car.
        points = [(sign*x,y,z) for sign in (-1,1) for y,z in
                  [(-radius,-half),(-radius,half),(radius,half),(radius,-half)]]
        return part('links '+str(i+1),points,{'seal':[0,1,2,0,2,3,4,6,5,4,7,6]})

    def keyframe(node,frame,d,h,k):
        node.location = (0,d/1000,h/1000)
        node.rotation_euler.x = k
        node.keyframe_insert('location',frame=frame)
        node.keyframe_insert('rotation_euler',index=0,frame=frame)

    scene.render.fps = 30
    scene.frame_start,scene.frame_end = 1,840
    rods = [rail(i,*arm) for i,arm in enumerate(roof.arms(roof.motions(0)))]
    # Two 13-second strokes with one second to inspect each endpoint.
    for frame in range(1,812):
        pose = roof.motions(min(13,(frame-1)/30,(811-frame)/30))
        for name,value in pose.items():
            if name=='doors':
                drop.value = -value[1]/40
                drop.keyframe_insert('value',frame=frame)
            else:
                keyframe(objects[name],frame,*roof.transform(name,value))
        for rod,(_,a,b) in zip(rods,roof.arms(pose),strict=True):
            angle = math.atan2(b[1]-a[1],b[0]-a[0])
            # Keep the long rail from spinning through 360° at the branch cut.
            angle += math.tau*round((rod.rotation_euler.x-angle)/math.tau)
            keyframe(rod,frame,(a[0]+b[0])/2,(a[1]+b[1])/2,angle)
    scene.frame_set(1)
    for i,title in [(1,'Closed'),(103,'Rear roof raised'),(277,'Panels stowed'),
                    (391,'Open'),(421,'Close'),(811,'Latched')]:
        scene.timeline_markers.new(title,frame=i)


if __name__=='__main__':
    roadster.module(sys.modules[__name__])
