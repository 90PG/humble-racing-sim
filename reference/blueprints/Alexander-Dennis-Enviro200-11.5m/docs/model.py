"""Enviro200 diesel, 11.5 m NZ two-door study. Front datum in mm, X left."""
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
palette = dict(paint=0xacd631, roof=0xe7ebeb, nose=0xffcc16, skirt=0x10334c, orbus=0xf3a21c, busit=0x2fbbc5,
               trim=0x15191f, glass=0x253849, metal=0xb0b9b9, head=0xfef8dc,
               tail=0xe32c3b, marker=0xf7a322)
vertices, indices = {}, {key: [] for key in palette}
front, back, up, down = (0,0,1), (0,0,-1), (0,1,0), (0,-1,0)

def panel(key, outward, *points):
    # Right-handed game space. Blender uses (X,-Z,Y).
    pts = [Vector((round(x), round(y), round(5750-u))) for x,y,u in points]
    for i in range(1,len(pts)-1):
        a,b,c = pts[0],pts[i],pts[i+1]
        dot = (b-a).cross(c-a).dot(Vector(outward))
        assert abs(dot) > 1, (key, points)
        for p in ((a,b,c) if dot > 0 else (a,c,b)):
            indices[key].append(vertices.setdefault(tuple(map(int,p)), len(vertices)))

def end(key, u, *pts):
    panel(key, front if u<5750 else back, *((x,y,u) for x,y in pts))

def box(key,x,y,u,w,h,d):
    a,b = x-w/2,x+w/2
    l,t = y-h/2,y+h/2
    f,r = u-d/2,u+d/2
    for v,n in [(f,front),(r,back)]:
        panel(key,n,(a,l,v),(b,l,v),(b,t,v),(a,t,v))
    for v,n in [(a,(-1,0,0)),(b,(1,0,0))]:
        panel(key,n,(v,l,f),(v,t,f),(v,t,r),(v,l,r))
    for v,n in [(l,down),(t,up)]:
        panel(key,n,(a,v,f),(b,v,f),(b,v,r),(a,v,r))

# The bumper corners return to the door plane in two folds. The screen and
# destination header rake independently. The body has full-width side flats.
def ring(y, w, nose, tail):
    return [(w-260,y,nose),(w-88,y,nose+56),(w,y,nose+184),
            (w,y,tail-103),(w-95,y,tail),(-w+95,y,tail),
            (-w,y,tail-103),(-w,y,nose+184),(-w+88,y,nose+56),(-w+260,y,nose)]

lower = ring(245,1235,0,11500)
bumper = ring(475,1235,0,11500)
waist = ring(1050,1235,0,11500)
brow = ring(2380,1235,73,11500)
rail = ring(2570,1235,122,11500)
edge = ring(2770,1185,192,11450)
lid = ring(2860,1010,300,11350)
for low,high,face,side,tail in [(lower,bumper,'paint',None,'paint'),
                               (bumper,waist,'nose',None,'paint'),
                               (waist,brow,'glass','trim','paint'),
                               (brow,rail,'trim','trim','paint'),
                               (rail,edge,'trim','roof','paint'),
                               (edge,lid,'roof','roof','roof')]:
    for k in range(10):
        j=(k+1)%10
        key = side if k in (2,6) else tail if 3<=k<=5 else face
        if key:
            a,b=low[k],low[j]
            if low is waist and k in (2,6):
                a,b=[(x,1200,u) for x,y,u in (a,b)]
            panel(key,(b[2]-a[2],0,b[0]-a[0]),a,b,high[j],high[k])
panel('roof',up,*lid)
panel('trim',down,(-595,245,120),(595,245,120),(595,245,11400),(-595,245,11400))

