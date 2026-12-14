"""全国游戏坐标 ↔ WGS84 ↔ NZTM(2193) 换算（球面 aeqd，Snyder 方位角形式）。

全国框架 = 球面 aeqd（R=6378137，中心 [-41.5, 172.8]），x=东，z=-北（北为负 z）。
校验锚点：nz.js wellington origin [174.7763,-41.2865] → start [165299,-21880]。
"""
import math
from pyproj import Transformer

R = 6378137.0
LAT0, LON0 = math.radians(-41.5), math.radians(172.8)
S0, C0 = math.sin(LAT0), math.cos(LAT0)
_T2193 = Transformer.from_crs(4326, 2193, always_xy=True)
_T4326 = Transformer.from_crs(2193, 4326, always_xy=True)

def lonlat_to_nation(lon, lat):
    lam, phi = math.radians(lon), math.radians(lat)
    dlam = lam - LON0
    sinphi, cosphi = math.sin(phi), math.cos(phi)
    cosc = S0*sinphi + C0*cosphi*math.cos(dlam)
    c = math.acos(max(-1.0, min(1.0, cosc)))
    sc = math.sin(c)
    # 方位角（自北顺时针）：atan2(sinΔλ cosφ, cosφ0 sinφ − sinφ0 cosφ cosΔλ)
    a = math.sin(dlam)*cosphi
    b = C0*sinphi - S0*cosphi*math.cos(dlam)
    theta = math.atan2(a, b)
    north = R*sc*math.cos(theta)
    east = R*sc*math.sin(theta)
    return east, -north

def nation_to_lonlat(x, z):
    east, north = x, -z
    rho = math.hypot(east, north)
    if rho == 0: return math.degrees(LON0), math.degrees(LAT0)
    c = rho/R
    sc, cc = math.sin(c), math.cos(c)
    sa = east/rho*sc   # a = sinc·sinθ
    b = north/rho*sc   # b = sinc·cosθ
    sinphi = S0*cc + C0*b
    phi = math.asin(max(-1.0, min(1.0, sinphi)))
    dlam = math.atan2(sa*C0, cc - S0*sinphi)
    return math.degrees(LON0 + dlam), math.degrees(phi)

def nation_to_nztm(x, z):
    return _T2193.transform(*nation_to_lonlat(x, z))

def nztm_to_nation(e, n):
    return lonlat_to_nation(*_T4326.transform(e, n))

if __name__ == "__main__":
    x, z = lonlat_to_nation(174.7763, -41.2865)
    print(f"Civic Square -> ({x:.0f}, {z:.0f})  期望 (165299, -21880)")
    for lon, lat in [(174.7763,-41.2865), (175.2,-40.95), (173.0,-41.0), (172.8,-41.5)]:
        a,b = lonlat_to_nation(lon,lat)
        lo,la = nation_to_lonlat(a,b)
        print(f"({lon},{lat}) -> ({a:.0f},{b:.0f}) -> ({lo:.5f},{la:.5f})  Δ={abs(lo-lon)*83.7e3:.1f}m,{abs(la-lat)*111.3e3:.1f}m")
    e,n = nation_to_nztm(*lonlat_to_nation(174.7763,-41.2865))
    x2,z2 = nztm_to_nation(e,n)
    print(f"NZTM 往返: ({e:.0f},{n:.0f}) -> ({x2:.0f},{z2:.0f})")
