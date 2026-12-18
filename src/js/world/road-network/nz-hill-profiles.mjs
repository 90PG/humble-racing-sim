// Rows store the two original endpoints, structure, length (cm), then
// uniformly spaced heights (mm). The Wellington overlay uses denser,
// sub-metre geometry. Match the complete way and normalise its distance.
export function profileDirection(p,r,P){
  const a=4*r._start,b=4*r._end,d=P[b+3];
  if(p[4]!==r.structure||!d||Math.abs(p[5]*.01-d)>Math.max(1,d*.005))return;
  const near=(i,k)=>Math.hypot(P[i]-p[k],P[i+2]-p[k+1])<1;
  if(near(a,0)&&near(b,2))return 1;
  if(near(a,2)&&near(b,0))return -1;
}

// Cubic interpolation keeps grade continuous between survey controls.
export function profileHeight(p,u){
  const n=p.length-7,v=Math.max(0,Math.min(n,u*n));
  const i=Math.min(n-1,Math.floor(v)),f=v-i,k=6+i;
  const a=p[k],b=p[k+1],delta=b-a;
  const m=i?(b-p[k-1])*.5:delta,q=i+1<n?(p[k+2]-a)*.5:delta;
  return (a+f*(m+f*(3*delta-2*m-q+f*(m+q-2*delta))))*.001;
}

export function applyHillProfiles(profiles,P,levels,roadOf,roads,joins){
  const controls=new Set();
  for(const r of roads){
    const p=profiles[r.id];
    if(!p)continue;
    const direction=profileDirection(p,r,P);
    if(!direction)continue;
    r.hillProfile=r.fixedProfile=r.datum=true;
    controls.add(r);
    const length=P[r._end*4+3];
    for(let i=r._start;i<=r._end;i++){
      const j=4*i,u=P[j+3]/length;
      const y=profileHeight(p,direction>0?u:1-u);
      levels[i]=r.structure?Math.max(-32768,Math.min(32767,levels[i]+Math.round((y-P[j+1])*100))):0;
      P[j+1]=y;
    }
  }
  if(!controls.size)return;

  // Tie the other arms to the pavement at the actual graph node. In an
  // offline window the correction may need to continue through a short
  // connector. Follow only surface streets and stop at the next control.
  const corrections=new Map(),seen=new Set();
  for(const r of controls)for(const i of r.anchors){
    const group=joins.get(i);
    if(!group||seen.has(group))continue;
    seen.add(group);
    const root=group.find(j=>!controls.has(roads[roadOf[j]]));
    if(root==null)continue;
    const delta=P[i*4+1]-P[root*4+1],reach=Math.max(25,Math.min(300,Math.abs(delta)*18));
    const distance=new Map(),queue=[];
    function visit(j,d){
      const road=roads[roadOf[j]];
      if(controls.has(road)||road.structure||road.passage||d>=reach||d>=(distance.get(j)??Infinity))return;
      if(d&&joins.get(j)?.some(k=>controls.has(roads[roadOf[k]])||roads[roadOf[k]].structure))return;
      distance.set(j,d);
      queue.push(j);
    }
    for(const j of group)visit(j,0);
    for(let n=0;n<queue.length;n++){
      const j=queue[n],side=roads[roadOf[j]],d=distance.get(j),s=P[j*4+3];
      if(j>side._start)visit(j-1,d+s-P[j*4-1]);
      if(j<side._end)visit(j+1,d+P[j*4+7]-s);
      for(const k of joins.get(j)||[])visit(k,d);
    }
    for(const [j,d] of distance){
      if(!d){
        corrections.set(j,{target:P[i*4+1]});
        continue;
      }
      const c=corrections.get(j)??{sum:0,weight:1};
      if(c.target!=null)continue;
      const t=d/reach,w=1/(t*t*(3-2*t))-1;
      c.sum+=w*delta;c.weight+=w;
      corrections.set(j,c);
    }
  }
  for(const [j,c] of corrections)P[j*4+1]=c.target??P[j*4+1]+c.sum/c.weight;
}
