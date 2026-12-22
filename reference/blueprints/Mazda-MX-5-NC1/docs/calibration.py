"""Pixel measurements on the unmodified, uniformly rasterised elevations.
The origin is the midpoint of the axles on the ground, except in plan (centreline).
"""
def calibration(version):
    # Projected width (excluding mirrors), wheel centres, bumper tips.
    front, rear, side, top = {
        1: ((564,721,952), (564,725,958), (462.5,1741.5,729), (31.5,2219.5,572.5)),
        2: ((417.5,518,676), (408.5,518,680), (346.5,1276.5,534), (25,1598,401)),
        3: ((401,515,672), (397.5,515,675), (346.5,1261,515), (25,1598,401)),
    }[version]
    length = 3995 if version == 1 else 4020
    scale = (top[1]-top[0])/length
    return dict(front=(*front[:2],front[2]/1.72), rear=(*rear[:2],rear[2]/1.72),
                side=((side[0]+side[1])/2, side[2], (side[1]-side[0])/2.33),
                top=(top[0]+(length-2050)*scale,top[2],1000*scale))
