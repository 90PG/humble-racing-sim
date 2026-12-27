"""Shared construction tools for the two JDM Skyline coupes, in game-space mm.

The elevations, panel boundaries and attachment points live with each car.
X is left, Y is height and Z runs forward from the midpoint of the axles.
"""
from math import cos, degrees, sin, tau
from types import SimpleNamespace
import json

from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from blender_shell import Skin, build


def between(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def mirror(p):
    return -p[0],p[1],p[2]


def metres(values):
    return [round(x/1000,6) for x in values]


def profile(rows):
    return [metres((z,h)) for x,h,z in rows]


def circle(x,y,r,n=12):
    return [(x+r*cos(i*tau/n),y+r*sin(i*tau/n)) for i in range(n)]


class Body(Skin):
    def __init__(self,c):
        super().__init__({'duct':'grille','bright':'metal'})
        self.c = c
        self.axle = c.size[3]/2
        self.physics = {}
        self.stations = c.images

    def quad(self,tag,a,b,c,d,full=False):
        self.face(tag,a,b,c,full=full)
        self.face(tag,c,d,a,full=full)

    def strip(self,tag,row,other,full=False):
        assert len(row)==len(other)
        for a,b,c,d in zip(row,row[1:],other,other[1:]):
            self.quad(tag,a,b,d,c,full)

    def tube(self,tag,a,b,full=False):
        self.strip(tag,[*a,a[0]],[*b,b[0]],full)

    def paint_flats(self,*rows):
        # Glossy paint shows even a small fold across a triangulated flat.
        # Allow changes of slope only at the transverse and longitudinal rails.
        for front,back in zip(rows,rows[1:]):
            for i in range(len(front)-1):
                a,b,c,d = map(Vector,(front[i],front[i+1],back[i+1],back[i]))
                angle = degrees((b-a).cross(c-a).angle((c-a).cross(d-a)))
                assert angle<.1, (self.c.code,'diagonal fold',front[i],angle)
            self.strip('paint',front,back)

    def panel(self,tag,boundary,axes=(2,1),holes=(),full=False):
        """Constrain all of a panel's edges in its drawing plane.

        Work on individual flats. In particular no triangle can bridge a
        crease or cross a mounting hole. Keep the original 3D coordinates.
        """
        points,loops = [],[]
        for loop in (boundary,*holes):
            loops.append(list(range(len(points),len(points)+len(loop))))
            points.extend(loop)
        uv = [Vector((p[axes[0]],p[axes[1]])) for p in points]
        for indices in loops:
            if sum(uv[i].cross(uv[j]) for i,j in zip(indices,indices[1:]+indices[:1]))<0:
                indices.reverse()
        _,_,faces,ids,_,regions = delaunay_2d_cdt(uv,[],loops,0,.0001)
        for tri,region in zip(faces,regions):
            if 0 not in region or len(region)!=1:
                continue
            assert all(len(ids[i])==1 for i in tri), (tag,'crossed panel',boundary)
            self.face(tag,*(points[ids[i][0]] for i in tri),full=full)

    def cabin(self,wind,roof,back,waist,upper,lower):
        """Four panes, with a continuous opening on each side of the car."""
        assert wind[-1]==roof[0] and roof[-1]==back[0]
        for rows,tag in ((wind,'glass'),(roof,'roof'),(back,'glass')):
            for a,b in zip(rows,rows[1:]):
                if len(a)==len(b):
                    self.strip(tag,a,b)
                else:
                    # The header has an extra corner where the glass rounds
                    # away from the flatter cross-section of the roof.
                    assert tag=='roof' and {len(a),len(b)}=={3,4}
                    self.panel(tag,[*a,*reversed(b)],(0,2))
        outer = [r[-1] for r in wind[:-1]+roof+back[1:]]
        # Use the same side plane at the glass edge, the frame and the mirror foot.
        a,b = outer[0],outer[-1]
        assert waist[0]==a and waist[-1]==b
        self.panel('frame',[*outer,*reversed(waist[1:-1])],holes=[upper+lower])
        self.panel('glass',upper+lower)
        self.physics.update(
            cabin=[metres([a[1],a[0],b[2],a[2],b[0],b[1]]),
                   metres([1360,roof[0][-1][0],roof[-1][-1][2],roof[0][-1][2],
                           roof[-1][-1][0],roof[-1][-1][1]])],
            windscreen=metres([wind[0][0][1],a[0],wind[0][0][2],1360,roof[0][-1][0],roof[0][0][2]]),
            roofline=profile(outer+list(reversed(waist[1:-1]))),sideGlass=profile(upper+lower))

    def door(self,a,b,c,d,handle):
        # Intersect each end of the inset pull with the two door rails.
        def point(z,y):
            def at(u,v):
                return between(u,v,(z-u[2])/(v[2]-u[2]))
            low,high = at(a,b),at(d,c)
            return between(low,high,(y-low[1])/(high[1]-low[1]))
        loop = [point(z,y) for z,y in handle]
        self.panel('paint',[a,b,c,d],holes=[loop])
        self.quad('trim',*loop)

    def mirror(self,mount,x,h,z):
        # The inboard four edges replace a patch immediately below the A-pillar.
        root = [(x-138,h-39,z+44),(x-138,h-38,z-32),(x-138,h+37,z-32),(x-138,h+43,z+44)]
        self.tube('housing',mount,root)
        tip = [(x-13,h-29,z+21),(x,h-30,z-27),(x-4,h+26,z-27),(x-14,h+36,z+20)]
        self.quad('housing',*tip)
        for i,tag in enumerate(('housing','mirror','housing','housing')):
            j = (i+1)%4
            self.quad(tag,root[i],root[j],tip[j],tip[i])

    def well(self,lip,fold,inside):
        """Box the unseen inner wall. Keep a real rolled edge on the outside."""
        self.strip('paint',lip,fold)
        p,q = [(inside,h,z) for x,h,z in (lip[0],lip[-1])]
        u,v = (inside,817,p[2]),(inside,817,q[2])
        k = len(lip)//2
        self.fan('trim',u,p,*lip[:k+1],v)
        self.fan('trim',v,*lip[k:],q)
        self.quad('trim',p,q,v,u)
        return p,q

    def floor(self,front,front_well,side,rear_well,back):
        # The four returns meet a single central floor. Breaks at each wheel
        # keep the well walls integral with the underbody at full lock.
        rail = [front[0],*front_well,*rear_well,back[0]]
        for loop in ([*front,front_well[0]],[front_well[1],*side,rear_well[0]],
                     [rear_well[1],*reversed(back)]):
            self.panel('trim',loop,(0,2))
        for i in range(1,len(rail)-2):
            a,b = rail[i:i+2]
            self.quad('trim',a,b,mirror(b),mirror(a),True)
        for tip,p in [(rail[0],rail[1]),(rail[-1],rail[-2])]:
            self.face('trim',tip,p,mirror(p),full=True)

    def opening(self,outline,loop,tag,depth=0,full=False):
        """Cut a complete lamp or intake into a single fascia panel."""
        self.panel('paint',outline,(0,1),[loop],full)
        if depth:
            back = [(x,y,z-depth) for x,y,z in loop]
            self.tube('trim',loop,back,full)
            loop = back
        self.panel(tag,loop,(0,1),full=full)

    def headlamp(self,bottom,top,low,high):
        """A single white lens crossing the corner, clipped to each supporting plane."""
        # The paired edges have the same X stations, in increasing order.
        xs = [p[0] for p in bottom]
        for i,(a,b,c,d) in enumerate(zip(bottom,bottom[1:],top,top[1:])):
            def at(x,y):
                t = (x-a[0])/(b[0]-a[0])
                y0,z0 = between(a,b,t)[1:]
                y1,z1 = between(c,d,t)[1:]
                return x,y,z0+(z1-z0)*(y-y0)/(y1-y0)
            def clip(points):
                values = []
                for (x,h),(u,v) in zip(points,points[1:]):
                    for t in (max(x,xs[i]),min(u,xs[i+1])):
                        if x<=t<=u and a[0]<=t<=b[0] and (not values or values[-1][0]!=t):
                            values.append(at(t,h+(t-x)*(v-h)/(u-x)))
                return values
            lower,upper = clip(low),clip(high)
            self.panel('head',lower+upper[::-1],(0,1))
            if i==0:
                self.face('paint',a,c,upper[0])
                self.face('paint',a,upper[0],lower[0])
            if i==len(xs)-2:
                self.face('paint',b,d,upper[-1])
                self.face('paint',b,upper[-1],lower[-1])
            self.panel('paint',[a,*lower,b],(0,1))
            self.panel('paint',[c,*upper,d],(0,1))
        self.physics['headCenter'] = metres(between(bottom[1],top[1],.5))

    def lamps(self,lower,upper,spec):
        centres = []
        for i,(x,y,r) in enumerate(spec):
            a,b,c,d = lower[i],lower[i+1],upper[i],upper[i+1]
            def point(x,y):
                t = (x-a[0])/(b[0]-a[0])
                return x,y,between(a,b,t)[2]+(y-a[1])*(c[2]-a[2])/(c[1]-a[1])
            self.opening([a,b,d,c],[point(*p) for p in circle(x,y,r)],'tail')
            centres.append(point(x,y))
        return centres

    def outlets(self,low,high):
        """Asymmetric twin finishers with shared socket, lip and bore edges."""
        a,b = low
        c,d = high
        holes = []
        for tip in self.c.tips:
            x,y,r,z = (tip[k] for k in ('x','y','rx','depth'))
            def surface(u,v):
                t = (v-a[1])/(c[1]-a[1])
                return u,v,between(a,b,(u-a[0])/(b[0]-a[0]))[2]+t*(c[2]-a[2])
            hole = [surface(*uv) for uv in circle(x,y,r+5,8)]
            holes.append(hole)
            def rim(radius,depth):
                return [(u,v,-depth) for u,v in circle(x,y,radius,8)]
            lip,inner,back = rim(r,z),rim(.8*r,z),rim(.8*r,z-98)
            self.tube('bright',hole,lip,True)
            self.tube('bright',lip,inner,True)
            # Keep eight sides around each visible rim. Only the hidden
            # end of the bore reduces to four points, 98 mm behind the lip.
            for i in range(0,8,2):
                j = (i+2)%8
                self.face('duct',back[i],inner[i],inner[i+1],full=True)
                self.face('duct',back[i],inner[i+1],back[j],full=True)
                self.face('duct',back[j],inner[i+1],inner[j],full=True)
            self.quad('duct',*back[::2],full=True)
        self.panel('trim',[a,b,d,c],(0,1),holes,True)
        self.quad('trim',*map(mirror,[a,b,d,c]),full=True)

    def wing(self,deck,foot,blade,cap,thickness):
        """Both pedestals and the blade form one closed surface with the lid."""
        self.panel('paint',deck,(0,2),[foot])
        for k,(a,b) in enumerate(zip(blade,blade[1:])):
            for j in range(4):
                if k==1 and j==2:
                    continue
                i = (j+1)%4
                self.quad('paint',a[j],b[j],b[i],a[i])
        self.tube('paint',foot,[blade[1][3],blade[2][3],blade[2][2],blade[1][2]])
        self.panel('paint',cap,holes=[blade[-1]])
        end = [(x+thickness,y,z) for x,y,z in cap]
        self.tube('paint',cap,end)
        self.panel('paint',end)


def export(folder,out,construct):
    data = SimpleNamespace(**json.loads((folder/'docs/stations.json').read_text()))
    data.tips = json.loads((folder/'vehicle.json').read_text())['exhaust']['tips']
    data.version = 'JDM'
    out.mkdir(parents=True,exist_ok=True)
    module = build(data,folder,out,construct,'Skyline GT-R',1500)
    (out/(data.key+'-mesh.mjs')).write_text(module)
