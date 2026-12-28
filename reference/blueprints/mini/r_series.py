"""Construction of the R-series monocoque, in mm from the axle midpoint.
+Z is forwards. Rear sections use positive depth aft.
"""


def back(x,y,d):
    return x,y,-d


def mirror(p):
    return -p[0],p[1],p[2]


def plane(a,b,c):
    u,v = [tuple(x-y for x,y in zip(p,a)) for p in (b,c)]
    n = (u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
    return n,a


def intersect(a,b,sheet):
    n,p = sheet
    t = sum(w*(x-y) for w,x,y in zip(n,p,a))/sum(w*(x-y) for w,x,y in zip(n,b,a))
    return tuple(x+t*(y-x) for x,y in zip(a,b))


def level(sheet,x,z):
    return intersect((x,0,z),(x,1000,z),sheet)


def build(profile,parts,face,design,works=False):
    def add(tag,*pts,both=False):
        face(tag,*(tuple(w/1000 for w in p) for p in pts),both=both)

    def pair(tag,*pts):
        add(tag,*pts,both=True)

    def across(tag,a,b):
        add(tag,mirror(a),a,b,mirror(b))

    def band(tag,top,base,reverse=False):
        assert len(top)==len(base)
        for corners in zip(top,top[1:],base[1:],base):
            pair(tag,*(corners[::-1] if reverse else corners))

    front_lip,rear_lip = design.arches()
    floor_height = profile['sill']*1000
    # Use the same steering envelope as the other MINI bodies. Each arch
    # has a narrow crown between the two upper tangencies of the opening.
    # Reuse the lip vertices on both the wing and the wheel well.
    points = {round(z*1000): (round(y*1000,3),round(z*1000,3))
              for x,y,z in zip(*[iter(parts['trim'])]*3) if x>.68 and .41<y<.70}
    def well(sign,width,lip):
        front = sign>0
        def at(x,z):
            y,d = points[sign*z]
            return (x,y,d)
        ground = profile['frontSill']*1000 if front else floor_height
        a,b,c,d,e,f,g,h,i = inner = [
            (766 if front else 752,design.heel(front,ground),sign*1595.95),
            at(791 if front else 777,1596),at(818,1513),at(833,1353),
            (836,690,sign*1233.5),at(834,1114),at(827,954),at(813,871),
            (790,floor_height,sign*871.05)]
        outer = [(x,y,z*sign) for x,y,z in lip]
        lo = (width,ground,a[2])
        hi = (width,e[1],a[2])
        far = (width,e[1],i[2])
        end = (width,i[1],i[2])

        def wall(*pts):
            pair('trim',*(pts if front else pts[::-1]))
        band('trim',inner,outer,not front)
        wall(a,lo,hi,b)
        # Route both diagonals through the tangencies, never across
        # the opening swept by the tyre at lock and minimum ride height.
        wall(hi,d,c)
        wall(hi,c,b)
        wall(d,hi,e)
        wall(e,hi,far)
        wall(e,far,f)
        wall(far,h,g)
        wall(far,g,f)
        wall(h,far,end,i)
        wall(end,far,hi,lo)
        wall(lo,a,outer[0])
        across('trim',end,lo) if front else across('trim',lo,end)
        return outer,lo,end,i

    front,front_floor,front_end,front_in = well(1,449.985,front_lip)
    rear,rear_floor,rear_end,rear_in = well(-1,610,rear_lip)
    across('trim',rear_end,front_end)
    pair('trim',rear_end,rear_in,front_in,front_end)
    options = {}
    if works:
        from r56_jcw import skirt
        skirt(pair,front[-1],rear[-1],front_in,rear_in)
        options['works'] = True
    else:
        pair('trim',front_in,rear_in,rear[-1],front[-1])

    # The door skin is almost flat below the shoulder. Roll it in towards
    # the lower window seal, then pick up the two wheel-arch shoulders.
    toe,waist,hip,door,crease,shoulder = design.flank()
    pair('paint',front[8],rear[8],rear[7],front[7])
    pair('paint',front[7],rear[7],hip,waist)
    pair('paint',front[7],waist,front[6])
    pair('paint',rear[7],rear[6],hip)
    pair('paint',front[6],waist,front[5])
    pair('paint',hip,rear[6],rear[5])
    pair('paint',waist,hip,crease,door)
    pair('paint',door,crease,shoulder,toe)
    pair('paint',hip,rear[5],crease)
    pair('paint',rear[5],rear[4],crease)
    pair('paint',rear[4],rear[3],crease)

    # Intersect the crown with the side planes. The top of the windshield
    # and the top of the backlight need not be at the same height.
    cowl,rim,top,middle,header,bow,sill,base,glass = design.cabin(toe)
    first,last,fore,aft,a,b,c,trailing = rim
    leading = top[2]
    pair('roof',a,b,fore)
    pair('roof',b,c,aft)
    add('roof',fore,b,mirror(b))
    add('roof',mirror(b),b,aft)
    pair('hardtop',a,first,b)
    pair('hardtop',first,last,b)
    pair('hardtop',b,last,c)
    pair('hardtop',first,leading,trailing,last)
    band('glass',cowl,middle)
    band('glass',middle,top)
    pair('roof',top[0],top[1],a)
    pair('roof',top[1],leading,first,a)
    pair('roof',top[0],a,fore)

    band('glass',header,bow)
    band('glass',bow,sill)
    pair('roof',c,header[1],header[0])
    pair('roof',aft,c,header[0])
    pair('roof',last,header[2],header[1],c)
    pair('roof',last,trailing,header[2])
    pair('frame',trailing,bow[2],header[2])
    pair('frame',trailing,base,bow[2])
    pair('frame',base,sill[2],bow[2])

    # The long side pane is continuous. Keep a narrowing black strip
    # around the quarter light and a separate A-pillar beside the screen.
    l,m,n,o,q,r = glass
    pair('glass',n,m,l)
    pair('glass',r,n,l)
    pair('glass',r,q,o,n)
    pair('frame',l,m,middle[2])
    pair('frame',m,leading,middle[2])
    pair('frame',l,middle[2],toe)
    pair('frame',n,trailing,leading,m)
    pair('frame',o,trailing,n)
    pair('frame',q,trailing,o)
    pair('frame',q,base,trailing)
    pair('frame',r,base,q)
    pair('frame',l,toe,base,r)
    pair('paint',shoulder,base,toe)
    def zy(v):
        return [round(v[2]/1000,6),round(v[1]/1000,6)]
    profile['sideGlass'] = [zy(v) for v in glass]
    profile['roofline'] = [zy(v) for v in [toe,middle[2],leading,first,a,b,c,last,
                           trailing,header[2],bow[2],sill[2],base]]
    def cabin_row(height,front,back):
        return [round(k/1000,6) for k in (height,front[0],back[2],front[2],back[0],back[1])]
    profile['cabin'] = [cabin_row(toe[1],toe,base),cabin_row(b[1],leading,trailing)]

    design.wing(pair,across,band)
    design.rear_body(pair,add,across,band,sill,base,shoulder,crease,rear,rear_floor,**options)
    design.front_body(pair,add,across,band,cowl,door,waist,front,front_floor,**options)
    fittings(pair,design.mirrors())


def fittings(pair,points):
    # Six-sided mirror housing and support base on the door side of the
    # window reveal. The cap follows the roof finish in the garage.
    rim,cap,mount = points
    pair('mirror',*rim)
    idx = [0,1,1,2,3,3,0]
    for i,(j,k) in enumerate(zip(idx,idx[1:])):
        pair('housing',rim[(i+1)%len(rim)],rim[i],cap[j])
        if k!=j:
            pair('housing',rim[(i+1)%len(rim)],cap[j],cap[k])
    pair('housing',*cap[::-1])
    for i in range(3):
        pair('trim',(826,959,416),mount[i],mount[(i+1)%3])
    pair('trim',*mount[::-1])
