import test from 'node:test';
import {createRoamDrive} from '../src/js/application/driver/ai-drive.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fitRoamResolution} from '../src/js/presentation/hud/fps.mjs';
import {playerRoadCost} from '../src/js/world/road-network/player-route.mjs';
import {trafficEdge} from '../src/js/world/road-network/traffic-route.mjs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {pilotConditions,pilotPlan,avoidTraffic,startTurn,reverseForRoom} from '../src/js/application/driver/roam-pilot.mjs';


test('moving the imagery window retains overlapping cells and drops stale jobs at the wrap',()=>{
  const src=readFileSync(new URL('../src/js/world/063-imagery.js',import.meta.url),'utf8');
  const clears=[],reads=[],copies=[];
  const tex={repeat:{set(){}},offset:{set(){}},needsUpdate:false};
  const ctx={canvas:{width:2048,height:2048},fillRect:(...v)=>clears.push(v),
    drawImage:(bmp,...v)=>copies.push(v),getImageData:(x,y)=>{reads.push([x,y]);return {data:[1,2,3,255]}}};
  const far={cells:4,spanW:1024,K:2,band:{npx:8192},ctx,tex,dirty:new Set()};
  const state={IMAGERY_FAR_PX:2048,IMAGERY_BG:'#6f7a68',imageryFar:far,imageryBitmaps:new Map(),imageryJobs:[],
    imageryMerc:(x,y)=>[x/32,y/32],imageryMarkFar(){},imageryTexWindow(){},
    imageryKey:e=>e.tx+','+e.ty,imageryEntry2:(band,x,y)=>({tx:x*32,ty:y*32})};
  const {slide,sample}=vm.runInNewContext(src.slice(src.indexOf('function imageryFarCell('),
    src.indexOf('async function imageryEnsureData('))+'\n;({slide:imageryBackdropSlide,sample:imagerySample})',state);
  slide(5,6);
  assert.equal(clears.length,16);
  assert.equal(state.imageryJobs.length,16);
  tex.needsUpdate=false;
  state.imageryBitmaps.set('7,4',{});
  slide(6,6);
  assert.equal(tex.needsUpdate,false);
  assert.equal(clears.length,19);
  assert.deepEqual(copies,[[1536,0,512,512]]);
  assert.equal(state.imageryJobs.length,15);
  assert.ok(state.imageryJobs.every(j=>j.entry.tx>=4&&j.entry.tx<8));
  sample(4.5,4.5);sample(7.5,4.5);
  assert.deepEqual(reads,[[256,256],[1792,256]]);
  assert.equal(sample(3.5,4.5),null);
  slide(5,6);
  assert.ok(state.imageryJobs.every(j=>j.entry.tx>=3&&j.entry.tx<7));
  slide(17,19);
  assert.equal(tex.needsUpdate,true);
  assert.equal(state.imageryJobs.length,16);
  assert.ok(state.imageryJobs.every(j=>j.entry.tx>=15&&j.entry.ty>=17));
});
test('far imagery clips updates to the canvas and drains only one flipped patch per frame',()=>{
  const src=readFileSync(new URL('../src/js/world/063-imagery.js',import.meta.url),'utf8');
  const copies=[],patch={ctx:{drawImage(){}},tex:{},offset:{set(x,y){this.x=x;this.y=y}}};
  const field={dirty:new Set(),tex:{},canvas:{},patch};
  const renderer={copyTextureToTexture:(src,dst,box,p)=>copies.push([p.x,p.y])};
  const {mark,flush}=vm.runInNewContext(src.slice(src.indexOf('function imageryMarkFar('),
    src.indexOf('function imageryPump('))+'\n;({mark:imageryMarkFar,flush:imageryFlushFar})',
    {IMAGERY_FAR_PX:2048,IMAGERY_PATCH:256,imageryFar:field,game:{renderer}});
  mark(field,-3,-3,14);mark(field,2,4,15);mark(field,2040,2040,20);mark(field,2050,2050,15);
  assert.equal(field.dirty.size,2);
  flush();
  assert.deepEqual(copies,[[0,1792]]);
  flush();flush();
  assert.deepEqual(copies,[[0,1792],[1792,0]]);
  mark(field,255,255,4);
  assert.equal(field.dirty.size,4);
  delete renderer.copyTextureToTexture;
  flush();
  assert.equal(field.tex.needsUpdate,true);
  assert.equal(field.dirty.size,0);
});

