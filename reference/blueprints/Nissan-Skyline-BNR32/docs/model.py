"""JDM production GT-Rs. Run with -- <output> r32|r35, in Blender.
Use game-space mm for the stations, converting to metric Z-up in the scene.
"""
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
from blender_shell import scene_for

destination, key = sys.argv[sys.argv.index('--')+1:]
folder = root / dict(r32='Nissan-Skyline-BNR32', r35='Nissan-GT-R-R35')[key]
c = SimpleNamespace(**json.loads((folder/'docs/stations.json').read_text()))
c.views = 'JDM production coupe'
scene, refs = scene_for(c, folder)
out = Path(destination).resolve() / key
out.mkdir(parents=True, exist_ok=True)
early, modern = key == 'r32', key == 'r35'
length, width, height, wb, overhang = c.size
w, axle = width/2, wb/2
nose, rear = axle+overhang, length-axle-overhang
sill = 139 if modern else 162
X, Y, Z = (1,0,0), (0,1,0), (0,0,1)
down, back = (0,-1,0), (0,0,-1)
groups = {}


def opposite(p):
    return -p[0], p[1], p[2]


def face(tag, direction, *pts, both=True):
    pts = list(dict.fromkeys(pts))
    if len(pts) < 3:
        return
    if len(pts) == 4:
        indices = [(0,1,2),(0,2,3)]
    elif len(pts) == 3:
        indices = [(0,1,2)]
    else:
        axis = max(range(3), key=lambda i: abs(direction[i]))
        points = [Vector([a for i,a in enumerate(p) if i != axis]) for p in pts]
        indices = tessellate_polygon([points])
        assert len(indices) == len(pts)-2
    for ids in indices:
        tri = [pts[i] for i in ids]
        a,b,d = map(Vector,tri)
        delta = (b-a).cross(d-a).dot(Vector(direction))
        assert abs(delta) > .01, (tag, tri)
        if delta < 0:
            tri.reverse()
        batch = groups.setdefault(tag, [])
        batch.append(tri)
        if both:
            batch.append([opposite(p) for p in reversed(tri)])


def across(tag, direction, a, b):
    face(tag, direction, opposite(a), a, b, opposite(b), both=False)


def strip(tag, direction, a, b):
    for i in range(1,len(a)):
        face(tag,direction,a[i-1],a[i],b[i],b[i-1])


