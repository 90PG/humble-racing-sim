"""E9x body stations, in millimetres. Built and triangulated by model.py.
The bumper openings, lights, wheelhouse returns and cockpit are part of the
skin. Only small ornamental inlays are laid over their supporting planes.
"""
from math import cos, pi, sin
from e9x_refs import DIMS, LCI
import touring
import coachwork

BOTH = (1,-1)


def mix(a,b,t):
    return tuple(u+(v-u)*t for u,v in zip(a,b))


def cut(points, edge, sign):
    """Split a painted insert at a bend in the bumper."""
    result = []
    for a,b in zip(points[-1:]+points[:-1],points):
        if (a[0]-edge)*(b[0]-edge)<0:
            result.append(mix(a,b,(edge-a[0])/(b[0]-a[0])))
        if sign*(b[0]-edge)>=0:
            result.append(b)
    return result


class Body:
    def __init__(self, code):
        self.code = code
        self.m = code.endswith('m3')
        self.lci = code in LCI
        self.two_door = code.startswith(("e92","e93"))
        self.sedan = code.startswith('e90')
        self.tour = code.startswith('e91')
        self.open = code.startswith('e93')
        self.length,self.width,self.height,overhang = DIMS[code]
        self.hub = 1380.5 if self.m else 1380
        self.front = self.hub+overhang
        self.back = self.length-self.front
        self.w = self.width/2
        self.bottom = 151 if self.m else 174
        self.fz = 1844 if self.tour else 1855
        self.rz = -2160 if self.sedan else -2095 if self.tour else -2085
        self.fx = self.w-37
        self.rx = self.w-(69 if self.tour or self.sedan else 57)
        if not self.sedan:
            self.rx = 786 if self.tour else 783 if self.m else 791
        if self.two_door:
            self.fx = DIMS['e90m3'][1]/2-37 if self.m else 820
            if not self.m:
                self.fz = 1816
        self.faces = []
        self.module = set()
        self.tips = []
        # 2009 brochure silhouette in axle coordinates, separate from homologated dimensions.
        self.profile_height = {'e92335i':1421,'e92325i':1421,'e93335i':1370,'e93325i':1370}.get(code,self.height)
        self.roofline = []
        self.roof_edges = []
        self.window = []
        if self.tour:
            touring.front(self)
        else:
            self.nose()
        self.tail()
        self.flanks()
        self.upper()
        self.mirrors()

    def face(self, material, *points, sides=BOTH, outward=None):
        for side in sides:
            ring = []
            for x,y,z in points:
                point = (round(x*side,3),round(y,3),round(z,3))
                if not ring or ring[-1]!=point:
                    ring.append(point)
            if ring[0]==ring[-1]:
                ring.pop()
            if len(ring)<3:
                continue
            assert len(set(ring))==len(ring), (material,ring)
            axis = (outward[0]*side,*outward[1:]) if outward else None
            self.faces.append((material,ring,axis))

    def strip(self, mat, a, b, **options):
        assert len(a)==len(b)
        for i in range(1,len(a)):
            self.face(mat,a[i-1],a[i],b[i],b[i-1],**options)

    def fan(self,mat,pole,line,**options):
        for a,b in zip(line,line[1:]):
            self.face(mat,pole,a,b,**options)

    def insert(self,mat,line,profile,sign=1,offset=3):
        # profile is a sequence of (x,depth) stations on a ruled panel.
        for (x0,d0),(x1,d1) in zip(profile,profile[1:]):
            section = cut(cut(line,x0,1),x1,-1)
            if len(section)>=3:
                self.face(mat,*[(x,h,sign*(d0+(x-x0)*(d1-d0)/(x1-x0)+offset))
                                for x,h in section],outward=(0,0,sign))

    def nose(self):
        # Both two-door bodies use identical stations up to the windscreen.
        w,front,m = self.fx,self.front,self.m
        # Use the E90 M3 carrier, including its outside corner, on both
        # two-door M3s. The narrower wings join behind that corner.
        msport = self.two_door and not m
        late = self.lci
        xs = [0,363,445,620,749,821,w]
        if msport:
            xs = [0,376 if late else 370,469 if late else 455,608,731,784,w]
        depths = [0,11,22,61,132,212,front-self.fz]
        if msport:
            depths = [0,49,75,137,221,286,front-self.fz] if not late else [0,47,71,133,214,279,front-self.fz]
        elif self.two_door:
            # The M3 bumper sweeps under the unchanged E90 M3 lamp.
            # Leave the paint just forward of the lower edge of the glass.
            depths = [0,29,53,95,146,216,front-self.fz]
        shoulder = [0,17,31,72,124,193,front-self.fz-20]
        def row(heights,depths,retreat=0):
            return [(x,h,front-d-retreat) for x,h,d in zip(xs,heights,depths)]
        floor = row([self.bottom]*7,depths,28)
        base = row([207 if m else 223]*7,depths)
        low = row([462]*7,depths)
        ledge = row([501,501,505,514,528,538,549],depths,1 if m and self.two_door else 12)
        if msport:
            # The lower edge stays above the wash-jet covers. The inner
            # corner turns upwards before the crease alongside the grille.
            if late:
                lens = [(0,522,2148),(376,522,2069),(502,577,2040),(608,572,1983),
                        (731,577,1914),(767,595,1829),(829,642,1744)]
                brow = [(0,706,2128),(376,688,2043),(469,691,1993),(608,709,1910),
                        (731,714,1829),(784,715,1766),(820,711,1694)]
            else:
                lens = [(0,526,2129),(370,526,2057),(455,590,2016),(608,580,1949),
                        (731,590,1860),(779,621,1808),(804,674,1731)]
                brow = [(0,710,2109),(370,690,2037),(455,685,2000),(608,716,1921),
                        (731,723,1819),(784,718,1747),(800,718,1688)]
        else:
            lens = row([522,522,529,533,553,591,680],shoulder,24)
            brow = row([718,722,726,733,745,748,737],shoulder,48)
            lens[-1] = (w,643,self.fz-39)
            brow[-1] = (w,704 if self.lci else 722,self.fz-36)
        floor = [(x-dx,y,z) for (x,y,z),dx in zip(floor,[0,4,5,8,12,17,17])]
        self.strip('paint',floor,base)
        self.strip('paint',base,low)
        self.strip('paint',low,ledge)
        outer = mix(lens[-2],lens[-1],.76 if late else .56)
        if msport:
            # The wing meets the actual edge of the lens, without an
            # extra painted wedge on the return.
            lens[-1] = outer
        self.strip('paint',ledge,lens)
        # Angled inner tip and a narrow side return, flush with the wing.
        inside = mix(lens[1],lens[2],.32 if msport else .28)
        upper = mix(brow[1],brow[2],.9)
        tip = mix(lens[1],brow[1],.19 if self.lci else .24)
        if msport:
            # The painted ledge sweeps into the lens without a second
            # downward point at the washer cover.
            inside = (454,593,2058) if late else (434,602,2041)
            tip = (435,610,2064) if late else (422,615,2046)
            upper = mix(brow[1],brow[2],.92)
        # The two intermediate vertices are also used by the adjacent strips.
        self.face('paint',lens[0],lens[1],tip,brow[1],brow[0])
        self.face('paint',lens[1],inside,tip)
        self.face('paint',tip,brow[1],upper)
        self.face('head',tip,inside,lens[2],brow[2],upper)
        self.strip('head',lens[2:6],brow[2:6])
        self.face('head',lens[-2],outer,brow[-1],brow[-2])
        if not msport:
            self.face('paint',outer,lens[-1],brow[-1])
        self.split(lens[1],lens[2],inside)
        if not msport:
            self.split(lens[-2],lens[-1],outer)
        self.brow = brow[:2]+[upper]+brow[2:]
        self.toe = floor
        self.nose_side = [p[-1] for p in (floor,base,low,ledge,lens,brow)]
        bumper = list(zip(xs,[front-d for d in depths]))
        if self.two_door:
            coachwork.kidneys(self,lens,brow)
        else:
            # The legacy E90 M3 keeps its own nose.
            def kidney(mat,outline,offset):
                self.face(mat,*[(x,y,front-24-17*x/xs[1]-24*(y-lens[0][1])/
                                  (brow[0][1]-lens[0][1])+offset) for x,y in outline],
                          outward=(0,0,1))
            edge = [(9,695),(43,714),(337,712),(356,687),(310,562),
                    (276,546),(49,546),(12,568)]
            kidney('metal',edge,5)
            kidney('grille',[(174+(x-174)*.909,628+(y-628)*.843) for x,y in edge],9)
            for x in range(59,306,68):
                kidney('surround',[(x,565),(x+5,565),(x+10,694),(x+5,694)],11)
        if m:
            centre = [(0,235),(301,235),(387,262),(358,380),(320,405),(0,405)]
            side = [(450,316),(474,411),(707,399),(765,348),(767,275),(723,307)]
        else:
            # M Aerodynamics apron: deep trapezoid and separate corner ducts.
            centre = [(0,220),(272,220),(339,252),(401,376),(363,395),(0,395)]
            side = [(473,252),(512,371),(756,374),(773,313),(747,266),(670,252)]
            if late:
                centre = [(0,224),(298,224),(369,268),(416,373),(373,395),(0,395)]
                side = [(500,254),(550,375),(768,374),(770,291),(722,254)]
        self.insert('grille',centre,bumper)
        self.insert('grille',side,bumper)
        if msport:
            fog_x,fog_y = (698,318) if late else (677,312)
            self.insert('fog',[(fog_x+38*cos(i*pi/4),fog_y+39*sin(i*pi/4))
                               for i in range(8)],bumper,offset=8)
            self.insert('metal',[(0,402),(242,402),(252,492),(0,492)],bumper,offset=6)

    def split(self,a,b,p):
        # Maintain shared edges at a change of material.
        for _,points,_ in self.faces:
            for s in BOTH:
                aa,bb = [(round(x*s,3),round(y,3),round(z,3)) for x,y,z in [a,b]]
                for i,end in enumerate(points):
                    if {points[i-1],end}=={aa,bb}:
                        points.insert(i,(round(s*p[0],3),round(p[1],3),round(p[2],3)))
                        break

    def apron(self,x):
        # The M Aerodynamics insert rises just above the exhaust sockets.
        y = 419 if self.m else 384+min(x,400)*.064
        return x,y,-self.back+42+.32*(419-y)+(0 if self.m else .077*x)

    def outlet(self,left,right,x,r,side):
        # Back bumper centre is one inclined plane. Connect the socket to
        # the barrel, lip, inner wall and end cap with opposite shared edges.
        b = self.back
        bottom,top = 184,419
        def surface(u,v):
            return u,v,-b+42+.32*(top-v)+(0 if self.sedan or self.m else .077*u)
        a,c = surface(left,bottom),surface(right,bottom)
        d,e = self.apron(right),self.apron(left)
        mat = 'trim' if (self.m and x) or not self.m else 'paint'
        if x is None:
            self.face(mat,a,c,d,e,sides=(side,))
            return
        height = 297 if self.m else 306
        tip = b-(39 if self.m else 46)
        self.tips.append(dict(x=x*side,y=height,depth=tip,rx=r,ry=r,style='round'))
        def circle(radius,depth=None):
            result = []
            for i in range(8):
                angle = pi*i/4
                u,v = x+radius*cos(angle),height+radius*sin(angle)
                result.append(surface(u,v) if depth is None else (u,v,-depth))
            return result
        rim = circle(r+6)
        for i,(p,q) in enumerate(((c,d),(d,e),(e,a),(a,c))):
            self.face(mat,p,q,rim[(2*i+1)%8],rim[2*i],rim[2*i-1],sides=(side,))
        rings = [rim,circle(r,b-164),circle(r,tip),
                 circle(r-7,tip-1),circle(r-7,tip-101)]
        materials = ['trim','metal','metal','grille']
        if self.open and self.m:
            # Four pipes. Start their outer barrel directly at each socket,
            # keeping the octagonal rolled rim and the 100 mm deep bore.
            del rings[1],materials[0]
        for material,one,two in zip(materials,rings,rings[1:]):
            self.strip(material,one+one[:1],two+two[:1],sides=(side,))
        self.face('grille',*rings[-1],sides=(side,))

    def tail(self):
        b,m,t,s = self.back,self.m,self.tour,self.sedan
        if m:
            holes = [(0,0),(286,237),(408,335),(612,None)]
        elif self.code.endswith('335i'):
            holes = [(0,0),(405,None),(612,514)]
        else:
            holes = [(0,0),(407,None),(513,467),(612,558)]
        for side in BOTH:
            for (left,_),(right,x) in zip(holes,holes[1:]):
                if not m and not self.code.endswith('335i') and side<0:
                    x = None
                self.outlet(left,right,x,40 if m else 46 if self.code.endswith('335i') else 37,side)
        middle = [u for u,_ in holes]
        xs = [0,392,502,612,742,813,self.rx] if self.lci else [0,350,464,612,742,813,self.rx]
        def row(heights,depths):
            return [(x,h,d-b) for x,h,d in zip(xs,heights,depths)]
        floor = [(u,184,-b+117.2) for u in middle]+[
            (728,208,-b+169),(784,247,-b+238),(self.rx-43,256,self.rz+49)]
        high = [(u,419,-b+42) for u in middle]+[
            (737,419,-b+99),(807,419,-b+182),(self.rx-9,419,self.rz-7)]
        if not s:
            sweep = 0 if m else .077
            floor = [(u,184,-b+117.2+u*sweep) for u in middle]+[
                (683,213,-b+199),(739,238,-b+289),(self.rx-12,248,self.rz+67)]
            high = [self.apron(u) for u in middle]+[
                (693,419,-b+144),(753,419,-b+235),(self.rx,419,self.rz+24)]
        if not m:
            # Wrap the graphite insert onto the corner before it tapers
            # to meet the lower painted return.
            p = mix(high[-4],floor[-3],.29)
            q = mix(floor[-4],floor[-3],.88)
            self.face('trim',high[-4],p,q,floor[-4])
            self.face('paint',high[-4],high[-3],floor[-3],q,p)
            self.strip('paint',floor[-3:],high[-3:])
        else:
            self.strip('paint',floor[-4:],high[-4:])
        bumper = row([511,511,511,511,518,541,570],[0,6,12,32,84,153,b+self.rz])
        if not s:
            xs = [0,365,510,612,690,748,self.rx]
            corner = [0,28,56,85,125,183,b+self.rz]
            if t:
                corner = [0,25,51,72,105,167,b+self.rz] if self.lci else [0,27,54,79,115,176,b+self.rz]
            bumper = row([538,538,538,538,544,552,574],corner)
        # Match the socket panel to the bumper without losing any intermediate edges.
        self.face('paint',*high[:-3],*reversed(bumper[:4]))
        self.strip('paint',high[-4:],bumper[3:])
        self.heel = floor if m else [*floor[:-3],q,*floor[-3:]]
        if self.two_door:
            coachwork.boot(self,bumper,floor[-1],high[-1])
        elif t:
            touring.hatch(self,bumper,floor[-1],high[-1])
        else:
            # Keep the existing four-door M3 intact.
            low = [686,686,684,662,671,699,711]
            top = [902,903,918,934,938,922,833]
            retreat = [61,69,75,91,136,198,b+self.rz+8]
            lip = [995,995,988,979,961,931,884]
            lower = row(low,retreat)
            upper = row(top,[a+6 for a in retreat])
            deck = row(lip,[a+6 for a in retreat])
            for line,advance in [(lower,41),(upper,93),(deck,98)]:
                x,y,z = line[-1]
                line[-1] = x+13,y,z+advance
            self.strip('paint',bumper,lower)
            self.face('paint',lower[0],lower[1],upper[1],upper[0])
            inside = mix(lower[1],upper[1],.58)
            start = mix(lower[1],lower[2],.83)
            end = mix(upper[1],upper[2],.64)
            self.split(lower[1],upper[1],inside)
            self.split(lower[1],lower[2],start)
            self.face('paint',lower[1],start,inside)
            self.face('paint',inside,end,upper[1])
            self.face('tail',inside,start,lower[2],upper[2],end)
            self.strip('tail',lower[2:-1],upper[2:-1])
            point = mix(lower[-1],upper[-1],.13)
            self.face('tail',lower[-2],upper[-2],upper[-1],point)
            self.face('paint',lower[-2],point,lower[-1])
            self.strip('paint',upper,deck)
            self.split(upper[1],upper[2],end)
            self.rear_side = [floor[-1],high[-1],bumper[-1],lower[-1],point,upper[-1],deck[-1]]
            self.deck = deck
            for tag,outline,d in [
                ('grille',[(0,723),(247,723),(310,853),(0,853)],4),
                ('metal',[(0,734),(225,734),(225,833),(0,833)],7)]:
                self.face(tag,*[(x,h,-b+retreat[0]+(h-low[0])*6/(top[0]-low[0])
                                   +x*9/350-d) for x,h in outline],outward=(0,0,-1))
        if m:
            self.m_rear(self.deck,b)

    def m_rear(self,deck,b):
        # Mesh strip between the quad outlets.
        self.face('grille',(0,428,-b+25),(324,428,-b+30),
                  (311,479,-b+10),(0,479,-b+7),outward=(0,0,-1))

        if not self.open:
            # Painted low-profile spoiler, separately removable from the
            # finished lid. Its base sits just inside the crown of the deck.
            rings = []
            for (x,y,z),rise,slope in zip(deck[:5],[24,23,20,15,5],[6,5,5,2,-6]):
                rings.append([(x,y-2,z+4),(x,y+rise,z),(x,y+rise-2,z+16),
                              (x,y+slope-2,z+56)])
            for a,c in zip(rings,rings[1:]):
                self.strip('wing',a+a[:1],c+c[:1])
            self.face('wing',*rings[-1])

    def arch(self,front):
        m = self.m
        z = self.hub if front else -self.hub
        span = (390 if front else 377)+(10 if m else 0)
        inner = 420 if front else 573
        # Inner tub clears a 40 mm drop at full lock. The outer flare
        # follows the arch, independently of the side crease above it.
        rise = (742 if front else 752) if m else (715 if front else 719)
        waist = 790 if front else 864
        if self.tour:
            waist -= 11
        elif self.two_door:
            waist = 758 if front else 876
            if not m:
                rise = 695 if front else 703
            else:
                waist = 789 if front else 878
        positions = [span,span-2,.83*span,.48*span,0,-.48*span,-.83*span,2-span,-span]
        levels = [self.bottom,411,578,rise-42,rise,rise-42,578,411,self.bottom]
        if not front:
            levels[-1] = 223
        x = self.w-(5 if front else 0)
        lip,fold = [],[]
        for i,(dz,y) in enumerate(zip(positions,levels)):
            taper = max(0,dz if front else -dz)*(.058 if front else .066)
            width = x-taper-abs(i-4)*1.15
            lip.append((width,y,z+dz))
            fold.append((width-(13 if m else 6),y+[0,3,21,26,27,26,21,3,0][i],
                         z+dz+[29,29,24,14,0,-14,-24,-29,-29][i]))
        if front and self.two_door and not m:
            # Match each return to the plane of its two lip vertices.
            # The cutout itself stays fixed at the tyre clearance envelope.
            for i,width in enumerate((859.109,868.902,882.116,880.572),2):
                fold[i] = (width,*fold[i][1:])
        self.strip('paint',lip,fold)
        a = (inner,levels[0],z+span)
        b = (inner,levels[-1],z-span)
        # Each liner is a deep box with an arched outer opening.
        # The E93 folded roof sits between the rear towers. Keep the
        # inner tub just above the largest tyre at a 40 mm suspension drop.
        tub = (716 if m else 692) if self.open and not front else rise+34
        fa,fb = (inner,tub,z+span),(inner,tub,z-span)
        self.fan('trim',fa,[a,*lip[:5],fb])
        self.fan('trim',fb,[b,*lip[:3:-1]])
        self.face('trim',a,fa,fb,b)
        # Side elevations: the crease rises through the door handle,
        # then levels off above the rear axle at the outer lens.
        if self.two_door and not front:
            waist = 867 if m else 870 if self.lci else 881
        flank = (self.w-(11 if m else 6),waist,z)
        forward = (fold[0][0]-1,waist-13,z+span+29)
        aft_z = z-span-29
        # Continue the rear shoulder all the way to the upper lens corner.
        # This also keeps the slope of the deck from flipping at the arch.
        aft_y = waist+13 if front else waist+(self.deck[-1][1]-waist)*(aft_z-z)/(self.deck[-1][2]-z)
        aft = (fold[-1][0]-1,aft_y,aft_z)
        if not self.sedan and not front:
            aft = (852 if not m else 856,aft_y,aft_z)
        if self.two_door:
            forward = (forward[0],waist-8,forward[2])
            if not front:
                forward = (forward[0]-4,waist-19,forward[2])
                aft = (842 if m else 829,waist+(6 if self.open else 1),aft_z)
            if front and not m:
                # One plane through the three arch folds and both crease points.
                # Intersection of the arch plane and the lamp return.
                forward = (867.517,741,1605.893) if self.lci else (869.254,734,1578.768)
                flank = (882.242,waist,z)
            if front:
                aft = (aft[0]+5,788 if m else 775,aft_z)
        if front and self.two_door and not m:
            # Join the swept lens to the arch along the actual return.
            # A straight edge from the sill to the brow cuts the wheel well.
            self.face('paint',forward,*fold[2:5],flank)
            self.front_fold = fold[:3]
        else:
            self.face('paint',forward,*fold[:5],flank)
        self.face('paint',flank,*fold[4:],aft)
        return (forward,flank,aft), [fold[0],lip[0],a,b,lip[-1],fold[-1]]

    def flanks(self):
        r,rear_floor = self.arch(False)
        corner = self.rear_side
        self.face('paint',corner[0],corner[1],corner[2],rear_floor[-1])
        self.face('paint',corner[2],*corner[3:-3],r[-1],rear_floor[-1])
        if self.two_door:
            # Carry the crease to the lamp itself, below the deck surface.
            self.face('paint',*corner[-4:-1],r[-1])
            self.face('paint',corner[-2],corner[-1],r[-1])
            self.split(corner[-3],corner[-2],self.lamp_turn)
        else:
            self.face('paint',*corner[-4:],r[-1])
        if self.tour:
            seam,self.touring_a = touring.join(self,r,rear_floor)
            f = (None,None,seam)
        else:
            f,front_floor = self.arch(True)
            if self.two_door and not self.m:
                p,q,lip_corner = self.front_fold
                self.face('paint',*self.nose_side[:3],q,p)
                self.face('paint',*self.nose_side[2:5],lip_corner,q)
                self.face('paint',*self.nose_side[4:],f[0],lip_corner)
            else:
                self.face('paint',*self.nose_side,f[0],front_floor[0])
            a,b = front_floor[-1],rear_floor[0]
            def sill(point,h,dx):
                return point[0]+dx,h,point[-1]
            side1 = [a,sill(a,244,-10),sill(a,548,-4),f[2]]
            side2 = [b,sill(b,270,-10),sill(b,567,-4),r[0]]
            if self.two_door:
                side1 = [a,sill(a,238,4),sill(a,268,-17),sill(a,445,-13),f[2]]
                side2 = [b,sill(b,288,4),sill(b,328,-17),sill(b,493,-13),r[0]]
            self.strip('paint',side1,side2)
            for edge in (side1,side2):
                # Split the painted fender's straight return exactly at both
                # door-sill folds. There is a single surface along this seam.
                for prev,p in zip(edge,edge[1:-1]):
                    self.split(prev,edge[-1],p)
            self.face('trim',*self.toe,*front_floor,*rear_floor[:3],(0,self.bottom,rear_floor[2][2]))
        inner = (0,self.bottom,rear_floor[2][2])
        self.face('trim',inner,rear_floor[2],rear_floor[3])
        self.face('trim',rear_floor[3],*rear_floor[4:],self.heel[-1])
        self.fan('trim',rear_floor[3],[*reversed(self.heel),inner])
        self.waist = [self.brow[-1],*f,*r,self.deck[-1]]
        # Door pulls sit below the rising crease. The rear pull follows
        # the extra flare over the wheel, clear of the lip underneath.
        for middle in ([-157,-1083] if self.sedan or self.tour else [-433]):
            def handle(dz,drop,offset):
                z = middle+dz
                p,q = (r[0],r[1]) if z<r[0][2] else (f[2],r[0])
                x,y,_ = mix(p,q,(z-p[2])/(q[2]-p[2]))
                return (x+offset,y-drop,z)
            self.face('trim',*[handle(d,h,3) for d,h in
                      [(110,17),(39,9),(-99,9),(-115,24),(-97,48),(71,48),(116,34)]],
                      outward=(1,0,0))
            self.face('paint',*[handle(d,h,7) for d,h in
                      [(104,13),(-88,7),(-101,29),(91,33)]],outward=(1,0,0))
        if self.m:
            # Side gill on the rear edge of the front wing.
            x = a[0]-2
            self.face('grille',(x+3,638,975),(x+3,660,700),(x+3,729,741),
                      (x+3,714,975),outward=(1,0,0))
            self.face('metal',(x+6,681,972),(x+6,696,746),(x+6,707,749),
                      (x+6,694,972),outward=(1,0,0))

    def upper(self):
        m,t,s = self.m,self.tour,self.sedan
        # Outside of the front/rear screens and top of the door skins.
        # The E91's cargo glass extends nearly to its upright tailgate.
        a = (796 if t or s else 784,877 if t or s else 893,710 if t or s else 749)
        # Keep the E93 belt corner on the plane through the rear arch
        # and the two outer corners of the moving cover.
        cab_x = 729.832 if m else 728.347 if self.lci else 729.857
        d = ((776,969,-1925) if t else (774,976,-1530) if s else
             (cab_x,998,-1475) if self.open else (763,979,-1473))
        cowl = [(0,970,945),(386,955,896),(717,932,a[2]+23)]
        if self.two_door:
            rise = (976-929)/(1340-945)
            cowl = [(0,976,945),(390,976-.027*390+rise*(65-.045*390),880),(721,935,744)]
        if t:
            a = self.touring_a
            cowl = [(0,968,925),(400,968.03,876),(713,951,702)]
        else:
            self.hood(cowl,a)
        # Follow the belt between the two screens without an added step
        # at the C-pillar. The door is bounded by the edges of the flares.
        shoulder = [a,mix(a,d,.54),d]
        self.face('paint',*self.waist[3:6],*reversed(shoulder))
        self.face('paint',self.waist[5],self.waist[6],d)
        if t:
            back = [(0,993,-2251),(416,990,-2216),(656,982,-2116)]
        elif s:
            back = [(0,1058,-1833),(418,1047,-1789),(688,1021,-1650)]
        elif self.open:
            back = [(0,1046,-1799),(499,1042,-1734),(710,1018,-1504)]
        else:
            back = [(0,1066-18*m,-1921),(503,1057-15*m,-1842),(614,1048-14*m,-1677)]
        self.face('paint',self.waist[6],self.waist[7],back[-1],d)
        if self.two_door:
            coachwork.deck_skin(self,back)
        elif t:
            touring.under_glass(self,back)
        else:
            self.face('paint',*self.deck[:4],back[1],back[0])
            # Keep the main panel between the screen and boot edge. The
            # return below the C-pillar falls to the outer lamp separately.
            self.face('paint',back[1],self.deck[3],back[-1])
            self.face('paint',back[-1],self.deck[3],self.deck[4])
            self.face('paint',back[-1],self.deck[4],self.deck[5])
            self.face('paint',back[-1],self.deck[5],self.deck[6])
        self.screen_base = [cowl[0][1],cowl[-1][0],cowl[0][2]]
        self.belt = a,d
        if self.open:
            self.cockpit(cowl,back,a,d,shoulder)
        else:
            self.cabin(cowl,back,a,d,shoulder)

    def hood(self,cowl,a):
        m = self.m
        # The centre dome is raised from the bonnet itself on the S65.
        # The two small dark intakes follow its flanks, below the screen.
        rows = [
            [self.brow[0],mix(self.brow[0],self.brow[1],.57),self.brow[1],
             self.brow[3],self.brow[4],self.brow[5],self.brow[6],self.brow[7]],
            [(0,830+39*m,1782),(169,822+26*m,1780),(252,816,1773),
             (488,808,1754),(627,791,1743),(730,779,1746),(811,767,1760),self.waist[1]],
            [(0,900+68*m,1340),(181,895+51*m,1342),(274,893,1346),
             (512,881,1354),(641,845,1364),(744,832,1374),(826,806,1379),self.waist[2]],
            [cowl[0],mix(cowl[0],cowl[1],.49),mix(cowl[0],cowl[1],.74),
             cowl[1],mix(cowl[1],cowl[2],.54),cowl[2],a,self.waist[3]],
        ]
        if self.two_door:
            if not m:
                # Keep the wing panel behind the swept-back outer lamp.
                rows[1][4:7] = [(619,807,1690),(715,775,1668),(793,753,1654)]
            # Side drawing: z=1782 and 1340 mm. The normal bonnet has
            # three large planes between the two converging character lines.
            for i,(h,z) in enumerate(((842,1782),(929,1340)),1):
                for j in range(4):
                    x = rows[i][j][0]
                    rows[i][j] = (x,h-.027*x,z-.045*x)
            if m:
                # Power dome and the two recessed vents follow the M sheet.
                rows[2][:3] = [(0,951,1340),(181,946,1332),(274,917,1328)]
            for i,heights in [(1,(805,780,757)),(2,(864,819,784))]:
                for j,h in enumerate(heights,4):
                    x,_,z = rows[i][j]
                    rows[i][j] = (x,h+(12 if m else 0),z)
        self.split(self.brow[0],self.brow[1],rows[0][1])
        if self.two_door and not m:
            # Continue from the lamp tip without a short diagonal above it.
            brow,front,axle,screen = rows
            self.strip('paint',brow[:6],front[:6])
            self.strip('paint',front[:6],axle[:6])
            self.face('paint',brow[5],brow[6],brow[7],front[5])
            self.face('paint',front[5],brow[7],axle[6],axle[5])
            self.face('paint',brow[7],front[7],axle[6])
            self.face('paint',front[7],axle[7],axle[6])
            self.strip('paint',axle,screen)
        else:
            for i in range(3):
                self.strip('paint',rows[i],rows[i+1])
        self.split(self.brow[1],self.brow[3],self.brow[2])
        cowl[:] = rows[-1][:-2]
        if m:
            # Split over the bonnet crease, keeping a thin bright leading edge.
            def hoodpoint(u,v):
                lo = mix(rows[2][2],rows[2][3],u)
                hi = mix(rows[3][2],rows[3][3],u)
                x,y,z = mix(lo,hi,v)
                return (x,y+7,z)
            vent = [hoodpoint(u,v) for u,v in
                    [(0.1,.02),(.63,.15),(.91,.57),(.41,.51),(.18,.33)]]
            self.face('grille',*vent,outward=(0,1,0))
            self.face('metal',vent[0],vent[1],hoodpoint(.68,.21),hoodpoint(.12,.085),outward=(0,1,0))

    def screen(self,base,top,sign):
        # Lower edge may include extra stations from the bonnet ridges.
        start = [base[0],base[-3],base[-1]] if len(base)>3 else base
        middle = []
        for i,(p,q) in enumerate(zip(start,top)):
            x,y,z = mix(p,q,.49)
            middle.append((x+[0,7,14][i],y+[27,24,4][i],z+sign*[20,14,2][i]))
        self.strip('glass',start,middle)
        self.strip('glass',middle,top)
        if len(base)>3:
            self.split(base[0],base[-3],base[1])
            self.split(base[1],base[-3],base[2])
            self.split(base[-3],base[-1],base[-2])
        return middle[-1]

    def cabin(self,cowl,back,a,d,shoulder):
        t,s = self.tour,self.sedan
        height = self.height-(42 if t else 0)
        front = [(0,height-65,128),(345,height-71,109),(604,height-99,60)]
        high = [(0,height-6,-275),(345,height-14,-275),(587,height-40,-275)]
        crown = [(0,height,-709),(345,height-8,-709),(587,height-34,-709)]
        edge = -1840 if t else -1150 if s else -1183
        drop = 56 if t else 88 if s else 100
        rear = [(0,height-drop,edge-95),(345,height-drop-8,edge-72),
                (615 if t else 595,height-drop-34,edge)]
        if self.two_door:
            front = [(0,height-55,172),(360,height-63,150),(558,height-91,97)]
            high = [(0,height-6,-275),(360,height-14,-275),(524,height-42,-275)]
            crown = [(0,height,-556),(360,height-7,-556),(522,height-40,-556)]
            rear = [(0,height-54,-1235),(360,height-66,-1209),(553,height-98,-1142)]
        elif t:
            front = [(0,1350,128),(345,1343,109),(604,1310,60)]
            rear = [(0,1342,-1892),(345,1336,-1862),(610,1280,-1712)]
        traced = self.profile_height == 1421
        if traced:
            front = [(0,1344,172),(360,1335,150),(558,1294,97)]
            rise = [(0,1395,-50),(360,1385,-50),(536,1333,-50)]
            high = [(0,1416,-275),(360,1406,-275),(524,1359,-275)]
            crown = [(0,1421,-556),(360,1411,-556),(522,1362,-556)]
            fall = [(0,1402,-920),(360,1390,-920),(534,1323,-920)]
            rear = [(0,1340,-1235),(360,1328,-1209),(553,1259,-1142)]
        mid = self.screen(cowl,front,1)
        terminal = rear
        rows = [front,rise,high,crown,fall,rear] if traced else [front,high,crown,rear]
        self.roof_edges = [row[-1] for row in rows]
        for one,two in zip(rows,rows[1:]):
            self.strip('roof',one,two)
        if t:
            # Integrated upper tailgate lip and two separate longitudinal rails.
            end = [(x,y-8,z-78) for x,y,z in rear]
            under = [(x,y-27,z+4) for x,y,z in end]
            terminal = [(x,y-35,z) for x,y,z in rear]
            self.strip('roof',rear,end)
            self.strip('paint',end,under)
            self.strip('trim',under,terminal)
            self.face('paint',rear[-1],end[-1],under[-1],terminal[-1])
            rail = []
            for z,y in [(70,1309),(-99,1397),(-325,1442),(-932,1435),(-1500,1399),(-1632,1358),(-1670,1280)]:
                rail.append([(535,y,z),(556,y,z),(556,y-31,z),(535,y-31,z)])
            self.loft('roof',rail)
        aft = self.screen(back,terminal,-1)
        # The side window sits in a single plane at the seal. Slight
        # camber at its centre avoids a flat reflection across the pane.
        win = ([(604,906),(247,1153),(-71,1306),(-302,1343),(-703,1347),
                (-1440,1287),(-1597,1232),(-1729,1127),(-1747,1084),(-1669,993)] if t else
               [(602,908),(249,1152),(-75,1307),(-302,1343),(-709,1351),
                (-1059,1290),(-1289,1151),(-1316,1070),(-1234,997)] if s else
               [(665,916),(250,1179),(-46,1299),(-292,1327),(-665,1326),
                (-948,1278),(-1159,1204),(-1273,1145),(-1312,1091),(-1264,1019),(-1180,1000)])
        delta = height-(1400 if t else 1447 if s else 1395)
        if traced:
            delta = 3
        # Both ends of the painted sill lie on the glass boundary plane.
        # Otherwise the back of the window overhangs the top of the door.
        sweep = (d[0]-a[0]+.389*(d[1]-a[1]))/(a[2]-d[2])
        def pillar(z,h):
            return (a[0]-.389*(h-a[1])+sweep*(a[2]-z),h,z)
        w = [pillar(z,h+delta*max(0,min(1,(h-970)/350))) for z,h in win]
        self.face('frame',a,cowl[-1],mid,front[-1],*reversed(w[:3]))
        self.face('frame',front[-1],*([rise[-1]] if traced else []),high[-1],w[3],w[2])
        self.face('frame',high[-1],crown[-1],w[4],w[3])
        self.face('frame',crown[-1],*([fall[-1]] if traced else []),rear[-1],w[5],w[4])
        if self.two_door:
            # Keep the return around the quarter window in its own plane.
            # Route the main fold to the foot of the rear screen so its
            # midpoint cannot form a bright wedge across the window corner.
            self.face('frame',rear[-1],w[6],w[5])
            self.face('frame',rear[-1],w[7],w[6])
            self.face('frame',rear[-1],aft,w[7])
            self.face('frame',aft,back[-1],w[7])
            self.face('frame',back[-1],d,w[7])
            self.face('frame',d,*reversed(w[7:]))
        else:
            self.face('frame',rear[-1],terminal[-1],aft,back[-1],d,*reversed(w[5:]))
        self.face('frame',*shoulder,w[-1],w[0])
        x,y,z = pillar(-617 if t else -400,1118)
        self.fan('glass',(x+21,y,z),w+[w[0]])
        self.window = w
        self.roofline = [a,cowl[-1],mid,*self.roof_edges,*([terminal[-1]] if t else []),aft,back[-1],d,shoulder[1]]

    def loft(self,mat,rings):
        self.face(mat,*rings[0])
        for lo,hi in zip(rings,rings[1:]):
            self.strip(mat,lo+lo[:1],hi+hi[:1])
        self.face(mat,*rings[-1])

    def box_strip(self,mat,rows):
        for i,row in enumerate(rows):
            self.strip(mat,rows[i-1],row)
        self.face(mat,*(row[-1] for row in rows))

    def cockpit(self,cowl,back,a,d,shoulder):
        h = 1356 if self.profile_height==1370 else self.profile_height
        # Top down: a thick windshield header, a second row of seats and
        # a flush tonneau above the folded three-section hardtop.
        outer = [(0,h,132),(350,h-8,108),(625,h-29,56)]
        # BMW Convertible p.26, paths 950 and 952. The scuttle is
        # separate from the glass and retains the shared E92 bonnet edge.
        drop = 1356-h
        inner = [(0,1335-drop,186),(340,1327-drop,157),(581,1309-drop,107)]
        near = [(x,y+(14 if h==1356 else -15),z-57) for x,y,z in outer]
        # Keep the fixed roof joint while rolling the outer rail
        # gradually into the header (BMW side paths 986 and 1058).
        # The fixed rail and the painted return above the door meet on
        # one plane. Match its rear edge to the moving front panel.
        near[-1] = (621.2 if self.m else 621.77,1325 if self.m else 1332-drop,-1)
        outer[-1] = (636.408,1318-drop,67)
        glass = [(x,y+9,z-29) for x,y,z in inner]
        sill = [(0,976,842),(390,978,804),(721,980,717)]
        self.strip('frame',[cowl[0],cowl[3],cowl[-1]],sill)
        self.split(cowl[0],cowl[3],cowl[1])
        self.split(cowl[1],cowl[3],cowl[2])
        self.split(cowl[3],cowl[-1],cowl[4])
        start = len(self.faces)
        mid = (666,1131-drop*.5,448)
        middle = [(0,1193-drop*.5,474),(372,1170-drop*.5,466),mid]
        self.strip('glass',sill,middle)
        self.strip('glass',middle,inner)
        # Quarter stations on the centre arc, shared by both halves.
        self.split(sill[0],middle[0],(0,1086-drop*.25,662))
        self.split(middle[0],inner[0],(0,1282-drop*.75,306))
        # A single transparent pane spans a closed, three-dimensional frame.
        for i in range(start,len(self.faces)):
            mat,ring,_ = self.faces[i]
            self.faces[i] = (mat,ring,(0,1,1))
        door = [(688,934,560),(694,1015,-1288)]
        base = (689,908,692)
        post = (733,930,620)
        shoulder_glass = (628,1235-drop*.75,263)
        self.split(inner[-1],mid,shoulder_glass)
        front = (654,1112-drop*.5,385)
        outer.extend([(664.586,1259-drop*.75,209),(700.811,1151-drop*.5,425),a])
        near.extend([(625,1277-drop,32),(655.407,1214-drop*.75,185),
                     (685.484,1111-drop*.5,370),post])
        inner.extend([shoulder_glass,mid,sill[-1]])
        glass.extend([(628,1224-drop*.75,226),front,base])
        toe = (752.158,956,695)
        self.strip('paint',outer[:-1],inner[:-1])
        self.face('paint',outer[-2],toe,inner[-1],inner[-2])
        self.face('paint',toe,a,inner[-1])
        self.strip('paint',outer[:3],near[:3])
        self.split(outer[1],outer[2],(549,1338-drop,80))
        self.face('paint',outer[2],near[2],near[3])
        self.strip('paint',outer[2:-1]+[toe],near[3:])
        self.face('paint',toe,post,a)
        self.strip('frame',glass[:3],near[:3])
        self.face('frame',glass[2],near[2],near[3])
        self.strip('frame',glass[2:],near[3:])
        self.strip('frame',inner,glass)
        self.face('frame',a,sill[-1],cowl[-1])
        self.face('frame',a,post,base,door[0])
        self.face('paint',*shoulder,door[1],door[0])
        dash = [(0,907,568),(392,901,567),door[0]]
        self.face('trim',*sill,base,*reversed(dash))
        roll = [(0,1045,-1367),(465,1035,-1347),door[1]]
        first = len(self.faces)
        # Overhead BMW Cabrio 2007 shot: saddle-coloured parcel shelf
        # with a silver bow at the trailing edge. Both lift with the lid.
        joint = [mix(u,v,.84) for u,v in zip(roll[:2],back[:2])]
        self.strip('seat',joint+[back[2]],roll)
        self.strip('metal',back[:2],joint)
        self.face('metal',back[1],back[2],joint[1])
        self.module.update(range(first,len(self.faces)))
        self.face('paint',back[-1],d,door[1])
        bottom = [(0,290,475),(610,290,475),(549,290,-965),(0,290,-965)]
        self.face('trim',*bottom)
        self.face('trim',bottom[0],bottom[1],*reversed(dash))
        shelf = [(0,800,-1169),(549,800,-1169)]
        self.face('trim',bottom[1],*door,shelf[1],bottom[2])
        self.face('trim',bottom[2],bottom[3],*shelf)
        self.face('trim',*shelf,*reversed(roll))
        # Two bucket backs and two narrower, recessed rear seats.
        for rear in [False,True]:
            def seat(x,w,y,z,depth):
                return [(x-w,y,z),(x+w,y,z),(x+w-22,y,z-depth),(x-w+22,y,z-depth)]
            x = 320 if rear else 357
            bottom_z = -749 if rear else -190
            top_z = -1035 if rear else -336
            cushions = [seat(x,190,289,bottom_z+319,422),
                              seat(x,206,435,bottom_z+322,421),
                              seat(x,207,443,bottom_z,105),
                              seat(x,194,947,top_z+13,123),
                              seat(x,113,1000,top_z-19,110),
                              seat(x,119,1124 if rear else 1177,top_z-49,114),
                              seat(x,101,1152 if rear else 1209,top_z-66,90)]
            if rear:
                # The short rear backrest tapers directly into the head pad.
                # Keep the horizontal seating surface visible from above.
                cushions[3:5] = [seat(x,137,984,top_z-19,114)]
            # Fold the hidden base directly back under the seat cushion.
            # Each four-corner loop still carries its own head restraint.
            cushions[0] = seat(x,185,307,bottom_z+80,177)
            del cushions[-2]
            if rear:
                # A single, deep squab under the two narrow rear backs.
                cushions[1] = seat(x,204,424,bottom_z+304,416)
                del cushions[2]
            self.loft('seat',cushions)
        # Centre armrest, folded-roof cover seam and silver cockpit trim.
        self.box_strip('trim',[[(0,h,z),(79,h,z)] for h,z in
                               [(300,384),(543,282),(472,-557)]])
        for p,q in ((door[0],door[1]),(roll[-1],roll[1]),(roll[1],roll[0])):
            u,v = [(x,y+5,z) for x,y,z in (p,q)]
            wide = (23,0,0) if p==door[0] else (0,0,-25)
            self.face('metal',u,v,tuple(x+y for x,y in zip(v,wide)),
                      tuple(x+y for x,y in zip(u,wide)),outward=(0,1,0))

    def mirrors(self):
        side = 1006.5 if self.tour else 1002.5 if self.sedan else 988 if self.m else 981 if self.lci else 992.5
        lens = [(x,y,504-.29*(x-817)) for x,y in
                [(834,938),(side-29,936),(side,976),(side-19,1040),(854,1048)]]
        cap = (917,993,627)
        if not self.sedan:
            lens = [(x,y-8,z-78) for x,y,z in lens]
            cap = (918,1000,534)
        self.face('mirror',*lens)
        self.fan('housing',cap,lens[1:])
        foot = ((749,888,642) if self.open else (775,897,668) if self.sedan or self.tour
                else (765,904,733))
        if not self.sedan:
            # Seat the mirror base in the painted corner ahead of the pane.
            x,y,z = self.belt[0]
            foot = (x-7,y-2,z-17) if self.open else (x-3,y+2,z-9)
        self.fan('trim',foot,[cap,lens[-1],lens[0],lens[1],cap])
        if self.m and self.sedan:
            # Split support on the M mirror.
            self.loft('trim',[[(770,872,558),(777,883,607),(778,878,541)],
                              [(877,945,512),(880,945,552),(866,946,505)]])
