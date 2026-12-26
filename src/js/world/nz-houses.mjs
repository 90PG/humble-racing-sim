// Local x/y in an OSM ring correspond to world x/z. Clockwise rings face up.
const paint = [0xeee8d8,0xdddcd2,0xd0cec0,0xd7dedd,0xb3c0bf,0xb1bcab,0xd7c9ae,0x96a4ac,
  0xf0ede4,0x9fb6c2,0x6e8796,0x879b80,0xc8a27e,0xc5846d,0x4b5864,0x343a3e];
const brick = [0xa36b50,0x925b49,0xc19a73,0x83766c,0xd0baa1,0x8d4336,0xb67f5b,0x6f4438];
const timber = [0x495355,0x565856,0x656e72,0x726654,0x5d4a3c,0x39464b,0x8b8373,0x2e3538];
const steel = [0x555a61,0x414850,0x829097,0xadb2af,0x606866,0x373e43,0x82473e,0x465e54,
  0x68737d,0x2d3136,0x8f3f34,0x4f6b7d,0xa7a59b,0x355443];
const tile = [0x984e3d,0xa95f44,0x614d46,0x686868,0x464749,0xb86d50,0x5b6068,0x754539];
const pick=(palette,t)=>palette[Math.floor(t*palette.length)];
const dot=(p,n)=>p.x*n.x+p.y*n.y;
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function insidePoly(x,z,poly){
  let odd=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y||1e-12)+a.x)odd=!odd;
  }
  return odd;
}

function houseEdges(points){
  return points.map((p,i)=>{
    const q=points[(i+1)%points.length],dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);
    const along={x:dx/length,y:dy/length},out={x:-along.y,y:along.x};
    return {p,q,length,along,out};
  });
}

// The lower envelope of two planes gives a gable. Two more slopes at the
// ends make a hip. Cut the actual outline at their intersections, including
// re-entrant corners and the vertical infill above each wall.
export function roofPlanes(edges,hip,survey){
  const longest=edges.reduce((a,b)=>a.length>b.length?a:b);
  const axis=survey?.axis;
  const basis=axis?[{x:-axis[1],y:axis[0]},{x:axis[0],y:axis[1]}]:[longest.along,longest.out];
  const axes=basis.map(n=>{
    let lo=Infinity,hi=-Infinity;
    for(const {p} of edges){
      const d=dot(p,n);
      lo=Math.min(lo,d);hi=Math.max(hi,d);
    }
    return {n,lo,hi,span:hi-lo};
  });
  const gambrel=survey?.shape==='gambrel';
  if(!axis||hip||gambrel)axes.sort((a,b)=>a.span-b.span);
  const planes=[];
  if(gambrel){
    // Concave piecewise profile: steeper eave slope meeting a shallower ridge slope.
    // dist is normalised by k1 so the shared pitch maps every plane to metres of rise.
    const {n,lo,hi}=axes[0],H=(hi-lo)/2,k1=1.02,k2=.34,tb=.36*H;
    const runA=p=>dot(p,n)-lo,runB=p=>hi-dot(p,n),upper=s=>(k2*s+(k1-k2)*tb)/k1;
    planes.push({n,dist:runA},{n,dist:p=>upper(runA(p))},{n,dist:runB},{n,dist:p=>upper(runB(p))});
    return {planes,width:axes[0].span,length:axes[1].span,pitch:k1};
  }
  for(const {n,lo,hi} of hip?axes:axes.slice(0,1)){
    if(survey?.shape==='flat')planes.push({n,dist:()=>0});
    else if(survey?.shape==='skillion')planes.push({n,dist:p=>hi-dot(p,n)});
    else planes.push({n,dist:p=>dot(p,n)-lo},{n,dist:p=>hi-dot(p,n)});
  }
  return {planes,width:axes[0].span,length:axes[1].span};
}

function clippedFace(points,plane,planes){
  for(const other of planes){
    if(other===plane)continue;
    const next=[];
    let a=points.at(-1),da=other.dist(a)-plane.dist(a);
    for(const b of points){
      const db=other.dist(b)-plane.dist(b);
      if((da<0)!==(db<0))next.push(mix(a,b,da/(da-db)));
      if(db>=0)next.push(b);
      a=b;da=db;
    }
    if(next.length<3)return [];
    points=next;
  }
  return points;
}

function roofEdge(p,q,plane,planes){
  let start=0,end=1;
  for(const other of planes){
    if(other===plane)continue;
    const a=other.dist(p)-plane.dist(p),b=other.dist(q)-plane.dist(q);
    if(a<0&&b<0)return null;
    if(a<0)start=Math.max(start,a/(a-b));
    if(b<0)end=Math.min(end,a/(a-b));
  }
  return end-start>1e-6?[mix(p,q,start),mix(p,q,end)]:null;
}

