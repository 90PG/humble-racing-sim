"""2006 Z06. Run with tools/blender-bg.py --factory-startup -P ... -- output."""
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
    ('front',108.5,126,190/1.928,(q,0,0),(0,2.5,0)),
    ('rear',110,126,196/1.928,(q,0,2*q),(0,-2.5,0)),
    ('side',231,128,262/2.685,(q,0,q),(-1.2,0,0)),
    ('top',10+436*2262.5/4460,107,436/4.46,(0,0,q),(0,0,-.05))
]
def reference_planes(scene):
    refs = bpy.data.collections.new('ABP32 Z06')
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
# Coordinates below are lateral (positive left), up, forward in millimetres. Build one shared
# skin for the lamps, pillars, wheel wells, belly and bumpers before splitting
# the Blender mesh by material. Only the small appliqués use separate faces.
import bmesh
from mathutils.geometry import delaunay_2d_cdt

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

# The foremost edge, upper shoulder of the painted lip, and colour
# boundary are three separate sections. The last lip point is supplied
# by front[0]. No extra ledge protrudes beyond the arch.
lip = [(0,144.292,2262.5),(449.526,159.007,2208.558),(674.022,158.583,2106.815),(834.111,162.718,1987.265)]
roll = [(0,212.482,2262.5),(420.077,223.875,2212.5),(662.983,242.037,2107.557),(810.651,262.851,2003.045)]
chin = [(0,184.57,2248.121),(446.41,197.205,2195.259),(673.561,194.668,2093.125),(839.297,191.875,1972.108),(902.747,192.706,1711.236)]

# A recessed air dam spans the tray, with one swept return on each side.
# Its outer top corner and the end of the splitter share the wheel opening.
damTop = (449,151,1889.202)
damBottom = (436,86,1878)
damEnd = (843,92,1716)
trayRear = (0,192,-2129.47)

# Both arch profiles include the swept tyre at full lock and 40 mm drop.
# The front and rear liners meet at a common point behind the rocker.
def arch(z,profile,fore=None,aft=None):
    rim = [(x,y,z+dz) for dz,y,x in profile]
    bridge = (310,748,-516)
    well = [fore,(364,690,1791),bridge,None] if fore else [None,bridge,(345,755,-1760),aft]
    anchors = [fore or well[1]] + [well[1]]*3 + [well[2]]*3 + [aft or well[2]]
    for inside,a,b in zip(anchors,rim,rim[1:]):
        # Close the dam return onto the liner before continuing round the arch.
        if fore and inside==fore:
            fan('trim',well[1],fore,damEnd,a,b)
        else:
            fan('trim',inside,a,b)
    for j in range(3):
        if well[j] and well[j+1] and well[j]!=fore:
            fan('trim',well[j],well[j+1],rim[(1,4,7)[j]])
    return rim,well

front,fw = arch(1342.5,[
    (366.553,157.457,901.462),(355.293,438.754,922.54),(280.024,603.326,960.798),
    (142.509,691.17,945.11),(0,713.646,948.406),(-144.537,682.953,947.124),
    (-270,602,946),(-355.848,437.233,925.254),(-367,153,900.876)],fore=damBottom)
back,rw = arch(-1342.5,[
    (373,153,922.753),(360.966,444.034,953.564),(273,612,964),
    (151.986,705.893,964),(0,736.433,964),(-152.476,710.194,964),
    (-273.037,612.079,963.072),(-361.091,443.931,940.779),(-386.056,205.119,873.126)],aft=trayRear)

# One swept lens per side. The measured plane passes through the inside tip,
# the wing seam and the upper outside corner in the nose detail photo.
def lens(x,y):
    return (x,y,round(3154.5-.359*x-1.657*y,3))
head = [lens(x,y) for x,y in [
    (464.332,587.41),(491.157,575.194),(663.461,584.068),
    (806.583,616.096),(821.094,643.933),(807.353,730.317),
    (768.4,753.672),(507.664,662.858)]]
