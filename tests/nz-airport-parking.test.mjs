import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url));
const source=String(read('js/world/road-network/061-wellington.js'));
const correct=new Function(source.slice(source.indexOf('function wellingtonAirportRoads'))+';return wellingtonAirportRoads')();
const {roads}=JSON.parse(gunzipSync(read('data/wellington.gz')));
correct(roads);

test('WLG covered lanes stay at grade, with continuous ramp joints and clear overpasses',()=>{
  const nodes=new Map(),segments=[];
  for(const [id,,,structure,,,,p] of roads){
    for(let i=0;i<p.length;i+=4){
      const [x,z,y,node]=p.slice(i,i+4);
      if(x<3060||x>3230||z<4400||z>4750)continue;
      assert.ok(structure>=0,id+' should not excavate a tunnel');
      if(node){
        if(nodes.has(node))assert.ok(Math.abs(nodes.get(node)-y)<.001,'step at '+node);
        nodes.set(node,y);
      }
      if(i)segments.push({structure,x,z,y,u:p[i-4]-x,v:p[i-3]-z,h:p[i-2]-y});
    }
  }
  let crossings=0;
  for(const a of segments.filter(s=>s.structure===1)){
    assert.ok(Math.abs(a.h)<.13*Math.hypot(a.u,a.v));
    for(const b of segments.filter(s=>!s.structure)){
      const dx=b.x-a.x,dz=b.z-a.z,det=a.u*b.v-a.v*b.u;
      const t=(dx*b.v-dz*b.u)/det,s=(dx*a.v-dz*a.u)/det;
      if(!(t>0&&t<1&&s>0&&s<1))continue;
      crossings++;
      assert.ok(a.y+t*a.h-1.3-(b.y+s*b.h)>3.9);
    }
  }
  assert.equal(crossings,7);
});

test('WLG tower replaces both survey blocks and leaves open ground and first-floor aisles',()=>{
  const shops=new Function('T',read('js/world/062-wellington-landmarks.js')+';return WELLINGTON_SHOPS')(T);
  const garage=shops.find(s=>s.n==='Wellington Airport Multi-Level Car Park');
  assert.deepEqual(garage.blocks,[[3176,4545],[3159,4643]]);
  const boxes=[];
  garage.model(g=>g.dispose(),(x,y,z,w,h,d)=>boxes.push({x,y,z,w,h,d}));
  assert.equal(Math.max(...boxes.map(b=>b.y+b.h/2)),29.6);
  for(const y of [1.5,7])for(const z of [-20,0,20]){
    assert.ok(!boxes.some(b=>Math.abs(b.x)<b.w/2+1&&Math.abs(b.z-z)<b.d/2&&Math.abs(b.y-y)<b.h/2));
  }
});

test('airport profiles win over later rules, including on a fresh sample cache',()=>{
  const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
  const city=String(read('js/world/road-network/061-city.js'));
  const {decodeCityMap,registerRoadOverride,citySamples}=new Function('T','wellingtonAirportRoads','wellingtonMotorwayDecks',
    city+';return {decodeCityMap,registerRoadOverride,citySamples}')(T,correct,ordinary=>{
      for(const row of ordinary)row[2]=19;
    });
  const cityApi={id:'wellington',mapText:gunzipSync(read('data/wellington.gz')).toString()};
  decodeCityMap(cityApi);
  const {roadOverrides,roads:rows}=cityApi.map;
  assert.equal(roadOverrides.size,32);
  assert.equal(rows.find(r=>r[0]===5184261)[2],19);
  const selected=rows.filter(r=>roadOverrides.has(r[0]));
  assert.equal(selected.filter(r=>r[3]===0).length,4);
  for(const row of selected){
    const [id,,w,structure,,,lanes,p]=row;
    assert.notEqual(w,19);
    const rd={id,_start:0,_end:p.length/4-1},list=[rd];
    registerRoadOverride(list,rd,roadOverrides.get(id));
    const pos=new Float32Array(p.length),levels=new Int16Array(p.length/4);
    const owners=new Uint32Array(levels.length);
    for(let i=0;i<levels.length;i++){
      const j=i*4;
      rd.manualProfile.stations.push(p[j],p[j+2],p[j+1],i,structure?550:0);
    }
    for(let run=0;run<2;run++){
      // Simulate new conflicting tunnel, width, alignment and grade rules.
      Object.assign(rd,{w:15,lanes:5,structure:-1,mappedTunnel:true,datum:false});
      pos.fill(-100);levels.fill(-800);
      const widths={sections:new Map([[0,{x:-400,z:200,width:15}]]),influence:new Float32Array(levels.length).fill(1)};
      const samples=citySamples(pos,owners,levels,list,new Map(),null,widths);
      assert.equal(rd.mappedTunnel,false);
      assert.equal(rd.structure,structure);
      for(let i=0;i<levels.length;i++){
        const s=samples[i],j=i*4;
        assert.deepEqual(s.p.toArray(),[p[j],p[j+2],p[j+1]].map(Math.fround));
        assert.equal(s.w,w);assert.equal(s.lanes,lanes);
        assert.equal(s.deck,structure===1);
        assert.equal(s.level,structure?5.5:0);
      }
    }
  }
});

