// A DEM can contain a pre-construction hillside, a tree or the bottom
// of a cutting. These estimates are only for unsurveyed NZ road sections.
// Positions are in metres. Keep the mapped layer and the original road
// relief above the finished earthworks (levels) independent of the fit.
const limit=[.095,.14,.16,.18,.20,.22,.22];
const trigger=[.105,.17,.175,.24,.29,.32,.32];

function usable(r){
  return trigger[r.rank]!=null&&r.structure===0&&(!(r.fixedProfile||r.datum)||r.surveyed)&&!r.scenic&&
    !r.openApproach&&!r.passage&&!r.roundabout;
}

// At 8 m a narrow channel can be smeared across several stations and
// stay below the normal grade trigger. Look for opposite flanks between
// two nearly level approaches. A sustained climb never qualifies.
const FLANK=.13, SHORT=42;
function shortDefect(d,h,i){
  const sign=Math.sign(h[i+1]-h[i]);
  if(!sign||d[i+1]-d[i]<.1||Math.abs(h[i+1]-h[i])<FLANK*(d[i+1]-d[i]))return;
  if(i&&Math.abs(h[i]-h[i-1])>.065*(d[i]-d[i-1]))return;
  let peak=h[i+1];
  for(let j=i+2;j<h.length&&d[j]-d[i]<=SHORT;j++){
    if(sign*(h[j]-peak)>0)peak=h[j];
    const run=d[j]-d[j-1];
    if(run<.1||sign*(h[j-1]-h[j])<FLANK*run)continue;
    if(j+1<h.length&&Math.abs(h[j+1]-h[j])>.065*(d[j+1]-d[j]))continue;
    if(Math.abs(h[j]-h[i])>.045*(d[j]-d[i]))continue;
    if(Math.min(sign*(peak-h[i]),sign*(peak-h[j]))>=1.4)return j;
  }
}

// Bare earth continues down into a gully even where the pavement spans
// it. A grade cap alone spreads the dip along both banks. Find two stable
// shoulders around a short, steep-sided cut before fitting the approach.
// Each input span already ends at a survey control or a fixed junction.
function supportGullies(d,h,maxGrade){
  let profile=h;
  for(let i=0;i+2<h.length;i++){
    const end=shortDefect(d,h,i);
    if(end!=null){
      if(profile===h)profile=h.slice();
      // Include the shallow tail of the overview filter. Only expand to
      // a local crest on either bank, never through another control.
      const sign=Math.sign(h[i+1]-h[i]);
      let left=i,right=end;
      while(left>0&&d[i]-d[left-1]<=12&&sign*(h[left]-h[left-1])>0)left--;
      while(right+1<h.length&&d[right+1]-d[end]<=12&&sign*(h[right]-h[right+1])>0)right++;
      if(Math.abs(h[left]-h[right])>.06*(d[right]-d[left])){left=i;right=end}
      for(let p=left+1;p<right;p++)profile[p]=h[left]+(h[right]-h[left])*(d[p]-d[left])/(d[right]-d[left]);
      i=end-1;
      continue;
    }
    const run=d[i+1]-d[i];
    if(run<.1||h[i]-h[i+1]<.38*run)continue;
    let low=h[i+1];
    for(let j=i+2;j<h.length&&d[j]-d[i]<=70;j++){
      low=Math.min(low,h[j]);
      const rise=d[j]-d[j-1],span=d[j]-d[i];
      if(rise<.1||h[j]-h[j-1]<.38*rise||Math.min(h[i],h[j])-low<2)continue;
      if(j+1<h.length&&h[j+1]-h[j]>.18*(d[j+1]-d[j]))continue;
      if(Math.abs(h[j]-h[i])>maxGrade*span)continue;
      if(profile===h)profile=h.slice();
      for(let p=i+1;p<j;p++){
        const t=(d[p]-d[i])/span;
        profile[p]=Math.max(h[p],h[i]+(h[j]-h[i])*t);
      }
      i=j-1;
      break;
    }
  }
  return profile;
}

