"""Isolated Blender comparison of the skyfaltus GLB and two VA assemblies.

Run with tools/blender-bg.py ... -P quarter_reference.py -- <workdir>.
assembly.mjs supplies game/wrxsti.json and optional previous/ (rear) and
before/ (front) assemblies.
Only checks.py consumes the cropped reference. The VA exporter is independent.
"""
import hashlib
import json
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[1]
work = Path(sys.argv[sys.argv.index('--')+1]).resolve()
source = root/'refs-3d/source-wrx-sti-36f4a47b619a49bda4c1870e7833b25b.glb'
digest = 'badf308da8e26a937333424f9adcb5a1563025576e46c70b9ffc94c91ea1b1e5'


def exterior(path):
    # Verified static GLB. Read vertex/index buffers without loading textures,
    # importing scripts, or resolving any external resources.
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=digest:
            raise ValueError('Recheck GLB revision and node assignments')
        f.seek(0)
        magic,version,size,n,kind = struct.unpack('<4s4I',f.read(20))
        assert (magic,version,size,kind)==(b'glTF',2,path.stat().st_size,0x4e4f534a)
        doc = json.loads(f.read(n))
        length,kind = struct.unpack('<II',f.read(8))
        assert kind==0x004e4942 and f.tell()+length==size
        raw = np.memmap(path,dtype='u1',mode='r',offset=f.tell(),shape=length)

    def read(i):
        ac = doc['accessors'][i]
        view = doc['bufferViews'][ac['bufferView']]
        dtype = {5125:'<u4',5126:'<f4'}[ac['componentType']]
        stride = {'SCALAR':4,'VEC3':12}[ac['type']]
        assert view.get('byteStride',stride)==stride and view['buffer']==0
        offset = ac.get('byteOffset',0)+view.get('byteOffset',0)
        return np.frombuffer(raw,dtype,ac['count']*stride//4,offset).reshape(-1,3)

    meshes = {}

    def walk(i,matrix,parent):
        node = doc['nodes'][i]
        assert not any(k in node for k in ('translation','rotation','scale','skin'))
        if 'matrix' in node:
            matrix = matrix@np.reshape(node['matrix'],(4,4)).T
        if 'mesh' in node:
            p, = doc['meshes'][node['mesh']]['primitives']
            assert p.get('mode',4)==4
            vertices = read(p['attributes']['POSITION'])@matrix[:3,:3].T+matrix[:3,3]
            indices = read(p['indices'])
            if np.linalg.det(matrix[:3,:3])<0:
                indices = indices[:,::-1]
            meshes[i] = (parent,vertices,indices)
        for child in node.get('children',[]):
            walk(child,matrix,node['name'])

    for i in doc['scenes'][doc.get('scene',0)]['nodes']:
        walk(i,np.eye(4),'root')
    return meshes,doc['asset']['extras']


def collection(name,hidden=False):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    c.hide_render = True
    c.hide_viewport = hidden
    return c


def insert(target,name,vertices,indices,color,wire=False):
    coords = vertices[:,[0,2,1]]*[1,-1,1]/1000
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(vertices))
    mesh.vertices.foreach_set('co',coords.astype('f').ravel())
    mesh.loops.add(indices.size)
    mesh.loops.foreach_set('vertex_index',np.ascontiguousarray(indices,np.int32).ravel())
    mesh.polygons.add(len(indices))
    mesh.polygons.foreach_set('loop_start',np.arange(0,indices.size,3,dtype=np.int32))
    mesh.update(calc_edges=True)
    obj = bpy.data.objects.new(name,mesh)
    obj.color = (*color,1)
    obj.hide_render = True
    if wire:
        obj.display_type = 'WIRE'
        obj.show_in_front = True
    target.objects.link(obj)


def sections(label,triangles,front=False):
    # Sample half-width at the rear and forward reach across the lamps.
    t = np.asarray(triangles,dtype=float)
    if front:
        t = t[:,:,::-1]
    a,b,c = t.transpose(1,0,2)
    n = np.cross(b-a,c-a)
    heights = (740,670,565) if front else (780,810,840)
    stations = (520,650,760) if front else (-1325,-1580,-1670,-1800,-1900)
    for h in heights:
        row = []
        for z in stations:
            inside = abs(n[:,0])>1e-6
            for p,q in ((a,b),(b,c),(c,a)):
                d = (q[:,1]-p[:,1])*(z-p[:,2])-(q[:,2]-p[:,2])*(h-p[:,1])
                inside &= d*np.sign(n[:,0])>=-1e-5
            p,v = a[inside],n[inside]
            x = p[:,0]-(v[:,1]*(h-p[:,1])+v[:,2]*(z-p[:,2]))/v[:,0]
            if not front:
                assert abs(x.max()+x.min())<.1
            row.append(round(float(x.max()),1))
        print(label,'nose' if front else 'rear',h,row)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