for s in (-1,1):
    def side(key,*pts,x=1235):
        panel(key,(s,0,0),*((x*s,h,u) for u,h in pts))
    def rect(key,a,b,l,h,x):
        side(key,(a,l),(b,l),(b,h),(a,h),x=x)

    # Wheel wells return to the inner sill. Each side panel stops at the arch.
    for axle in (2500,9000):
        arch = [(axle+a,h) for a,h in [(-520,245),(-520,520),(-420,753),
                (-238,897),(0,940),(238,897),(420,753),(520,520),(520,245)]]
        for (a,h),(b,k) in zip(arch,arch[1:]):
            if a!=b:
                side('paint',(a,h),(b,k),(b,1050),(a,1050))
            panel('trim',(0,a-b,k-h),(1235*s,h,a),(1235*s,k,b),(595*s,k,b),(595*s,h,a))
        rect('trim',axle-520,axle+520,245,940,595)

    for a,b in [(184,1980),(3020,8480),(9520,11397)]:
        rect('skirt',a,b,245,500,1235)
        rect('paint',a,b,500,1050,1235)
    # Independent fleet markings. The Orbus ring spans the lower window edge.
    rect('roof',184,11397,1050,1200,1235)
    for i in range(16):
        def mark(j,r):
            a=math.pi*j/8
            return (4250+round(r*math.cos(a)),1210+round(r*math.sin(a)))
        side('orbus',mark(i,680),mark(i+1,680),mark(i+1,520),mark(i,520),x=1250)
    for i in range(4):
        u=3690+i*515
        h=840-i*57
        rect('busit',u,u+392,h,h+91,1245)
        rect('busit',u+193,u+585,h+131,h+222,1245)
    # Metlink roundel for the Wellington fleet: an orange ring with a centre
    # dot, floated off the paint band between the doors.
    def mlink(j,r):
        a=math.pi*j/8
        return (4600+round(r*math.cos(a)),775+round(r*math.sin(a)))
    for i in range(16):
        side('marker',mlink(i,250),mlink(i+1,250),mlink(i+1,165),mlink(i,165),x=1250)
    side('marker',*[mlink(i,80) for i in range(16)],x=1250)
    # Fixed window bays with a continuous dark header.
    bays = [(1740,3180),(3230,4610),(4660,5970),(7410,8790),(8840,10180)]
    if s<0:
        bays.extend([(295,1690),(6020,7360)])
    for a,b in bays:
        rect('glass',a,b,1240,2320,1241)
    side('glass',(10230,1240),(10830,1240),(11190,1590),(11250,1730),(11250,2320),(10230,2320),x=1241)
    if s>0:
        for a,b in [(370,1690),(6020,7360)]:
            rect('trim',a,b,255,2390,1247)
            mid=(a+b)//2
            for l,r in ((a+43,mid-20),(mid+20,b-43)):
                rect('glass',l,r,370,2310,1252)
                rect('metal',l,r,1220,1250,1256)
            rect('metal',a,b,258,299,1256)
    for i in range(7):
        rect('trim',10200,11150,482+i*66,518+i*66,1240)
    for u in (3190,7720,11200):
        rect('marker',u,u+92,434,495,1244)
    for u in (3610,5590,9900):
        rect('trim',u,u+12,512,1015,1241)
    # Front lamp masks sweep into the return below the windscreen.
    end('trim',-4,(s*523,572),(s*749,572),(s*975,703),(s*975,954))
    panel('trim',front,(s*975,703,-4),(s*1147,811,52),(s*1147,1028,52),(s*975,954,-4))
    for x,y,r in [(676,628,39),(795,684,47),(910,750,52)]:
        end('head',-9,*[(s*round(x+r*math.cos(i*math.pi/4)),round(y+r*math.sin(i*math.pi/4))) for i in range(8)])
    # Wiper arms and blades sit just forward of the windscreen.
    def screen(x,y):
        return (s*x,y,round(73*(y-1050)/1330)-12)
    panel('trim',front,screen(745,1080),screen(760,1098),screen(310,1275),screen(278,1260))
    panel('trim',front,screen(8,1273),screen(740,1221),screen(740,1241),screen(8,1293))
    box('trim',s*1352,2396,365,257,43,44)
    box('trim',s*1453,2264,365,36,265,44)
    box('trim',s*1453,2040,365,150,336,145)
    box('metal',s*1453,2040,441,113,292,10)
    end('trim',11504,(s*948,535),(s*1113,535),(s*1113,1330),(s*948,1330))
    for y in (642,860,1090):
        end('tail' if y!=1090 else 'marker',11510,(s*970,y),(s*1092,y),(s*1092,y+152),(s*970,y+152))