fan('head',*head)

# The upper bumper turns above the grille. The fog lamp and the main
# opening end at different depths. Return the overhang under the nose.
tip,elbow,corner = [(0,533.588,2154.46),(571.199,480.216,2136.195),(815.849,468.31,1985.119)]
border = [(0,357.124,2235.892),(561.903,377.183,2131.443)]
grille = [(0,346.173,2175.152),(470.309,362.68,2086.157)]
sill = [(0,236.867,2184.451),(460.492,259.63,2096.751)]
fog_top = [(637.805,368.408,2084.057),(813.312,377.802,1977.496)]
fog_foot = [(636.975,281.911,2078.08),(809.735,290.505,1973.138)]

# The central ridge is a little ahead of the opening. The two returns
# below the main lamp and along the wheel opening share their corners.
mid = (0,465.638,2242.738)
skin(tip,mid,elbow,head[1])
skin(mid,*border,elbow)
skin(corner,elbow,border[1],*fog_top)
skin(front[1],front[2],corner,fog_top[1],fog_foot[1],chin[4],front[0])
strip('paint',border,grille)
strip('trim',grille,sill)
heel = (537.965,257.701,2137.217)
skin(border[1],grille[1],sill[1],heel)
skin(border[1],heel,fog_foot[0],fog_top[0])
strip('head',fog_top,fog_foot)

# The painted roll below the fog lamps ends in a standing face, then
# the narrow dark splitter runs all the way back to the front arch.
strip('paint',sill,roll[:2])
skin(roll[1],sill[1],heel)
skin(heel,roll[1],roll[2],fog_foot[0])
skin(roll[2],*fog_foot,roll[3])
strip('paint',roll,chin[:4])
skin(roll[3],fog_foot[1],chin[4],chin[3])
strip('trim',chin,lip+[front[0]])
fan('trim',damTop,front[0],*reversed(lip))
fan('trim',lip[0],damTop,flip(damTop),pair=False)
fan('trim',damTop,flip(damTop),flip(damBottom),damBottom,pair=False)
fan('trim',damBottom,damTop,front[0],damEnd)

# Lower V, centre intake and the raised LS7 hood rib.
prow = (250.751,690,1923.474)
rib = (352,828.87,741.9)
cowl = (0,826.145,799.028)
shoulder = (783.636,818.105,1204.427)
root = (775.756,807,478)
foot = (733.943,820.773,465.313)
fan('paint',tip,flip(prow),prow,pair=False)
skin(tip,prow,head[0],head[1])
# The narrow bevel below the lamp leads into the marker plane.
# Keep that plane continuous to the top of the wheel opening.
turn = (772.499,534.685,1981.473)
skin(turn,elbow,head[1],head[2],head[3])
skin(elbow,turn,corner)
skin(front[2],corner,turn,head[3],head[4])
skin(front[2],head[4],head[5],front[3])
skin(head[5],front[3],shoulder)
skin(shoulder,head[5],head[6])
brow = (354.381,796.302,1424.664)
valley = (641.505,761.275,1388.419)
skin(head[7],head[0],prow,valley,head[6])
skin(valley,prow,brow,rib,foot,shoulder,head[6])
fan('paint',prow,brow,flip(brow),flip(prow),pair=False)
fan('paint',cowl,rib,brow,flip(brow),flip(rib),pair=False)
skin(shoulder,foot,root)
skin(shoulder,*front[3:6])
# Follow the centre facet so the nose vent stays on the sloping hood.
def vent(x,y):
    assert abs(x)<prow[0]*(y-tip[1])/(prow[1]-tip[1])
    z = tip[2]+(prow[2]-tip[2])*(y-tip[1])/(prow[1]-tip[1])
    return x,y,round(z+4,3)
decal('grille',(0,1,1),vent(-140,641),vent(140,641),vent(112,608),vent(-112,608),pair=False)

# Door: rising upper crease, tucked-in flanks and cut lines for the two vents.
def door(y,z):
    return round(907.5+.060*(y-615)-.004*(z-621),3),y,z