work.mkdir(parents=True,exist_ok=True)
meshes,credit = exterior(source)
ref = collection('REFERENCE • skyfaltus • CC BY 4.0 • exterior')
kit = collection('REFERENCE • skyfaltus • separate front bumper and trim')
for key,value in credit.items():
    ref[key] = value
    kit[key] = value

# Each tyre is split across two nodes. In this GLB +X is forward, +Y up.
hubs = []
for i in (15,264,231,250):
    tyre = np.concatenate([meshes[i][1],meshes[i+1][1]])
    hubs.append((tyre.min(0)+tyre.max(0))/2)
hubs = np.array(hubs)
scale = 2650/(hubs[:2,0].mean()-hubs[2:,0].mean())
center = hubs.mean(0)
assert abs(center[2]*scale)<3
center[2] = 0  # Symmetry plane of the body, within 2 mm of the wheel midpoint.


def mm(p):
    return (p-center)[:,[2,1,0]]*[-scale,scale,scale]+[0,326.6,0]


ref['changes'] = 'Exterior selection, rigid alignment, uniform scale, neutral materials'
ref['wheelbase_mm'] = 2650
ref['mm_per_source_unit'] = scale
ref['source_origin_xyz'] = center.tolist()
ref['tyre_centres_mm'] = mm(hubs).tolist()
print('Scale',scale,'origin',center,'wheel centres',mm(hubs))

groups = {
    'paint':((.31,.53,.69),[19,24,26,30,60,62,76,77,83,120,121,127,128,149,151,170,181,191,193]),
    'trim':((.06,.06,.06),[20,22,27,28,40,137,187]),
    'grille':((.02,.03,.04),[79,81,85,87,88,90,109,111,112,114]),
    'tail':((.78,.045,.035),[145]), 'glass':((.045,.077,.12),[38,116,185]),
    'head':((.95,.95,.95),[101,36]), 'tyre':((.025,.028,.035),[15,16,231,232,250,251,264,265]),
    'rim':((.39,.43,.48),[9,13,225,229,244,248,258,262])
}
crop,nose,skin = {},{},[]
for category,(color,nodes) in groups.items():
    for i in nodes:
        name,v,idx = meshes[i]
        v = mm(v)
        insert(kit if i in (76,77) or category=='grille' else ref,f'{i:03d}  {name}',v,idx,color)
        a = v[idx].astype('f')
        if i in (19,24,30,145):
            skin.append(a)
        # Only the near rear quarter can appear in the S4 photo crop.
        visible = (a[:,:,0].min(1)<200)&(a[:,:,2].min(1)<-280)&(a[:,:,1].max(1)>325)
        if visible.any():
            crop.setdefault(category,[]).append(a[visible])
        # Front close-ups use the right half of the car only. Keep the
        # modified bumper visible as context and outside the game export.
        near = (a[:,:,0].max(1)>0)&(a[:,:,2].max(1)>1250)&(a[:,:,1].max(1)>360)
        if near.any():
            nose.setdefault(category,[]).append(a[near])
sections('GLB',np.concatenate(skin))
np.savez(work/'va-reference.npz',**{k:np.concatenate(v) for k,v in crop.items()})
sections('GLB',np.concatenate(nose['paint']+nose['head']),front=True)
np.savez(work/'va-front-reference.npz',**{k:np.concatenate(v) for k,v in nose.items()})

for folder,label,color in [('previous','BEFORE REAR',(1,.37,.05)),('before','BEFORE FRONT',(1,.78,.04)),
                           ('game','REVISED',(.14,.98,.87))]:
    path = work/folder/'wrxsti.json'
    if folder!='game' and not path.exists():
        continue
    faces = json.loads(path.read_text())
    if folder!='before':
        sections(label,faces['paint']+faces['tail'])
    if folder!='previous':
        sections(label,faces['paint']+faces['head'],front=True)
    controls = collection(label+' • WRX STI',True)
    for k in ('paint','tail','glass','roof','head','detail0b1016'):
        v,idx = np.unique(np.array(faces[k]).reshape(-1,3),axis=0,return_inverse=True)
        insert(controls,label+' • '+k,v,idx.reshape(-1,3),color,True)

for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view = area.spaces.active
        view.shading.color_type = 'OBJECT'
        view.overlay.show_floor = False
        view.region_3d.view_location = (-.77,1.72,.9)
        view.region_3d.view_distance = 1.85
        view.region_3d.view_rotation = Vector((-6,4,1.2)).to_track_quat('Z','Y')
        view.region_3d.view_perspective = 'ORTHO'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(work/'VA-reference.blend'),compress=True)
