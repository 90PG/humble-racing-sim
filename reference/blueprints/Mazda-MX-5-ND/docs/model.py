"""Open Mazda MX-5 ND. Run via tools/blender-bg.py with -- <export directory>.
All control points use game axes in millimetres. Only the windscreen is smooth.
"""
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent))
from blender_shell import Skin, End, scene_for, plane_height

views = dict(front=(291.5,364,468/1.735), rear=(287.5,371,468/1.735),
             side=(560.5,389,623/2.310),
             top=(42.376+1910*1719.236/3915,449.096,1719.236/3.915))
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()/'nd'
out.mkdir(parents=True,exist_ok=True)


def build(facelift):
    """Draw the sheet metal once, with separate bumper inserts for MY24."""
    skin = Skin()
    face, paint, fan = skin.face, skin.paint, skin.fan

    def strip(tag, a, b, loop=False):
        assert len(a)==len(b)
        for i in range(0 if loop else 1, len(a)):
            face(tag,a[i-1],a[i],b[i],b[i-1])

    def reflect(p):
        return -p[0],p[1],p[2]

    def full(tag, *p):
        face(tag,*p,full=True)

    # Above the bumper crease each lamp is a cutout, sharing all its edge
    # vertices and the rake of its painted surround. Coordinates are measured
    # on front/rear elevations, then constrained by the two plan views.
    def head(x,h):
        return x,h,1780-.64*(x-400)-1.334*(h-575)

    def tail_centre(x,h):
        return -1926+.53*(x-350)+.58*(h-700)

    def tail(x,h):
        # The circular inner section faces aft. The uninterrupted red tip
        # wraps around the shoulder starting at the edge of that roundel.
        return x,h,tail_centre(x,h)+.59*max(0,x-497)

    def cutout(tag, point, border, outline, joins):
        ring = [point(*p) if len(p)==2 else p for p in border]
        pane = [point(*p) for p in outline]
        if tag=='tail':
            face(tag,*pane[:4],*pane[6:])
            face(tag,*pane[3:7])
        else:
            face(tag,*pane)
        for i,(a,b) in enumerate(zip(joins,joins[1:]+[len(pane)])):
            fan('paint',ring[i],*pane[a:b],pane[b%len(pane)],ring[(i+1)%len(ring)])
        return ring

    h0,h1,h2,h3,h4 = cutout('head',head,
        [(432,500),(692,500),(791,645),(609,701),(338,615)],
        [(395,570),(548,549),(654,547),(714,572),
         (751,639),(622,653),(502,620)], [0,2,4,5,6])
    t0,t1,t2,t3,t4 = cutout('tail',tail,
        [(327,660),(595,589,tail_centre(595,589)),(750,666),(642,794),(377,820)],
        [(359,703),(383,656),(444,645),(497,677),
         (618,683),(681,720),(497,757),(431,786),
         (371,758)], [0,2,3,5,6])

    # Both bumper corners are independent of the lens sweep. The shoulders
    # below the nose lean back to the splitter, the rear pinches above the
    # centre diffuser. All vertices in each strip lie on the same plane.
    front = End(1,500,[(0,1910),(138,1910),(432,h0[2]),(692,h1[2]),(798,1560)],[.132]*4)
    # The outer corners of the bumper project beyond the inset lamp
    # surrounds. Use two separate folds between the roundel and wheel.
    rake = .127
    rear = End(-1,589,[(0,2005-(618-589)*rake),(225,1994.8-(602-589)*rake),(428,-tail_centre(428,589)),
                       (595,-t1[2]),(695,1715),(802,1572)],[rake]*5)
    def row(end,xs,h):
        return [end.point(max(0,i-1),x,h) for i,x in enumerate(xs)]
    nose = row(front,[0,138,432,692,798],500)
    chin = row(front,[0,138,432,692,798],173)
    back = row(rear,[0,225,428,595,695,802],589)
    back[:2] = [rear.point(0,0,618),rear.point(0,225,602)]
    base = [rear.point(max(0,i-1),x,h) for i,((x,_,_),h) in
            enumerate(zip(back,[301,301,298,229,205,197],strict=True))]
    # Continuous central facets on the nose. Spend the saved vertices on
    # the rear bumper taper under the lamps instead of the grille centre.
    full('paint',reflect(chin[1]),chin[1],nose[1],reflect(nose[1]))
    strip('paint',chin[1:],nose[1:])
    strip('paint',base,back)
    def panel(tag,end,index,points):
        def vertex(x,y):
            return x,y,end.point(index,x,y)[2]+end.sign*3
        full(tag,*(vertex(x,y) for x,y in points))
    panel('grille',front,0,[(-138,246),(138,246),(138,476),(-138,476)])
    front.insert(skin,'grille',[(138,246),(342,279),(432,412),(423,459),(138,476)],3)
    # DRL switches from the lower fascia to the main lamp for ND3. Retain
    # the dark recess without adding a second light or drawing a lamp core.
    slot = [(598,385),(687,344),(690,300)] if facelift else [
        (565,388),(646,374),(691,292),(639,315)]
    front.insert(skin,'grille',slot,3)
    if facelift:
        # Small, one-sided radar cover. Stay on one facet of the grille.
        full('accent',*(front.point(1,x,y)[:2]+(front.point(1,x,y)[2]+7,)
                        for x,y in [(252,324),(349,324),(349,405),(252,405)]))
    full('accent',*((x,y,rear.point(0,0,y)[2]-3)
                    for x,y in [(-172,319),(172,319),(172,478),(-172,478)]))
    rear.insert(skin,'grille',[(598,385),(688,299),(650,266)],3)

    # Nose and boot creases. Folds change direction at the tip of the
    # headlamp, just inside the rear roundel, and at the deck shutline.
    lip = (0,650,1760)
    full('paint',reflect(nose[1]),nose[1],lip)
    fan('paint',lip,nose[1],h0,h4)
    lid = (0,857,-1860)
    fan('paint',t0,t4,lid,back[0],back[1],back[2],t1)
    paint(t1,back[4],t2)

    # Apertures clear both turned 17-inch tyres under 40 mm compression.
    # A short crown supports the shoulder in side view. The flat side of
    # each arch narrows in towards the sill, with a separate rocker plane.
    def wheel(sign):
        def arch(x,h,d):
            return (x,h,sign*(1155+d))
        foot = 173 if sign==1 else 205
        edge = [arch(*p) for p in [
            (797,151,-360),(826,367,-360),(852,574,-286),
            (867.5,679,-118),(867.5,679,118),(852,574,286),
            (829,367,360),(806,foot,360)]]
        # The inner face lies inboard of the tyre at full lock. A wider
        # rectangular crown keeps the walls clear of the steering envelope.
        inner = [arch(409,h,d) for h,d in [(151,-360),(737,-360),(616 if sign==1 else 690,360),(foot,360)]]
        face('trim',*inner)
        # The front hood slopes down. Start the crown at the higher
        # rear corner or the diagonal would dip into a turned tyre.
        crown = 4 if sign==1 else 3
        fan('trim',inner[1],inner[0],*edge[:crown+1],inner[2])
        fan('trim',inner[2],*edge[crown:],inner[3])
        return edge,inner

    f,fw = wheel(1)
    r,rw = wheel(-1)
    # End caps close around the lip, avoiding a separate bumper box.
    def end_side(bottom, upper, edge, outer, tip):
        fan('paint',upper,bottom,edge[7],edge[6],edge[5],tip,outer)
    end_side(chin[4],nose[4],f,h1,h2)
    end_side(base[5],back[5],r,back[4],t2)

    # Hood centre is lower than the flanks. The long shoulder facet over
    # each axle runs past the top of the opening without a diagonal seam.
    fc = (707,831,1196)
    fr = (806,771,1170)
    mid = (0,790,1385)
    cowl = [(0,850.95,510.9108),(410.4324,843.2238,459.7411),(681.4885,826.0585,287.4065)]
    groove = (534,plane_height(mid,cowl[0],cowl[1],534,1250),1250)
    cap = (720,864,656)
    fan('paint',h4,h3,groove,mid,lip)
    paint(h3,fc,groove)
    paint(h3,h2,fc)
    paint(h2,fr,fc)
    fan('paint',fr,h2,f[5],f[4],f[3])
    paint(mid,groove,cowl[1],cowl[0])
    fan('paint',groove,fc,cap,cowl[2],cowl[1])

    # Door sill, undercut below the waist and the rise towards the deck.
    d0,d1,d2 = (837,699,545),(864,697,-460),(858.5,769,-810)
    a,b,c = (733.0967,827.7356,269.5592),(734,828,-550),(713.7159,862,-803)
    fan('paint',cap,fc,fr,d0,a,cowl[2])
    fan('paint',d0,fr,f[3],f[2],f[1])
    paint(a,d0,d1)
    paint(a,d1,b)
    paint(b,d1,d2)
    paint(b,d2,c)
    sill0,sill1 = (834,271,720),(846.95,313,-711)
    fan('paint',sill0,f[0],f[1],d0,d1,sill1)
    fan('paint',sill1,d1,d2,r[1],r[0])
    paint(sill0,sill1,r[0],f[0])

    # The hood of the folded top drops between the two fenders. Leave a
    # broad, planar mounting patch for both optional wings.
    haunch = (653,918,-1150)
    belt = (858.5,769,-1450)
    root_belt = d2
    hip = (679.4659,884,-1450)
    boot = (0,927,-1372)
    corner = (499,855,-1668)
    centre = (0,942,-1073)
    fan('paint',haunch,c,d2,belt,hip)
    fan('paint',belt,t2,r[5],r[4],root_belt)
    fan('paint',root_belt,r[4],r[3],r[2],r[1])
    fan('paint',t3,t2,belt,hip,corner,t4)
    fan('paint',corner,hip,boot,lid,t4)
    paint(hip,haunch,boot)
    paint(centre,boot,haunch)
    # Flat belly, with separate closing panels in front of and behind the
    # wheel wells. The central strip does not rise into the tyre envelope.
    for edge,inner,end in ((f,fw,chin),(r,rw,base)):
        fan('trim',inner[3],edge[7],*reversed(end if edge is r else end[1:]))
        if edge is r:
            full('trim',end[0],inner[3],reflect(inner[3]))
        else:
            full('trim',reflect(end[1]),end[1],inner[3],reflect(inner[3]))
        full('trim',reflect(inner[0]),inner[0],inner[3],reflect(inner[3]))
    full('trim',f[0],r[0],rw[0],reflect(rw[0]),reflect(r[0]),reflect(f[0]),reflect(fw[0]),fw[0])

    # Close the tub against the hood, drop the door trims into the open
    # footwell, and keep the shelf over the fuel tank behind the roll hoops.
    dash = (606,798,142)
    shelf = (584,870,-773)
    floor_f, floor_r = (572,347,116),(572,347,-792)
    fan('trim',shelf,c,haunch,centre)
    full('trim',reflect(shelf),shelf,centre)
    fan('trim',b,a,dash,floor_f,floor_r,shelf,c)
    for u,v in ((dash,floor_f),(floor_f,floor_r),(floor_r,shelf)):
        full('trim',u,v,reflect(v),reflect(u))

    # Bucket back, integral headrest and open trapezoidal roll hoop. Two
    # distinct silhouettes in profile. Their feet enter the dark tub.
    def chair(z,h,w,depth):
        return [(300-w,h,z),(300+w,h,z),(300+w,h,z-depth),(300-w,h,z-depth)]
    low = chair(-532,342,239,121)
    rest = chair(-732,1127,95,69)
    strip('seat',low,rest,True)
    face('seat',*rest)

    def hoop(x,h,w):
        z = -836 - .19*(h-842)
        drop = 53 if h>1000 else 0
        return [(x,h,z-72),(x,h,z),(x+w,h-drop,z+.19*drop)]
    bars = [hoop(149,840,58),hoop(202,1128,43),hoop(433,1128,-43),hoop(493,840,-58)]
    for a1,a2 in zip(bars,bars[1:]):
        strip('bar',a1,a2)

    # The single transparent pane has a curved centre and two flat angular
    # pillars. Sweep the header at both edges to match the plan and profile.
    bot = [(0,858.9489,492.9469),(396.892,850.3333,446.0353),(655.2976,835.4852,276.3323)]
    top = [(0,1185.9306,-80.3753),(413.5889,1165.2065,-100.301),(520.2443,1134.7463,-127.3964)]
    outer = [(0,1230,-122.8676),(433.3904,1205.466,-141.0304),(572.6918,1153.6891,-167.0947),a]
    inner = [*top,bot[2]]
    trailing = [(0,1203.0934,-186.854),(439.1687,1179.9756,-201.1132),(563.9285,1139.1242,-210.5028),(708.3928,839.1265,178.8699)]
    strip('frame',cowl,bot)
    strip('frame',outer,inner)
    strip('frame',outer,trailing)
    strip('frame',trailing,inner)
    face('frame',a,bot[2],cowl[2])
    fan('trim',dash,a,trailing[-1],bot[2],bot[1],bot[0])
    full('trim',reflect(dash),dash,bot[0])
    strip('glass',bot,top)

    # Black mirrors at 1918 mm total width. The inboard root is embedded
    # in the shoulder just behind the A-pillar, away from the clear pane.
    mirror = [(x,h,10-.5*(x-775)+.12*(h-808)) for x,h in [(775,808),(949,820),(959,922),(815,938)]]
    shell = [(831,829,122),(930,876,52),(843,926,94)]
    mount = (762,767,88)
    face('mirror',*mirror)
    fan('housing',mount,mirror[3],mirror[0],mirror[1],shell[0],mirror[3])
    fan('housing',shell[1],shell[0],mirror[1],mirror[2],shell[2],shell[0])
    face('housing',shell[0],shell[2],mirror[3])
    face('housing',mirror[3],shell[2],mirror[2])
    return skin