def belt(y,z):
    return round(907.5-.710*(y-615)-.032*(z-621),3),y,z
f_top = belt(591.707,688.44)
f_low = door(323,523)
f_lip = door(615,621)
r_top = door(571,-820)
r_low = door(384,-754)
r_lip = (944.348,570.91,-881.608)
waist = door(661.509,-658)
hip = (806.526,948.587,-1393.868)
wrap = (683.083,908.601,-917.491)
lock = belt(893,-788)
skin(shoulder,front[5],f_top,root)
skin(f_top,*front[5:],f_low)
fan('trim',f_top,f_lip,f_low)
skin(f_lip,f_top,root,waist)
skin(waist,root,lock,hip,back[3],r_top)
skin(lock,wrap,hip)
skin(r_lip,r_top,back[3],back[2],back[1])
skin(r_lip,back[1],back[0],r_low)
fan('trim',r_top,r_lip,r_low)
skin(waist,r_top,r_low,f_low,f_lip)
skin(f_low,r_low,back[0],front[8])
skin(hip,*back[3:6])

# Fixed top. The glass hatch wraps around behind the narrow, painted pillars.
window = [
    (753.793,827.775,321.661),(615.422,1052.826,4.283),(554.974,1139.462,-261.025),
    (562.913,1134.534,-755.027),(724.765,907.069,-756.959)]
a = (537.732,1160.674,-198.314)
b = (517.361,1193.668,-437.893)
c = (527.461,1184.014,-790.252)
topF = (0,1182.019,-71.436)
topM = (333.396,1237,-431.656)
topR = (0,1213.901,-825.248)
edgeF = (480.561,1157.13,-160.83)
edgeR = (501.953,1169.99,-928.797)
hatchEnd = (572.268,952.714,-1753.522)
glassEnd = (0,969.382,-1918.347)
fan('glass',*window)
fan('frame',window[1],window[0],foot,edgeF,a)
fan('frame',window[0],root,foot)
fan('frame',a,window[1],window[2],b)
fan('frame',b,c,window[3],window[2])
fan('frame',window[4],window[3],c,edgeR,wrap,lock)
fan('frame',root,window[0],window[4],lock)
fan('roof',a,b,topM,topF,edgeF)
fan('roof',topM,b,c,edgeR,topR)
fan('roof',topM,topR,flip(topM),topF,pair=False)
fan('glass',edgeF,topF,cowl,rib,foot)
midEdge = (439,1090,-1366)
fan('glass',midEdge,topR,edgeR,wrap,hatchEnd,glassEnd)
fan('glass',midEdge,topR,flip(midEdge),glassEnd,pair=False)
skin(wrap,hip,hatchEnd)
outline = [root,foot,edgeF,a,b,c,edgeR,wrap,lock]

# Rear panel. Cut out the four octagons so no lamp floats above paint.
def panel(x,y):
    return x,y,round(-2197.5+.119*x+.163*(y-680),3)
top = [panel(0,945.457),panel(724.91,920.147)]
midline = [panel(0,680),panel(805,680)]
outer = panel(795.329,834.251)
brake = [panel(0,903),panel(94,903),panel(89,923),panel(0,923)]
spoiler = [top[0],panel(321,908),brake[1],brake[2],brake[3]]
# A thin matte strip follows the rear ridge. Its upper edge lies on
# the line from top[0] to top[1] and needs no extra vertex in the deck.
def spoiler_corner(x,y):
    x,y,z = panel(x,y)
    return x,y,z-1.5
decal('grille',(0,0,-1),spoiler_corner(0,945.457),spoiler_corner(276.209,935.814),spoiler_corner(321,908))
loops = [('paint',top+[outer]+midline[::-1]+[brake[0],brake[3]]),
         ('trim',spoiler),('tail',brake)]
for x0 in [437,661]:
    lamp = [panel(round(x0+87*math.cos((k+.5)*math.pi/4),2),
                  round(792+83*math.sin((k+.5)*math.pi/4),2)) for k in range(8)]
    loops.append(('tail',lamp))
