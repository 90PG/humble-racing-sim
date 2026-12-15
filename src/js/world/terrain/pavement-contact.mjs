import {clamp,smooth} from '../../simulation/math.mjs';

const strips=new WeakMap();

// On surveyed pavement, seams between triangles can be taller than the
// suspension sag. A point sample would turn each one into a damper impulse.
// Use a centred moving footprint along the direction of travel, shared by the
// tyres AND the underside. The raw sample still controls layer changes.
export function pavementContact(car,raw,track=null){
  // Full filtering by 28 km/h. A deck joint can unload both axles
  // even on a slow interchange if raw height steps reach the dampers.
  const v=Math.abs(car.speed),mix=smooth((v-2)/5.5);
  if(!mix)return raw;
  const {x,z}=car.position,fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  // Keep the smoothing time roughly constant as speed rises. Country
  // highways can alternate +/- 15 cm every 15–25 metres. At 70 m/s a
  // fixed seven-metre window passes that straight into the dampers.
  const span=clamp(v*.45,7,36);
  const half=.7;
  // Reuse cross sections between frames. Rebuild after a turn, a lane
  // change or a reset. The lattice is fixed in metres, independent of fps.
  let strip=strips.get(car.rb);
  // NZ contact favours the occupied road. Ahead of a merge, pre-sampled
  // rows may belong to a higher ramp until we enter the next road.
  const road=track?.nation==='nz'?track.roadOf?.[car.trackIndex]:undefined;
  const last=road!=null&&strip?.track===track?strip.last:null;
  if(!strip||strip.track!==track||strip.road!==road||Math.abs((x-strip.x)*strip.fz-(z-strip.z)*strip.fx)>.55||
    fx*strip.fx+fz*strip.fz<.998||Math.hypot(x-strip.x,z-strip.z)>32){
    strip={x,z,fx,fz,track,road,rows:new Map()};
    if(car.rb)strips.set(car.rb,strip);
  }
  const {fx:u,fz:w,rows}=strip;
  const at=(x-strip.x)*u+(z-strip.z)*w;
  const from=Math.floor(at-span-4),to=Math.ceil(at+span+4+v*.05);
  // Walk away from the car one metre at a time. Query each new section
  // relative to its neighbour. Using chassis height ten metres ahead can
  // select the soil below an uphill bridge when the deck rises above the cap.
  const mid=Math.round(at);
  function section(j,dir){
    if(rows.has(j))return;
    const px=strip.x+j*u,pz=strip.z+j*w;
    const ref=dir?rows.get(j-dir).h:undefined;
    const a=raw(px-half*w,pz+half*u,ref).h,b=raw(px+half*w,pz-half*u,ref).h;
    rows.set(j,{h:(a+b)*.5,slope:(b-a)/(2*half)});
  }
  section(mid,0);
  for(let j=mid+1;j<=to;j++)section(j,1);
  for(let j=mid-1;j>=from;j--)section(j,-1);
  // Do not fit through a bridge end or a drop onto another road layer.
  let lo=mid,hi=mid;
  while(lo>from&&Math.abs(rows.get(lo-1).h-rows.get(lo).h)<.48)lo--;
  while(hi<to&&Math.abs(rows.get(hi+1).h-rows.get(hi).h)<.48)hi++;
  function fit(t,r,h){
    let n=0,sy=0,st=0,ss=0,sty=0,sr=0;
    for(let j=Math.max(lo,Math.ceil(t-span));j<=Math.min(hi,t+span);j++){
      const row=rows.get(j);
      if(!row)continue;
      const d=j-t,y=row.h+row.slope*r;
      const q=(1-(d/span)**2)**2;
      if(Math.abs(y-h)>.48+.22*Math.abs(d)||Math.abs(row.slope)>.24)continue;
      n+=q;sy+=q*y;st+=q*d;ss+=q*d*d;sty+=q*d*y;sr+=q*row.slope;
    }
    const det=n*ss-st*st;
    if(det<.01)return null;
    const grade=(n*sty-st*sy)/det;
    return {h:(sy-grade*st)/n,grade,slope:sr/n};
  }
  const centre=raw(x,z),plane=fit(at,(x-strip.x)*w-(z-strip.z)*u,centre.h);
  if(!plane)return raw;
  const gx=plane.grade*u+plane.slope*w,gz=plane.grade*w-plane.slope*u;
  // Overlapping motorway strips can disagree by a few decimetres. Carry
  // the approach grade across the join, then taper the offset over one
  // footprint. Never carry it across a bridge, a drop or a map change.
  let offset=0;
  if(road!=null&&v>25&&track.roads?.[road]?.structure===0&&track.roads[road].rank<=2){
    let seam;
    if(last&&Math.hypot(x-last.x,z-last.z)<5&&Math.abs(centre.h-last.raw)<.4){
      if(road===last.road)seam=last.seam;
      else{
        const gap=last.h+last.gx*(x-last.x)+last.gz*(z-last.z)-plane.h;
        if(Math.abs(gap)>.018&&Math.abs(gap)<.32)seam={x,z,gap,span};
      }
      if(seam){
        const t=Math.hypot(x-seam.x,z-seam.z)/seam.span;
        if(t<1)offset=seam.gap*(1-smooth(t));
        else seam=null;
      }
    }
    strip.last={x,z,gx,gz,h:plane.h+offset,raw:centre.h,road,seam};
  }else strip.last=null;
  const nx=centre.nx*(1-mix)-mix*gx;
  const ny=centre.ny*(1-mix)+mix;
  const nz=centre.nz*(1-mix)-mix*gz;
  const length=Math.hypot(nx,ny,nz);
  return (px,pz)=>{
    const g=raw(px,pz),dx=px-strip.x,dz=pz-strip.z;
    const p=fit(dx*u+dz*w,dx*w-dz*u,g.h);
    if(!p)return g;
    const diff=p.h+offset-g.h,weight=mix*(1-smooth((Math.abs(diff)-.36)/.16));
    return {h:g.h+diff*weight,nx:nx/length,ny:ny/length,nz:nz/length};
  };
}
