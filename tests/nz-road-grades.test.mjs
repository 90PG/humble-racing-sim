import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeProfile,fitNzRoadGrades,reconcileNzGrades} from '../src/js/world/road-network/nz-road-grades.mjs';

test('Whangara Road crosses the same drain at every road rank, on either DEM',()=>{
  // Both surveys include the bare channel at x=480464, z=-331520.
  for(const [step,raw] of [
    [20/3,[6.06,6.14,6.03,4.97,4.15,5.10,6.21,6.26,6.28]],
    [2.5,[6.30,6.35,6.37,5.70,2.80,2,3.13,6.03,6.47,6.46]]
  ]){
    const d=raw.map((_,i)=>i*step);
    for(let rank=0;rank<=6;rank++){
      const fit=(h,attrs={})=>{
        const p=Float64Array.from(d.flatMap((x,i)=>[x,h[i],0,x]));
        const road={rank,structure:0,_start:0,_end:h.length-1,...attrs};
        fitNzRoadGrades(p,new Uint32Array(h.length),[road],new Map());
        return h.map((_,i)=>p[4*i+1]);
      };
      const y=fit(raw);
      assert.ok(Math.min(...y)>6&&Math.max(...y)<6.6);
      assert.deepEqual(fit(raw,{datum:true}),raw);
      assert.deepEqual(fit(raw,{structure:-1}),raw);
      const climb=d.map(x=>x*.135);
      assert.deepEqual(fit(climb),climb);
    }
  }
});

test('grade limits follow station distance, reject isolated outliers and preserve the endpoints',()=>{
  const d=[0,4,8,11,14,20,35,50,56,65,72,90,110];
  const h=d.map(x=>x*.03);
  assert.deepEqual(gradeProfile(d,h,.09),h);
  for(const sign of [-1,1]){
    const peaks=h.slice();
    peaks[2]+=sign*20;peaks[6]-=sign*18;peaks[7]-=sign*8;
    const y=gradeProfile(d,peaks,.09);
    assert.equal(y[0],h[0]);assert.equal(y.at(-1),h.at(-1));
    for(let i=1;i<d.length;i++)
      assert.ok(Math.abs(y[i]-y[i-1])<=.09*(d[i]-d[i-1])+1e-6);
  }
});

test('only unsurveyed approaches can move, including a reversed continuation at a real node',()=>{
  const roads=[
    {_start:0,_end:2,rank:0,structure:0},
    {_start:3,_end:5,rank:0,structure:0},
    {_start:6,_end:8,rank:0,structure:1},
    {_start:9,_end:11,rank:0,structure:0,datum:true},
    {_start:12,_end:16,rank:0,structure:0,datum:true,fixedProfile:true,surveyed:[1,1,1,0,0]}
  ];
  const P=new Float64Array(17*4),owners=[];
  const original=[0,.2,5,1.2,.8,5,20,26,21,26,12,11,0,2,0,8,0];
  for(const [ri,r] of roads.entries())for(let i=r._start;i<=r._end;i++){
    const d=10*(i-r._start);
    P.set([ri===1?40-d:d,original[i],0,d],i*4);
    owners[i]=ri;
  }
  const joins=new Map([[2,[2,5]],[5,[2,5]]]);
  fitNzRoadGrades(P,owners,roads,joins);
  const y=original.map((_,i)=>P[i*4+1]);
  assert.equal(y[2],y[5]);
  assert.ok(y[2]<2&&y[15]<1);
  assert.deepEqual(y.slice(6,15),original.slice(6,15));
  assert.equal(roads[2].estimatedGrade,undefined);
  assert.equal(roads[3].estimatedGrade,undefined);
  assert.equal(roads[4].estimatedGrade,true);
});

test('a continuing measurement restores the tapered survey of its connected deck only',()=>{
  const roads=[{_start:0,_end:1,rank:0,structure:0,datum:true,surveyed:[1,1]},
    {_start:2,_end:4,rank:0,structure:1,datum:true,rimHeights:[10,11,12]},
    {_start:5,_end:6,rank:0,structure:1,datum:true,rimHeights:[10,11]}];
  const P=new Float64Array(28),owners=[0,0,1,1,1,2,2];
  [9,10,20,18,16,19,19].forEach((y,i)=>P.set([0,y,0,i*20],4*i));
  const levels=new Int16Array(7).fill(800);
  fitNzRoadGrades(P,owners,roads,new Map([[1,[1,2]],[2,[1,2]]]),null,levels);
  assert.deepEqual(Array.from(P.filter((_,i)=>i%4===1)),[9,10,10,11,12,19,19]);
  assert.equal(levels[2],-200);
});