test('a failed satellite request is shared, backs off and recovers without an unhandled rejection',async()=>{
  const src=readFileSync(new URL('../src/js/world/063-imagery.js',import.meta.url),'utf8');
  let now=1,hits=0;
  const clock={Date:{now:()=>now},AbortSignal,IMAGERY_LIVE:{template:'tile/{z}/{x}/{y}'},imageryKey:()=>1,
    imageryInflight:new Map(),imageryRetryAt:new Map(),imageryBitmaps:new Map(),IMAGERY_LRU:10,
    imageryIsPlaceholder:()=>false,createImageBitmap:async()=>({ok:true}),
    fetch:async()=>{if(++hits===1)throw Error('Offline');return {ok:true,blob:()=>({})}}};
  const decode=vm.runInNewContext(src.slice(src.indexOf('function imageryDecode('),src.indexOf('function imageryTexWindow('))+'\nimageryDecode',clock);
  const entry={band:{live:true,z:17},tx:4,ty:2};
  const first=decode(entry);
  assert.equal(first,decode(entry));
  assert.equal(await first,null);
  assert.equal(clock.imageryInflight.size,0);
  assert.equal(await decode(entry),null);
  assert.equal(hits,1);
  now+=15000;
  assert.ok((await decode(entry)).ok);
  assert.equal(hits,2);
  assert.equal(clock.imageryRetryAt.size,0);
});
test('an uphill stop reserves extra launch distance, which is released when traffic accelerates',()=>{
  const flat=setup(6),hill=setup(6);
  flat.car.speed=hill.car.speed=1;
  for(const p of hill.nav.points)p.y=p.z*.08;
  hill.car.position.y=hill.car.position.z*.08;
  const stop=npc(19);
  assert.ok(hill.plan([stop]).speedGoal<flat.plan([stop]).speedGoal);
  stop.speed=6;
  assert.equal(hill.plan([stop]).speedGoal,flat.plan([stop]).speedGoal);
});
test('a short queue bypass requires a clear wide lane and room before the intersection',()=>{
  const lead={...npc(25),reason:'signal'};
  const {plan,car,track}=setup(10);
  car.speed=6;
  track.junctionBySample.set(10,[10,10]);
  assert.equal(plan([lead,npc(44,8,-3,0,-1)]).pass,undefined);
  track.junctionBySample.set(7,[7,7]);
  assert.equal(plan([lead]).pass,undefined);
  track.junctionBySample.delete(7);
  assert.equal(plan([lead]).pass,lead);
  const narrow=setup(6);
  narrow.car.speed=6;
  narrow.track.junctionBySample.set(10,[10,10]);
  assert.equal(narrow.plan([lead]).pass,undefined);
});
test('a yielding nose at the side can only be cleared on sufficiently wide pavement',()=>{
  const cross={...npc(18,0,3.1,-1,0),reason:'yield',still:4};
  for(const w of [2.8,8]){
    const {car,plan}=setup(w);
    car.speed=0;
    plan([cross]);
    const next=plan([cross]);
    if(w===8){
      assert.ok(next.speedGoal>0&&next.speedGoal<=2.3&&next.aim.x<0);
      cross.speed=1;
      assert.equal(plan([cross]).speedGoal,0);
    }else assert.equal(next.speedGoal,0);
  }
});

