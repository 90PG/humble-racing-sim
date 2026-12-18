"""F45 218i, pre-LCI five-door. Blender -b --python-exit-code 1 -P model.py -- <folder>

Measurements are (lateral, height above road, forward) in mm. The wheel centres
are 1335 mm ahead of and behind the origin. See the adjacent README for sources.
"""
import json
import math
import sys
import tempfile
from pathlib import Path

from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import bpy

folder = Path(__file__).resolve().parent.parent
out = (Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv
       else Path(tempfile.mkdtemp(prefix='f45-')))
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
refs = bpy.data.collections.new('F45 • orthographic reference')
scene.collection.children.link(refs)
# Pixel origin and px/m, no independent rescaling of the two axes.
q = math.pi/2
views = [
    ('front', 270.5, 417, 460/1.8, (q,0,0), (0,2.5,0)),
    ('rear', 288, 456, 460/1.8, (q,0,2*q), (0,-2.5,0)),
    ('side', 578.5, 417, 684/2.67, (q,0,q), (-1.2,0,0)),
    ('top', 14+2185*1114/4342, 263, 1114/4.342, (0,0,q), (0,0,-.04))
]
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

# Build both halves from identical edges. All dimensions refer to exterior
# surfaces, including the front and rear lights, which replace the sheet metal.
vertices, faces, materials = {}, [], []
def face(group, *points, sides=(1,-1)):
    for side in sides:
        ids = []
        for x,y,z in points:
            p = tuple(round(a,3) for a in (x*side,y,z))
            if not ids or vertices.get(p) != ids[-1]:
                ids.append(vertices.setdefault(p,len(vertices)))
        if ids[0] == ids[-1]:
            ids.pop()
        if len(ids) >= 3:
            assert len(set(ids)) == len(ids), points
            faces.append(ids)
            materials.append(group)

def fan(group, pole, *chain):
    for a,b in zip(chain,chain[1:]):
        face(group,pole,a,b)

def band(group, a, b):
    assert len(a)==len(b)
    for i in range(1,len(a)):
        fan(group,a[i-1],a[i],b[i],b[i-1])

def paint(*p):
    face('paint',*p)

# An end panel is a small number of planes, each of the form
# distance = intercept + slope*x + rake*(height-origin). Intersections
# provide exact common edges, including where a lens changes direction.
class End:
    def __init__(self,sign,origin,*planes):
        self.sign, self.origin, self.planes = sign,origin,planes

    def point(self,i,x,h):
        a,b,c = self.planes[i]
        return x,h,self.sign*(a+b*x+c*(h-self.origin))

    def joint(self,i,h):
        a,b,c = self.planes[i-1]
        u,v,w = self.planes[i]
        return self.point(i, (a-u+(c-w)*(h-self.origin))/(v-b), h)

    def side(self,h):
        a,b,c = self.planes[-1]
        z = self.sign*(a+b*flank(h,0)+c*(h-self.origin))/(1-self.sign*b*.0056)
        return flank(h,z),h,z

    def rim(self,base,inner,corner,edge):
        return [self.point(0,0,base),self.joint(1,inner),self.joint(2,corner),self.side(edge)]

# On the unbroken door plane, the front shoulder is the 900 mm half-width.
# Its height and station are the intersection of the belt and outer lamp bed.
front_z = (3379-1.904*900-1.197*(925-670))/(1-.05*1.197)
def flank(h,z):
    return 900+.032*(h-925+.05*front_z)+.0056*(z-front_z)

def shoulder(end):
    h = 923
    for _ in range(10):
        h = 925-.050*end.side(h)[2]
    return end.side(h)

def ridge(end,h):
    z = end.sign*1550
    for _ in range(12):
        x = flank(h,z)-1.36*(h-925+.05*z)
        point = end.point(2,x,h)
        z = point[2]
    return point

def lights(group, low, high, knee, bottom, top):
    # Every perimeter edge has an oppositely wound neighbour on its own plane.
    paint(low[0],low[1],high[1],high[0])
    paint(low[1],high[1],top[0][0],bottom[0][0])
    for i,(lo,hi) in enumerate(zip(bottom,top),1):
        face(group,*lo,*hi[::-1])
        paint(low[i],*lo,low[i+1])
        paint(high[i],*hi,high[i+1],*([knee] if i==2 else []))
    paint(low[-1],high[-1],top[-1][-1],bottom[-1][-1])

