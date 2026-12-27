"""BNR32 in game-space millimetres. Each strip runs from centre to flank."""
from math import cos, sin, pi


def lamp_band(face, tag, bottom, top, lenses, project, corner=None):
    """Constrain the skin triangulation to both the lens outlines and panel folds."""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt

    # Split the lens edges at the bumper station planes before triangulating.
    # Mapping all triangles through the same function welds the painted edge.
    vertices = list(bottom + top)
    edges = [(i,i+len(bottom)) for i in range(1,len(bottom)-1)]
    loops = []
    def vertex(x,y):
        point = project(x,y)
        if point not in vertices:
            vertices.append(point)
        return vertices.index(point)

    for outline in lenses:
        loop = []
        for a,b in zip(outline,outline[1:]+outline[:1]):
            loop.append(vertex(*a))
            cuts = [(x-a[0])/(b[0]-a[0]) for x,_,_ in bottom[1:-1]
                    if min(a[0],b[0])<x<max(a[0],b[0])]
            for t in sorted(cuts):
                loop.append(vertex(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])))
        loops.append(loop)
    xy = [Vector(p[:2]) for p in vertices]
    n = len(bottom)
    boundary = list(range(n))+list(reversed(range(n,n+len(top))))
    if corner:
        boundary.insert(n,len(vertices))
        xy.append(Vector(corner[:2]))
        vertices.append(corner)
    _,_,tris,ids,_,regions = delaunay_2d_cdt(xy,edges,[boundary,*loops],0,.0001)
    for tri,region in zip(tris,regions):
        if 0 not in region:
            continue
        assert all(ids[j] for j in tri), 'Lens crosses panel boundary'
        points = [vertices[ids[j][0]] for j in tri]
        face(tag if len(region)>1 else 'paint',(0,0,1 if tag=='head' else -1),*points)


