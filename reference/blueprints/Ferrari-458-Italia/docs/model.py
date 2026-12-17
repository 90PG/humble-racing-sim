"""Rebuild both F142 coupes in Blender. Run from either docs directory with
blender -b --python-exit-code 1 -P model.py -- /path/to/output
Dimensions in mm, X lateral, Y above ground, Z forward from the axle midpoint.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[2]
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True, parents=True)

# Origin in crop pixels and pixels/metre. The plan has no axle marks.
views = {
    'Italia': dict(front=(498, 498, 754/1.937), rear=(454, 497, 755/1.937),
                   side=(1001.5, 508, 1067/2.65), top=(22+2.419*770/4.527, 214, 770/4.527)),
    'Speciale': dict(front=(404, 434, 684/1.951), rear=(214.5, 220.5, 326/1.951),
                     side=(945.5, 446, 971/2.65), top=(24+2.452*767/4.571, 213.5, 767/4.571))
}


def setup(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    refs = bpy.data.collections.new('458 ' + name + ' • orthographic')
    scene.collection.children.link(refs)
    quarter = math.pi/2
    for key, angles, origin in [
            ('front', (quarter,0,0), (0,2.8,0)), ('rear', (quarter,0,math.pi), (0,-2.8,0)),
            ('side', (quarter,0,quarter), (-1.2,0,0)), ('top', (0,0,quarter), (0,0,-.1))]:
        pic = bpy.data.images.load(str(root/('Ferrari-458-'+name)/(key+'.png')))
        ob = bpy.data.objects.new(key, None)
        refs.objects.link(ob)
        ob.empty_display_type = 'IMAGE'
        ob.data = pic
        ob.location = origin
        ob.rotation_euler = angles
        x,y,scale = views[name][key]
        w,h = pic.size
        ob.empty_display_size = max(w,h)/scale
        ob.empty_image_offset = (-x/w, y/h-1)
        ob.empty_image_depth = 'BACK'
        ob.empty_image_side = 'FRONT'
        ob.show_empty_image_only_axis_aligned = True
        ob.show_empty_image_perspective = False
        ob.color[3] = .7
        ob.hide_render = True


def face(tag, *points, outwards=None):
    """Mirror each panel. Independent trim has an explicit outward normal."""
    assert len(points) >= 3 and len(set(points)) == len(points), (tag, points)
    for side in ((1,) if any(p[0]<0 for p in points) else (1,-1)):
        ring = []
        for x,y,z in points:
            p = tuple(round(v,3) for v in (x*side, y, z))
            ring.append(vertices.setdefault(p, len(vertices)))
        polygons.append(ring)
        groups.append(tag)
        if outwards:
            x,y,z = outwards
            directions.append(Vector((side*x,-z,y)))
        else:
            directions.append(None)


def fan(tag, apex, *rim):
    for a,b in zip(rim, rim[1:]):
        face(tag, apex,a,b)


def strip(tag, a, b):
    assert len(a) == len(b)
    for i in range(1,len(a)):
        fan(tag, a[i-1],a[i],b[i],b[i-1])


def arch(front, special, flank, sill):
    # Wheel centres stay at +/-1325. Clearance includes 40 mm lowering and
    # the combined envelope of the largest available tyre radius and width.
    z = 1325 if front else -1325
    if front:
        span, knee, crown, inner = 394, 653, 740 if special else 733, 480
    else:
        span, knee, crown, inner = (375,657,751,610) if special else (385,670,774,610)
    profile = [(span,465), (round(.77*span),knee), (118,crown)]
    profile += [(-d,y) for d,y in reversed(profile)]
    lip = [(flank,y,z+d) for d,y in profile]
    # The lining meets the lip, the inner wall and the continuous undertray.
    a,b = [(flank,sill,z+d) for d in (span,-span)]
    c,d = [(inner,sill,v[2]) for v in (a,b)]
    u,v = [(inner,crown+8,p[2]) for p in (a,b)]
    fan('trim',u,c,a,*lip[:3],v)
    fan('trim',v,d,b,*lip[5:1:-1])
    face('trim',c,d,v,u)
    return [a,*lip,b], [a,c,d,b]


def lamp(tag, border, lens, cuts):
    # Lens and surrounding metal share a plane and every boundary edge.
    face(tag,*lens)
    for i,p in enumerate(border):
        side = (lens+lens)[cuts[i]:cuts[i+1]+1]
        mat = 'trim' if tag=='tail' and i in (0,3) else 'paint'
        face(mat,p,border[(i+1)%len(border)],*reversed(side))


def fascia(xs, depths, station):
    def at(x, y, offset=0):
        for i in range(1,len(xs)):
            if x <= xs[i]:
                t = (x-xs[i-1])/(xs[i]-xs[i-1])
                return x,y,station(y)-depths[i-1]*(1-t)-depths[i]*t+offset
        raise ValueError(x)
    return at


def nose(special, flank, sill, cowl, pillar):
    # The bumper turns in below the lamp. Each break in plan is a separate
    # flat panel, including the large air inlet and the splitter underneath.
    z = 2452 if special else 2419
    y = 453 if special else 489
    xs = [0,285,583,782,890,flank] if special else [0,235,550,778,888,flank]
    depths = [0,0,95,214,431,658] if special else [0,0,100,215,437,636]
    edge = fascia(xs,depths,lambda h: z+.085*(h-y))
    belt = [edge(x,y) for x in xs]
    lip = [edge(x,sill+rise) for x,rise in zip(xs,[54,54,39,17,0,0])]
    strip('paint',lip,belt)
    # Follow the outer lens boundary, leaving the adjacent intake off the lamp.
    def at(x,h):
        return x,h,2210-2.03*(h-555)-.69*(x-596)
    surround = [at(x,h) for x,h in [(548,536),(751,536),(884,811),(746,811),(540,666)]]
    lens = [at(x,h) for x,h in [(598,558),(650,555),(710,578),(759,644),
                                 (844,796),(778,796),(718,718),(594,656)]]
    lamp('head',surround,lens,[0,2,4,5,7,8])
    a,b,e,f,h = surround
    # Elevations along the centreline also locate the optional NART stripe.
    crest = [(0,551,z-116),(365,551,z-116)]
    ridge = [(0,737,1780),(365,737,1780)]
    face('paint',belt[0],belt[1],crest[1],crest[0])
    fan('paint',crest[1],belt[1],belt[2],a,h)
    fan('paint',belt[3],belt[2],a,b,belt[4])
    # Transition from the lamp to the upper lip of the front arch.
    peak = (834,845,1280)
    shoulder = [(flank,647,belt[-1][2]),(flank,797,1390),(flank,751,1020)]
    face('paint',belt[4],belt[5],shoulder[0])
    fan('paint',b,belt[4],shoulder[0],shoulder[1],e)
    fan('paint',peak,shoulder[2],shoulder[1],e,f,cowl[-1],pillar)
    face('paint',pillar,peak,shoulder[2])
    face('paint',crest[0],crest[1],ridge[1],ridge[0])
    fan('paint',ridge[1],crest[1],h,f,*cowl[::-1],ridge[0])
    return lip, [belt[-1],*shoulder], edge, xs, [crest,ridge,cowl]


def stern(special, flank, sill, back, quarter):
    # Lower valance, bumper peak and upper crease have different depths.
    z = -2119 if special else -2108
    inner = 258 if special else 310
    xs = [0,inner,640,834,flank]
    # Match the two horizontal breaks under each tail light. Coplanar
    # trapezoids avoid a diagonal highlight on either side of the plate.
    cx,cy = (780,832) if special else (774,837)
    def at(x,h):
        return x,h,-1912+.48*(x-cx)+.055*(h-cy)
    turn = 79 if special else 45
    depths = [0,0,turn,turn+(834-640)*.48,360 if special else 330]
    waist = 331 if special else 392
    rake = at(640,686)[2]-z-turn*(640-waist)/(640-inner)
    def station(y):
        return z+max(0,480-y)*.24+max(0,y-480)*rake/206
    edge = fascia(xs,[-d for d in depths],station)
    bottom = [edge(x,sill) for x in xs]
    bottom[-1] = (flank,sill,-1735 if special else -1750)
    bumper = [edge(x,480) for x in xs]
    base = [edge(x,686) for x in xs]
    base[-1] = (flank,698,-1816)
    base[1] = (waist,686,z+rake)
    strip('paint',bottom,bumper)
    # Continue the lamp plane down to the seam to keep the grille planar.
    # Both models have one round light at each end of the tail panel.
    base[2] = at(640,686)
    base[3] = at(834,686)
    strip('paint',bumper,base)
    outer = [at(x,h) for x,h in [(640,706),(883,736),(883,932),(640,928)]]
    inner = [at(cx+83*math.cos(i*math.pi/5),cy+83*math.sin(i*math.pi/5)) for i in range(-4,6)]
    lamp('tail',outer,inner,[0,3,5,8,10])
    a,c,e,h = outer
    high = 953 if special else 922
    tip = [(0,high,z+67),(331,high,z+67)]
    lip_z = base[1][2]+.055*(high-49-686)
    # The Italia grille widens towards its base. Keep each trapezoid planar.
    slope = (base[2][2]-base[1][2])/(base[2][0]-base[1][0])
    lip_z += slope*(331-base[1][0])
    lip = [(0,high-49,lip_z),(331,high-49,lip_z)]
    face('trim' if special else 'paint',base[0],base[1],lip[1],lip[0])
    face('paint',lip[0],lip[1],tip[1],tip[0])
    fan('trim',lip[1],base[1],base[2],a,h)
    face('paint',lip[1],h,tip[1])
    fan('trim',base[3],base[2],a,c)
    face('paint',base[3],c,base[4])
    shoulder = [(flank,829,-1660),(flank,852,-1130)]
    peak = (791,941,-1355)
    fan('paint',shoulder[0],base[4],c,e,peak,shoulder[1])
    face('paint',peak,shoulder[1],quarter)
    fan('paint',back[-1],quarter,peak,e,h,tip[1])
    face('paint',back[0],back[1],tip[1],tip[0])
    face('paint',back[1],back[2],tip[1])
    return bottom,[bumper[-1],base[-1],*shoulder],edge,[back,tip]


def cabin(special):
    # The two hardtops use the same openings. The Speciale roof sits 10 mm lower.
    drop = 10 if special else 0
    def p(x,y,z):
        return x,y-drop,z
    cowl = [p(0,823,1390), p(172,823,1390), p(444,820,1290), p(742,808,944)]
    header = [p(0,1174,455), p(172,1174,455), p(546,1160,377)]
    bow = p(0,1023,961)
    fan('glass',bow,*cowl,*header[::-1])
    # Raised sails flank a separate, inset engine-cover window.
    hatch = [p(0,1148,-562),p(467,1148,-562)]
    back = [p(0,904,-1632),p(359,904,-1632),p(462,925,-1390)]
    fan('glass',back[0],back[1],back[2],hatch[1],hatch[0])
    roofline = [p(805,804,859),p(598,1162,335),p(562,1213,70),
                p(573,1196,-322),p(594,1160,-518),p(687,986,-812),
                p(748,882,-317),p(807,806,339)]
    window = [p(787,827,759),p(611,1115,255),p(581,1146,67),
              p(618,1097,-328),p(671,1002,-702),p(724,923,-307),p(778,852,258)]
    a,b,c,d,e,f,g,h = roofline
    q,r,t,v,w,x,y = window
    fan('frame',a,q,r,b)
    fan('frame',c,b,r,t,d)
    fan('frame',v,t,d,e,f,w)
    strip('frame',[f,g,h,a],[w,x,y,q])
    fan('glass',p(714,966,52),*window,q)
    # The roof has its own paint slot. Its centre stays flat across the stripe.
    ridge = [(0,o[1],o[2]) for o in (c,d)]
    face('roof',header[0],header[1],c,ridge[0])
    fan('roof',header[1],header[2],b,c)
    face('roof',ridge[0],c,d,ridge[1])
    face('roof',hatch[0],hatch[1],d,ridge[1])
    face('roof',hatch[1],e,d)
    fan('paint',b,header[-1],cowl[-1],a)
    fan('paint',f,e,hatch[-1],back[-1])
    return cowl,header,hatch,back,roofline


def body(special):
    flank,sill = (956,131) if special else (948,144)
    cowl,header,hatch,back,roofline = cabin(special)
    a,f,g,h = roofline[0],*roofline[5:]
    toe,front,fore,fx,hood = nose(special,flank,sill,cowl,a)
    heel,rear,aft,deck = stern(special,flank,sill,back,f)
    fw,l1 = arch(True,special,flank,sill)
    rw,l2 = arch(False,special,flank,sill)
    crease = (flank,708,330)
    face('paint',toe[-1],*front,crease,rear[3],rear[2],*rw[-2::-1],*fw[::-1])
    fan('paint',rw[-2],rear[2],rear[1],rear[0],heel[-1],rw[-1])
    fan('paint',crease,front[-1],a,h,g,rear[-1])
    face('paint',g,f,rear[-1])
    # Kick up the front edge of the floor with the chin.
    centre = (0,sill,l1[1][2])
    fan('trim',l1[1],centre,*toe,l1[0])
    face('trim',centre,*l1[1:],*l2,*heel[::-1])
    # The main side panel widens towards the rear axle. Behind the
    # rear arch the bumper folds back in towards the diffuser.
    rear_z = rw[-2][2]
    width = 975.5 if special else 968.5
    for orig,i in vertices.items():
        x,y,z = orig
        if abs(x) == flank:
            distance = (front[0][2]-z)/(front[0][2]-rear_z)
            half = flank+(width-flank)*min(1,distance)
            if z < rear_z:
                half = width - (rear_z-z) * (.47 if special else .35)
            offsets[i] = (math.copysign(half,x),y,z)
    trim(special,fore,fx,aft,flank)
    if special:
        stripes(hood,deck,header,hatch,roofline)


def trim(special,fore,fx,aft,flank):
    # The door-mounted mirror tapers into its foot below the window.
    mirror = [(952,803,590),(1108,824,512),(1126,907,503),(950,908,591)]
    tip = (1001,871,736)
    face('mirror',*mirror)
    fan('housing',tip,*mirror)
    fan('housing',(839,741,676),mirror[0],tip,mirror[-1],mirror[0])
    # Follow the crease of each bumper panel, keeping trim off the lamps.
    def insert(edge,outline,tag='grille',depth=4):
        sign = 1 if edge is fore else -1
        face(tag,*(edge(x,y,depth*sign) for x,y in outline),outwards=(0,0,sign))
    a,b = fx[1:3]
    if special:
        insert(fore,[(-a,211),(-233,211),(-155,270),(155,270),(233,211),(a,211),(a,410),(-a,410)])
        insert(fore,[(a,211),(b,211),(b,410),(a,410)])
        insert(fore,[(b,211),(782,211),(710,389),(b,410)])
        insert(fore,[(781,374),(847,419),(866,229)],'accent')
        face('accent',(flank+20,138,-396),(flank+20,272,-683),(flank+20,252,-808),
             (flank+20,138,-750),outwards=(1,0,0))
    else:
        insert(fore,[(-a,245),(a,245),(a,445),(-a,445)])
        insert(fore,[(a,245),(b,245),(b,445),(a,445)])
        insert(fore,[(b,245),(631,264),(709,395),(675,445),(b,445)])
        # Flexible vanes inside the single opening.
        insert(fore,[(0,360),(a,302),(a,345),(115,378)],'accent',10)
        insert(fore,[(a,302),(b,320),(b,340),(a,345)],'accent',10)
    # Rear number recess and diffuser.
    insert(aft,[(-229,517),(229,517),(206,620),(-206,620)],'accent')
    if special:
        insert(aft,[(-258,131),(258,131),(258,454),(-258,454)],'accent')
        insert(aft,[(258,131),(640,131),(640,454),(258,454)],'accent')
        insert(aft,[(640,131),(834,131),(813,415),(640,454)],'accent')
    else:
        insert(aft,[(0,145),(310,145),(310,430),(191,356),(0,356)],'accent')
        insert(aft,[(310,145),(640,145),(640,412),(310,430)],'accent')
    # Hexagonal mouths, widely spaced on the Speciale and grouped on the Italia.
    x,cy,r = (337,390,56) if special else (112,365,46)
    ring = [(x+r*math.cos(i*math.pi/3),cy+r*math.sin(i*math.pi/3)) for i in range(6)]
    insert(aft,[(x+(a-x)*1.21,cy+(b-cy)*1.21) for a,b in ring],'metal',10)
    insert(aft,ring,'grille',18)
    if not special:
        insert(aft,[(0,318),(27,318),(54,365),(27,412),(0,412)],'metal',10)
        insert(aft,[(0,325),(23,325),(46,365),(23,405),(0,405)],'grille',18)


def stripes(hood,deck,header,hatch,roofline):
    # Keep the original two-colour livery. Stop at the glass, turn once
    # per panel and split the roof off for the bonnet camera.
    def band(path,roof=False):
        def point(row,x):
            (_,y,z),(w,h,s) = row[:2]
            return x,y+abs(x)*(h-y)/w+2.5,z+abs(x)*(s-z)/w
        for a,b in zip(path,path[1:]):
            for l,r,tag in [(-104,104,'blue'),(104,157,'white')]:
                if roof:
                    tag = 'roof'+tag.capitalize()
                face(tag,point(a,l),point(a,r),point(b,r),point(b,l),outwards=(0,1,0))
    band(hood)
    band(deck)
    band([header,*[[(0,y,z),(x,y,z)] for x,y,z in roofline[2:4]],hatch],True)
    # Twin bonnet outlets sit just outside the stripe.
    def vent(x,t):
        _,y0,z0 = hood[0][0]
        _,y1,z1 = hood[1][0]
        return x,y0+(y1-y0)*t+6,z0+(z1-z0)*t
    face('grille',vent(159,.22),vent(287,.4),vent(327,.67),vent(159,.54),outwards=(0,1,0))


colors = dict(paint='c8201d',frame='c8201d',roof='c8201d',glass='34495b',
              head='ffffff',tail='df2130',trim='212832',mirror='667785',
              grille='0b1016',accent='212832',metal='939ea5',housing='c8201d',
              blue='244178',white='f1eee4',roofBlue='244178',roofWhite='f1eee4')


def build(name):
    mesh = bpy.data.meshes.new('F142 • '+name)
    points = [offsets.get(i,v) for i,v in enumerate(vertices)]
    mesh.from_pydata([(x/1000,-z/1000,y/1000) for x,y,z in points],[],polygons)
    for key,code in colors.items():
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = [(int(code[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mesh.materials.append(mat)
    layer = mesh.attributes.new('panel','INT','FACE')
    for p,key in zip(mesh.polygons,groups):
        p.material_index = list(colors).index(key)
        p.use_smooth = key == 'glass'
        layer.data[p.index].value = p.index
    bm = bmesh.new()
    bm.from_mesh(mesh)
    index = bm.faces.layers.int['panel']
    main = [f for f in bm.faces if not directions[f[index]]]
    bmesh.ops.recalc_face_normals(bm, faces=main)
    bm.normal_update()
    # Remove redundant centreline vertices only on straight, matching panels.
    centre = [e for e in bm.edges if all(abs(v.co.x)<1e-6 for v in e.verts)
              and len(e.link_faces)==2 and e.link_faces[0].material_index==e.link_faces[1].material_index
              and e.calc_face_angle()<.0001 and not directions[e.link_faces[0][index]]]
    bmesh.ops.dissolve_edges(bm,edges=centre,use_verts=False)
    spare = [v for v in bm.verts if abs(v.co.x)<1e-6 and len(v.link_edges)==2
             and sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<.00001]
    bmesh.ops.dissolve_verts(bm,verts=spare)
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.normal_update()
    parts = {}
    for f in bm.faces:
        tag = list(colors)[f.material_index]
        target = directions[f[index]]
        if target and f.normal.dot(target) < 0:
            f.normal_flip()
        pts = [tuple(round(v,3) for v in (p.co.x*1000,p.co.z*1000,-p.co.y*1000)) for p in f.verts]
        assert f.calc_area()>1e-7, ('degenerate',tag,pts)
        if tag == 'roof':
            assert f.normal.z>.6, ('roof',pts)
        if tag in ('paint','trim') and all(p[2]<-1800 and p[1]>680 for p in pts) and f.normal.z<.5:
            assert f.normal.y>0, ('tail panel',pts)
        if tag in ('head','tail'):
            assert (f.normal.y<0 if tag=='head' else f.normal.y>0), ('lamp',pts)
        if tag == 'frame':
            assert f.normal.x*f.calc_center_median().x>0, ('frame',pts)
        parts.setdefault(tag,[]).append(pts)
    bad = [e for e in bm.edges if any(not directions[f[index]] for f in e.link_faces)
           and (not e.is_manifold or not e.is_contiguous)]
    assert not bad, ('open seams',len(bad),[[tuple(p.co) for p in e.verts] for e in bad[:8]])
    # Only the mounting feet may enter the door. Reject detached mirrors,
    # intersecting panels and decals cutting through the glass or paint.
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    mounts = set()
    for i,j in tree.overlap(tree):
        if i >= j:
            continue
        a,b = bm.faces[i],bm.faces[j]
        if set(a.verts).intersection(b.verts):
            continue
        pair = {list(colors)[f.material_index] for f in (a,b)}
        assert pair == {'paint','housing'}, ('intersection',pair,i,j)
        mounts.add(a.calc_center_median().x > 0)
    assert len(mounts) == 2, 'floating mirror'
    assert 450 <= len(bm.faces) <= 550, 'body triangle budget'
    print(name, len(bm.faces), {k:len(v) for k,v in parts.items()})
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('458 '+name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.overlay.show_floor = False
            view.region_3d.view_location = (0,-.16,.64)
            view.region_3d.view_distance = 6.5
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out/('458-'+name+'.blend')))
    (out/(name+'.json')).write_text(json.dumps(parts))
    return parts


def module(name, parts):
    # Group indices by material but retain the Blender triangle winding.
    points, indices = {}, {}
    for tag,faces in parts.items():
        indices[tag] = [points.setdefault(p,len(points)) for tri in faces for p in tri]

    def array(values, stride):
        def number(n):
            return str(int(n)) if n == int(n) else str(n)
        rows = [','.join(number(n) for n in values[i:i+stride]) for i in range(0,len(values),stride)]
        return '[\n    '+',\n    '.join(rows)+'\n  ]'
    fields = ['  xyz:'+array([n for p in points for n in p],15)]
    fields += ['  '+key+':'+array(values,24) for key,values in indices.items()]
    return 'export const f458'+name+'Mesh={\n'+',\n'.join(fields)+'\n};\n'


modules = ['// Blender 导出，单位 mm，+Z 向前。见 reference/blueprints/Ferrari-458-Italia/docs/model.py。\n']

for name in views:
    setup(name)
    vertices,polygons,groups,directions,offsets = {},[],[],[],{}
    special = name == 'Speciale'
    body(special)
    parts = build(name)
    modules.append(module(name,parts))
(out/'f458-mesh.mjs').write_text('\n'.join(modules))
