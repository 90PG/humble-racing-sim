"""BMW G80 Competition, four-door pre-LCI. Run with Blender -b -P <this file> -- <output folder>.
Input dimensions in mm from the road, between axles. Blender X/-Y/Z = game X/Z/Y.
"""
import json
import math
import sys
import tempfile
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parent.parent
out = Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv else Path(tempfile.mkdtemp(prefix='g80-mesh-'))
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
# Image-space origin, px/metre, plane through the axle midpoint.
views = dict(front=(591,847,1024/1.903), rear=(595,847,1026/1.903),
             side=(1287,814,1552/2.857), top=(26+2.2885*2606/4.794,587,2606/4.794))
refs = bpy.data.collections.new('Dimensions • orthographic')
scene.collection.children.link(refs)
pi = math.pi
for view, rot, offset in [('front',(pi/2,0,0),(0,2.8,0)),('rear',(pi/2,0,pi),(0,-2.8,0)),
                          ('side',(pi/2,0,pi/2),(-1.2,0,0)),('top',(0,0,pi/2),(0,0,-.08))]:
    pic = bpy.data.images.load(str((folder/(view+'.png')).resolve()))
    ob = bpy.data.objects.new(view, None)
    refs.objects.link(ob)
    ob.empty_display_type = 'IMAGE'
    ob.data = pic
    ob.rotation_euler = rot
    ob.location = offset
    x,y,scale = views[view]
    w,h = pic.size
    ob.empty_display_size = max(w,h)/scale
    ob.empty_image_offset = (-x/w, y/h-1)
    ob.empty_image_depth = 'BACK'
    ob.show_empty_image_perspective = False
    ob.show_empty_image_only_axis_aligned = True
    ob.empty_image_side = 'FRONT'
    ob.color[3] = .66
    ob.hide_render = True

coords, indexes, polys, tags = [], {}, [], []
def index(point):
    p = tuple(round(c,3) for c in point)
    if p not in indexes:
        indexes[p] = len(coords)
        coords.append(p)
    return indexes[p]
def face(material, *points):
    ring = []
    for p in points:
        if not ring or p != ring[-1]: ring.append(p)
    if ring[0] == ring[-1]: ring.pop()
    if len(ring) < 3: return
    assert len(set(ring)) == len(ring), ring
    for sid in [1,-1]:
        polys.append([index((sid*x,y,z)) for x,y,z in ring])
        tags.append(material)
def fan(material, pivot, *line):
    for a,b in zip(line,line[1:]):
        face(material,pivot,a,b)
def strip(material, row1, row2):
    assert len(row1) == len(row2)
    for a,b,c,d in zip(row1,row1[1:],row2,row2[1:]):
        fan(material,a,b,d,c)
def skin(*p):
    face('paint',*p)
def black(*p):
    face('trim',*p)


# Shared plan breaks. Each end is built from a few planes. Lens contours cut into
# the panels, with matching edges through every depth break.
def point(xs, depths, station):
    def at(x,y):
        for k in range(1,len(xs)):
            if x<=xs[k]:
                d = depths[k-1]+(depths[k]-depths[k-1])*(x-xs[k-1])/(xs[k]-xs[k-1])
                return (x,y,round(station(y)-d,3))
        raise ValueError(x)
    return at

def row(at,xs,heights):
    return [at(x,h) for x,h in zip(xs,heights)]
def surround(mat,low,high,segments):
    # Segments at each break give a pair of upper and lower contour polylines.
    # At the innermost and outermost stations, the paint closes around the lamp.
    for j,(bottom,top) in enumerate(segments):
        k=j+1
        face(mat,*bottom,*reversed(top))
        face('paint',low[k],*bottom,low[k+1])
        face('paint',high[k],*top,high[k+1])
        if j==0:
            if mat=='head':
                skin(high[k],top[0],bottom[0],low[k])
            else:
                skin(low[k],high[k],top[0],bottom[0])
        if j==len(segments)-1:
            skin(low[k+1],high[k+1],top[-1],bottom[-1])
    skin(low[0],low[1],high[1],high[0])

