"""E9x door pressings and arch returns, in installed millimetres.

All boundaries come from the adjoining panels. Keep the chosen diagonals
on the curved returns so light follows the arch on both sides of the car.
"""


def fan(paint, pole, *rim):
    for a, b in zip(rim, rim[1:]):
        paint(pole, a, b)


def strip(paint, left, right):
    assert len(left) == len(right)
    for a, b, c, d in zip(left, left[1:], right, right[1:]):
        fan(paint, a, b, d, c)


def doors(paint, front, rear, *, coupe=False, touring=False, m=False):
    """Run a shallow hollow between the shoulder and the rising rocker."""
    saloon = not (coupe or touring or m)

    def section(ends, forward):
        top, sill = ends
        x, y, z = top
        if touring or saloon:
            z = (856 if touring else 929) if forward else -925
        else:
            z += -62 if forward else 68
        if m:
            high, middle = (x-6, y-76, z), (x-3, y-250, z)
        elif touring and forward:
            # Taper into the shorter shoulder below the Touring A-pillar.
            high, middle = (x-3.2, y-64, 750), (x-2.3, y-242, 816)
        else:
            high = (x-4.8, y-(63 if coupe else 64), z)
            middle = (x-2.3, y-(249 if coupe else 242), z)
        rise = 65 if forward else 85
        rake = .032 if saloon else .085 if coupe else .124
        lower = (sill[0]-rake*rise, sill[1]+rise, z)
        return top, high, middle, lower, sill

    front_edge = section(front, True)
    rear_edge = section(rear, False)
    strip(paint, front_edge, rear_edge)
    return front_edge, rear_edge


def front_return(paint, door, crest, rim):
    """Four-door M Sport wing from the shared lamp carrier to the sill."""
    top, high, middle, low, sill = door
    start, crown, upper, lower = rim
    edge = (upper[0]-7, upper[1]+26, upper[2]-19)
    foot = (lower[0]-8, lower[1]+15, lower[2]-33)
    # Intersect the arch crown with the plane through the shoulder and
    # the outer fold to avoid a narrow diagonal highlight on the wing.
    dx, dy, dz = (v-u for u, v in zip(crest, top))
    ex, ey, ez = (v-u for u, v in zip(crest, edge))
    h, z = crown[1]+19, crown[2]
    x = crest[0] - ((dz*ex-dx*ez)*(h-crest[1]) + (dx*ey-dy*ex)*(z-crest[2]))/(dy*ez-dz*ey)
    cap = (x, h, z)
    strip(paint, [crown, upper, lower, sill], [cap, edge, foot, low])
    paint(start, crown, cap)
    fan(paint, cap, start, crest, top, edge)
    fan(paint, edge, top, high, middle, foot)
    paint(foot, middle, low)


def rear_return(paint, door, shoulder, rim, *, m=False, pivot=None):
    """Follow the existing wheel opening, fading into the bumper at the rear."""
    top, high, middle, low, sill = door
    crest, end = shoulder
    if len(rim) == 5:  # pre-LCI saloon
        offsets = [(12,11,38), (11,32,22), (9,38,0), (13,32,-22)]
    else:
        offsets = [(14,6,28), (14,21,29), (13,33,17), (12,39,0), (13,33,-16), (15,20,-27)]
    depth = .82 if m else .46
    fold = [(x-depth*dx, y+dy, z+dz) for (x,y,z),(dx,dy,dz) in zip(rim[:-1], offsets)]
    foot, upper = fold[:2]
    if len(rim) == 5:
        fan(paint, crest, top, *fold[1:], end)
        paint(end, fold[-1], rim[-1])
        paint(top, upper, high)
    else:
        fan(paint, crest, top, *fold[2:5], end)
        fan(paint, end, *fold[4:], pivot)
        paint(pivot,fold[-1],rim[-1])
        fan(paint, fold[2], top, high, upper)
    fan(paint, upper, high, middle, foot)
    paint(foot, middle, low)
    strip(paint, rim[:-1], fold)
    paint(rim[-2], rim[-1], fold[-1])
    fan(paint, sill, rim[0], foot, low)
