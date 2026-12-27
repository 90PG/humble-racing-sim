// Game-designed features, never survey observations. Reserve a flat margin
// around every deck, junction and trailhead. Keep original station indices.
const noise=n=>{const v=Math.sin(n*74.317)*43758.54;return v-Math.floor(v)};
export function features(t,turns,fade){
  const slots=new Map(),m=t.metres;
  t.features=[];
  if(t.access||t.paved||t.inferred||t.provisional||t.style==='shared')return slots;
  const grade=t.grade??(t.style==='tech'?4:2);
  const jumps=t.dir!=='up'&&((grade>=3&&t.style==='flow')||/jump|freeride/i.test(t.name));
  let next=18;
  for(let i=1;i<t.count-2;i++){
    if(m[i]<next||fade[i]<6)continue;
    let end=i;
    while(jumps&&end<t.count-1&&fade[end+1]>=6&&Math.abs(turns[end])<.065&&
          t.p[3*end+4]-t.p[3*end+1]<.04*(m[end+1]-m[end])&&
          t.p[3*end+4]-t.p[3*end+1]>-.18*(m[end+1]-m[end])&&m[end]-m[i]<55)end++;
    const run=m[end]-m[i];
    if(jumps&&run>=14){
      const n=Math.min(3,Math.floor((run+5)/19));
      for(let l=0;l<n;l++){
        const feature={kind:'jump',start:m[i]+19*l,span:14,height:grade>=4?.88:grade>=3?.68:.46};
        // Do not put a lip on the uphill side of a grade reversal.
        let a=i,b=end;
        while(m[a+1]<=feature.start)a++;
        while(m[b-1]>=feature.start+14)b--;
        if(t.p[3*b+1]>t.p[3*a+1])continue;
        t.features.push(feature);
        for(let k=i;k<end;k++)if(m[k]<feature.start+14&&m[k+1]>feature.start)slots.set(k,feature);
      }
      next=m[i]+19*n+34;continue;
    }
    if(jumps||grade<2||Math.abs(turns[i])>.14||m[i+1]-m[i]<1.1)continue;
    const seed=i+t.index*313,kind=grade>=4&&noise(seed)<.62?'rocks':grade>=3&&noise(seed+1)<.56?'roots':'gravel';
    const f={kind,start:m[i],height:kind==='rocks'?.085+.018*(grade-4):kind==='roots'?.055:.022};
    let k=i;
    while(k<t.count-1&&fade[k+1]>=6&&m[k]-m[i]<(kind==='rocks'?7:3)&&Math.abs(turns[k])<.16){
      slots.set(k++,f);
    }
    if(k>i){f.span=m[k]-m[i];t.features.push(f);next=m[k]+(grade>=4?44:78)+noise(seed+2)*65}
  }
  return slots;
}

// Sample the curved takeoff, rollable tabletop and downslope, or a patch
// of oblique roots / angular stones. Rendering and tyre queries share rows.
export function detail(s,f){
  const {trail:t,i}=s,m=t.metres,span=m[i+1]-m[i],jump=f.kind==='jump';
  const n=Math.max(2,Math.ceil(span/(jump?.22:.09)));
  const rows=new Float64Array(27*(n+1)),tints=new Float32Array(9*(n+1));
  for(let k=0;k<=n;k++){
    const u=k/n,d=m[i]+u*span-f.start;
    for(let j=0;j<=8;j++){
      const a=27*i+3*j,b=k*27+3*j;
      for(let v=0;v<3;v++)rows[b+v]=t.profile[a+v]*(1-u)+t.profile[a+27+v]*u;
      const side=(j-4)/4;
      let h=0;
      if(jump){
        if(d>0&&d<14){
          const v=Math.max(0,(d-7)/7);
          h=d<4?(d/4)**2:d<7?1:1-v*v*(3-2*v);
        }
      }else if(k&&k<n){
        const seed=t.index*613+i*101;
        if(f.kind==='roots'){
          const x=u-.48-side*.19-.065*Math.sin(j*1.45+seed);
          h=Math.exp(-x*x*220)+.48*Math.exp(-((x+.24)**2)*350);
        }else if(f.kind==='rocks'){
          for(let r=0;r<7;r++){
            const x=(u-.16-.68*noise(seed+r))/.19,z=(side+1-2*noise(seed+13+r))/.46;
            h=Math.max(h,(1-Math.max(Math.abs(x),Math.abs(z)))*(.58+.42*noise(seed+26+r)));
          }
        }else h=noise(seed+k*17+j)**3;
      }
      h*=1-Math.abs(side)**6;
      rows[b+1]+=h*f.height;tints[k*9+j]=h;
    }
  }
  s.detail={kind:f.kind,n,rows,tints};
}
