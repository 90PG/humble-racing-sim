"""Orthographic and perspective review helpers adapted from Porsche-Cayman-S-987."""
import numpy as np
from PIL import Image, ImageOps, ImageFilter


def unit(a):
    return a / np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def camera(angle,pitch=0,roll=0):
    a,b,r = np.deg2rad([angle,pitch,roll])
    n = [np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)]
    h = [np.cos(a),0,-np.sin(a)]
    spin = np.array([[np.cos(r),-np.sin(r),0],[np.sin(r),np.cos(r),0],[0,0,1]])
    return spin @ np.array([h,np.cross(h,n),n])


palette = dict(glass='243449', trim='202733', liner='202733', head='ffffff', tail='f92035',
               mirror='899aa6', grille='0a111a', accent='222832', metal='c4d1d7',
               rim='cad0d7', tyre='222831', rotor='6d7883')
palette.update(paint='ca2433',frame='22272b',housing='1c2126',bar='1b2329',seat='333942')


def material(k):
    if k=='fog':
        return 'head'
    if k in ('roof','wing'):
        return 'paint'
    if k.startswith('wheel'):
        return 'tyre' if k.endswith('20242a') else 'rotor'
    if k.startswith('detail'):
        return {'0b1016':'grille','939ea5':'metal','667785':'mirror'}.get(k[6:],'trim')
    return k


def render(data,cam,size,u,v,scale,paint,light=(.48,.91,.4),project=None,glass=None,roadster=False):
    w,h = size
    zbuf = np.full((h,w),-1e5,dtype=np.float32)
    parts = np.zeros((h,w),np.int8)
    rgb = np.full((h,w,3),[219,226,233] if project else [242,245,248],dtype=np.uint8)
    normal = np.zeros((h,w,3),np.float32)
    for k in sorted(data,key=lambda key:roadster and key=='glass'):
        faces = data[k]
        tag = material(k)
        if not roadster and tag in ('frame','housing'):
            tag = 'paint'
        color = paint if tag=='paint' else palette[tag]
        base = np.array(list(bytes.fromhex(color)))
        world = np.array(faces)
        # The assembled mesh has passed through Float32. Only reuse the
        # exported normals on a matching pane with the same triangle order.
        smooth = (tag=='glass' and glass is not None and world.shape==glass[0].shape and
                  np.allclose(world,glass[0],atol=.001,rtol=0))
        norm = unit(np.cross(world[:,1]-world[:,0],world[:,2]-world[:,0]))
        xyz = project(world) if project else world@cam.T*scale+[u,v,0]
        n = np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0])
        if roadster and tag in ('glass','bar','seat'):
            flip = n[:,2]>0
            xyz[flip] = xyz[flip,::-1]
            n[flip] *= -1
            norm[flip] *= -1
        use = n[:,2]<-1e-6
        for idx in np.flatnonzero(use):
            tri,N,f = xyz[idx],n[idx],norm[idx]
            x,y = np.maximum(np.ceil(tri.min(0)[:2]).astype(int),0)
            r,t = np.minimum(np.floor(tri.max(0)[:2]).astype(int),[w-1,h-1])
            if r<x or t<y:
                continue
            roi = np.s_[y:t+1,x:r+1]
            yy,xx = np.ogrid[y:t+1,x:r+1]
            mask = True
            for a,b in zip(tri,tri[[2,0,1]]):
                mask = mask & ((a[0]-b[0])*(yy-b[1])-(a[1]-b[1])*(xx-b[0])<.00001)
            z = a[2]-(N[0]*(xx-a[0])+N[1]*(yy-a[1]))/N[2]
            mask &= z>zbuf[roi]
            zbuf[roi][mask] = z[mask]
            parts[roi][mask] = list(palette).index(tag)+1
            normal[roi][mask] = f
            # Interpolate the exported normals, correcting for depth in the
            # perspective comparisons (their third coordinate is inverse Z).
            # Keep geometric normals for detecting panel breaks in overlays.
            if smooth:
                normals = glass[1][idx]
                if roadster and flip[idx]:
                    normals = -normals[::-1]
                if project:
                    normals = normals*tri[:,2:]
                dx,dy,c = np.linalg.solve(np.column_stack((tri[:,:2],np.ones(3))),normals)
                f = unit(xx[...,None]*dx+yy[...,None]*dy+c)[mask]
            sun = np.maximum(0,np.dot(f,unit(light)))
            sky = f[...,1]*.5+.5
            value = .48+.23*sky+.43*sun
            if tag in ('head','tail'):
                value = .94
            spec = np.maximum(0,np.dot(f,unit(cam[2]+unit(light))))**18
            fill = np.clip(base*np.asarray(value)[...,None]+spec[...,None]*42,0,255)
            if tag=='glass' and roadster:
                fill = .53*fill+.47*rgb[roi][mask]
            rgb[roi][mask] = fill
    return Image.fromarray(rgb),parts,normal

