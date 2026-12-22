"""Build the three editable RS soft-top scenes and verify the triangulation.
Run with tools/blender-bg.py, supplying a separate output directory after --.
"""
import json
from pathlib import Path
import sys
from types import SimpleNamespace

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE),str(ROOT)]
from blender_shell import scene_for
from calibration import calibration
import nc_shell


def mm(v):
    return tuple(round(a*1000,3) for a in (v.co.x,v.co.z,-v.co.y))


def make(scene,part,s,materials,groups):
    mesh=bpy.data.meshes.new(part)
    mesh.from_pydata([(x*.001,-z*.001,h*.001) for x,h,z in s.vertices],[],s.faces)
    mesh.update()
    for key in dict.fromkeys(s.groups):
        mesh.materials.append(materials[key])
    for f,key in zip(mesh.polygons,s.groups,strict=True):
        f.material_index=mesh.materials.find(key)
        f.use_smooth=key=='glass'
        if len(f.vertices)>3:
            vv=[mesh.vertices[i].co for i in f.vertices]
            assert max(abs((v-vv[0]).dot(f.normal)) for v in vv)<1.e-5, (part,key,'twisted',vv)

    bm=bmesh.new()
    bm.from_mesh(mesh)
    def tag(f):
        return mesh.materials[f.material_index].name
    def connected(f):
        return tag(f) not in ('grille','accent','plate','glass','quarter','divider')
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if connected(f)])
    bm.normal_update()
    # Flat, uninterrupted details straddling the centreline can be one panel.
    joins=[e for e in bm.edges if e.is_manifold and all(abs(v.co.x)<1e-6 for v in e.verts)
           and tag(e.link_faces[0])==tag(e.link_faces[1]) and e.calc_face_angle()<.0001]
    if joins:
        bmesh.ops.dissolve_edges(bm,edges=joins,use_verts=False)
        unused=[v for v in bm.verts if len(v.link_edges)==2 and abs(v.co.x)<1e-6 and
                sum(((e.other_vert(v).co-v.co).normalized() for e in v.link_edges),Vector()).length<1.e-5]
        if unused:
            bmesh.ops.dissolve_verts(bm,verts=unused)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
    bm.normal_update()
    for f in bm.faces:
        t=tag(f)
        if (t=='plate' and f.normal.y<0 or t in ('grille','accent','glass') and f.normal.y>0 or
            t in ('quarter','divider') and f.normal.x*f.calc_center_median().x<0):
            f.normal_flip()
        tri=list(map(mm,f.verts))
        assert f.calc_area()>=1.e-7,(part,'degenerate',t,tri)
        if t in ('mirror','head','tail'):
            assert f.normal.y*(-1 if t=='head' else 1)>0,(part,'reversed',t,tri)
        groups.setdefault(t,[]).append(tri)
    if part in ('Shell','Mirrors'):
        for e in bm.edges:
            if any(connected(f) for f in e.link_faces):
                assert e.is_manifold and e.is_contiguous,(part,'seam',list(map(mm,e.verts)))
    bm.faces.ensure_lookup_table()
    tree=BVHTree.FromBMesh(bm)
    for i,j in tree.overlap(tree):
        if i<j:
            a,b=bm.faces[i],bm.faces[j]
            assert not set(a.verts).isdisjoint(b.verts), (part,'crossing',tag(a),tag(b),list(map(mm,a.verts)),list(map(mm,b.verts)))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj=bpy.data.objects.new(part,mesh)
    scene.collection.objects.link(obj)
    obj['triangles']=len(mesh.polygons)
    return obj


