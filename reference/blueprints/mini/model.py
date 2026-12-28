"""Build the three generations of short-wheelbase MINI in Blender. See mini/README.md."""
import json
import math
import sys
from collections import Counter
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector, geometry

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / 'mini'))
out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
data = json.loads((out / 'sections.json').read_text())
calibration = json.loads((root / 'mini/calibration.json').read_text())
colors = dict(paint='b71c28', trim='212832', roof='fff5ed', hardtop='fff5ed', frame='11151b', glass='34495b',
              head='ffffff', tail='e32032', grille='0b1016', metal='acb4bc', wing='fff5ed',
              housing='fff5ed', mirror='667785', fog='f1f4ee', red='cf1123', surround='adb6bc')


def planes(code):
    folder = f'MINI-{code[:3].upper()}-' + ('JCW' if code.endswith('jcw') else 'Cooper-S')
    q = math.pi/2
    for (name, rot, pos), (file,u,v,pixels,mm) in zip([
        ('front',(q,0,0),(0,2.6,0)), ('rear',(q,0,2*q),(0,-2.6,0)),
        ('side',(q,0,q),(-1.2,0,0)), ('top',(0,0,q),(0,0,-.02))
    ], calibration[code]["views"]):
        scale = pixels*1000/mm
        drawing = file+'.png'
        pic = bpy.data.images.load(str(root / folder / drawing))
        pic.pack()
        w,h = pic.size
        obj = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(obj)
        obj.empty_display_type = 'IMAGE'
        obj.data = pic
        obj.location, obj.rotation_euler = pos, rot
        obj.empty_image_offset = (-u/w, v/h-1)
        obj.empty_display_size = max(w,h)/scale
        obj.empty_image_depth = 'BACK'
        obj.empty_image_side = 'FRONT'
        obj.use_empty_image_alpha = True
        obj.show_empty_image_perspective = False
        obj.show_empty_image_only_axis_aligned = True
        obj.hide_render = obj.hide_select = True
        obj.color[3] = .6


def flip(p):
    return (-p[0],p[1],p[2])


def export_module(code, record):
    # The simulation consumes generated modules, never the reference drawings.
    trim = 'JCW' if code.endswith('jcw') else 'Cooper S'
    lines = [f'// MINI {trim} {code[:3].upper()} · reference/blueprints/mini/model.py',
             '// Vertex positions in mm, profiles in m. Front +Z, up +Y.',
             'export default {']
    for key,values in record.items():
        if key!='mesh':
            lines.append(f'  {key}:'+json.dumps(values,separators=(',',':'))+',')
            continue
        lines.append('  mesh:{')
        for name,array in values.items():
            block = 12 if name=='xyz' else 24
            lines.append(f'    {name}:[')
            for i in range(0,len(array),block):
                chunk = array[i:i+block]
                lines.append('      '+','.join(str(int(n)) if n==int(n) else str(n) for n in chunk)+',')
            lines.append('    ],')
        lines.append('  }')
    lines.append('};')
    (out/(code+'-mesh.mjs')).write_text('\n'.join(lines)+'\n')