// The minimum and maximum grade-limited envelopes meet on good sections.
// An isolated spike should not tilt the whole road, so reject single
// outliers first. Fixed endpoints take precedence over the envelopes.
export function gradeProfile(d,h,maxGrade){
  const last=d.length-1,run=d[last];
  if(!last||run<.1)return h;
  const grade=Math.max(maxGrade,Math.abs(h[last]-h[0])/run);
  h=supportGullies(d,h,maxGrade);
  const low=h.slice(),high=h.slice();
  for(let i=1;i<last;i++){
    const left=i-1,right=i+1;
    const a=h[left],b=h[right];
    if((h[i]-a)*(h[i]-b)>0&&Math.abs(h[i]-a)>grade*(d[i]-d[left])&&
       Math.abs(h[i]-b)>grade*(d[right]-d[i])){
      low[i]=high[i]=a+(b-a)*(d[i]-d[left])/(d[right]-d[left]||1);
    }
  }
  for(const dir of [1,-1]){
    for(let i=dir===1?1:last-1;i>=0&&i<=last;i+=dir){
      const m=grade*Math.abs(d[i]-d[i-dir]);
      low[i]=Math.min(low[i],low[i-dir]+m);
      high[i]=Math.max(high[i],high[i-dir]-m);
    }
  }
  const y=h.slice();
  for(let i=1;i<last;i++){
    const a=grade*d[i],b=grade*(run-d[i]);
    const min=Math.max(h[0]-a,h[last]-b),max=Math.min(h[0]+a,h[last]+b);
    y[i]=Math.max(min,Math.min(max,(low[i]+high[i])*.5));
  }
  // Average only around displaced stations. Linear interpolation of
  // neighbours on an irregular grid preserves the grade bound.
  for(let pass=0;pass<5;pass++){
    const prev=y.slice();
    for(let i=1;i<last;i++){
      const a=d[i]-d[i-1],b=d[i+1]-d[i];
      if(!a||!b||Math.abs(h[i]-prev[i])<.001&&Math.abs(h[i-1]-prev[i-1])<.001&&
         Math.abs(h[i+1]-prev[i+1])<.001)continue;
      y[i]=.5*(prev[i]+(b*prev[i-1]+a*prev[i+1])/(a+b));
    }
  }
  return y;
}