export function nzHouseBatch(T,x0,z0,hash){
  const pos=[],uv=[],surface=[],rgb=[],shell=[],details=[],caps=[],plinth=[];
  let indices=shell;
  const measured=[];
  const colour=new T.Color();
  // All dimensions use metres, apart from wall v which counts storeys.
  // Door and garage each take five bits (16 bays on two floors). An
  // integer code survives interpolation even at the end of a long wall.
  function face(vertices,tint,kind=0,bay=0,floors=0,entry=-32,ground=0){
    const base=pos.length/3;
    for(const [p,h,u=0,v=0] of vertices){
      pos.push(cx+p.x,h,cz+p.y);
      rgb.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255));
      uv.push(u,v);
      surface.push(kind,Math.round(bay*1024),Math.round(floors*1024),entry);
      plinth.push(Math.round(Math.max(-15,Math.min(15,ground))*2048));
    }
    for(let i=2;i<vertices.length;i++)indices.push(base,base+i-1,base+i);
  }
  let cx,cz;
  const trim=new T.Color(0xece8da),shadow=new T.Color(0x4b5153),deck=new T.Color(0x897762);
  const wall=new T.Color(),roof=new T.Color(),gable=new T.Color();
  const upright=(p,q,a,b,c,d,tint)=>face([[p,a],[q,b],[q,d],[p,c]],tint);
  const concrete=new T.Color(0x92918a),hedge=new T.Color(),fence=new T.Color();
  const chimneyBrick=new T.Color(0x965846),terracotta=new T.Color(0xb86b4f),solarBlue=new T.Color(0x142c48),darkFrame=new T.Color(0x343a3e);

  function driveway(path,ground,clear){
    for(let i=0;i<path.length-2;i+=2){
      const a={x:path[i],y:path[i+1]},b={x:path[i+2],y:path[i+3]};
      const length=Math.hypot(b.x-a.x,b.y-a.y);
      if(length<.1||length>85)continue;
      const count=Math.ceil(length/.85);
      const along={x:(b.x-a.x)/length,y:(b.y-a.y)/length};
      const offset=(p,d)=>({x:p.x-along.y*d,y:p.y+along.x*d});
      let prev=null;
      for(let j=0;j<=count;j++){
        const mid=mix(a,b,j/count);
        const section=[-1.22,0,1.22].map(d=>{
          const p=offset(mid,d);
          return [p,ground(p)+.045];
        });
        if(prev){
          const center=mix(prev[1][0],mid,.5);
          if(!clear(center,along,length/count*.5,1.22,true)||
            section.some((v,i)=>Math.abs(v[1]-prev[i][1])>.34*length/count)||
            Math.abs(section[2][1]-section[0][1])>.42){
            // End at the first street, sidewalk or obstacle. Never resume
            // paving on the opposite side.
            if(j>2||i>0)return;
          }else for(let k=0;k<2;k++)face([prev[k],prev[k+1],section[k+1],section[k]],concrete);
        }
        prev=section;
      }
    }
  }

  function garden({p,along,out,length},entry,home,random,ground,clear,level){
    const at=(u,v)=>({x:p.x+along.x*u+out.x*v,y:p.y+along.y*u+out.y*v});
    const observed=home.garden;
    if(observed?.length===0)return;
    const green=!!observed||random(640)<(home.joinery==='sash'?.36:.56);
    const depth=green?.27:.055,height=observed?Math.min(2,observed[1]):.72+random(641)*.46;
    hedge.set(random(642)<.5?0x43582c:0x546741);
    fence.set(random(647)<.6?0xe1e1d6:0xab9072);
    const material=green?hedge:fence;
    // Work back from the kerb, leave openings for both the door and car.
    const offset=observed?observed[0]:Math.min(9,home.setback-2.45);
    if(offset<1.8)return;
    function carAccess(mid,radius){
      const path=home.drive;
      if(!path)return false;
      for(let i=0;i<path.length-2;i+=2){
        const dx=path[i+2]-path[i],dy=path[i+3]-path[i+1];
        const x=mid.x-path[i],y=mid.y-path[i+1];
        const f=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        if((x-f*dx)**2+(y-f*dy)**2<(1.52+radius)**2)return true;
      }
      return false;
    }
    const count=Math.ceil(length/1.65),span=length/count;
    let last=null;
    function endPanel(){
      if(last)upright(last.c,last.b,last.r-.23,last.r-.23,last.top,last.top,material);
      last=null;
    }
    for(let j=0;j<count;j++){
      const u=(j+.5)*span;
      if(Math.abs(u-entry)<.82+span*.5||carAccess(at(u,offset),Math.hypot(span*.5,depth))||
          !clear(at(u,offset),along,span*.5,depth)){endPanel();continue}
      const a=at(u-span*.5,offset-depth),b=at(u+span*.5,offset-depth);
      const c=at(u+span*.5,offset+depth),d=at(u-span*.5,offset+depth);
      const A=ground(a),B=ground(b),C=ground(c),D=ground(d);
      const l=Math.min(A,D),r=Math.min(B,C);
      // An uphill road can be a full storey above a garden. A plausible
      // hedge on its own is not evidence for a continuous front yard.
      if(Math.abs(r-l)>.68||Math.max(Math.abs(A-D),Math.abs(B-C))>.38||
          Math.min(l,r)<level-1.7||Math.max(A,B,C,D)>level+1.7){endPanel();continue}
      const topL=l+height,topR=r+height;
      const panel=(a,b,l,r)=>face([[a,l-.25,0,-.25],[b,r-.25,span,-.25],
        [b,r+height,span,height],[a,l+height,0,height]],material,green?7:8,span,height);
      if(!last)upright(a,d,l-.23,l-.23,topL,topL,material);
      panel(d,c,l,r);
      last={c,b,r,top:topR};
      panel(b,a,r,l);
      face([[a,topL],[d,topL],[c,topR],[b,topR]],material);
    }
    endPanel();
  }

  function porch(edge,center,span,depth,floor,eave,ground,wide){
    const {p,along,out}=edge;
    const at=(u,v)=>({x:p.x+along.x*(center+u)+out.x*v,y:p.y+along.y*(center+u)+out.y*v});
    const half=span/2,high=Math.min(floor+2.47,eave-.03),low=Math.max(floor+2.14,high-.24);
    const a=at(-half,-.035),b=at(half,-.035),c=at(half,depth),d=at(-half,depth);
    face([[a,high,0,0],[d,low,0,depth],[c,low,span,depth],[b,high,span,0]],roof,1);
    upright(d,c,low-.13,low-.13,low,low,trim);
    upright(a,d,high-.13,low-.13,high,low,trim);
    upright(c,b,low-.13,high-.13,low,high,trim);
    face([[a,high-.13],[b,high-.13],[c,low-.13],[d,low-.13]],shadow);
    if(depth<.85)return;
    function box(u,w,v,front,y,h,tint){
      const A=at(u-w,v),B=at(u+w,v),C=at(u+w,front),D=at(u-w,front);
      upright(A,D,y,y,h,h,tint);upright(D,C,y,y,h,h,tint);upright(C,B,y,y,h,h,tint);
      face([[A,h],[D,h],[C,h],[B,h]],tint);
      if(v>0)upright(B,A,y,y,h,h,tint);
    }
    box(0,half-.1,-.025,depth-.09,Math.min(floor-.25,ground(c)-.2,ground(d)-.2),floor,deck);
    const n=wide?Math.ceil((span-.5)/3.2):1;
    for(let i=0;i<=n;i++){
      const u=(i/n-.5)*(span-.5);
      box(u,.066,depth-.31,depth-.18,floor,low-.05,trim);
      if(wide){
        box(u,.11,depth-.355,depth-.135,floor,floor+.32,trim);
        box(u,.12,depth-.36,depth-.13,low-.26,low-.125,trim);
      }
    }
  }

  function landing(edge,entry,level,begin,ground,clear){
    const {p,along,out}=edge;
    const at=(u,v)=>({x:p.x+along.x*(entry+u)+out.x*v,y:p.y+along.y*(entry+u)+out.y*v});
    // Land on the actual downslope terrain, counting the last step onto
    // the ground. Reject the entire stair if a tread would leave the plot.
    for(let n=1;n<=9;n++){
      const finish=begin+n*.295;
      const left=ground(at(-.66,finish)),right=ground(at(.66,finish));
      const rise=(level-Math.max(left,right))/n;
      if(rise>.21)continue;
      if(rise<-.025||Math.abs(left-right)>.36||!clear(at(0,(begin+finish)/2),along,.7,(finish-begin)/2))break;
      const steps=[];
      for(let j=0;j<n;j++){
        const v=begin+j*.295,h=level-j*rise;
        const a=at(-.68,v),b=at(.68,v),c=at(.68,v+.295),d=at(-.68,v+.295);
        const base=Math.min(ground(a),ground(b),ground(c),ground(d))-.22;
        if(Math.max(ground(c),ground(d))>h+.08)break;
        steps.push({a,b,c,d,h,base});
      }
      if(steps.length<n)break;
      return ()=>{
        for(const {a,b,c,d,h,base} of steps){
          upright(a,d,base,base,h,h,concrete);upright(c,b,base,base,h,h,concrete);
          upright(d,c,base,base,h,h,concrete);face([[a,h],[d,h],[c,h],[b,h]],trim);
        }
      };
    }
    return null;
  }

  function quad(verts,hint,tint,kind=0,bay=0,floors=0,code=0,ground=0){
    const a=verts[0],b=verts[1],c=verts[2];
    const ux=b[0].x-a[0].x,uy=b[1]-a[1],uz=b[0].y-a[0].y;
    const vx=c[0].x-a[0].x,vy=c[1]-a[1],vz=c[0].y-a[0].y;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const order=(nx*hint.x+ny*(hint.y||0)+nz*hint.z)<0?verts.slice().reverse():verts;
    face(order,tint,kind,bay,floors,code,ground);
  }

  function boxParts(center,along,out,hw,hd,y0,y1,sideTint,sideKind=0,topTint=sideTint){
    const at=(u,v)=>({x:center.x+along.x*u+out.x*v,y:center.y+along.y*u+out.y*v});
    const cs=[at(-hw,-hd),at(hw,-hd),at(hw,hd),at(-hw,hd)];
    for(let i=0;i<4;i++){
      const a=cs[i],b=cs[(i+1)%4],len=Math.hypot(b.x-a.x,b.y-a.y);
      const mx=(a.x+b.x)*.5-center.x,mz=(a.y+b.y)*.5-center.y;
      quad([[a,y0,0,0],[b,y0,len,0],[b,y1,len,y1-y0],[a,y1,0,y1-y0]],{x:mx,y:0,z:mz},sideTint,sideKind);
    }
    quad(cs.map((p,i)=>[p,y1,i===1||i===2?hw*2:0,i>=2?hd*2:0]),{x:0,y:1,z:0},topTint);
  }

  const zoneFree=(zones,cx,cz,r)=>zones.every(z=>Math.hypot(cx-z.x,cz-z.z)>z.r+r);

  function chimneyParts(c){
    if(c.shapeName==='flat'||c.pitch<.12||c.random(664)>(c.survey?.24:.34))return;
    const brickStack=c.kind===4||c.random(670)<.38,stackTint=brickStack?chimneyBrick:c.wall;
    const offset=Math.floor(c.random(665)*c.edges.length);
    for(let attempt=0;attempt<c.edges.length*3;attempt++){
      const edge=c.edges[(offset+attempt)%c.edges.length];
      if(!edge||edge.length<4.5)continue;
      const round=Math.floor(attempt/c.edges.length),u=edge.length*[.28,.72,.48][round],inset=[1.15,1.55,1.95][round];
      const hw=.38+c.random(666)*.12,hd=.33+c.random(667)*.10;
      const at=(du,dv)=>({x:edge.p.x+edge.along.x*(u+du)+edge.out.x*(dv-inset),y:edge.p.y+edge.along.y*(u+du)+edge.out.y*(dv-inset)});
      const corners=[at(-hw,-hd),at(hw,-hd),at(hw,hd),at(-hw,hd)];
      if(![at(-hw-.09,-hd-.09),at(hw+.09,-hd-.09),at(hw+.09,hd+.09),at(-hw-.09,hd+.09)].every(p=>insidePoly(p.x,p.y,c.points)))continue;
      const roofY=corners.map(p=>c.roofY(p.x,p.y)),lo=Math.min(...roofY),hi=Math.max(...roofY);
      const potTop=Math.min(c.envCapY,hi+1.05+c.random(668)*.5);
      if(potTop-hi<.42)continue;
      const shaftTop=potTop-.36,base=Math.max(c.bottom+.02,lo-.55);
      if(shaftTop<=base+.4)continue;
      const center=at(0,0),shift=d=>({x:center.x+edge.along.x*d,y:center.y+edge.along.y*d});
      boxParts(center,edge.along,edge.out,hw,hd,base,shaftTop,stackTint,brickStack?11:0);
      boxParts(center,edge.along,edge.out,hw+.07,hd+.07,shaftTop,shaftTop+.10,concrete);
      const pots=c.random(669)<.5?[-hw*.42,hw*.42]:[0];
      for(const d of pots)boxParts(shift(d),edge.along,edge.out,.13,.13,shaftTop+.10,potTop,terracotta);
      c.zones.push({x:center.x,z:center.y,r:Math.hypot(hw,hd)+.4});
      return;
    }
  }

  function solarParts(c){
    if(c.shapeName==='flat'||c.pitch<.16||c.pitch>.62||!c.patches.length||c.random(671)>.26)return;
    const start=Math.floor(c.random(672)*c.patches.length);
    for(let attempt=0;attempt<Math.min(10,c.patches.length*2);attempt++){
      const {plane,patch}=c.patches[(start+attempt)%c.patches.length],n=plane.n,t={x:-n.y,y:n.x};
      const cx=patch.reduce((s,p)=>s+p.x,0)/patch.length,cz=patch.reduce((s,p)=>s+p.y,0)/patch.length;
      const pw=2.2+c.random(673)*1.3,pd=1.45+c.random(674)*.55,shift=(c.random(675)-.5)*.7;
      const groups=[0];
      if(c.random(676)<.38)groups.push(pw*1.08);
      const centers=groups.map(g=>[cx+t.x*(shift+g),cz+t.y*(shift+g)]);
      const rad=Math.hypot(pw*.5,pd*.5)+.15;
      if(!centers.every(([ox,oz])=>zoneFree(c.zones,ox,oz,rad)))continue;
      if(centers.length>1&&Math.hypot(centers[0][0]-centers[1][0],centers[0][1]-centers[1][1])<rad*2)continue;
      let placed=0;
      for(const [ox,oz] of centers){
        const at=(du,dv)=>({x:ox+t.x*du+n.x*dv,y:oz+t.y*du+n.y*dv});
        const pts=[at(-pw/2,-pd/2),at(pw/2,-pd/2),at(pw/2,pd/2),at(-pw/2,pd/2)];
        if(!pts.every(p=>insidePoly(p.x,p.y,patch)))continue;
        const heights=pts.map(p=>c.roofY(p.x,p.y)+.06);
        if(Math.max(...heights)>c.envCapY)continue;
        quad(pts.map((p,i)=>[p,heights[i],i===1||i===2?pw:0,i>=2?pd:0]),{x:0,y:1,z:0},solarBlue,12,pw,pd);
        c.zones.push({x:ox,z:oz,r:rad});
        if(++placed===2)return;
      }
    }
  }

  function dormerParts(c){
    if(c.shapeName==='flat'||c.shapeName==='skillion'||c.width<7.2||c.pitch<.2||c.random(677)>(c.survey?.34:.46))return;
    const cheekKind=c.kind===4?11:c.kind===5?0:6;
    const walls=[...(c.front?[c.front]:[]),...c.edges.filter(e=>e!==c.front).sort((a,b)=>b.length-a.length)]
      .filter(e=>e&&c.points.every(q=>dot(q,e.out)-dot(e.p,e.out)<.12));
    let built=0;
    for(const edge of walls){
      const uFrac=c.random(681),uCenter=edge.length*(.44+uFrac*.12);
      const two=edge.length>10.5&&uFrac<.55,positions=two?[uCenter-edge.length*.17,uCenter+edge.length*.17]:[uCenter];
      for(const u0 of positions){
        const dw=2.1+c.random(680)*.7,frontIn=.85+c.random(678)*.4,frontWallH=1.06+(dw-2.1)*.25;
        const vFront=-frontIn,vRoofFront=vFront+.16,uL=u0-dw/2,uR=u0+dw/2;
        const at=(u,v)=>({x:edge.p.x+edge.along.x*u+edge.out.x*v,y:edge.p.y+edge.along.y*u+edge.out.y*v});
        const frontCenter=at(u0,vFront),host=c.patches.find(({patch})=>insidePoly(frontCenter.x,frontCenter.y,patch));
        if(!host)continue;
        const {plane,patch}=host,H=(u,v)=>c.eave+.16+c.pitch*plane.dist(at(u,v));
        const H00=H(u0,vFront),cu=H(u0+1,vFront)-H00,cv=H(u0,vFront-1)-H00;
        if(cv<.22)continue;
        const hL=H(uL,vFront),hR=H(uR,vFront),Hf=Math.max(hL,hR),zEave=Hf+frontWallH,gableH=dw*.23,zRidge=zEave+gableH;
        const dRidge=(zRidge-H00)/cv,vBackR=vFront-dRidge;
        const vBL=vFront-(zEave-H00-cu*(uL-u0))/cv,vBR=vFront-(zEave-H00-cu*(uR-u0))/cv;
        if(dRidge<1.8||dRidge>5.5||vFront-vBL<.8||vFront-vBR<.8||zRidge>(c.survey?c.y+c.survey.ridge-.03:c.roofPeakY+.2))continue;
        const zoneC=at(u0,(vFront+vBackR)*.5),zoneR=Math.hypot(dw*.5,dRidge*.5)+.2;
        if(!zoneFree(c.zones,zoneC.x,zoneC.y,zoneR))continue;
        const pL=at(uL,vFront),pR=at(uR,vFront),rBL=at(uL,vBL),rBR=at(uR,vBR),rBC=at(u0,vBackR);
        const overL=at(uL,vRoofFront),overR=at(uR,vRoofFront),overC=at(u0,vRoofFront);
        if(![overL,overR,overC,rBL,rBR,rBC].every(p=>insidePoly(p.x,p.y,patch))||![pL,pR].every(p=>insidePoly(p.x,p.y,c.points)))continue;
        const hint={x:edge.out.x,y:0,z:edge.out.y},base=Math.max(c.bottom+.02,Math.min(hL,hR)-.06);
        quad([[pL,base,0,0],[pR,base,dw,0],[pR,zEave,dw,zEave-base],[pL,zEave,0,zEave-base]],hint,c.wall,cheekKind);
        const winW=dw*.64,winH=(zEave-Hf)*.64,winBottom=Hf+(zEave-Hf)*.17,wOff=vFront+.025;
        const wL=at(u0-winW*.5,wOff),wR=at(u0+winW*.5,wOff);
        quad([[wL,winBottom,0,0],[wR,winBottom,winW,0],[wR,winBottom+winH,winW,winH],[wL,winBottom+winH,0,winH]],
          hint,c.joinery>=3?darkFrame:c.trim,14,winW,winH,c.joinery===1?1:0);
        quad([[pL,zEave,0,0],[pR,zEave,dw,0],[at(u0,vFront),zRidge,dw*.5,gableH]],hint,c.gable,6);
        const slopeU=dw*.5,depthL=vRoofFront-vBL,depthR=vRoofFront-vBR;
        quad([[overL,zEave,0,0],[overC,zRidge,0,slopeU],[rBC,zRidge,dRidge+.16,slopeU],[rBL,zEave,depthL,0]],
          {x:0,y:1,z:0},c.roof,c.roofKind);
        quad([[overC,zRidge,0,slopeU],[overR,zEave,0,0],[rBR,zEave,depthR,0],[rBC,zRidge,dRidge+.16,slopeU]],
          {x:0,y:1,z:0},c.roof,c.roofKind);
        const blBase=at(uL,vFront),brBase=at(uR,vFront);
        quad([[blBase,H(uL,vFront)-.03,0,0],[pL,zEave,0,zEave-H(uL,vFront)],[rBL,zEave,(vFront-vBL)*1,H(uL,vBL)]],
          {x:-edge.along.x,y:0,z:-edge.along.y},c.wall,cheekKind);
        quad([[rBR,zEave,0,zEave-H(uR,vBR)],[pR,zEave,0,0],[brBase,H(uR,vFront)-.03,(vFront-vBR)*.5,0]],
          {x:edge.along.x,y:0,z:edge.along.y},c.wall,cheekKind);
        quad([[overL,zEave-.09,0,0],[overC,zRidge-.09,slopeU,0],[overC,zRidge,slopeU,.09],[overL,zEave,0,.09]],hint,c.trim);
        quad([[overC,zRidge-.09,0,0],[overR,zEave-.09,slopeU,0],[overR,zEave,slopeU,.09],[overC,zRidge,0,.09]],hint,c.trim);
        c.zones.push({x:zoneC.x,z:zoneC.y,r:zoneR});
        if(++built>=2)return;
      }
      if(built)break;
    }
  }

  function bayWindowPart(c){
    const fi=c.frontInfo;
    if(!fi||!fi.outside||(c.kind!==3&&c.kind!==4)||c.random(684)>(c.kind===3?.32:.22))return;
    const start=Math.floor(c.random(685)*fi.bays),mStyle=c.random(687);
    const pattern=mStyle<.4?0:mStyle<.75?1:2,frameTint=c.joinery>=3?darkFrame:c.trim;
    for(let k=0;k<fi.bays;k++){
      const slot=(start+k)%fi.bays;
      if(slot===fi.entry||slot===fi.garage)continue;
      const uC=(slot+.5)*fi.bay,bw=Math.min(fi.bay*.78,3.3),hw=bw*.5,fw=bw*.68,pd=.78+c.random(686)*.2;
      if(uC-hw<.35||uC+hw>fi.span-.35||fi.bay<2.35)continue;
      const at=(u,v)=>({x:fi.edge.p.x+fi.edge.along.x*u+fi.edge.out.x*v,y:fi.edge.p.y+fi.edge.along.y*u+fi.edge.out.y*v});
      const level=c.floor,baseY=Math.max(c.bottom+.02,level-.36),sillY=level+.68,topY=Math.min(c.eave-.12,level+2.42),glassTop=topY-.12;
      if(glassTop-sillY<1.05||!c.room(fi.edge,uC,bw+.24,pd+.22,level))continue;
      const A=at(uC-hw,-.03),B=at(uC+hw,-.03),C=at(uC+fw*.5,pd),D=at(uC-fw*.5,pd),gh=glassTop-sillY;
      const faces=[
        [D,C,fi.edge.out,2],[A,D,{x:-fi.edge.along.x,y:-fi.edge.along.y},-1],[C,B,fi.edge.along,-1],
      ];
      for(const [p,q,dir,pat] of faces){
        const len=Math.hypot(q.x-p.x,q.y-p.y),hint={x:dir.x,y:0,z:dir.y};
        quad([[p,baseY,0,0],[q,baseY,len,0],[q,sillY,len,sillY-baseY],[p,sillY,0,sillY-baseY]],hint,c.wall,c.kind===4?11:6);
        quad([[p,sillY,0,0],[q,sillY,len,0],[q,glassTop,len,gh],[p,glassTop,0,gh]],hint,frameTint,14,len,gh,pat<0?-1:pat);
      }
      const rA=at(uC-hw-.07,-.04),rB=at(uC+hw+.07,-.04),rC=at(uC+fw*.5+.07,pd+.08),rD=at(uC-fw*.5-.07,pd+.08);
      quad([[rA,topY+.1,0,0],[rB,topY+.1,bw+.14,0],[rC,topY,bw+.14,pd+.12],[rD,topY,0,pd+.12]],{x:0,y:1,z:0},c.roof,c.roofKind);
      quad([[rD,topY-.08,0,0],[rC,topY-.08,fw+.14,0],[rC,topY,fw+.14,.08],[rD,topY,0,.08]],{x:fi.edge.out.x,y:0,z:fi.edge.out.y},c.trim);
      return;
    }
  }

  function carportPart(c){
    if((c.survey&&!c.survey.drive)||c.random(688)>(c.survey?.15:.16))return;
    const offset=Math.floor(c.random(689)*c.edges.length);
    for(let attempt=0;attempt<Math.min(5,c.edges.length);attempt++){
      const edge=c.edges[(offset+attempt)%c.edges.length];
      if(!edge||edge.length<4.2||!c.points.every(q=>dot(q,edge.out)-dot(edge.p,edge.out)<.12))continue;
      const width=2.7+c.random(691)*.35,depth=4.2+c.random(690)*.6,uC=edge.length*(.36+c.random(689)*.28);
      if(uC-width*.5<.25||uC+width*.5>edge.length-.25)continue;
      if(edge===c.front&&c.frontInfo&&c.frontInfo.entry>=0&&Math.abs(uC-(c.frontInfo.entry+.5)*c.frontInfo.bay)<width*.5+1.3)continue;
      const at=(u,v)=>({x:edge.p.x+edge.along.x*u+edge.out.x*v,y:edge.p.y+edge.along.y*u+edge.out.y*v});
      const g0=c.ground(at(uC,0)),gc=c.ground(at(uC,depth*.5));
      if(Math.abs(g0-gc)>.8)continue;
      const baseG=Math.min(g0,gc),low=baseG+2.24,high=Math.min(c.eave-.05,low+.28);
      if(high-low<.18||!c.room(edge,uC,width+.3,depth+.3,baseG))continue;
      const uL=uC-width*.5,uR=uC+width*.5;
      const a=at(uL,-.03),b=at(uR,-.03),d=at(uR,depth),e=at(uL,depth);
      quad([[a,high,0,0],[b,high,width,0],[d,low,width,depth],[e,low,0,depth]],{x:0,y:1,z:0},c.roof,c.roofKind===2?2:1);
      quad([[e,low-.13,0,0],[d,low-.13,width,0],[d,low,width,.13],[e,low,0,.13]],{x:edge.out.x,y:0,z:edge.out.y},c.trim);
      quad([[a,high-.12,0,0],[e,low-.12,depth,0],[e,low,depth,.12],[a,high,0,.12]],{x:-edge.along.x,y:0,z:-edge.along.y},c.trim);
      quad([[d,low-.12,0,0],[b,high-.12,depth,0],[b,high,depth,.12],[d,low,0,.12]],{x:edge.along.x,y:0,z:edge.along.y},c.trim);
      for(const [u,v,top] of [[uL+.2,.24,high],[uR-.2,.24,high],[uL+.2,depth-.24,low],[uR-.2,depth-.24,low]]){
        const p=at(u,v),py=Math.max(c.bottom+.02,c.ground(p)-.2);
        if(top-py>.4)boxParts(p,edge.along,edge.out,.072,.072,py,top-.04,c.trim);
      }
      return;
    }
  }

  function houseExtras(c){
    chimneyParts(c);
    dormerParts(c);
    bayWindowPart(c);
    carportPart(c);
    solarParts(c);
  }

  function add({x,z,points,area,h,y,bottom,road,room,sample,land,survey,clear,ground}){
    // Map packs have lost most building tags. Exclude utility sheds, large
    // spans, non-residential land and multi-storey commercial blocks.
    const residential=land===13;
    if(!survey&&(area<(residential?42:47)||area>(residential?485:335)||h>7.5||(h>0&&h<2.5)||[0,11,12,14,15,16].includes(land)))return false;
    const edges=houseEdges(points);
    if(edges.some(e=>e.length<.02))return false;
    const random=s=>hash(Math.round(x),Math.round(z),s);
    const shapeRoll=random(627);
    const fallbackShape=shapeRoll<.42?'gabled':shapeRoll<.83?'hipped':shapeRoll<.90?'gambrel':shapeRoll<.96?'skillion':'flat';
    const shapeName=survey?.shape||fallbackShape,hip=shapeName==='hipped';
    const roofSpec=survey||(shapeName==='gabled'||shapeName==='hipped'?null:{shape:shapeName});
    const {planes,width,length,pitch:fixedPitch}=roofPlanes(edges,hip,roofSpec);
    const wings=residential||area<.8*width*length&&area<=335&&h<=6.4;
    if(!survey&&(width<4.6||width>(wings?22:18.5)||length>(wings?29:26)||length>width*3.5||area<width*length*.46))return false;
    const convex=edges.every(({p,out})=>points.every(q=>dot(q,out)-dot(p,out)<1e-6));
    const pieces=convex?[points]:T.ShapeUtils.triangulateShape(points,[]).map(([a,b,c])=>[points[a],points[c],points[b]]);
    if(!pieces.length)return false;
    cx=x-x0;cz=z-z0;
    const floors=survey?.levels||(h?(h>=5.6?2:1):(random(628)<.26?2:1));
    const style=random(629),material=survey?.wall;
    const kind=material?(/brick|stone|masonry/.test(material)?4:/metal|vertical/.test(material)?5:3):
      style<(survey?.slope ? .75 : .63)?3:style<.89?4:5;
    const tiled=survey?.roof?/tile|clay|slate|concrete/.test(survey.roof):kind!==5&&random(630)<(kind===4?.32:.11);
    const roofKind=tiled?(random(661)<.28?10:2):(kind===5?1:random(661)<.3?9:1);
    const baseJoinery=({casement:0,sash:1,picture:2,aluminium:3})[survey?.joinery]??
      (kind===5?3:kind===4?2:Math.floor(random(644)*3));
    const joinery=random(662)<.34?4+Math.floor(random(663)*3):baseJoinery;
    wall.set(survey?.wallColour??pick(kind===3?paint:kind===4?brick:timber,random(631)));
    if(survey?.wallColour==null)wall.multiplyScalar(.9+random(632)*.13);
    roof.set(survey?.colour??pick(tiled?tile:steel,random(633)));
    const tint=survey?null:sample();
    if(tint)roof.lerp(colour.setRGB(tint[0],tint[1],tint[2],T.SRGBColorSpace),.72);
    gable.copy(kind===4?trim:wall).multiplyScalar(.88);
    const floor=y+(kind===3?.26:.15);
    // Both measured elevations share a ground datum. Include the fascia in
    // the measured envelope, including on a flat roof.
    const eave=survey?y+survey.eave-.16:floor+((kind===3?2.66:2.58)+random(634)*.24)*floors;
    const storey=(eave-floor)/floors;
    // The maximum of the clipped roof need not lie on the centreline of
    // the enclosing rectangle (e.g. a U plan). Scale the actual faces and
    // the matching gables by the same rise, once, from eaves to ridge.
    const patches=[];
    let runMax=0;
    for(const plane of planes)for(const piece of pieces){
      const patch=clippedFace(piece,plane,planes);
      if(!patch.length)continue;
      patches.push({plane,patch});
      if(survey)for(const p of patch)runMax=Math.max(runMax,plane.dist(p));
    }
    const pitch=fixedPitch??(survey?(runMax>1e-6?(survey.ridge-survey.eave)/runMax:0):
      shapeName==='flat'?0:Math.min(.33+.18*random(635)+(tiled?.055:0),5.5/width));
    let front=null,best=0;
    for(const edge of edges){
      if(!road||edge.length<2.3)continue;
      const facing=dot(road,edge.out);
      if(facing<.46)continue;
      const outside=points.every(a=>dot(a,edge.out)-dot(edge.p,edge.out)<.35);
      const score=facing*Math.min(9,edge.length)*(outside?1.32:1);
      if(score>best){best=score;front=edge}
    }
    let frontInfo=null;
    const record=survey?{id:survey.id,start:pos.length/3,base:y,bottom,storey}:null;
    for(const edge of edges){
      const {p,q,length:span,along,out}=edge;
      const bays=Math.max(1,Math.round(span/([3.28,2.68,3.92,3.65,3.15,4.15,3.55][joinery]||3.28)));
      const bay=span/bays;
      const at=u=>({x:p.x+along.x*u,y:p.y+along.y*u});
      const preferred=Math.round((bays-1)*(.34+.32*random(637)));
      let entry=edge===front?preferred:-1,garage=-1,entryFloor=0,porchDepth=0;
      const drive=survey?.drive;
      if(edge===front&&bay>2.87&&bays>=2){
        if(drive){
          const approach={x:drive[0]-p.x,y:drive[1]-p.y};
          const slot=Math.floor(dot(approach,along)/bay);
          if(slot>=0&&slot<bays&&Math.abs(dot(approach,out))<6&&
              Math.abs(ground(at((slot+.5)*bay))-floor)<.42)garage=slot;
        }else if(!survey&&kind!==3&&bays>=3&&random(636)<.7)garage=0;
        if(entry===garage)entry=garage>0?garage-1:garage+1;
      }
      const base=(bottom-floor)/storey;
      const outside=points.every(a=>dot(a,out)-dot(p,out)<.12);
      let stairs=null;
      if(survey&&edge===front){
        entry=-1;
        let bestCost=Infinity;
        for(let i=0;i<bays;i++){
          if(i===garage||bay<1.42)continue;
          const center=(i+.5)*bay;
          const threshold=[-.63,0,.63].map(u=>ground(at(center+u)));
          for(let f=0;f<floors;f++){
            const level=floor+f*storey,drop=level-Math.min(...threshold);
            if(Math.max(...threshold)>level+.06||drop>1.85||eave-level<2.02)continue;
            const cost=Math.abs(i-preferred)*.54+drop+f*.2;
            if(cost>=bestCost)continue;
            const size=Math.min(bay-.16,2.6),depth=survey.porch==='verandah'?1.54:
              survey.porch==='canopy'||kind===5?.76:1.12;
            let lip=0;
            if(outside&&eave-level>2.28){
              if(room(edge,center,size,depth,level))lip=depth;
              else if(room(edge,center,1.65,.65,level))lip=.65;
            }
            const stair=depth=>landing(edge,center,level,Math.max(0,depth-.09),ground,clear);
            let steps=stair(lip>.85?lip:0);
            if(!steps&&lip>.85){lip=0;steps=stair(0)}
            if(!steps&&drop>.23)continue;
            bestCost=cost;entry=i;entryFloor=f;porchDepth=lip;stairs=steps;
          }
        }
      }
      if(edge===front)frontInfo={edge,span,bays,bay,entry,garage,outside};
      // Joinery styles share the existing attribute. Pack in integer bits
      // above the door/garage pair, including the no-door sentinel.
      const code=(entry+entryFloor*16+1)*32+garage+1+joinery*2048;
      // Split a sloping retaining wall into bays. Hide each buried opening
      // as a whole, while keeping the storey heights and roof horizontal.
      const parts=survey&&(survey.slope||floor-bottom>1.35)?bays:1;
      for(let j=0;j<parts;j++){
        const u=span*j/parts,v=span*(j+1)/parts;
        const a=at(u),b=at(v);
        const level=parts>1?Math.max(ground(a),ground(b),ground(at((u+v)*.5))):y;
        face([[a,bottom,u,base],[b,bottom,v,base],[b,eave,v,floors],[a,eave,u,floors]],
          wall,kind,bay,floors,code,(level-floor)/storey);
      }
      const overhang=survey&&span>1&&room(edge,span*.5,span,.32,null) ? .32 : 0;
      for(const plane of planes){
        const part=roofEdge(p,q,plane,planes);
        if(!part)continue;
        const [a,b]=part,ya=pitch*plane.dist(a),yb=pitch*plane.dist(b);
        if(Math.max(ya,yb)>.001)face([[a,eave,dot(a,along),0],[b,eave,dot(b,along),0],
          [b,eave+yb,dot(b,along),yb],[a,eave+ya,dot(a,along),ya]],gable,6);
        let u=a,v=b;
        if(overhang){
          indices=details;
          u={x:a.x+out.x*overhang,y:a.y+out.y*overhang};
          v={x:b.x+out.x*overhang,y:b.y+out.y*overhang};
          const first=pos.length/3;
          face([[a,eave+ya+.16],[u,eave+ya+.16],[v,eave+yb+.16],[b,eave+yb+.16]],roof);
          face([[a,eave+ya],[b,eave+yb],[v,eave+yb],[u,eave+ya]],trim);
          // Join the wall to the roof when omitting the overhang. The
          // inner edge of the two quads already contains all four vertices.
          caps.push(first+4,first+5,first+3,first+4,first+3,first);
        }
        upright(u,v,eave+ya,eave+yb,eave+ya+.16,eave+yb+.16,kind===5?shadow:trim);
        indices=shell;
      }
      if(edge!==front||!road||entry<0)continue;
      const level=floor+entryFloor*storey,center=bay*(entry+.5);
      if(record){
        record.front=front.out;
        record.entry=[x+at(center).x,level,z+at(center).y];
        record.steps=!!stairs;
      }
      if(stairs){
        indices=details;
        stairs();
        indices=shell;
      }
      if(!outside)continue;
      indices=details;
      const wide=garage<0&&kind===3&&span>=6&&(survey?.porch?survey.porch==='verandah':random(638)<.57);
      const depth=survey?porchDepth:wide?1.65:kind===5?.76:1.12;
      const size=depth===.65?1.65:Math.min(bay-.16,2.6);
      if(eave-level>2.28&&depth){
        if(wide&&depth>.85&&room(edge,span*.5,span-.44,depth,level))
          porch(edge,span*.5,span-.44,depth,level,eave,ground,true);
        else if(room(edge,center,size,depth,level))porch(edge,center,size,depth,level,eave,ground,false);
      }
      if(survey&&!survey.rear&&survey.setback>4.3&&(survey.garden||random(639)<.79))
        garden(edge,bay*(entry+.5),survey,random,ground,clear,level);
      indices=shell;
    }
    const roofPeakY=Math.max(eave+.16,...patches.flatMap(({plane,patch})=>patch.map(p=>eave+.16+pitch*plane.dist(p))));
    indices=details;
    houseExtras({y,z,bottom,floor,eave,pitch,points,edges,width,planes,patches,roof,wall,gable,trim,kind,joinery,roofKind,zones:[],
      shapeName,survey,random,ground,room,front,frontInfo,roofPeakY,envCapY:survey?y+survey.ridge-.02:roofPeakY+.45,
      roofY:(px,pz)=>eave+.16+pitch*Math.min(...planes.map(pl=>pl.dist({x:px,y:pz})))});
    indices=shell;
    if(record)record.roofStart=pos.length/3;
    for(const {plane,patch} of patches){
      const {n}=plane;
      face(patch.map(p=>{
        const run=plane.dist(p);
        return [p,eave+.16+pitch*run,p.x*n.y-p.y*n.x,run];
      }),roof,roofKind);
    }
    if(record){
      record.end=pos.length/3;
      if(survey.drive){
        indices=details;
        driveway(survey.drive,ground,clear);
        indices=shell;
      }
      record.limit=pos.length/3;
      measured.push(record);
    }
    return true;
  }

  function geometry(){
    if(!pos.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    // Fixed-point facade dimensions leave the integer opening code exact.
    // Flat shading uses derivatives, so there is no normal buffer to upload.
    g.setAttribute('house',new T.Int16BufferAttribute(surface,4));
    g.setAttribute('plinth',new T.Int16BufferAttribute(plinth,1));
    g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
    g.setIndex(details.concat(shell,caps));
    g.userData.nearCount=details.length+shell.length;
    g.userData.farStart=details.length;
    g.setDrawRange(0,g.userData.nearCount);
    g.userData.houses=measured;
    return g;
  }
  return {add,geometry};
}

// A pair of overlapping ranges keeps one draw call and a shared, complete
// building shell at all distances. Hysteresis prevents flicker on the edge.
export function nzHouseDetail(mesh,size){
  const g=mesh.geometry,{nearCount,farStart}=g.userData;
  if(!farStart)return;
  let near=true;
  function update(camera){
    const dx=Math.max(0,Math.abs(camera.position.x-mesh.position.x-size*.5)-size*.5);
    const dz=Math.max(0,Math.abs(camera.position.z-mesh.position.z-size*.5)-size*.5);
    const visible=camera.isOrthographicCamera||dx*dx+dz*dz<(near?205:174)**2;
    if(visible===near)return;
    near=visible;
    if(near)g.setDrawRange(0,nearCount);
    else g.setDrawRange(farStart,g.index.count-farStart);
  }
  mesh.onBeforeRender=(renderer,scene,camera)=>update(camera);
  mesh.onBeforeShadow=(renderer,object,camera)=>update(camera);
}