pts = list(dict.fromkeys(p for tag,loop in loops for p in loop))
edges = sorted({tuple(sorted((pts.index(u),pts.index(v))))
                for tag,loop in loops for u,v in zip(loop,loop[1:]+loop[:1])})
xy = [Vector(p[:2]) for p in pts]
_,_,tris,ids,_,_ = delaunay_2d_cdt(xy,edges,[],0,.0001)
for tri in tris:
    poly = [pts[ids[j][0]] for j in tri]
    material = next((tag for tag,loop in loops[1:] if all(p in loop for p in poly)),'paint')
    fan(material,*poly)

# The tail narrows above and below the lamp plane. Keep the rear tyre exposed.
deck = (744.978,946.795,-1800.183)
bend = (844.068,809.457,-1896.197)
cornerR = (869.734,633.343,-1994.289)
baseR = (777.897,237.894,-1985.359)
def apron(x,y,offset=0):
    return x,y,round(-2197.5+.119*x-(y-680)*42.5/295-offset,3)
flare = apron(779.779,370)
diff = [apron(0,385),apron(614,372),baseR]
skin(deck,hip,hatchEnd,glassEnd,*top,bend)
skin(deck,hip,bend)
skin(bend,hip,back[5],back[6],cornerR,outer,top[-1])
skin(cornerR,outer,midline[1],flare,baseR,back[8],back[7],back[6])
skin(midline[1],midline[0],diff[0],diff[1],flare)
skin(flare,diff[1],baseR)
fan('trim',trayRear,*diff)
fan('trim',rw[3],back[8],baseR)

# Plate recess. The four bright pipe rims are on the valance below it.
decal('grille',(0,0,-1),apron(0,484,4),apron(308,484,4),apron(352,675,4),apron(0,675,4))
# Span the centre floor directly from the dam to the rear tray.
# Close each side against the common support behind the sill.
fan('trim',fw[0],fw[1],fw[2],rw[2],trayRear)
fan('trim',trayRear,damBottom,flip(damBottom),pair=False)
fan('trim',fw[2],front[8],back[0])

# Mirror stalk, triangular leading face and a single rear mirror.
# Silvered mirror face is a single plane, inclined slightly inwards.
glass = [(x,y,round(49-.142*(x-831)+.19*(y-831),3)) for x,y in
         [(831,831),(987,845),(1001,915),(851,922)]]
mount = (787,790,166)
hub = (915,898,176)
fan('mirror',*glass)
fan('housing',hub,*glass,mount,glass[0])
fan('housing',mount,glass[0],glass[-1])

# Rounding the constrained plane intersections to micrometres keeps export
# error below a pixel even in close-ups. This is not measurement precision.
def check_plane(label, *points):
    a,b,c,*rest = map(Vector,points)
    n = (b-a).cross(c-a).normalized()
    assert n.length>.99, label
    error = max(abs(n.dot(p-a)) for p in rest)
    assert error<.02, (label,error)

# Compare corresponding ends, both at the nose and beside the fog lamps.
assert all(40<u[2]-g[2]<65 for u,g in zip(border,grille))
assert all(24<c[1]-l[1]<45 for c,l in zip(chin,lip+[front[0]]))
check_plane('fog recess',border[1],heel,fog_top[0],fog_foot[0])
check_plane('intake ledge',roll[1],roll[2],heel,fog_foot[0])
check_plane('outer chin',*roll[2:],*chin[2:4])
check_plane('intake wall',border[1],grille[1],sill[1],heel)
check_plane('nose',tip,prow,head[0],head[1])
check_plane('intermediate bumper',mid,tip,elbow,head[1])
check_plane('centre band',mid,elbow,*border)
check_plane('outer band',corner,elbow,border[1],*fog_top)
check_plane('throat',*border,*grille)
check_plane('intake',*grille,*sill)
check_plane('lower ledge',*sill,*roll[:2])
check_plane('under the fog lamp',*fog_foot,*roll[2:])
check_plane('fog glass',*fog_top,*fog_foot)
check_plane('chin',*roll[:2],*chin[:2])
check_plane('chin return',*roll[1:3],*chin[1:3])
check_plane('chin end',roll[3],fog_foot[1],*chin[3:])
for i in range(4):
    check_plane('splitter',*chin[i:i+2],*(lip+[front[0]])[i:i+2])
