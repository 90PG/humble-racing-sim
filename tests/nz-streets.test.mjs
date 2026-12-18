import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {nzStreetIndex,nzSignalState,nzSignalSites,nzAttachStops,nzSignalDistance} from '../src/js/world/streaming/nz-streets.mjs';

import {pilotPlan,avoidTraffic,startTurn,reverseForRoom} from '../src/js/application/driver/roam-pilot.mjs';

const index=(lamps=[],signals=[])=>nzStreetIndex({format:'NZST1',lamps,signals});
test('the player passes an empty red signal at the same pace as green',()=>{
  const points=Array.from({length:15},(_,i)=>({x:0,z:20*i,y:0}));
  const track={nation:'nz',roads:[{id:42,rank:4}],samples:points.map(p=>({road:0,p})),roam:true};
  const nav={active:true,route:points.map((_,i)=>i),points,ptr:1,cum:points.map(p=>p.z),hd:points.map(()=>0)};
  const car={position:{x:0,z:19,y:0},yaw:0,yawRate:0,speed:0,spec:{wheelbase:2.5},reset:()=>assert.fail('reset at red')};
  const game={track,car,race:{signalTime:21},input:{state:{}}};
  const source=readFileSync(new URL('../src/js/application/driver/460-ai-drive.js',import.meta.url),'utf8');
  const drive=vm.runInNewContext(source+'\nroamDrive',{game,nav,window:{},wrapA:a=>a,
    clamp:(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),steeringRange:()=>1,
    ROAM_ROADS:track.roads,RallyRuntime:{pilotPlan,avoidTraffic,startTurn,reverseForRoom}});
  nzAttachStops(track,[{way:42,sx:0,sz:23,fx:0,fz:1,controller:0,axes:2,phase:0}]);
  assert.equal(nzSignalDistance(track,nav,car,21),4);
  drive(.05);
  assert.ok(game.input.state.throttle>0);
  assert.equal(game.input.state.brake,0);
  const red={...game.input.state};
  game.race.signalTime=57;
  drive(.05);
  assert.deepEqual(game.input.state,red);
  drive(.05);
  assert.ok(game.input.state.throttle>0);
  assert.equal(game.input.state.brake,0);
});
test('signal distance only considers rendered heads on the upcoming directed segment',()=>{
  const track={roads:[{id:42}],samples:[0,20,40,60].map(z=>({road:0,p:{x:0,z}}))};
  const nav={route:[0,1,2,3],ptr:1,cum:[0,20,40,60]};
  const car={position:{x:1,z:12},speed:15};
  const head={way:42,sx:0,sz:33,fx:0,fz:1,controller:0,axes:2,phase:0};
  const detach=nzAttachStops(track,[head,{...head,walk:true,sz:15},{...head,way:45,sz:17},
    {...head,fz:-1,sz:18},{...head,sx:5,sz:19}]);
  const distance=t=>nzSignalDistance(track,nav,car,t);
  assert.equal(distance(0),Infinity);
  assert.equal(distance(19),Infinity);
  assert.equal(distance(21),21);
  car.speed=3;
  assert.equal(distance(19),21);
  car.position.z=29;
  assert.equal(distance(24),4);
  car.position.z=35;
  nav.ptr=2;
  assert.equal(distance(24),Infinity);
  detach();
  assert.equal(track.signalStops.size,0);
});
test('national lamps have a single owner even at negative coordinates and coincident nodes',()=>{
  const db=index([[7,-.1,-.3,0],[7,1,1,8],[8,-.1,-.3,6],[9,160,0,7.5],[10,161,2,35],
    [11,NaN,1,9],[12,80,4,-3],null]);
  assert.equal(db.count,2);
  assert.deepEqual(db.lamps(-1,-1),[[-.1,-.3,0]]);
  assert.deepEqual(db.lamps(1,0),[[160,0,7.5]]);
  assert.deepEqual(db.lamps(0,0),[]);
  assert.throws(()=>nzStreetIndex({format:'NZRS1',houses:[]}),/Invalid/);
});