flank=918
fx=[0,302,650,850,flank]
fz=[0,0,127,285,429]
def nose_z(h):
    return 2288.5-.476*max(0,h-535)-.065*max(0,535-h)
nose=point(fx,fz,nose_z)
toe=row(nose,fx,[174]*5)
belt=row(nose,fx,[535]*5)
brow=row(nose,fx,[763,763,788,810,845])
strip('paint',toe,belt)
a,b,c,d,e=[nose(x,y) for x,y in [(404,659),(485,607),(650,616),(850,639),(914,735)]]
h,i,j=[nose(x,y) for x,y in [(417,684),(650,744),(850,774)]]
surround('head',belt,brow,[([a,b,c],[h,i]),([c,d],[i,j]),([d,e],[j,e])])

# Broad, pitched centre section. The two shoulders merge into the cowl.
cowl=[(0,988,929),(443,992.631,879),(668.265, 980.961, 725.555)]
af=(802.165, 935.864, 674)
ridge=[(0,924,1620),(397,924,1620)]
skin(brow[0],brow[1],ridge[1],ridge[0])
fan('paint',ridge[1],ridge[0],cowl[0],cowl[1],cowl[2],brow[4],brow[3],brow[2],brow[1])
skin(brow[4],af,cowl[2])


# Separate bumper and boot surfaces. Match their break heights to the lower lamp edge.
rx=[0,260,598,795,flank]
rz=[0,0,-55,-205,-556]
def tail_z(h):
    return -2505.5+.58*max(0,h-535)+.28*max(0,535-h)
def boot_z(h):
    return tail_z(755)-.11*(h-755)
rear=point(rx,rz,tail_z)
boot=point(rx,rz,boot_z)
heel=row(rear,rx,[204]*5)
bumper=row(rear,rx,[535]*5)
ledge=row(rear,rx,[755]*5)
lid=row(boot,rx,[1054,1054,1034,982,934])
strip('paint',heel,bumper)
strip('paint',bumper,ledge)
ta,tb,tc,td,te,tf,th=[boot(x,y) for x,y in [(295,905),(348,808),(598,799),(747,799),(792,884),(777,946),(598,927)]]
surround('tail',ledge,lid,[([tb,tc],[ta,th]),([tc,td,te],[th,tf,te])])
skin(ledge[3],ledge[4],lid[4],lid[3])
upper0=(0,1065,-1950)
upper1=(555.316, 1067.333, -1839.633)
cr=(754.266, 1020.392, -1630)
fan('paint',upper1,upper0,lid[0],lid[1],lid[2],lid[3],cr)
skin(cr,lid[3],lid[4])


# Flare the two arches off a flat door skin. The inset liner forms the floor edge.
def wheel_arch(z,span,sill,inside,width,top):
    profile=[(1,474),(.77,649),(.33,top),(-.33,top),(-.77,649),(-1,474)]
    lip=[(width if abs(s)<1 else flank,h,z+s*span) for s,h in profile]
    edge=[(flank,round(338+(h-338)*1.092,3),round(z+s*span*1.092,3)) for s,h in profile[1:-1]]
    lip.insert(0,(flank,sill,z+span))
    lip.append((flank,sill,z-span))
    skin(lip[1],lip[2],edge[0])
    strip('paint',lip[2:6],edge)
    skin(lip[-2],lip[-3],edge[-1])
    f=(inside,sill,z+span)
    r=(inside,sill,z-span)
    u=(inside,top,z+span)
    v=(inside,top,z-span)
    fan('trim',u,f,*lip[:4],v)
    fan('trim',v,r,*lip[7:2:-1])
    black(u,f,r,v)
    return [lip[0],lip[1],*edge,lip[-2],lip[-1]], [lip[0],f,r,lip[-1]]
F,frontFloor=wheel_arch(1428.5,381,159,470,943,735)
R,rearFloor=wheel_arch(-1428.5,367,159,632,951.5,735)
skin(toe[-1],belt[-1],brow[-1],lid[-1],ledge[-1],bumper[-1],heel[-1],*R[::-1],*F[::-1])
skin(af,brow[-1],lid[-1],cr)
black(*toe,*frontFloor,*rearFloor,*heel[::-1])