nose = End(1,670,(2170.36,-.137,-.12),(2381,-.663,-.285),(3379,-1.904,-1.197))
tail = End(-1,900,(2065,0,0),(2195,-.43,-.11),(3170.35,-1.75,-.72))
# Separate sweeps for the projecting chin, headlight bed and bonnet.
F = shoulder(nose)
noseLow = nose.rim(548,548,610,611)
noseHigh = nose.rim(726.201,732.495,842.841,F[1])
f0,f1,f2,f3 = noseHigh
a = nose.joint(2,655)
b = nose.joint(2,826)
tip = nose.point(2,799,860)
shoulderF = ridge(nose,929.641)
lights('head',noseLow,noseHigh,shoulderF,[
    [nose.point(1,437,625),a],
    [a,nose.point(2,844,716),tip]
],[
    [nose.point(1,437,701),nose.point(1,487,748),b],
    [b,nose.point(2,765,863),tip]
])

# The tailgate rolls down under the spoiler. The bumper continues past the
# bottom edge of the hatch, with its widest turn below the lamp corner.
R = shoulder(tail)
tailLow = tail.rim(607,607,712,724)
tailHigh = tail.rim(1107,1107,1118.079,R[1])
r0,r1,r2,r3 = tailHigh
a = tail.joint(2,851)
b = tail.joint(2,1047)
tip = tail.point(2,860,1004)
shoulderR = ridge(tail,1096)
lights('tail',tailLow,tailHigh,shoulderR,[
    [tail.point(1,382,866),tail.point(1,452,844),a],
    [a,tail.point(2,830,868),tip]
],[
    [tail.point(1,442,967),b],
    [b,tail.point(2,775,1079),tip]
])

def side_at(y,z):
    return flank(y,z),y,z

# The lower intakes follow the chin, not the steeper cut of the headlights.
chin = [*noseLow[:2],(760,518,1983),noseLow[3]]
bumper = [(0,510,-2157),(373,510,-2157),(609,516.684,-2095),
          (775,490,-1957),side_at(465,-1775.677)]

# Return the valances to a flat floor ahead of the back wheels, then ramp
# up behind them. The side-most corner also lies on the flank plane.
def valance(line,rake,slope):
    bottom = []
    for i,(x,h,z) in enumerate(line):
        y = (199-slope*(957+z-rake*h))/(1+slope*rake)
        end = z+rake*(y-h)
        if i==len(line)-1:
            a,b,c = map(Vector, [line[-2],bottom[-1],line[-1]])
            n = (b-a).cross(c-a)
            end = (n.dot(a)-flank(199-slope*957,0)*n.x-(199-slope*957)*n.y)/(
                   (.0056-slope*.032)*n.x-slope*n.y+n.z)
            y = 199-slope*(957+end)
            x = flank(y,end)
        bottom.append((x,y,end))
    band('paint',line,bottom)
    return bottom

toe = valance(chin,.074,0)
heel = valance(bumper,-.274,.086)
fan('paint',noseLow[2],*chin[1:])
band('paint',tailLow[:3],bumper[:3])
paint(tailLow[2],bumper[2],bumper[3])
paint(tailLow[2],bumper[3],bumper[4],tailLow[3])

# The arch openings are cut directly into the door plane. No add-on rims.
def arch(z,inner,span,end=199):
    heights = [199,459,663,735,663,459,end]
    sizes = [span,span-7,232,0,-232,-span+7,-span]
    lip = [side_at(h,z+dz) for h,dz in zip(heights,sizes)]
    a,b = (inner,199,z+span),(inner,end,z-span)
    u,v = (inner,735,z+span),(inner,735,z-span)
    fan('trim',u,a,*lip[:4],v)
    fan('trim',v,b,*lip[:2:-1])
    face('trim',a,b,v,u)
    return lip, [lip[0],a,b,lip[-1]]

frontArch,frontFloor = arch(1335,484,386)
rearArch,rearFloor = arch(-1335,640,378,199+.086*756)
paint(toe[-1],chin[-1],F,R,tailLow[-1],bumper[-1],heel[-1],
      *rearArch[::-1],*frontArch[::-1])
face('trim',*toe,*frontFloor,*rearFloor[:2],(0,199,-957))
face('trim',(0,199,-957),*rearFloor[1:],*heel[::-1])

