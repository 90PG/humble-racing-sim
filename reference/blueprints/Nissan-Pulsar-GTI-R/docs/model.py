"""Nissan Pulsar GTI-R RNN14 reference scene.

This scene is deliberately independent from the game world. It loads the four
orthographic source crops, places them at the documented scale, and creates a
low-poly station cage for checking the imported game shell. The game shell is
currently assembled by the shared hatchback generator in body-shapes.mjs.
Run with Blender 5.3.1 from the repository root.
"""
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[1]
LENGTH, WIDTH, HEIGHT, WHEELBASE = 3975, 1690, 1385, 2430

def image_plane(name, path, location, rotation, scale):
    image = bpy.data.images.load(str(path))
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.empty_display_type = 'IMAGE'
    obj.data = image
    obj.location = location
    obj.rotation_euler = rotation
    obj.empty_display_size = scale
    obj.color[3] = .65
    obj.empty_image_depth = 'BACK'
    obj.hide_render = True
    return obj

def station_mesh():
    # Millimetres, local X right, Y up, Z forward. These are the principal
    # station breakpoints used to check the shared low-poly shell.
    stations = [(-1987.5, .64, .70), (-1600, .845, .91),
                (-1215, .845, .92), (0, .82, 1.385),
                (1215, .845, .92), (1600, .845, .82), (1987.5, .64, .70)]
    verts=[]
    for z,w,h in stations:
        verts += [(-w*1000,175,z),(w*1000,175,z),(-w*1000,h*1000,z),(w*1000,h*1000,z)]
    faces=[]
    for i in range(len(stations)-1):
        a=4*i; b=a+4
        faces += [(a,b,b+2,a+2),(a+1,a+3,b+3,b+1),(a+2,b+2,b+3,a+3)]
    mesh=bpy.data.meshes.new('RNN14 station cage')
    mesh.from_pydata([(x/1000,y/1000,z/1000) for x,y,z in verts],[],faces)
    obj=bpy.data.objects.new('RNN14 station cage',mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system='METRIC'
    image_plane('side drawing',ROOT/'side.png',(0,0,0),(1.5708,0,1.5708),LENGTH/1000)
    image_plane('front drawing',ROOT/'front.png',(0,0,0),(1.5708,0,0),WIDTH/1000)
    image_plane('rear drawing',ROOT/'rear.png',(0,0,0),(1.5708,0,3.14159),WIDTH/1000)
    image_plane('top drawing',ROOT/'top.png',(0,0,0),(0,0,1.5708),LENGTH/1000)
    station_mesh()
    out=ROOT/'docs'/'RNN14-reference.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(out))

if __name__=='__main__': main()
