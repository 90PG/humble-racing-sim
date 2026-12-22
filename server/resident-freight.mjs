// Regional freight corridors from Wellington's port and the Hutt industrial area.
// Coordinates use the same projected metres as the road graph.
const corridors = [
  ['containertruck',[165900,-23600],[176370,-29777],26],
  ['containertruck',[176370,-29777],[165900,-23600],39],
  ['milktruck',[176370,-29777],[202213,-40844],51],
  ['stocktruck',[202213,-40844],[176370,-29777],65],
  ['logtruck',[202213,-40844],[165900,-23600],78],
];
export function residentFreightRoutes(graph) {
  const edges=graph.edges, outgoing=new Map();
  for(const e of edges) {
    if(!outgoing.has(e.from)) outgoing.set(e.from,[]);
    outgoing.get(e.from).push(e.id);
  }
  function allowed(e,type) {
    return e.hgv !== false && !e.noHgv && !e.noFreight &&
      !(e.maxWeight && e.maxWeight < (type==='containertruck'?44:36)) &&
      !(e.maxHeight && e.maxHeight < 4.3) && !(e.forbiddenTypes || []).includes(type);
  }
  function terminals([x,z],type) {
    return edges.filter(e=>allowed(e,type) && e.speed>=12 && !e.service)
      .map(e=>[e.id,Math.hypot((e.x+e.endX)/2-x,(e.z+e.endZ)/2-z)])
      .filter(([,d])=>d<750).sort((a,b)=>a[1]-b[1]).slice(0,16);
  }
  function route([type,a,b,phase]) {
    const starts=terminals(a,type), ends=terminals(b,type);
    const targets=new Map(ends);
    if(!starts.length || !ends.length) return null;
    const cost=new Float64Array(edges.length).fill(Infinity);
    const prev=new Int32Array(edges.length).fill(-1);
    // A small binary heap keeps the regional search bounded.
    const heap=[];
    function push(v) {
      let i=heap.length; heap.push(v);
      while(i && heap[(i-1)>>1][0]>v[0]) {heap[i]=heap[(i-1)>>1]; i=(i-1)>>1;}
      heap[i]=v;
    }
    function pop() {
      const first=heap[0], last=heap.pop();
      if(heap.length) {
        let i=0;
        while(i*2+1<heap.length) {
          let j=i*2+1;
          if(j+1<heap.length && heap[j+1][0]<heap[j][0]) j++;
          if(heap[j][0]>=last[0]) break;
          heap[i]=heap[j]; i=j;
        }
        heap[i]=last;
      }
      return first;
    }
    for(const [id,d] of starts) {cost[id]=d+edges[id].length; push([cost[id],id]);}
    let best=Infinity, finish=-1;
    while(heap.length) {
      const [c,id]=pop();
      if(c!==cost[id]) continue;
      if(c>=best) break;
      if(targets.has(id) && c+targets.get(id)<best) {best=c+targets.get(id);finish=id;}
      const e=edges[id];
      for(const next of outgoing.get(e.to)||[]) {
        const n=edges[next];
        if(!allowed(n,type) || n.to===e.from || e.blockedWays?.includes(n.way)) continue;
        // Prefer arterial roads for large vehicles.
        const nc=c+n.length*(n.speed<12?2.5:n.speed<17?1.4:1);
        if(nc<cost[next]) {cost[next]=nc;prev[next]=id;push([nc,next]);}
      }
    }
    if(finish<0) return null;
    const path=[];
    for(let i=finish;i>=0;i=prev[i]) path.push(i);
    path.reverse();
    const distance=path.reduce((sum,id)=>sum+edges[id].length,0);
    const departures=[];
    for(let s=5*3600+phase*60;s<23*3600;s+=90*60) departures.push(s);
    return {type,edges:path,departures,distance};
  }
  return corridors.map(route).filter(Boolean);
}
