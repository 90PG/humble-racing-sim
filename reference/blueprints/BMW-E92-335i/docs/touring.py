"""Join the Touring to the E90 shell. The LCI gets its own M Sport valance."""
import json
import side_panels
from e9x_refs import ROOT


def front(body):
    # The JSON contains the installed coordinates, including the 15 mm lift.
    # Use complete faces so the two lamp carriers stay exactly as on the E90.
    source = ROOT/'BMW-E90-335i/docs/e90-mesh.json'
    parts = json.loads(source.read_text())
    for key in ('paint','head','trim','grille','metal'):
        for tri in parts[key]:
            if min(z for x,y,z in tri)<=0 or (key=='trim' and min(y for x,y,z in tri)>800):
                continue
            # The saloon shoulder continues to a different door station.
            # Rebuild its return from the common wheel opening below.
            if key=='paint' and any(abs(x)>850 and (z in (925,929,963,1161) or
                                                     (y,z)==(734,1380)) for x,y,z in tri):
                continue
            insert = key in ('grille','metal')
            # On the facelift keep the arch, floor, bonnet and lamp seats.
            # Cut the donor at the crease from the kidney to the arch.
            if body.lci and (insert or (key=='paint' and
                    min(z for x,y,z in tri)>1785 and min(y for x,y,z in tri)<530)):
                continue
            if body.lci and not insert:
                # Lift the bonnet pressing and turn the outside lens tip up.
                # Apply each change to both the carrier and the adjoining skin.
                shifts = {493:(0,16,0), 545:(0,3,9), 626.36:(0,6,12),
                          708:(0,6,13), 725.195:(0,4,10), 806:(0,6,7),
                          826:(0,10,0), 610.622:(0,7,12)}
                tri = [(x,y+dy,z+dz) for x,y,z in tri
                       for _,dy,dz in [shifts.get(abs(x),(0,0,0))]]
            body.face(key,*tri,sides=(1,),outward=(0,0,1) if insert else None)
    if body.lci:
        sport_bumper(body)
        # 2009 NL book, p.2 and p.26. One continuous curved rim per kidney.
        edge = [(13,701),(37,718),(208,724),(329,710),(346,681),
                (305,593),(258,561),(55,553),(15,578)]
        for key,sx,sy,offset in [('metal',1,1,4),('grille',.907,.835,8)]:
            line = [(174+(x-174)*sx,635+(y-635)*sy) for x,y in edge]
            body.face(key,*[(x,y,2085.772-.048*x-.312*(y-530)+offset)
                            for x,y in line],outward=(0,0,1))
    body.bottom = 169
    body.brow = [(0,743,2019.316)]
    body.split((-433,169,994),(433,169,994),(0,169,994))


def sport_bumper(body):
    # BMW Touring NL 2009, p.18, M sportpakket. Reuse the actual seam
    # vertices of the carrier above, and the original undertray below.
    cap = [(0,530,2085.772),(371.614,530,2067.935),(694.685,532.163,1983.301),
           (772.787,541.466,1935.436),(864.565,549,1790)]
    foot = [(0,169,2135),(207.297,169,2125.05),(698.936,169,1958.876),
            (795.954,169,1898.724),(844.796,169,1821.327)]
    def edge(height):
        x,y,z = foot[-1]
        u,v,w = cap[-1]
        t = (height-y)/(v-y)
        return x+t*(u-x),height,z+t*(w-z)
    shoulder = [(0,397,2105),(331,397,2089),(408,407,2075),(627,412,2017),
                (699,409,1974),(783,402,1922),edge(398)]
    lip = [(0,196,2130),(262,196,2116),(368,204,2086),(614,212,2006.3),
           (703,217,1963),(784,218,1906),edge(208)]
    body.split(foot[-1],cap[-1],shoulder[-1])
    body.split(foot[-1],shoulder[-1],lip[-1])
    for outer,inner in ((cap,shoulder),(foot,lip)):
        body.face('paint',outer[0],outer[1],inner[1],inner[0])
        body.face('paint',outer[1],inner[1],inner[2])
        body.face('paint',outer[1],inner[2],inner[3],outer[2])
        body.face('paint',outer[2],inner[3],inner[4])
        body.strip('paint',outer[2:],inner[4:])
    body.sport_intakes(lip,shoulder)
    # Plain plate on the shallow centre pressing above the inlet.
    body.face('metal',*[(x,h,2111-.048*x-.145*(h-397))
                        for x,h in ((0,408),(258,408),(258,514),(0,514))],
              outward=(0,0,1))