def build(code, profile, parts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    planes(code)
    base,works = code[:3],code.endswith('jcw')
    first, last = base=='r53', base=='f56'
    def choose(a,b,c):
        return a if first else c if last else b

    faces = []
    def face(tag, *corners, both=False):
        for i in range(1,len(corners)-1):
            tri = (corners[0],corners[i],corners[i+1])
            faces.append((tag,tri))
            if both:
                faces.append((tag,tuple(flip(p) for p in reversed(tri))))

    # The insert on the wing and the handle follow the door at their
    # respective heights, even as the stamped panel turns into the arch.
    def flank(y,z):
        depth = []
        for group,t in faces:
            if group!='paint' or max(p[0] for p in t)<.70:
                continue
            hit = geometry.intersect_ray_tri(*(Vector(p) for p in t),Vector((-1,0,0)),Vector((2,y,z)),True)
            if hit is not None:
                depth.append(hit.x)
        return max(depth)+.006,y,z
    def side_trim():
        for tag,z,y,w,h in [('metal',choose(-.38,-.370,-.394),choose(.821,.829,.837),.098,.017),
                            ('grille',choose(.756,.843,.777),choose(.781,.801,.804),.092,.027)]:
            face(tag,flank(y-h,z+w),flank(y-h,z-w),flank(y+h,z-w+.018),flank(y+h,z+w),both=True)

    if base in ('r53','r56'):
        import r_series
        r_series.build(profile,parts,face,__import__(base),works)
        side_trim()
        return export_body(code,profile,faces)

    # Remove the hidden deck across the cabin. Sew the lower edges of
    # the side glass and curved backlight into the stamped shoulder.
    yf,xf,zr,zf,xr,yr = profile['cabin'][0]
    body = profile['body']
    for tag,xyz in parts.items():
        for i in range(0,len(xyz),9):
            tri = [tuple(round(a,6) for a in xyz[j:j+3]) for j in range(i,i+9,3)]
            if tag=='paint' and (i<36 or all(abs(y-yr)<1e-5 and z<=zr+1e-5 for x,y,z in tri)):
                continue
            if len({(x,y) for x,y,z in tri})==1:
                continue  # The longitudinal shoulder stations share a straight edge.
            group = 'frame' if tag=='roof' and min(p[0] for p in tri)*max(p[0] for p in tri)>0 else tag
            if group=='frame' and min(y for x,y,z in tri)>1.25:
                group = 'hardtop'  # contrasting roof return above the black pillars
            face(group,*tri)

    def shoulder(i):
        z,w,y,inset,_ = body[i]
        return (round(w-inset,6),y,zr if i==1 else z)
    a,b,c = map(shoulder,(1,2,3))
    rear,front = (xr,yr,zr),(xf,yf,zf)
    face('paint',a,rear,b,both=True)
    face('paint',b,rear,front,c,both=True)
    # The shelf follows the bow of the rear glass, without a hidden cap.
    ledge = sorted({p for tag,tri in faces if tag=='paint' for p in tri
                    if p[0]>0 and abs(p[1]-yr)<1e-5 and p[2]<zr-.0001})
    glass = sorted({p for tag,tri in faces if tag=='glass' for p in tri
                    if p[0]>=0 and abs(p[1]-yr)<1e-5 and p[2]<=zr+.0001})
    g,h,j = glass
    l,m,n = ledge
    for tri in [(g,h,l),(h,m,l),(h,j,m),(j,rear,m),(rear,a,m),(a,n,m)]:
        face('paint',*tri,both=True)
    face('paint',g,l,flip(l))

    # Restamp the bonnet as two raised wings flanking a lower centre panel.
    # Keep the front and rear rows of the glass in their original sockets.
    nose = profile['noseProfile']
    edge_y = nose['rows'][1][0]
    flat = nose['curve'][0]
    bend = nose['bend']
    axle = shoulder(4)
    right = {p for tag,tri in faces if tag=='paint' for p in tri if p[0]>0}
    apron = next(p for p in right if p[0]==flat and p[1]==nose['rows'][0][0])
    crown = next(p for p in right if p[0]==bend and p[1]>edge_y and
                 all(p not in tri for tag,tri in faces if tag=='head'))
    cheek = next(p for p in right if p!=axle and p[0]>bend and p[1]>.78 and p[2]>axle[2]
                 and all(p not in tri for tag,tri in faces if tag=='head'))
    foot = next(p for p in right if p[0]==flat and p[1]==edge_y)
    near = next(p for p in right if p[0]==bend and p[1]==edge_y)
    screen = sorted({p for tag,tri in faces if tag=='glass' for p in tri
                     if p[0]>=0 and p[1]<1.1 and p[2]>=zf})
    centre,mid,corner = screen
    deck = {centre,mid,corner,c,axle,apron,crown,cheek}
    deck |= {flip(p) for p in deck}
    old = len(faces)
    faces = [(tag,t) for tag,t in faces if not (tag=='paint' and set(t)<=deck)]
    assert old-len(faces)==13, (code,old-len(faces),deck)

    # Cross sections at the front axle, inner valley, and lamp crest.
    # The inboard fold intersects the grille above its chrome rim.
    sy,sz = choose((.808,.451),(.78,.307),(.797,.34))
    pitch,sweep = choose((.798,.409),(.724,.66),(.793,.713))
    peak = choose(.869,.898,.921)
    low = choose(.831,.856,.881)
    ridge_x = choose(.684,.69,.688)
    valley = (choose(.436,.43,.435),low,axle[2])
    # Positions of the two side stations of the outer plane are fixed by
    # the wheel arch. Use the same plane for the whole outboard lens.
    wall = min((p for p in right if p[0]>bend and p[1]==edge_y and p[2]<near[2]
                and any(tag=='paint' and near in t and p in t for tag,t in faces)),key=lambda p:p[2])
    waist = next(p for p in right if p[0]>cheek[0] and abs(p[1]-body[4][2]+body[4][4])<1e-5
                 and p[2]>axle[2]+.01)
    # The R53 lamp recess begins above the bumper. The skirt under the
    # lamp slopes down to the separate lower grille parting line.
    seat_y = .552 if first else edge_y
    turn = choose(.383,.89,1.01)
    origin_z = foot[2]-choose(.014,.032,.022)
    def seat(x,y):
        d = pitch*(y-seat_y)+sweep*(min(x,bend)-flat)+turn*max(0,x-bend)
        return x,y,origin_z-d
    def stripe(y):
        return flat+(sz-flat)*(y-seat_y)/(sy-seat_y)

    cowl_tip = seat(sz,sy)
    brow = seat(bend,peak)
    inner_brow = seat(*choose((.542,.840),(.537,.837),(.541,.862)))
    inner_x = choose(.537,.543,.563)
    lens = {p for group,t in faces if group=='head' for p in t}
    relocate = {apron:cowl_tip,crown:brow,
                near:seat(bend,seat_y),foot:seat(flat,seat_y)}
    for p in lens:
        x,y,z = p
        if x>0:
            relocate[p] = seat(x,y)
    # The housing tapers into the same crease as the front wheel arch.
    # Resolve the return to the front lip independently from the lens.
    head_side = seat(choose(.758,.761,.784),seat_y)
    upper_side = seat(choose(.801,.8,.839),waist[1])
    relocate.update({wall:head_side,waist:seat(waist[0],waist[1])})
    # The two low bumper corners are independent of the sweep of the lamps.
    front_row = choose([(.288,0),(.592,.099),(.707,.150405),(.742,.171965)],
                       [(.282,0),(.565,.095),(.707,.19),(.753,.239)],
                       [(.414,0),(.589,.098),(.715,.196),(.783,.268)])
    sill = profile['frontSill']
    for level in [edge_y,sill]:
        rim = sorted(p for p in right if p[1]==level and p[2]>body[-2][0]+.003 and
                     p not in (wall,near,foot) and p[0]>.2)
        assert len(rim)==4, (code,level,rim)
        for i,(p,(x,depth)) in enumerate(zip(rim,front_row)):
            if level==sill:
                depth += nose['inset']
                if i==3:
                    inset = .014 if first else .032
                    x -= inset
                    depth -= inset*(front_row[-1][1]-front_row[-2][1])/(front_row[-1][0]-front_row[-2][0])
            relocate[p] = (x,level,nose['z']-depth)
    nose['bumper'] = front_row
    # Retriangulate a concave landing after its plan changes.
    ledge = [p for p in right if p[1]==edge_y and p[2]>axle[2] and p not in (wall,near,foot)]
    ledge = [foot,near,wall]+sorted(ledge,reverse=True)
    assert len(ledge)==7,ledge
    def is_ledge(t):
        return all(abs(x)>0 and (abs(x),y,z) in ledge for x,y,z in t) and min(x for x,y,z in t)*max(x for x,y,z in t)>0
    faces = [(tag,t) for tag,t in faces if not is_ledge(t)]
    # One centre seam through the valley. Solve both strips as planes
    # so the diagonals between stations cannot catch the light.
    def height(q,r,s,x,z):
        v = (Vector(r)-Vector(q)).cross(Vector(s)-Vector(q))
        return q[1]-(v.x*(x-q[0])+v.z*(z-q[2]))/v.y
    inner = (inner_x,height(valley,cowl_tip,inner_brow,inner_x,axle[2]),axle[2])
    ridge = (ridge_x,height(inner,inner_brow,brow,ridge_x,axle[2]),axle[2])
    # Meet three flat panels at a single corner. The return to the arch
    # follows the same transverse slope as the door. Solve the intersection
    # of this return, the top of the wing, and the outboard lamp seat.
    taper = choose(.428,.41,.42)
    level = choose(.799,.828,.822)
    shoulder_tip = (waist[0]-(level-waist[1])*taper,level,axle[2])
    def normal(a,b,c):
        return (Vector(b)-Vector(a)).cross(Vector(c)-Vector(a))
    crease = normal(ridge,brow,shoulder_tip).cross(normal(shoulder_tip,upper_side,(waist[0],waist[1],axle[2])))
    start = Vector(shoulder_tip)
    edge = geometry.intersect_line_plane(start,start+crease.normalized(),Vector(brow),
                                          normal(brow,upper_side,head_side))
    assert edge and edge.z>axle[2]
    edge = tuple(edge)
    relocate.update({axle:shoulder_tip,cheek:edge})

    relocate.update({flip(p):flip(q) for p,q in list(relocate.items())})
    faces = [(tag,tuple(relocate.get(p,p) for p in t)) for tag,t in faces]

    def planar(points,axis):
        points = [relocate.get(p,p) for p in points]
        coords = [Vector(p) for p in points]
        for i,j,k in geometry.tessellate_polygon([coords]):
            if (coords[j]-coords[i]).cross(coords[k]-coords[i])[axis]<0:
                j,k = k,j
            face('paint',points[i],points[j],points[k],both=True)
    if first:
        strip = [relocate.get(p,p) for p in ledge]
        for indices in [(0,6,5),(0,5,1),(1,5,4),(1,4,2),(2,4,3)]:
            face('paint',*(strip[i] for i in indices),both=True)
    else:
        planar(ledge,1)
    # The lip immediately above each lamp sweeps up from the central panel.
    def split_edge(a,b,mid):
        new = []
        for tag,t in faces:
            if a not in t or b not in t:
                new.append((tag,t))
                continue
            i = next(i for i,p in enumerate(t) if p not in (a,b))
            p,q,r = t[i],t[(i+1)%3],t[(i+2)%3]
            new.extend(((tag,(p,q,mid)),(tag,(p,mid,r))))
        faces[:] = new
    for reflect in (lambda p:p,flip):
        split_edge(reflect(cowl_tip),reflect(brow),reflect(inner_brow))
    # Centre, valley and crest are continuous through the two stations.
    face('paint',centre,flip(valley),valley)
    for row in [(mid,centre,valley),(mid,valley,inner),(corner,mid,inner,ridge),
                (c,corner,ridge,shoulder_tip),(valley,cowl_tip,inner_brow,inner),
                (inner,inner_brow,brow,ridge),(ridge,brow,edge,shoulder_tip)]:
        face('paint',*row,both=True)
    if first:
        # The R53 grille is almost upright. Behind its top lip the centre
        # of the bonnet has a shorter radius than the headlight seat.
        cross = (.317,.740,1.746)
        foot = relocate[foot]
        zone = {foot,flip(foot),cowl_tip,flip(cowl_tip)}
        faces = [(tag,t) for tag,t in faces if not (tag=='paint' and set(t)<=zone)]
        face('paint',flip(foot),foot,cross,flip(cross))
        face('paint',foot,cowl_tip,cross,both=True)
        face('paint',cross,cowl_tip,valley,both=True)
        face('paint',flip(cross),cross,valley,flip(valley))
    else:
        face('paint',flip(cowl_tip),cowl_tip,valley,flip(valley))

    # Bow the roof edge over the two screens without dividing the side glass.
    for front in (True,False):
        header = sorted({p for group,tri in faces if group=='glass' for p in tri
                         if (p[2]>0)==front and p[1]>1.25 and p[0]>=0})
        peak = header[0]
        side = max(header[1:],key=lambda p:abs(p[2]))
        y = choose(1.347,1.324,1.326) if front else choose(1.362,1.323,1.32)
        z = choose(.409,.414,.397) if front else choose(-1.254,-1.26,-1.329)
        point = (.431,y,z)
        for reflect in (lambda p:p,flip):
            split_edge(peak,reflect(side),reflect(point))

    # Short flat across the crown, broader rolled shoulders and raised
    # leading edge. Export the same breakpoints in the cabin profile.
    deck = profile['roofline'][3][1]
    upper = {p for g,t in faces if g=='roof' for p in t if p[0]>0}
    remap = {}
    for i,(new_z,drop) in enumerate([(choose(.341,.295,.285),.012),
                                     (profile['roofline'][3][0],0),
                                     (choose(-1.106,-1.102,-1.153),.01)]):
        z = profile['roofline'][i+2][0]
        old = next(p for p in upper if p[2]==z)
        x = choose(.405,.42,.453) - (.025 if i==1 else 0)
        point = (x,deck-drop,new_z)
        remap[old],remap[flip(old)] = point,flip(point)
        profile['roofline'][i+2] = [new_z,round(deck-drop,3)]
    faces = [(g,tuple(remap.get(p,p) for p in t)) for g,t in faces]

    # A narrow ledge between the hatch and the C-pillar does not need
    # two intermediate points on the top plane.
    merge = {n:a,flip(n):flip(a),rear:a,flip(rear):flip(a)}
    # The end of the beltline is also the edge of the rear lamp plane.
    end_belt = sorted({p for tag,tri in faces for p in tri if p[0]==body[1][1]
                       and p[1]==profile['rearProfile']['rows'][2][0] and p[2]<-1.5})
    assert len(end_belt)==2,end_belt
    old_q,new_q = end_belt[1],end_belt[0]
    merge.update({old_q:new_q,flip(old_q):flip(new_q)})
    for z,w,y,_,drop in [body[1],body[-2]]:
        y = profile['frontSill'] if z>0 else profile['sill']
        rim = sorted({p for _,t in faces for p in t if p[0]>.67 and p[1]==y and abs(p[2]-z)<.02},
                     key=lambda p:abs(p[2]-z))
        if len(rim)>1:
            for p in rim[1:]:
                if abs(p[2])<abs(z)+.00001 and abs(p[2]-z)<.015:
                    merge[p]=rim[0]
                    merge[flip(p)]=flip(rim[0])
    faces = [(tag,tuple(merge.get(q,q) for q in t)) for tag,t in faces]
    faces = [(tag,t) for tag,t in faces if len(set(t))==3]

    # Split long edges at the inner liner and black arch-foot stations.
    # The halves of each floor strip must meet exactly.
    ends = sorted({p for tag,tri in faces for p in tri})
    def stitch(tag,tri):
        for i,p in enumerate(tri):
            q,r = tri[(i+1)%3],tri[(i+2)%3]
            if p[1]!=q[1]:
                continue
            axis = 0 if p[2]==q[2] else 2 if p[0]==q[0] else None
            if axis is None:
                continue
            for t in ends:
                if t[1]==p[1] and t[2-axis]==p[2-axis] and min(p[axis],q[axis])<t[axis]<max(p[axis],q[axis]):
                    stitch(tag,(p,t,r))
                    stitch(tag,(t,q,r))
                    return
        face(tag,*tri)
    old, faces = faces, []
    for tag,tri in old:
        stitch(tag,tri)
    edges = Counter((p,q) for _,tri in faces for p,q in zip(tri,tri[1:]+tri[:1]))
    open_edges = [e for e in edges if edges[e]!=1 or edges[e[::-1]]!=1]
    assert not open_edges, (code,len(open_edges),open_edges[:6])

    at = relocate[waist]
    move = {at:upper_side,flip(at):flip(upper_side)}
    faces = [(g,tuple(move.get(p,p) for p in t)) for g,t in faces]

    # Sample the local sheet metal for surface features. Millimetres here.
    def interpolate(rows,t):
        for (a,b),(c,d) in zip(rows,rows[1:]):
            if min(a,c)<=t<=max(a,c):
                return b+(d-b)*(t-a)/(c-a)
        raise ValueError((rows,t))

    def end(x,y,offset=5):
        x,y = x/1000,y/1000
        if y<nose['rows'][1][0]:
            d = interpolate([[0,0]]+nose['bumper'],abs(x))
            d += nose['inset']*(nose['rows'][1][0]-y)/(nose['rows'][1][0]-profile['frontSill'])
        elif first:
            # The chrome frame spans the ledge beneath the bonnet.
            # Both bars follow the frame across the recessed skin.
            d = .332*(y-edge_y)+.38*max(0,abs(x)-.35)
        else:
            px = stripe(y)
            d = nose['z']-seat(px,y)[2]+max(0,abs(x)-px)*sweep
        return (x,y,nose['z']-d+offset/1000)

    def back(x,y,offset=5):
        x,y = x/1000,y/1000
        flat,step = profile['rearProfile']['curve']
        d = interpolate(profile['rearProfile']['rows'],y)+max(0,abs(x)-flat)*step/(body[0][1]-flat)
        return (x,y,body[0][0]+d-offset/1000)

    def band(tag,project,stations,offset=5):
        ring = [[project(x,lo,offset),project(xt[0] if xt else x,hi,offset)]
                for x,lo,hi,*xt in stations]
        for i,(p,q) in enumerate(ring):
            a,b = ring[i-1] if i else (flip(p),flip(q))
            corners = [a,p,q,b]
            face(tag,*(corners if project==end else corners[::-1]),both=i>0)

    # Carry both trim and insert across the same crease as the lamp seats.
    def crease_row(lo,hi):
        return stripe(lo/1000)*1000,lo,hi,stripe(hi/1000)*1000

    if first:
        band('metal',end,[(252,481,655),(350,481,623),(419,481,513)],3)
        band('grille',end,[(248,495,637),(350,495,603),(400,495,515)],8)
        band('metal',end,[(350,527,541)],14)
        band('metal',end,[(315,575,590)],14)
        band('grille',end,[(288,238,381),(408,282,374)])
    elif not last:
        band('metal',end,[(236,557,723),crease_row(557,680),(493,557,593)],7)
        band('grille',end,[(233,571,705),crease_row(571,659),(476,571,586)],15)
        band('metal',end,[(282,257,282),(406,275,297)],4)
        band('grille',end,[(282,267,411),(407,283,411),(457,339,404)],8)

    if not last:
        # Low, forward-facing bonnet intake. Taper both cheeks down to the hood.
        w,z,rise,run = choose((.215,1.504,.048,.294),(.207,1.664,.044,.293),(.188,1.634,.044,.245))
        z1,y1 = valley[2],low
        y2,d = (cross[1],nose['z']-cross[2]) if first else (sy,nose['z']-cowl_tip[2])
        def hood(z):
            if z<z1:
                return centre[1]+(y1-centre[1])*(z-centre[2])/(z1-centre[2])
            return y1+(y2-y1)*(z-z1)/(nose['z']-d-z1)
        foot = (w+.036,hood(z)-.006,z)
        lip = (w,hood(z)+rise,z-.027)
        root_edge = (w*.72,hood(z-run)-.003,z-run)
        face('paint',flip(lip),lip,root_edge,flip(root_edge))
        face('paint',foot,root_edge,lip,both=True)
        face('trim',flip(foot),foot,lip,flip(lip))
        face('paint',flip(foot),flip(root_edge),root_edge,foot)

        # Round lower lamps, a separate material so they do not move the main beams.
        x,y,r = choose((584,354,42),(617,375,51),(645,408,58))
        face('fog',*[end(x+r*math.cos(i*math.pi/4),y+r*math.sin(i*math.pi/4),9) for i in range(8)],both=True)
        plate = 720 if first else 765
        band('grille',back,[(236,plate-63,plate+63)])
        band('metal',back,[(268,plate+67,plate+94)],8)
        if first:
            band('grille',back,[(130,305,333),(318,239,333),(558,239,333),(619,279,324)])
        else:
            band('grille',back,[(115,319,454),(336,342,454),(587,342,454),(648,376,436)])
        low = round(profile['sill']*1000)
        flat_mm = round(profile['rearProfile']['curve'][0]*1000)
        for left,right in ((132,flat_mm),(flat_mm,round(body[0][1]*1000))):
            face('grille',back(left,low+3),back(left,low+choose(40,56,56)),back(right,low+choose(40,56,56)),back(right,low+3),both=True)
        # Fine dark lip along the front valance, stepped at each flat.
        h = round(profile['frontSill']*1000)
        band('grille',end,[(round(x*1000),h,h+choose(38,42,38)) for x,_ in nose['bumper'][:3]],4)
        # The short wing follows the contrasting roof. The root overlaps the
        # header, leaving the whole roof and backlight intact when removed.
        za,ya = profile['roofline'][-2]
        span,chord = (.505,.172) if first else (.575,.225)
        if first:
            ya -= .038
        tip = ya+(.041 if first else .061)
        points = [(span,ya-.023,za+.051),(span,ya+.017,za+.051),
                  (span-.041,tip,za-chord),(span-.041,tip-.025,za-chord)]
        for p,q in zip(points,points[1:]+points[:1]):
            face('wing',flip(p),p,q,flip(q))
        face('wing',*points[::-1],both=True)

    # Six-sided mirror backs, coloured caps and a closed triangular stalk.
    x,y,z = choose((.881,.955,.395),(.879,.989,.405),(.879,.998,.404))
    def point(a,b,c):
        return (x+a,y+b,z+c)
    rim = [point(dx,dy,-.041-.23*dx+.15*dy) for dx,dy in
           [(-.088,-.019),(-.063,.063),(.034,.079),(.087,.029),(.069,-.052),(-.028,-.068)]]
    face('mirror',*rim,both=True)
    cap = [point(-.047,-.014,.071),point(-.035,.044,.064),
           point(.039,.052,.049),point(.048,-.019,.059)]
    for i,(j,k) in enumerate(((0,1),(1,2),(2,2),(2,3),(3,3),(3,0))):
        face('housing',rim[(i+1)%6],rim[i],cap[k],both=True)
        if k!=j:
            face('housing',rim[i],cap[j],cap[k],both=True)
    face('housing',*cap[::-1],both=True)
    if last:
        # Attach to the door reveal below the edge of the single side pane.
        base = [(.707,.914,z-.027),(.707,.962,z+.046),(.707,.914,z+.085)]
    else:
        base = [(xf-.04,y-.063,z-.027),(xf-.04,y-.063,z+.085),(xf-.04,y+.021,z+.046)]
    for i in range(3):
        face('trim',point(-.024,-.016,.008),base[i],base[(i+1)%3],both=True)
    face('trim',*base[::-1],both=True)

    # Move the hatch inboard ahead of the bumper. Apply the same rake to
    # the entire lamp band, including the seams on the quarters and plate.
    # Leave the rear glass, bumper crown and wheel housing fixed.
    rows = profile['rearProfile']['rows']
    top,waist,bottom = [r[0] for r in rows[1:4]]
    old_half = body[0][1]
    rear_flat,old_step = profile['rearProfile']['curve']
    old_slope = (profile['rearProfile']['corner']-old_step)/(body[1][1]-old_half)
    step,slope,rake = choose((.073,.661,.339),(.082,.706,.365),(.093,.729,.311))
    def hatch(tag,p):
        x,y,z = p
        if z> -1.36 or tag not in ('paint','tail','metal','grille'):
            return p
        w = abs(x)
        old = interpolate(rows,y) if rows[-1][0]<=y<=rows[0][0] else 0
        d = max(0,min(w,old_half)-rear_flat)/(old_half-rear_flat)
        outer = max(0,w-old_half)
        offset = z-body[0][0]-old-old_step*d-old_slope*outer
        if abs(offset)>.0001 and tag not in ('metal','grille'):
            return p
        if y>top:
            return p
        if y==top and w>.731:
            w = choose(.752,.718,.757)
        if w>.74 and y<=bottom:
            w = choose(.744,.734,.778) - (.035 if y<bottom else 0)
        if w>.78 and y==waist:
            w = choose(.828,.803,.843)
        inset = max(0,y-bottom)*rake if y>bottom else old
        return (math.copysign(w,x),y,body[0][0]+inset+step*d+slope*max(0,w-old_half)+offset)

    def sculpt(tag,p):
        x,y,z = hatch(tag,p)
        w = abs(x)
        # Narrow end of each wheel opening, and the section behind the
        # crest. Keep the highest point over each tyre at stock width.
        if tag in ('paint','trim') and w>.739:
            if z < -1.45 and y<.67:
                limit = choose(1.527,1.487,1.514)
                if y!=bottom and z>=body[1][0]-.0001 and abs(x)>.75:
                    w -= max(0,-z-limit)*choose(.285,.323,.32)
            if z>1.42 and y<.7 and y not in (edge_y,seat_y) and z<body[-2][0]+.001 and w>.77:
                w -= max(0,z-1.443)*choose(.095,.116,.075)
        if y>1.20 and tag in ('glass','roof','frame','hardtop'):
            if first and w>.55:
                w -= .054 if w>.62 else .046
                y -= (.032 if z>0 else .04) if y>1.36 else .025
            if w==0 and z>.4:
                y=choose(1.332,1.321,1.322)
            if w==0 and z< -1.17:
                y=choose(1.321,1.322,1.327)
        return (math.copysign(w,x),y,z)

    faces = [(tag,tuple(sculpt(tag,p) for p in t)) for tag,t in faces]
    # Fit one plane on each long roof shoulder. At either end meet
    # the curved glazing with a centre panel and a flat corner panel.
    cap = {p for tag,tri in faces if tag=='roof' for p in tri if p[0]>=0}
    apex = max(cap,key=lambda p:p[1])
    aft,fore = sorted((p for p in cap if p[0]>.55),key=lambda p:p[2])
    side_plane = normal(apex,aft,fore)
    roof_map = {}
    for sign,end_point in ((1,fore),(-1,aft)):
        rim = [p for p in cap if p[2]*sign>.27]
        peak = next(p for p in rim if not p[0])
        mid = next(p for p in rim if p[0]==.431)
        corner = max(rim,key=lambda p:p[1])
        x,y,z = corner
        x -= (Vector(corner)-Vector(apex)).dot(side_plane)/side_plane.x
        roof_map[corner] = (x,y,z)
        z = choose(.401,.402,.387) if sign>0 else choose(-1.252,-1.25,-1.315)
        roof_map[mid] = (mid[0],height(peak,end_point,roof_map[corner],mid[0],z),z)
    roof_map.update({flip(p):flip(q) for p,q in list(roof_map.items())})
    faces = [(g,tuple(roof_map.get(p,p) for p in t)) for g,t in faces]

    # Terminate the bumper return at the adjacent floor corner.
    floor = {p for g,t in faces if g=='paint' for p in t
             if p[1]==profile['sill'] and p[0]>.69 and abs(p[2]-body[1][0])<.018}
    a,b = sorted(floor)
    move = {a:b,flip(a):flip(b)}
    faces = [(g,tuple(move.get(p,p) for p in t)) for g,t in faces]
    faces = [(g,t) for g,t in faces if len(set(t))==3]
    # One planar lower door between the two flares. Lay the arch-to-door
    # strips out locally, avoiding a long diagonal across both wheel wells.
    belt = rows[2][0]
    side_width = body[3][1]-choose(.015,.022,.0135)
    door_pitch = .066
    def door(t):
        return all(y<=belt and -1.45<z<(1.53 if first else 1.50) and x>.75 for x,y,z in t)
    pieces = [t for tag,t in faces if tag=='paint' and door(t)]
    boundary = {(a,b) for t in pieces for a,b in zip(t,t[1:]+t[:1])}
    loop = {a:b for a,b in boundary if (b,a) not in boundary}
    order = [next(q for q in loop if q[1]==belt and q[2]<-1)]
    while len(order)<len(loop):
        order.append(loop[order[-1]])
    assert len(order)==14 and len(pieces)==12
    shift = {}
    for i in (0,1,6,7,8,9,10,11):
        x,y,z = order[i]
        if i==0:
            z = order[11][2]+.047
        shift[order[i]] = (side_width+(y-belt)*door_pitch,y,z)
    for i in (12,13):
        x,y,z = order[i]
        shift[order[i]]=(body[1][1],y,z)
    # Continue the same shoulder plane across the painted door.
    for station in (2,3):
        x,y,z = shoulder(station)
        shift[(x,y,z)] = (side_width-(y-belt)*taper+(.012 if first and station==2 else 0),y,z)
    shift.update({flip(p):flip(q) for p,q in list(shift.items())})
    faces = [(tag,tuple(shift.get(p,p) for p in t)) for tag,t in faces
             if not (tag=='paint' and (door(t) or door(tuple(flip(p) for p in t))))]
    for row in ((0,1,6,11),(11,6,7,10),(10,7,8,9),
                (1,2,5,6),(2,3,4,5),(11,12,0),(12,13,0)):
        face('paint',*(shift.get(order[i],order[i]) for i in row),both=True)

    # Connect the lower arch lip directly to the bumper corner. The former
    # diagonal to the belt would pass through the convex wheel opening.
    def reflow():
        rim = sorted({p for g,t in faces if g=='paint' for p in t if p[0]>.71 and
                      p[1]==profile['sill'] and p[2]< -1.59},key=lambda p:p[2])
        base = rim[0]
        outer = max((p for g,t in faces if g=='paint' for p in t if p[1]==bottom and p[2]<-1.5))
        waist = max((p for g,t in faces if g=='paint' for p in t if p[1]==belt and p[2]<-1.5))
        ab = [t for g,t in faces if g=='paint' and base in t and waist in t]
        assert len(ab)==2,(code,ab,base,waist,outer)
        foot = next(p for t in ab for p in t if p not in (base,waist,outer))
        assert outer in set(ab[0]+ab[1]),(code,ab,outer)
        cover = {frozenset(t) for t in ab}
        faces[:] = [(g,t) for g,t in faces if g!='paint' or
                    frozenset((abs(x),y,z) for x,y,z in t) not in cover]
        face('paint',foot,base,outer,both=True)
        face('paint',foot,outer,waist,both=True)
    reflow()

    # At floor level the returns turn in at the wheel wells. Re-cut each
    # concave outline in its own plane, keeping the existing lower seam.
    for direction,level in [(1,profile['frontSill']),(-1,profile['sill'])]:
        if direction<0:
            # Span the exhaust recess with the low floor between the liners.
            # The upturned corners terminate at the sides of that rectangle.
            def floor_panel(t):
                return all(y==level and z< -1.59 for x,y,z in t)
            patches = [t for g,t in faces if g in ('paint','trim') and floor_panel(t)]
            pts = sorted({p for t in patches for p in t if p[0]>0},key=lambda q:(q[2],-q[0]))
            assert len(pts)==5 and len(patches)==8,(code,pts,len(patches))
            a,b,c,d,e = pts
            faces = [(g,t) for g,t in faces if t not in patches]
            face('paint',flip(a),a,e,flip(e))
            face('paint',a,b,e,both=True)
            face('trim',b,c,e,both=True)
            face('trim',c,d,e,both=True)
            continue
        patches = [t for g,t in faces if g=='paint' and all(y==level and z>1.45 for x,y,z in t)]
        links = {(p,q) for t in patches for p,q in zip(t,t[1:]+t[:1])}
        boundary = {p:q for p,q in links if (q,p) not in links}
        ring = [min(boundary)]
        while len(ring)<len(boundary):
            ring.append(boundary[ring[-1]])
        assert len(ring)==len(patches)+2
        faces[:] = [(g,t) for g,t in faces if g!='paint' or t not in patches]
        coords = [Vector(p) for p in ring]
        for i,j,k in geometry.tessellate_polygon([coords]):
            if (coords[j]-coords[i]).cross(coords[k]-coords[i]).y>0:
                j,k=k,j
            face('paint',ring[i],ring[j],ring[k])

    if not last:
        side_trim()

    # The wheel opening and the lamp share the outside panel. Re-cut its
    # interior diagonals in lens coordinates after the shoulder has moved.
    def seat_panel(t,front,inner):
        if any(p[0]<=0 for p in t):
            return False
        knee = bend if front else old_half
        for x,y,z in t:
            if (inner and x>knee) or (not inner and x<knee):
                return False
            if front:
                surface = seat(x,y)[2]
                if x<stripe(y)-1e-6 or y<seat_y:
                    return False
            else:
                surface = body[0][0]+step*(min(x,knee)-rear_flat)/(knee-rear_flat)+slope*max(0,x-knee)+rake*(y-bottom)
                if x<rear_flat or y<bottom or y>top:
                    return False
            if abs(surface-z)>.000002:
                return False
        return True

    # The first two generations have an apron between the recessed
    # tail panel and the leading edge of the bumper. Reuse the middle
    # hatch station and split the return beside each wheel.
    ledge_y = choose(.592,.608,0)
    setback,gradient,wrap,angle = choose((.017,.256,.082,.845),(.029,.328,.085,.838),(0,0,0,0))
    def lamp_plane(x,y):
        u = min(1,max(0,(x-rear_flat)/(old_half-rear_flat)))
        return body[0][0]+setback+gradient*(y-bottom)+wrap*u+angle*max(0,x-old_half)

    waist_y = rows[2][0]
    relocate = {}
    for front in (True,False):
        for inner in (True,False):
            panels = [t for tag,t in faces if tag=='paint' and seat_panel(t,front,inner)]
            edges = {(a,b) for t in panels for a,b in zip(t,t[1:]+t[:1])}
            loop = {a:b for a,b in edges if (b,a) not in edges}
            points = [min(loop)]
            while loop:
                q = loop.pop(points[-1])
                if q==points[0]:
                    break
                points.append(q)
            assert not loop and len(points)==len(panels)+2, (code,front,inner)
            patch = {frozenset(t) for t in panels}
            def retain(t):
                return frozenset((abs(x),y,z) for x,y,z in t) not in patch
            faces = [(tag,t) for tag,t in faces if tag!='paint' or retain(t)]
            if not front and not last:
                bottom_row = sorted(p for p in points if p[1]==bottom)
                lo,hi = bottom_row
                bases = []
                for q in bottom_row:
                    if q[0]==rear_flat:
                        r = next(j for j in points if j[0]==rear_flat and j[1]==waist_y)
                        points.remove(r)
                    else:
                        w = old_half if q[0]==old_half else choose(.756,.742,0)
                        r = (w,ledge_y,lamp_plane(w,ledge_y))
                        if q[0]>old_half:
                            edge = next(j for j in points if j[1]==waist_y)
                            split_edge(q,edge,r)
                            split_edge(flip(q),flip(edge),flip(r))
                    points[points.index(q)] = r
                    bases.append(r)
                face('paint',lo,bases[0],bases[1],hi,both=True)
                for q in points:
                    x,y,z = q
                    if y==waist_y and x==rear_flat:
                        y=ledge_y
                    if y==top and x>old_half:
                        x=choose(.717,.696,0)
                    if y==waist_y and x>old_half:
                        x=choose(.809,.771,0)
                    # Round the bottom corner independently of the tall inner edge.
                    if first and (x,y)==(.603,.645):
                        x=.571
                    relocate[q]=(x,y,lamp_plane(x,y))

            coords = [Vector((*relocate.get(q,q)[:2],0)) for q in points]
            for i,j,k in geometry.tessellate_polygon([coords]):
                if ((coords[j]-coords[i]).cross(coords[k]-coords[i]).z>0)!=front:
                    j,k=k,j
                face('paint',points[i],points[j],points[k],both=True)

    if not last:
        lip = next(p for g,t in faces if g=='paint' for p in t if p[0]==old_half and p[1]==yr)
        relocate[lip]=(old_half,yr,max(lip[2],lamp_plane(old_half,top)+.007))
        relocate.update({flip(p):flip(q) for p,q in list(relocate.items())})
        def recess(tag,p):
            x,y,z=p
            if tag in ('grille','metal') and z< -1.5 and y>ledge_y:
                z+=setback+(gradient-rake)*(y-bottom)
                return x,y,z
            return relocate.get(p,p)
        faces=[(tag,tuple(recess(tag,p) for p in tri)) for tag,tri in faces]

    # The painted valance kicks up just behind each wheel. Taper out
    # before the exhaust recess and carry the lower trim up with it.
    def lower_return(p):
        x,y,z = p
        if z < body[1][0]+.004 and y<.50:
            r = max(0,(abs(x)-rear_flat)/(old_half-rear_flat))
            y += choose(.027,.047,.026)*r*max(0,1-(y-profile['sill'])/.31)
        if z < -1.5 and abs(x)<=old_half and y<bottom:
            # Fold the lower panel and its inset together about the same edge.
            z += choose(.021,.024,.023)*(bottom-y)/(bottom-profile['sill'])
        if z>body[-2][0]+.004 and y<.4:
            r = max(0,(abs(x)-front_row[0][0])/(front_row[-1][0]-front_row[0][0]))
            y += choose(.032,.038,.025)*r*max(0,1-(y-profile['frontSill'])/.2)
        return x,y,z
    faces = [(g,tuple(lower_return(p) for p in t)) for g,t in faces]

    if last:
        # Build the F56 from its own roof, lens and bumper sections.
        f56 = run_path(str(root / 'mini/f56.py'))
        f56['reshape'](faces,profile,face,works)
        side_trim()

    export_body(code,profile,faces)


def export_body(code,profile,faces):
    first = code=='r53'
    # Closed housing, glass, scoop, painted shell, arches, roof and wing.
    shell = {'paint','trim','roof','hardtop','glass','head','tail','wing','frame','mirror','housing','surround'}
    if code=='f56jcw':
        shell.add('red')  # The grille rail and reflectors share edges with the ducts.
    edges = Counter((p,q) for tag,tri in faces if tag in shell for p,q in zip(tri,tri[1:]+tri[:1]))
    open_edges = [e for e in edges if edges[e]!=1 or edges[e[::-1]]!=1]
    assert not open_edges, (code,len(open_edges),open_edges[:4])

    # Blender Z-up, nose along -Y. Preserve the surface diagonals on export.
    points, polys, groups = {}, [], []
    for tag,tri in faces:
        verts = tri
        polys.append([points.setdefault((x,-z,y),len(points)) for x,y,z in verts])
        groups.append(tag)
    mesh = bpy.data.meshes.new(code)
    mesh.from_pydata(list(points),[],polys)
    mesh.update()
    assert not mesh.validate(verbose=True)
    obj = bpy.data.objects.new(code,mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.region_3d.view_distance = 5.8
            view.region_3d.view_location = (0,0,.7)
    for tag,rgb in colors.items():
        mat = bpy.data.materials.new(tag)
        if tag=='paint':
            rgb={'r53':'b71c28','r56':'1476b7','f56':'ed9615',
                 'r56jcw':'ecebe3','f56jcw':'153730'}[code]
        if tag in ('roof','hardtop','wing','housing') and not first:
            rgb='ba1724' if code=='f56jcw' else '21242a'
        mat.diffuse_color = [pow(v/255,2.2) for v in bytes.fromhex(rgb)]+[1]
        mesh.materials.append(mat)
    for poly,tag in zip(mesh.polygons,groups):
        poly.material_index = list(colors).index(tag)
        assert poly.area>1e-10,(code,tag,poly.index,faces[poly.index])
    triangles = finish(code,mesh,shell)
    result = dict(xyz=[round(t*1000,3) for v in mesh.vertices for t in (v.co.x,v.co.z,-v.co.y)])
    for tag,indices in triangles:
        result.setdefault(tag,[]).extend(indices)
    record = {key:profile[key] for key in ('sill','body','cabin','roofline','sideGlass')}
    record['mesh'] = result
    counts = {tag:len(idx)//3 for tag,idx in result.items() if tag!="xyz"}
    print(code,sum(counts.values()),counts)
    export_module(code,record)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),check_existing=False)


def finish(code, mesh, shell):
    """Keep planar panels editable. Triangulate a copy for the game."""
    import bmesh
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()
    joins = []
    for e in bm.edges:
        if not (e.is_manifold and e.is_contiguous):
            continue
        a,b = e.link_faces
        if a.material_index==b.material_index and (a.normal-b.normal).length<1e-4:
            joins.append(e)
    bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
    unused = [v for v in bm.verts if len(v.link_edges)==2 and
              sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1e-5]
    if unused:
        bmesh.ops.dissolve_verts(bm,verts=unused)
    bm.normal_update()
    assert all(len(f.verts)==len(set(f.verts)) for f in bm.faces)
    for f in bm.faces:
        assert max(abs((v.co-f.verts[0].co).dot(f.normal)) for v in f.verts)<1e-5, (f.index,len(f.verts))
    bm.verts.index_update()
    bm.to_mesh(mesh)
    mesh.update()
    print(code.upper()+' editable hull:',len(mesh.vertices),'vertices,',len(mesh.polygons),'faces')
    assert not mesh.validate(verbose=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    # Decals have open edges. Every structural edge must still have a
    # mate with opposite winding, including after the coplanar joins.
    for e in bm.edges:
        if any(mesh.materials[f.material_index].name in shell for f in e.link_faces):
            assert e.is_manifold and e.is_contiguous, ('open seam',e.index)
    # Consistent winding alone can leave a whole component facing inwards.
    pending = {f for f in bm.faces if mesh.materials[f.material_index].name in shell}
    while pending:
        stack = [pending.pop()]
        origin = stack[0].verts[0].co
        volume6 = 0
        while stack:
            f = stack.pop()
            a,b,c = (v.co-origin for v in f.verts)
            volume6 += a.dot(b.cross(c))
            for e in f.edges:
                for other in e.link_faces:
                    if other in pending:
                        pending.remove(other)
                        stack.append(other)
        assert volume6>0, ('inward-facing component',tuple(origin))
    assert all(v.link_faces for v in bm.verts)
    triangles = []
    for f in bm.faces:
        assert len(f.verts)==3 and f.calc_area()>1e-4, ('sliver in m²',f.index, f.calc_area())
        tag = mesh.materials[f.material_index].name
        triangles.append((tag,tuple(v.index for v in f.verts)))

    # The detachable spoiler and the two mirror stalks enter their mounts.
    # No other component may cut through an unrelated face, even underneath.
    bm.faces.index_update()
    bm.faces.ensure_lookup_table()
    def mounted_on(i,j):
        tag,other = triangles[i][0],triangles[j][0]
        if tag=='wing':
            return other in ('roof','hardtop','frame')
        return (tag=='trim' and other in ('paint','frame','housing') and
                all(.85<v.co.z<.99 and -.55<v.co.y<-.34 for v in bm.faces[i].verts))
    tree = BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j and not mounted_on(i,j) and not mounted_on(j,i):
            assert not set(bm.faces[i].verts).isdisjoint(bm.faces[j].verts), (
                'intersecting panels',[(triangles[k][0],[tuple(round(c*1000,1) for c in v.co) for v in bm.faces[k].verts]) for k in (i,j)])
    bm.free()
    return triangles


for code,model in data.items():
    build(code,**model)