check_plane('outer bumper',elbow,turn,head[1],head[2])
# Both sides must face out. A fold that points down here makes a
# dark notch visible between the lamp and the bumper in profile.
for base,p1,p2 in [(elbow,corner,turn),(front[2],turn,corner)]:
    n = (Vector(p1)-Vector(base)).cross(Vector(p2)-Vector(base)).normalized()
    assert min(n.x,n.y,n.z)>.25, ('nose bevel', n)
check_plane('marker',front[2],corner,head[4],head[3],turn)
check_plane('front corners',front[2],front[1],corner,fog_top[1],fog_foot[1],chin[4],front[0])
check_plane('lamp to arch',head[4],head[5],front[2],front[3])
check_plane('headlight',head[0],head[3],head[6],*head)
check_plane('front arch',shoulder,front[3],head[5],head[6],front[4])
check_plane('front arch return',shoulder,front[4],f_top,front[5])
check_plane('hood',valley,prow,brow,head[7])
check_plane('fender',shoulder,head[6],valley,head[7])
check_plane('cowl',cowl,brow,flip(brow),rib)
check_plane('door',waist,r_low,f_low,r_top,f_lip)
check_plane('belt',root,waist,lock,f_lip,f_top)
check_plane('rocker',f_low,r_low,front[8],back[0])
check_plane('A pillar',foot,edgeF,a,window[1])
check_plane('B pillar',c,window[4],edgeR,wrap)
check_plane('front roof',topF,topM,a,edgeF)
check_plane('rear roof',topR,topM,c,edgeR)
check_plane('mirror',glass[0],glass[2],glass[-1],*glass)
check_plane('rear flare',waist,lock,hip,back[3])
check_plane('rear arch',hip,back[4],bend,back[5])
check_plane('rear quarter',bend,back[5],back[6],outer,cornerR)
check_plane('shoulder',hip,bend,deck,top[-1],outer)
check_plane('deck',deck,*top,glassEnd)
check_plane('deck return',deck,hip,hatchEnd,glassEnd)
check_plane('rear corner',cornerR,back[7],back[8],baseR,flare)
check_plane('lower bumper',*midline,flare,*diff[:2])
check_plane('air deflector',damTop,flip(damTop),damBottom,flip(damBottom))
check_plane('deflector return',damBottom,damTop,front[0],damEnd)

# Validate the skin before splitting Blender materials and converting to game axes.
def game(v):
    x,z,y = v.co
    return tuple(round(k*1000,3) for k in (x,y,-z))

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
    assert {materials[h.material_index] for h in (f,g)}=={'paint','housing'}, [
        (materials[h.material_index],[game(v) for v in h.verts]) for h in (f,g)]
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
# The in-game dimensional envelope is measured on the painted body alone.
paint_points = [v for tri in groups['paint'] for v in tri]
assert max(v[2] for v in paint_points) == lip[0][2] == 2262.5
assert min(v[1] for tri in groups['trim'] for v in tri) == damBottom[1]
assert damBottom[1] < damEnd[1] < lip[0][1] and damEnd[2] < damBottom[2] < lip[-1][2]
assert min(v[2] for v in paint_points) == -2197.5
assert max(abs(v[0]) for v in paint_points) == 964
assert max(v[1] for tri in groups['roof'] for v in tri) == 1237
# Export the actual Blender triangles in local game axes, in mm.
# The inspection scene uses the stock game colours, converted to linear RGB.
def linear_rgb(color):
    def channel(i):
        v = ((color >> i) & 255)/255
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(channel(i) for i in (16,8,0))