def join(body,r,floor,rear_lip):
    # Coordinates on the shared E90 wheel opening, in installed mm.
    inner,lip,skirt = (433,169,994),(880.841,169,994),(868.492,236.114,994)
    arch = [(884.695,653,1580),(888.562,715,1380),(886.725,653,1180),(879.516,476,996)]
    crest = (889.952,755.543,1473.462)
    a = (798.53,884.167,705)
    seam = (876,773,705)
    b = floor[0]
    rib = (b[0]-10,270,b[2])
    def paint(*points):
        body.face('paint',*points)
    paint(lip,skirt,rib,b)
    paint(crest,a,seam)
    body.fan('paint',rib,[b,*rear_lip[:2]])
    front,rear = side_panels.doors(paint,(seam,skirt),(r[0],rib),touring=True)
    side_panels.front_return(paint,front,crest,arch)
    side_panels.rear_return(paint,rear,r[1:],rear_lip[1:-1],pivot=body.bumper_joint)
    body.face('trim',(0,169,994),inner,lip,*floor[:3],(0,169,floor[2][2]))
    return seam,a


SHELF_END = ((791,615,-2038),(805,615,-2038))


def hatch(body, bumper, floor, apron):
    """Large planes across the hatch. The top of the bumper is a single
    loading step that wraps around the bottom corners of the door.
    """
    late = body.lci
    depth = 8 if late else 0
    # Separate the faceted corner from the broad flat area underneath
    # the registration recess, retaining a constant depth gradient there.
    def gate(x,y):
        return (x,y,-2299-depth+.085*x+.035*(y-598))
    root = [gate(0,598),gate(429,598),gate(516,607),(590,728,-2228-depth)]
    # Let the loading step die into the hatch radius at a shared vertex.
    lip = [(0,581,-2336-depth),(426,581,-2300-depth),root[2],
           (623,592,-2252) if late else (615,596,-2238),
           (713,642,-2157) if late else (709,632,-2152),
           (774,669,-2066) if late else (780,660,-2053),SHELF_END[late]]
    # Carry each change in slope through the step to the lamp edge.
    body.strip('paint',bumper,lip)
    body.strip('paint',lip[:4],root)
    toe = (799,714,-2004) if late else (791,710,-1999)
    outer = [(590,728,-2228-depth),(714,718,-2127),(775,715,-2044),toe]
    if late:
        outer[1:3] = [(714,719,-2127),(775,715,-2044)]
    body.strip('paint',lip[3:],outer)
    # The facelift has a steeper inner edge and a step at the hatch joint.
    if late:
        start = (406,874,-2267)
        inner = [(453,774,-2268),(470,751,-2268),(497,735,-2266),(550,729,-2255)]
        crown = [(633,906,-2207),(643,939,-2192),(683,939,-2175),
                 (719,925,-2142),(789,766,-2010)]
    else:
        start = (415,871,-2257)
        inner = [(428,845,-2260),(486,769,-2256),(554,733,-2243)]
        crown = [(434,888,-2250),(549,926,-2222),(666,940,-2167),
                 (719,919,-2112),(787,753,-1998)]
    bead = [gate(0,675),gate(225,675),gate(306,718),gate(366,877),gate(0,877)]
    inside = [(0,702,-2233-depth),(264,702,-2233-depth),
              (295,854,-2233-depth),(0,854,-2233-depth)]
    body.face('paint',root[0],root[1],bead[1],bead[0])
    body.face('paint',bead[1],root[1],root[2],root[3],*reversed(inner),start,bead[3],bead[2])
    body.face('paint',bead[0],bead[1],bead[2],inside[1],inside[0])
    body.face('paint',bead[2],bead[3],inside[2],inside[1])
    body.face('paint',bead[3],bead[4],inside[3],inside[2])
    body.face('paint',*inside)
    body.face('metal',(0,720,-2237-depth),(253,720,-2237-depth),
              (253,843,-2237-depth),(0,843,-2237-depth),outward=(0,0,-1))
    body.face('tail',start,*inner,outer[0],*reversed(crown[:3]))
    body.face('tail',outer[0],outer[1],crown[3],crown[2])
    body.face('tail',outer[1],outer[2],toe,crown[4],crown[3])
    # The broad stamped panel continues up to the foot of the glass.
    # Only the outer ramp, above the lens, changes plane.
    shoulder = (789,837,-1967)
    body.deck = [bead[4],bead[3],start,*crown[:4],shoulder]
    body.face('paint',crown[3],crown[4],shoulder)
    body.split(crown[3],crown[4],(764 if late else 753,852,-2053))
    body.rear_side = [floor,apron,bumper[-1],lip[-1],toe,crown[4],shoulder]


def under_glass(body,back):
    edge = body.deck
    body.face('paint',*edge[:3],back[1],back[0])
    body.face('paint',*edge[2:5],back[2],back[1])
    body.face('paint',*edge[4:],back[2])
    if body.lci:
        body.split(edge[5],edge[6],(702,934,-2157))
