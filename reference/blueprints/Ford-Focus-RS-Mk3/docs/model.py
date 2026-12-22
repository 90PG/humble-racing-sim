"""2016 Ford Focus RS Mk3, EU. Millimetres, +Z forward, +Y up."""
import sys
from pathlib import Path

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(folder.parent))
from blender_shell import Skin, End, build, plane_height, solve


class Focus:
    code, key, version, color = 'FocusRS', 'focusrs', '2016 Mk3', '129de2'
    views = 'C346 five-door • RS package from Ford UK'
    reference = 'Facelift elevations, early Mk3 plan. See README for RS changes.'
    images = dict(front=(56,90.5,91/1.823), rear=(56,90.5,91/1.823),
                  side=(127.5,90.5,135/2.647), top=(125,60.5,217/4.358))
    size = 4390,1823,1472,2647,940
    tracks = 1564,1539
    sill = 172


def body(c):
    shell = Skin()
    paint, face, fan = shell.paint, shell.face, shell.fan
    length, width, height, wb, overhang = c.size
    axle = wb/2
    front, rear = axle+overhang, length-axle-overhang
    # Planar shoulder and door, with a separate return past each wheel.
    knee = 264
    end = axle+knee
    def crease(z):
        return 895-.064*z
    def flank(z,h):
        return width/2+.046*(h-crease(z))-.092*max(z-end,0)-.136*max(-end-z,0)
    def side(z,h):
        return flank(z,h),h,z
    def belt(z):
        return crease(z)+64
    def post(z,h):
        return 815-.504*(h-belt(z)),h,z

    A,B = [post(z,belt(z)) for z in (1100,-1560)]
    F,R = [side(z,crease(z)) for z in (end,-end)]
    sf,sr = [post(z,belt(z)) for z in (725,635)]
    foot = (815+(width/2-815)*.5,belt(680)-32,680)
    paint(F,R,B,sr,foot,sf,A)

    # Two folds per lamp. The light replaces the surrounding sheet metal.
    nose = End(1,700,[(0,2196),(432,2154),(709,2005),(850,1715)],[-.56,-.56,-.96])
    lo = nose.row(627,flank)
    p0,p2,p3 = nose.point(0,0,758),nose.joint(2,813),nose.point(2,809,842)
    c0,c2 = (0,1002,1345),(741,973,1154)
    crest = (0,plane_height(c0,c2,p2,0,p2[2]),p2[2])
    c1 = (430,plane_height(c0,c2,p2,430,1305),1305)
    def edge(h):
        x,_,z = nose.joint(1,h)
        return h-plane_height(p0,p2,crest,x,z)
    p1 = nose.joint(1,solve(edge,760))
    hood,cowl = [p0,p1,p2,p3],[c0,c1,c2]
    nose.surround(shell,'head',lo,hood,(
        ([(489,733),(561,668)],686,[(805,718)]),
        ([(489,733)],796,[(808,830),(818,811)])))
    paint(p0,p1,p2,crest)
    paint(crest,p2,c2,c1,c0)
    paint(p2,c2,p3)
    paint(lo[3],p3,F)
    paint(F,p3,A)
    paint(A,p3,c2)

    hatch = End(-1,970,[(0,2010),(484,1970),(748,1848),(867,1620)],[-.19,-.19,-.56])
    below = hatch.row(862,flank)
    deck = [hatch.point(0,0,1052),hatch.joint(1,1063),hatch.joint(2,1097),hatch.point(2,851,1068)]
    hatch.surround(shell,'tail',below,deck,(
        ([(567,960),(616,898)],892,[(792,974),(855,999)]),
        ([(567,960),(707,1051)],1077,[(855,1013)])))
    paint(R,below[3],deck[3])
    paint(R,deck[3],B)

    # Bumper facets have their own sweep, just below the lamp seats.
    def bumper(sign,depth,level,base,contour,pitch,above):
        planes = End(sign,level,[(0,depth),*contour],[pitch]*3)
        upper,lower = [planes.row(h,flank) for h in (level,base)]
        for i in range(3):
            paint(upper[i],upper[i+1],lower[i+1],lower[i])
        for i in range(3):
            tag = 'trim' if sign==1 and i==0 else 'paint'
            fan(tag,above[i],above[i+1],upper[i+1],upper[i])
        return planes,upper,lower
    apron,nose_rim,lip = bumper(1,front-18.4,610,150,[(629,2160),(805,1955),(900,1660)],-.04,lo)
    valance,tail_rim,heel = bumper(-1,rear,560,204,[(650,rear-650*40/484),(810,1900),(900,1670)],.14,below)

    # Open wheel wells and floor adapted from the shared Toyota hatchback layout.
    radius, arc_y, spring, crown = 377,452,615,707
    def arch(z,inner):
        h0,h1 = (lip[-1][1],c.sill) if z>0 else (c.sill,heel[-1][1])
        offsets = [radius,radius-8,knee,92,-92,-knee,8-radius,-radius]
        heights = [h0,arc_y,spring,crown,crown,spring,arc_y,h1]
        ring = [side(z+k,h) for k,h in zip(offsets,heights)]
        a,b = (inner,h0,z+radius),(inner,h1,z-radius)
        u,v = (inner,750,z+radius),(inner,750,z-radius)
        fan('trim',u,a,*ring[:4],v)
        fan('trim',v,b,*ring[:2:-1])
        face('trim',a,b,v,u)
        return ring,[ring[0],a,b,ring[-1]]

    f,pf = arch(axle,403)
    r,pr = arch(-axle,555)
    paint(F,lo[-1],nose_rim[-1],lip[-1],*f[:3])
    paint(F,R,*r[5::-1],*f[:1:-1])
    paint(R,below[-1],tail_rim[-1],heel[-1],*r[:4:-1])
    def floor(*row):
        face('trim',*row,*[(-x,h,z) for x,h,z in reversed(row)],full=True)
    floor(*lip,*pf[:2])
    floor(*pf[1:3])
    floor(*pf[2:],*pr[:2])
    floor(pr[1],pr[2])
    floor(*heel,pr[3],pr[2])

    # Swept windscreen, short quarter light and rising window sill.
    brow,peak,after,root = (0,1395,476),(0,height,-201),(0,1444,-938),(0,1383,-1420)
    def rail(a,b,z):
        def error(h):
            return h-a[1]-(b[1]-a[1])*(z-a[2])/(b[2]-a[2])+.056*post(z,h)[0]
        return post(z,solve(error))
    r1,r2,r3,r4 = rail(brow,peak,378),rail(brow,peak,-201),rail(peak,after,-938),rail(after,root,-1420)
    wind = [brow,r1]
    face('roof',peak,brow,r1,r2)
    face('roof',peak,r2,r3,after)
    inner = tuple(x+(y-x)*.85 for x,y in zip(root,r4))
    face('roof',after,r3,r4,inner,root)
    w = [post(z,h) for z,h in [(1008,923),(393,1280),(144,1349),
        (-159,1377),(-885,1346),(-1245,1304),(-1482,1248),(-1188,1080)]]
    face('frame',c2,A,r1)
    face('frame',A,r1,r2,*w[2::-1])
    face('frame',r2,r3,r4,*w[5:1:-1])
    face('frame',r4,B,*w[7:4:-1])
    face('frame',B,sr,sf,A,w[0],w[-1])
    u,v = [(post(z,h)[0]+19,h,z) for z,h in [(215,1120),(-769,1195)]]
    fan('glass',u,v,*w[3::-1],v)
    face('glass',v,w[0],w[-1])
    fan('glass',v,*w[3:])

    back = [(0,1073,-1976),(410,1080,-1941),(649,1102,-1810)]
    lintel = [(0,1329,-1508),(570,1300,-1450)]
    fan('paint',deck[1],deck[0],*back,deck[2])
    paint(deck[2],back[-1],deck[3])
    fan('paint',back[-1],lintel[-1],r4,B,deck[3])
    jamb = tuple(x+(y-x)*.85 for x,y in zip(*lintel))
    fan('trim',root,inner,jamb,lintel[0])
    for bottom,top,mid,outer in ((cowl,wind,(0,1224,942),(442,1209,865)),
                                 (back,lintel,(0,1215,-1784),(370,1212,-1746))):
        rim = top if top is wind else [top[0],jamb,top[1]]
        fan('glass',outer,mid,*bottom,*reversed(rim),mid)

    # The RS spoiler rises away from the hatch. Open centre under the blade.
    def wing(x):
        return [(x,h,z) for h,z in [(1389,-1500),(1467,-1796),(1432,-1785),(1358,-1508)]]
    a,b = wing(0),wing(665)
    cut = wing(665*.85)
    face('roof',a[0],a[1],b[1],b[0])
    face('roof',a[1],a[2],cut[2],b[2],b[1])
    face('roof',a[0],a[3],cut[3],b[3],b[0])
    face('trim',a[2],a[3],cut[3],cut[2])
    face('roof',*b)
    # Pylons meet the blade underside and rear header at shared edges.
    def support(t):
        def along(a,b):
            return tuple(x+(y-x)*t for x,y in zip(a,b))
        return [along(root,r4),along(*lintel),along(a[2],b[2]),along(a[3],b[3])]
    left,right = support(.85),support(1)
    for i in (0,2):
        fan('paint',left[i-1],left[i],right[i],right[i-1])
    for row in (left,right):
        fan('paint',row[1],*row[2:],row[0])

    mirror = [(x,1010+dh,680-.46*(x-815)) for x,dh in
              [(813,-53),(985,-45),(1005,32),(943,75),(824,66)]]
    cap = (902,1024,759)
    face('mirror',*mirror)
    fan('housing',cap,*mirror[1:],mirror[0])
    for p,q,a,b in [(sf,foot,cap,mirror[1]),(foot,sr,mirror[1],mirror[0]),(sr,sf,mirror[0],cap)]:
        face('trim',p,q,a)
        face('trim',q,a,b)

    # Hexagonal upper grille, central intercooler and outboard ducts.
    nose.insert(shell,'grille',[(0,627),(432,627),(332,727),(0,727)])
    apron.insert(shell,'grille',[(0,407),(548,407),(628,498),(629,610),(0,610)])
    apron.insert(shell,'grille',[(0,205),(564,205),(449,380),(0,380)])
    apron.insert(shell,'grille',[(641,222),(804,222),(779,476),(696,476),(641,380)])
    valance.insert(shell,'grille',[(0,207),(648,207),(519,430),(0,430)])
    # Number plate fitted to the upper tailgate plane, below the rear lamps.
    def plate(x,h):
        p,q,r = [(x,z,h) for x,h,z in (below[0],below[1],tail_rim[1])]
        return x,h,plane_height(p,q,r,x,h)-2
    face('metal',plate(0,714),plate(255,714),plate(255,819),plate(0,819))
    for tag,radius,offset in [('metal',65,5),('grille',50,8)]:
        valance.insert(shell,tag,[(450+radius*dx,305+radius*dy) for dx,dy in
            [(1,0),(.5,.87),(-.5,.87),(-1,0),(-.5,-.87),(.5,-.87)]],offset)

    def metres(values):
        return [round(v/1000,6) for v in values]
    def profile(points):
        return [metres((z,h)) for x,h,z in points]
    shell.physics = dict(
        headCenter=metres(nose.point(1,663,737)),rearIndicator=metres(hatch.point(1,708,971)),
        body=[metres((z,x,h)) for x,h,z in (tail_rim[0],R,F,(0,150,front))],
        cabin=[metres((A[1],A[0],B[2],A[2],B[0],B[1])),
               metres((height,r2[0],after[2],peak[2],r3[0],after[1]))],
        windscreen=metres((c0[1],c2[0],c0[2],height,r1[0],brow[2])),
        roofline=profile([A,c2,r1,r2,r3,r4,B]),sideGlass=profile(w))
    shell.stations = dict(nose=nose_rim,hood=hood,cowl=cowl,deck=deck,back=back,lintel=lintel)
    return shell


out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
source = build(Focus,folder,out,body,'Ford Focus RS',limit=500)
(out/'focusrs-mesh.mjs').write_text('// Blender • reference/blueprints/Ford-Focus-RS-Mk3/docs/model.py • mm, +Z forward, Y up.\n'+source)
