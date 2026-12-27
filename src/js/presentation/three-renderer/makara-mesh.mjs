// One owner for every strip (including strips straddling a tile). Terrain
// constraints still go to *both* tiles. Buffers use tile-local coordinates.
const palette={
  shared:[.39,.30,.19],earth:[.44,.262,.126],flow:[.53,.323,.155],tech:[.345,.216,.119],
  wood:[.49,.339,.209],beam:[.167,.110,.065],steel:[.116,.153,.165],cord:[.41,.45,.44],
  post:[.27,.181,.09],sign:[.028,.097,.085],edge:[.163,.108,.06]
};
const scale=(v,k)=>v.map(a=>a*k);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const up=([x,y,z],h)=>[x,y+h,z];
const random=i=>{const v=Math.sin(i*122.433+17.187)*43758.55;return v-Math.floor(v)};
function buffer(){
  return {pos:[],color:[],index:[],uv:[],routes:[]};
}
function vertex(buf,p,c){
  const ix=buf.pos.length/3;
  buf.pos.push(...p);buf.color.push(...c);
  return ix;
}
function quad(buf,a,b,c,d,tint){
  const k=vertex(buf,a,tint);
  vertex(buf,b,tint);vertex(buf,c,tint);vertex(buf,d,tint);
  buf.index.push(k,k+1,k+2,k,k+2,k+3);
}
function beam(buf,a,b,width,depth,tint){
  const u=b.map((v,i)=>v-a[i]),len=Math.hypot(...u);
  if(len<1e-5)return;
  const [dx,dy,dz]=scale(u,1/len),h=Math.hypot(dx,dz);
  const r=h>1e-6?[dz/h,0,-dx/h]:[1,0,0];
  const v=[dy*r[2],dz*r[0]-dx*r[2],-dy*r[0]];
  const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
    add(p,add(scale(r,i*width/2),scale(v,j*depth/2))));
  const s=ring(a),e=ring(b);
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(buf,s[i],s[j],e[j],e[i],tint)}
  quad(buf,s[3],s[2],s[1],s[0],tint);quad(buf,...e,tint);
}
function soilStrip(buf,s,local){
  if(s.trail.paved&&!s.trail.offlineRoad)return; // Route overlay only on existing streets.
  const {trail,i}=s,base=buf.pos.length/3;
  const soil=trail.offlineRoad?[.21,.22,.23]:palette[trail.style],shared=trail.style==='shared';
  const steps=s.detail?.n||1,rows=s.detail?.rows||trail.profile;
  const paint={roots:[.23,.117,.052],rocks:[.365,.375,.36],gravel:[.53,.48,.4],jump:[.68,.423,.2]}[s.detail?.kind];
  for(let r=0;r<=steps;r++){
    const k=i+r/steps,row=s.detail?r:k,metres=trail.metres[i]+(trail.metres[i+1]-trail.metres[i])*r/steps;
    const shade=.88+.17*random(trail.index*101+k);
    const dark=.43+.21*random(k*3+5);
    for(let j=0;j<=8;j++){
      const point=local(rows,27*row+3*j);
      const shoulder=Math.abs(j-4)/4;
      vertex(buf,point,scale(paint?lerp(soil,paint,Math.min(1,s.detail.tints[r*9+j]*1.8)):soil,shade*(1-(1-dark)*shoulder**3)));
      buf.uv.push(j/8*trail.width*.68,metres*.68);
    }
    for(const j of [0,8]){
      vertex(buf,up(local(rows,27*row+3*j),shared?-.37:-.24),palette.edge);
      buf.uv.push(j?1:0,metres*.68);
    }
  }
  for(let r=0;r<steps;r++)for(let j=-1;j<=8;j++){
    const a=base+11*r+(j<0?9:j),b=base+11*r+(j===8?10:j+1);
    buf.index.push(a,a+11,b,b,a+11,b+11);
  }
}
function bridgeStrip(buf,s,local){
  const {trail,i}=s,{sections:p,metres:m}=trail;
  const {from,to,way}=trail.bridges.find(b=>i>=b.from&&i<b.to);
  const swing=way===484163269,large=swing||m[to]-m[from]>6.5;
  const side=(k,j)=>local(p,k*12+9*j);
  const a=side(i,0),b=side(i,1),c=side(i+1,0),d=side(i+1,1);
  // Shallow dark seams and individual timber boards follow the same deck
  // profile as wheel contact. A continuous stringer supports each edge.
  const n=Math.max(1,Math.round((m[i+1]-m[i])/.17));
  quad(buf,up(a,-.03),up(c,-.03),up(d,-.03),up(b,-.03),palette.beam);
  for(let j=0;j<n;j++){
    const u=(j+.022)/n,v=(j+.978)/n;
    const l=lerp(a,c,u),r=lerp(b,d,u),L=lerp(a,c,v),R=lerp(b,d,v);
    const timber=scale(palette.wood,.66+.41*random(i*16+j));
    quad(buf,l,L,R,r,timber);
    quad(buf,l,r,up(r,-.067),up(l,-.067),palette.beam);
    quad(buf,l,up(l,-.067),up(L,-.067),L,timber);
    quad(buf,r,R,up(R,-.067),up(r,-.067),timber);
  }
  const tower=4.8;
  const cable=(k,j)=>{
    const t=(m[k]-m[from])/(m[to]-m[from]);
    return up(lerp(side(from,j),side(to,j),t),tower-4*t*(1-t)*4.32);
  };
  for(const j of [0,1]){
    const s0=side(i,j),s1=side(i+1,j);
    beam(buf,up(s0,-.11),up(s1,-.11),.095,swing?.12:.19,swing?palette.steel:palette.beam);
    if(!large)continue;
    const tubing=swing?palette.steel:palette.beam;
    if((i-from)%2===0)beam(buf,up(s0,-.12),up(s0,1.19),.058,.058,tubing);
    if(i+1===to)beam(buf,up(s1,-.12),up(s1,1.19),.058,.058,tubing);
    beam(buf,up(s0,1.18),up(s1,1.18),.065,.057,palette.wood);
    for(const y of [.18,.5,.83])beam(buf,up(s0,y),up(s1,y),.014,.014,palette.cord);
    if(!swing)continue;
    beam(buf,cable(i,j),cable(i+1,j),.052,.052,palette.steel);
    if((i-from)%2===0)beam(buf,s0,cable(i,j),.024,.024,palette.cord);
    for(const k of [from,to]){
      if(i!==(k===from?from:to-1))continue;
      const end=side(k,j),cap=up(end,tower);
      const away=lerp(end,side(k===from?to:from,j),-.085);
      beam(buf,up(end,-.92),cap,.165,.165,palette.steel);
      beam(buf,cap,up(away,-.15),.049,.049,palette.cord);
      if(j===0){
        beam(buf,cap,up(side(k,1),tower),.18,.23,palette.steel);
        beam(buf,up(end,3.77),up(side(k,1),3.77),.13,.13,palette.wood);
      }
    }
  }
}
function sign(buf,labels,s,local,park){
  const {trail,i}=s;
  if(trail.access||trail.inferred||trail.length<60||i!==4||s.deck)return;
  const a=local(trail.p,i*3),len=Math.sqrt(s.len2);
  const right=[s.dz/len,0,-s.dx/len],toward=[-s.dx/len,0,-s.dz/len];
  const offset=trail.width/2+.51;
  let anchor;
  for(const side of [1,-1]){
    const x=s.a.x+right[0]*offset*side,z=s.a.z+right[2]*offset*side;
    if(!park.clear(x,z,.32))continue;
    anchor=add(a,scale(right,side*offset));break;
  }
  if(!anchor)return;
  beam(buf,up(anchor,-.95),up(anchor,1.55),.094,.094,palette.post);
  const center=add(up(anchor,1.35),scale(toward,.071));
  const left=add(center,scale(right,-.384)),r=add(center,scale(right,.384));
  beam(buf,left,r,.052,.22,palette.sign);
  labels.push({trail,center:add(center,scale(toward,.029)),right});
}
// Estimated site on the summit bench, clear of Peak Flow and the access track.
export function makaraSummitTower(){
  const buf=buffer(),point=(x,y,z)=>[x,y,z];
  const zinc=[.43,.49,.51],steel=palette.steel,white=[.83,.84,.79],concrete=[.36,.35,.31];
  const bar=(a,b,w,c=zinc)=>beam(buf,a,b,w,w,c);
  const radius=h=>Math.max(.64,2.1-h*.073);
  const corner=(i,h,r=radius(h))=>point(i===0||i===3?-r:r,h,i<2?-r:r);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    bar(corner(i,-1.6,2.1),corner(i,.35,2.1),.88,concrete);
    bar(corner(i,.35,2.1),corner(i,.45,2.1),.54,steel);
    for(let h=0;h<25;h+=2.5){
      const a=corner(i,h),b=corner(j,h),c=corner(i,h+2.5),d=corner(j,h+2.5);
      bar(a,c,h<10?.2:.145);
      bar(c,d,.11);
      bar(a,d,.076,steel);
      bar(b,c,.076,steel);
    }
  }
  for(const h of [12,18.6,20.8,22.5,24,25]){
    for(let i=0;i<4;i++)bar(corner(i,h),point(0,h,0),.11,steel);
  }
  // Internal ladder and feeder bundle.
  for(const x of [-.24,.24])bar(point(x,0,.32),point(x,26,.32),.06);
  for(let i=1;i<=74;i++)bar(point(-.24,i*.35,.32),point(.24,i*.35,.32),.045);
  bar(point(-.42,0,-.38),point(-.42,25,-.38),.14,[.044,.052,.055]);
  for(const h of [15,22.5]){
    const r=radius(h)+.73;
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      beam(buf,corner(i,h,r),corner(j,h,r),.74,.16,steel);
      bar(corner(i,h-1.4),corner(i,h,r),.09);
      bar(corner(i,h,r),corner(i,h+1,r),.06);
      for(const y of [.52,1])bar(corner(i,h+y,r),corner(j,h+y,r),.05);
    }
  }
  // Sector panels on paired brackets, facing three different bearings.
  const radial=(angle,r,h)=>point(Math.cos(angle)*r,h,Math.sin(angle)*r);
  for(let i=0;i<3;i++){
    const angle=.3+i*Math.PI*2/3;
    for(const h of [24,25.5])bar(radial(angle,0,h),radial(angle,1.46,h),.105);
    bar(radial(angle,1.41,23.55),radial(angle,1.41,26),.09,steel);
    beam(buf,radial(angle,1.43,24.75),radial(angle,1.67,24.75),.52,2.36,white);
  }
  // Microwave radomes with dark rims and recessed circular faces.
  for(const [angle,h,r] of [[1.18,18.6,1.04],[-.42,20.8,.71],[3.5,12,1.18]]){
    bar(radial(angle,0,h),radial(angle,1.85,h),.22,steel);
    const ring=(i,d,s)=>{
      const a=i*Math.PI/8,t=r*s*Math.cos(a);
      return add(radial(angle,d,h+r*s*Math.sin(a)),[-Math.sin(angle)*t,0,Math.cos(angle)*t]);
    };
    for(let i=0;i<16;i++){
      const edge=(d,s,e,t,c)=>quad(buf,ring(i,d,s),ring(i+1,d,s),ring(i+1,e,t),ring(i,e,t),c);
      edge(1.82,.28,2.22,1,zinc);
      edge(2.22,1,2.58,1,steel);
      edge(2.58,1,2.54,.93,zinc);
    }
    for(const [d,s,c] of [[2.54,.93,white],[1.82,.28,steel]]){
      const center=vertex(buf,radial(angle,d,h),c);
      for(let i=0;i<16;i++){
        const a=vertex(buf,ring(i,d,s),c),b=vertex(buf,ring(i+1,d,s),c);
        buf.index.push(center,...(d>2?[a,b]:[b,a]));
      }
    }
  }
  bar(point(0,22.5,0),point(0,27,0),.22);
  bar(point(0,27,0),point(0,30,0),.095,white);
  bar(point(0,27,0),point(0,27.34,0),.32,[.95,.045,.012]);
  return {x:159512,z:-21780,geometry:buf};
}