def glass_normals(obj):
    """Keep Blender's corner-angle weighting within the windscreen alone."""
    mesh=obj.data
    normals={}
    for face in mesh.polygons:
        if mesh.materials[face.material_index].name!='glass':
            continue
        corners=[]
        for loop,index in zip(face.loop_indices,face.vertices,strict=True):
            x,y,z=mesh.corner_normals[loop].vector
            normal=tuple(round(a,7) for a in (x,z,-y))
            point=mm(mesh.vertices[index])
            assert normal[2]>0 and normals.setdefault(point,normal)==normal
            corners.append(Vector(normal))
        assert max(a.angle(b) for a,b in zip(corners,corners[1:]+corners[:1]))<.26
    return [(*p,*n) for p,n in normals.items()]


def build(version,out):
    code='NC'+str(version)
    ref=ROOT/('Mazda-MX-5-'+code)
    cfg=SimpleNamespace(code=code,views=('Mazda Japan' if version!=2 else 'UK 2011 + Japan plan'),images=calibration(version))
    scene,refs=scene_for(cfg,ref)
    if version!=1:
        # A separate, normally hidden cabin reference. Keep the actual plan
        # in its own calibration and never mix the two bumper outlines.
        extra=refs.objects['top'].copy()
        extra.name='top-open-nc1'
        extra.data=bpy.data.images.load(str(ref/'top-open-nc1.png'))
        w,h=extra.data.size
        u,v,ppm=calibration(1)['top']
        extra.empty_image_offset=(-u/w,v/h-1)
        extra.empty_display_size=max(w,h)/ppm
        refs.objects.link(extra)
        extra.hide_set(True)
    colors=dict(paint=['bb2932','eab325','eaedef'][version-1],trim='212832',plate='212832',mirror='667785',
                glass='456079',head='ffffff',tail='e32032',grille='0b1016',accent='212832',metal='bdc4cb')
    colors.update(housing=colors['paint'],frame=colors['paint'],lining=colors['trim'],
                  quarter=colors['glass'],divider=colors['trim'],seat=colors['trim'])
    materials={}
    for key,rgb in colors.items():
        mat=bpy.data.materials.new(key)
        mat.diffuse_color=[(int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[.45 if key in ('glass','quarter') else 1.]
        materials[key]=mat

    groups={}
    obj=make(scene,'Shell',nc_shell.body(version),materials,groups)
    make(scene,'Mirrors',nc_shell.mirrors(),materials,groups)
    make(scene,'Cockpit',nc_shell.cabin(),materials,groups)
    screen=make(scene,'Windscreen',nc_shell.screen(),materials,groups)
    normals=glass_normals(screen)
    counts={k:len(v) for k,v in groups.items()}
    print(code,'triangles',sum(counts.values()),counts)
    assert sum(counts.values())<=500, (code,counts)
    points=[p for faces in groups.values() for tri in faces for p in tri]
    assert max(abs(p[0]) for tri in groups['paint'] for p in tri)==860
    assert (min(y for x,y,z in points),max(y for x,y,z in points))==(135,1245)
    assert (min(z for x,y,z in points),max(z for x,y,z in points))==(-2050,1945 if version==1 else 1970)
    obj['wheelbase_mm']=2330
    obj['track_mm']=[1490,1495]
    obj['RS']=code+' / two door / 6MT / soft top'
    bpy.context.view_layer.objects.active=obj
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='MATERIAL'
            space.overlay.show_floor=False
            space.region_3d.view_location=(0,0,.67)
            space.region_3d.view_distance=5.2
            space.region_3d.view_rotation=Vector((7,-8,3.2)).to_track_quat('Z','Y')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    for pic in refs.objects:
        path='//../'+pic.name+'.png'
        pic.data.filepath_raw=path
        for packed in pic.data.packed_files:
            packed.filepath=path
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(code+'.blend')),relative_remap=False)
    (out/(code+'-glass.json')).write_text(json.dumps(normals,separators=(',',':')))
    (out/(code+'.json')).write_text(json.dumps(groups,separators=(',',':')))


if __name__=='__main__':
    out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
    out.mkdir(parents=True,exist_ok=True)
    for version in (1,2,3):
        build(version,out)