# Outer pillar plane and the shoulder meet at the base of the greenhouse.
def pillar(z,h):
    return 811-.368*(h-965)+.004*z,h,z

def belt(z):
    h = (flank(0,z)+1.36*(925-.05*z)-pillar(z,0)[0])/(1.36-.032-.368)
    return pillar(z,round(h,3))

A,D = belt(1141.498),belt(-1556.115)
paint(shoulderF,F,R,shoulderR,D,A)

# Short, steep bonnet. The outer screen corners sit further back than the
# leading edge of the cowl. The screen bulges slightly through its centre.
cowl = [(0,1055.293,1285),(661.081,1044.432,1194.323)]
fold = (0,877.032,1896.531)
paint(f0,f1,f2,fold)
paint(fold,f2,shoulderF,cowl[1],cowl[0])
paint(A,shoulderF,cowl[1])
wind = [(0,1454.101,377.735),(574.043,1435.329,305.782)]
mid = (0,1278,812)
fan('glass',mid,*cowl,wind[1],wind[0])

# The lower edge of the hatch glass sits above, and forward of the tailgate brow.
def hatch_edge(x,z):
    return x,r0[1]+(r2[1]-r0[1])*(z-r0[2])/(r2[2]-r0[2]),z
back = [hatch_edge(0,-2043),hatch_edge(400,-1994),r2]
lintel = [(0,1411,-1705),(612.681,1386.633,-1606.647)]
paint(r1,r0,*back)
paint(r2,shoulderR,D)
fan('glass',(0,1274,-1886),*back,lintel[1],lintel[0])

rail = [A,pillar(1023.719,1087.404),pillar(245.271,1444.767),pillar(-87.883,1518.669),
        pillar(-924.266,1514.763),pillar(-1473.426,1461.596),D]
w = [pillar(z,y) for z,y in [(975,977),(930,1064),(362,1365),(6,1458),
     (-927,1458),(-1240,1377),(-1449,1245),(-1310,1134)]]
a0,a1,a2,a3,a4,a5,a6 = rail
face('frame',*rail[:4],w[3],w[2],w[1],w[0])
face('frame',a3,a4,a5,w[5],w[4],w[3])
face('frame',a5,D,w[7],w[6],w[5])
face('frame',D,A,w[0],w[7])
# Two internal control points per side, with no painted seam in the glass.
def crown(z,h,bow):
    return pillar(z,h)[0]+bow,h,z
p,t = crown(133,1210,17),crown(-710,1270,17)
fan('glass',p,t,w[4],w[3],w[2],w[1],w[0],t)
fan('glass',t,*w[4:],w[0])
fan('frame',cowl[-1],A,a1,a2,wind[-1])
fan('frame',back[-1],D,a5,lintel[-1])

# The lip and its underside are part of the closed roof and share their
# leading edge with the backlight. No separate floating accessory.
peak = [(0,1555,-87.883),(0,1550.979,-924.266)]
lip = [(0,1464.813,-1832.034),(460.061,1444.387,-1757.083)]
fan('roof',wind[0],wind[1],a2,a3,peak[0])
band('roof',peak,[a3,a4])
fan('roof',peak[1],a4,a5,lip[1],lip[0])
face('frame',a5,lip[1],lintel[1])
band('trim',lip,lintel)

# Wing mirrors taper onto the painted window sill. Each has one mirror plane.
mirror = [(x,h,553-.74*(x-800)) for x,h in [(834,1024),(1008,1031),(1016,1121),(858,1158)]]
cap = (929,1101,591)
foot = (800,975,565)
face('mirror',*mirror)
fan('housing',cap,*mirror[1:])
fan('trim',foot,cap,mirror[3],mirror[0],mirror[1],cap)

# Shallow appliqués follow the planes under them. Keep their geometry
# separate from the continuous shell for topology checks and shadow casting.
def inset(at,outline,material='grille',sign=1):
    face(material,*[(x,y,z+sign*4) for x,y,z in (at(x,y) for x,y in outline)])

inset(lambda x,h:nose.point(0,x,h),
      [(18,586),(54,552),(331,563),(380,696),(331,718),(18,717)])
def air(x,y):
    for a,b in zip(chin,chin[1:]):
        if x <= b[0]:
            h = a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
            return x,y,a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0])+.074*(y-h)
    raise ValueError(x)