def export(code,facelift):
    scene,refs = scene_for(SimpleNamespace(code=code, views='Mazda ND • Soft top', images=views),root)
    skin = build(facelift)
    colors = dict(paint='ca2433',frame='22272b',trim='212832',glass='34495b',seat='333942',
                  bar='1b2329',head='ffffff',tail='e32032',grille='0b1016',accent='212832',
                  housing='1c2126',mirror='667785')
    # The transparent pane meets the aperture without welding to the two
    # sides of the header. This leaves the sheet metal a closed solid.
    points = list(skin.vertices)
    seam = {}
    for group,face in zip(skin.groups,skin.faces,strict=True):
        if group=='glass':
            for j,i in enumerate(face):
                if i not in seam:
                    seam[i] = len(points)
                    points.append(points[i])
                face[j] = seam[i]
    mesh = bpy.data.meshes.new('Roadster '+code)
    mesh.from_pydata([(x/1000,-z/1000,h/1000) for x,h,z in points],[],skin.faces)
    mesh.update()
    for tag,col in colors.items():
        mat = bpy.data.materials.new(tag)
        mat.diffuse_color = [(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    for poly,group in zip(mesh.polygons,skin.groups,strict=True):
        poly.material_index = mesh.materials.find(group)
        poly.use_smooth = group=='glass'
        if not poly.use_smooth and len(poly.vertices)>3:
            verts = [mesh.vertices[i].co for i in poly.vertices]
            err = max(abs((p-verts[0]).dot(poly.normal)) for p in verts)
            assert err<=.00001, ('non-planar',group,poly.index,err,verts)

    bm = bmesh.new()
    bm.from_mesh(mesh)
    def kind(f):
        return mesh.materials[f.material_index].name
    def solid(f):
        return kind(f) not in ('glass','grille','accent','bar','seat')
    def game(v):
        return tuple(round(x*1000,3) for x in (v.co.x,v.co.z,-v.co.y))
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if solid(f) or kind(f) in ('seat','bar')])
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    groups = {}
    normals = {}
    for f in bm.faces:
        tag = kind(f)
        if tag in ('grille','accent') and f.normal.y*f.calc_center_median().y<0:
            f.normal_flip()
        if tag=='glass' and f.normal.z<0:
            f.normal_flip()
        tri = [game(v) for v in f.verts]
        groups.setdefault(tag,[]).append(tri)
        assert f.calc_area()>1e-7, ('degenerate',tag,tri)
        if tag in ('head','tail','mirror','glass'):
            assert f.normal.y*(-1 if tag in ('head','glass') else 1)>0, ('reversed',tag,tri)
        if tag=='glass':
            for p in tri:
                normals[p] = normals.get(p,Vector())+f.normal*f.calc_area()
    for e in bm.edges:
        # The lens meets its surround on the same plane, also where
        # the tail folds around the roundel. Preserve the highlight.
        if any(kind(f) in ('head','tail') for f in e.link_faces) and any(
                kind(f)=='paint' for f in e.link_faces):
            assert e.link_faces[0].normal.dot(e.link_faces[1].normal)>.99999, (
                'tilted lamp border', [game(v) for v in e.verts])
        if any(solid(f) for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam',[game(v) for v in e.verts])
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    contacts = set()
    for i,j in tree.overlap(tree):
        if i>=j:
            continue
        f,g = bm.faces[i],bm.faces[j]
        if set(f.verts).isdisjoint(g.verts):
            a,b = sorted([kind(f),kind(g)])
            if (a,b) in [('housing','paint'),('seat','trim'),('bar','trim')]:
                contacts.add((a,f.calc_center_median().x>0))
            else:
                # The transparent pane has a second set of vertices along
                # the aperture. No other disconnected surfaces may touch.
                assert 'glass' in (a,b) and set(map(game,f.verts)) & set(map(game,g.verts)), (
                    'intersection',a,b,[game(v) for v in f.verts],[game(v) for v in g.verts])
    assert contacts=={(k,side) for k in ('housing','seat','bar') for side in (False,True)}, contacts
    print(code,len(bm.faces),{key:len(v) for key,v in groups.items()})
    assert len(bm.faces)<=500
    assert max(abs(x) for tri in groups['paint'] for x,h,z in tri)==867.5
    assert max(abs(x) for x,h,z in points)==959
    assert (min(z for x,h,z in points),max(z for x,h,z in points))==(-2005,1910)
    assert max(h for x,h,z in points)==1230
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for p,n in normals.items():
        n.normalize()
    corners = [(0,0,0)]*len(mesh.loops)
    for poly in mesh.polygons:
        if poly.use_smooth:
            for i in poly.loop_indices:
                corners[i] = normals[game(mesh.vertices[mesh.loops[i].vertex_index])]
    mesh.normals_split_custom_set(corners)
    obj = bpy.data.objects.new('Mazda MX-5 '+('ND3' if facelift else 'ND1 / ND2'),mesh)
    scene.collection.objects.link(obj)
    obj['wheelbase_mm'] = 2310
    obj['track_mm'] = [1495,1505]
    obj['triangles'] = len(mesh.polygons)
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,0,.67)
            view.region_3d.view_distance = 5.3
            view.region_3d.view_rotation = Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for ref in refs.objects:
        path = '//../'+ref.name+'.png'
        ref.data.filepath_raw = path
        for packed in ref.data.packed_files:
            packed.filepath = path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)
    (out/(code+'.json')).write_text(json.dumps(groups,separators=(',',':')))
    return groups,{p:[round(t,6) for t in (n.x,n.z,-n.y)] for p,n in normals.items()}


