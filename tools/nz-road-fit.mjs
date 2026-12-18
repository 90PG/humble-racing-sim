// A cutting can be several metres off the mapped centre on a tight turn.
// Prefer the nearest four-metre strip with plausible road crossfall.
// Use the middle three returns so a ditch at one edge has little leverage.
export function observation(height,x,z,nx,nz){
  const h=i=>height(x+nx*i,z+nz*i);
  const strip=[h(-2),h(-1),h(0),h(1),h(2)];
  let best=Infinity,value;
  function consider(offset){
    const relief=Math.max(...strip)-Math.min(...strip);
    if(!(relief<=.65))return;
    const score=Math.max(0,relief-.35)+.045*Math.abs(offset);
    if(score>=best)return;
    best=score;
    value=(strip[1]+strip[2]+strip[3])/3;
  }
  consider(0);
  if(best>0){
    const initial=strip.slice();
    for(const side of [-1,1]){
      strip.splice(0,5,...initial);
      for(let i=1;i<=12&&.045*i<best;i++){
        if(side<0){strip.pop();strip.unshift(h(-2-i))}
        else{strip.shift();strip.push(h(2+i))}
        consider(side*i);
      }
    }
  }
  return value;
}

// Robust smoothing spline on a 1 m lattice. Penalising second differences
// leaves a constant climb intact. Missing observations have zero weight, so
// the gradients of both approaches carry over a bridge or a short gap.
// W + scale^4 D2' D2 has only two off-diagonals on either side.
export function fit(observations,scale){
  const n=observations.length,penalty=scale**4;
  let y;
  for(let pass=0;pass<5;pass++){
    const a=new Float64Array(n),b=new Float64Array(n),c=new Float64Array(n),rhs=new Float64Array(n);
    for(let i=0;i<n;i++){
      const h=observations[i];
      if(Number.isFinite(h)){
        const w=y?Math.min(1,.10/Math.max(.001,Math.abs(y[i]-h))):1;
        a[i]+=w;rhs[i]=w*h;
      }
      if(i>=2){
        a[i-2]+=penalty;a[i-1]+=4*penalty;a[i]+=penalty;
        b[i-1]-=2*penalty;b[i]-=2*penalty;c[i]+=penalty;
      }
    }
    for(let i=0;i<n;i++){
      if(i+1<n){
        const t=b[i+1]/a[i];
        a[i+1]-=t*b[i+1];rhs[i+1]-=t*rhs[i];
      }
      if(i+2<n){
        const t=c[i+2]/a[i];
        a[i+2]-=t*c[i+2];b[i+2]-=t*b[i+1];rhs[i+2]-=t*rhs[i];
      }
    }
    y=new Float64Array(n+2);
    for(let i=n-1;i>=0;i--)y[i]=(rhs[i]-(b[i+1]||0)*y[i+1]-(c[i+2]||0)*y[i+2])/a[i];
  }
  return d=>{
    const i=Math.min(n-2,Math.floor(d));
    return y[i]+(d-i)*(y[i+1]-y[i]);
  };
}