def build(c, face, strip):
    from blender_shell import plane_height
    X, Y, down = (1,0,0), (0,1,0), (0,-1,0)
    w, axle = c.size[1]/2, c.size[3]/2
    lower = dict(c.lower)
    belt = [(x,y,z) for (z,y),x in zip(c.belt,(822,816,815,780),strict=True)]

    # Three longitudinal folds. The lower quarter, flare and shoulder
    # each lie on a plane up to the start of the tail taper.
    def quarter(y,z):
        if y<=740:
            x = 873+.046*(y-740)
        elif y<=816:
            x = 873-17*(y-740)/76
        else:
            x = 856-32*(y-816)/110
        # Below the bumper break the lower valance tucks under the arch.
        if z<=-1652.5:
            x -= .15*max(0,458-.10*(z+1668)-y)
        return x+.112*min(0,z+1652.5),y,z

    tail_corner = quarter(740,-2110)

    def bumper(front):
        # Each row shares its setback across the inner planes.
        # The outer panel sweeps around to meet the wheel arch.
        if front:
            xs, cuts = [0,225,448,690,766], [0,5,59,164,228]
            rows = [(166,65),(207,86),(425,0),(533,5),(548,38),(685,72)]
            z, extent, sign = 1840, 2255, 1
        else:
            xs, cuts = [0,355,765], [0,12,56]
            rows = [(293,120),(380,42),(510,0),(606,12),(628,49),(816,55),(926,116)]
            z, extent, sign = -1946, 2290, -1
        direction = (0,0,sign)

        def point(j,x,y,offset=0):
            (a,r),(b,t) = rows[j:j+2]
            if x>xs[-1]:
                return x,y,sign*(extent-cuts[-1]-sweep*(x-xs[-1])-r-(t-r)*(y-a)/(b-a))
            i = next(i for i,v in enumerate(xs[1:]) if x<=v)
            d = cuts[i]+(cuts[i+1]-cuts[i])*(x-xs[i])/(xs[i+1]-xs[i])
            return x,y,sign*(extent-d-r-(t-r)*(y-a)/(b-a)+offset)

        def inset(tag,j,poly):
            for l,r in zip(xs,xs[1:]):
                pts = poly
                for edge,k in ((l,1),(r,-1)):
                    result = []
                    for i,p in enumerate(pts):
                        q = pts[i-1]
                        if (p[0]-edge)*(q[0]-edge)<0:
                            result.append((edge,p[1]+(q[1]-p[1])*(edge-p[0])/(q[0]-p[0])))
                        if k*(p[0]-edge)>=0:
                            result.append(p)
                    pts = result
                face(tag,direction,*((on_lamp(x,y,2) if front and j==4 else point(j,x,y,2)) for x,y in pts))

        grid = []
        for j,(y,_) in enumerate(rows):
            row = [point(max(0,j-1),x,y) for x in xs]
            grid.append(row)
        # Extend each bumper plane to the flank. A fixed Z here would
        # twist the outer quads, making a diagonal visible under raking light.
        tangent, taper = (1500,.165) if front else (1652.5,.14)
        corner = w-taper*(abs(z)-tangent)
        bottom = 65 if front else 120+66*78/87
        sweep = (extent-cuts[-1]-bottom-abs(z))/(corner-xs[-1])
        edge = []
        for j,(y,d) in enumerate(rows):
            if not front and j==0:
                y = lower[z]
                d += (293-y)*78/87
            # Intersection of the plan taper with the swept bumper face.
            x = (w-taper*(extent-cuts[-1]-d+sweep*xs[-1]-tangent))/(1-taper*sweep)
            depth = sign*(extent-cuts[-1]-d-sweep*(x-xs[-1]))
            edge.append((x,y,depth) if front else quarter(y,depth))
        assert abs(edge[0][2]-z)<.001
        for row,p in zip(grid,edge):
            row.append(p)
        # BNR32-3: the lamp plane has its own sweep and rake above the bumper.
        if front:
            spans = [*xs,828]
            depths = [2162,2135,2067,1952,1878,1784]
        def on_lamp(x,y,offset=0):
            if front:
                i = next(i for i,r in enumerate(spans[1:]) if x<=r)
                t = (x-spans[i])/(spans[i+1]-spans[i])
                return x,y,depths[i]+t*(depths[i+1]-depths[i])+(685-y)*62/101+offset
            # The rear lamp panel sweeps further inboard than the bumper.
            # At its inner and outer ends the CAD side view gives Z ≈ −2238 / −2164.
            if not front and x>=355:
                return x,y,-2238+70*(x-355)/410+6*(y-722)/188
            return point(4,x,y)
        if front:
            for row in grid[4:6]:
                row[:] = [on_lamp(x,row[0][1]) for x in spans]
            grid[5][2:4] = [on_lamp(x,693) for x in xs[2:4]]
            grid[5][4] = on_lamp(766,694)
            # Blend the lamp corner into the rising fender shoulder.
            grid[5].insert(-1,(825,715,1769))
            grid[5][-1] = on_lamp(828,704)
            edge[4:6] = [grid[4][-1],grid[5][-1]]
        else:
            for row in grid[4:6]:
                for i in (1,2):
                    row[i] = on_lamp(*row[i][:2])
        for j,(a,b) in enumerate(zip(grid,grid[1:])):
            if j==4:
                continue
            if front and j==0:
                strip('grille',direction,a[:-1],b[:-1])
                face('paint',direction,a[-2],a[-1],b[-1],b[-2])
            else:
                strip('paint',direction,a,b)
        if front:
            lamp_band(face,'head',grid[4],grid[5],[c.head],on_lamp)
            # Nissan Heritage 210: expose two body-colour bars between
            # three openings, following the rake of the shared lamp plane.
            for lo,hi in ((570,614),(623,648),(657,683)):
                inset('grille',4,[(0,lo),(296+.34*(lo-550),lo),
                                   (296+.34*(hi-550),hi),(0,hi)])
            inset('grille',1,[(0,251),(353,251),(341,409),(0,409)])
            # Nissan Heritage 210: the body-colour bridge between the two
            # brake duct slots is part of the bumper. Leave it exposed.
            inset('grille',1,[(478,281),(683,281),(689,326),(481,326)])
            inset('grille',1,[(482,344),(689,344),(686,394),(485,394)])
            # One plain front plate, following the slight rake of the mount.
            face('metal',direction,(-165,304,2240),(165,304,2240),
                 (165,469,2269),(-165,469,2269),both=False)
            lamp = on_lamp(554,617)
        else:
            circles = [[(x+r*cos(i*pi/6),y+r*sin(i*pi/6)) for i in range(12)] for x,y,r in c.tail]
            lamp_band(face,'tail',grid[4],grid[5],circles,on_lamp,tail_corner)
            inset('grille',1,[(0,389),(244,389),(251,510),(0,510)])
            inset('grille',2,[(0,510),(251,510),(246,546),(0,546)])
            lamp = on_lamp(750,712)
        floor = (0,lower[z],z)
        for a,b in zip(grid[0],grid[0][1:]):
            face('trim',down,floor,a,b)
        return grid[-1],edge,lamp

    nose,front,head = bumper(True)
    deck,rear,signal = bumper(False)
    # Flared arch returns around the two factory tyre envelopes. The
    # wheel well, painted lip and outer fender share their boundary loops.
    arches = []
    for sign,dz in ((1,379),(-1,345)):
        z = sign*axle
        a,b = z+dz,z-dz
        arc = [(852 if sign>0 else 845,lower[a],a)]
        brow = []
        steps = 8 if sign>0 else 12
        for i in range(steps+1):
            t = pi*i/steps
            az = z+dz*cos(t)
            # BNR32-3 plan half-widths at the nine front lip stations.
            ax = (851,855,864,873,877,876,874,871,871)[i] if sign>0 else w
            arc.append((ax,352+354*sin(t),az))
            bz = z+(dz+28)*cos(t)
            brow.append((857-max(0,bz-axle)*.064,365+361*sin(t),bz))
        arc.append((845 if sign>0 else w,lower[b],b))
        if sign<0:
            # Set the lip only a few mm proud of the fender, not a
            # second angular ridge above it.
            brow = [quarter(h,-1652.5 if i==10 else p) for i,(_,h,p) in enumerate(brow)]
            arc = [(min(w,quarter(h,p)[0]+6.5),h,p) for _,h,p in arc]
            arc[0] = (841,*arc[0][1:])
            arc[1] = (851,*arc[1][1:])
            brow[0] = (845,322-.008*brow[0][2],brow[0][2])
            brow[1] = (860,*brow[1][1:])
            arc[2] = (866,*arc[2][1:])
        arches.append((arc,brow))
        # Keep the painted lip, but span the unseen inner well with a box.
        inner = [(365,lower[a],a),(365,735,a),(365,735,b),(365,lower[b],b)]
        if sign>0:
            face('trim',(0,0,-1),arc[0],arc[1],inner[1],inner[0])
        else:
            returns = [(856,257-.008*a,a),(856,279-.008*a,a),(852,300-.008*a,a)]
            for u,v in zip([arc[0],*returns],[*returns,arc[1]]):
                face('trim',(0,0,-1),u,v,inner[0])
            face('trim',(0,0,-1),arc[1],inner[1],inner[0])
        face('trim',(0,0,1),arc[-1],arc[-2],inner[2],inner[3])
        for i in range(1,steps+1):
            p,q = arc[i:i+2]
            face('trim',(0,-1,z-(p[2]+q[2])/2),p,q,inner[1 if i<=steps//2 else 2])
        face('trim',down,inner[1],inner[2],arc[1+steps//2])
        face('trim',X,*inner)
        face('trim',down,inner[0],inner[-1],(-365,*inner[-1][1:]),(-365,*inner[0][1:]),both=False)
        strip('paint',X,arc[1:-1],brow)

    (f,fb),(r,rb) = arches
    mid = (840,lower[0],0)
    for a,b in ((front[0],f[0]),(rear[0],r[-1])):
        ib = (365,*b[1:])
        face('trim',down,a,b,ib)
        face('trim',down,a,ib,(0,*a[1:]))
        face('trim',down,ib,(-365,*b[1:]),(0,*a[1:]),both=False)
    for a,b in ((f[-1],mid),(mid,r[0])):
        ia,ib = (365,*a[1:]),(365,*b[1:])
        face('trim',down,a,b,ib,ia)
        face('trim',down,ia,ib,(-365,*ib[1:]),(-365,*ia[1:]),both=False)

    # DXF BNR32-2: lower skirt, undercut, rub strip and upper door crease.
    # The rocker rises towards the rear.
    def door(foot):
        x,y,z = foot
        z -= 60 if z>0 else -60 if z<0 else 0
        rise = -.008*z
        return [foot,(856,257+rise,z),(856,279+rise,z),(838,300+rise,z),
                (831,322+rise,z),(844,450+rise,z),(851,456+rise,z),
                (851,468+rise,z),(846,474+rise,z),(856,785-.025*z,z)]
    left,centre,right = map(door,(f[-1],mid,r[0]))
    # BNR32-2 door trailing edge. The lower sweep and the upper bow
    # are shared by the door skin and the start of the quarter flare.
    for i,d in enumerate((471,486,567,569,571,574),3):
        x,y,z = right[i]
        right[i] = (x,y+.008*(z+d),-d)
    knee = (838,397,-539)
    bow = (851,631,-587)
    right[-1] = (856,799,-578)
    # Only the foot and belt change slope at the door centre.
    face('paint',X,left[0],centre[0],left[1])
    face('paint',X,centre[0],right[0],right[1],left[1])
    strip('paint',X,left[1:5],right[1:5])
    face('paint',X,left[4],right[4],knee)
    face('paint',X,left[4],knee,right[5],left[5])
    strip('paint',X,left[5:9],right[5:9])
    face('paint',X,left[-2],left[-1],centre[-1])
    face('paint',X,left[-2],centre[-1],right[-1],bow)
    face('paint',X,left[-2],bow,right[-2])
    # Carry the return around the wheel opening into the door jamb.
    for arc,brow,panel in ((f[::-1],fb[::-1],left),(r,rb,right)):
        # Connect the arch lip to the inset door.
        if panel is right:
            # Wrap the sill into the jamb instead of pinching every fold
            # to the same vertex on the opening.
            sill_edge = (840,326.4,-550)
            strip('paint',X,panel[1:4],returns)
            face('paint',X,panel[3],panel[4],sill_edge)
            face('paint',X,panel[3],sill_edge,brow[0],returns[-1])
            face('paint',X,returns[-1],arc[1],brow[0])
            face('paint',X,panel[0],panel[1],returns[0])
        else:
            face('paint',X,arc[1],brow[0],panel[4])
            for a,b in zip(panel[:4],panel[1:5]):
                face('paint',X,arc[1],a,b)
        if panel is right:
            flare = [(848,397,-595),(856,468,-630),(862,631,-651)]
            face('paint',X,panel[4],knee,flare[0],sill_edge)
            face('paint',X,sill_edge,flare[0],brow[0])
            face('paint',X,knee,panel[5],flare[1],flare[0])
            face('paint',(0,0,-1),panel[5],panel[6],panel[7],panel[8])
            face('paint',X,panel[5],panel[8],flare[1])
            face('paint',X,brow[0],flare[0],flare[1],brow[1])
            continue
        face('paint',X,panel[4],brow[0],brow[1],panel[5])
        for a,b in zip(panel[5:8],panel[6:9]):
            face('paint',X,brow[1],a,b)
        if panel is left:
            face('paint',X,panel[8],brow[1],brow[2],panel[-1])
            face('paint',X,panel[-1],brow[2],brow[3],brow[4])
    rail = [front[-1],(857,750,axle),left[-1],centre[-1],right[-1],
            quarter(816,-axle),quarter(816,-1652.5),rear[-2]]
    face('paint',X,rail[1],rail[2],fb[4])
    face('paint',X,*front,rail[1],*reversed(fb[:5]),f[1],f[0])
    # Carry the arch crown into the tail in two strips. The rear return
    # starts at the vertical tangent of the wheel opening.
    crease = [quarter(740,-914),quarter(740,-axle),quarter(740,-1652.5),tail_corner]
    face('paint',X,right[8],bow,flare[2],flare[1])
    crown_start = (861,748,-650)
    face('paint',X,bow,rail[4],crown_start,flare[2])
    face('paint',X,rail[4],crease[0],crown_start)
    face('paint',X,crown_start,crease[0],flare[2])
    face('paint',X,flare[1],flare[2],crease[0],rb[1])
    face('paint',X,rb[1],rb[2],crease[0])
    face('paint',X,crease[0],crease[1],*reversed(rb[2:7]))
    face('paint',X,crease[1],crease[2],*reversed(rb[6:11]))
    face('paint',X,rb[10],crease[2],crease[3],rear[4],rear[2])
    face('paint',X,rb[10],rear[2],rb[11])
    face('paint',X,rb[11],rear[2],rear[1],rb[12])
    face('paint',X,rb[12],rear[1],rear[0],r[-1])
    face('paint',X,rb[12],r[-1],r[-2])
    face('paint',X,rear[2],rear[3],rear[4])
    strip('paint',X,rail[4:],crease)
    shoulder = [belt[0],(833,806,axle),belt[1],(813,902,0),
                quarter(916,-axle),quarter(920,-1652.5),deck[-1]]
    strip('paint',X,rail[:4],shoulder[:4])
    q = (822,909,rail[4][2])
    strip('paint',X,rail[3:], [shoulder[3],q,*shoulder[4:]])
    # One flush pull per side on the long coupe door.
    def pull(y,z,depth):
        return (846+10*(y-474+.008*z)/(311-.017*z)+depth,y,z)
    face('trim',X,*(pull(y,z,3) for y,z in
                    [(750,-482),(777,-486),(786,-461),(784,-323),(775,-308),(748,-321)]))
    face('paint',X,*(pull(y,z,5) for y,z in
                     [(766,-469),(780,-461),(778,-326),(764,-327)]))
    waist = 748
    A,C = (waist,*belt[1][1:]),(waist,*belt[2][1:])
    base_f,base_r = (0,932,913),(0,982,-1655)
    # Screen centres and quarter-width stations from the CAD plan.
    front_line = [base_f,(350,927,888),(532,922,842),A]
    rear_line = [base_r,(350,979,-1620),(530,972,-1576),(655,965,-1516)]
    lip = [(0,760,1980),(702,709,1870)]
    ridge = [(0,866,1500),(345,863,1480),(722,814,1440),shoulder[1]]
    face('paint',Y,nose[0],nose[1],lip[0])
    face('paint',Y,nose[1],nose[2],lip[1],lip[0])
    face('paint',Y,nose[3],nose[4],lip[1],nose[2])
    face('paint',Y,nose[5],shoulder[0],lip[1],nose[4])
    face('paint',Y,nose[5],nose[-1],shoulder[0])
    strip('paint',Y,lip[:2],ridge[:2])
    face('paint',Y,lip[1],ridge[2],ridge[1])
    face('paint',Y,lip[1],shoulder[0],ridge[2])
    face('paint',Y,shoulder[0],shoulder[1],ridge[2])
    strip('paint',Y,ridge[:3],front_line[:3])
    face('paint',Y,ridge[2],ridge[3],shoulder[2],A,front_line[2])
    face('paint',Y,A,shoulder[2],shoulder[3],q,shoulder[4],C)
    face('paint',Y,shoulder[4],shoulder[5],C)
    strip('paint',Y,deck[:3],rear_line[:3])
    face('paint',Y,deck[2],deck[3],shoulder[5],C,rear_line[3],rear_line[2])
    # The side glass, window surround and roof rail share one side plane.
    # Measure the inward rake from the slightly rising sill.
    def side_window(z,y):
        sill = A[1]+(C[1]-A[1])*(z-A[2])/(C[2]-A[2])
        return waist-.55*(y-sill),y,z

    roof = [side_window(z,h-30) for z,h in c.roof]
    crown = [(0,h,z+offset) for (z,h),offset in zip(c.roof,[72,0,0,0,-52])]
    middle = [(350,h-9,z+offset) for (z,h),offset in zip(c.roof,[51,0,0,0,-22])]
    strip('roof',Y,crown,middle)
    strip('roof',Y,middle[1:-1],roof[1:-1])
    # Stop the glass inboard of both pillars. Close the scuttle to the A-pillar.
    screen = [(0,948,820),(350,942,801),(701,923,750)]
    strip('trim',Y,front_line[:3],screen)
    face('trim',Y,front_line[2],A,screen[-1])

    def windscreen(base,i,foot,centre,mid,corner):
        # The outer glass edge bends within the flat face of the pillar.
        rail = roof[i]
        def edge(x,z):
            return x,plane_height(foot,rail,base[-1],x,z),z
        bend,tip = edge(*mid),edge(*corner)
        direction = (0,0,1 if i==0 else -1)
        # Retain the longitudinal bow at the centre of each screen.
        for row in (base,[crown[i],middle[i],tip]):
            face('glass',direction,centre,row[0],row[1],bend)
            for a,b in zip(row[1:],row[2:]):
                face('glass',direction,bend,a,b)
        face('frame',direction,foot,base[-1],bend,rail)
        face('frame',direction,rail,bend,tip)
        j = 1 if i==0 else -2
        face('roof',Y,middle[i],tip,roof[j],middle[j])
        face('roof',Y,tip,rail,roof[j])
        return [base[-1],bend,tip]

    front_edge = windscreen(screen,0,A,(0,1122,522),(622,445),(523,148))
    rear_edge = windscreen(rear_line,-1,C,(0,1154,-1322),(575,-1217),(474,-948))
    outline = [A,*front_edge,*roof,*reversed(rear_edge),C]
    glass = [side_window(z,y) for z,y in c.glass]
    face('glass',X,*glass)
    face('frame',X,A,C,glass[-1],glass[0])
    face('frame',X,A,*roof,C,*reversed(glass))
    # Both mirror feet reach the painted window sill.
    mirror = [(750,905,365),(966,914,360),(987,1008,356),(797,1016,358)]
    face('mirror',(0,0,-1),*mirror)
    for i,d in enumerate((down,X,Y,(-1,0,0))):
        face('housing',d,mirror[i],mirror[(i+1)%4],(841,958,491))
    face('housing',X,mirror[0],mirror[3],(741,914,457),(741,914,375))
    return lower[0],waist,A,C,screen[0],roof,outline,head,signal,rail,shoulder


def factory_wing(spec,face):
    """Sweep the stock blade through the shoulder and into the two feet."""
    from mathutils import Vector
    centre,blade,bend,foot = [[tuple(p) for p in spec[key]] for key in ('centre','blade','bend','foot')]

    def join(a,b):
        for i in range(len(a)):
            j = (i+1)%len(a)
            for p,q,r in ((a[i],b[i],b[j]),(a[i],b[j],a[j])):
                if q==r:
                    continue
                normal = (Vector(q)-Vector(p)).cross(Vector(r)-Vector(p))
                face('wing',normal,p,q,r)

    # The lip crease ends at the bend. It does not need to run down
    # the flat outer wall or through the hidden base of the foot.
    join(centre,blade)
    join(blade,bend)
    join(bend,[foot[0],foot[1],foot[1],foot[2],foot[3]])
    face('wing',(0,-1,0),*foot)

    # The stays keep their full rear silhouette with a triangular section.
    x0,x1,z0,z1 = spec['brace']
    section = [(x0,z1),(x1,z1),((x0+x1)/2,z0)]
    bottom,top = [[(x,y,z) for x,z in section] for y in (924,1011)]
    join(bottom,top)
    face('wing',(0,-1,0),*bottom)
    face('wing',(0,1,0),*top)