test('posted signs face approaching drivers, have one tile owner and never enter the signal controller',()=>{
  const pack={format:'NZST1',lamps:[],signals:[],signs:[
    [31,158,51,'stop',0,'forward',[[11,0]]],
    [32,158,70,'speed',80,'backward',[[11,180]]],
    [33,158,75,'speed',500,'forward',[[11,0]]],
    [34,158,50,'give_way',0,'forward',[[99,0]]]
  ]};
  const db=nzStreetIndex(pack);
  const env={segments:()=>[{id:11,a:{p:{x:158,y:3,z:32}},b:{p:{x:158,y:3,z:100}}}],
    outer:()=>4,clear:()=>true};
  const sites=[0,1].flatMap(ix=>nzSignalSites(db,{ix,iz:0},env));
  assert.equal(sites.length,2);
  const [speed,stop]=sites;
  assert.equal(speed.limit,80);
  assert.ok(speed.x<154&&Math.cos(speed.yaw)>.99);
  assert.ok(stop.x>162&&Math.cos(stop.yaw)<-.99);
  const track={};
  nzAttachStops(track,sites)();
  assert.equal(track.signalStops.size,0);
});

test('a separate speed board uses its own bearing and position, away from the carriageway',()=>{
  const db=nzStreetIndex({format:'NZST1',lamps:[],signals:[],signs:[
    [77,21,43,'speed',70,'0',[],0],[78,22,52,'speed',70,'',[]],[79,21,54,'speed',80,'90',[],90]
  ]});
  const env={segments:()=>[{a:{p:{x:15,z:40,y:3}},b:{p:{x:15,z:60,y:4}},id:99}],clear:()=>true};
  const sites=nzSignalSites(db,{ix:0,iz:0},env);
  assert.equal(sites.length,1);
  assert.deepEqual(sites[0],{id:77,x:21,z:43,y:3.15,yaw:Math.PI,sign:'speed',limit:70});
  assert.deepEqual(nzSignalSites(db,{ix:0,iz:0},{...env,clear:()=>false}),[]);
});

test('signal phases separate crossing directions and walk intervals',()=>{
  const a={controller:0,phase:0,axes:2},b={...a,phase:1},walk={...a,walk:true};
  const sequence=t=>[a,b,walk].map(h=>nzSignalState(h,t));
  assert.deepEqual(sequence(0),[2,0,0]);
  assert.deepEqual(sequence(18),[1,0,0]);
  assert.deepEqual(sequence(21),[0,0,0]);
  assert.deepEqual(sequence(23),[0,2,0]);
  assert.deepEqual(sequence(46),[0,0,2]);
  assert.deepEqual(sequence(54),[0,0,0]);
  assert.deepEqual(sequence(57),sequence(0));
  for(let t=0;t<120;t+=.25)assert.ok(sequence(t).filter(Boolean).length<=1);
  assert.equal(nzSignalState({...a,ramp:true},1),2);
  assert.equal(nzSignalState({...a,ramp:true},2),0);
});

test('a left-hand signal crossing the tile boundary is built once and faces drivers',()=>{
  const db=index([],[[100,158,12,1,'signal','forward',[[18,0,0]],100,1]]);
  const a={p:{x:158,y:11,z:2}},b={p:{x:158,y:11,z:22}};
  const env={segments:()=>[{a,b,id:18}],outer:()=>4,clear:()=>true};
  const sites=(ix,override)=>nzSignalSites(db,{ix,iz:0},{...env,...override});
  assert.deepEqual(sites(0),[]);
  const [s]=sites(1);
  assert.ok(s.x>162&&s.z<12);
  assert.ok(Math.abs(Math.cos(s.yaw)+1)<1e-10);
  assert.equal(s.way,18);
  assert.deepEqual(sites(1,{segments:()=>[{a,b,id:20}]}),[]);
  assert.deepEqual(sites(1,{clear:()=>false}),[]);
});

test('pedestrian-only tags do not create vehicle signals, a dual tag keeps both roles',()=>{
  for(const flags of [2,3]){
    const row=[20,30,70,flags,'','',[[5,0,flags===2?-1:0]],20,flags===2?0:1];
    const db=index([],[row,row]);
    const sites=nzSignalSites(db,{ix:0,iz:0},{
      segments:()=>[{id:5,a:{p:{x:30,y:1,z:68}},b:{p:{x:30,y:2,z:74}}}],
      outer:()=>4,clear:()=>true
    });
    assert.equal(sites.filter(h=>!h.walk).length,flags===2?0:1);
    assert.equal(sites.filter(h=>h.walk).length,2);
    for(const a of sites)for(const b of sites)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1);
  }
});
