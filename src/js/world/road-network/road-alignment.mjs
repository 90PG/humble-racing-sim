// The map's stations remain the navigation graph. Fit local road cross-sections
// lazily, after grade, bridge and junction constraints have been solved.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const lerp=(a,b,t)=>a+(b-a)*t;
const MAX_OFFSET=.65;
export const ROAD_CURVE_MARGIN=1.5;

// Locate width observations by position, not by sample index: the national
// window may clip a way or reverse it when joining the HD overlay.
export function pavementWidth(points,x,z,base){
  let nearest=Infinity,total=0,sum=0;
  for(const [px,pz,width] of points){
    const d=(px-x)**2+(pz-z)**2;
    if(d>=32**2||!(width>=3.2&&width<=17)||width>8.6&&Math.abs(width-base)>2)continue;
    nearest=Math.min(nearest,d);
    const w=(1-d/32**2)**3;
    sum+=width*w;
    total+=w;
  }
  if(!total)return null;
  const t=clamp((32-Math.sqrt(nearest))/22,0,1);
  const weight=t*t*(3-2*t);
  return {width:lerp(base,sum/total,weight),weight};
}

// Round a free corner by at most a small fraction of the narrower approach.
// The bearing bisects the two unit directions even on unevenly sampled ways.
export function fitRoadStation(s,P,i){
  const j=i*4,x=P[j],z=P[j+2];
  const ax=x-P[j-4],az=z-P[j-2],bx=P[j+4]-x,bz=P[j+6]-z;
  const a=Math.hypot(ax,az),b=Math.hypot(bx,bz);
  if(a<.5||b<.5)return;
  const ux=ax/a,uz=az/a,vx=bx/b,vz=bz/b;
  const alignment=ux*vx+uz*vz;
  if(alignment<.05)return;
  const length=Math.hypot(ux+vx,uz+vz);
  s.t.x=(ux+vx)/length;s.t.z=(uz+vz)/length;
  s.r.x=s.t.z;s.r.z=-s.t.x;
  const bend=Math.hypot(vx-ux,vz-uz);
  if(bend>.01){
    const d=Math.min(.15*Math.min(a,b),Math.min(MAX_OFFSET,s.w*.18)/bend);
    s.p.x+=d*(vx-ux);s.p.z+=d*(vz-uz);
  }
  // Weighted harmonic mean of the incoming and outgoing grades. A crest or
  // dip has zero slope, so no interpolated height exceeds its neighbours.
  const ga=(P[j+1]-P[j-3])/a,gb=(P[j+5]-P[j+1])/b;
  s.slope=ga*gb<=0?0:3*(a+b)/((2*b+a)/ga+(2*a+b)/gb);
}

function hermite(a,b,da,db,t){
  return lerp(a,b,t*t*(3-2*t))+t*(1-t)*((1-t)*da-t*db);
}

// Refuse folded inside edges on very short survey intervals. A straight
// fallback retains the original shared cross-sections in that case.
function forward(a,b){
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
  const ox=b.r.x*(b.w*.5+1.1)-a.r.x*(a.w*.5+1.1);
  const oz=b.r.z*(b.w*.5+1.1)-a.r.z*(a.w*.5+1.1);
  return dx*a.t.x+dz*a.t.z>Math.abs(ox*a.t.x+oz*a.t.z)+.002&&
         dx*b.t.x+dz*b.t.z>Math.abs(ox*b.t.x+oz*b.t.z)+.002;
}

export function roadSections(a,b){
  if(a.road!==b.road||a.patch||a.boundary||b.boundary||a.section||b.section||a.grade||b.grade||
     a.leftVerge!=null||a.rightVerge!=null||b.leftVerge!=null||b.rightVerge!=null)return null;
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,dy=b.p.y-a.p.y;
  const d=Math.hypot(dx,dz);
  if(d<.8||a.t.x*dx+a.t.z*dz<.65*d||b.t.x*dx+b.t.z*dz<.65*d)return null;
  const crossA=a.t.x*dz-a.t.z*dx,crossB=b.t.x*dz-b.t.z*dx;
  const bend=(Math.abs(crossA)+Math.abs(crossB))/d;
  const ga=a.slope==null?dy:d*a.slope,gb=b.slope==null?dy:d*b.slope;
  const pitch=Math.max(Math.abs(ga-dy),Math.abs(gb-dy));
  if(bend*d<.045&&pitch<.035)return null;
  // Bound the chord error and the change of heading, keeping straights cheap.
  const n=clamp(Math.ceil(Math.max(bend/.065,Math.sqrt((bend*d+pitch)/.10))),2,20);
  const result=[];
  let last=a;
  for(let i=1;i<n;i++){
    const f=i/n;
    const x=hermite(a.p.x,b.p.x,a.t.x*d,b.t.x*d,f);
    const z=hermite(a.p.z,b.p.z,a.t.z*d,b.t.z*d,f);
    const offset=Math.hypot(x-lerp(a.p.x,b.p.x,f),z-lerp(a.p.z,b.p.z,f));
    if(offset>ROAD_CURVE_MARGIN-MAX_OFFSET)return null;
    const c0=(1-f)*(1-3*f),c1=f*(3*f-2),c2=6*f*(1-f)/d;
    let tx=c0*a.t.x+c1*b.t.x+c2*dx,tz=c0*a.t.z+c1*b.t.z+c2*dz;
    const norm=Math.hypot(tx,tz);
    if(norm<.1)return null;
    tx/=norm;tz/=norm;
    const y=hermite(a.p.y,b.p.y,ga,gb,f);
    const s={p:{x,y,z},t:{x:tx,z:tz},r:{x:tz,z:-tx},road:a.road,
      w:lerp(a.w,b.w,f),lanes:lerp(a.lanes,b.lanes,f),length:lerp(a.length,b.length,f),
      level:lerp(a.level,b.level,f),deck:a.deck,
      verge:lerp(a.verge??1.1,b.verge??1.1,f)};
    if(!forward(last,s))return null;
    result.push(s);last=s;
  }
  return forward(last,b)?result:null;
}