test('a surveyed freeway end ties in an estimated slip road without disturbing another level',()=>{
  const roads=[{_start:0,_end:1,structure:0,datum:true,rank:0,surveyed:[1,1]},
    {_start:2,_end:7,structure:0,rank:0},{_start:8,_end:9,structure:1,rank:0}];
  const P=new Float64Array(40),owners=[0,0,1,1,1,1,1,1,2,2];
  for(let i=0;i<10;i++)P.set([10*(i-2),i<2?19:i<8?19.25:26,0,10*i],i*4);
  P[4]=P[32]=P[8];
  fitNzRoadGrades(P,owners,roads,new Map([[1,[1,2]],[2,[1,2]]]));
  assert.equal(P[5],19);assert.equal(P[9],19);
  assert.equal(P[29],19.25);assert.equal(P[33],26);
});

test('an interpolated crossing keeps headroom and can soften both sides of a noisy cut',()=>{
  for(const sign of [1,-1]){
    const P=new Float64Array(11*4),owners=[];
    const roads=[{_start:0,_end:8,rank:0,structure:0},{_start:9,_end:10,rank:2,structure:sign}];
    for(let i=0;i<9;i++){
      P.set([i*10,i===4?-sign*3:0,0,i*10],4*i);
      owners.push(0);
    }
    // Between stations 3 and 4 the original separation is 7.3 m,
    // but flattening to the neighbouring road would leave just 5.8 m.
    P.set([35,sign*5,-10,0,35,sign*6.6,10,20],36);
    owners.push(1,1);
    const deck=P.slice(36);
    fitNzRoadGrades(P,owners,roads,new Map(),(_,out)=>{out.length=0;out.push(9)});
    assert.deepEqual(P.slice(36),deck);
    const gap=5.8-sign*(P[13]+P[17])*.5;
    assert.ok(Math.abs(gap-6.3)<1e-6);
    for(let i=1;i<9;i++)assert.ok(Math.abs(P[i*4+1]-P[i*4-3])<=.95001);
  }
});

test('shared bridge endpoints stay fixed and a minor branch tapers to its next fixed point',()=>{
  const P=new Float64Array(14*4),owners=[];
  const roads=[{_start:0,_end:5,rank:0,structure:0},{_start:6,_end:11,rank:5,structure:0},
    {_start:12,_end:13,rank:1,structure:1}];
  for(let i=0;i<6;i++){
    P.set([i*10,i===1?2:0,0,i*10],4*i);
    P.set([10,2,i*10,i*10],4*(6+i));
    owners[i]=0;owners[i+6]=1;
  }
  P.set([0,0,0,0,0,2,-10,10],48);
  owners.push(2,2);
  const joins=new Map([[0,[0,12]],[12,[0,12]],[1,[1,6]],[6,[1,6]]]);
  fitNzRoadGrades(P,owners,roads,joins,(_,out)=>{out.length=0;out.push(12)});
  assert.equal(P[1],P[49]);assert.equal(P[49],0);
  assert.equal(P[5],P[25]);assert.equal(P[5],.95);
  assert.ok(P[29]>P[25]&&P[29]<P[45]);
  assert.equal(P[45],2);
});

function deckTrack(ways,groups=[]){
  const owners=[],roads=[],values=[],levels=[];
  for(const [index,{points,...road}] of ways.entries()){
    const start=owners.length;
    let run=0;
    for(const [i,[x,y,z=0,level=0]] of points.entries()){
      if(i)run+=Math.hypot(x-points[i-1][0],z-(points[i-1][2]??0));
      values.push(x,y,z,run);
      levels.push(level);
      owners.push(index);
    }
    roads.push({structure:1,rank:1,...road,_start:start,_end:owners.length-1});
  }
  const joins=new Map();
  for(const group of groups)for(const i of group)joins.set(i,group);
  const P=Float64Array.from(values),cm=Int16Array.from(levels);
  const nearby=(_,out)=>{
    out.length=0;
    for(let k=0;k<owners.length;k++)out.push(k);
  };
  fitNzRoadGrades(P,owners,roads,joins,nearby,cm);
  return {y:owners.map((_,i)=>P[4*i+1]),roads,cm};
}

