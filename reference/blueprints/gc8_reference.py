"""Measure the user-supplied Sketchfab GC8 in the same axes as the game.

Reference only. The game exporter receives only the hand-built Skin.
Mona x Supercars and Mac CGI, CC BY 4.0. See the GC8 source register.
"""
import hashlib
import json
import struct

import numpy as np


SOURCE = 'source-type-r-457f01e7e8d14b088e3f092c1be9e75c.glb'
EARLY = 'source-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e.glb'
DIGESTS = {
    SOURCE: '3f86a604365b7457357dd67fa03c96ea1f1ae7120e849b395787b271239024fa',
    EARLY: '66d67e68c315d0556bbe369f8fad82d40dea0114b0a8f26686e02a86904b3e0e',
}


def source_meshes(path):
    """Read just the indexed, static triangles of this specific GLB.

    The source is one embedded buffer. Apply the ancestor matrices in
    scene order. No texture decode, external reads or material imports.
    """
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=DIGESTS.get(path.name):
        raise ValueError(f'Recheck the source, node layout and calibration for {path}')
    magic,version,length,size,kind = struct.unpack_from('<4sIII4s',raw)
    assert (magic,version,length,kind)==(b'glTF',2,len(raw),b'JSON')
    data = json.loads(raw[20:20+size])
    size_bin,tag = struct.unpack_from('<I4s',raw,20+size)
    assert tag==b'BIN\0' and len(data['buffers'])==1
    buf = memoryview(raw)[28+size:]
    assert len(buf)==size_bin

    def array(i):
        acc = data['accessors'][i]
        view = data['bufferViews'][acc['bufferView']]
        dtype = np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[acc['componentType']])
        dims = {'SCALAR':1,'VEC3':3}[acc['type']]
        offset = view.get('byteOffset',0)+acc.get('byteOffset',0)
        stride = view.get('byteStride',dims*dtype.itemsize)
        return np.ndarray((acc['count'],dims),dtype,buffer=buf,offset=offset,
                          strides=(stride,dtype.itemsize))

    meshes = {}
    def visit(index,parent):
        node = data['nodes'][index]
        assert not any(k in node for k in ('scale','rotation','translation','skin'))
        matrix = parent@np.reshape(node['matrix'],(4,4),order='F') if 'matrix' in node else parent
        if 'mesh' in node:
            i = node['mesh']
            prim, = data['meshes'][i]['primitives']
            assert prim.get('mode',4)==4 and i not in meshes
            v = array(prim['attributes']['POSITION'])
            world = v@matrix[:3,:3].T+matrix[:3,3]
            faces = array(prim['indices']).reshape((-1,3)).astype(np.int32)
            meshes[i] = (data['materials'][prim['material']]['name'],world,faces)
        for child in node.get('children',[]):
            visit(child,matrix)
    for root in data['scenes'][data['scene']]['nodes']:
        visit(root,np.eye(4))
    assert len(meshes)==len(data['meshes'])
    return meshes


def wheel_centres(v,direction):
    """The tyre and rim nodes both contain the four complete wheels."""
    mid = (v.min(0)+v.max(0))*.5
    wheels = []
    for front in (True,False):
        for left in (True,False):
            points = v[(((v[:,2]-mid[2])*direction>0)==front)&(((v[:,0]-mid[0])*direction>0)==left)]
            wheels.append((points.min(0)+points.max(0))*.5)
    return np.array(wheels)


def calibrate(meshes,wheelbase):
    # One file faces glTF -Z, the other +Z. Establish front from
    # the grille badge or headlamps and measure yaw from the tyres.
    def vertices(*names):
        return np.concatenate([v for mat,v,faces in meshes.values() if mat in names])
    tyres = vertices('Tire1Mtl','Tire_Tread')
    front = vertices('Frontbadge1Mtl','HL_Glass')
    direction = np.sign(front[:,2].mean()-tyres[:,2].mean())
    wheels = wheel_centres(tyres,direction)
    nose = (wheels[:2]-wheels[2:]).mean(0)
    up = np.array([0.,1.,0.])
    nose[1] = 0.
    scale = wheelbase/np.linalg.norm(nose)
    nose /= np.linalg.norm(nose)
    left = np.cross(up,nose)
    origin = wheels.mean(0)
    origin[1] = tyres[:,1].min()
    axes = np.array([left,up,nose])
    def transform(v):
        return (v-origin)@axes.T*scale
    aligned = {i:(name,transform(v),faces) for i,(name,v,faces) in meshes.items()}
    meta = dict(scale=scale,origin=origin.tolist(),axes=axes.tolist(),
                wheels=transform(wheels).round(3).tolist())
    return aligned,meta


