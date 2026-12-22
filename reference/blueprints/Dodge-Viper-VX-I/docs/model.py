"""2013 Viper GTS Launch Edition. Run with tools/blender-bg.py --factory-startup -P ... -- output."""
import bpy
import sys
import json
import math
from pathlib import Path
from mathutils import Vector

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True, parents=True)
folder = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
q = math.pi/2
# Pixel at axle midpoint and ground (centreline for plan), pixels/metre.
views = [
    ('front',79,100.5,142/1.941,(q,0,0),(0,2.5,0)),
    ('rear',79,100.5,142/1.941,(q,0,2*q),(0,-2.5,0)),
    ('side',168,100.5,185/2.510,(q,0,q),(-1.2,0,0)),
    ('top',8+330*2165/4463,80.5,330/4.463,(0,0,q),(0,0,-.05))
]
def reference_planes(scene):
    refs = bpy.data.collections.new('VX I · GTS')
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

reference_planes(scene)
# Coordinates below are right, up, forward in millimetres. Build one shared
# skin for the lamps, pillars, wheel wells, belly and bumpers before splitting
# the Blender mesh by material. Only the small appliqués use separate faces.
import bmesh


bm = bmesh.new()
vertices = {}
materials = []
decals = {}

def vertex(p):
    if p not in vertices:
        x,y,z = p
        vertices[p] = bm.verts.new((x/1000, -z/1000, y/1000))
    return vertices[p]

def flip(p):
    return -p[0], p[1], p[2]

def fan(tag, *points, pair=True):
    """Add a planar panel or a ridge fan, with the pole first."""
    if tag not in materials:
        materials.append(tag)
    for u,v in zip(points[1:],points[2:]):
        f = (points[0],u,v)
        for tri in ([f,tuple(map(flip,reversed(f)))] if pair else [f]):
            face = bm.faces.new([vertex(p) for p in tri])
            face.material_index = materials.index(tag)

def strip(tag, left, right):
    assert len(left)==len(right)
    for a,b,c,d in zip(left,left[1:],right,right[1:]):
        fan(tag,a,b,d,c)

def skin(*points):
    fan('paint',*points)

def decal(tag, normal, *points, pair=True):
    for u,v in zip(points[1:],points[2:]):
        p = points[0]
        dot = (Vector(u)-Vector(p)).cross(Vector(v)-Vector(p)).dot(Vector(normal))
        assert abs(dot) > 1
        tri = (p,u,v) if dot>0 else (p,v,u)
        decals.setdefault(tag,[]).append(tri)
        if pair:
            decals[tag].append(tuple(map(flip,reversed(tri))))

# The stripes ARE panels of the shell. Across the centre bridge there is
# no seam, raised decal, depth bias or extra layer of glass.
def row(y,z,dy=0,dz=0,gap=50):
    return [(gap,y,z), (320 if z < -1800 else 290,y+dy,z+dz)]

def ribbon(rows, tag='paint', stripe='white'):
    for (a,b),(c,d) in zip(rows,rows[1:]):
        if tag=='glass':
            mid=(0,(a[1]+c[1])/2+12,(a[2]+c[2])/2)
            fan(tag,mid,a,c,flip(c),flip(a),a,pair=False)
        else:
            fan(tag,a,c,flip(c),flip(a),pair=False)
        fan(stripe,a,b,d,c)

# Nose to cowl. The leading splitter sits forward of the grille.
lip = row(146,2165,0,-15)
low = row(225,2090,0,-12,38)
high = row(424,2128,0,-15)
seam = row(558,2070,0,-17)
scoop = row(734,1650)
ridge = row(807,1110)
root = row(830,480,0,-36)
ribbon([lip,low])
ribbon([low,high],'metal','trim')
ribbon([high,seam,scoop,ridge,root])