# One side pane per flank. Each pillar and the adjoining roof facet share a straight edge.
def pillar(z,h):
    return (round(795-.444*(h-952)+.0045*(z-674),3),h,z)
roofEdge=[af,pillar(107.177,1340.08),pillar(-251,1433),pillar(-938,1417),pillar(-1173.702,1372.119),cr]
window=[pillar(z,h) for z,h in [(565,969),(70,1276),(-236,1356),(-901,1354),
            (-1254,1278),(-1475,1138),(-1390,1036)]]
a0,a1,a2,a3,a4,a5 = roofEdge
w0,w1,w2,w3,w4,w5,w6 = window
strip('frame',roofEdge[:5],window[:5])
fan('frame',a4,w4,w5,cr)
face('frame',cr,w5,w6)
fan('frame',af,cr,w6,w0)
face('glass',*window)
frontTop=(0, 1352.187, 219)
frontSide=(582.394, 1326.654, 170.262)
rearTop=(0, 1361.043, -1310)
rearSide=(562.009, 1356.294, -1262.594)
fan('glass',frontTop,*cowl,frontSide)
skin(a1,frontSide,cowl[-1],af)
fan('glass',rearTop,upper0,upper1,rearSide)
skin(a4,rearSide,upper1,cr)
fan('roof',frontTop,frontSide,a1,a2,(0,1433,-251))
strip('roof',[(0,v[1],v[2]) for v in (a2,a3)],[a2,a3])
fan('roof',rearTop,rearSide,a4,a3,(0,1417,-938))

# Each mirror has a single planar reflective face and a tapered shell.
back=[(767,961,520),(1011,993,398),(1034,1096,386.5),(847,1111,480)]
tip=(932,1055,563)
face('mirror',*back)
fan('trim',tip,*back,back[0])


# Trim follows the plane of its supporting panel, separated by 4 mm.
first_trim = len(polys)
def inset(at,polygon,mat='grille',sign=1,offset=4):
    points = [(x,y,z+sign*offset) for x,y,z in (at(x,y) for x,y in polygon)]
    face(mat,*points)
inset(nose,[(19,535),(302,535),(302,704),(65,711),(19,645)])
inset(nose,[(302,535),(362,535),(302,704)])
inset(nose,[(19,535),(19,246),(244,246),(302,343),(302,535)])
inset(nose,[(302,343),(362,535),(302,535)])
inset(nose,[(270,235),(302,288),(302,235)])
inset(nose,[(302,235),(567,235),(650,298),(606,416),(369,416),(302,288)])
inset(nose,[(846,216),(846,495),(813,238)])
inset(boot,[(0,768),(218,768),(218,874),(0,874)],'trim',-1)
inset(rear,[(0,204),(260,204),(260,464),(0,464)],'trim',-1)
inset(rear,[(260,204),(598,204),(598,464),(260,464)],'trim',-1)
inset(rear,[(598,204),(795,204),(795,320),(598,464)],'trim',-1)
inset(rear,[(795,204),(918,204),(918,278),(795,320)],'trim',-1)
for x in (312,427):
    inset(rear,[(x+49*math.cos(n*pi/3),321+49*math.sin(n*pi/3)) for n in range(6)],'grille',-1,10)
face('trim',(921,782,920),(921,786,820),(921,594,957))

# Blender builds the connected closed model. Recalculate winding after mirroring.
colors = dict(paint='2f6b4f',frame='2f6b4f',trim='212832',glass='34495b',roof='22262b',
              head='ffffff',tail='df2130',grille='0b1016',mirror='667785')
mesh = bpy.data.meshes.new('G80 • sedan')
mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in coords],[],polys)
obj = bpy.data.objects.new('G80 Competition',mesh)
scene.collection.objects.link(obj)
for key,c in colors.items():
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = [pow(int(c[i:i+2],16)/255,2.2) for i in (0,2,4)]+[1]
    mesh.materials.append(mat)