const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const garage=new Function('T',read('js/world/062-wellington-landmarks.js')+
  ';return WELLINGTON_SHOPS.find(m=>m.parkingContact===wellingtonGarageContact)')(T);
const yaw=-.047,origin=new T.Vector3(168203,0,-17068);
const point=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(origin);
const deck=garage.parkingContact(origin,yaw,garage.datumY);

test('WLG wheel contact follows all six ramps in both directions without lifting arrivals',()=>{
  const ground=String(read('js/world/terrain/130-ground.js'));
  const contact=new Function('stream','tileHeightAt',ground.slice(ground.indexOf('function contactHeight('),
    ground.indexOf('function layeredRoadHeight('))+';return contactHeight')(null,null);
  const track={parkingDeck:deck,physicsTerrain:true,nation:'nz',cityMap:true};
  for(const dir of [1,-1]){
    for(let i=0;i<6;i++){
      const level=dir>0?i:5-i;
      let ref=9.8+3.14*(dir>0?level:level+1);
      for(let j=0;j<=152;j++){
        const t=dir>0?j/152:1-j/152;
        for(const x of [-14,-12]){
          const p=point(x,0,28-38*t);
          ref=contact(p.x,p.z,0,ref,track);
          assert.ok(Math.abs(ref-9.8-3.14*(level+t))<1e-6);
          assert.equal(deck.height(p.x,p.z,4.3),-Infinity);
        }
      }
    }
  }
  for(let x=-35;x<25;x+=.25){
    const p=point(x,0,80);
    assert.equal(contact(p.x,p.z,0,9.8,track),9.8);
  }
});

test('WLG chase camera lowers under slabs and retracts before columns and ramp walls',()=>{
  const src=String(read('js/presentation/camera/500-camera.js'));
  const constrain=new Function('T','game','structureCameraDistance','clampCameraToBore',
    src.slice(src.indexOf('function externalCameraDistance'),src.indexOf('function placeExternalCamera'))+
    ';return constrainCameraPosition')(T,{track:{parkingDeck:deck,gates:[]},camera:{near:.1,fov:60,aspect:1.5}},
      (a,b,l)=>l,()=>{});
  for(const y of [5.4,11,14.1,29.8]){
    const a=point(0,y,0),p=point(0,y+5,7);
    constrain(p,a,true);
    assert.ok(p.y<y+5&&p.y>y);
    assert.ok(Math.abs(p.z-a.z)>6);
  }
  for(const [z,y] of [[38,11],[9,14.1]]){
    const a=point(-3,y,z),p=point(z===38?3:-12,y,z);
    constrain(p,a,true);
    assert.ok(p.distanceTo(a)<(z===38?3:6));
  }
});

test('WLG south approach stays open and supports below do not catch upper-level vehicles',()=>{
  const entry=point(-28,9.8,126.3);
  for(const o of deck.obstacles){
    if(o.y<4)assert.ok(o.y+o.rail.height<entry.y-.8);
    if(o.y>entry.y+.9||o.y+o.rail.height<entry.y-.8)continue;
    const a=new T.Vector3(o.x-o.rail.x,entry.y,o.z-o.rail.z);
    const b=new T.Vector3(o.x+o.rail.x,entry.y,o.z+o.rail.z);
    const closest=new T.Line3(a,b).closestPointToPoint(entry,true,new T.Vector3());
    assert.ok(closest.distanceTo(entry)>o.r+2);
  }
});

test('departures canopy clears traffic and parked cars leave the crossings open',()=>{
  const terminal=new Function('T',read('js/world/062-wellington-landmarks.js')+
    ';return WELLINGTON_LANDMARKS.find(m=>m.model===wellingtonAirport)')(T);
  assert.ok(terminal.blocks.some(([x,z])=>x===3011&&z===4747));
  assert.equal(terminal.datumY,garage.datumY);
  for(const z of [53,81,109]){
    const a=point(-34,11,z);
    assert.equal(deck.height(a.x,a.z,9.8),9.8);
    const gap=deck.cameraDistance(a,new T.Vector3(0,6,0),6,.22);
    assert.ok(gap>2.8&&gap<3.1);
  }
  const stock=garage.deckCars().filter(row=>row[6]==null);
  assert.ok(stock.length>=20);
  for(const [,,x,z] of stock){
    assert.ok(Math.abs(x+8)>5.6&&Math.abs(x+8)<11);
    assert.ok(Math.abs(z-69.5)>=5);
    assert.ok([53,81,109].every(v=>Math.abs(z-v)>2));
  }
});