# Width of the splitter, radiator opening and outer brake intake.
toe=(665,149,2075)
chin=(887,161,1870)
duct=(895,250,1811)
peak=(906,438,1798)
g0=(556,239,2036)
g1=(651,281,2016)
g2=(617,374,2042.806)
g3=(524,427,2098)
fan('trim',low[1],g0,g1,g2,g3,high[1])
skin(toe,lip[1],low[1],g0,g1,duct,chin)
skin(peak,duct,g1,g2,g3)
# A single swept lens, with a low inboard tip and a long upper edge.
# Fit a common plane so both the side return and the tip stay visible.
h=[(x,y,round(2961.5-.546*x-1.262*y,3)) for x,y in [
    (554,540),(620,535),(812,559),(861,597),(876,724),(790,714),(709,677)]]
fan('head',*h)
skin(peak,h[2],h[1],g3)
skin(h[1],h[0],g3)
skin(h[0],high[1],g3)
skin(h[0],seam[1],high[1])
skin(peak,h[3],h[2])
# Split the bonnet along the hood valley and tops of both fenders.
valley=(480,749,1520)
crown=(750,816,1170)
shoulder=(784,820,496)
foot=(746,828,42)
skin(valley,scoop[1],seam[1],h[0],h[6],h[5],h[4],crown)
skin(ridge[1],scoop[1],valley,crown,shoulder,root[1])
skin(foot,root[1],shoulder)
# Deep wheel wells and undertray. Each liner uses three chords to the inner wall.
keel=(464,145,0)
under=(602,206,-2186)
def arch(z,profile,fore,aft):
    rim=[(x,y,z+dz) for dz,y,x in profile]
    well=[fore,(464,657 if z>0 else 764,z+400),(464,725 if z>0 else 764,z-400),aft]
    fan('trim',*well)
    for j,(a,b) in enumerate(zip(rim,rim[1:])):
        fan('trim',well[(0,1,1,1,2,2,2,3)[j]],a,b)
    for j in range(3):
        fan('trim',well[j],well[j+1],rim[(1,4,7)[j]])
    return rim,well
f,fw=arch(1255,[(370,150,894),(355,430,947),(267,593,955),
    (147,677,957),(0,703,958),(-147,675,956),(-267,594,952),
    (-354,430,934),(-370,141,915)],(475,145,1680),keel)
b,rw=arch(-1255,[(387,141,920),(370,446,954),(285,625,969),
    (152,721,970.5),(0,753,970.5),(-152,721,970.5),(-285,625,964),
    (-370,446,935),(-387,190,888)],keel,under)
fan('trim',fw[0],toe,chin,f[0])
skin(f[1],f[0],chin,duct,peak,h[3],f[2])
skin(h[4],h[3],f[2],f[3],f[4],crown)
skin(f[5],f[6],shoulder,crown,f[4])
# Door scallop runs into the sill ahead of the side-exit exhaust.
p=(928,562,553)
q0=(890,303,407)
cut=(876,560,311)
line=(842,754,68)
sill=(929,268,436)
rock=(939,286,-822)
door=(881,312,-696)
hip=(887,865,-775)
haunch=(837,914,-1300)
skin(p,shoulder,f[6],f[7],f[8],sill,q0)
skin(p,line,foot,shoulder)
fan('trim',cut,line,p,q0)
skin(f[8],sill,rock,b[0])
skin(rock,sill,q0,door)
skin(door,hip,line,cut,q0)
skin(b[1],b[0],rock,door)
skin(door,b[1],b[2],hip)
skin(hip,b[2],b[3],b[4],haunch)

# Four distinct panes. Use one unbroken side window and low, curved headers.
header=row(1150,-148,0,-12)
bubble=row(1228,-595,18,0)
end=row(1191,-1010,13,0)
ribbon([root,header],'glass','glass')
ribbon([header,bubble,end],'roof','roofWhite')
pillar=(584,1100,-230)
bend=(673,968,-44)
fan('glass',root[1],foot,bend,pillar,header[1])
window=[(743,824,-33),(737,833,-444),(721,874,-855),(700,925,-1110),
        (654,1010,-1029),(610,1091,-824),(597,1135,-558),
        (602,1126,-381),(625,1088,-267),(690,966,-130)]
