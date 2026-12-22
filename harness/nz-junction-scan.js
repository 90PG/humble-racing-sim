'use strict';
// Compare actual contact triangles, including the first strips *outside*
// each trimmed junction. Equal heights at graph nodes are insufficient.
const LIMIT=.05;
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
function triangle(out,a,b,c,shoulder){
  const area=cross(a,b,c);
  if(!Number.isFinite(area+a.y+b.y+c.y))throw Error('non-finite road triangle');
  if(Math.abs(area)<1e-8)return;
  const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x);
  const z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
  const gx=((b.y-a.y)*(c.z-a.z)-(c.y-a.y)*(b.z-a.z))/area;
  const gz=((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/area;
  out.push({x0,x1,z0,z1,gx,gz,a,points:area>0?[a,b,c]:[a,c,b],shoulder});
}
function height(t,p){return t.a.y+(p.x-t.a.x)*t.gx+(p.z-t.a.z)*t.gz}
function overlap(a,b){
  // Clip the two projected triangles. The difference of two planes
  // attains its extrema at vertices of the clipped polygon.
  let poly=a.points;
  for(let i=0;i<3;i++){
    const u=b.points[i],v=b.points[(i+1)%3],out=[];
    let p=poly.at(-1),h=cross(u,v,p);
    for(const q of poly){
      const k=cross(u,v,q);
      if((h<0)!==(k<0)){
        const f=h/(h-k);
        out.push({x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f});
      }
      if(k>=0)out.push(q);
      p=q;h=k;
    }
    if(out.length<3)return;
    poly=out;
  }
  let area=0;
  for(let i=2;i<poly.length;i++)area+=cross(poly[0],poly[i-1],poly[i])*.5;
  if(area<.001)return;
  let jump=0,point;
  for(const p of poly){
    const delta=Math.abs(height(a,p)-height(b,p));
    if(delta>jump){jump=delta;point=p}
  }
  if(jump>LIMIT)return {jump,x:point.x,z:point.z,area};
}

function scanJunctions(t,api,local=()=>true){
  const {cityRoadHeight,cityOuterHalfWidth,cityShoulderDrop}=api;
  const S=t.samples,groups=t.junctionBySample;
  const patches=new Set(),cache=new Map(),issues=[],reported=new Set();
  let nodes=0,arms=0,maxGrade=0;
  function describe(i,patch){
    const rd=t.roads[S[i].road];
    return {index:i,way:rd.id,name:rd.label,owner:patch?.owner};
  }
  function face(i){
    const s=S[i],patch=s.patch,out=[];
    if(patch){
      if(cache.has(patch))return cache.get(patch);
      const center=patch.center;
      for(const g of [patch.asphalt,patch.shoulder]){
        const p=k=>({x:center.x+g[k],y:center.y+g[k+1],z:center.z+g[k+2]});
        for(let k=0;k<g.length;k+=9)triangle(out,p(k),p(k+3),p(k+6),g===patch.shoulder);
      }
      if(!patches.has(patch)){
        let grade=0;
        for(const f of out)if(!f.shoulder)grade=Math.max(grade,Math.hypot(f.gx,f.gz));
        maxGrade=Math.max(maxGrade,grade);
        if(grade>.301)issues.push({type:'steep',grade,x:center.x,z:center.z,a:describe(i,patch)});
        patches.add(patch);
      }
      // The game retains the compact Float32 mesh. Only keep the expanded
      // double-precision triangles for the current batch of comparisons.
      if(cache.size>=512)cache.clear();
      cache.set(patch,out);
    }else{
      const edge=(u,side,extra)=>{
        const w=extra?cityOuterHalfWidth(u,side):u.w/2;
        const x=u.p.x+u.r.x*w*side,z=u.p.z+u.r.z*w*side;
        return {x,z,y:cityRoadHeight(u,x,z)-cityShoulderDrop(w-u.w/2)};
      };
      const end=S[i+1];
      let a=s;
      for(const b of [...a.between?.(end)||[],end]){
        const l=edge(a,-1),r=edge(a,1),u=edge(b,-1),v=edge(b,1);
        triangle(out,l,u,r,false);triangle(out,r,u,v,false);
        const m=edge(a,-1,true),n=edge(b,-1,true),o=edge(a,1,true),p=edge(b,1,true);
        triangle(out,l,m,u,true);triangle(out,m,n,u,true);
        triangle(out,r,v,o,true);triangle(out,o,v,p,true);
        a=b;
      }
    }
    return out;
  }
  function compare(a,b){
    if(a.id===b.id)return;
    const key=Math.min(a.id,b.id)*t.samples.length+Math.max(a.id,b.id);
    if(reported.has(key))return;
    if(a.patch||b.patch)reported.add(key);
    let best=null,verge=null;
    for(const p of a.mesh)for(const q of b.mesh){
      if(p.shoulder&&q.shoulder||p.x1<=q.x0||q.x1<=p.x0||p.z1<=q.z0||q.z1<=p.z0)continue;
      const hit=overlap(p,q);
      if(!hit)continue;
      if(p.shoulder||q.shoulder){
        if(!verge||hit.jump>verge.jump)verge=hit;
      }else if(!best||hit.jump>best.jump)best=hit;
    }
    if(!best&&!verge)return;
    reported.add(key);
    const type=a.patch&&b.patch?'both':a.patch||b.patch?'patch':'strip';
    issues.push({type,verge:!best,...(best||verge),a:describe(a.i,a.patch),b:describe(b.i,b.patch)});
  }
  for(const [k,g] of groups){
    if(k!==g[0]||!g.some(i=>local(t.roads[t.roadOf[i]])))continue;
    const incoming=[];
    for(const at of g){
      const rd=t.roads[t.roadOf[at]];
      if(rd.structure||S[at].deck)continue;
      for(const dir of [-1,1]){
        const arm=[];
        for(let j=at;j+dir>=rd._start&&j+dir<=rd._end;j+=dir){
          if(j!==at&&(groups.has(j)||Math.abs(S[j].length-S[at].length)>40))break;
          const i=Math.min(j,j+dir),s=S[i];
          if(s.deck||S[i+1].deck)break;
          const patch=s.patch,id=patch?.owner??i;
          if(arm.at(-1)?.id===id)continue;
          const part={id,i,patch,mesh:face(i)};
          for(const prev of arm)if(patch||prev.patch)compare(part,prev);
          arm.push(part);
        }
        if(arm.length)incoming.push(arm);
      }
    }
    if(incoming.length<2)continue;
    nodes++;arms+=incoming.length;
    for(let i=1;i<incoming.length;i++)for(let j=0;j<i;j++)
      for(const a of incoming[i])for(const b of incoming[j])compare(a,b);
  }
  let cuts=0,checks=0;
  // Two meshes can meet along an edge without any area of overlap.
  // Probe the cross-section just inside the triangles on each side.
  function seam(i,dir,j,otherDir){
    const s=S[i],q=S[j],a=S[dir<0?i-1:i].patch,b=S[otherDir<0?j-1:j].patch;
    if(a===b&&(a||i===j))return;
    const rd=t.roads[s.road],other=t.roads[q.road];
    if(rd.structure||other.structure||s.deck||q.deck)return;
    cuts++;
    const sign=s.r.x*q.r.x+s.r.z*q.r.z<0?-1:1;
    let peak=0,hit;
    for(const u of [-.9,-.45,0,.45,.9]){
      const half=Math.min(s.w,q.w)*.5,dx=u*half;
      function at(index,dir,patch,d){
        const p=S[index],v=S[index+dir];
        const x=p.p.x+d*p.r.x,z=p.p.z+d*p.r.z;
        if(!patch)return cityRoadHeight(p,x,z);
        const f=.005/Math.max(.1,Math.hypot(p.p.x-v.p.x,p.p.z-v.p.z));
        const offset=d*v.w/p.w;
        return api.cityIntersectionHeight(patch,x+(v.p.x+v.r.x*offset-x)*f,z+(v.p.z+v.r.z*offset-z)*f,-Infinity,Infinity,true);
      }
      const h=at(i,dir,a,dx),y=at(j,otherDir,b,sign*dx);
      const value=Number.isFinite(h+y)?Math.abs(h-y):Infinity;
      checks++;
      if(value>peak){
        peak=value;
        hit={type:Number.isFinite(value)?'cut':'hole',jump:value,h,y,x:s.p.x+s.r.x*dx,z:s.p.z+s.r.z*dx,
          a:describe(i,a),b:describe(j,b)};
      }
    }
    if(peak>LIMIT)issues.push(hit);
  }
  for(const rd of t.roads){
    if(rd.structure||!local(rd))continue;
    let previous;
    for(let i=rd._start;i<rd._end;i++){
      const patch=S[i].patch;
      if(patch===previous)continue;
      if(patch&&!patches.has(patch))face(i);
      if(i>rd._start)seam(i,-1,i,1);
      previous=patch;
    }
    for(const i of [rd._start,rd._end]){
      const g=groups.get(i);
      if(!g||g.length!==2||i!==g[0])continue;
      const j=g[1],other=t.roads[t.roadOf[j]];
      if(j!==other._start&&j!==other._end)continue;
      const s=S[i],v=S[j];
      if(Math.abs(s.t.dot(v.t))<.999999||s.p.distanceToSquared(v.p)>.0001)continue;
      seam(i,i===rd._start?1:-1,j,j===other._start?1:-1);
    }
  }
  const stats={nodes,arms,patches:patches.size,cuts,checks,maxGrade};
  for(const issue of issues){
    const key=issue.type+(issue.verge?'Verge':'');
    stats[key]=(stats[key]||0)+1;
  }
  return {stats,issues};
}
// Rebuild the same locations on every revision. Without an earlier
// report, use each region's default spawn. With one, choose the largest
// pavement discontinuity of each kind away from already tested sites.
function junctionWindows(index,baseline){
  if(!baseline)return index.map(({id,start})=>({id,center:start}));
  const selected=[];
  for(const {id} of index){
    const local=baseline.issues.filter(q=>q.id===id&&!q.verge&&q.jump>0).sort((a,b)=>b.jump-a.jump);
    for(const type of ['patch','both','cut','strip']){
      const site=local.find(q=>q.type===type&&
        !selected.some(({center:[x,z]})=>Math.hypot(q.x-x,q.z-z)<2800));
      if(site)selected.push({id,center:[site.x,site.z]});
    }
  }
  return selected;
}
module.exports={scanJunctions,junctionWindows};
