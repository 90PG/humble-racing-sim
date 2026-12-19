import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorldRecorder, firstWorldDivergence} from '../src/js/world/road-network/world-replay.mjs';

function state(tick, entities = [{id:'bus-21',generation:1,x:tick,z:0}]) {
  return {room:'anonymous-fixture',round:1,tick,role:'host',mapVersion:'fixture-v1',environmentVersion:1,
    roadLayer:0,players:[{id:'a',x:0,z:0},{id:'b',x:600-tick*2,z:0}],entities};
}

test('recorder is opt-in and samples every 60 ticks plus lifecycle events', () => {
  const off = createWorldRecorder();
  for (let tick=0;tick<=120;tick++) off.record(state(tick));
  assert.deepEqual(off.records(), []);
  const recorder = createWorldRecorder({enabled:true});
  for (let tick=0;tick<=120;tick++) recorder.record(state(tick), tick===23?'spawn':undefined);
  assert.deepEqual(recorder.records().map(row=>[row.tick,row.reason]), [[0,'sample'],[23,'spawn'],[60,'sample'],[120,'sample']]);
  recorder.setEnabled(false);
  recorder.record(state(180), 'collision');
  assert.equal(recorder.records().length, 4);
});

test('compare common interest at the same tick, independent of order, camera and local quality', () => {
  const left=state(60,[{id:'z',x:9,z:0},{id:'bus-21',x:2,z:0}]);
  const right={...left,role:'replica',entities:[...left.entities].reverse(),camera:{yaw:2},quality:'low'};
  assert.equal(firstWorldDivergence([left],[right]), null);
  right.entities.push({id:'far',x:9000,z:0});
  assert.equal(firstWorldDivergence([left],[right], {interest:()=>false}), null);
});

test('report first tick and entity for duplicates, lost deletion and stale environment', () => {
  const original=[state(0),state(60),state(120,[])];
  const duplicate=structuredClone(original);
  duplicate[1].entities.push({...duplicate[1].entities[0]});
  assert.deepEqual(firstWorldDivergence(original,duplicate), {tick:60,entity:'bus-21',reason:'duplicate'});
  const lost=structuredClone(original);lost[2].entities=state(120).entities;
  assert.deepEqual(firstWorldDivergence(original,lost), {tick:120,entity:'bus-21',reason:'entity'});
  const stale=structuredClone(original);stale[1].environmentVersion=0;
  assert.deepEqual(firstWorldDivergence(original,stale), {tick:60,entity:null,reason:'environmentVersion'});
});

test('record immutable snapshots and report missing ticks and identity generations', () => {
  const recorder=createWorldRecorder({enabled:true});const input=state(0);recorder.record(input);
  input.entities[0].x=999;
  assert.equal(recorder.records()[0].entities[0].x,0);
  assert.deepEqual(firstWorldDivergence([state(0),state(60)],[state(0)]),{tick:60,entity:null,reason:'missingTick'});
  const changed=state(0);changed.entities[0].generation=2;
  assert.deepEqual(firstWorldDivergence([state(0)],[changed]),{tick:0,entity:'bus-21',reason:'entity'});
});

test('lifecycle events at the same tick and snapshots in different rounds stay distinct', () => {
  const spawn={...state(60),reason:'spawn'};
  const removed={...state(60,[]),reason:'remove'};
  const next={...state(60),round:2,reason:'sample'};
  const changed=structuredClone(spawn);changed.entities[0].x++;
  assert.deepEqual(firstWorldDivergence([spawn,removed,next],[changed,removed,next]),
    {tick:60,entity:'bus-21',reason:'entity'});
});

test('player divergence is reported in stable identity order', () => {
  const original=state(60), changed=structuredClone(original);
  changed.players.reverse();
  assert.equal(firstWorldDivergence([original],[changed]),null);
  changed.players.find(player=>player.id==='b').x++;
  assert.deepEqual(firstWorldDivergence([original],[changed]),{tick:60,entity:'b',reason:'player'});
});

test('fixed approach, meeting and separation replay finds injected faults at their first tick', () => {
  const host=createWorldRecorder({enabled:true}), replica=createWorldRecorder({enabled:true});
  for(let tick=0;tick<=600;tick++) {
    const snapshot=state(tick);
    snapshot.players[1].x=600-tick*2;
    const event=({1:'spawn',210:'window',300:'collision',480:'remove'})[tick];
    if(tick>=480)snapshot.entities=[];
    host.record(snapshot,event);
    replica.record({...snapshot,role:'replica',quality:'low',camera:{yaw:Math.PI}},event);
  }
  const original=host.records(), copied=replica.records();
  assert.equal(firstWorldDivergence(original,copied),null);
  const fault=copied.find(row=>row.tick===300);
  fault.entities.push({...fault.entities[0]});
  assert.deepEqual(firstWorldDivergence(original,copied),{tick:300,entity:'bus-21',reason:'duplicate'});
  assert.ok(original.find(row=>row.tick===210&&row.reason==='window'));
  assert.ok(original.find(row=>row.tick===480&&row.reason==='remove'));
});

test('legacy traffic entry records map windows and honors the recorder switch', () => {
  const source=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const recorder=createWorldRecorder({enabled:true});
  const game={worldReplay:recorder,worldReplayRoom:'local-test',worldReplayRound:1,worldReplayTick:60,worldReplayMapVersion:'map-sha',
    car:{position:{x:1,y:2,z:3},trackIndex:0},track:{samples:[{road:0}],roads:[{structure:0}]},
    traffic:{population:[{id:9,x:4,y:2,z:3,speed:1,edge:{road:{id:21,structure:0}}}]}};
  const snapshot=new Function('game','net','NATIONS',source+';return trafficReplaySnapshot;')(game,{on:false},{nz:{version:3}});
  snapshot();
  assert.equal(recorder.records()[0].entities[0].id,9);
  assert.equal(recorder.records()[0].mapVersion,'map-sha');
  game.worldReplayTick=61;snapshot();
  assert.equal(recorder.records().length,1);
  snapshot('window');
  assert.equal(recorder.records()[1].reason,'window');
  recorder.setEnabled(false);
  Object.defineProperty(game,'traffic',{get(){throw Error('disabled logging must not read entities')}});
  snapshot('collision');
  assert.equal(recorder.records().length,2);
});