test('an estimated bridge crosses a riverbed between supports at its actual station distances',()=>{
  const points=[[0,40],[4,24,0,400],[11,2,0,650],[25,41]];
  const {y,cm,roads}=deckTrack([{points}]);
  assert.deepEqual(y.map(v=>+v.toFixed(4)),[40,40.16,40.44,41]);
  assert.deepEqual([...cm],[0,2016,4494,0]);
  assert.equal(roads[0].estimatedGrade,true);
  for(const condition of [{datum:true},{fixedProfile:true},{surveyed:[0,1,0,0]},
    {structure:-1},{openApproach:true}]){
    assert.deepEqual(deckTrack([{points,...condition}]).y,[40,24,2,41]);
  }
  assert.deepEqual(deckTrack([{points,blendedDeck:true,fixedProfile:true}]).y,y);
  assert.deepEqual(deckTrack([{points:[[0,0],[10,-.3],[20,0]]}]).y,[0,-.3,0]);
});

test('a dip extending into a reversed approach keeps both ends of the junction together',()=>{
  const bridge={points:[[0,15],[7,2],[14,20]]};
  const bank={structure:0,points:[[-25,20],[-14,20],[-7,18],[0,15]]};
  const {y}=deckTrack([bridge,bank],[[0,6]]);
  assert.ok(y[0]>18&&y[0]===y[6]);
  assert.equal(y[3],20);
  for(const [a,b] of [[0,1],[1,2],[4,5],[5,6]])assert.ok(Math.abs(y[a]-y[b])<=7*.14+1e-6);
  for(const flag of [{datum:true},{fixedProfile:true},{openApproach:true},{structure:1,fixedProfile:true}]){
    const {y}=deckTrack([bridge,{...bank,...flag}],[[0,6]]);
    assert.equal(y[0],15);
    assert.deepEqual(y.slice(3),[20,20,18,15]);
  }
});

test('an uphill road beyond a way split cannot overturn an already plausible bridge profile',()=>{
  const span={points:[[-15,32.35],[-7.5,24],[0,31.04]]};
  const short={structure:0,points:[[0,31.04],[6,31.7],[12,32.36]]};
  const hill={structure:0,points:[[12,32.36],[20,38],[26,39]]};
  const {y}=deckTrack([span,short,hill],[[2,3],[5,6]]);
  assert.ok(Math.abs(y[1]-31.695)<1e-6);
  assert.deepEqual(y.slice(2,4),[31.04,31.04]);
  assert.equal(y[5],y[6]);
  assert.equal(y[8],39);
});

test('a bridge in a roundabout follows a split ring only up to its next real junction',()=>{
  const span={roundabout:true,points:[[-12,31],[-6,22],[0,23]]};
  const short={structure:0,roundabout:true,points:[[0,23],[6,26]]};
  const rest={structure:0,roundabout:true,points:[[28,31],[18,31],[12,30],[6,26]]};
  const exit={structure:0,points:[[0,23],[4,27,4],[10,31,10],[20,31,20]]};
  const ring=[span,short,rest,exit],groups=[[2,3,9],[4,8]];
  const {y}=deckTrack(ring,groups);
  assert.equal(y[2],y[3]);
  assert.equal(y[2],y[9]);
  assert.equal(y[4],y[8]);
  assert.ok(y[2]>29&&y[4]>29);
  assert.equal(y[5],31);
  for(const [i,j] of [[0,1],[1,2],[3,4],[7,8]])assert.ok(Math.abs(y[i]-y[j])<=.14*6+1e-6);
  for(const blocked of [{fixedProfile:true},{rank:2},{roundabout:false}]){
    const kept=deckTrack([span,short,{...rest,...blocked},exit],groups).y;
    assert.equal(kept[4],26);
    assert.equal(kept[8],26);
  }
  const spur={structure:0,points:[[6,26],[6,31,15]]};
  const split=deckTrack([...ring,spur],[[2,3,9],[4,8,13]]);
  assert.equal(split.y[4],26);
  assert.equal(split.y[8],26);
  assert.equal(split.y[13],26);
  assert.equal(deckTrack([{...span,roundabout:false},short,rest,exit],groups).y[2],23);
});

test('a high deck station can support a low bank without lowering the existing crest',()=>{
  const span={points:[[-30,36],[-20,37],[-10,40],[0,40]]};
  const approach={structure:0,points:[[-60,36],[-50,36],[-40,36],[-30,36]]};
  const {y}=deckTrack([span,approach],[[0,7]]);
  assert.ok(y[0]>36);
  assert.equal(y[0],y[7]);
  assert.equal(y[2],40);
  assert.equal(y[4],36);
  for(const [a,b] of [[0,1],[1,2],[2,3],[4,5],[5,6],[6,7]])assert.ok(Math.abs(y[a]-y[b])<=1.40001);
});

