"""BCNR33 and BNR34 production bodies. Coordinates are X left, Y up, Z forward in mm."""
import json
from math import cos, sin, tau
from types import SimpleNamespace

from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from blender_shell import Skin, build


def mix(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def metres(row):
    return [round(v/1000,6) for v in row]


class Coupe(Skin):
    def __init__(self,c):
        # Use separate tags for closed details sharing a finish with a decal.
        super().__init__(dict(socket='grille', barrel='metal', duct='grille', bezel='trim'))
        self.c = c
        self.early = c.key=='r33'
        length,width,_,wb,overhang = c.size
        self.axle = wb/2
        self.nose = self.axle+overhang
        self.tail = length-self.nose
        self.w = width/2
        self.rail = [(x,h,z) for z,x,h in c.shoulder]
        self.stations = dict(shoulder=c.shoulder,roof=c.roof,windows=c.windows,wing=c.wing)

    def quad(self,tag,a,b,c,d,full=False):
        self.face(tag,a,b,c,full=full)
        self.face(tag,a,c,d,full=full)

    def strip(self,tag,a,b,full=False):
        assert len(a)==len(b)
        for p,q,r,t in zip(a,a[1:],b,b[1:]):
            self.quad(tag,p,q,t,r,full)

    def panel(self,tag,points,axes=(2,1),full=False):
        # Triangulate in the drawing plane so a concave return is never bridged.
        loop = [Vector((p[axes[0]],p[axes[1]],0)) for p in points]
        for tri in tessellate_polygon([loop]):
            self.face(tag,*(points[i] for i in tri),full=full)

    def loft(self,tag,rows,cap=None):
        for a,b in zip(rows,rows[1:]):
            self.strip(tag,a+[a[0]],b+[b[0]])
        for row,finish in [(rows[0],tag),(rows[-1],cap or tag)]:
            if any(p[0] for p in row):
                self.fan(finish,row[0],*row[1:])

    def arch(self,front):
        sign = 1 if front else -1
        z = self.axle*sign
        # Arch pressing, turned lip and deep liner. Front well clears steering lock.
        radius = 386 if front else 365
        peak = (732 if front else 718) if self.early else (735 if front else 722)
        arc = [(radius,self.c.sill),(radius,335),(radius-9,445),(radius-43,548),
               (radius-107,peak-79),(142,peak-24),(54,peak)]
        outline = arc+[(-d,h) for d,h in reversed(arc)]
        lip,fold,liner = [],[],[]
        for d,h in outline:
            if not front and d<0 and h==self.c.sill:
                h = 232 if self.early else 196
            x = self.w-max(0,380-h)*.068
            lip.append((x,h,z+d))
            fold.append((x-(14 if front else 10),h+max(0,h-335)*.071,z+d*1.064))
            liner.append((452 if front else 542,h,z+d))
        self.strip('paint',lip,fold)
        self.strip('trim',lip,liner)
        self.panel('trim',liner)
        return fold,[fold[0],lip[0],liner[0],liner[-1],lip[-1],fold[-1]]

    def sides(self,front,rear):
        r = self.rail
        f,ff = self.arch(True)
        b,bf = self.arch(False)
        # A continuous crease from the front indicator to the tail. Keep the
        # rear quarter planar above the arch instead of fanning from the jamb.
        ridge = [front[-2],*[(x,h,z) for (x,h),(_,_,z) in zip([
            (self.w-14,751),(self.w-14,791),(859,797),(859,799),(859,809),
            (859,818),(859,831),(self.w-10,840),(self.w-10,840)],r[1:-1],strict=True)],rear[-3]]
        self.strip('paint',ridge[:6],r[:6])
        self.strip('paint',ridge[6:-1],r[6:-1])
        # Recessed pull below the door glass, just ahead of the B-post.
        patch = [ridge[5],ridge[6],r[6],r[5]]
        def pull(u,v):
            return mix(mix(patch[0],patch[1],u),mix(patch[3],patch[2],u),v)
        pocket = [pull(.58,.22),pull(.94,.22),pull(.91,.60),pull(.61,.60)]
        lower = [mix(pocket[0],pocket[3],.38),mix(pocket[1],pocket[2],.38)]
        for i,j in [(0,1),(2,3)]:
            self.quad('paint',patch[i],patch[j],pocket[j],pocket[i])
        self.fan('paint',patch[1],pocket[1],lower[1],pocket[2],patch[2])
        self.fan('paint',patch[0],pocket[0],lower[0],pocket[3],patch[3])
        self.quad('bezel',pocket[0],pocket[1],*reversed(lower))
        self.quad('paint',*lower,pocket[2],pocket[3])
        self.panel('paint',[ridge[-2],*rear[-3:],r[-2]])
        def jamb(edge,top):
            z = edge[2]-(46 if edge[2]>0 else -46)
            return [edge,(839,225,z),(853,273,z),(846,317,z),
                    (857,570,z),top]
        a,d = jamb(f[-1],ridge[3]),jamb(b[0],ridge[7])
        self.strip('paint',a[:5],d[:5])
        # The small repeater occupies the front of the door band. Stitch the
        # lens into the same surface instead of laying a decal over the paint.
        z0 = 861 if self.early else 826
        marker = [(859,680+dy,z0+dz) for dy,dz in [(-17,36),(-17,-36),(17,-36),(17,36)]]
        self.quad('indicator',*marker)
        self.quad('paint',a[-2],d[-2],marker[1],marker[0])
        self.quad('paint',a[-2],marker[0],marker[3],ridge[3])
        self.fan('paint',marker[1],d[-2],ridge[7],ridge[6],marker[2])
        self.fan('paint',marker[2],ridge[6],ridge[5],ridge[4],ridge[3],marker[3])
        # Split at the peaks to keep the flat arch returns clear of the bumper corners.
        self.panel('paint',[*front[:-1],ridge[1],*reversed(f[:6])])
        self.panel('paint',[ridge[1],ridge[2],*reversed(f[6:8]),f[5]])
        self.panel('paint',[ridge[2],*reversed(a),*reversed(f[7:-1])])
        # The top of the arch pressing blends into a straight shoulder.
        top = [(self.w-10,766,z) for z in (r[8][2],r[9][2])]
        self.quad('paint',ridge[8],ridge[9],top[1],top[0])
        self.panel('paint',[*d,ridge[8],top[0],*reversed(b[1:7])])
        self.panel('paint',[*top,*reversed(b[6:10])])
        self.panel('paint',[top[1],ridge[9],*reversed(rear[:-2]),*reversed(b[9:])])
        # The floor steps inboard behind each tyre.
        for path in ([front[0],*ff[:3]],ff[2:4],[*ff[3:],*bf[:3]],bf[2:4],[*bf[3:],rear[0]]):
            if path[0] in (ff[3],bf[3]):
                self.face('trim',*path[:3])
                path = [path[0],*path[2:]]
            if path[-1] in (ff[2],bf[2]):
                self.face('trim',*path[-3:])
                path = [*path[:-2],path[-1]]
            floor = [*path,(0,path[-1][1],path[-1][2]),(0,path[0][1],path[0][2])]
            self.fan('trim',(280,(path[0][1]+path[-1][1])/2,(path[0][2]+path[-1][2])/2),*floor,floor[0])

    def canopy(self):
        r = self.rail
        rows = []
        for z,h,s,y,x in self.c.roof:
            centre,edge = (0,h,z),(x,y,s)
            bend = (x*.86,h-9,z+.64*(s-z))
            rows.append([centre,bend,edge])
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            self.strip('glass' if i in (0,6) else 'roof',a,b)
        # A and C posts follow the raked windscreens. Inset side glass includes
        # separate door and fixed panes with a dark B post between them.
        e = [row[-1] for row in rows]
        def side(z,h):
            t = (e[0][2]-z)/(e[0][2]-e[-1][2])
            return (e[0][0]-10*t-.41*(h-(e[0][1]+t*(e[-1][1]-e[0][1]))),h,z)
        w = [side(*p) for p in self.c.windows]
        post = mix(w[4],w[5],.36)
        for i in range(7):
            if i==4:
                self.fan('frame',e[4],e[5],w[5],post,w[4])
            else:
                self.quad('frame',e[i],e[i+1],w[i+1],w[i])
        self.panel('frame',[e[-1],w[7],w[8],w[9],w[10],w[0],e[0]])
        self.panel('glass',[*w[:5],w[10]])
        self.quad('trim',w[4],post,w[9],w[10])
        self.panel('glass',[post,*w[5:10]])
        self.panel('paint',[*r[4:10],e[-1],e[0]])
        return rows

    def mirrors(self):
        z = 485 if self.early else 519
        def section(x,y,w,h,d):
            return [(x+u*w,y+v*h,z+d) for u,v in
                    [(-1,-.55),(-.64,-1),(.73,-.91),(1,-.28),(.84,.81),(-.87,1)]]
        self.loft('housing',[section(896,1005,60,38,66),section(897,1002,95,57,5),
                             section(897,1002,89,51,-38)],'mirror')
        self.loft('trim',[[(x,y,z+d) for y,d in [(954,36),(976,44),(984,-21),(958,-23)]]
                          for x in (767,801)])

    def inset(self,patch,frame,tag,dx,dy,depth):
        a,b,c,d = patch
        def point(u,v):
            x,y,z = mix(mix(a,b,u),mix(d,c,u),v)
            return x,y,z-depth
        inside = [point(dx,dy),point(1-dx,dy),point(1-dx,1-dy),point(dx,1-dy)]
        self.strip(frame,patch+[patch[0]],inside+[inside[0]])
        self.quad(tag,*inside)

    def nose_panel(self,cowl):
        early = self.early
        edge = self.rail[0]
        # Each row follows the bumper in plan. The lamp band sweeps back at
        # the corner while the chin projects ahead of the centre intake.
        grid = []
        rows = [(self.c.sill,20),(194,5),(222,27),(405,0),(458,4),(530,30),
                (658,74),(706,104)] if early else [
                (self.c.sill,13),(192,3),(225,19),(357,6),(460,0),(545,22),(691,46),(698,70)]
        for i,(h,d) in enumerate(rows):
            lo,hi = i==5,i==6
            x = (285 if lo else 325) if early else (322 if lo else 344)
            if i<5:
                x = (393 if i<3 else 366) if early else 327
            heights = [h,h,h,h,h,h]
            if lo:
                heights[3:] = [h+9,h+17,h+46] if early else [h+11,h+18,h+35]
            if hi:
                heights[3:] = [h-1,h-68,h+25] if early else [h+6,h-3,h+36]
            if i==7:
                heights[3:] = [h+8,h+16,edge[1]]
            xs = [0,x,(470 if early else 380) if i<5 else 511,(728 if early else 724) if i<5 else 688,813 if early else 788,edge[0] if i==7 else edge[0]+(12 if 2<=i<=5 else 0)]
            sweep = [0,9,25,67,154] if early else [0,5,17,47,109]
            grid.append([(u,y,self.nose-d-k) for u,y,k in zip(xs,heights,sweep)]
                        +[(xs[-1],heights[-1],edge[2])])
        for i,(a,b) in enumerate(zip(grid,grid[1:])):
            for j in range(5):
                patch = [a[j],a[j+1],b[j+1],b[j]]
                if i==5 and j in (1,2,3):
                    # Reflectors sit in a continuous graphite housing. The outer
                    # segment is the wraparound lens on the corner of the wing.
                    self.inset(patch,'bezel','head',.065 if early else .05,.12,3)
                elif i==5 and j==0:
                    self.quad('duct',*patch)
                elif j==2 and (i==2 or (i==3 and not early)):
                    # R33 single deep corner ducts, R34 separate upper slots.
                    low,high = (.07,.92) if early else ((.14,.81) if i==2 else (.26,.88))
                    left,right = (.04,.96) if early else ((.03,.97) if i==2 else (.5,.93))
                    def point(u,v):
                        x,y,z = mix(mix(a[j],a[j+1],u),mix(b[j],b[j+1],u),v)
                        return x,y,z-9
                    port = [point(left,low),point(right,low),point(right,high),point(left,high)]
                    self.strip('paint',patch+[patch[0]],port+[port[0]])
                    if early:
                        # The small round lens sits outboard in the deeper R33 duct.
                        lamp = [point(.7+.144*cos(tau*i/8),.5+.20*sin(tau*i/8)) for i in range(8)]
                        for k,corner in enumerate(port):
                            start = 2*k+4
                            self.fan('duct',corner,*(lamp[i%8] for i in range(start,start+3)),port[(k+1)%4])
                        self.fan('indicator',lamp[0],*lamp[1:])
                        self.front_signal = point(.7,.5)
                    else:
                        self.quad('duct',*port)
                else:
                    intake = j==0 and (i==2 or (not early and i==3))
                    self.quad('duct' if i==0 or intake else 'paint',*patch)
        self.panel('trim',[*grid[0],(0,self.c.sill,edge[2])],(0,2))
        # Bonnet centre crown and outer return to wing tops.
        previous = grid[-1]
        for j,p in enumerate(self.rail[1:4]):
            x,h,z = p
            y = h+([61,56,37][j] if early else 18)
            crease = 521-j*39 if early else 565-j*45
            line = [(0,y,z+57),(crease,y-8,z+31),(crease+56,y-21,z+21),p]
            if j==0:
                self.panel('paint',[*previous,*reversed(line)],(0,2))
            else:
                self.strip('paint',previous,line)
            previous = line
        self.panel('paint',[*previous,self.rail[4],*reversed(cowl)],(0,2))
        self.head = mix(grid[5][2],grid[6][3],.5)
        if not early:
            self.front_signal = mix(grid[5][3],grid[6][4],.5)
        return [row[-1] for row in grid]

    def circles(self,quad,x,y,r,tail=True):
        # Index zero lies at the bottom of the ring. Walk counterclockwise.
        a,b,c,d = quad
        count = 12 if tail else 8
        def ring(radius,depth):
            points = []
            for i in range(count):
                t = tau*i/count-tau/4
                u,v = x+radius*cos(t),y+radius*sin(t)
                p = mix(a,b,(u-a[0])/(b[0]-a[0]))
                q = mix(d,c,(u-d[0])/(c[0]-d[0]))
                z = mix(p,q,(v-p[1])/(q[1]-p[1]))[2]
                points.append((u,v,z-depth))
            return points+[points[0]]
        def join(tag,p,q):
            self.strip(tag,p,q,full=not tail)
        outer = ring(r+(6 if tail else 3),0)
        surround = 'paint' if tail or self.early else 'bezel'
        for k,corner in enumerate(quad):
            j = k*count//4
            for i in range(j-count//4,j):
                self.face(surround,corner,outer[i%count],outer[(i+1)%count],full=not tail)
            self.face(surround,corner,quad[(k+1)%4],outer[j],full=not tail)
        if tail:
            lens = ring(r,8)
            join('bezel',outer,lens)
            if not self.early and x<500:
                amber = ring(r*.76,9)
                join('tail',lens,amber)
                self.fan('indicator',amber[0],*amber[1:-1])
                self.rear_signal = (x,y,(amber[0][2]+amber[count//2][2])/2)
            else:
                self.fan('tail',lens[0],*lens[1:-1])
        else:
            # Recessed sockets, exposed rolled rim and hollow bore.
            depth = self.c.depth
            lip = [(u,v,-depth) for u,v,_ in ring(r,0)]
            inner = [(u,v,-depth) for u,v,_ in ring(r*.81,0)]
            bore = [(u,v,z+109) for u,v,z in inner]
            join('barrel',outer,lip)
            join('barrel',lip,inner)
            join('socket',inner,bore)
            self.face('socket',*bore[:-1],full=True)

    def tail_panel(self,glass):
        early = self.early
        edge = self.rail[-1]
        tips = self.c.tips
        partition = sum(t['x'] for t in tips)/2
        grid = []
        rows = [(224,166),(350,91),(475,19),(551,0),(628,12),
                (684,67),(890,94),(975,131),(1028,157)] if early else [
                (205,153),(374,89),(491,23),(570,0),(643,11),
                (705,53),(928,78),(975,101),(1012,123)]
        for i,(h,d) in enumerate(rows):
            xs = [0,185,246 if i<2 else 326,partition if i<2 else 521,757]
            sweep = [0,1,4,18,64] if early else [0,1,3,12,46]
            grid.append([(x,283 if early and i==0 and x>700 else h,-self.tail+d+k) for x,k in zip(xs,sweep)]
                        +[(edge[0]+(21 if 2<=i<=4 else 0),edge[1] if i==8 else (282 if early and i==0 else min(h,edge[1]-23)),edge[2])])
        lamps = [(432,781,65),(594,790,68)] if early else [(443,798,69),(643,818,96)]
        for i,(a,b) in enumerate(zip(grid,grid[1:])):
            for j in range(5):
                patch = [a[j],a[j+1],b[j+1],b[j]]
                if i==5 and j in (2,3):
                    self.circles(patch,*lamps[j-2])
                elif i==6 and j==0:
                    # Flush high stop lamp below the wing. Split exactly on the
                    # centreline, leaving room under both pedestal feet.
                    p,q = mix(a[0],b[0],.24),mix(a[0],b[0],.63)
                    u,v = mix(p,mix(a[1],b[1],.24),.71),mix(q,mix(a[1],b[1],.63),.71)
                    self.quad('tail',p,u,v,q)
                    self.quad('paint',a[0],a[1],u,p)
                    self.quad('paint',a[1],b[1],v,u)
                    self.quad('paint',b[0],b[1],v,q)
                elif i==3 and j==1 and not early:
                    self.inset(patch,'paint','barrel',.09,.18,2)
                elif i==0 and j in (2,3):
                    tip = tips[j-2]
                    self.circles(patch,tip['x'],tip['y'],tip['rx'],False)
                    self.quad('paint' if early else 'bezel',*((-x,h,z) for x,h,z in patch),full=True)
                else:
                    tag = 'paint'
                    if i==1 and j==0:
                        tag = 'duct'
                    if (i==4 and early and j<2) or (i==0 and not early and j<4):
                        tag = 'bezel'
                    self.quad(tag,*patch)
        self.panel('trim',[*grid[0],(0,grid[0][-1][1],edge[2])],(0,2))
        # Flat seat for the two factory pedestals and the interchangeable wings.
        deck = [(0,rows[-1][0],-1845),(727,rows[-1][0],-1845)]
        self.fan('paint',deck[0],*grid[-1][:5],deck[1])
        self.fan('paint',deck[1],*grid[-1][4:],self.rail[-2],*reversed(glass),deck[0])
        if early:
            self.rear_signal = mix(grid[5][3],grid[6][4],.5)
        return [row[-1] for row in grid]

    def wing(self):
        base,h,span,foot,z,chord,rise = self.c.wing
        # Swept pedestals and short end plates flank a thin, cambered blade.
        def section(x,y,d):
            return [(x,y+v,z+u*d) for u,v in [(.5,0),(.32,12),(-.5,21),(-.45,-3),(.3,-14)]]
        self.loft('wing',[section(0,h,chord),section(foot+41,h,chord),section(span-24.2,h+rise,chord)])
        def support(y,x,w,a,b):
            return [(x+u*w,y,z+v) for u,v in [(-1,a),(1,a),(1,b),(-1,b)]]
        saddle = support(h-14.2,foot+14,27,56,-62)
        # Follow the underside of the aerofoil to within a quarter millimetre.
        saddle = [(x,h-14.25+11*(chord*.30-(u-z))/(chord*.75),u) for x,_,u in saddle]
        self.loft('wing',[support(base+.25,foot,47,200 if self.early else 111,-54),
                          support(h-33,foot+12,21,72,-69),saddle])
        def plate(x):
            return [(x,h+rise+v,z+u) for u,v in
                    ([(182,-69),(65,12),(-135,45),(-103,-55)] if self.early else
                     [(132,5),(55,51),(-129,58),(-109,-26),(73,-23)])]
        self.loft('wing',[plate(span-24),plate(span)])

    def assemble(self):
        rows = self.canopy()
        self.sides(self.nose_panel(rows[0]),self.tail_panel(rows[-1]))
        self.wing()
        self.mirrors()
        a,b = rows[0][-1],rows[-1][-1]
        plan = [[-self.tail,370,551]]+[[z,self.w if abs(z)==self.axle else x,y]
                                      for x,y,z in reversed(self.rail)]+[[self.nose,380,405]]
        self.physics = dict(body=list(map(metres,plan)),
            cabin=[metres([a[1],a[0],b[2],a[2],b[0],b[1]]),
                   metres([rows[1][-1][1],rows[1][-1][0],rows[-2][-1][2],rows[1][-1][2],
                           rows[-2][-1][0],rows[-2][-1][1]])],
            windscreen=metres([a[1],a[0],rows[0][0][2],1360,rows[1][-1][0],rows[1][0][2]]),
            roofline=[metres([row[-1][2],row[-1][1]]) for row in rows],
            sideGlass=list(map(metres,self.c.windows)),headCenter=metres(self.head),
            indicatorColor=0xe68226,frontIndicator=metres(self.front_signal),rearIndicator=metres(self.rear_signal))
        return self


def export(folder,out):
    c = SimpleNamespace(**json.loads((folder/'docs/stations.json').read_text()))
    c.tips = json.loads((folder/'vehicle.json').read_text())['exhaust']['tips']
    assert len(c.tips)==2 and c.tips[0]['depth']==c.tips[1]['depth']
    c.depth = c.tips[0]['depth']
    c.version = 'JDM'
    c.reference = 'Skyline GT-R / '+folder.name
    out.mkdir(parents=True,exist_ok=True)
    module = build(c,folder,out,lambda drawing: Coupe(drawing).assemble(),'Skyline GT-R',1780)
    (out/(c.key+'-mesh.mjs')).write_text(module)