# The ids refer to meshes, not nodes. Keep just the outside surfaces used
# for measurement. Exclude the inflated Body2 shell, the 1996 studio floor,
# transparent duplicates, decals, doors' internals and powertrain.
TYPE_R = dict(paint=[58,74], glass=[23,34], head=[14,19,22], tail=[11,12,13,20,21],
              grille=[36,42], trim=[55,56], rubber=[86], rim=[83], metal=[72,73,9], red=[2])
WRX_96 = dict(paint=[1,13,19,22,23,39,54,60,69], glass=[49,51,53,59],
              head=[31,71], tail=[65,66,64,57], trim=[63,70,50,52,27,26,72],
              rubber=[73,74,79,80,85,86,91,92], rim=[75,81,87,93], metal=[12,61])
COLORS = dict(paint=0xbccbd8, glass=0x34495b, head=0xffffff, tail=0xe32032,
              grille=0x0b1016, trim=0x232a32, rubber=0x222629, rim=0x9fa5ab,
              metal=0x727f8c, red=0xce2333)


def attach_references(scene,folder,out,drawing):
    """Optional local overlays in metres. Neither is part of the export Skin."""
    import bpy

    sources = [('typeR',SOURCE,'Type R • Mona x Supercars',TYPE_R)]
    if not drawing.coupe:
        sources.append(('wrx96',EARLY,'1996 WRX • Mac CGI',WRX_96))
    refs = {}
    for name,filename,title,groups in sources:
        path = folder/'refs-3d'/filename
        if not path.is_file():
            continue
        aligned,meta = calibrate(source_meshes(path),drawing.wheelbase)
        collection = bpy.data.collections.new('Reference • '+title)
        scene.collection.children.link(collection)
        collection.hide_render = collection.hide_select = True
        collection['source'] = filename
        collection['license'] = 'CC BY 4.0'
        collection['mm_per_unit'] = meta['scale']
        parts = []
        for tag,indices in groups.items():
            color = COLORS[tag]
            mat = bpy.data.materials.get('Reference • '+tag)
            if not mat:
                mat = bpy.data.materials.new('Reference • '+tag)
                mat.diffuse_color = [((color>>i&255)/255)**2.2 for i in (16,8,0)]+[1]
            for i in indices:
                label,v,f = aligned[i]
                if filename==SOURCE and i==56:
                    # The trim object repeats the painted boot and lamp bed.
                    centres = v[f].mean(axis=1)
                    f = f[(centres[:,1]<620)|(centres[:,2]>-1400)]
                mesh = bpy.data.meshes.new(f'{name} {i:02} {label}')
                mesh.from_pydata((v[:,[0,2,1]]*[.001,-.001,.001]).tolist(),[],f.tolist())
                mesh.materials.append(mat)
                mesh.update()
                collection.objects.link(bpy.data.objects.new(mesh.name,mesh))
                parts.append([tag,(v/1000).round(6).ravel().tolist(),f.ravel().tolist()])
        bpy.context.view_layer.layer_collection.children[collection.name].hide_viewport = True
        refs[name] = dict(file=filename,calibration=meta,parts=parts)
        print('Reference',title,'wheel centres (mm)',meta['wheels'])
    # Temporary input for the local Three.js comparison, kept in the
    # independent export directory. Also clear stale entries if links vanish.
    (out/'gc8-references.json').write_text(json.dumps(dict(colors=COLORS,refs=refs),separators=(',',':')))
