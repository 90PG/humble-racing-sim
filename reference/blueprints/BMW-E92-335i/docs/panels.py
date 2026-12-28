"""E9x body stations, in millimetres. Built and triangulated by model.py.
The bumper openings, lights, wheelhouse returns and cockpit are part of the
skin. Only small ornamental inlays are laid over their supporting planes.
"""
from math import cos, pi, sin
from e9x_refs import DIMS, LCI
import side_panels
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
        if self.two_door or self.m:
            self.fx = 820
            self.fz = 1816
        self.faces = []
        self.module = set()
        self.tips = []
        # 2009 brochure silhouette in axle coordinates, separate from homologated dimensions.
        self.profile_height = 1421 if code.startswith('e92') else 1370 if code in ('e93335i','e93325i') else self.height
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
        msport = self.two_door and not m
        coupe_lamps = self.two_door or m
        late = self.lci
        xs = [0,363,445,620,749,784,w]
        if msport:
            xs = [0,376 if late else 370,469 if late else 455,608,731,784,w]
        depths = [0,11,22,61,132,212,front-self.fz]
        if msport:
            depths = [0,49,75,137,221,286,front-self.fz] if not late else [0,47,71,133,214,279,front-self.fz]
        elif m:
            # The M3 bumper sweeps under the lamp.
            # Leave the paint just forward of the lower edge of the glass.
            depths = [0,29,70,138,224,286,front-self.fz]
        shoulder = [0,17,31,72,124,193,front-self.fz-20]
        def row(heights,depths,retreat=0):
            return [(x,h,front-d-retreat) for x,h,d in zip(xs,heights,depths)]
        floor = row([self.bottom]*7,depths,28)
        base = row([207]*7 if m else [202,202,204,220,223,223,223],depths)
        low = row([462]*7,depths)
        ledge = row([501,501,505,514,528,538,549],depths,1 if m else 12)
        if coupe_lamps:
            # The lower edge stays above the wash-jet covers. The inner
            # corner turns upwards before the crease alongside the grille.
            if late:
                # Joint fit to the 2011 coupe and convertible. The high point
                # of the brow is inboard of the tip, above the outer projector.
                lens = [(0,522,2148),(376,522,2069),(520,574,2034),(641,573,1982),
                        (731,578,1887),(786,603,1813),(817,650,1748)]
                ledge[2:4] = [(472,505,2091),(618,515,2005)]
                brow = [(0,706,2128),(376,688,2043),(494,699,1938),(581,716,1872),
                        (700,726,1805),(789,716,1753),(823,706,1694)]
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
        if msport:
            self.sport_intakes(base,low)
        else:
            self.strip('paint',base,low)
        self.strip('paint',low,ledge)
        outer = lens[-1] if late else mix(lens[-2],lens[-1],.56)
        if coupe_lamps:
            # The wing meets the actual edge of the lens, without an
            # extra painted wedge on the return.
            lens[-1] = outer
        self.strip('paint',ledge,lens)
        # Angled inner tip and a narrow side return, flush with the wing.
        inside = mix(lens[1],lens[2],.32 if coupe_lamps else .28)
        upper = mix(brow[1],brow[2],.9)
        tip = mix(lens[1],brow[1],.19 if self.lci else .24)
        if coupe_lamps:
            # The painted ledge sweeps into the lens without a second
            # downward point at the washer cover.
            inside = (480,596,2064) if late else (434,602,2041)
            tip = (437,612,2060) if late else (422,615,2046)
            upper = (465,683,2004) if late else mix(brow[1],brow[2],.92)
        # The two intermediate vertices are also used by the adjacent strips.
        self.face('paint',lens[0],lens[1],tip,brow[1],brow[0])
        self.face('paint',lens[1],inside,tip)
        self.face('paint',tip,brow[1],upper)
        self.face('head',tip,inside,lens[2],brow[2],upper)
        self.strip('head',lens[2:6],brow[2:6])
        self.face('head',lens[-2],outer,brow[-1],brow[-2])
        if not coupe_lamps:
            self.face('paint',outer,lens[-1],brow[-1])
        if late:
            # Return from the lower inner tip to the crease beside the kidney.
            self.split(tip,upper,(441,638,2046))
        self.split(lens[1],lens[2],inside)
        if not coupe_lamps:
            self.split(lens[-2],lens[-1],outer)
        self.brow = brow[:2]+[upper]+brow[2:]
        self.toe = floor
        self.nose_side = [p[-1] for p in (floor,base,low,ledge,lens,brow)]
        bumper = list(zip(xs,[front-d for d in depths]))
        if coupe_lamps:
            coachwork.kidneys(self,lens,brow)
        else:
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
            self.insert('grille',centre,bumper)
            self.insert('grille',side,bumper)
        else:
            self.insert('metal',[(0,402),(242,402),(252,492),(0,492)],bumper,offset=6)

    def sport_intakes(self,base,top):
        """Build the openings into the apron, including the painted returns.
        Each contour starts at the bottom inboard corner. The centre is
        open at the mirror plane, the outer duct wraps around the fog lamp.
        """
        if self.tour:
            # E91 LCI, BMW NL Touring M sportpakket, page 18.
            centre = [(0,216),(222,216),(279,236),(337,349),(335,372),(310,380),(0,380)]
            side = [(384,240),(605,248),(723,256),(769,269),
                    (753,340),(717,364),(645,375),(478,378)]
            fog = (695,314)
        elif self.lci:
            # BMW US 2011 M Sport, page 21 (both two-door bodies).
            centre = [(0,235),(252,235),(324,255),(411,365),(395,387),(350,394),(0,394)]
            side = [(503,274),(622,276),(722,288),(766,303),
                    (768,363),(747,386),(663,388),(555,388)]
            fog = (711,337)
        else:
            # Pre-LCI M Sport: triangular outer mouths and lower fog seats.
            centre = [(0,220),(261,220),(335,249),(395,363),(385,382),(353,391),(0,391)]
            side = [(465,244),(605,249),(708,260),(758,282),
                    (759,330),(738,365),(643,372),(529,374)]
            fog = (696,311)

        def surface(x,y):
            for i in range(1,len(base)):
                if x<=base[i][0]:
                    a,b = base[i-1:i+1]
                    c,d = top[i-1:i+1]
                    lo = mix(a,b,(x-a[0])/(b[0]-a[0]))
                    hi = mix(c,d,(x-c[0])/(d[0]-c[0]))
                    return x,y,mix(lo,hi,(y-lo[1])/(hi[1]-lo[1]))[2]
            raise ValueError(x)

        mouth = [surface(*p) for p in centre]
        duct = [surface(*p) for p in side]
        self.strip('paint',base[:3],mouth[:3])
        self.face('paint',base[2],mouth[2],mouth[3])
        self.face('paint',base[2],mouth[3],mouth[4],top[2])
        self.strip('paint',top[:3],mouth[6:3:-1])
        self.strip('paint',base[2:6],duct[:4])
        self.strip('paint',top[2:6],duct[7:3:-1])
        self.face('paint',base[2],top[2],duct[7],duct[0])
        self.face('paint',base[5],base[6],top[6],top[5],duct[4],duct[3])
        # A short bevel into the grille catches the light at the lower lip.
        recess = [(x*.967,309+(y-309)*.91,z-27) for x,y,z in mouth]
        self.strip('paint',mouth,recess)
        self.face('grille',*recess)
        # The outer half of the vent and its lens share one raked seat.
        # Only the inboard lip follows the shallower centre of the bumper.
        depth,rake = (1941,.635) if self.tour else (1946 if self.lci else 1920,.81)
        def seat(u):
            return depth-rake*(u-700)
        socket = []
        for x,y,z in duct:
            u = 606+(x-606)*.94
            socket.append((u,316+(y-316)*.91,seat(u) if u>600 else z-22))
        self.strip('paint',duct+duct[:1],socket+socket[:1])
        x,y = fog
        ring = []
        for i in range(8):
            a = (i+4.5)*pi/4
            u,v = x+36*cos(a),y+38*sin(a)
            ring.append((u,v,seat(u)+4))
        self.strip('grille',socket+socket[:1],ring+ring[:1])
        self.face('fog',*ring)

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
        # The M Sport valance has a level painted edge above a recessed
        # centre strip. The Touring moulding sits slightly higher.
        if self.m:
            return self.socket_plane(x,360)
        y = 425 if self.tour else 416
        return self.socket_plane(x,y)

    def socket_plane(self,x,y):
        return x,y,-self.back+42+.32*(419-y)+(0 if self.m else .077*x)

    def valance_foot(self,x):
        # The insert tucks up under the centre and deepens at the outlets.
        if self.m:
            return self.socket_plane(x,246 if x else 284)
        return self.socket_plane(x,258-.037*x)

    def outlet(self,left,right,x,r,side):
        # Back bumper centre is one inclined plane. Connect the socket to
        # the barrel, lip, inner wall and end cap with opposite shared edges.
        a,c = self.valance_foot(left),self.valance_foot(right)
        d,e = self.apron(right),self.apron(left)
        if not self.m and left==0:
            # The centre channel stops inside both exhaust positions.
            # Its lower return catches the light even with one trim colour.
            depth = 22 if self.tour else 18
            top = e[1]
            lip = [self.socket_plane(u,top-43) for u in (0,right-41)]
            seat = [self.socket_plane(u,top-31) for u in (0,right-25)]
            seat = [(u,v,z+depth) for u,v,z in seat]
            self.face('trim',a,c,d,lip[1],lip[0],sides=(side,))
            self.strip('trim',lip,seat,sides=(side,))
            self.face('trim',lip[1],d,seat[1],sides=(side,))
            self.face('grille',seat[0],seat[1],d,e,sides=(side,))
            return
        mat = 'trim' if (self.m and x) or not self.m else 'paint'
        if self.m and x:
            mat = 'grille'
        if x is None:
            if self.m:
                # Short return inside each pair of pipes,
                # with a level bridge between the two cutouts.
                foot = self.socket_plane(149,284)
                self.face(mat,a,foot,c,d,e,sides=(side,))
            else:
                self.face(mat,a,c,d,e,sides=(side,))
            return
        height = 297 if self.m else 306
        # Measure from each socket so paired tips follow the swept M Sport apron.
        proud = 2 if self.m else 9
        tip = round(proud-self.socket_plane(x,height+r+6)[2],2)
        self.tips.append(dict(x=x*side,y=height,depth=tip,rx=r,ry=r,style='round'))
        def circle(radius,depth=None):
            result = []
            for i in range(8):
                angle = pi*i/4
                u,v = x+radius*cos(angle),height+radius*sin(angle)
                result.append(self.socket_plane(u,v) if depth is None else (u,v,-depth))
            return result
        rim = circle(r+6)
        for i,(p,q) in enumerate(((c,d),(d,e),(e,a),(a,c))):
            self.face(mat,p,q,rim[(2*i+1)%8],rim[2*i],rim[2*i-1],sides=(side,))
        # Run the barrel straight from the socket to the rolled lip.
        rings = [rim,circle(r,tip),circle(r-7,tip-1),circle(r-7,tip-101)]
        materials = ['metal','metal','grille']
        for material,one,two in zip(materials,rings,rings[1:]):
            self.strip(material,one+one[:1],two+two[:1],sides=(side,))
        self.face('grille',*rings[-1],sides=(side,))

    def tail(self):
        b,m,t,s = self.back,self.m,self.tour,self.sedan
        if m:
            holes = [(0,None),(178,None),(286,237),(394,335)]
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
        def row(xs,heights,depths):
            return [(x,h,d-b) for x,h,d in zip(xs,heights,depths)]
        floor = [self.valance_foot(u) for u in middle]
        high = [self.apron(u) for u in middle]
        # Rear corner sections in side view. Start the bumper at the
        # wheel arch and wrap it down to a shallow, rising lower edge.
        if s:
            side = [(221,-2052),(412,-2075),(618,-2093)]
            arch_x,rake = 864,.115
            floor += [(612,279,142.48-b),(667.38,269,163.83-b),(727.54,222,256.36-b)]
        elif m:
            side = [(221,-2061),(410,-2067),(629,-2084)]
            arch_x,rake = (865,.045) if self.open else (867,.063)
            floor.append((612,279,139.83-b))
            if self.open:
                floor += [(687.38,258,183.69-b),(751.39,222,292.65-b)]
            else:
                floor += [(689.52,258,184.6-b),(744.64,222,294.65-b)]
        elif t:
            side = [(226,-2061),(419,-2080),(574,-2105)]
            arch_x,rake = 881,.071
            if self.lci:
                floor += [(677.3,232,170.4-b),(753.6,228,253.6-b)]
                high += [(685,419,113-b),(742.5,419,174.8-b)]
            else:
                floor += [(683,232,199-b),(753,228,278-b)]
                high += [(693,419,144-b),(749,419,-2182)]
        else:
            side = [(226,-2047),(419,-2085),(630,-2093)]
            if self.open and not self.lci:
                side = [(226,-2054),(419,-2070),(625,-2100)]
            arch_x,rake = 863,.07
            # Preserve the socket plane through the last outlet. Outside
            # it the two returns follow the same turn as the bumper crown.
            if self.open:
                if self.lci:
                    floor += [(673.8,232,179.2-b),(742.7,228,273.6-b)]
                    high += [(688.1,419,126.4-b),(735.7,419,190.6-b)]
                else:
                    floor += [(676.8,232,181.2-b),(748.5,228,279.1-b)]
                    high += [(689,419,127.5-b),(738.2,419,193.5-b)]
            elif self.lci:
                floor += [(674.8,232,179.6-b),(744.7,228,273.9-b)]
                high += [(689.2,419,126.8-b),(738.3,419,191.9-b)]
            else:
                floor += [(676.1,232,181-b),(745.8,228,278.9-b)]
                high += [(689.5,419,127.8-b),(738.2,419,195.1-b)]
        # The Touring has a separate loading step. On the other bodies
        # the shelf tapers to the crown at a single shared vertex.
        # Intersect the upper quarter with the bumper at the crown.
        # Each side of the crease has one normal, independent of how
        # many stations meet the back of the bumper at different heights.
        self.rear_crest = self.arch_crest()
        ax,ay,az = self.rear_crest
        ch = side[-1][0]
        self.bumper_joint = (arch_x,ch,az)
        self.bumper_foot = (arch_x+rake*(223-ch),223,az)
        if s:
            sx,sy,sz = (782.455,618,-2093)
        elif t:
            sx,sy,sz = touring.SHELF_END[self.lci]
        else:
            variant = 'LCI' if self.lci else 'M3' if m else 'early'
            sx,sy,sz = coachwork.SHELF[self.code[:3],variant][3]
        pitch = (ax-arch_x)/(ay-ch)
        sweep = (sx-arch_x-pitch*(sy-ch))/(sz-az)
        edge = [(arch_x+rake*(h-ch)+sweep*(z-az),h,z) for h,z in side]
        if not t:
            edge[-1] = (sx,sy,sz)
        floor.append(edge[0])
        high.append(edge[1])
        if not m:
            # Wrap the graphite insert onto the corner before it tapers
            # to meet the lower painted return.
            p = mix(mix(high[-4],high[-3],.31),floor[-3],.13)
            q = mix(floor[-4],floor[-3],.93)
            self.face('trim',high[-4],p,q,floor[-4])
            self.face('paint',high[-4],high[-3],floor[-3],q,p)
            self.strip('paint',floor[-3:],high[-3:])
            if t:
                xs = [0,365,510,612,690,748]
                corner = [0,25,49,73,99,160] if self.lci else [0,27,54,79,115,176]
                bumper = row(xs,[538,538,538,538,544,552],corner)+[edge[-1]]
            else:
                height = 645 if self.lci else 634 if self.open else 640
                # Plan sections follow each brochure's bumper outline.
                if self.open:
                    corner = [0,32,54,85,128,201] if self.lci else [0,24,44,73,117,190]
                else:
                    corner = [0,26,47,77,120,192] if self.lci else [0,28,48,78,122,197]
                bumper = row([0,364,494,610,700,754],
                             [height]*4+[height-1,height-5],corner)+[edge[-1]]
            # The apron is straighter than the crown. Fit a single return
            # plane to it, fading out as the two profiles meet at the outlet.
            foot = high[-4]
            inset = foot[2]-bumper[3][2]
            rake = .57
            rail = []
            for x,h,z in bumper[:3]:
                slope = inset/(h-foot[1])
                rise = (self.apron(x)[2]-z-inset)/(rake-slope)
                rail.append((x,foot[1]+rise,z+inset-slope*rise))
            self.strip('paint',rail+[foot],bumper[:4])
            self.face('paint',*high[:-3],*reversed(rail))
            self.strip('paint',high[-4:],bumper[3:])
            self.heel = [*floor[:-3],q,*floor[-3:]]
        else:
            # BMW M3 2009 p.31, plan paths 2906 / 2731 / 4757.
            # The crown and vent define two broad bands. Keep corresponding
            # edges parallel around the turn so the diagonal stays invisible.
            if s:
                bumper = [(0,626,-b),(355,626,-2370),(502,626,-2348),
                          (610,622,-2316),(699,622,-2285),(754,620,-2212.5),edge[-1]]
                upper = row([0,341,453.35,618.15,685.1,738.03],
                            [450,450,450,450,447.07,435.35],[17.61,41.14,57.96,105.91,129.64,201.57])
            else:
                bumper = [(0,635,-b),(364,635,-b+21),(490,635,-b+45.4),
                          (610,635,-b+78.65),(708,634,-b+130.2),(750,632,-b+211.7),edge[-1]]
                if self.open:
                    upper = row([0,343,462.26,619.13,717.06,737.9],
                                [455,455,455,455,448.11,421.6],[15.18,34.97,58.06,101.53,153.64,194.88])
                else:
                    upper = row([0,343,462.26,619.04,705.78,738.72],
                                [455,455,455,455,447.38,423.76],[15.18,34.97,58.06,101.51,147.81,214.31])
            upper.append(edge[1])
            # Set the grille behind the painted, chamfered opening.
            lower = [(0,374,44-b),(302,374,44-b)]
            self.face('paint',*high[:4],*reversed(lower))
            rim = [*lower,(316,392,43-b),upper[1],upper[0]]
            inset = [(x*.97,417+(h-417)*.9,z+18) for x,h,z in rim]
            self.strip('paint',rim[:2],inset[:2])
            self.face('paint',rim[1],rim[3],inset[3],inset[2],inset[1])
            self.strip('paint',rim[3:],inset[3:])
            self.face('grille',*inset)
            self.face('paint',lower[1],high[3],upper[1])
            self.face('paint',high[3],upper[2],upper[1])
            # The short outer return of the cutout runs straight into the
            # painted skirt. No intermediate row across the bumper ends.
            foot = self.socket_plane(419,284)
            self.face('paint',floor[3],foot,high[3])
            # The inner end of the crease meets the exhaust corner. Continue
            # the skirt plane through the outer end, just above the foot.
            slope = (floor[4][2]-foot[2]+.32*(floor[4][1]-foot[1]))/(floor[4][0]-foot[0])
            ledge = [high[3],(598,360,high[3][2]+204*slope)]
            seat = [(x,405,78-b+(x-435)*slope) for x in (435,606)]
            self.face('paint',high[3],foot,floor[4],ledge[1])
            self.strip('paint',ledge,seat)
            self.strip('paint',seat,upper[2:4])
            self.face('paint',high[3],seat[0],upper[2])
            self.face('paint',floor[4],upper[3],seat[1],ledge[1])
            self.strip('paint',floor[4:],upper[3:])
            self.strip('paint',upper,bumper)
            self.heel = [floor[0],self.socket_plane(149,284),*floor[1:4],
                         foot,*floor[4:]]
        if not self.two_door:
            # Roll the crown into the shelf. Offset along the changing plan
            # normal and let the bevel run out at the side crease.
            offsets = [(0,18,8),(0,18,8),(-1,18,8),(-3,18,8),(-6,18,6),(-8,16,3)]
            roll = [(x+dx,y+dy,z+dz) for (x,y,z),(dx,dy,dz) in zip(bumper,offsets)]
            shelf = roll+[bumper[-1]]
            self.strip('paint',bumper,shelf)
            bumper = shelf
        if self.two_door:
            coachwork.boot(self,bumper,floor[-1],high[-1])
        elif t:
            touring.hatch(self,bumper,floor[-1],high[-1])
        else:
            # 2009 M3 Sedan p.31. The inner lens follows the lid,
            # stepping up to the taller outer lens across the shut line.
            def lid(x,y):
                return (x,y,-2321+.205*(x-395)-.06*(y-887))
            # One plane around the outside of the lamp, from the bumper
            # shelf to the deck. Keep the traced X/Y contour on that plane.
            def quarter(x,y):
                return (x,y,-2126+1.32*(x-750)+.08*(y-741))
            def brow(x,y):
                return (x,y,-2180.32+.91*(x-694)+.08*(y-986))
            tip = lid(395,887)
            step = (574,920,-2296)
            lower = [(0,666,-2327),(355,666,-2317),lid(443,776),
                     lid(466,759),quarter(661,744),quarter(750,741),quarter(794,729)]
            upper = [(0,890,-2334),(350,890,-2324),step,
                     brow(585,950),brow(661,958),quarter(694,939),quarter(747,842)]
            deck = [(0,1021,-2330),(350,1019,-2321),(466,1015,-2314),
                    (590,1006,-2290),quarter(694,986),quarter(759,946.57),quarter(796,901)]
            # The lid lands on the bumper in the centre. Only the outer
            # skin turns progressively forward under the taller LCI lamps.
            corner = [lid(404,666),lid(456,677),lid(490,697),lid(515,725)]
            turn = (526,661,-2298)
            outer = quarter(652,654)
            flank = bumper[-1]
            under = quarter(661,725)
            self.strip('paint',bumper[:2],lower[:2])
            self.face('paint',bumper[1],bumper[2],corner[0],lower[1])
            self.face('paint',bumper[2],turn,corner[0])
            for left,right in zip(corner,corner[1:]):
                self.face('paint',turn,left,right)
            self.strip('paint',bumper[2:4],[turn,outer])
            self.face('paint',bumper[3],bumper[4],outer)
            sweep = quarter(715,650)
            self.strip('paint',bumper[4:],[outer,sweep,flank])
            self.strip('paint',[turn,outer],[corner[-1],under])
            self.face('paint',outer,sweep,flank,*reversed(lower[4:]),under)
            self.face('paint',corner[-1],lower[3],lower[4],under)

            # Sloped sides of the pressed plate pocket and overhanging lip.
            opening = [(0,685,-2327),(260,685,-2319),(299,696,-2318),
                       (317,719,-2318),upper[1],upper[0]]
            def pocket(x,h):
                return x,h,-2267+17*(h-700)/178
            seat = [pocket(0,700),pocket(256,700),pocket(272,707),
                    pocket(280,723),pocket(302,878),pocket(0,878)]
            self.strip('paint',lower[:2],opening[:2])
            self.strip('paint',opening,seat)
            self.face('paint',*seat)
            for left,right in zip(opening[1:4],opening[2:5]):
                self.face('paint',lower[1],left,right)
            bend = lid(416,824)
            self.fan('paint',lower[3],[*reversed(corner),lower[1]])
            self.fan('paint',lower[1],[lower[3],lower[2],bend,tip,upper[1]])
            # A single lens. Sample the stepped top and rounded return
            # on the sheet-metal boundary only (BMW M3 p.31).
            self.face('tail',tip,step,lower[3],lower[2],bend)
            self.face('tail',lower[3],step,upper[3],upper[4],lower[4])
            self.face('tail',lower[4],upper[4],upper[5],lower[5])
            turn = quarter(730,883)
            self.face('tail',lower[5],upper[5],turn,upper[6])
            self.face('paint',lower[5],lower[6],upper[6])
            self.split(lower[5],upper[6],quarter(756,775))
            self.split(lower[3],lower[4],lid(510,754))
            self.split(lower[2],lower[3],lid(454,766))
            self.strip('paint',upper[:2],deck[:2])
            self.face('paint',upper[1],step,upper[3],deck[3],deck[2],deck[1])
            self.strip('paint',upper[3:6],deck[3:6])
            self.face('paint',upper[5],upper[6],deck[5])
            self.face('paint',upper[6],lower[6],deck[6],deck[5])
            self.split(upper[5],upper[6],turn)
            self.split(upper[4],upper[5],brow(680,953))
            self.split(upper[3],upper[4],brow(633,957))
            self.split(upper[1],upper[2],tip)
            self.rear_side = [floor[-1],high[-1],bumper[-1],flank,lower[-1],deck[-1]]
            self.deck = deck
            # Plain E90 plate on the sloping centre panel.
            self.face('metal',*[(x,h,-2271+17*(h-700)/178) for x,h in
                                [(0,733),(256,733),(256,864),(0,864)]],outward=(0,0,-1))
        if m and not self.open:
            self.m_rear(self.deck)

    def m_rear(self,deck):
        # Painted low-profile spoiler, separately removable from the
        # finished lid. Its base sits just inside the crown of the deck.
        rings = []
        if self.sedan:
            # Straight rear faces on each section. The last section ends
            # below the deck so no vertical end cap shows at the shoulder.
            for x,y,z,rise in [(0,1021,-2330,24),(350,1019,-2321,23),
                               (590,1006,-2290,17),(665,992,-2212,-6)]:
                rings.append([(x,y-10,z-3),(x,y+rise,z-3),
                              (x,y+rise-2,z+13),(x,y-8,z+57)])
        else:
            # Sweep the removable lip along the existing coupe roll.
            end = mix(deck[1],deck[2],.78)
            for (x,y,z),rise in zip([*deck[:2],end,deck[2]],[17,15,12,0]):
                rings.append([(x,y-6,z-2),(x,y+rise,z-2),(x,y+rise-1,z+9),
                              (x,y-3,z+43)])
        for a,c in zip(rings,rings[1:]):
            self.strip('wing',a+a[:1],c+c[:1])
        self.face('wing',*rings[-1])

    def arch_crest(self):
        # Last point on the shoulder behind the wheel opening.
        z = -self.hub-(387 if self.m else 377)-29
        if self.sedan:
            return (876,888.533,z)
        if self.tour:
            return (852,841.934,z)
        waist = 867 if self.m else 870 if self.lci else 881
        return (842 if self.m else 829,waist+(6 if self.open else 1),z)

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
        # The front flare continues to the lamp. The rear fold tapers
        # out at the bumper and is built with the door pressing below.
        if front:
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
        aft = (fold[-1][0]-1,waist+13,aft_z) if front else self.rear_crest
        if self.two_door:
            forward = (forward[0],waist-8,forward[2])
            if not front:
                forward = (forward[0]-4,waist-19,forward[2])
            if front and not m:
                # One plane through the three arch folds and both crease points.
                # Intersection of the arch plane and the lamp return.
                forward = (867.517,741,1605.893) if self.lci else (869.254,734,1578.768)
                flank = (882.242,waist,z)
            if front:
                aft = (aft[0]+5,788 if m else 775,aft_z)
        if front:
            if m:
                forward = (self.w-22,734,1579)
            self.face('paint',forward,*fold[2:5],flank)
            self.face('paint',flank,*fold[4:7],aft)
        else:
            fold[-1] = self.bumper_foot
            self.fan('paint',lip[-2],[lip[-1],fold[-1],self.bumper_joint])
        floor = [fold[0],lip[0],a,b,lip[-1],fold[-1]]
        return (forward,flank,aft), floor, fold if front else lip

    def flanks(self):
        r,rear_floor,rear_lip = self.arch(False)
        corner = self.rear_side
        crown,shoulder = corner[2:4]
        self.fan('paint',rear_floor[-1],[*corner[:3],self.bumper_joint])
        # End the upper fold at the shelf, clear of the concave lamp return.
        if self.tour:
            self.face('paint',self.bumper_joint,crown,shoulder)
        self.face('paint',self.bumper_joint,shoulder,r[-1])
        if self.two_door:
            self.face('paint',r[-1],shoulder,corner[4])
            # Carry the crease to the lamp itself, below the deck surface.
            self.face('paint',*corner[-4:-1],r[-1])
            self.face('paint',corner[-2],corner[-1],r[-1])
            self.split(corner[-3],corner[-2],self.lamp_turn)
        else:
            self.face('paint',*corner[3:],r[-1])
        def paint(*points):
            self.face('paint',*points)

        b = rear_floor[0]
        if self.tour:
            seam,self.touring_a = touring.join(self,r,rear_floor,rear_lip)
            f = (None,None,seam)
        else:
            f,front_floor,fold = self.arch(True)
            p,q,lip_corner = fold[:3]
            paint(*self.nose_side[:3],q,p)
            paint(*self.nose_side[2:5],lip_corner,q)
            paint(*self.nose_side[4:],f[0],lip_corner)

            # The sill ends terminate on the arch returns. The door
            # creases move inboard from there, clear of the wheel tubs.
            a = front_floor[-1]
            def sill(point,h,dx):
                return point[0]+dx,h,point[-1]
            front = [a,sill(a,244,-10)]
            rear = [b,sill(b,270,-10)]
            if self.two_door:
                front = [a,sill(a,238,4),sill(a,268,-17)]
                rear = [b,sill(b,288,4),sill(b,328,-17)]
            self.strip('paint',front,rear)
            self.fan('paint',fold[7],front)
            self.fan('paint',rear[1],[b,*rear_lip[:2],*rear[2:]])
            leading,trailing = side_panels.doors(paint,(f[2],front[-1]),(r[0],rear[-1]),
                                                  coupe=self.two_door,m=self.m)
            self.fan('paint',fold[6],[*leading[:3],fold[7]])
            self.fan('paint',fold[7],leading[2:])
            side_panels.rear_return(paint,trailing,r[1:],rear_lip[1:-1],m=self.m,pivot=self.bumper_joint)
            self.face('trim',*self.toe,*front_floor,*rear_floor[:3],(0,self.bottom,rear_floor[2][2]))
        inner = (0,self.bottom,rear_floor[2][2])
        self.face('trim',inner,rear_floor[2],rear_floor[3])
        self.face('trim',rear_floor[3],*rear_floor[4:],self.heel[-1])
        self.fan('trim',rear_floor[3],[*reversed(self.heel),inner])
        self.waist = [self.brow[-1],*f,*r,self.deck[-1]]
        if self.m:
            # Follow the two-door flare at the leading edge of the gill.
            def gill(h,z,offset=0):
                taper = .013*(z-700) if self.two_door else 0
                return a[0]+1+taper+offset,h,z
            self.face('grille',gill(638,975),gill(660,700),gill(729,741),gill(714,975),outward=(1,0,0))
            self.face('metal',gill(681,972,3),gill(696,746,3),gill(707,749,3),gill(694,972,3),outward=(1,0,0))

    def upper(self):
        m,t,s = self.m,self.tour,self.sedan
        # Outside of the front/rear screens and top of the door skins.
        # The E91's cargo glass extends nearly to its upright tailgate.
        a = (796 if t or s else 784,877 if t or s else 893,710 if t or s else 749)
        # Keep the E93 belt corner on the plane through the rear arch
        # and the two outer corners of the moving cover.
        cab_x = 729.832 if m else 728.347 if self.lci else 729.857
        d = ((776,969,-1925) if t else (774,976,-1530) if s else
             (cab_x,998,-1475) if self.open else (744,979,-1473))
        cowl = [(0,970,945),(386,955,896),(717,932,a[2]+23)]
        if self.two_door:
            rise = (976-929)/(1340-945)
            cowl = [(0,976,945),(390,976-.027*390+rise*(65-.045*390),880),(721,935,744)]
        if t:
            a = self.touring_a
            cowl = [(0,968,925),(400,968.03,876),(713,951,702)]
        else:
            if s:
                a = (796,894,660)
                cowl = [(0,960,840),(386,953,802),(717,931,683)]
            self.hood(cowl,a)
        # Follow the belt between the two screens without an added step
        # at the C-pillar. The door is bounded by the edges of the flares.
        shoulder = [a,mix(a,d,.54),d]
        self.face('paint',*self.waist[3:6],*reversed(shoulder))
        self.face('paint',self.waist[5],self.waist[6],d)
        if t:
            back = [(0,993,-2251),(416,990,-2216),(656,982,-2116)]
        elif s:
            back = [(0,1066,-1905),(418,1054,-1840),(688,1030,-1695)]
        elif self.open:
            back = [(0,1046,-1799),(499,1042,-1734),(710,1018,-1504)]
        else:
            back = [(0,1066,-1921),(564,1055,-1790),(609,1059,-1677)]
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
        if self.two_door or m:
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
        if self.two_door or m:
            # Continue from the lamp tip without a short diagonal above it.
            brow,front,axle,screen = rows
            # The inner bonnet stations lie on a straight line. Only the
            # M power dome needs the extra section above the axle.
            self.face('paint',*brow[:4],front[3],front[0])
            self.strip('paint',brow[3:6],front[3:6])
            inner = axle[:4] if m else [axle[0],axle[3]]
            self.face('paint',front[0],front[3],*reversed(inner))
            self.strip('paint',front[3:6],axle[3:6])
            self.face('paint',brow[5],brow[6],brow[7],front[5])
            self.face('paint',front[5],brow[7],axle[6],axle[5])
            self.face('paint',brow[7],front[7],axle[6])
            self.face('paint',front[7],axle[7],axle[6])
            self.face('paint',*inner,*reversed(screen[:4]))
            self.strip('paint',axle[3:],screen[3:])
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
        if self.two_door:
            # The two coupe screens meet the roof at different inclinations.
            # Keep the backlight centre below the tangent of the roof.
            if sign < 0:
                middle = [(0,1221,-1578),(452,1207,-1504),(591,1184,-1408)]
            else:
                middle = [(0,1154,570),(356,1149,525),(655,1126,425)]
        else:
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
        # Locate the fixed roof by the cowl and the base of the backlight.
        # E92 side elevations coincide there regardless of ride height.
        if t:
            front = [(0,1350,128),(345,1343,109),(604,1310,60)]
            high = [(0,1394,-275),(345,1386,-275),(587,1360,-275)]
            crown = [(0,1400,-709),(345,1392,-709),(587,1366,-709)]
            rear = [(0,1342,-1892),(345,1336,-1862),(610,1280,-1712)]
        elif s:
            # M3 sedan side elevation, measured from the axle midpoint.
            front = [(0,1324,200),(345,1316,174),(593,1285,118)]
            rise = [(0,1390,-12),(345,1382,-12),(576,1341,-12)]
            high = [(0,1436,-300),(345,1425,-300),(564,1378,-300)]
            crown = [(0,1447,-585),(345,1436,-585),(566,1382,-585)]
            fall = [(0,1410,-942),(345,1402,-942),(578,1360,-942)]
            rear = [(0,1360,-1240),(345,1350,-1216),(600,1311,-1156)]
        else:
            # E92: trace the longitudinal arc at the centre, the transverse
            # camber at the crown and the header at the top of the backlight.
            front = [(0,1341,176),(326,1330,151),(558,1303,101)]
            rise = [(0,1390,-4),(326,1378,-4),(543,1347,-4)]
            high = [(0,1414,-212),(326,1402,-212),(534,1369,-212)]
            crown = [(0,1421,-489),(326,1408,-489),(532,1378,-489)]
            fall = [(0,1415,-797),(326,1402,-797),(536,1364,-797)]
            slope = [(0,1390,-1036),(326,1377,-1036),(544,1330,-1036)]
            rear = [(0,1358,-1192),(326,1331,-1196),(552,1299,-1142)]
        mid = self.screen(cowl,front,1)
        terminal = rear
        rows = ([front,high,crown,rear] if t else
                [front,rise,high,crown,fall,rear] if s else
                [front,rise,high,crown,fall,slope,rear])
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
        if self.two_door:
            # Bond the lamp into the roof header. The pane starts at its
            # lower edge, so there is no second surface over the glass.
            _,y,z = rear[0]
            terminal = [(0,y-18,z-48),*rear[1:]]
            upper = (140,y-3,z+6)
            lower = (145,y-20,z-39)
            self.split(rear[0],rear[1],upper)
            self.face('stop',rear[0],upper,lower,terminal[0])
            self.face('roof',upper,rear[1],lower)
        aft = self.screen(back,terminal,-1)
        rear_edge = [aft,back[-1]]
        if self.two_door:
            self.split(terminal[0],terminal[1],lower)
        # The side window sits in a single plane at the seal. Slight
        # camber at its centre avoids a flat reflection across the pane.
        win = ([(604,906),(247,1153),(-71,1306),(-302,1343),(-703,1347),
                (-1440,1287),(-1597,1232),(-1729,1127),(-1747,1084),(-1669,993)] if t else
               [(593,911),(295,1150),(-45,1292),(-321,1330),(-715,1332),
                (-1108,1284),(-1302,1201),(-1388,1128),(-1336,990)] if s else
               [(665,916),(334,1136),(131,1244),(-58,1307),(-240,1327),
                (-490,1334),(-728,1322),(-958,1277),(-1146,1213),(-1260,1156),
                (-1316,1108),(-1293,1051),(-1255,1014),(-1180,1000)])
        # Both ends of the painted sill lie on the glass boundary plane.
        # Otherwise the back of the window overhangs the top of the door.
        rake = .474 if self.two_door else .389
        sweep = (d[0]-a[0]+rake*(d[1]-a[1]))/(a[2]-d[2])
        def pillar(z,h):
            return (a[0]-rake*(h-a[1])+sweep*(a[2]-z),h,z)
        w = [pillar(z,h) for z,h in win]
        if self.two_door:
            # Pair each arc of the side glass with its nearest roof section.
            self.face('frame',a,cowl[-1],mid,w[1],w[0])
            self.face('frame',mid,front[-1],w[2],w[1])
            for i,(p,q) in enumerate(zip(rows,rows[1:]),2):
                self.face('frame',p[-1],q[-1],w[i+1],w[i])
            self.face('frame',rear[-1],aft,w[9],w[8])
            self.face('frame',aft,back[-1],w[10],w[9])
            self.face('frame',back[-1],d,*reversed(w[10:]))
            # Return the glass into the deck on the plane of the C-pillar.
            corner = (613,1081,-1606)
            self.split(aft,back[-1],corner)
            rear_edge.insert(1,corner)
        else:
            self.face('frame',a,cowl[-1],mid,front[-1],*reversed(w[:3]))
            self.face('frame',front[-1],*([rise[-1]] if not t else []),high[-1],w[3],w[2])
            self.face('frame',high[-1],crown[-1],w[4],w[3])
            self.face('frame',crown[-1],*([fall[-1]] if not t else []),rear[-1],w[5],w[4])
            self.face('frame',rear[-1],terminal[-1],aft,back[-1],d,*reversed(w[5:]))
        self.face('frame',*shoulder,w[-1],w[0])
        x,y,z = pillar(-617 if t else -400,1118)
        self.fan('glass',(x+(6 if self.two_door else 21),y,z),w+[w[0]])
        self.window = w
        self.roofline = [a,cowl[-1],mid,*self.roof_edges,*([terminal[-1]] if t else []),*rear_edge,d,shoulder[1]]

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