# The front and rear corners of each bumper have their own plan cuts.
# All inserts below are on the local plane, split at each change of rake.
def end(front):
    sign, extent = (1,nose) if front else (-1,rear)
    z,h = c.belt[0 if front else -1]
    depth = extent-abs(z)
    if front:
        xs = [0,400,735,w]
        cuts = [0,8 if early else 30,88 if early else 122,depth]
        rows = [(sill,44),(462 if modern else 512,0),
                (675 if modern else 656 if early else 714,78 if modern else 52)]
    else:
        xs = [0,375,w-103,w]
        cuts = [0,5,49 if modern else 30,depth]
        rows = [(sill,126),(510,0),(615,22),(h,114 if modern else 78)]

    if front:
        # Project the outer plane through the top of the front fender.
        cuts[-1] -= rows[-1][1]*(h-rows[1][0])/(rows[-1][0]-rows[1][0])

    def point(j,x,y,offset=0):
        (a,r),(b,t) = rows[j:j+2]
        i = 0 if x<=xs[1] else 1 if x<=xs[2] else 2
        d = cuts[i]+(cuts[i+1]-cuts[i])*(x-xs[i])/(xs[i+1]-xs[i])
        return (x,y,sign*(extent-d-r-(t-r)*(y-a)/(b-a)+offset))

    def insert(tag,j,points):
        for left,right in zip(xs,xs[1:]):
            poly = points
            for border,sgn in ((left,1),(right,-1)):
                clipped = []
                for i,p in enumerate(poly):
                    q = poly[i-1]
                    if (p[0]-border)*(q[0]-border)<0:
                        clipped.append((border,p[1]+(q[1]-p[1])*(border-p[0])/(q[0]-p[0])))
                    if sgn*(p[0]-border)>=0:
                        clipped.append(p)
                poly = clipped
            face(tag,(0,0,sign),*(point(j,x,y,3) for x,y in poly))

    grid = [[point(max(0,j-1),x,y) for x in xs] for j,(y,_) in enumerate(rows)]
    # Flank at the leading/trailing edge stays inside the wheel cut.
    for row in grid:
        row[-1] = (w,row[-1][1],z)
    grid[-1][-1] = (w,h,z)
    if front:
        grid[1][-1] = point(1,w,rows[1][0])
    for a,b in zip(grid,grid[1:]):
        strip('paint',(0,0,sign),a,b)
    if front:
        if modern:
            insert('grille',0,[(0,159),(482,159),(482,462),(0,462)])
            insert('grille',1,[(0,462),(482,462),(460,548),(374,625),(0,625)])
            insert('grille',0,[(524,213),(842,231),(814,313),(610,278)])
            insert('grille',0,[(0,139),(860,139),(858,193),(0,183)])
            insert('head',1,[(532,576),(602,554),(792,612),(807,675),(585,675)])
        else:
            brow = rows[-1][0]-8
            insert('head',1,[(336,535),(765,535),(822,brow-33),(754,brow),(386,brow-13)])
            insert('grille',1,[(0,532),(308,532),(328,brow-19),(0,brow-14)])
            insert('grille',0,[(0,265),(352,265),(347,461),(0,461)])
            if early:
                insert('grille',0,[(467,279),(686,279),(723,376),(481,374)])
            else:
                insert('grille',0,[(418,248),(741,248),(751,337),(418,331)])
                insert('grille',0,[(501,378),(615,378),(615,445),(501,445)])
            insert('grille',0,[(0,162),(834,162),(808,215),(0,224)])
        lamp = point(1,655,617 if modern else 590 if early else 611,3)
    else:
        for x,y,r in c.tail:
            insert('tail',2,[(x+r*math.cos(i*math.pi/5),y+r*math.sin(i*math.pi/5)) for i in range(10)])
        insert('grille',0,[(0,327),(251,327),(281,507),(0,507)])
        if modern:
            insert('grille',0,[(0,139),(838,139),(830,387),(469,390),(380,296),(0,296)])
            for x in (531,671):
                circle = [(x+56*math.cos(i*math.pi/4),248+56*math.sin(i*math.pi/4)) for i in range(8)]
                face('metal',back,*(point(0,x,y,6) for x,y in circle))
        else:
            insert('grille',0,[(0,162),(696,162),(728,217),(0,217)])
            for cx in (500,590):
                face('metal',back,*[point(0,cx+40*math.cos(i*math.pi/3),208+40*math.sin(i*math.pi/3),7)
                                    for i in range(6)],both=False)
        lamp = point(2,769,752,3)
    return grid,lamp


if early:
    sys.path.insert(0, str(folder/'docs'))
    from bnr32 import build
    sill, waist, A, C, base_f, roof, outline, head, signal, rail, shoulder = build(c, face, strip)
    from bnr32 import factory_wing
    factory_wing(c.wing,face)