test('missing lifecycle payload is a divergence even when final entity poses match',()=>{
  const first={...state(60),reason:'lifecycle',events:[{type:'remove',id:8,reason:'arrival'}]};
  const second={...first,events:[]};
  assert.deepEqual(firstWorldDivergence([first],[second]),{tick:60,entity:8,reason:'event'});
});

test('clearing traffic records final deletion state with the original identities',()=>{
  const source=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const recorder=createWorldRecorder({enabled:true});
  const game={worldReplay:recorder,worldReplayRoom:'local-test',worldReplayRound:1,worldReplayTick:60,
    car:{position:{x:1,y:2,z:3},trackIndex:0},track:{samples:[{road:0}],roads:[{structure:0}]},
    traffic:{population:[{id:9,x:4,y:2,z:3}],view:{dispose(){}}}};
  const clear=new Function('game','net','NATIONS',source+';return clearTraffic;')(game,{on:false},{nz:{version:3}});
  clear();
  const row=recorder.records()[0];
  assert.deepEqual(row.entities,[]);
  assert.deepEqual(row.events,[{type:'remove',id:9,reason:'world-clear'}]);
  assert.equal(game.traffic,null);
});

test('normal traffic advancement keeps lifecycle and periodic records at the same tick',()=>{
  const source=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const recorder=createWorldRecorder({enabled:true});
  const track={roam:true,nation:'nz',streets:{traffic:true},samples:[{road:0}],roads:[{structure:0}]};
  const game={worldReplay:recorder,worldReplayRoom:'local-test',worldReplayRound:1,worldReplayTick:59,
    car:{position:{x:1,y:2,z:3},trackIndex:0},track,race:{signalTime:1}};
  game.traffic={track,population:[{id:9,x:4,y:2,z:3}],tick(){
    game.worldReplayEvents.push({type:'spawn',id:9,reason:'departure'});
  }};
  const advance=new Function('game','net','NATIONS','params','settings','demo','worldHour','weather',
    source+';return updateTraffic;')(game,{on:false},{nz:{version:3}},new URLSearchParams(),
    {traffic:'normal'},{on:false},()=>8,null);
  advance(.05);
  assert.deepEqual(recorder.records().map(row=>[row.tick,row.reason]),[[60,'lifecycle'],[60,'sample']]);
  advance(0);
  assert.equal(game.worldReplayTick,60);
  assert.equal(recorder.records().length,2);
  recorder.setEnabled(false);
  game.traffic.tick=()=>{};
  advance(.05);
  assert.equal(recorder.records().length,2);
});

test('a shared simulation clock gives identical records across frame cadences, pause and a window swap',async()=>{
  const {createWorldClock}=await import('../src/js/world/road-network/world-replay.mjs');
  const {WELLINGTON_ROOM}=await import('./fixtures/wellington-room.mjs');
  const a=WELLINGTON_ROOM.samples[0].position;
  function run(fps,role){
    const clock=createWorldClock({round:3,environmentVersion:2});
    const log=createWorldRecorder({enabled:true});
    for(let frame=0;frame<fps*12;frame++){
      clock.paused=frame>=fps*4&&frame<fps*6;
      clock.advance(1/fps,({tick,round,environmentVersion})=>{
        const b={id:1,x:a.x+600-tick*2,z:a.z};
        const reason=({1:'spawn',200:'window',300:'collision',520:'remove'})[tick];
        log.record({...state(tick,tick<520?[{id:84,generation:1,x:a.x+tick/10,z:a.z}]:[]),
          role,round,environmentVersion,players:[{id:0,...a},b],
          events:reason?[{id:84,type:reason}]:[]},reason);
        if(reason&&tick%60===0)log.record({...state(tick),role,round,environmentVersion,players:[{id:0,...a},b]});
      });
    }
    assert.equal(clock.tick,600);
    return log.records();
  }
  const host=run(30,'host'),replica=run(144,'replica');
  assert.equal(firstWorldDivergence(host,replica),null);
  assert.equal(replica.filter(r=>r.reason==='sample').length,10);
  assert.deepEqual(firstWorldDivergence(host,replica.filter(r=>r.reason!=='remove')),
    {tick:520,entity:84,reason:'missingTick'});
});

test('the application records the authoritative tick, layer, environment and all players',()=>{
  const source=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const log=createWorldRecorder({enabled:true});
  const car={position:{x:1,y:2,z:3},trackIndex:0};
  const game={worldReplay:log,worldReplayRoom:'local-test',worldReplayTick:12,
    car,track:{samples:[{road:0}],roads:[{structure:0}]},
    race:{worldTick:120},roadWorld:{clock:{tick:180,round:4,environmentVersion:8},
      players:[{id:1,car},{id:0,car}],mapVersion:'map2',room:'anon'}};
  const snapshot=new Function('game','net',source+';return trafficReplaySnapshot;')(game,{on:true,role:'host'});
  snapshot('window');
  const r=log.records()[0];
  assert.deepEqual([r.tick,r.round,r.environmentVersion,r.room,r.mapVersion],[180,4,8,'anon','map2']);
  assert.deepEqual(r.players.map(p=>p.id),[0,1]);
});
