"""Compare the saved Blender animation and both Three.js roof controllers."""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

root = Path(sys.argv[sys.argv.index('--')+1])
soft = json.loads((root/'nd-cloth.json').read_text())
rf = json.loads((root/'ndrf'/'ndrf-motion.json').read_text())


def load(code,suffix,end):
    bpy.ops.wm.open_mainfile(filepath=str((root/code/(code+suffix+'.blend')).resolve()))
    scene = bpy.context.scene
    assert (scene.render.fps,scene.frame_start,scene.frame_end)==(30,1,end)
    return scene


def points(name):
    obj = bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return np.array([tuple(obj.matrix_world@v.co) for v in obj.data.vertices])


for suffix in ['', '12']:
    scene = load('nd',suffix,186)
    peak = 0
    for frame in range(1,187):
        scene.frame_set(frame)
        t = min(1,(frame-1)/72,max(0,(172-frame)/84))
        for name,part in soft.items():
            stack = name.startswith('ND folded')
            visible = t==1 if stack else t<(.18 if name=='ND door glass' else 1)
            if name=='ND sill seals':
                visible = True
            obj = bpy.data.objects[name]
            assert obj.hide_viewport==obj.hide_render== (not visible),(frame,name)
            if not visible:
                continue
            poses = part['poses']
            k = min(72*t,len(poses)-1)
            a = int(k)
            p,q = map(np.array,(poses[a],poses[min(a+1,len(poses)-1)]))
            error = np.abs(points(name)-(p+(q-p)*(k-a))).max()
            assert error<.00001,(frame,name,error)
            peak = max(peak,error)
    print('ND'+suffix,'186 frames · largest vertex error',peak*1000,'mm')

    scene = load('ndrf',suffix,840)
    peak = 0
    for step,pose in rf:
        for frame in (1+step,811-step):
            scene.frame_set(frame)
            for name,vertices in pose.items():
                # Runtime opaque triangle buffers split the Blender vertices.
                d = np.linalg.norm(points(name)[:,None,:]-np.array(vertices)[None,:,:],axis=2)
                error = max(d.min(axis=1).max(),d.min(axis=0).max())
                assert error<.00001,(frame,name,error)
                peak = max(peak,error)
    print('RF'+suffix,len(rf)*2,'frames · largest vertex error',peak*1000,'mm')