def finish(name, color, roughness, metallic):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color,1)
    mat.roughness = roughness
    mat.metallic = metallic
    # Match the viewport swatch and the exported glTF material.
    if mat.node_tree is None:
        mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    if name in ('head','tail'):
        shader.inputs['Emission Color'].default_value = (*color,1)
        shader.inputs['Emission Strength'].default_value = .42 if name=='head' else 1.35
    return mat

# Paint the shallow details on the existing planar trim. Keep the bumper
# overhang, recessed grille, standing chin and air dam as separate folds.
# Coordinates in this small colour chart start at its bottom left.
def trim_map(obj,faces):
    w,h = 256,128
    plain = 0x212832
    def swatch(x,y):
        if x<16:
            if x<2 and y<2:
                return 0xffffff
            if y<30:
                return 0x0b1016
            if y>=34 and x<6:
                return 0x0a0e14 if abs(abs(y-80.5)-21)<.5 else 0x191f25
            return plain
        if y<39:
            # Three vertical grille supports. The middle support meets
            # its reflection at the centre of the opening.
            u = (x-24)*465/208
            if abs(u)<5 or abs(u-283)<5:
                return 0x2c323b
            # Faint diamond mesh behind the three main uprights.
            wire = min((x+2*y)%16,(x-2*y)%16)<2
            if wire:
                return 0x191f25 if u<283 else 0x20262e
            return 0x0a0e14 if u<283 else 0x11171e
        if y<66:
            # Thin rub strip around the lip. Both slots have two dividers.
            if y<46.5:
                return 0x71787e
            if x>=28:
                u = (x-28)/.26
                if 355<u<618 and 47<y<59 and u<577+(59-y)*4:
                    if min(abs(u-440),abs(u-523))<5:
                        return 0x393f45
                    return 0x06090c
            return 0x393e43
        # The tailpipe rings are shallow markings on the valance itself.
        a,b = (x-24)*780/208,177+(y-68)*208/56
        r = min(math.hypot(a-c,b-256) for c in (107,210))
        return 0x0b1016 if r<37.5 else 0xedf1f5 if r<47.5 else plain

    # The WebGL copy uses horizontal runs with repeated rows coalesced.
    colors,rows,pixels = [],[],[]
    for y in range(h):
        run = []
        for x in range(w):
            color = swatch(x+.5,y+.5)
            pixels.extend(((color>>16)/255,((color>>8)&255)/255,(color&255)/255,1))
            if color not in colors:
                colors.append(color)
            k = colors.index(color)
            if run and run[-1]==k:
                run[-2] = x+1
            else:
                run.extend((x+1,k))
        if rows and run==rows[-1][1:]:
            rows[-1][0] += 1
        else:
            rows.append([y+1,*run])
    # Repeated scanlines (notably the grille and the exhaust rings)
    # refer to their first copy rather than duplicating the same runs.
    first = {}
    for i,(end,*runs) in enumerate(rows):
        key = tuple(runs)
        if key in first:
            rows[i] = [end,first[key]]
        else:
            first[key] = end-1
    image = bpy.data.images.new('Z06 trim',w,h,alpha=False)
    image.pixels.foreach_set(pixels)
    image.pack()
    mesh = obj.data
    uv = mesh.uv_layers.new()
    mat = mesh.materials[0]
    nodes = mat.node_tree.nodes
    texture = nodes.new('ShaderNodeTexImage')
    texture.image = image
    texture.location = (-340,330)
    shader = next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    mat.node_tree.links.new(texture.outputs['Color'],shader.inputs['Base Color'])

    # UV seams coincide with panel boundaries. Unmarked liner triangles
    # use a solid swatch, and the white origin is reserved for other trim
    # when this material is batched with traffic-car mirrors and vents.
    corners = []
    def patch(points,coords,mirror=True):
        table = {tuple(round(n,3) for n in pt):xy for pt,xy in zip(points,coords)}
        for i,tri in enumerate(faces):
            vertices = [(abs(x),y,z) for x,y,z in tri] if mirror else tri
            if all(p in table for p in vertices):
                corners.append([i,*[v for p in vertices for v in table[p]]])
    patch(grille+sill,[(round(24+x*208/465,3),34 if i<2 else 5)
                       for i,(x,y,z) in enumerate(grille+sill)])
    bottom = lip+[front[0]]
    # Project the machined slots across the bend without jumping at the seam.
    def uv_lip(x):
        # Leave room for the unmarked portion that turns into the wheel well.
        return 28+(min(x,700)+max(x-700,0)*.68)*.26
    for i in range(4):
        p = chin[i:i+2]+bottom[i:i+2]
        patch(p,[(round(uv_lip(x),3),60 if j<2 else 44) for j,(x,y,z) in enumerate(p)])
    edge = [trayRear]+diff
    patch(edge,[(round(24+x*208/780,3),round(68+(y-177)*56/208,3)) for x,y,z in edge])
    # Match the upper appliqué to the closed insert around the centre lamp.
    # Stay inside the dark swatch at grazing angles, even on lower mip levels.
    patch(spoiler,[(round(7+x/200,3),round(21+(y-903)/25,3)) for x,y,z in spoiler])
    # Map across the centre so the two joins follow the deflector creases.
    plate = [damTop,damBottom,front[0],damEnd]
    plate += list(map(flip,plate))
    patch(plate,[(4.5 if y>130 else 1.5,80.5+math.copysign(21 if abs(x)<700 else 42,x))
                 for x,y,z in plate],mirror=False)
    assert len({row[0] for row in corners})==len(corners)==36
    for loop in mesh.loops:
        uv.data[loop.index].uv = (8/w,70/h)
    for i,*coords in corners:
        for j,t in enumerate(mesh.polygons[i].loop_indices):
            uv.data[t].uv = (coords[2*j]/w,coords[2*j+1]/h)
    return dict(size=[w,h],plain=[8,70],colors=colors,rows=rows,faces=corners)