export function fitNzRoadGrades(P,owners,roads,joins,nearby,levels){
  const done=new Set();
  const at=i=>roads[owners[i]];
  const measured=i=>at(i).surveyed?.[i-at(i)._start];
  const height=i=>P[i*4+1];
  const distance=i=>P[i*4+3];
  const end=(r,i)=>i===r._start||i===r._end;
  const rim=i=>at(i).rimHeights?.[i-at(i)._start];
  // City profiles fade toward a coarse DEM at their outer boundary. Where
  // native measurements now continue the same road, restore that support
  // along connected surveyed stations. Do not cross into unrelated roads.
  const reach=new Map(),queue=[];
  function support(i,d){
    if(d>=320||d>=(reach.get(i)??Infinity)||!Number.isFinite(rim(i)))return;
    reach.set(i,d);
    queue.push(i);
  }
  for(const [i,group] of joins){
    if(!measured(i))continue;
    for(const j of group)if(Math.abs(height(i)-rim(j))<.03)support(j,0);
  }
  for(let n=0;n<queue.length;n++){
    const i=queue[n],r=at(i),d=reach.get(i);
    for(const j of joins.get(i)||[])support(j,d);
    if(i>r._start)support(i-1,d+distance(i)-distance(i-1));
    if(i<r._end)support(i+1,d+distance(i+1)-distance(i));
  }
  for(const [i,d] of reach){
    const group=joins.get(i);
    if(group?.some(j=>!Number.isFinite(rim(j))&&Math.abs(height(j)-rim(i))>.03))continue;
    const f=Math.min(1,(320-d)/200);
    const change=(rim(i)-height(i))*f*f*(3-2*f);
    P[4*i+1]+=change;
    if(levels&&at(i).structure)levels[i]+=Math.round(change*100);
    if(f===1&&at(i).surveyed)at(i).surveyed[i-at(i)._start]=1;
  }
  for(const r of roads)if(r.rimHeights)r.rimHeights=null;
  // Where a surveyed mainline shares a node with an estimated ramp,
  // tie the ramp to the measured pavement before limiting its grade.
  // Separate layers can coincide in plan but never share this node.
  for(const [i,group] of joins){
    if(i!==group[0])continue;
    const control=group.find(measured);
    if(control==null||group.some(j=>measured(j)&&Math.abs(height(j)-height(control))>.03))continue;
    for(const j of group){
      const r=at(j);
      if(!usable(r)||measured(j)||!end(r,j))continue;
      const delta=height(control)-height(j);
      if(Math.abs(delta)<.001||Math.abs(delta)>2)continue;
      const dir=j===r._start?1:-1;
      let last=j;
      do{last+=dir}
      while(!end(r,last)&&!joins.has(last)&&!measured(last)&&Math.abs(distance(last)-distance(j))<45);
      const span=Math.abs(distance(last)-distance(j));
      if(span<.1)continue;
      for(let k=j;k!==last;k+=dir)P[4*k+1]+=delta*(1-Math.abs(distance(k)-distance(j))/span);
      r.estimatedGrade=true;
    }
  }
  const sides=new Map();
  // A minor side street at an interior point need not force an abrupt
  // kink. Only use it if there is room to taper before its next junction.
  function sideStreet(i){
    const group=joins.get(i);
    if(group?.length!==2||end(at(i),i)||at(i).rank>2)return false;
    const j=group[0]===i?group[1]:group[0],s=at(j);
    if(s.rank<4||s.structure||s.fixedProfile||s.datum||s.roundabout||s.passage||
       !end(s,j)||Math.abs(height(i)-height(j))>.03)return false;
    const dir=j===s._start?1:-1;
    let k=j;
    do{k+=dir}
    while(!end(s,k)&&!joins.has(k)&&Math.abs(distance(k)-distance(j))<50);
    const span=Math.abs(distance(k)-distance(j));
    if(span<35)return false;
    sides.set(i,{j,k,dir,span});
    return true;
  }
  // A bridge limits the height below it, a tunnel limits the depth above
  // it. Test the interpolated crossing, not the (often noisy) DEM on
  // either side. The importer's 6.3 m separation includes the deck slab.
  const candidates=[];
  function visitCrossings(i,j,includeSurface,visit){
    const a=i*4,b=j*4,dx=P[b]-P[a],dz=P[b+2]-P[a+2];
    nearby(Math.min(i,j),candidates);
    for(const k of candidates){
      const other=at(k);
      if((!includeSurface&&!other.structure)||other===at(i)||k===other._end)continue;
      const c=4*k,ex=P[c+4]-P[c],ez=P[c+6]-P[c+2],det=dx*ez-dz*ex;
      if(Math.abs(det)<.0001)continue;
      const x=P[c]-P[a],z=P[c+2]-P[a+2],u=(x*ez-z*ex)/det,v=(x*dz-z*dx)/det;
      if(u<0||u>1||v<0||v>1)continue;
      if(u<1e-6&&joins.get(i)?.some(n=>at(n)===other)||
         u>1-1e-6&&joins.get(j)?.some(n=>at(n)===other))continue;
      visit(u,k,v);
    }
  }
  function crossings(i,j,index,out){
    visitCrossings(i,j,false,(u,k,v)=>{
      const other=at(k),ground=height(i)*(1-u)+height(j)*u,deck=height(k)*(1-v)+height(k+1)*v;
      if(at(i).structure===1&&deck<ground)return;
      const sign=Math.sign(other.structure);
      out.push({index,u,sign,cap:Math.max(sign*ground,sign*deck-6.3)});
    });
  }
  // A bare-earth grid can sample a riverbed or the road under a bridge.
  // Where the dip reaches an abutment, follow only its directly connected
  // surface approaches. Stop at the next junction or a survey control.
  function abutment(i,grade,extend){
    const y=height(i),arms=[],group=joins.get(i);
    const fixed={y,cap:y,arms:[]};
    if(!group||group.length<2||!end(at(i),i)||at(i).blendedDeck)return fixed;
    const used=new Set();
    const approach=j=>{
      const r=at(j);
      // A grade-separated roundabout can include its own bridge span.
      return end(r,j)&&!r.structure&&!r.fixedProfile&&!r.datum&&!r.surveyed&&!r.scenic&&
        !r.openApproach&&!r.passage&&(!r.roundabout||extend&&at(i).roundabout)&&r._start!==r._end;
    };
    let floor=y,cap=Infinity;
    for(const j of group){
      if(j===i)continue;
      if(!approach(j)||Math.abs(height(j)-y)>.001)return fixed;
      const path=[{i:j,d:0}];
      let k=j,d=0,support=y;
      for(;;){
        const r=at(k),dir=k===r._start?1:-1;
        if(used.has(r))return fixed;
        used.add(r);
        do{
          k+=dir;
          d+=Math.abs(distance(k)-distance(k-dir));
          support=Math.max(support,height(k)-grade*d);
          path.push({i:k,d});
        }while(!end(r,k)&&!joins.has(k)&&d<24);
        // A way split may be only a few metres from the deck. Continue
        // through a simple same-class join, preserving both endpoint copies.
        const links=joins.get(k);
        if(!extend||d>=24||!end(r,k)||links?.length!==2)break;
        const next=links[0]===k?links[1]:links[0];
        if(!approach(next)||!!at(next).roundabout!==!!r.roundabout||at(next).rank!==r.rank||Math.abs(height(next)-height(k))>.001)break;
        k=next;
        path.push({i:k,d});
      }
      // The sag must continue onto the bank. A normal uphill street
      // behind an otherwise sound abutment is not a reason to lift it.
      if(support-y>.4)floor=Math.max(floor,support);
      cap=Math.min(cap,height(k)+grade*d);
      arms.push(path);
    }
    cap=Math.max(y,cap);
    return {y:Math.min(cap,floor),cap,arms};
  }
  function fitSpan(first,last,deck,extend=false){
    const run=distance(last)-distance(first);
    if(run<.25||last-first<2)return;
    const threshold=deck.rank===0?.105:.17,grade=deck.rank===0?.095:.14;
    let steep=false;
    for(let i=first;i<last;i++){
      if(Math.abs(height(i+1)-height(i))>threshold*(distance(i+1)-distance(i))+.001){
        steep=true;
        break;
      }
    }
    if(!steep)return;
    const left=abutment(first,grade,extend),right=abutment(last,grade,extend);
    // Existing high deck stations also constrain the approaches. Do not
    // extrapolate a peak higher than both supports into neighbouring roads.
    const top=Math.max(left.y,right.y);
    if(extend)for(let i=first+1;i<last;i++){
      const h=Math.min(top,height(i));
      left.y=Math.min(left.cap,Math.max(left.y,h-grade*(distance(i)-distance(first))));
      right.y=Math.min(right.cap,Math.max(right.y,h-grade*(distance(last)-distance(i))));
    }
    // Do not exaggerate a difference that the two banks cannot absorb.
    function balance(a,b,i){
      const rise=grade*run;
      const target=Math.min(a.y,b.cap+rise);
      return Math.min(a.cap,Math.max(height(i),target,b.y-rise));
    }
    left.y=balance(left,right,first);
    right.y=balance(right,left,last);
    const proposed=new Map();
    function raise(i,y){
      if(y>(proposed.get(i)??height(i))+.0001)proposed.set(i,y);
    }
    for(const {y,arms} of [left,right])for(const path of arms){
      const start=path[0].i;
      if(y<=height(start)+.001)continue;
      // Work in cumulative approach distance across either way direction.
      let floor=height(path.at(-1).i);
      for(let n=path.length-2;n>0;n--){
        const {i,d}=path[n];
        floor=Math.max(height(i),floor-grade*(path[n+1].d-d));
        raise(i,Math.max(y-grade*d,Math.min(y+grade*d,floor)));
      }
      raise(start,y);
    }
    for(let i=first;i<=last;i++){
      const t=(distance(i)-distance(first))/run;
      raise(i,left.y*(1-t)+right.y*t);
    }
    // Preserve high deck stations but soften their transition into a
    // lifted span. Stay within the grade reachable from both supports.
    const fitted=i=>proposed.get(i)??height(i);
    for(const dir of [1,-1]){
      for(let i=dir>0?first+1:last-1;i>first&&i<last;i+=dir){
        const d=distance(i)-distance(first);
        const cap=Math.min(left.y+grade*d,right.y+grade*(run-d));
        const next=fitted(i-dir)-grade*Math.abs(distance(i)-distance(i-dir));
        raise(i,Math.min(next,cap));
      }
    }
    applyDeckFit(proposed);
    // Only trace beyond a way split if the immediate supports still
    // leave a steep span. Preserve already plausible bridge profiles.
    if(!extend)fitSpan(first,last,deck,true);
  }
  function applyDeckFit(proposed){
    const fitted=i=>proposed.get(i)??height(i);
    // Check the interpolated crossing before applying any part of the fit.
    // Raising a deck is safe for traffic below, but there may be another
    // bridge above this deck or above one of the connecting ramps.
    if(nearby){
      const segments=new Set(),bounds=[];
      for(const i of proposed.keys()){
        if(i>at(i)._start)segments.add(i-1);
        if(i<at(i)._end)segments.add(i);
      }
      for(const i of segments){
        bounds.length=0;
        crossings(i,i+1,i,bounds);
        if(bounds.some(({sign,u,cap})=>sign>0&&fitted(i)*(1-u)+fitted(i+1)*u>cap+1e-5))return;
      }
    }
    for(const [i,y] of proposed){
      const delta=y-height(i);
      P[4*i+1]=y;
      if(levels)levels[i]=Math.min(32767,levels[i]+Math.round(delta*100));
      at(i).estimatedGrade=true;
    }
  }
  // A way boundary over a river is not an abutment. If every connected
  // deck rises away from the same sag, support the shared node from the
  // first real control on each arm. Never jump to an adjacent carriageway.
  function bridgeJoint(group){
    const start=height(group[0]),arms=[];
    let support=Infinity,steep=false;
    for(const i of group){
      const r=at(i);
      if(!end(r,i)||r.structure!==1||r.datum||r.fixedProfile||r.surveyed||r.openApproach||
         Math.abs(height(i)-start)>.001)return;
      const dir=i===r._start?1:-1,threshold=r.rank===0?.105:.17;
      let k=i;
      do{
        if(Math.abs(height(k+dir)-height(k))>threshold*Math.abs(distance(k+dir)-distance(k))+.001)steep=true;
        k+=dir;
      }while(!end(r,k)&&!joins.has(k));
      const run=Math.abs(distance(k)-distance(i));
      if(run<.25||height(k)<=start+.4||group.includes(k))return;
      support=Math.min(support,height(k));
      arms.push({i,k,dir,run});
    }
    if(!steep)return;
    const proposed=new Map();
    for(const {i,k,dir,run} of arms){
      for(let j=i;j!==k;j+=dir){
        const t=Math.abs(distance(j)-distance(i))/run;
        const y=support*(1-t)+height(k)*t;
        if(y>height(j)+.0001)proposed.set(j,y);
      }
    }
    applyDeckFit(proposed);
  }
  for(const [i,group] of joins){
    if(i===group[0]&&group.length>1&&at(i).structure===1)bridgeJoint(group);
  }
  for(const r of roads){
    if(r.structure!==1||r.surveyed||r.openApproach||(r.fixedProfile||r.datum)&&!r.blendedDeck)continue;
    let start=r._start;
    for(let i=start+1;i<=r._end;i++)if(i===r._end||joins.has(i)){
      fitSpan(start,i,r);
      start=i;
    }
  }
  // Only a true degree-two node can extend the same road through another
  // way. Never join parallel carriageways or coincident overpasses by XY.
  function next(i){
    const group=joins.get(i),r=at(i);
    if(group?.length!==2||!end(r,i))return;
    const j=group[0]===i?group[1]:group[0],s=at(j);
    if(s!==r&&usable(s)&&s.rank===r.rank&&end(s,j)&&!measured(j)&&Math.abs(height(i)-height(j))<.03)return j;
  }
  function walk(i,dir,seen){
    const path=[];
    for(;;){
      if(seen.has(i))break;
      seen.add(i);
      path.push([i]);
      if(measured(i))break;
      if((joins.has(i)||end(at(i),i))&&!sideStreet(i)){
        const j=next(i);
        if(j==null||seen.has(j))break;
        path.at(-1).push(j);
        seen.add(j);
        i=j;dir=i===at(i)._start?1:-1;
      }
      i+=dir;
    }
    return path;
  }
  for(const r of roads){
    if(!usable(r))continue;
    for(let i=r._start+1;i<=r._end;i++){
      const span=distance(i)-distance(i-1);
      const delta=height(i)-height(i-1);
      if(Math.abs(delta)<=trigger[r.rank]*span+.01){
        if(span<.1||Math.abs(delta)<FLANK*span)continue;
        let reversal=false;
        for(let j=i+1;j<=r._end&&distance(j)-distance(i-1)<=SHORT;j++){
          const run=distance(j)-distance(j-1);
          if(run>=.1&&-Math.sign(delta)*(height(j)-height(j-1))>=FLANK*run){reversal=true;break}
        }
        if(!reversal)continue;
      }
      if(done.has(i)||measured(i)&&measured(i-1))continue;
      const seen=new Set();
      const path=walk(i-1,-1,seen).reverse().concat(walk(i,1,seen));
      if(path.length<3)continue;
      const d=[],h=[];
      let run=0;
      for(let k=0;k<path.length;k++){
        if(k){
          const a=path[k-1][0],b=path[k][0];
          run+=Math.hypot(P[a*4]-P[b*4],P[a*4+2]-P[b*4+2]);
        }
        d.push(run);h.push(height(path[k][0]));
        if(k&&k<path.length-1)for(const j of path[k])done.add(j);
      }
      const maxGrade=limit[r.rank],y=gradeProfile(d,h,maxGrade);
      const pins=new Set([0,path.length-1]);
      const constraints=[];
      for(let k=1;nearby&&k<path.length;k++){
        const a=path[k-1].find(i=>path[k].some(j=>at(i)===at(j)));
        if(a==null)continue;
        const b=path[k].find(j=>at(j)===at(a));
        crossings(a,b,k,constraints);
      }
      const sidePins=[];
      for(let k=1;k<path.length-1;k++){
        const side=sides.get(path[k][0]);
        if(!side)continue;
        // Retain the original junction unless it makes either pinned
        // approach too steep. Cap the shift at 3% of the taper length.
        const delta=Math.min(1.5,.03*side.span);
        const left=sidePins.at(-1)??0,right=path.length-1;
        const lo=Math.max(h[left]-maxGrade*(d[k]-d[left]),h[right]-maxGrade*(d[right]-d[k]));
        const hi=Math.min(h[left]+maxGrade*(d[k]-d[left]),h[right]+maxGrade*(d[right]-d[k]));
        const shift=Math.max(-delta,Math.min(delta,(lo<=hi?Math.max(lo,Math.min(hi,h[k])):y[k])-h[k]));
        pins.add(k);
        sidePins.push(k);
        h[k]+=shift;
      }
      function refit(){
        let first=0;
        for(const last of [...pins].sort((a,b)=>a-b)){
          if(!last)continue;
          const fitted=gradeProfile(d.slice(first,last+1).map(n=>n-d[first]),h.slice(first,last+1),maxGrade);
          for(let k=first;k<=last;k++)y[k]=fitted[k-first];
          first=last;
        }
      }
      if(pins.size>2)refit();
      for(const {index:k,u,sign,cap} of constraints){
        const excess=sign*((1-u)*y[k-1]+u*y[k])-cap;
        if(excess<=1e-6)continue;
        const weight=(pins.has(k-1)?0:1-u)+(pins.has(k)?0:u);
        if(weight<=1e-6)continue;
        // Preserve the proposed slope if both points can move. At a
        // surveyed endpoint only the free station takes the correction.
        for(const j of [k-1,k])if(!pins.has(j)){
          h[j]=y[j]-sign*excess/weight;
          pins.add(j);
        }
        refit();
      }
      // Closely spaced crossings can impose incompatible constraints.
      // Leave that stretch alone in preference to losing headroom.
      if(constraints.some(({index:k,u,sign,cap})=>sign*((1-u)*y[k-1]+u*y[k])>cap+1e-5))continue;
      for(const k of sidePins){
        const {j,k:finish,dir,span}=sides.get(path[k][0]),change=y[k]-height(j);
        if(Math.abs(change)<.0001)continue;
        for(let q=j;q!==finish;q+=dir)P[4*q+1]+=change*(1-Math.abs(distance(q)-distance(j))/span);
        at(j).estimatedGrade=true;
      }
      for(let k=1;k<path.length-1;k++)for(const j of path[k]){
        if(Math.abs(height(j)-y[k])<.0001)continue;
        P[j*4+1]=y[k];
        at(j).estimatedGrade=true;
      }
    }
  }
  // A short exit can fork off a surveyed motorway just before both cross
  // the same stream. The generic bridge lift on the unmeasured lane then
  // puts a second deck several metres above the adjacent measured deck,
  // starting while the two lanes still overlap. Follow the actual fork and
  // both pairs of abutments. Do not infer a connection from proximity.
  function pairedExit(ramp){
    if(ramp.rank!==0||ramp.oneway!==1||!usable(ramp)||ramp.surveyed||ramp.datum||
       ramp._start===ramp._end||distance(ramp._end)>110)return;
    const group=joins.get(ramp._start);
    if(group?.length!==3)return;
    const control=group.find(i=>at(i).datum&&at(i).oneway===1&&at(i).rank===0&&
      at(i)._start===i&&at(i).structure===0&&at(i).w>ramp.w*1.5);
    if(control==null||Math.abs(height(control)-height(ramp._start))>.03)return;
    const onward=r=>{
      const links=joins.get(r._end);
      if(links?.length!==2)return;
      const s=at(links[0]===r._end?links[1]:links[0]);
      if(s!==r&&s.oneway===1&&s.rank===0&&links.includes(s._start))return s;
    };
    const deck=onward(ramp),main=onward(at(control));
    if(deck?.structure!==1||deck.fixedProfile||deck.datum||deck.surveyed||deck.openApproach||
       main?.structure!==1||!main.datum||deck._start===deck._end)return;
    const tail=onward(deck);
    if(!tail||!usable(tail)||tail.surveyed||tail.datum||tail._start===tail._end)return;
    const run=distance(deck._end),span=distance(main._end);
    if(run<6||run>120||Math.abs(span-run)>Math.min(10,run*.2))return;
    for(const [i,j] of [[deck._start,main._start],[deck._end,main._end]]){
      const dx=P[4*i]-P[4*j],dz=P[4*i+2]-P[4*j+2],gap=height(i)-height(j);
      if(Math.hypot(dx,dz)>(deck.w+main.w)*.5+4||gap<2||gap>5.5||
         Math.abs(levels[i]-480)>30)return;
    }
    const proposed=new Map();
    function line(a,b,y,z){
      const length=distance(b)-distance(a);
      if(length<.1||Math.abs(z-y)>length*.095)return false;
      for(let k=a;k<=b;k++){
        if(k>a&&k<b&&joins.has(k))return false;
        const h=y+(z-y)*(distance(k)-distance(a))/length;
        if(Math.abs(h-height(k))>5.5)return false;
        proposed.set(k,h);
      }
      return true;
    }
    let stop=tail._start;
    while(stop<tail._end&&distance(stop)<80){
      stop++;
      if(joins.has(stop))break;
    }
    const y=height(main._start),z=height(main._end);
    if(!line(ramp._start,ramp._end,height(control),y)||!line(deck._start,deck._end,y,z)||
       !line(tail._start,stop,z,height(stop)))return;
    // Match the adjacent deck unless doing so would cut into the
    // underpass. Include the 1.3 m slab in the required separation.
    let lift=0;
    for(const i of proposed.keys()){
      if(i===stop||i===at(i)._end)continue;
      visitCrossings(i,i+1,true,(u,k,v)=>{
        if(at(i)!==deck||at(k).structure!==0){lift=Infinity;return}
        const lower=height(k)*(1-v)+height(k+1)*v;
        const upper=proposed.get(i)*(1-u)+proposed.get(i+1)*u;
        lift=Math.max(lift,lower+6.3-upper);
      });
    }
    if(lift>0){
      // Keep the common pavement together near the split. A smoothstep
      // reaches 1.5 times its mean gradient at the steepest point.
      const length=distance(ramp._end),blend=Math.max(18,lift/.06);
      if(lift>1.5||blend>length||!line(deck._start,deck._end,y+lift,z+lift)||
         !line(tail._start,stop,z+lift,height(stop)))return;
      for(let i=ramp._start;i<=ramp._end;i++){
        const f=Math.max(0,1-(length-distance(i))/blend);
        const h=proposed.get(i)+lift*f*f*(3-2*f);
        if(i>ramp._start&&Math.abs(h-proposed.get(i-1))>.095*(distance(i)-distance(i-1)))return;
        proposed.set(i,h);
      }
    }
    for(const [i,h] of proposed){
      levels[i]+=Math.round((h-height(i))*100);
      P[4*i+1]=h;
      at(i).estimatedGrade=true;
    }
  }
  if(nearby&&levels)for(const road of roads)pairedExit(road);
}