function setup(w=7,rank=4,count=81){
  const points=Array.from({length:count},(_,i)=>({x:0,y:0,z:i*5}));
  const nav={points,ptr:2,route:points.map((_,i)=>i),hd:points.map(()=>0),cum:points.map(p=>p.z)};
  const road={id:1,w,rank,_start:0,_end:count-1,anchors:[0,count-1]};
  const track={roads:[road],nation:'nz',junctionBySample:new Map(),samples:points.map(p=>({p,w,road:0})),
    positions:Float32Array.from(points.flatMap(p=>[p.x,p.y,p.z,p.z]))};
  const car={position:{...points[2]},speed:20,yaw:0,spec:{bodyLength:4.6,tw:1.6,topSpeed:70,brakeForce:12000,mass:1220}};
  const plan=(cars=[],wet=0)=>avoidTraffic(nav,track,pilotPlan(nav,track,car,wet),car,cars);
  return {nav,track,car,road,plan};
}
const npc=(z,speed=0,x=0,fx=0,fz=1,y=0)=>({x,y,z,fx,fz,speed,halfLength:2.2});
const city=readFileSync(new URL('../src/js/world/road-network/061-city.js',import.meta.url),'utf8');
const code=city.slice(city.indexOf('function cityNavPath('),city.indexOf('// Three batched strokes'));
function route(track,from,to,traffic='busy'){
  const path=vm.runInNewContext(code+'\ncityNavPath',{game:{track},RallyRuntime:{playerRoadCost},
    settings:{traffic},ROAM_ROADS:track.roads})(from,to);
  return path&&Array.from(path);
}

test('adaptive rendering reacts to repeated late frames without changing traffic or race settings',()=>{
  let ratio=1.65,resizes=0;
  const game={renderer:{getPixelRatio:()=>ratio,setPixelRatio:r=>ratio=r},race:{state:'racing'},
    post:{resize:()=>resizes++},track:{nation:'nz'},settings:{traffic:'busy',quality:'high'}};
  const sample=late=>Array.from({length:60},(_,i)=>({t:3000+i*16.7,dt:i<late?33.3:16.7}));
  assert.equal(fitRoamResolution(game,sample(1),4000,0),0);
  assert.equal(fitRoamResolution(game,sample(6),4000,0),4000);
  assert.equal(ratio,1.35);
  assert.equal(fitRoamResolution(game,sample(8),4100,4000),4000);
  game.track.nation='japan';
  assert.equal(fitRoamResolution(game,sample(6),4000,0),0);
  assert.equal(resizes,1);
  assert.deepEqual(game.settings,{traffic:'busy',quality:'high'});
});