palette = {'glass':(0x34495b,.19,.52),'trim':(0x212832,.86,0),'grille':(0x0b1016,.78,0),
           'head':(0xffffff,.66,0),'tail':(0xe32032,.66,0),'mirror':(0x667785,.26,.50)}
body = bpy.data.collections.new('C6 Z06 | Body')
scene.collection.children.link(body)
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
    body.objects.link(obj)
    color,roughness,metallic = palette.get(name,(0x265d96,.56,.32))
    mesh.materials.append(finish(name,linear_rgb(color),roughness,metallic))
    if name=='trim':
        atlas = trim_map(obj,faces)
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
assert total<=500, total
assert len(glass_normals)==len(set(parts['glass']))
assert all(abs(Vector(n).length-1)<1e-5 for n in glass_normals.values())
print({k:len(v)//3 for k,v in parts.items()},total)

def profile(points):
    return json.dumps([[round(z/1000,6),round(y/1000,6)] for x,y,z in points],separators=(',',':'))
data = {'xyz':[v for p in coords for v in p],**parts}
lines = ['// 2006 Z06 · reference/blueprints/Chevrolet-Corvette-C6-Z06/docs/model.py · mm',
         'export const c6Mesh={']
for key,values in data.items():
    lines.append('  '+key+':[')
    for j in range(0,len(values),18):
        lines.append('    '+','.join(f'{v:g}' if int(v)==v else str(v) for v in values[j:j+18])+',')
    lines.append('  ],')
lines.append('  glassNormals:{')
for index,n in sorted(glass_normals.items()):
    lines.append(f'    {index}:'+json.dumps(n,separators=(',',':'))+',')
lines += ['  },','};','export const c6Roofline='+profile(outline)+';',
          'export const c6SideGlass='+profile(window)+';']
lines.append('export const c6Trim={')
for key,values in atlas.items():
    if key in ('faces','rows'):
        lines.append('  '+key+':[')
        lines.extend('    '+json.dumps(row,separators=(',',':'))+',' for row in values)
        lines.append('  ],')
    else:
        lines.append('  '+key+':'+json.dumps(values,separators=(',',':'))+',')
lines.append('};')
(out/'c6-mesh.mjs').write_text('\n'.join(lines)+'\n')
(out/'draft.json').write_text(json.dumps(groups))

# Wheels are optional inspection parts from wheels.mjs. The body export and
# its triangle count above are identical with or without them.
def triples(data):
    assert len(data)%3==0
    return zip(data[::3],data[1::3],data[2::3])

def wheel_mesh(axle,part,data):
    mesh = bpy.data.meshes.new(axle+' '+part)
    mesh.from_pydata([(x,-z,y) for x,y,z in triples(data['xyz'])],[],list(triples(data['indices'])))
    assert not mesh.validate()
    mesh.update()
    rgb = list(triples(data['colors']))
    assert len(rgb)==len(mesh.vertices)
    # The alloy's vertex colours include the lug hardware and spoke bevels.
    # Separate the rotor, hub and red caliper in solid viewport mode.
    if part=='rim':
        layer = mesh.color_attributes.new(name='Finish',type='FLOAT_COLOR',domain='POINT')
        for pixel,color in zip(layer.data,rgb):
            pixel.color = (*color,1)
        mat = finish(part,linear_rgb(0xd7dadd),data['roughness'],data['metalness'])
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
        tint = tree.nodes.new('ShaderNodeVertexColor')
        tint.layer_name = layer.name
        tint.location = (-340,300)
        tree.links.new(tint.outputs['Color'],shader.inputs['Base Color'])
        mesh.materials.append(mat)
    slots = {}
    for f in mesh.polygons:
        assert f.area>1e-9
        f.use_smooth = True
        if part=='rim':
            continue
        tint = rgb[f.vertices[0]]
        assert all(rgb[i]==tint for i in f.vertices)
        if tint not in slots:
            slots[tint] = len(slots)
            mat = finish(part+' '+str(slots[tint]),tint,data['roughness'],data['metalness'])
            mesh.materials.append(mat)
        f.material_index = slots[tint]
    mesh.normals_split_custom_set_from_vertices([(x,-z,y) for x,y,z in triples(data['normals'])])
    return mesh

def add_wheels(axles):
    assert len(axles)==2
    wheels = bpy.data.collections.new('C6 Z06 | Stock wheels')
    scene.collection.children.link(wheels)
    for axle,data in zip(['Front','Rear'],axles):
        x,y,z = data['centre']
        assert abs(abs(z)-1.3425)<1e-6 and z*(1 if axle=='Front' else -1)>0
        meshes = {part:wheel_mesh(axle,part,data[part]) for part in ('tyre','rim','brake')}
        assert abs(min(v.co.x for v in meshes['tyre'].vertices)+y)<1e-6
        for side,label in [(1,'Left'),(-1,'Right')]:
            corner = bpy.data.collections.new(axle+' '+label)
            wheels.children.link(corner)
            for part,mesh in meshes.items():
                obj = bpy.data.objects.new(corner.name+' '+part,mesh)
                obj.location = (side*x,-z,y)
                obj.rotation_euler[1] = side*q
                corner.objects.link(obj)

wheel_file = out/'c6-wheels.json'
if wheel_file.exists():
    add_wheels(json.loads(wheel_file.read_text()))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space = area.spaces.active
            space.shading.color_type = 'TEXTURE'
            view = space.region_3d
            view.view_rotation = Vector((4,-5,1.8)).to_track_quat('Z','Y')
            view.view_location = (0,0,.6)
            view.view_perspective = 'ORTHO'
            view.view_distance = 4.5
bpy.context.view_layer.update()
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'C6.blend'))
if wheel_file.exists():
    for obj in scene.objects:
        if obj.type=='MESH':
            obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/'C6.glb'),export_format='GLB',use_selection=True)
