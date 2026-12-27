// Cut the directed network at the rider and every junction. An outing
// includes the selected section, not just its nearest junction.
function leg(t,a,b){
  const step=Math.sign(b-a);
  let up=0,down=0;
  for(let i=a;i!==b;i+=step){
    const dy=t.p[3*(i+step)+1]-t.p[3*i+1];
    up+=Math.max(0,dy);down+=Math.max(0,-dy);
  }
  const length=Math.abs(t.metres[b]-t.metres[a]);
  const penalty=t.inferred?2:t.paved?1.45:t.dir==='up'?.88:1;
  return {t,a,b,up,down,length,cost:length*penalty+up*4};
}
function path(graph,from,to){
  const cost=new Map([[from,0]]),via=new Map(),queue=new Set([from]);
  while(queue.size){
    let u,best=Infinity;
    for(const v of queue)if(cost.get(v)<best){u=v;best=cost.get(v)}
    if(u===to){
      const legs=[];
      while(u!==from){const e=via.get(u);legs.unshift(e);u=e.from}
      return legs;
    }
    queue.delete(u);
    for(const edge of graph.get(u)||[]){
      const value=best+edge.cost;
      if(value>=(cost.get(edge.to)??Infinity))continue;
      cost.set(edge.to,value);via.set(edge.to,edge);queue.add(edge.to);
    }
  }
  return null;
}
export function mtbRoute(trails,hit,id){
  if(!hit)return null;
  const target=trails.find(t=>t.id===id);
  if(!target)return null;
  const graph=new Map(),cuts=new Map();
  const station=hit.s.i+Math.round(hit.t);
  for(const t of trails){
    const nodes=new Map(t.pins);
    for(const i of [0,t.count-1,...(t===hit.trail?[station]:[])])
      if(!nodes.has(i))nodes.set(i,t.id+'/'+i);
    cuts.set(t,nodes);
    const order=[...nodes.keys()].sort((a,b)=>a-b);
    function edge(a,b){
      const from=nodes.get(a),to=nodes.get(b);
      if(!graph.has(from))graph.set(from,[]);
      graph.get(from).push({...leg(t,a,b),from,to});
    }
    for(let i=1;i<order.length;i++){
      const a=order[i-1],b=order[i];
      edge(a,b);
      if(t.dir==='both'||t.dir==='unknown')edge(b,a);
    }
  }
  const home=cuts.get(hit.trail).get(station),ends=cuts.get(target);
  const options=[];
  for(const reverse of [false,true]){
    if(reverse&&!['unknown','both'].includes(target.dir))continue;
    const a=reverse?target.count-1:0,b=reverse?0:target.count-1;
    const begin=hit.trail===target&&station!==b?station:a;
    const approach=path(graph,home,ends.get(begin));
    if(!approach)continue;
    const back=path(graph,ends.get(b),home);
    const legs=[...approach,leg(target,begin,b),...(back||[])];
    const score=legs.reduce((s,l)=>s+l.cost,0)+(back?0:1e7);
    options.push({legs,loop:!!back,score});
  }
  const best=options.sort((a,b)=>a.score-b.score)[0];
  if(!best)return null;
  const points=[];
  let length=0,up=0,down=0;
  for(const l of best.legs){
    const {t,a,b}=l;
    for(let i=a;;i+=Math.sign(b-a)){
      if(i!==a||!points.length)points.push({x:t.p[3*i],z:t.p[3*i+2],name:t.name,
        m:length+Math.abs(t.metres[i]-t.metres[a]),climb:l.up>l.down});
      if(i===b)break;
    }
    length+=l.length;up+=l.up;down+=l.down;
  }
  return {points,legs:best.legs,length,up,down,loop:best.loop,index:0};
}

// Bound progress by distance along the route so the return leg of an
// out-and-back cannot be mistaken for its outbound leg.
export function advanceRide(ride,x,z){
  const {points,index}=ride;
  let best=Infinity,at=index;
  for(let i=index;i<points.length&&points[i].m-points[index].m<65;i++){
    const d=Math.hypot(points[i].x-x,points[i].z-z);
    if(d<best){best=d;at=i}
  }
  if(best>12)return {off:true};
  ride.index=at;
  const p=points[at],remaining=ride.length-p.m;
  let next=at+1;
  while(next<points.length&&points[next].name===p.name)next++;
  return {remaining,done:remaining<3,climb:p.climb,next:points[next]?.name,distance:points[next]?.m-p.m};
}