test('only the NZ player can take a reverse one-way segment',()=>{
  const {road,track}=setup();
  road.oneway=true;
  assert.deepEqual(route(track,32,5),[32,5]);
  assert.equal(trafficEdge(track,32,-1),undefined);
  track.nation='japan';
  assert.equal(route(track,32,5),null);
});
test('a busy one-way queue adds travel time without blocking player access',()=>{
  const {track,road,car}=setup(10);
  road.oneway=true;
  const costs=['off','light','normal','busy'].map(mode=>playerRoadCost(track,car.spec,mode));
  const against=costs.map(c=>c.segment(road,40,20));
  assert.equal(against[0],costs[0].segment(road,20,40));
  assert.ok(against.every((n,i)=>Number.isFinite(n)&&(!i||n>against[i-1])));
  for(const c of costs)assert.equal(c.segment(road,20,40),against[0]);
  assert.ok(against.at(-1)>against[0]*3);
});
test('time costs favour a longer open road over a narrow alley without joining stacked decks',()=>{
  const track={nation:'nz',samples:[],roads:[],positions:[],junctionBySample:new Map()};
  function add(w,points){
    const index=track.roads.length,start=track.samples.length,end=start+points.length-1;
    track.roads.push({_start:start,_end:end,w,rank:3,anchors:[start,end]});
    let dist=0;
    for(const [x,z] of points){
      const prev=track.samples.at(-1)?.p;
      if(track.samples.length>start)dist+=Math.hypot(x-prev.x,z-prev.z);
      track.samples.push({p:{x,y:0,z},road:index});
      track.positions.push(x,0,z,dist);
    }
  }
  add(3,[[0,0],[0,400]]);
  add(10,[[0,0],[35,200],[0,400]]);
  for(const group of [[0,2],[1,4]])for(const i of group)track.junctionBySample.set(i,group);
  assert.deepEqual(route(track,0,1),[0,2,4,1]);
  track.positions[9]=6;
  assert.deepEqual(route(track,0,1),[0,1]);
});
test('player speed follows clearance, traction, stopping distance and vehicle capability',()=>{
  const {car,plan,track}=setup();
  track.junctionBySample.set(11,[11,20]);
  assert.ok(plan().speedGoal>30);
  assert.ok(setup(4.5,6).plan().speedGoal<plan().speedGoal);
  const target=npc(48);
  const dry=plan([target]).speedGoal;
  assert.ok(plan([target],1).speedGoal<dry);
  car.spec.brakeForce=4800;
  assert.ok(plan([target]).speedGoal<dry);
  car.spec.topSpeed=12;
  assert.equal(plan().speedGoal,12);
});
test('a running navigation plan adapts to tyre heat, pressure, wear, rain, snow, crosswind and brake fade',()=>{
  const {nav,track}=setup(7.4,0,201);
  for(const p of nav.points){
    const theta=p.z/140;
    p.x=140*(1-Math.cos(theta));p.z=140*Math.sin(theta);
  }
  const weather={wet:0,rain:0,cover:0,temp:18,windX:0,windZ:0};
  const game=new GameContext({getWeather:()=>weather}),sim=game.simulation;
  game.settings.wear=true;
  const car=sim.planCar(sim.CAR_SPECS.c6z06);
  car.position={...nav.points[nav.ptr]};car.surface='tarmac';car.speed=28;
  function live(){
    const road=game.SURFACE_PARAMS.tarmac;
    road.mu=1.25*(1-.36*weather.wet)*(1-.48*weather.cover);
    const state=pilotConditions(car,sim,weather,true,road.mu);
    const {speedGoal,brake}=pilotPlan(nav,track,car,weather.wet,state);
    return {...state,speedGoal,brake};
  }
  const cold=live(),cache=nav.pilot;
  car.tyreState.t.fill(78);
  const warm=live();
  assert.ok(warm.speedGoal>cold.speedGoal&&warm.brake>cold.brake);
  game.settings.setup.c6z06.psi=30;
  assert.ok(live().traction<warm.traction);
  game.settings.setup.c6z06.psi=25.5;
  car.tyreState.t[2]=147;
  assert.ok(live().traction<warm.traction);
  car.tyreState.t.fill(78);
  car.tyreState.wear[3]=.95;
  const worn=live();
  assert.ok(worn.speedGoal<warm.speedGoal);
  weather.rain=weather.wet=1;
  const rain=live();
  assert.ok(rain.speedGoal<worn.speedGoal&&rain.brake<worn.brake);
  weather.windX=8;
  const wind=live();
  assert.ok(wind.traction<rain.traction&&wind.crosswind>0);
  weather.windX=-8;
  assert.equal(live().crosswind,-wind.crosswind);
  weather.cover=.7;
  const snow=live();
  assert.ok(snow.speedGoal<wind.speedGoal);
  car.brakeT=[900,450];
  assert.ok(live().brake<snow.brake);
  assert.equal(nav.pilot,cache);
});

