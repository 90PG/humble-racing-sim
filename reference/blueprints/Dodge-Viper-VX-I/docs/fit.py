"""Simultaneous pinhole camera fit. Mark coordinates in 1220 px wide photos."""
import numpy as np
from scipy.optimize import least_squares
from pathlib import Path
import json
# x,y,z and allowable landmark displacement (mm)
points = dict(
 F=(919,317,1255,8),R=(925,348,-1255,8),
 H=(564,545,1980,45),T=(848,711,1570,50),B=(785,590,1750,60),
 M=(980,925,-80,55),A=(735,835,40,40),W=(575,1110,-240,48),
 S=(712,920,-1030,60),J=(595,1110,-830,55),
 P=(950,565,565,60),Q=(855,302,480,45),E=(928,196,-748,35),
 L=(400,758,-2200,45),K=(865,681,-1900,55),U=(515,651,-2190,45),
 X=(0,946,-2268,14),Y=(0,430,2110,30),Z=(0,150,2165,3),
 D=(0,810,490,35),N=(0,1155,-160,35),C=(0,900,-1940,32),
 G=(300,430,2105,14),I=(300,825,-2230,25),O=(0,460,-2298,20))
shots = {
 1:('front-left',[40,6,0,4800,290,620,406],dict(F=(779,524),R=(1091,388),H=(438,457),T=(704,350),B=(598,450),M=(1001,243),A=(925,269),W=(909,194),Y=(192,497),Z=(190,623),m=(541,247),h=(111,411),G=(290,507),D=(663,264))),
 2:('side-left',[89,4,0,7900,260,610,410],dict(F=(226,511),R=(969,521),H=(51,434),T=(144,387),B=(73,433),M=(647,349),A=(590,367),W=(669,297),S=(919,344),J=(837,300),P=(436,444),Q=(482,518),E=(808,560),K=(1151,427),X=(1181,348))),
 3:('side-right',[-105,4,0,9200,241,610,410],dict(F=(1015,523),R=(368,514),M=(659,375),A=(697,391),W=(629,326),S=(402,355),J=(468,322),P=(839,460),Q=(798,527),E=(514,556),K=(195,424),U=(126,417),L=(113,390),X=(82,340),T=(1083,423),B=(1144,462))),
 4:('front-right',[-29,3,0,13000,314,608,415],dict(F=(469,573),R=(103,494),H=(733,505),T=(541,424),B=(606,492),M=(259,316),A=(340,350),W=(330,253),Y=(953,557),Z=(957,666),m=(826,326),h=(1104,504),t=(1124,423),G=(853,556),N=(548,237),D=(625,350))),
 5:('front',[1,13,0,5900,370,610,408],dict(H=(915,473),T=(1056,339),B=(1043,455),M=(945,178),A=(890,215),W=(820,103),Y=(599,558),Z=(599,717),N=(606,85),D=(605,214),G=(765,558),h=(282,469),b=(153,444),t=(145,331),m=(268,171),g=(433,555),a=(313,212))),
 10:('rear-left',[136,3,0,7200,299,615,414],dict(F=(139,490),R=(505,556),M=(326,342),S=(535,337),P=(219,435),Q=(252,517),E=(398,586),K=(650,445),U=(807,443),l=(1085,395),u=(1109,429),L=(848,405),X=(977,334),I=(875,383),O=(949,505),C=(875,339))),
 11:('rear',[180,10,0,4500,320,610,422],dict(K=(46,405),U=(250,439),L=(316,368),X=(613,250),I=(373,333),O=(604,577),C=(586,230),k=(1151,405),u=(964,440),l=(901,369),i=(845,333)))}
def project(cam,xyz):
 a,b,r,d,s,u,v=cam
 a,b,r=np.radians([a,b,r])
 eye=np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)])
 right=np.array([np.cos(a),0,-np.sin(a)])
 down=np.cross(right,eye)
 p=xyz-[0,620,0]
 return (s/1000*p@np.array([right*np.cos(r)-down*np.sin(r),right*np.sin(r)+down*np.cos(r)]).T+[u-610,v-406.5])/(1-p@eye[:,None]/d)+[610,406.5]
def unpack(x):
 return x[:len(shots)*7].reshape(-1,7),x[len(shots)*7:].reshape(-1,3)
start=np.array([s[1] for s in shots.values()])
base=np.array(list(points.values()))
def errors(x,show=False):
 cams,pts=unpack(x)
 result=[((pts-base[:,:3])/np.where(base[:,:3]==0,.01,base[:,3:])).flatten(),((cams-start)/[6,5,1.6,2500,70,120,95]).flatten()]
 for cam,(name,guess,marks) in zip(cams,shots.values()):
  pos=pts[[list(points).index(k.upper()) for k in marks]]*[np.sign(guess[0]),1,1]
  pos[:,0]*=np.array([1 if k.isupper() else -1 for k in marks])
  e=project(cam,pos)-list(marks.values())
  result.append(e.flatten()/5)
  if show:print(name,cam.round(2),np.mean(np.abs(e)).round(2),list(marks)[np.argmax(np.linalg.norm(e,axis=1))],abs(e).max().round(1))
 return np.concatenate(result)
if __name__=='__main__':
 res=least_squares(errors,np.r_[start.flatten(),base[:,:3].flatten()],x_scale='jac',loss='soft_l1')
 errors(res.x,True)
 cams,pts=unpack(res.x)
 for k,p in zip(points,pts):print(k,p.round(1))
 Path(__file__).with_name('cameras.json').write_text(json.dumps({i:dict(image=name+'.jpg',camera=cam.round(5).tolist()) for (i,(name,*_)),cam in zip(shots.items(),cams)},indent=2)+'\n')