end('trim',-3,(-975,1050),(975,1050),(514,817),(-514,817))
end('trim',-5,(-914,245),(914,245),(700,405),(-700,405))
end('metal',-10,(-202,269),(202,269),(202,380),(-202,380))
end('trim',11504,(-777,1200),(777,1200),(1030,1790),(1030,2560),(-1030,2560),(-1030,1790))
end('glass',11510,(-951,1670),(951,1670),(951,2470),(-951,2470))
for s in [-1,1]:
    end('tail',11512,(s*904,2255),(s*998,2255),(s*998,2350),(s*904,2350))
end('metal',11508,(-202,324),(202,324),(202,433),(-202,433))
for i in range(6):
    y=670+i*78
    end('trim',11505,(-786,y),(786,y),(786,y+40),(-786,y+40))
# Amber LED matrix without a fixed city-specific route number.
for i in range(10):
    x=-650+72*i
    for y in (2500,2550):
        panel('marker',front,*[(xx,yy,73+(yy-2380)*49/190-9) for xx,yy in
              [(x,y),(x+52,y),(x+52,y+27),(x,y+27)]])

mesh=bpy.data.meshes.new('Enviro200')
faces=[tuple(row[i:i+3]) for row in indices.values() for i in range(0,len(row),3)]
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
assert not mesh.validate()
obj=bpy.data.objects.new(mesh.name,mesh)
bpy.context.collection.objects.link(obj)
offset=0
for slot,(key,color) in enumerate(palette.items()):
    material=bpy.data.materials.new(key)
    material.diffuse_color=[((color>>i & 255)/255)**2.2 for i in (16,8,0)]+[1]
    obj.data.materials.append(material)
    for _ in range(len(indices[key])//3):
        mesh.polygons[offset].material_index=slot
        offset+=1
for y in (-3.25,3.25):
    for s in (-1,1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.419,depth=.245,
            rotation=(0,math.pi/2,0),location=(s*(1.045 if y<0 else 1.026),y,.419))
        bpy.context.object.name='Tyre datum'
        bpy.context.object.data.materials.append(obj.data.materials['trim'])
# Datum cages based on the public watermarked preview, The-Blueprints 26736.
# Only measured outline stations are embedded in the scene.
def guide(name, corners):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in corners],
                     [(i,(i+1)%len(corners)) for i in range(len(corners))],[])
    ob=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    ob.hide_render=True
    ob.display_type='WIRE'

# Short body axle centres 140 and 281 px, baselines 136 and 269 px.
for z,name in [(5770,'Front'),(-5770,'Rear')]:
    guide(name,[(s*x,y,z) for s in [-1,1] for x,y in
          ([(1235,230),(1235,2590),(1105,2810),(870,2860)] if s<0 else
           [(870,2860),(1105,2810),(1235,2590),(1235,230)])])
guide('Side - long bay inserted',[(1270,h,5750-u) for u,h in
     [(0,245),(0,1190),(134,2310),(246,2730),(427,2860),(11265,2860),(11500,2640),(11500,388),(10960,245)]])
guide('Plan - long bay inserted',[(x,2900,5750-u) for x,u in
     [(-1235,550),(-1130,174),(-834,37),(0,0),(834,37),(1130,174),(1235,550),(1235,11385),
      (1135,11500),(-1135,11500),(-1235,11385)]])
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Enviro200.blend'))
if '--export' in sys.argv:
    data=dict(xyz=[v for pt in vertices for v in pt],**indices)
    target=folder.parents[3]/'src/js/simulation/vehicle-dynamics/enviro200-mesh.mjs'
    target.write_text('// Generated by reference/blueprints/Alexander-Dennis-Enviro200-11.5m/docs/model.py\n'
        'export const enviro200Mesh={\n'+',\n'.join('  '+k+':'+json.dumps(v,separators=(',',':')) for k,v in data.items())+'\n};\n')
print(len(faces),'body triangles')