test('a tight bend ahead slows the car before the turn, even with duplicate nodes',()=>{
  const {nav,plan}=setup();
  for(let i=8;i<nav.points.length;i++){
    nav.points[i]={x:(i-8)*5,z:35,y:0};nav.cum[i]-=5;
  }
  const result=plan();
  assert.ok(result.speedGoal<18&&result.speedGoal>3);
  assert.ok(Number.isFinite(result.aim.x+result.aim.z));
});
test('cross traffic is evaluated by arrival time and deck, including an upcoming turn',()=>{
  const {plan}=setup(),clear=plan().speedGoal;
  const crossing=npc(45,10,-17,1,0);
  assert.ok(plan([crossing]).speedGoal<20);
  assert.equal(plan([{...crossing,y:5}]).speedGoal,clear);
  assert.equal(plan([{...crossing,x:20}]).speedGoal,clear);
  const turning=npc(39,10,-11);
  turning.indicator=1;turning.at=0;turning.ptr=0;
  turning.path={points:[{...turning,at:0},{x:-11,y:0,z:45,at:6},{x:20,y:0,z:45,at:37}]};
  assert.ok(plan([turning]).speedGoal<20);
});
test('open straights use vehicle speed regardless of road class',()=>{
  for(const rank of [1,7]){
    const {car,plan}=setup(7,rank);
    car.spec.topSpeed=60;
    assert.equal(plan().speedGoal,60);
  }
});
test('a motorway with small survey ripples keeps full throttle up to the vehicle limit',()=>{
  const {car,nav,track,road}=setup(7.4,0,401);
  road.oneway=true;
  nav.active=true;
  nav.ptr=80;
  for(const [i,p] of nav.points.entries()){
    p.y=.035*p.z+.08*Math.cos(i*Math.PI);
    p.x=.1*Math.sin(i*Math.PI/2);
    if(i)nav.cum[i]=nav.cum[i-1]+Math.hypot(5,p.x-nav.points[i-1].x);
    if(i>=100&&i<112)track.samples[i].w=3.7;
  }
  car.position={...nav.points[nav.ptr]};
  car.spec.topSpeed=325/3.6;
  car.spec.wheelbase=2.65;
  car.speed=car.spec.topSpeed-.2;
  car.yawRate=0;
  const game={track,car,input:{state:{}}};
  const drive=createRoamDrive({game,nav,window:{},steeringRange:()=>.55}).roamDrive;
  drive(1/30);
  assert.equal(nav.pilot.speedGoal,car.spec.topSpeed);
  assert.equal(game.input.state.throttle,1);
  assert.equal(game.input.state.brake,0);
  nav.ptr=380;
  car.position={...nav.points[nav.ptr]};
  drive(1/30);
  assert.equal(game.input.state.throttle,0);
  assert.ok(game.input.state.brake>0);
});

test('a genuine motorway exit or steep crest still requires braking',()=>{
  for(const feature of ['exit','crest']){
    const {car,nav,plan}=setup(7.4,1,401);
    car.speed=70;
    for(const p of nav.points){
      if(feature==='crest')p.y=-.08*Math.abs(p.z-80);
      else if(p.z>80){p.x=p.z-80;p.z=80}
    }
    const result=plan();
    assert.ok(result.speedGoal<55,feature);
    if(feature==='exit')assert.ok(result.speedGoal<32);
  }
});

test('a distant slower vehicle can be passed at speed only with a clear continuous lane',()=>{
  const highway=()=>{
    const scene=setup(7.4,0,401);
    scene.road.oneway=true;
    scene.road.lanes=2;
    scene.car.spec.topSpeed=90;
    scene.car.speed=80;
    return scene;
  };
  const lead=npc(300,25),beside=npc(300,25,-3.5);
  const {plan,car,nav}=highway();
  const move=plan([lead]);
  assert.equal(move.pass,lead);
  assert.equal(move.speedGoal,car.spec.topSpeed);
  nav.ptr+=1;car.position={...nav.points[nav.ptr]};
  assert.equal(plan([lead]).pass,lead);
  assert.equal(plan([lead,beside]).pass,null);
  assert.ok(move.speedGoal<car.speed);
  const taper=highway();
  taper.track.samples[45].lanes=1;
  assert.ok(taper.plan([lead]).speedGoal<taper.car.speed);
});
test('a clear lane lets the player accelerate past slower traffic from a distance',()=>{
  const {plan,car}=setup(9,6),lead=npc(70,12);
  car.speed=30;
  const clear=plan().speedGoal;
  const move=plan([lead]);
  assert.equal(move.pass,lead);
  assert.equal(move.speedGoal,clear);
  assert.equal(plan([lead]).speedGoal,clear);
});
test('a second forward lane allows a longer pass at highway speed',()=>{
  const {road,plan,car}=setup(14,2),lead=npc(65,27);
  road.lanes=4;
  car.speed=35;
  const move=plan([lead]);
  assert.equal(move.pass,lead);
  assert.ok(move.passing.room>175);
  assert.ok(move.speedGoal>car.speed);
});
test('safe passing requires visible empty pavement, a clear return, and no junction',()=>{
  const {track,plan,nav}=setup(),lead=npc(42,9);
  const coming=npc(105,22,-3.5,0,-1);
  assert.equal(plan([lead,coming]).pass,undefined);
  track.junctionBySample.set(11,[11,20]);
  assert.equal(plan([lead]).pass,undefined);
  track.junctionBySample.clear();
  assert.equal(plan([lead]).pass,lead);
  assert.ok(nav.pilot.aim.x< -2.5);
  assert.equal(plan([lead,coming]).pass,null);
  assert.equal(nav.pilot.aim.x,0);
  assert.equal(plan([]).pass,null);
  assert.equal(setup(4.7).plan([lead]).pass,undefined);
});
test('a head-on standoff can only back up on clear pavement and stops for an approaching car',()=>{
  const {nav,track,car}=setup(),st={};
  const front={...npc(15,0,0,0,-1),leaderId:-1};
  const rear=npc(2,3);
  car.speed=0;
  const plan={blocker:front,stalled:2};
  assert.ok(reverseForRoom(plan,nav,track,car,[front],st,.05));
  assert.equal(st.reverseRequest,true);
  assert.ok(reverseForRoom(plan,nav,track,car,[front,rear],st,.05));
  assert.equal(st.reverseRequest,false);
  assert.ok(st.brake>.5);
  assert.equal(reverseForRoom({blocker:npc(15),stalled:8},nav,track,car,[front],st,.05),false);
});
test('a reversing manoeuvre pauses for a car behind it',()=>{
  const {track,nav,car}=setup();
  car.yaw=Math.PI;car.speed=0;nav.ptr=0;car.position={x:0,z:0,y:0};
  const plan=pilotPlan(nav,track,car,0),st={};
  assert.ok(startTurn(plan,nav,track,car,[],st));
  plan.turn.dir=-1;
  assert.ok(startTurn(plan,nav,track,car,[npc(4)],st));
  assert.equal(st.reverseRequest,false);
  assert.equal(st.throttle,0);
  assert.ok(st.brake>0);
});