for polygon,key in zip(mesh.polygons,tags):
    polygon.material_index = list(colors).index(key)
    polygon.use_smooth = key == 'glass'
meta=mesh.attributes.new('overlay', 'INT','FACE')
for poly in mesh.polygons:
    meta.data[poly.index].value = int(poly.index>=first_trim)
bm = bmesh.new()
bm.from_mesh(mesh)
# Remove the centre seam only where mirrored panels are coplanar.
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.normal_update()
def centre(v):
    return abs(v.co.x)<1.e-6
joins = [e for e in bm.edges if all(centre(v) for v in e.verts) and len(e.link_faces)==2
         and e.link_faces[0].material_index == e.link_faces[1].material_index and e.calc_face_angle()<1.e-4]
bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
spare = [v for v in bm.verts if centre(v) and len(v.link_edges)==2 and
         sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges), Vector()).length<1.e-5]
bmesh.ops.dissolve_verts(bm,verts=spare)
bm.verts.index_update()
coords = [tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y)) for v in bm.verts]
bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='FIXED', ngon_method='EAR_CLIP')
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.normal_update()
for f in bm.faces:
    p=f.calc_center_median()
    if not f[bm.faces.layers.int['overlay']]:
        continue
    n=f.normal
    if (p.y < -1.7 and n.y>0) or (p.y>1.7 and n.y<0) or (abs(p.y)<1 and p.x*n.x<0):
        f.normal_flip()
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()
triangles = {}
for f in bm.faces:
    group = list(colors)[f.material_index]
    if f[bm.faces.layers.int['overlay']] and group=='trim':
        group='accent'
    assert f.calc_area() > 1e-7, ('degenerate',group)
    if group == 'roof':
        assert f.normal.z > .8, ('folded roof', f.index)
    pts = [coords[v.index] for v in f.verts]
    triangles.setdefault(group,[]).append(pts)
bad = [e for e in bm.edges if any(not f[bm.faces.layers.int['overlay']] for f in e.link_faces) and (not e.is_manifold or not e.is_contiguous)]
assert not bad, ('unpaired edge',len(bad))
print('triangles', len(bm.faces), {k:len(v) for k,v in triangles.items()})
bm.to_mesh(mesh)
bm.free()
# Keep frame indices separate for the hood camera, but use the same paint in Blender.
frame_index = mesh.materials.find('frame')
for polygon in mesh.polygons:
    if polygon.material_index == frame_index:
        polygon.material_index = mesh.materials.find('paint')
mesh.materials.pop(index=frame_index)
bpy.context.view_layer.objects.active = obj
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'MATERIAL'
        view.overlay.show_floor = False
        view.region_3d.view_location = (0, .11, .72)
        view.region_3d.view_distance = 7
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'G80.blend'))
(out/'draft.json').write_text(json.dumps(triangles))


# Share one coordinate table across all material groups, including both sides of the centre line.
# Recompute face normals from each triangle after expansion to avoid averaging across hard edges.
def js_array(values, stride):
    def number(v):
        return str(int(v)) if v == int(v) else str(v)
    return '[\n    '+',\n    '.join(','.join(number(v) for v in values[i:i+stride])
                                      for i in range(0,len(values),stride))+'\n  ]'
vertices = {}
groups = {}
for tag,faces in triangles.items():
    for face_points in faces:
        for p in face_points:
            groups.setdefault(tag,[]).append(vertices.setdefault(p,len(vertices)))
data = [v for x,y,z in vertices for v in (x,y-10,z)]
header = """// Blender 生成。取点与导出脚本见 reference/blueprints/BMW-G80-M3/docs/model.py。
// 按游戏局部坐标排列，单位 mm。静态抬升 10 mm 由整车组装时添加。
export const g80Mesh={
  xyz:"""
lines = [header+js_array(data,15)]
for tag,indices in groups.items():
    lines.append('  '+tag+':'+js_array(indices,24))
(out/'g80-mesh.mjs').write_text(',\n'.join(lines)+'\n};\n')
print('G80 output',out)