export function makaraTile(park,ix,iz){
  const strips=park.tile(ix,iz);
  if(!strips.length)return null;
  const x0=ix*160,z0=iz*160,soil=buffer(),structures=buffer(),labels=[];
  const local=(p,k)=>[p[k]-x0,p[k+1],p[k+2]-z0];
  let count=0;
  for(const s of strips){
    const cx=(s.a.x+s.b.x)/2,cz=(s.a.z+s.b.z)/2;
    if(Math.floor(cx/160)!==ix||Math.floor(cz/160)!==iz)continue;
    const buf=s.deck?structures:soil;
    const start=buf.index.length;
    if(s.deck)bridgeStrip(structures,s,local);
    else soilStrip(soil,s,local);
    sign(structures,labels,s,local,park);
    if(buf.routes.at(-1)?.id!==s.trail.id)buf.routes.push({id:s.trail.id,start,count:0});
    buf.routes.at(-1).count+=buf.index.length-start;
    count++;
  }
  return count?{x0,z0,soil,structures,labels,count}:null;
}

// The offline model groups the same strips by named section and bridge,
// rather than by the renderer’s streaming tiles.
export function* makaraSections(park,ox,oz){
  const local=(p,k)=>[p[k]-ox,p[k+1],p[k+2]-oz];
  let offset=0;
  for(const trail of park.trails){
    const soil=buffer(),posts=buffer(),labels=[];
    let bridge=null,deck;
    for(let i=0;i<trail.count-1;i++){
      const s=park.segments[offset++];
      if(s.deck){
        if(!bridge){
          bridge=trail.bridges.find(b=>b.from===i);
          deck=buffer();
        }
        bridgeStrip(deck,s,local);
        if(i+1===bridge.to){
          yield {trail,bridge,geometry:deck};
          bridge=null;
        }
      }else soilStrip(soil,s,local);
      sign(posts,labels,s,local,park);
    }
    yield {trail,geometry:soil,posts,labels};
  }
}