def module():
    late,normals = export('nd',True)
    early,other = export('nd12',False)
    assert normals==other
    def array(values,stride):
        items = [str(int(v)) if int(v)==v else str(v) for v in values]
        rows = [','.join(items[i:i+stride]) for i in range(0,len(items),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'

    coords = {}
    def part(tag,faces):
        indices = [coords.setdefault(p,len(coords)) for tri in faces for p in tri]
        return '  '+tag+':'+array(indices,24)
    full = [part(k,v) for k,v in late.items()]
    changes = [part(k,v) for k,v in early.items() if late[k]!=v]
    assert len(changes)==2
    full.insert(0,'  xyz:'+array([v for p in coords for v in p],15))
    rows = [f'{coords[p]}:'+json.dumps(n,separators=(',',':')) for p,n in normals.items()]
    full.append('  glassNormals:{\n    '+',\n    '.join(rows)+'\n  }')
    (out/'nd-mesh.mjs').write_text(
        '// Mazda MX-5 软顶。由 reference/blueprints/Mazda-MX-5-ND/docs/model.py 导出。\n'
        '// 单位 mm，车头 +Z，两轴 Z = ±1155。ND1/ND2 与 ND3 共用主体、风挡及座舱。\n'
        'export const ndMesh={\n'+',\n'.join(full)+'\n};\n\n'
        'export const ndEarlyMesh={\n  ...ndMesh,\n'+',\n'.join(changes)+'\n};\n')
    (out/'views.json').write_text(json.dumps(views))
    (out/'glass-normals.json').write_text(json.dumps([[normals[p] for p in tri] for tri in late['glass']]))


module()