fan('glass',window[1],*window[2:],window[0])
a0,a1,a2,a3,a4,a5,a6,a7,a8,a9=window
rail=(536,1190,-574)
post=(522,1155,-1030)
fan('frame',bend,foot,a0,a9,a8,pillar)
fan('roof',rail,post,end[1],bubble[1],header[1],pillar)
fan('frame',rail,pillar,a8,a7,a6,a5,post)
fan('frame',post,a5,a4,a3,haunch)
skin(line,foot,a0,a1,hip)
skin(hip,a1,a2,a3,haunch)
# Rounded lower edge of rear glass, blue shoulder and integral kick-up.
glassSide=(492,989,-1664)
corner=(444,948,-1809)
lock=row(935,-1896,2,17)
lipR=row(951,-2273,0,12)
cap=row(821,-2231,0,9)
ribbon([end,lock],'glass','glass')
fan('glass',end[1],post,glassSide,corner,lock[1])
fan('frame',haunch,post,glassSide,corner)
ribbon([lock,lipR,cap])
deck=(681,910,-2132)
rear=(867,820,-1856)
skin(deck,lipR[1],lock[1],corner,haunch,rear)
skin(rear,haunch,b[4],b[5],b[6])
# Red lenses set into the black fascia. Outer tips fold around the fender.
t=[(408,773,-2213),(436,796,-2205),(696,790,-2112),(814,756,-1993),
   (849,718,-1900),(844,675,-1907),(692,662,-2095),(505,670,-2174)]
fan('tail',t[0],t[1],t[7])
strip('tail',t[1:4],t[7:4:-1])
fan('tail',t[3],t[4],t[5])
edge=(688,821,-2116)
outside=(896,640,-1856)
skin(edge,cap[1],lipR[1],deck,rear)
fan('trim',edge,cap[1],t[1],t[2],t[3],rear)
fan('trim',rear,t[3],t[4],outside)
fan('trim',outside,t[4],t[5],t[6])
plate=row(559,-2182,0,10)
ribbon([cap,plate],'trim','trim')
black=(450,625,-2040.582)
fan('trim',cap[1],t[1],t[0],black,plate[1])
fan('trim',black,t[0],t[7],t[6],outside)
mid=row(462,-2298,0,17)
diff=row(350,-2257,0,17)
ribbon([plate,mid,diff])
bumper=(819,472,-2050)
skirt=(700,318,-2049.586)
skin(bumper,mid[1],plate[1],black,outside,b[7],b[8],skirt)
skin(bumper,skirt,diff[1],mid[1])
skin(outside,rear,b[6],b[7])
fan('trim',under,b[8],skirt,diff[1])
# Close the underside between the inner rails.
fan('trim',lip[1],toe,fw[0],keel)
fan('trim',keel,lip[1],under)
fan('trim',under,diff[1],diff[0])
fan('trim',under,diff[0],flip(diff[0]),flip(under),pair=False)
fan('trim',under,lip[1],lip[0])
fan('trim',under,lip[0],flip(lip[0]),flip(under),pair=False)
fan('trim',keel,f[8],b[0])

glass=[(x,y,round(-204-.14*(x-850)+.15*(y-900),3)) for x,y in
       [(832,865),(968,867),(1001,909),(968,950),(858,954)]]
mount=(764,790,-66)
hub=(926,900,-60)
fan('mirror',*glass)
fan('housing',hub,*glass,mount,glass[0])
fan('housing',mount,glass[0],glass[-1])
outline=[foot,bend,pillar,rail,post,glassSide,corner,haunch,a3,a2,a1,a0]
# The central mouth sits on the sloping leading panel, just ahead of its crease.
decal('grille',(0,1,1),(-102,706,1724),(102,706,1724),(129,736,1652),(-129,736,1652),pair=False)
# Project small appliqués onto their actual supporting planes.
def patch(normal, support, points, axis):
    a,b,c=map(Vector,support)
    n=(b-a).cross(c-a)
    def surface(p):
        v=Vector(p)
        v[axis]+=n.dot(a-v)/n[axis]+3
        return tuple(round(k,3) for k in v)
    decal('grille',normal,*map(surface,points))
patch((0,1,0),[ridge[1],valley,crown],
      [(428,0,1401),(475,0,1513),(540,0,1326),(454,0,1348)],1)
patch((1,0,0),[f[8],b[0],rock],
      [(0,164,-576),(0,215,-633),(0,245,-801),(0,163,-805)],0)