test('each covered level has cars in separate bays with matching support and collision',()=>{
  const stock=garage.deckCars();
  assert.deepEqual(stock,garage.deckCars());
  for(let i=0;i<7;i++){
    const level=5.6+i*3.14,y=garage.datumY+level;
    const cars=stock.filter(row=>row[6]===level);
    assert.ok(cars.length>=6);
    for(const [,,x,z] of cars){
      assert.equal(x,i?21.8:11);
      assert.ok(z>=-29&&z<31);
      assert.equal(cars.filter(row=>Math.abs(row[3]-z)<2.7).length,1);
      const p=point(x,y,z);
      assert.ok(Math.abs(deck.height(p.x,p.z,y)-y)<1e-6);
      assert.ok(deck.obstacles.some(o=>Math.hypot(o.x-p.x,o.z-p.z,o.y-y)<1e-6));
    }
  }
});

test('Wilson: enter, climb all split levels, park, reverse and return to the exit',()=>{
  const wilson=new Function('T',read('js/world/062-wellington-landmarks.js')+
    ';return WELLINGTON_SHOPS.find(s=>s.n.startsWith("Wilson Parking"))')(T);
  const base=wilson.datumY,deck=wilson.parkingContact(new T.Vector3(),0,base);
  let ref=base;
  // Sweep a 4.6 x 1.9 m car with a little clearance along the driving line.
  function sample(x,z,a,y){
    ref=deck.height(x,z,ref);
    assert.ok(Math.abs(ref-base-y)<1e-6,[x,z,y,ref].join(','));
    const c=Math.cos(a),s=Math.sin(a);
    for(const u of [-.95,0,.95])for(const v of [-2.3,-1.15,0,1.15,2.3]){
      const X=x+c*u+s*v,Z=z-s*u+c*v;
      if(Z<=25.25)assert.ok(Math.abs(deck.height(X,Z,ref)-ref)<.36,[X,Z,ref].join(","));
      for(const o of deck.obstacles){
        if(o.y>ref+.9||o.y+o.rail.height<ref-.8)continue;
        const dx=Math.max(0,Math.abs(X-o.x)-Math.abs(o.rail.x));
        const dz=Math.max(0,Math.abs(Z-o.z)-Math.abs(o.rail.z));
        assert.ok(dx*dx+dz*dz>(o.r+.12)**2,'obstacle at '+[X,Z,y,o.x,o.z]);
      }
    }
  }
  function ramp(x,start,end,y,dir){
    for(let i=0;i<=52;i++)sample(x,start+(end-start)*i/52,0,y+dir*1.4*i/52);
  }
  function turn(x1,x2,z,side,y){
    for(let i=0;i<=60;i++){
      const a=i*Math.PI/60,r=(x2-x1)/2;
      sample(x1+r*(1-Math.cos(a)),z+side*Math.abs(r)*Math.sin(a),Math.atan2(r*Math.sin(a),side*Math.abs(r)*Math.cos(a)),y);
    }
  }
  for(let z=25;z>=10;z-=.25)sample(-11,z,0,0);
  for(let i=0;i<=5;i++){
    const h=i*2.8;
    ramp(-11,10,-3,h,1);
    for(let z=-3;z>=-13;z-=.25)sample(-11,z,0,h+1.4);
    if(i===5)break;
    turn(-11,-22,-13,-1,h+1.4);
    for(let z=-13;z<=-10;z+=.25)sample(-22,z,0,h+1.4);
    ramp(-22,-10,3,h+1.4,1);
    for(let z=3;z<=13;z+=.25)sample(-22,z,0,h+2.8);
    turn(-22,-11,13,1,h+2.8);
    for(let z=13;z>=10;z-=.25)sample(-11,z,0,h+2.8);
  }
  for(const dir of [1,-1])for(let j=0;j<=54;j++){
    const t=dir===1?j:54-j;
    if(t>40){sample(-5+(t-40)*.24,-19,Math.PI/2,15.4);continue}
    const a=t*Math.PI/80;
    sample(-11+6*(1-Math.cos(a)),-13-6*Math.sin(a),-a,15.4);
  }
  for(let i=5;i>=0;i--){
    const h=i*2.8;
    ramp(-6,-3,10,h+1.4,-1);
    if(!i)break;
    turn(-6,-18,13,1,h);
    ramp(-18,3,-10,h,-1);
    turn(-18,-6,-13,-1,h-1.4);
  }
  for(let z=10;z<=25;z+=.25)sample(-4,z,0,0);
});