inset(air,[(0,279),(426,279),(323,418),(0,418)])
inset(air,[(454,404),(555,303),(751,319),(748,458)])
face('accent',(-232,806,-2069),(232,806,-2069),(265,936,-2069),(-265,936,-2069),sides=(1,))

# Generate an editable, metre-scale Blender mesh. Export the triangulated
# BMesh rather than tessellating a second version in the game.
colors = dict(paint='849eaa',frame='849eaa',roof='849eaa',glass='34495b',trim='212832',
              head='ffffff',tail='e32032',mirror='667785',housing='849eaa',grille='0b1016',accent='212832')
mesh = bpy.data.meshes.new('F45 shell')
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in vertices],[],faces)
for tag,col in colors.items():
    mat = bpy.data.materials.new(tag)
    mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mesh.materials.append(mat)
for poly,group in zip(mesh.polygons,materials):
    poly.material_index = mesh.materials.find(group)
    poly.use_smooth = group=='glass'
bm = bmesh.new()
bm.from_mesh(mesh)
def kind(f):
    return mesh.materials[f.material_index].name
def surface(f):
    return kind(f) not in ('accent','grille')
def game(v):
    return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))

bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if surface(f)])
bm.normal_update()
# Remove only vertices on straight edges through the centre plane.
joins = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
         and len(e.link_faces)==2 and kind(e.link_faces[0])==kind(e.link_faces[1])
         and e.calc_face_angle()<1e-4]
bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
unused = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
          and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
bmesh.ops.dissolve_verts(bm,verts=unused)
bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='EAR_CLIP')
bm.normal_update()
triangles = {}
for f in bm.faces:
    group = kind(f)
    if not surface(f) and f.normal.y*f.calc_center_median().y<0:
        f.normal_flip()
    tri = [game(v) for v in f.verts]
    triangles.setdefault(group,[]).append(tri)
    assert f.calc_area()>1e-7, ('degenerate face',group,tri)
    if group in ('head','tail','mirror'):
        assert f.normal.y*(-1 if group=='head' else 1)>0, ('inverted',group,tri)
    if group=='roof':
        assert f.normal.z>.8, ('folded roof',tri)
for e in bm.edges:
    if any(surface(f) for f in e.link_faces):
        assert e.is_manifold and e.is_contiguous, ('open seam', [game(v) for v in e.verts])

# Only the two mirror feet enter the frame. Check triangles without a shared
# vertex, so the intentional common edges on the shell don't count as clashes.
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
contacts = set()
for i,j in tree.overlap(tree):
    if i>=j:
        continue
    f,g = bm.faces[i],bm.faces[j]
    if set(f.verts).isdisjoint(g.verts):
        assert {kind(f),kind(g)}=={'trim','frame'}, ('intersection',kind(f),kind(g))
        base = f if kind(f)=='trim' else g
        assert any(tuple(map(abs,game(v)))==foot for v in base.verts), ('unexpected overlap',i,j)
        contacts.add(base.calc_center_median().x>0)
assert len(contacts)==2, 'detached mirror'
print('triangles',len(bm.faces),{k:len(v) for k,v in triangles.items()})
bm.to_mesh(mesh)
bm.free()
obj = bpy.data.objects.new('218i Active Tourer • F45',mesh)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0,0,.77)
        view.region_3d.view_distance = 6
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'F45.blend'))
(out/'draft.json').write_text(json.dumps(triangles))

# All material groups share the same coordinates. Preserve winding and the
# glass vertex indices for normal interpolation within individual panes.
def js_array(values,stride):
    def number(v):
        return str(int(v)) if v==int(v) else str(v)
    rows = [','.join(map(number,values[i:i+stride])) for i in range(0,len(values),stride)]
    return '[\n    '+',\n    '.join(rows)+'\n  ]'

coords,groups = {},{}
for tag,tris in triangles.items():
    groups[tag] = [coords.setdefault(p,len(coords)) for tri in tris for p in tri]
header = """// Blender 生成。取点与导出脚本见 reference/blueprints/BMW-F45-218i/docs/model.py。
// 游戏局部坐标，单位 mm。轴心位于 Z = ±1335，静态抬升为零。
export const f45Mesh={
  xyz:"""
lines = [header+js_array([v for p in coords for v in p],15)]
for tag,indices in groups.items():
    lines.append('  '+tag+':'+js_array(indices,24))
(out/'f45-mesh.mjs').write_text(',\n'.join(lines)+'\n};\n')
print('F45 output',out)