patch((0,0,1),[peak,duct,g1],
      [(829,360,0),(858,277,0),(880,322,0),(865,408,0),(731,393,0)],2)

def game(v):
    x,z,y = v.co
    return tuple(round(k*1000,3) for k in (x,y,-z))

for e in bm.edges:
    if not e.is_manifold: print("open",*[game(v) for v in e.verts])
assert all(e.is_manifold for e in bm.edges), 'open skin'
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bm.normal_update()
assert all(e.is_contiguous for e in bm.edges)
assert all(f.calc_area()>1e-9 for f in bm.faces)
# Each mirror stalk meets the door just below the window. Nothing else may
# intersect the shell away from shared edges and vertices.
from mathutils.bvhtree import BVHTree
bm.faces.ensure_lookup_table()
bvh = BVHTree.FromBMesh(bm)
mounted = set()
for i,j in bvh.overlap(bvh):
    if i >= j:
        continue
    f,g = bm.faces[i],bm.faces[j]
    if set(f.verts).intersection(g.verts):
        continue
    assert {materials[h.material_index] for h in (f,g)}=={'paint','housing'}
    stalk = next(h for h in (f,g) if materials[h.material_index]=='housing')
    side = 1 if stalk.verts[0].co.x>0 else -1
    assert vertices[mount if side>0 else flip(mount)] in stalk.verts
    mounted.add(side)
assert mounted == {-1,1}
groups = {}
for f in bm.faces:
    groups.setdefault(materials[f.material_index],[]).append(tuple(game(v) for v in f.verts))
bm.free()
for name,faces in decals.items():
    groups.setdefault(name,[]).extend(faces)
# Export the actual Blender triangles in local game axes, in mm.
palette = {'white':(.96,.97,1),'roofWhite':(.96,.97,1),'glass':(.03,.075,.12),'trim':(.02,.02,.02),'grille':(.006,.008,.01),
           'head':(1,1,1),'tail':(.95,.008,.01),'mirror':(.25,.33,.39),'chrome':(.80,.83,.83)}
coords = {}
parts = {}
glass_normals = {}
for name,faces in groups.items():
    mesh = bpy.data.meshes.new(name)
    vertices = {}
    indices = [[vertices.setdefault(p,len(vertices)) for p in tri] for tri in faces]
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],indices)
    assert not mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*palette.get(name,(.025,.11,.35)),1)
    mat.roughness = .19 if name=='glass' else .42
    obj.data.materials.append(mat)
    parts[name] = []
    for poly in mesh.polygons:
        assert poly.area>1e-8
        poly.use_smooth = name=='glass'
        for i in poly.vertices:
            x,z,y = mesh.vertices[i].co
            p = tuple(round(v*1000,3) for v in (x,y,-z))
            index = coords.setdefault(p,len(coords))
            parts[name].append(index)
            if name=='glass':
                nx,nz,ny = mesh.vertices[i].normal
                glass_normals[index] = [round(v,7) for v in (nx,ny,-nz)]
total = sum(map(len,parts.values()))//3

assert total<=500
assert len(glass_normals)==len(set(parts['glass']))
assert all(abs(Vector(n).length-1)<1e-5 for n in glass_normals.values())
print({k:len(v)//3 for k,v in parts.items()},total)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Viper.blend'))
def profile(points):
    return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))
data = {'xyz':[v for p in coords for v in p],**parts}
lines = ['// 2013 Viper GTS · reference/blueprints/Dodge-Viper-VX-I/docs/model.py · mm',
         'export const viperMesh={']
for key,values in data.items():
    lines.append('  '+key+':[')
    for j in range(0,len(values),18):
        lines.append('    '+','.join(f'{v:g}' if int(v)==v else str(v) for v in values[j:j+18])+',')
    lines.append('  ],')
lines.append('  glassNormals:{')
for index,n in sorted(glass_normals.items()):
    lines.append(f'    {index}:'+json.dumps(n,separators=(',',':'))+',')
lines += ['  },','};','export const viperRoofline='+profile(outline)+';',
          'export const viperSideGlass='+profile(window)+';']
(out/'viper-mesh.mjs').write_text('\n'.join(lines)+'\n')
(out/'draft.json').write_text(json.dumps(groups))
