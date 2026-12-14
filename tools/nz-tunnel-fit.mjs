// Stations are measured outwards. A deck can be part of the alignment,
// but its riverbed is never a road control.
export function stations(end,limit){
  const out=[];
  let run=0;
  for(const {id,deck,width,points,nodes} of end.path){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
      const length=Math.hypot(dx,dz),count=Math.ceil(length/4);
      if(!length)continue;
      for(let j=0;j<=count;j++){
        if(i>1&&!j)continue;
        const t=j/count,d=run+t*length;
        const node=i===1&&!j?nodes?.[0]:i===points.length-1&&j===count?nodes?.[1]:0;
        out.push({id,deck,width,node,x:x+dx*t,z:z+dz*t,d,ux:dx/length,uz:dz/length});
        if(d>=limit)return out;
      }
      run+=length;
    }
  }
  return out;
}

function lineFit(samples,at,sigma){
  const neighbours=samples.filter(p=>Math.abs(p.d-at)<=4*sigma);
  let height=0,slope=0;
  for(let pass=0;pass<2;pass++){
    let sw=0,sx=0,sy=0,sxx=0,sxy=0;
    for(const p of neighbours){
      const d=p.d-at,residual=Math.abs(p.y-height-slope*d);
      const w=Math.exp(-.5*(d/sigma)**2)*(pass?Math.min(1,.3/(residual||1e-6)):1);
      sw+=w;sx+=w*d;sy+=w*p.y;sxx+=w*d*d;sxy+=w*d*p.y;
    }
    const det=sw*sxx-sx*sx;
    if(det<1e-7)return null;
    slope=(sw*sxy-sx*sy)/det;
    height=(sy-slope*sx)/sw;
  }
  return {height,slope};
}

export function measureApproach(points,ground){
  const controls=[];
  for(const p of points){
    if(p.deck||p.d<4||controls.at(-1)?.d===p.d)continue;
    const span=Math.min(1.6,p.width*.3);
    const cross=[-1,-.5,0,.5,1].map(k=>ground(p.x+p.uz*k*span,p.z-p.ux*k*span));
    if(!cross.every(Number.isFinite))continue;
    const spread=Math.max(...cross)-Math.min(...cross);
    controls.push({...p,y:cross[2],spread});
  }
  // Look for a continuous strip of low crossfall, past the end of the
  // roof or snow shelter. A single level return is not enough evidence.
  const flat=controls.filter(p=>p.spread<.27);
  const start=flat.find((p,i)=>p.d<=48&&flat[i+4]?.d-p.d<=22&&flat[i+6]?.d-p.d<=32);
  if(!start)return null;
  const first=start.d;
  const road=controls.filter(p=>p.d>=first&&p.spread<.45);
  const fit=d=>lineFit(road,d,d<first+6?Math.max(12,first*.64):12);
  const portal=fit(0);
  if(!portal||Math.abs(portal.slope)>.18)return null;
  let inliers=0;
  for(const p of road){
    if(p.d>first+36)break;
    if(Math.abs(p.y-portal.height-portal.slope*p.d)<.48)inliers++;
  }
  if(inliers<6)return null;
  const profile=[];
  for(const p of points){
    const f=fit(p.d);
    if(!f||Math.abs(f.slope)>.19)break;
    const last=profile.at(-1);
    if(last&&Math.abs(last.h-f.height)>.18*(p.d-last.d)+.002)break;
    profile.push({...p,h:f.height});
  }
  return {...portal,first,profile};
}

// Native coverage can stop in a long bridge or a bend with no reliable
// crossfall. Leave a full taper on exposed pavement before that gap.
export function motorwayProfile(points,ground,anchor){
  const decks=points.filter(p=>p.deck);
  let index=0;
  const samples=points.map(p=>{
    while(index<decks.length&&decks[index].d<=p.d-15)index++;
    return index<decks.length&&decks[index].d<p.d+15?{...p,deck:true}:p;
  });
  const fit=measureApproach(samples,ground);
  if(!fit)return null;
  const profile=fit.profile;
  if(anchor!=null&&profile.length){
    // The city survey also estimated the deck at its final joint. Align
    // the new pavement with that observation, not the coarse-grid infill.
    const delta=anchor-profile[0].h;
    if(Math.abs(delta)>1.5)return null;
    for(const p of profile)p.h+=delta*Math.max(0,1-p.d/90);
  }
  const steep=profile.findIndex((p,i)=>i&&Math.abs(p.h-profile[i-1].h)>.09*(p.d-profile[i-1].d)+.001);
  if(steep>=0)profile.length=steep;
  let end=profile.at(-1)?.d;
  for(let i=profile.length-1;i>=0&&profile[i].d>=end-90;i--){
    if(profile[i].deck){
      profile.length=i;
      end=profile.at(-1)?.d;
    }
  }
  return end>=70?fit:null;
}