test('a car pulling away from a stop can reach the crossing before the player',()=>{
  const {car,plan}=setup();
  car.speed=33;
  const other=npc(64,.45,-6,1,0);
  other.gap=Infinity;other.ptr=0;other.at=0;
  other.path={points:[{...other,at:0},{x:14,y:0,z:64,at:20}]};
  const clear=plan().speedGoal;
  assert.ok(plan([other]).speedGoal<24);
  assert.equal(plan([{...other,gap:0,reason:'signal'}]).speedGoal,clear);
  const overpass={...other,y:6,path:{points:other.path.points.map(p=>({...p,y:6}))}};
  assert.equal(plan([overpass]).speedGoal,clear);
  // When it stays slow it can still be crossing long after an accelerating
  // car would have cleared. Keep the constant-speed trajectory too.
  car.speed=15;
  const slow={...npc(74,2,-5,1,0),at:0,ptr:0,gap:Infinity};
  slow.path={points:[{...slow,at:0},{x:25,y:0,z:74,at:30}]};
  assert.ok(plan([slow]).speedGoal<plan().speedGoal);
});

test('a head-on wait belongs to the correct road seat and never triggers another driver',()=>{
  for(const seat of [1,2,3,4]){
    const {nav,track,car}=setup();
    const front={...npc(15,0,0,0,-1),leaderId:-1-seat};
    car.roadSeat=seat;
    car.speed=0;
    assert.ok(reverseForRoom({blocker:front,stalled:2},nav,track,car,[front],{},.05));
    car.roadSeat=seat%4+1;
    assert.equal(reverseForRoom({blocker:front,stalled:2},nav,track,car,[front],{},.05),false);
  }
});

test('road room pilot brakes before the next posted limit, manual cars keep independent control',()=>{
  const {track,car,road,plan}=setup(8,1);
  car.roadSeat=2;
  track.roads.push({...road,id:2,_start:8});
  for(let i=8;i<track.samples.length;i++)track.samples[i].road=1;
  track.streets={traffic:{limit:id=>id===1?100:30}};
  const next=plan();
  assert.ok(next.speedGoal<20);
  assert.ok(next.speedGoal>8);
  assert.ok(next.speed[8]<=30/3.6+.01);
});