test('connected estimated spans carry the roadway across a low joint without moving surveyed arms',()=>{
  const a={points:[[-20,20],[-10,14],[0,10]]};
  const b={points:[[15,21],[7,12],[0,10]]};
  const c={points:[[0,10],[8,12,3],[16,21,6]]};
  const groups=[[2,5,6]];
  const {y}=deckTrack([a,b,c],groups);
  assert.equal(y[0],20);
  assert.equal(y[2],20);
  assert.equal(y[5],y[2]);
  assert.equal(y[6],y[2]);
  assert.equal(y[3],21);
  assert.equal(y[8],21);
  assert.ok(y[1]>=20&&y[4]>=20&&y[7]>=20);
  for(const protectedArm of [{fixedProfile:true},{structure:0},{datum:true}]){
    const kept=deckTrack([a,b,{...c,...protectedArm}],groups).y;
    assert.deepEqual([kept[2],kept[5],kept[6]],[10,10,10]);
  }
});

test('an intermediate junction pins the span and a higher deck vetoes a loss of headroom',()=>{
  const span={points:[[0,20],[10,7],[20,16],[30,4],[40,20]]};
  const spur={structure:0,points:[[20,16],[20,16,10]]};
  assert.deepEqual(deckTrack([span,spur],[[2,5]]).y,[20,18,16,18,20,16,16]);
  const between={points:[[0,15],[10,10],[20,15]]};
  const crossing=h=>({points:[[5,h,-10],[5,h,10]],fixedProfile:true});
  assert.deepEqual(deckTrack([between,crossing(20)]).y,[15,10,15,20,20]);
  assert.deepEqual(deckTrack([between,crossing(24)]).y,[15,15,15,24,24]);
  assert.deepEqual(deckTrack([between,crossing(3)]).y,[15,15,15,3,3]);
});

test('a ramp at a motorway fork follows the adjacent surveyed bridge while protecting lower roads',()=>{
  const run=(extra=[],flag={})=>{
    const lanes={oneway:1,rank:0,w:11,datum:true};
    const ramp={oneway:1,rank:0,w:3.9,structure:0};
    return deckTrack([
      {...lanes,structure:0,points:[[-20,10],[0,10]]},
      {...lanes,structure:0,points:[[0,10],[60,10.3]]},
      {...lanes,points:[[60,10.3],[80,10.1],[100,10]]},
      {...ramp,points:[[0,10],[30,12,4,200],[60,14.8,9,480]]},
      {...ramp,structure:1,points:[[60,14.8,9,480],[80,14.8,9,980],[100,14.8,9,480]],...flag},
      {...ramp,points:[[100,14.8,9,480],[130,12,11,200],[180,10,12]]},
      ...extra
    ],[[1,2,7],[3,4],[9,10],[12,13]]);
  };
  const {y,cm}=run();
  assert.deepEqual(y.slice(0,7),[10,10,10,10.3,10.3,10.1,10]);
  assert.ok(Math.abs(y[8]-10.15)<.001);
  assert.equal(y[9],y[10]);assert.equal(y[10],10.3);
  assert.equal(y[12],y[13]);assert.equal(y[12],10);
  assert.equal(cm[11],515);
  assert.equal(run([],{fixedProfile:true}).y[11],14.8);
  const crossing=h=>run([{structure:0,points:[[81,h,4],[81,h,18]]}]).y;
  const lifted=crossing(4.8);
  assert.ok(Math.abs(lifted[11]*.95+lifted[12]*.05-4.8-6.3)<.001);
  assert.equal(lifted[8],y[8]);
  assert.equal(lifted[9],lifted[10]);
  assert.equal(lifted[12],lifted[13]);
  assert.equal(crossing(8)[11],14.8);
});

test('final NZ grades spread a cliff across a reversed join and leave an unrelated deck alone',()=>{
  const roads=[
    {_start:0,_end:3,rank:0,structure:0},
    {_start:4,_end:7,rank:0,structure:0},
    {_start:8,_end:9,rank:0,structure:1,datum:true}
  ];
  const p=new Float32Array(40),owners=[0,0,0,0,1,1,1,1,2,2];
  [10,10,10,35,10,10,10,10,40,40].forEach((y,i)=>{
    const x=[0,10,20,30,60,50,40,30,20,30][i];
    p.set([x,y,0,x],4*i);
  });
  const joins=new Map([[3,[3,7]],[7,[3,7]]]);
  const fit=()=>reconcileNzGrades(p,owners,roads,joins,new Int16Array(10));
  for(const _ of fit()){}
  assert.equal(p[13],p[29]);
  for(const i of [0,1,2,4,5,6])assert.ok(Math.abs(p[4*i+5]-p[4*i+1])<=1.051);
  assert.equal(p[33],40);assert.equal(p[37],40);
  const before=p.slice();
  for(const _ of fit()){}
  assert.deepEqual(p,before);
});