else:
    front, head = end(True)
    tail, signal = end(False)
    belt = [(w,h,z) for z,h in c.belt]
    # Slightly flared fender shoulders and a separate sill plane.
    def side(z,h):
        return w-max(0,380-h)*.057,h,z


    for grid in (front,tail):
        # Bevel below the lamp plane. The outer edge of each end is shared
        # with the planar flank, and the floor narrows to the inner liner.
        a = grid[0][-1]
        b = side(a[2],a[1])
        face('paint',Z if grid is front else back,a,b,grid[1][-1])
        if grid is front:
            face('paint',X,b,grid[1][-1],grid[-1][-1])
        face('trim',down,*grid[0][:-1],a,(0,sill,b[2]))

    arches = []
    for sign in (1,-1):
        radius = 356 if modern else 316 if early else 327
        dz = radius+(63 if sign>0 else 29)
        arc = [side(sign*axle+dz,sill)]
        for i in range(7):
            t = i*math.pi/6
            arc.append(side(sign*axle+dz*math.cos(t),radius+40+(radius+(35 if sign>0 else 26))*math.sin(t)))
        arc.append(side(sign*axle-dz,sill))
        arches.append(arc)
        liner = [(365,h,z) for x,h,z in arc]
        for i,(a,b) in enumerate(zip(arc,arc[1:])):
            d = (0,radius-(a[1]+b[1])/2,sign*axle-(a[2]+b[2])/2)
            face('trim',d,a,b,liner[i+1],liner[i])
        face('trim',X,*liner)

    # Follow the belt stations around the arches without interpolating a
    # diagonal across the full door. Use a common lower rail for the rocker.
    def flank(a,b,base):
        face('paint',X,a,b,*reversed(base))


    f,r = arches
    front_z, rear_z = belt[0][2],belt[-1][2]
    front_base, rear_base = side(front_z,sill),side(rear_z,sill)
    flank(belt[0],belt[1],[front_base,*f,side(belt[1][2],sill)])
    flank(belt[1],belt[2],[side(belt[1][2],sill),*r[:6]])
    flank(belt[2],belt[3],[*r[5:],rear_base])
    for a,b in ((front_base,f[0]),(f[-1],r[0]),(r[-1],rear_base)):
        face('trim',down,a,b,(365,sill,b[2]),(365,sill,a[2]))
    across('trim',down,(365,sill,front_z),(365,sill,rear_z))

    # At each screen the centre of the glass projects beyond the pillar feet.
    waist = w-(123 if modern else 116)
    A = (waist,belt[1][1],belt[1][2])
    C = (waist,belt[2][1],belt[2][2])
    face('paint',Y,A,belt[1],belt[2],C)
    base_f,base_r = (0,A[1]+9,A[2]+155),(0,C[1]+9,C[2]-119)
    front_edge = front[-1]
    ridge = [(0,820 if modern else 807 if not early else 783,1540),
             (440,816 if modern else 807 if not early else 783,1500),
             (727,882 if modern else 811 if not early else 787,1460)]
    face('paint',Y,front_edge[0],front_edge[1],ridge[1],ridge[0])
    face('paint',Y,front_edge[1],front_edge[2],ridge[2],ridge[1])
    face('paint',Y,front_edge[2],front_edge[3],ridge[2])
    face('paint',Y,belt[0],belt[1],A,ridge[2])
    face('paint',Y,ridge[2],ridge[1],A)
    face('paint',Y,ridge[1],ridge[0],base_f,A)
    if modern:
        # Sweep the upper lens along the fender, up from its vertical face.
        def mix(a,b,t):
            return tuple(x+(y-x)*t for x,y in zip(a,b))
        a,b = front_edge[1:3]
        for p,q,d in ((a,b,ridge[2]),(b,front_edge[3],ridge[2])):
            pts = [p if p==b else mix(a,b,185/335), q if q==b else mix(b,q,72/(w-735)),
                   mix(b,d,.78)]
            face('head',Y,*[(x,y+3,z) for x,y,z in pts])
        face('grille',Y,(269,850,1438),(396,850,1435),(339,931,1120))
        face('grille',X,(w+3,749,922),(w+3,763,667),(w+3,398,637),(w+3,584,818))
        face('metal',X,(w+6,733,905),(w+6,746,667),(w+6,700,669),(w+6,695,862))

    lid = tail[-1]
    face('paint',Y,lid[0],lid[1],C,base_r)
    face('paint',Y,lid[1],lid[2],C)
    face('paint',Y,lid[2],lid[3],belt[2],C)
    # Single side opening, top contour in front-to-rear order.
    roof = [(x,h-31,z) for z,h,x in c.roof]
    crown = [(0,h,z+(68 if i==0 else -53 if i==3 else 0)) for i,(z,h,x) in enumerate(c.roof)]
    strip('roof',Y,crown,roof)
    for a,b,p,q in ((A,base_f,roof[0],crown[0]),(C,base_r,roof[-1],crown[-1])):
        face('glass',Z if a==A else back,a,b,q,p)

    glass = [(waist-.47*(h-A[1]),h,z) for z,h in c.glass]
    outline = [A,*roof,C]
    face('glass',X,*glass)
    face('frame',X,A,C,glass[-1],glass[0])
    face('frame',X,*outline,*reversed(glass))
    # Compact painted mirror shells, with the return surface facing aft.
    mz = A[2]-219
    mh = A[1]+95
    mirror = [(waist-30,mh-57,mz),(w+97,mh-52,mz+34),(w+104,mh+47,mz+37),(w-30,mh+60,mz)]
    face('mirror',back,*mirror)
    for i,d in enumerate((down,X,Y,(-1,0,0))):
        face('housing',d,mirror[i],mirror[(i+1)%4],(w-27,mh,mz+141))

    base,top,span,chord,setback,post = c.wing
    z0 = -rear+setback
    prof = [(span,top-26,z0-chord/2),(span,top-42,z0+chord/2),
            (span,top-11,z0+chord/2),(span,top+7,z0-chord/2)]
    for i,d in enumerate((down,Z,Y,back)):
        across('wing',d,prof[i],prof[(i+1)%4])
    face('wing',X,*prof)
    for i,s in enumerate((-1,1)):
        x = post+s*(34 if modern else 22)
        side_pts = [(x,base-49,z0-67),(x,base-49,z0+93),(x,top-22,z0+43),(x,top-22,z0-69)]
        face('wing',(s,0,0),*side_pts)
        if i:
            for j,d in ((1,Z),(3,back)):
                face('wing',d,inner[j],inner[(j+1)%4],side_pts[(j+1)%4],side_pts[j])
        inner = side_pts


