"""Build the AP1 shell in Blender. Game coordinates in mm, +Z forward."""
import bpy, json
from pathlib import Path
from math import pi

here = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
# Orthographic drawing registrations: width in mm, image centre, orientation.
for view, width, pos, rot in [
    ('side',675*2400/382.5,(1.15,.067,.603),(pi/2,0,pi/2)),
    ('front',325*1750/287,(-.027,-2.3,.634),(pi/2,0,0)),
    ('rear',325*1750/286,(.052,2.3,.615),(pi/2,0,pi)),
    ('top',675*4135/660,(0,.053,1.4),(0,0,pi/2))]:
    bpy.ops.object.empty_add(type='IMAGE',location=pos,rotation=rot)
    obj=bpy.context.object
    obj.data=bpy.data.images.load(str(here.parent/(view+'.png')))
    obj.empty_display_size=width/1000
    obj.color[3]=.38
    obj.empty_image_depth='FRONT'
    obj.show_empty_image_perspective=False
    obj.show_empty_image_only_axis_aligned=True

def face(key,*points,pair=False):
    for i in range(1,len(points)-1):
        tri=[points[0],points[i],points[i+1]]
        parts.setdefault(key,[]).append(tri)
        if pair:
            parts[key].append([(-x,y,z) for x,y,z in reversed(tri)])

def strip(key,a,b):
    for u,v,w,t in zip(a,a[1:],b,b[1:]):
        face(key,v,u,w,t,pair=True)

def high():
    # Retain AP1 lamp borders, bumper returns, arches, liner and seat cores.
    seed=json.loads((here/'ap1-base.json').read_text())
    points=seed.pop('points')
    lip=[points[j] for j in seed.pop('arch')]
    for key,ids in seed.items():
        for i in range(0,len(ids),3):
            tri=[points[j] for j in ids[i:i+3]]
            if key=='trim' and abs(tri[0][0])==621 and all(p[0]==tri[0][0] for p in tri):
                continue
            face(key,*tri)
    # Deck and hood. The shallow trough follows the inside of each headlamp.
    for rows in [
        [(-1633,734.78,949,0,0),(-1430,731.32,953.22,8,2),
         (-1200,727.4,958,10,1),(-1005,729.335,948,0,0)],
        [(245,739,877,0,0),(485,750,877,8,-14),(820,784,859,5,-23),
         (1200,814.305,816,-4,-26),(1430,799,772,-6,-16),(1584,773.845,730,0,0)]]:
        prev=None
        for z,x,y,c,dip in rows:
            row=[(0,y+c,z),(.52*x,y+c-abs(dip)*.25,z),(.76*x,y+dip,z),
                 (.81*x,y+dip+abs(dip)*.48,z),(x,y,z)]
            if prev: strip('paint',prev,row)
            prev=row
    # Match the original arch lip coordinates to the wheelhouse liner.
    belt=[]
    # Rounded shoulder above a hard belt line, with the narrowest point at the door.
    prev=None
    for z,x,y,w,h,crown in [
        (-1633,734.78,949,875,778,0),(-1430,731.32,953.22,875,778,0),
        (-1200,727.4,958,875,778,8),(-1005,729.335,948,874.475,771,11),
        (-510,719,909,861,752,13),(-85,724,886,860,732,13),
        (245,739,877,870.425,717,12),(485,750,877,871,724,11),
        (820,784,859,872,734,9),(1200,814.305,816,872.525,745,6),
        (1430,799,772,867,671,4),(1584,773.845,730,863.225,621,0)]:
        row=[(x,y,z),(x+.48*(w-x)+crown,y+.48*(h-y),z),(w,h,z)]
        if prev:
            strip('paint',prev,row)
            if -1005<z<=245:
                strip('paint',[(621,prev[0][1],prev[0][2]),prev[0]],[(621,y,z),row[0]])
        belt.append(row[-1])
        prev=row
    # Connect monotonically along the car. At a vertical lip the lower edge
    # changes direction, so keep its fan on the solid side of the wheel.
    i=0
    for j,target in enumerate([0,0,0,1,2,3,4,4,5,7,7,8,9,10,11,11,11]):
        while i<target:
            face('paint',lip[j],belt[i],belt[i+1],pair=True)
            i+=1
        face('paint',lip[j],belt[i],lip[j+1],pair=True)
    door=[(-1005,948),(-510,909),(-85,886),(245,877)]
    for (z,y),(s,h) in zip(door,door[1:]):
        face('trim',(621,485,z),(621,485,s),(621,h,s),(621,y,z),pair=True)
    # Raised lower sill, recessed handle and the folded roof behind the hoops.
    strip('paint',[(832,267,-828),(851,241,-828),(856,183,-828),(829,149,-828)],
                  [(832,267,823),(851,241,823),(856,183,823),(829,149,823)])
    face('paint',(829,149,-828),(832,267,-828),(851,241,-828),(856,183,-828),pair=True)
    face('paint',(829,149,823),(856,183,823),(851,241,823),(832,267,823),pair=True)
    face('trim',(853,799,-705),(832,830,-695),(824,830,-537),(846,799,-547),pair=True)
    prev=None
    for z,w,h in [(-1330,503,953),(-1220,579,998),(-1080,624,1010),(-977,607,960)]:
        row=[(0,h,z),(.78*w,h-3,z),(w,947,z)]
        if prev: strip('trim',prev,row)
        prev=row
    # Curved glass, perimeter seal and the rear return of the header.
    prev=None
    for t in [0,.35,.68,.9,1]:
        outer=[(739*t,872,468-223*t*t),(577*t,1240-42*t*t,-46-115*t*t)]
        pane=[(690*t,897,433-215*t*t),(545*t,1210-40*t*t,-14-116*t*t)]
        back=(outer[1][0],outer[1][1]-25,outer[1][2]-26)
        row=[outer[0],*pane,outer[1],back]
        if prev:
            for i,k in enumerate(['frame','glass','frame','frame']):
                face(k,prev[i],row[i],row[i+1],prev[i+1],pair=True)
            face('frame',prev[4],row[4],row[2],prev[2],pair=True)
        prev=row
    face('frame',*reversed(row[:4]),pair=True)
    foot=(739,855,206)
    face('frame',row[0],foot,back,row[3],pair=True)
    face('frame',foot,row[1],row[2],back,pair=True)
    # Two swept rollover hoops, closed rectangular section.
    prev=None
    for x,y,u,v in [(142,907,191,907),(166,1052,210,1035),(207,1114,235,1068),
                    (300,1127,300,1082),(393,1114,365,1068),(434,1052,390,1035),(458,907,409,907)]:
        row=[(x,y,-874),(x,y,-949),(u,v,-949),(u,v,-874),(x,y,-874)]
        if prev: strip('bar',prev,row)
        prev=row

def export(name):
    verts={}
    faces=[]
    keys=[]
    for k,tris in parts.items():
        for tri in tris:
            faces.append([verts.setdefault(tuple(p),len(verts)) for p in tri])
            keys.append(k)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in verts],[],faces)
    assert not mesh.validate()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    out=dict(xyz=[round(v*1000,3) for x,z,y in (p.co for p in mesh.vertices) for v in (x,y,-z)],
             mirror=[],frame=[])
    for poly,k in zip(mesh.polygons,keys):
        assert poly.area>0
        out.setdefault(k,[]).extend(poly.vertices)
    print(name,len(faces),{k:len(v)//3 for k,v in out.items()})
    return 'export const '+name+'='+json.dumps(out,separators=(',',':'))+';\n'

parts={}
high()
(here/'s2000-mesh.mjs').write_text(export('s2000Mesh'))
