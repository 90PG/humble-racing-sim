"""Measure sections on the assembled C6 triangles in mm. Run after assembly.mjs."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
pic = np.asarray(Image.open(root/'top.png').convert('L'),dtype=float)
parts = json.loads(Path(sys.argv[1]).read_text())
names = ('paint','trim','head','tail','frame','glass','roof')
shell = np.array([tri for key in names for tri in parts[key]])
glass = np.array(parts['glass'])
scale = 436/4460
# Axis in mm, measured from front bumper. Earlier assembled widths are
# archived here so this comparison does not require the superseded mesh.
stations = [50,100,150,200,250,300,400,500,600,750,1262.5,1762.5,2262.5,2762.5,
            3262.5,3660,3810,3960,4060,4160,4210,4280,4360]
prior = [495.848742,631.038067,701.610982,772.183897,842.756813,854.236397,
         873.54031,892.844222,941.125929,948.246231,941.446805,908.248043,
         911.848243,917.472151,956.730856,964.0,963.595704,942.873394,
         918.229828,893.586261,881.264478,855.745945,807.534133]

def section(mesh,axis,offset):
    a,b = mesh.reshape(-1,3),np.roll(mesh,1,axis=1).reshape(-1,3)
    crosses = (a[:,axis]<=offset) != (b[:,axis]<=offset)
    a,b = a[crosses],b[crosses]
    t = (offset-a[:,axis])/(b[:,axis]-a[:,axis])
    return a+(b-a)*t[:,None]

def trace(u):
    # Sample pixel centres. The outer stroke has a local intensity peak on
    # each side. Interpolate that peak, without changing the drawing's scale.
    x = u-.5
    col = pic[:,int(x)]*(1-x%1)+pic[:,int(x)+1]*(x%1)
    def width(row):
        j = 1+np.flatnonzero((row[1:-1]>136)&(row[1:-1]>=row[:-2])&(row[1:-1]>=row[2:]))[0]
        a,b,c = row[j-1:j+2]
        delta = .5*(c-a)/(2*b-a-c) if a!=c else 0
        return (107-(j+.5+delta))/scale
    return np.array([width(col[:94]),width(col[120:214][::-1])])

def reference(d):
    u = 10+scale*d
    if d==2262.5: # bridge the mirrors using the two exposed sill edges
        return trace(217)+(trace(240)-trace(217))*((u-217)/(240-217))
    return trace(u)

print('# Corvette C6 Z06 俯视截面')
print()
print('[俯视线稿](../top.png)保持原始比例。车长对应 436 px，中线在第 107 px。'
      '表内长度均为 mm。以车鼻为起点向后量，图上横坐标为 10 加上距离乘以 436/4460。'
      '线稿半宽取上、下两侧外轮廓亮线的局部峰值，轴间中点处避开后视镜，取横坐标 217 和 240 px 的线性插值。'
      '游戏半宽取相同截面与车壳网格的交点，排除后视镜、轮组和装饰贴片。'
      '模型左右对称，偏差取两侧中较大值。原图每像素约 10.2 mm，表格保留一位小数便于复算。')
print()
print('距车鼻 | 图上方半宽 | 图下方半宽 | 上一版 | 本次装配 | 本次最大绝对偏差')
print('---: | ---: | ---: | ---: | ---: | ---:')
diff = []
for d,old in zip(stations,prior,strict=True):
    xs = section(shell,2,2262.5-d)[:,0]
    widths = np.array([-xs.min(),xs.max()])
    assert abs(widths[0]-widths[1]) < .01, (d,widths)
    ref = reference(d)
    diff.append((max(abs(ref-old)),max(abs(ref-widths))))
    print(f'{d:g} | {ref[0]:.1f} | {ref[1]:.1f} | {old:.1f} | {widths[0]:.1f} | {diff[-1][1]:.1f}')
print()
for label,segment in [('前',diff[:10]),('中',diff[10:15]),('后',diff[15:])]:
    before,after = np.max(segment,axis=0)
    print(f'- {label}段最大绝对偏差从 {before:.1f} mm 变为 {after:.1f} mm。')
print()
print('## 前杠和前唇的后收量')
print()
print('按离中线的横向距离切开车头。表中给出各切面上最靠前的一点比车鼻后退了多少，单位为 mm。'
      '正的变化量表示向车尾收，负数表示向前移。总轮廓包含车漆和下沿，最后两列分开量取漆面和黑色前唇。')
print()
print('离中线 X | 上一版 | 本次装配 | 变化量 | 本次漆面 | 本次前唇')
print('---: | ---: | ---: | ---: | ---: | ---:')
# Measure each overhang directly on its material, including the return at the arch.
previous = [(0,0),(200,20.167),(350,35.293),(450,45.377),(550,55.46),
            (675,131.146),(800,219.707),(850,278.054),(900,516.427)]
paint,trim = np.array(parts['paint']),np.array(parts['trim'])
for x,old in previous:
    new,body,lip = [2262.5-section(mesh,0,x)[:,2].max() for mesh in (shell,paint,trim)]
    assert abs(new-min(body,lip)) < .01
    print(f'{x} | {old:.1f} | {new:.1f} | {new-old:+.1f} | {body:.1f} | {lip:.1f}')
print()
print('## 风挡前后位置')
print()
print('取游戏实际玻璃三角形与指定纵切面的交点。Z 为到前后轴中点的纵向距离，正数朝前。'
      '线稿里的玻璃、密封条、车顶边缘与透过玻璃看到的内饰有重叠，玻璃包角另用照片核对。')
print()
print('离中线 X | 前风挡下沿 Z | 前风挡上沿 Z | 后风挡上沿 Z | 后风挡下沿 Z')
print('---: | ---: | ---: | ---: | ---:')
for x in (-400,0,400):
    zs = section(glass,0,x)[:,2]
    front,back = zs[zs>-500],zs[zs<-500]
    print(f'{x} | {max(front):.1f} | {min(front):.1f} | {max(back):.1f} | {min(back):.1f}')
