"""Read the 1996 two-door elevations in native pixels. Output mm in game axes."""
import json
from pathlib import Path
import sys
from PIL import Image
from statistics import median

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
side, plan = [Image.open(root/(name+'.png')).convert('L') for name in ('side','top')]
scale = (1025-282)/2720
plan_scale = (1293-24)/4675


def write(name,rows):
    (out/name).write_text('[\n  '+',\n  '.join(json.dumps([round(v,2) for v in row]) for row in rows)+'\n]\n')


def bounds(image,u):
    # Middle of the first and last ink strokes. Polarity is black on white.
    col = [image.getpixel((round(u),y)) for y in range(image.height)]
    def edge(row):
        start = next(i for i,t in enumerate(row) if t<128)
        end = next((i for i in range(start+1,min(start+4,len(row))) if row[i]>170),start+3)
        return (start+end-1)/2
    return edge(col),len(col)-1-edge(col[::-1])


def plan_column(z):
    return bounds(plan,24+(2309-z)*plan_scale)


front_mid,rear_mid = [sum(plan_column(z))/2 for z in (1360,-1360)]


def widths(z):
    low,high = plan_column(z)
    # The printed plan is slightly skewed. Follow the centreline between
    # the two axle midpoints, rather than assuming a symmetric silhouette.
    mid = rear_mid+(z+1360)*(front_mid-rear_mid)/2720
    return [(mid-low)*1780/510,(high-mid)*1780/510]


# The plan measures 510 px across the shoulders, the front view 508.
# Use the measured width in that view and the known length in the other axis.
profile = []
for z in range(-2300,2301,50):
    x = 653.5-z*scale
    y = median(bounds(side,x+d)[0] for d in (-1,0,1))
    left,right = widths(z)
    if 400<=z<=500:
        left,right = [a+(b-a)*(z-350)/200 for a,b in zip(widths(350),widths(550))]
    profile.append((z,(380-y)/scale,left,right))
write('profile.json',profile)

# Upper and lower edges of the side daylight opening, traced in side.png.
# Join across the printed B pillar and the mirror as one continuous pane.
upper = [(478,131),(531,93),(583,58),(614,39),(634,32),(663,29),
         (710,27),(760,27),(796,31),(834,40),(872,55),(907,76),
         (944,101),(951,108),(950,111)]
lower = [(478,131),(590,127),(740,123),(808,120),(906,114),(950,111)]


def ordinate(path,x):
    for (u,y),(v,b) in zip(path,path[1:]):
        if u<=x<=v:
            return (380-y-(b-y)*(x-u)/(v-u))/scale
    raise ValueError(x)


write('side-window.json',[(z,ordinate(lower,653.5-z*scale),ordinate(upper,653.5-z*scale))
                          for z in range(-1050,601,50)])

# Continuous crease between the door shoulder and the lamp corner. The
# strongest ink in this narrow band is the thin line under the handle.
def shoulder(z):
    x = round(653.5-z*scale)
    # Narrow search at door handle, broaden forward of the door.
    band = range(166 if -520<=z<=-250 else 160,184)
    ink = {y:sum(side.getpixel((x+d,y))<110 for d in range(-6,7)) for y in band}
    return (380-median([y for y in band if ink[y]>=max(ink.values())-1]))/scale


write('waist.json',[(z,shoulder(z)) for z in range(-2050,901,50)])