def overlay(ref,parts,normal,lamps_only=False):
    edge = np.zeros(parts.shape,np.uint8)
    if lamps_only:
        parts = np.isin(parts,[list(palette).index(key)+1 for key in ('head','tail','metal')])
    for axis in [0,1]:
        adj = np.roll(parts,1,axis=axis)
        change = parts!=adj
        if not lamps_only:
            cos = (normal*np.roll(normal,1,axis=axis)).sum(2)
            tyre = list(palette).index('tyre')+1
            glass = list(palette).index('glass')+1
            change |= (parts>0)&(parts!=tyre)&(parts!=glass)&(cos<.986)
        edge[change] = 255
    mask = Image.fromarray(edge).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6))
    canvas = ImageOps.colorize(ref.convert('L'),'#cf6b20','white')
    canvas.paste('#075bb5',(0,0,*ref.size),mask)
    return canvas


def sheet(images,width,height,columns=2):
    out = Image.new('RGB',(width*columns,height*((len(images)+columns-1)//columns)),'white')
    for i,im in enumerate(images):
        obj = ImageOps.contain(im,(width-4,height-4),Image.Resampling.LANCZOS)
        out.paste(obj,(width*(i%columns)+(width-obj.width)//2,height*(i//columns)+(height-obj.height)//2))
    return out



def photo_pair(data,path,pose,width,paint,glass,roadster=False):
    """Render in the photograph's pinhole camera. Width is the calibration
    image width, not a vehicle measurement. Preserve the original aspect ratio.
    """
    photo = Image.open(path).convert('RGB')
    a,b,r,k,u,v,d = pose
    cam = camera(a,b,r)
    size = tuple(round(2*width*s/photo.width) for s in photo.size)

    def project(world):
        eye = (world-[0,650,0])@cam.T/1000
        uv = eye[...,:2]*k/(1-eye[...,2:]/d)+[u,v]
        return np.concatenate((uv*2,10000/(d-eye[...,2:])),axis=-1)

    light = (.6 if a>0 else -.6,1,.6 if abs(a)<90 else -.6)
    model = render(data,cam,size,0,0,1,paint,light,project,glass,roadster)[0]
    return photo.resize(size,Image.Resampling.LANCZOS),model


def body(data):
    return {tag:tris for tag,tris in data.items() if tag!='rim' and not tag.startswith('wheel')}


def widths(data,zs):
    """Intersect triangle edges with planes at axle-relative Z, omitting mirrors."""
    tris = np.concatenate([data[tag] for tag in ('paint','head','tail')])
    p = tris.reshape(-1,3)
    q = tris[:,[1,2,0]].reshape(-1,3)
    result = []
    for z in zs:
        cross = (p[:,2]<z)!=(q[:,2]<z)
        a,b = p[cross],q[cross]
        x = a[:,0]+(b[:,0]-a[:,0])*(z-a[:,2])/(b[:,2]-a[:,2])
        assert abs(x.max()+x.min())<.05, (z,x.min(),x.max())
        result.append(x.max())
    return np.array(result)


def orthographic(data,draw,root,dest,calibration,color,crops,scale):
    panels,lamps = [],[]
    for view,cam in [('front',camera(0)),('rear',camera(180)),('side',camera(90)),('top',camera(90,90))]:
        ref = Image.open(root/(view+'.png')).convert('RGB')
        u,v,k = calibration[view]
        factor = scale[view]
        ref = ref.resize(tuple(a*factor for a in ref.size),Image.Resampling.LANCZOS)
        u,v,k = u*factor,v*factor,k*factor/1000
        model,ids,normals = draw(data,cam,ref.size,u,v,k,color)
        img = overlay(ref,ids,normals)
        panels.append(img)
        if view!='top':
            edges = overlay(ref,ids,normals,True)
            for end,(lo,hi,xend,xside,span) in crops.items():
                if view not in (end,'side'):
                    continue
                x = xside if view=='side' else xend
                lamps.append(edges.crop(tuple(round(n) for n in (u+x*k,v-hi*k,u+(x+span)*k,v-lo*k))))
        if dest:
            img.save(dest/f'model-overlay-{view}.png')
            model.save(dest/f'model-{view}.png')
    if dest:
        sheet(panels,800,390).save(dest/'model-overlay.png')
        sheet(lamps,550,380).save(dest/'model-lamps.png')
    return panels


def rotating_light(data,draw,dest,color,v,k):
    angles = []
    for azimuth in (38,142):
        for heading in (30,120,210,300):
            sun = camera(heading,24)[2]
            angles.append(draw(body(data),camera(azimuth,16),(970,535),485,v,k,color,sun)[0])
    sheet(angles,640,355,4).save(dest/'model-light.png')
