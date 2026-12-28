"""Solve pinhole cameras against manual photo observations. No image warping.
x left, y up, z forward, mm. Image coordinates: top left, px in the original.
Only landmarks in observations are fitted. Reference points have independent
priors. Shared vertical stations are inferred across views, not per image.

python3 reference/blueprints/ef-survey.py OUTPUT_DIRECTORY (NumPy + SciPy)
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares

def survey(cr):
    code='EF8' if cr else 'EF9'
    axle,front,rear,H,track=(1150,1960,1840,1270,727.5) if cr else (1250,2044,1951,1335,722.5)
    # x, y, z, measurement uncertainty. First/last horizontal contour points
    # are found in projection rather than assuming the same vertex is visible.
    pts={
        'fw':(777,295,axle,11),'rw':(777,295,-axle,11),
        'fg':(720,0,axle,15),'rg':(track,0,-axle,15),
        'rc':(0,0,-axle,17),'fc':(0,0,axle,17),
        'A':(737,798,696,21) if cr else (737,846,783,21),
        'B':(786,810,-285,28) if cr else (786,851,-420,28),
        'frontTop':(0,827,922,20) if cr else (0,882,1009,20),
        'ftip':(780,530,front-320,23),
        'plate':(0,365,-rear+36,28),'fp':(0,328,front-20,30),
        'frub':(0,461 if cr else 492,front,21),
        'frim':(0,153 if cr else 183,front-52,30),
        'seam':(0,905,-rear+108,22),
        'stem':(698,905,-rear+146,23),
        'tip':(785,715,-rear+264,23),
        'joint':(380,725,-rear+80,19),
        'upper':(0,805,-rear+91,20),
        'lower':(0,663,-rear+70,20),
        'rub':(0,550,-rear,18),
        'lowerLip':(0,263,-rear+53,28),
        'bwrap':(749,550,-rear+40,24),
        'outer':(723,732,-rear+114,25),
        'lip':(0,1298,-1420,20),'wing':(515,1264,-1390,24),
        'sGlass':(715,958,-1480,25),'sRoof':(618,1240,-1170,25)
    }
    if cr:
        pts.update(seam=(0,986,-1660,22),stem=(535,968,-1620,23),
            lip=(0,1051,-1730,20),wing=(521,1036,-1690,20),
            upper=(0,770,-1750,20),lower=(0,628,-1767,20),rub=(0,510,-1840,20),
            lowerLip=(0,237,-1787,24),plate=(0,385,-1800,30),
            bwrap=(750,510,-1800,28),outer=(711,691,-1714,20),
            tip=(785,680,-1590,26),joint=(342,695,-1750,20),
            sGlass=(741,952,-1360,28),sRoof=(610,1178,-613,25))
    # The photos use different optics. Focal pixel priors from EXIF (Apple
    # diagonal, EOS full frame). Scans and the period catalogue have loose priors.
    photos=[]
    def view(name, wh, focal, init, obs, focal_err=.055):
        photos.append((name, wh, focal, init, obs, focal_err))
    ip=(1024,768)
    if not cr:
        view('rear-1989-sir2.jpg',ip,1095,[180,-3,-.3,519,389,3900],
            {'xmin':42,'xmax':1011,'rc':(None,694),'lip':(527,82),'wingL':(274,105),'wingR':(780,104),
             'stemL':(117,321),'stemR':(933,320),'seam':(525,319),'upper':(526,358),'lower':(526,438),
             'jointL':(305,400),'jointR':(750,400),'rub':(526,513),'lowerLip':(None,664),'plate':(526,590)})
        view('rear-right-fia.png',(985,648),2150,[-137,2,1,490,335,9000],
            {'xmin':66,'xmax':964,'ymin':154,'fwR':(907,435),'rwR':(584,475),'fgR':(None,515),'rgR':(None,583),
             'wingR':(452,169),'A_R':(839,295),'sGlassR':(509,276),'sRoofR':(511,173),
             'stemR':(475,308),'stemL':(109,300),'seam':(268,304),'upper':(270,325),'lower':(270,368),
             'tipR':(521,355),'rub':(262,404),'plate':(259,446),'lowerLip':(None,492)},.4)
        view('rear-right-1989-sir2.jpg',ip,1005,[-134,-6,1,540,339,4170],
            {'xmin':49,'xmax':1000,'rwR':(644,560),'fwR':(963,481),'rgR':(None,692),'fgR':(None,550),
             'lip':(334,177),'wingR':(450,167),'stemL':(100,358),'stemR':(460,348),'seam':(222,354),
             'upper':(224,382),'lower':(224,436),'tipR':(531,420),'jointL':(138,408),'jointR':(327,410),
             'plate':(200,537),'rub':(208,491),'sGlassR':(524,302),'sRoofR':(531,190),'A_R':(887,368),'B_R':(763,345)})
        view('rear-left-1989-sir2.jpg',ip,858,[149,-7,.3,488,369,3350],
            {'xmin':51,'xmax':984,'rwL':(205,593),'fwL':(73,446),
             'lip':(655,88),'wingL':(446,67),'wingR':(781,125),'sRoofL':(369,106),'sGlassL':(326,237),
             'stemL':(398,291),'stemR':(925,311),'seam':(743,302),'upper':(745,338),'lower':(745,405),
             'tipL':(311,384),'jointL':(589,375),'jointR':(864,368),'rub':(755,476),'plate':(772,546)})
        view('side-1989-sir2.jpg',ip,828,[-84,1,-.2,500,400,4140],
            {'xmin':33,'xmax':995,'ymin':276,'rwR':(167,508),'fwR':(810,525),'rgR':(None,580),'fgR':(None,601),
             'tipR':(85,416),'A_R':(667,385),'sGlassR':(111,360),'sRoofR':(185,292),'B_R':(340,380),'wingR':(150,288)})
        view('rear-quarter-1989.jpg',(640,480),1960,[137,1,-.6,295,224,11200],
            {'xmin':5,'xmax':633,'ymin':105,'fwL':(51,280),'rwL':(295,315),'fgL':(None,337),'rgL':(None,376),
             'tipL':(345,236),'stemL':(375,204),'stemR':(607,197),'seam':(501,202),
             'upper':(501,218),'lower':(501,244),'rub':(507,267),'plate':(512,297),'lowerLip':(None,319),
             'jointL':(439,233),'jointR':(565,227),'wingL':(386,112),'sGlassL':(346,185)},.37)
        view('front-1989-sir2.jpg',ip,1686,[0,3,0,510,416,5100],
            {'xmin':50,'xmax':970,'ymin':166,'fc':(None,738),'A_L':(820,328),'A_R':(202,328),
             'frontTop':(510,317),'frub':(510,536),'frim':(None,688),'fp':(508,598)})
        view('front-left-fia.png',(974,640),1950,[42,4,.6,504,339,8500],
            {'xmin':84,'xmax':922,'ymin':135,'fwL':(597,475),'rwL':(875,410),'fgL':(None,577),'rgL':(None,490),
             'A_L':(654,295),'A_R':(277,283),'frub':(259,431),'frim':(None,517)},.4)
    else:
        view('rear-1991.jpg',ip,1154,[180,0,-.2,512,368,3940],
            {'xmin':62,'xmax':966,'rc':(None,674),'seam':(515,175),'stemL':(221,180),'stemR':(807,180),
             'lip':(516,123),'wingL':(228,133),'wingR':(795,133),'upper':(515,302),'lower':(515,377),
             'jointL':(323,338),'jointR':(710,338),'plate':(515,514),'rub':(515,444),'lowerLip':(None,582)})
        view('rear-left-1991.jpg',ip,740,[157,2,.4,512,401,4450],
            {'xmin':255,'xmax':792,'ymin':246,'rwL':(302,475),'fwL':(266,404),'rgL':(None,579),
             'lip':(580,263),'wingL':(452,266),'wingR':(708,277),'stemL':(436,285),'stemR':(717,299),
             'seam':(589,291),'tipL':(342,381),'upper':(585,359),'lower':(585,401),
             'jointL':(492,378),'jointR':(681,382),'rub':(589,438),'plate':(598,475),'lowerLip':(None,512)})
        view('rear-right-1991.jpg',ip,887,[-125,-2,-.5,523,361,3910],
            {'xmin':87,'xmax':950,'ymin':190,'fwR':(907,451),'rwR':(628,533),'fgR':(None,522),'rgR':(None,646),
             'lip':(235,200),'wingR':(326,195),'stemR':(369,230),'seam':(226,238),'tipR':(495,353),
             'jointL':(172,345),'jointR':(316,347),'upper':(234,323),'lower':(234,368),'rub':(216,411),'plate':(197,465),
             'sGlassR':(483,248),'A_R':(847,329)})
        view('side-1991.jpg',ip,769,[-74,2,.4,507,432,4080],
            {'xmin':81,'xmax':971,'ymin':235,'fwR':(688,505),'rwR':(165,454),'fgR':(None,592),'rgR':(None,522),
             'A_R':(551,331),'sGlassR':(148,305),'tipR':(115,355),})
        view('rear-quarter-1989.jpg',(640,480),1770,[128,10,0,308,224,11500],
            {'xmin':38,'xmax':583,'ymin':131,'fwL':(104,274),'rwL':(374,316),'fgL':(None,318),'rgL':(None,360),
             'lip':(518,189),'wingL':(470,207),'wingR':(558,179),'tipL':(430,263),'upper':(513,229),'lower':(513,249),
             'plate':(531,289),'rub':(524,263),'sGlassL':(424,221)},.44)
        view('front-1991.jpg',ip,1894,[-1,6,.6,512,373,5580],
            {'xmin':70,'xmax':944,'ymin':91,'fc':(None,648),'A_R':(202,236),'A_L':(822,247),
             'frontTop':(508,232),'frub':(506,447),'frim':(None,602),'fp':(506,535)})
        view('front-right-1991.jpg',ip,1894,[-52,2,.4,506,330,7750],
            {'xmin':31,'xmax':980,'ymin':154,'fwR':(377,486),'rwR':(71,423),'fgR':(None,592),'rgR':(None,504),
             'A_R':(327,277),'frub':(784,434),'fp':(803,498)})
    # Variables common to all the rear photographs. Left and right share one width.
    return code,pts,photos,(axle,front,rear,H)

def project(camera, size, xyz):
    yaw,pitch,roll,u,v,d,f=camera
    a,b,c=np.deg2rad([yaw,pitch,roll])
    axis=np.array([np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b)])
    right=np.array([np.cos(a),0,-np.sin(a)])
    up=np.cross(axis,right)
    side=right*np.cos(c)+up*np.sin(c)
    down=right*np.sin(c)-up*np.cos(c)
    xy=np.array(size)/2
    rel=xyz-[0,650,0]
    return xy+((rel@np.array([side,down]).T)*f+([u,v]-xy)*d)/(d-rel@axis)[:,None]

def calc(cr):
    code,pts,photos,(axle,nose,tail,h)=survey(cr)
    # Independent outer envelope from the calibrated drawing and known length.
    outline=[[x*sgn,height,z] for sgn in (1,-1) for x,height,z in [
        (0,h,-150),(560,h-31,-185),(0,h-28,-677),(557,h-57,-670),
        (0,h-9,-830 if not cr else -240),(575,h-40,-810 if not cr else -363),
        (0,490,nose),(475,490,nose-25),(702,490,nose-96),(804,490,nose-250),
        (0,530,-tail),(565,530,-tail),(742,530,46-tail),(798,530,164-tail)]]
    free=['seam','stem','joint','upper','lower','rub','plate','lowerLip','wing','lip','tip','frub','frim','sGlass','sRoof','B','A','fp']
    pars=[(key,i) for key in free for i in range(3) if (i or pts[key][0]) and not (i==2 and key in ['frub','rub'])]
    prior=np.array([pts[key][i] for key,i in pars])
    spread=np.array([pts[key][3] if i==1 else 20 if key=='tip' else 12 for key,i in pars])
    base=np.array([p[3]+[p[2]] for p in photos])
    table=np.array([p[:3] for p in pts.values()],dtype=float)
    index={key:i for i,key in enumerate(pts)}
    selection=tuple(np.array(a) for a in zip(*[(index[key],i) for key,i in pars]))
    views=[]
    for name,size,focal,init,obs,fe in photos:
        landmarks=[]
        for label,p in obs.items():
            if label in ('xmin','xmax','ymin'):continue
            key=label if label in pts else label[:-1].rstrip('_')
            landmarks.append((index[key],-1 if label.endswith('R') else 1,p,pts[key][3]))
        idx,sides,targets,sigma=zip(*landmarks)
        views.append((np.array(idx),np.array(sides),np.array(targets,dtype=float),np.array(sigma)))

    def unpack(v):
        arr=table.copy()
        arr[selection]=v[base.size:]
        return v[:base.size].reshape(base.shape),arr
    def error(v,report=False):
        cameras,arr=unpack(v)
        res=[(v[base.size:]-prior)/spread]
        for cam,photo,view in zip(cameras,photos,views):
            name,size,focal,init,obs,fe=photo
            idx,sides,targets,sigma=view
            pos=arr[idx].copy()
            pos[:,0]*=sides
            xy=project(cam,size,np.vstack([pos,outline]))
            pix=xy[:len(idx)]
            ext=xy[len(idx):]
            measured=np.array([np.min(ext[:,0]),np.max(ext[:,0]),np.min(ext[:,1])])
            actual=np.array([obs.get(k,np.nan) for k in ('xmin','xmax','ymin')])
            err=pix-targets
            px=max(.2,cam[6]/(cam[5]-1100))
            res.extend([np.nan_to_num(err/(2+px*sigma[:,None]*.58)).ravel(),
                      np.nan_to_num((measured-actual)/(2+px*14)),
                      [(cam[6]/focal-1)/fe,cam[2]/1.6,(cam[0]-init[0])/9,
                      (cam[1]-init[1])/9,(cam[5]/init[5]-1)/.47]])
            if report:
                print(name,cam.round(2),'rms',round(np.nanmean(err**2)**.5,2),'ext',np.round(measured-actual,1))
                print(' ',{k:tuple(float(x) for x in e.round(1)) for k,e in zip([k for k in obs if k not in ('xmin','xmax','ymin')],err) if np.nanmax(abs(e))>8})
        return np.concatenate(res)
    init=np.r_[base.ravel(),prior]
    limits=np.array([[-202,-27,-6,0,0,2600,510],[202,33,6,1050,720,85000,20000]])
    result=least_squares(error,init,x_scale='jac',loss='soft_l1',f_scale=1.8,
        bounds=tuple(np.r_[np.tile(row,len(photos)),prior+sign*spread*4] for row,sign in zip(limits,[-1,1])),ftol=1e-7)
    if not result.success:
        raise RuntimeError(result.message)
    error(result.x,True)
    cameras,arr=unpack(result.x)
    print(code,result.cost,result.nfev)
    out=dict(landmarks={k:list(p.round(1)) for k,p in zip(pts,arr)},photos={})
    for k in free:print(k,*out['landmarks'][k])
    for cam,(name,size,focal,init,obs,fe) in zip(cameras,photos):
        out['photos'][name]={'size':size,'pose':list(cam.round(5)),'controls':obs}
    supplement(cr,out,outline)
    return code,out

def supplement(cr,out,outline):
    """Additional views use fixed coordinates and never change the joint survey.

    The lowered 1991 Civic is a holdout. Match its stock-size rear bumper
    and plate, leaving out its stance, spoiler and every window and lamp.
    """
    landmarks=out['landmarks']
    landmarks.update(headIn=[350,552,1864] if cr else [350,582,1959],
                     headOut=[775,560,1610] if cr else [775,595,1700],
                     cowl=[737,798,696] if cr else [737,846,783],
                     brow=[527,1196,103] if cr else [527,1271,180])
    def extra(name,size,pose,obs,sigma=.055):
        init=np.array(pose)
        def residual(cam):
            contour=project(cam,size,np.array(outline))
            edge={'xmin':contour[:,0].min(),'xmax':contour[:,0].max(),'ymin':contour[:,1].min()}
            err=[]
            for key,value in obs.items():
                if key in edge:
                    err.append((edge[key]-value)/5)
                    continue
                point=np.array(landmarks[key.rstrip('RL')])
                if key.endswith('R'):
                    point[0]*=-1
                uv=project(cam,size,point[None,:])[0]
                # Lowered cars still constrain horizontal wheel spacing.
                err.extend((uv[i]-v)/6 for i,v in enumerate(value) if v is not None)
            return [*err,*((cam-init)/[5,5,1.2,150,120,.35*init[5],sigma*init[6]])]
        fit=least_squares(residual,init,x_scale='jac',loss='soft_l1')
        if not fit.success:
            raise RuntimeError(fit.message)
        print(name,fit.x.round(2),'maximum weighted residual',round(max(abs(fit.fun)),2))
        out['photos'][name]={'size':size,'pose':list(fit.x.round(5)),'controls':obs}

    if cr:
        extra('front-left-1991.jpg',(1024,768),[14,16,2,587,343,5400,1894],
              dict(xmin=30,ymin=38,browR=[440,61],browL=[839,73],
                   cowlR=[278,225],cowlL=[885,266],headInR=[226,443],
                   headInL=[611,483],headOutR=[72,410],headOutL=[867,484],
                   frub=[396,548],fp=[384,641]))
    else:
        extra('front-right-1989-sir2.jpg',(1024,768),[-38,0,1,550,388,5600,1687],
              dict(xmin=13,xmax=1015,ymin=203,fwR=[377,532],rwR=[54,487],
                   cowlR=[322,332],cowlL=[718,336],headOutR=[483,424],
                   headInR=[687,424],headInL=[907,424],frub=[820,474]))
        extra('front-left-1989-sir2.jpg',(1024,768),[22,0,0,472,410,5200,1687],
              dict(xmin=16,xmax=1011,ymin=169,fwL=[811,560],rwL=[1001,476],
                   cowlL=[820,323],cowlR=[310,326],headOutL=[733,453],
                   headInL=[483,452],headInR=[166,444],frub=[280,513]))
        extra('rear-1991-modified.jpg',(900,600),[180,0,0,447,361,7460,1800],
              dict(xmin=196,xmax=699,rub=[447,388],plate=[450,422]))
        extra('side-1991-modified.jpg',(900,600),[92,2,0,455,346,7270,1450],
              dict(xmin=43,xmax=874,ymin=200,cowlL=[313,295],
                   frub=[44,375],rub=[873,359],sGlassL=[798,272]))

    # Independent front catalogue plates. Wide focal-length priors for the
    # original long-lens photographs. Wheel hubs and outline only.
    if cr:
        extra('front-quarter-1989.jpg',(640,480),[60,0,0,325,234,33700,5343],
              dict(xmin=12,xmax=622,ymin=138,fwL=[230,292],rwL=[548,289]),.36)
    else:
        extra('front-quarter-1989.jpg',(640,480),[53,11,0,328,230,28800,4642],
              dict(xmin=6,xmax=632,ymin=105,fwL=[245,335],rwL=[562,287]),.36)

    # Separate, non-white cars. Neither set of new images enters the joint
    # solve. Use the bumper edge, number plate, silhouette and side details
    # to check the rear glass and lens boundaries without fitting those lines.
    if cr:
        extra('rear-left-1991-glass.jpg',(1280,853),[150,2,0,599,453,11300,4120],
              dict(xmin=31,xmax=1243,ymin=177,fwL=[78,554],rwL=[451,622],
                   cowlL=[187,350],sGlassL=[595,291],lip=[920,242],
                   rub=[947,503],plate=[947,567],lowerLip=[948,617]),.25)
        extra('rear-right-1991-glass.jpg',(1280,853),[-131,1,0,639,456,11800,3600],
              dict(xmin=24,xmax=1258,ymin=242,fwR=[1161,594],rwR=[632,630],
                   cowlR=[1030,400],sGlassR=[495,342],lip=[234,286],
                   rub=[204,506],plate=[205,565],lowerLip=[205,606]),.25)
    else:
        # Hardware centres and lower corners of the hatch estimated from the
        # 1989 head-on view. In particular the lock is 128 pixels off centre
        # in that view, corresponding to about 207 mm at the hatch.
        landmarks.update(badge=[0,828,-1852],lock=[-207,647,-1871],pivot=[87,837,-1850],
                         corner=[735,589,-1821],lid=[0,589,-1877],handle=[790,761,-268])
        extra('rear-right-1990-red.jpg',(640,480),[-148,14,0,356,229,3970,567],
              dict(xmin=80,xmax=544,ymin=65,fwR=[540,None],rwR=[454,None],
                   sGlassR=[407,169],sRoofR=[396,77],cowlR=[520,148],BR=[490,157],
                   badge=[201,202],pivot=[183,199],lock=[243,260],handleR=[507,168],
                   cornerL=[99,236],cornerR=[383,299],lid=[199,266],plate=[199,310]),.28)
        extra('rear-left-1990-red.jpg',(640,480),[141,15,0,182,226,3160,553],
              dict(xmax=532,rwL=[216,None],sGlassL=[277,209],
                   sRoofL=[243,95],cowlL=[11,177],BL=[92,199],handleL=[69,215],
                   badge=[463,195],pivot=[453,201],lock=[486,225],
                   cornerL=[330,351],cornerR=[513,196],lid=[464,255]),.28)
        extra('side-1990-red.jpg',(640,480),[91,5,0,321,237,3810,480],
              dict(xmin=12,xmax=629,ymin=139,fwL=[109,None],rwL=[521,None],
                   cowlL=[180,228],BL=[398,222],sGlassL=[580,208],sRoofL=[538,154],
                   tipL=[593,253],headOutL=[46,270],handleL=[365,244]),.28)
        extra('side-right-1990-red.jpg',(640,480),[-92,5,0,321,274,3810,480],
              dict(xmin=25,xmax=612,ymin=181,fwR=[520,None],rwR=[127,None],
                   cowlR=[449,258],BR=[242,258],sGlassR=[72,244],sRoofR=[122,201],
                   tipR=[60,290],headOutR=[578,291],handleR=[275,276]),.28)

    # Visual details only. Neither crop contains the entire car, so allow
    # local landmarks on the lamp assembly to orient the close view.
    if cr:
        landmarks.update(badge=[0,836,-1724],lock=[-160,706,-1739],
                         root=[0,992,-1700])
        extra('detail-1991-glass.jpg',(1280,853),[-152,4,1,1141,579,4540,3090],
              dict(badge=[510,618],lock=[664,777],root=[524,419],
                   lip=[530,343],stemL=[52,416],stemR=[1083,466],
                   jointL=[192,718],jointR=[858,793],ymin=152),.25)
    else:
        extra('detail-1990-red.jpg',(640,480),[153,2,0,256,192,2600,480],
              dict(xmin=47,rwL=[120,None],fwL=[53,None],handleL=[79,175],
                   badge=[540,142],lock=[592,218],pivot=[517,139],
                   cornerL=[207,298],lid=[543,250],
                   jointL=[420,194],jointR=[618,183]),.2)

if __name__=='__main__':
    output=Path(sys.argv[1])
    output.mkdir(parents=True,exist_ok=True)
    for cr in (False, True):
        code,out=calc(cr)
        (output/(code+'-poses.json')).write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