// Final pass after junction planes. Work only along actual road edges and
// graph joins. Coincident vertices on unrelated decks never share a node.
export function* reconcileNzGrades(P,owners,roads,joins,levels,due){
  const road=i=>roads[owners[i]],height=i=>P[4*i+1];
  const active=new Set();
  function enqueue(i){
    const r=road(i);
    if(i>r._start)active.add(i-1);
    if(i<r._end)active.add(i);
  }
  function move(i,y,queue=true){
    const delta=y-height(i);
    if(road(i).structure)levels[i]=Math.max(-32768,Math.min(32767,levels[i]+Math.round(delta*100)));
    P[4*i+1]=y;
    if(queue)enqueue(i);
  }
  function set(i,y){
    const group=joins.get(i);
    if(group)for(const j of group)move(j,y);
    else move(i,y);
  }
  for(const [i,group] of joins){
    if(i!==group[0])continue;
    let min=Infinity,max=-Infinity,total=0,weight=0,priority=0;
    for(const j of group){
      const y=height(j),r=road(j),w=r.mappedTunnel?3:r.datum?2:r.structure?1:0;
      min=Math.min(min,y);max=Math.max(max,y);
      if(w>priority){priority=w;total=weight=0}
      if(w===priority){total+=y;weight++}
    }
    if(max-min>.049)set(i,total/weight);
  }
  const run=i=>Math.hypot(P[4*i+4]-P[4*i],P[4*i+6]-P[4*i+2]);
  for(const r of roads){
    if(due?.())yield;
    const trigger=r.rank===0?.2:r.rank<=2?.27:.4;
    for(let i=r._start;i<r._end;i++){
      const rise=Math.abs(height(i+1)-height(i));
      if(rise>.04&&rise>trigger*run(i))active.add(i);
    }
  }
  if(!active.size)return;
  // Propagate both limiting profiles by road distance. Each pass only
  // tightens its bound, including across short ways and closed loops.
  const seeds=[...active],changed=new Set();
  function* envelope(sign){
    const values=new Map();
    const get=i=>values.get(i)??sign*height(i);
    for(const i of seeds)active.add(i);
    let steps=0;
    for(const i of active){
      active.delete(i);
      if(++steps%1024===0&&due?.())yield;
      const r=road(i),a=get(i),b=get(i+1);
      const allowance=(r.mappedTunnel?.115:r.rank===0?.105:r.rank<=2?.17:r.rank<=4?.23:.32)*run(i);
      if(Math.abs(a-b)<=allowance+.0001)continue;
      const low=a<b?i:i+1,target=Math.max(a,b)-allowance;
      for(const j of joins.get(low)||[low]){
        if(get(j)>=target)continue;
        values.set(j,target);changed.add(j);enqueue(j);
      }
    }
    return values;
  }
  const upper=yield* envelope(1),lower=yield* envelope(-1);
  for(const i of changed){
    const y=height(i);
    move(i,((upper.get(i)??y)-(lower.get(i)??-y))*.5,false);
  }
}
