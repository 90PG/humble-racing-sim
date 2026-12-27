"""Build the 787B stations and four calibrated drawings in a new Blender scene.
Pass a new output directory after --. The game supplies the two paint patterns.
"""
from pathlib import Path
import runpy
import sys
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
PALETTE = {
    'paint': 0xff5715, 'roof': 0xff5715, 'frame': 0x009448, 'housing': 0xff5715,
    'glass': 0x34495b, 'headCover': 0x9caebe, 'mirror': 0x667785,
    'trim': 0x212832, 'grille': 0x0b1016, 'grilleSide': 0x3c3c42,
    'head': 0xffffff, 'tail': 0xe32032, 'indicator': 0xf49017,
    'surround': 0xadb6bc, 'metal': 0x939ea5,
}


def studio(body):
    mesh = bpy.data.meshes.new('Mazda 787B')
    vertices = [(x/1000, -z/1000, y/1000) for x,y,z in body.vertices]
    faces = [f for group in body.faces.values() for f in group]
    mesh.from_pydata(vertices, [], faces)
    if mesh.validate(verbose=True):
        raise ValueError('Unexpected invalid geometry')
    obj = bpy.data.objects.new('Mazda 787B · 1991', mesh)
    bpy.context.scene.collection.objects.link(obj)
    offset = 0
    for slot,(name,group) in enumerate(body.faces.items()):
        mat = bpy.data.materials.new(name)
        channels = [((PALETTE[name] >> s & 255)/255)**2.2 for s in (16,8,0)]
        mat.diffuse_color = (*channels, .22 if name == 'headCover' else 1)
        mesh.materials.append(mat)
        for i in range(offset,offset+len(group)):
            polygon = mesh.polygons[i]
            polygon.material_index = slot
            polygon.use_smooth = name == 'glass'
        offset += len(group)
    mesh.update()
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    return mesh


def reference(name, normal, up, ox, oy, ppm):
    image = bpy.data.images.load(str(HERE.parent / (name+'.png')))
    width,height = image.size
    n,vertical = Vector(normal),Vector(up)
    right = vertical.cross(n)
    obj = bpy.data.objects.new(name+' · drawing', None)
    obj.empty_display_type = 'IMAGE'
    obj.data = image
    obj.empty_display_size = max(width,height)/ppm
    obj.rotation_euler = Matrix((right,vertical,n)).transposed().to_euler()
    obj.location = right*((width/2-ox)/ppm) + vertical*((oy-height/2)/ppm)
    obj.show_empty_image_only_axis_aligned = True
    obj.show_empty_image_perspective = False
    obj.empty_image_side = 'FRONT'
    obj.empty_image_depth = 'FRONT'
    obj.color = (1,1,1,.40)
    obj.hide_render = True
    bpy.context.scene.collection.objects.link(obj)


def main():
    if not bpy.app.background or '--' not in sys.argv:
        raise RuntimeError('Use the project background launcher with an isolated output directory.')
    out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    out.mkdir(parents=True,exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    body = runpy.run_path(str(HERE/'body.py'))['build']()
    mesh = studio(body)
    reference('side',(1,0,0),(0,0,1),349.5,166,395/2.662)
    reference('front',(0,-1,0),(0,0,1),154.5,163,290/1.994)
    reference('rear',(0,1,0),(0,0,1),158,164,290/1.994)
    reference('top',(0,0,1),(-1,0,0),348,158,704/4.782)
    for i,v in enumerate(mesh.vertices):
        x,y,z = v.co
        assert body.vertices[round(1000*x),round(1000*z),round(-1000*y)] == i
    for group in body.faces.values():
        group.clear()
    for f in mesh.polygons:
        body.faces[mesh.materials[f.material_index].name].append(tuple(f.vertices))
    body.export(out/'mazda787b-mesh.mjs')
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Mazda-787B.blend'))


if __name__ == '__main__':
    main()
