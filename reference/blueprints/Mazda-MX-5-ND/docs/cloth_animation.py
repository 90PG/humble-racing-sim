"""Bake the sampled ND controller into an editable Blender shape-key sequence."""
import json
import bpy


def assemble(scene,file):
    parts = json.loads(file.read_text())
    # 30 Hz. Begin with the roof latched for comparison with the drawing.
    scene.render.fps = 30
    scene.frame_start,scene.frame_end = 1,186
    collection = bpy.data.collections.new('ND · Folding fabric top')
    scene.collection.children.link(collection)
    for frame,marker in ((1,'Closed'),(73,'Stowed'),(88,'Raise'),(172,'Latched')):
        scene.timeline_markers.new(marker,frame=frame)
    mats = {}
    for key,channels in [('cloth',(39,42,48)),('seal',(17,20,25)),('glass',(52,73,91))]:
        mat = mats[key] = bpy.data.materials.new('ND '+key)
        mat.diffuse_color = [*((value/255)**2.2 for value in channels),.38 if key=='glass' else 1]
        mat.roughness = .19 if key=='glass' else .92
    assert parts['ND header seal']['poses'][0][0]==[0,.1228676,1.21]
    for name,part in parts.items():
        indices,poses = part['faces'],part['poses']
        faces = [indices[i:i+3] for i in range(0,len(indices),3)]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(poses[0],[],faces)
        mesh.materials.append(mats[part['mat']])
        mesh.update()
        for poly in mesh.polygons:
            poly.use_smooth = part['mat']=='glass'
            assert poly.area>1e-9,name
        obj = bpy.data.objects.new(name,mesh)
        collection.objects.link(obj)
        if name=='ND sill seals':
            continue
        stack = name.startswith('ND folded')
        door = name=='ND door glass'
        if not stack:
            assert len(poses)==(13 if door else 73)
            obj.shape_key_add(name='Latched',from_mix=False)
            keys = mesh.shape_keys
            keys.use_relative = False
            keys.key_blocks[0].interpolation = 'KEY_LINEAR'
            for i,vertices in enumerate(poses[1:],1):
                block = obj.shape_key_add(name=f'Fold {i:02d}',from_mix=False)
                block.interpolation = 'KEY_LINEAR'
                block.data.foreach_set('co',[n for vertex in vertices for n in vertex])
                assert abs(block.frame-10*i)<.001,(name,block.frame,i)
        previous = None
        for frame in range(scene.frame_start,scene.frame_end+1):
            t = min(1,(frame-1)/72,max(0,(172-frame)/84))
            show = t==1 if stack else t<(.18 if door else 1)
            if show!=previous:
                obj.hide_viewport = obj.hide_render = not show
                for field in ('hide_viewport','hide_render'):
                    obj.keyframe_insert(field,frame=frame)
                previous = show
            if not stack:
                keys.eval_time = min(720*t,10*(len(poses)-1))
                keys.keyframe_insert('eval_time',frame=frame)
    scene.frame_set(1)