test('sustained 15 FPS can lower resolution even with fewer than 25 samples',()=>{
  let ratio=1.65;
  const game={renderer:{getPixelRatio:()=>ratio,setPixelRatio:r=>ratio=r},
    race:{state:'racing'},track:{nation:'nz'},post:{resize(){}}};
  const slow=now=>Array.from({length:18},(_,i)=>({t:now-(17-i)*67,dt:67}));
  assert.equal(fitRoamResolution(game,slow(3000).slice(-4),3000,0),0);
  assert.equal(fitRoamResolution(game,slow(3000),3000,0),3000);
  assert.equal(ratio,1);
  assert.equal(fitRoamResolution(game,slow(6000),6000,3000),6000);
  assert.equal(ratio,.8);
  assert.equal(fitRoamResolution(game,slow(9000),9000,6000),6000);
  assert.equal(ratio,.8);
});

test('a new route starts its own recovery timer and progress reference',()=>{
  const {nav,track,car}=setup();
  nav.active=true;
  car.spec.wheelbase=2.65;
  car.yawRate=0;
  const game={track,car,input:{state:{}}};
  const {roamCtl,roamDrive}=createRoamDrive({game,nav,window:{},steeringRange:()=>.55});
  roamDrive(.02);
  Object.assign(roamCtl,{offLineT:1.19,rprog:5000,resetN:3,tries:1});
  nav.route=nav.route.slice();
  car.position.x=20;
  let resets=0;
  car.reset=()=>resets++;
  roamDrive(.02);
  assert.equal(resets,0);
  assert.equal(roamCtl.rprog,nav.cum[nav.ptr]);
  assert.equal(roamCtl.resetN,0);
  assert.equal(roamCtl.offLineT,.02);
  for(let i=0;i<60;i++)roamDrive(.02);
  assert.equal(resets,1);
});

test('motorcycles finish aligning after a three-point turn before accelerating',()=>{
  const {track,nav,car}=setup();
  car.spec.bike=true;
  car.yaw=Math.PI;car.speed=0;nav.ptr=0;car.position={x:0,z:0,y:0};
  const plan=pilotPlan(nav,track,car,0),st={};
  assert.ok(startTurn(plan,nav,track,car,[],st));
  car.yaw=.55;
  assert.ok(startTurn(plan,nav,track,car,[],st));
  assert.ok(st.throttle<=.32);
  car.yaw=.2;
  plan.turn.dir=-1;
  car.speed=-.6;
  assert.ok(startTurn(plan,nav,track,car,[],st));
  assert.equal(st.reverseRequest,false);
  assert.ok(st.brake>0);
  car.speed=0;
  assert.equal(startTurn(plan,nav,track,car,[],st),false);
  assert.equal(plan.departed,true);
});

test('motorcycle reversing checks the rear tyre at the kerb and still respects traffic',()=>{
  const {nav,track,car}=setup(6);
  Object.assign(car.spec,{bike:{width:.76},tw:.46,wheelbase:1.445,bodyLength:2.14,tyreW:[120,160],axleTracks:[0,0]});
  car.speed=0;
  const front={...npc(15,0,2.6,0,-1),leaderId:-1};
  const backUp=(x,others=[])=>{
    car.position.x=x;
    const st={};
    assert.ok(reverseForRoom({blocker:front,stalled:2},nav,track,car,[front,...others],st,.05));
    return st.reverseRequest;
  };
  assert.equal(backUp(2.6),true);
  assert.equal(backUp(2.85),false);
  assert.equal(backUp(2.6,[npc(5,0,2.6)]),false);
});

test('a slow motorcycle can finish backing out but cannot keep reversing indefinitely',()=>{
  const {nav,track,car}=setup();
  Object.assign(car.spec,{bike:{width:.76},tw:.46,wheelbase:1.445,bodyLength:2.14});
  car.speed=0;
  const front={...npc(15,0,0,0,-1),leaderId:-1};
  const plan={blocker:front,stalled:2},st={};
  const tick=()=>reverseForRoom(plan,nav,track,car,[front],st,.05);
  assert.ok(tick());
  car.position.z-=.6;
  plan.backup.elapsed=4;
  assert.ok(tick());
  assert.equal(st.reverseRequest,true);
  plan.backup.elapsed=9;
  assert.ok(tick());
  assert.equal(st.reverseRequest,false);
  assert.equal(plan.backup,null);
});