# Generate the Blender mesh and export its actual material indices.
colors = dict(paint=c.color,frame=c.color,roof=c.color,wing=c.color,housing=c.color,mirror='768399',
              head='ffffff',tail='ff142f',glass='31445a',metal='adb5bf',trim='1d2229',grille='0b1016')
vertices, faces, materials = {}, [], []
for tag,tris in groups.items():
    for tri in tris:
        faces.append([vertices.setdefault(tuple(round(i,3) for i in p),len(vertices)) for p in tri])
        materials.append(tag)
mesh = bpy.data.meshes.new(c.code)
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
for tag,color in colors.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = [(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mesh.materials.append(mat)
for poly,tag in zip(mesh.polygons,materials,strict=True):
    poly.material_index = mesh.materials.find(tag)
    poly.use_smooth = tag=='glass'
mesh.update()
assert not mesh.validate()
assert min(poly.area for poly in mesh.polygons)>1e-8
obj = bpy.data.objects.new(c.code+' GT-R',mesh)
scene.collection.objects.link(obj)
obj['wheelbase_mm'],obj['track_mm'] = wb,c.tracks
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.region_3d.view_location = (0,0,.75)
        view.region_3d.view_distance = 5.6
        view.region_3d.view_rotation = Vector((7,-8,3)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.file.pack_all()
for pic in refs.objects:
    pic.data.filepath = '//../'+pic.name+'.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/(c.code+'.blend')))
print(key,len(faces),{k:len(v) for k,v in groups.items()})
(out/'draft.json').write_text(json.dumps(groups))

def metres(p):
    return [round(v/1000,6) for v in p]


def compact(obj):
    return json.dumps(obj,separators=(',',':'))


def array(items):
    return '[\n    '+',\n    '.join(compact(items[i:i+24])[1:-1] for i in range(0,len(items),24))+'\n  ]'


coords = [round(v*1000,3) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)]
parts = {tag:[] for tag in groups}
for p in mesh.polygons:
    parts[mesh.materials[p.material_index].name].extend(p.vertices)
lines = ['// '+c.code+' · '+folder.name+'/docs/stations.json · millimetres',
         'export const '+key+'Mesh={','  xyz:'+array(coords)+',']
lines.extend('  '+tag+':'+array(data)+',' for tag,data in parts.items())
lines.extend(['};','export const '+key+'Shape={','  mesh:'+key+'Mesh,archLiners:true,sill:'+str(sill/1000)+','])
fields = dict(body=[metres((-rear,375,510)),*[metres((z,w,h)) for z,h in reversed(c.belt)],metres((nose,400,510))],
              cabin=[metres((A[1],waist,C[2],A[2],waist,C[1])),metres((roof[0][1],roof[0][0],roof[-1][2],roof[0][2],roof[-1][0],roof[-1][1]))],
              windscreen=metres((A[1],waist,base_f[2],height)),
              roofline=[metres((z,h)) for x,h,z in outline],sideGlass=[metres(p) for p in c.glass],
              headCenter=metres(head),frontIndicator=metres(head),rearIndicator=metres(signal))
if early:
    # The belt cuts inward above the flared arches. Use the exterior
    # half-width at each rail station for the game plan, not the belt width.
    def outer_width(z):
        values = []
        for tri in groups['paint']:
            for a,b in zip(tri,tri[1:]+tri[:1]):
                if a[2] == z:
                    values.append(a[0])
                elif min(a[2],b[2]) < z < max(a[2],b[2]):
                    values.append(a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2]))
        return max(values)
    plan = [metres((z,outer_width(z),h)) for _,h,z in reversed(rail)]
    fields['body'] = [metres((-rear,375,510)),*plan,metres((nose,400,425))]
    fields['shoulderProfile'] = [metres((z,x,h)) for x,h,z in shoulder]
    fields['sillProfile'] = [metres(pair) for pair in c.lower]
lines.extend('  '+name+':'+compact(data)+',' for name,data in fields.items())
(out/(key+'-mesh.mjs')).write_text('\n'.join(lines+['};','']))
