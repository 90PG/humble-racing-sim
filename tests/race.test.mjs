import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RaceController} from '../src/js/application/race/controller.mjs';
import {showGhost} from '../src/js/presentation/ghost.mjs';

function setup(){
  const calls=[],timers=[],records=[];
  const noop=()=>{};
  const track={
    loop:false,length:100,count:10,startIndex:2,width:8,
    samples:Array.from({length:11},(_,i)=>({
      p:{x:0,z:i*10},r:{x:1,z:0},t:{x:0,z:1},length:i*10
    })),
    checkpoints:[{index:0},{index:5},{index:10}]
  };
  const car={
    position:{x:0,y:0,z:0},yaw:0,trackIndex:0,speed:8,
    reset(i){this.trackIndex=i??this.trackIndex;this.position.z=this.trackIndex*10}
  };
  const services={
    after:fn=>timers.push(fn),
    world:{
      track,car,stage:{tag:'run'},fast:true,warm:noop,resetReplay:noop,
      drive(){calls.push('drive')},nextStage(){calls.push('next')}
    },
    view:{
      intro:()=>'',format:String,delta:()=>'',open:noop,message:noop,split:noop,reset:noop,
      tick:noop,countdown:noop,pause:noop,hideMenu:noop,ghost:()=>0,stage:noop,race:noop,
      results(){calls.push('results')}
    },
    grid:{dispose:noop,build:()=>null,go:noop},
    driver:{on:false,nextT:0},
    lesson:{active:false,exit:noop,update:noop},
    audio:{pause:noop,resume:noop,beep:noop},
    records:{time:()=>null,splits:()=>null,save:(...args)=>{records.push(args);return true}},
    roam:{advance:()=>false,inWater:()=>true,navigate:noop},
    network:{on:false,guest:false,frame:noop,menuPause:noop}
  };
  const race=new RaceController(services);
  const cross=(i,time,x=0)=>{
    car.position.x=x;
    car.trackIndex=i;
    car.position.z=i*10+1;
    race.time=time;
    race.updateCheckpoints(x,i*10-1);
  };
  return {race,services,track,car,cross,records,timers,calls};
}

test('countdown, pause, reconnect and restart only advance the active round',()=>{
  const {race,services,calls,timers,car}=setup();
  race.start();
  assert.equal(car.trackIndex,2);
  race.pause();
  race.update(1);
  assert.equal(race.countdown,.15);
  assert.equal(race.teleportTo(4),false);
  race.resume();
  race.update(.2);
  assert.equal(race.state,'racing');
  services.network.frozen=true;
  race.update(1);
  assert.equal(race.time,0);
  services.network.frozen=false;
  race.update(.1);
  assert.deepEqual(calls,['drive']);
  race.finish();
  race.finish();
  assert.equal(timers.length,1);
  race.start();
  race.update(.2);
  race.finish();
  timers[0]();
  assert.deepEqual(calls,['drive']);
  timers[1]();
  assert.deepEqual(calls,['drive','results']);
});

test('a paused car change or teleport invalidates a stage, a penalized reset still counts',()=>{
  for(const action of ['swap','teleport','reset']){
    const {race,records,cross}=setup();
    race.start();
    race.update(.2);
    if(action==='reset')race.resetCar();
    else{
      race.pause();
      if(action==='swap'){
        race.markCarChanged();
        race.resume();
      }else{
        assert.equal(race.teleportTo(4),true);
        assert.equal(race.state,'racing');
      }
    }
    cross(5,10);
    cross(10,21);
    assert.equal(race.state,'finished');
    if(action==='reset'){
      assert.equal(records[0][0],24);
      assert.deepEqual(records[0][1],[13,24]);
    }else assert.equal(records.length,0);
    race.start();
    assert.equal(race.stageInvalid,false);
    assert.equal(race.carSwitched,false);
    assert.equal(race.penalty,0);
  }
});

test('an armed out lap starts timing only once and invalidation lasts for one lap',()=>{
  const {race,track,cross,records}=setup();
  track.loop=true;
  race.start();
  race.update(.2);
  cross(5,1);
  cross(10,2);
  assert.equal(race.outLap,false);
  assert.equal(race.lap,1);
  assert.equal(race.nextCp,1);
  race.pause();
  race.markCarChanged();
  race.resume();
  cross(5,12);
  cross(10,22);
  assert.equal(records.length,0);
  cross(5,32);
  cross(10,43);
  assert.equal(records.length,1);
  assert.equal(records[0][0],21);
  assert.deepEqual(records[0][1],[10,21]);
});

test('lessons and grids never read or write time trial results',()=>{
  for(const mode of ['lesson','grid']){
    const {race,track,services,cross,records}=setup();
    track.loop=true;
    services.records.time=services.records.splits=()=>assert.fail('read personal record');
    if(mode==='grid')services.grid.build=()=>({list:[],raceLaps:3});
    else services.lesson.active=true;
    race.start();
    race.update(.2);
    assert.equal(race.canTeleport(),mode!=='lesson');
    cross(10,1);
    cross(5,10);
    cross(10,23);
    assert.equal(race.lastLap,22);
    assert.equal(records.length,0);
  }
});

test('roaming does not count race time or carry water exposure across teleports',()=>{
  const {race,track}=setup();
  track.roam=track.land=true;
  race.start();
  race.update(.4);
  assert.equal(race.time,0);
  assert.equal(race.signalTime,.4);
  assert.equal(race.trip,3.2);
  assert.equal(race.waterTime,.4);
  race.pause();
  assert.equal(race.teleportTo(-1),false);
  assert.equal(race.state,'paused');
  assert.equal(race.teleportTo(3),true);
  assert.equal(race.state,'racing');
  race.update(.3);
  assert.equal(race.signalTime,.7);
  assert.equal(race.waterTime,.3);
  assert.equal(race.lapInvalid,false);
});

test('a ferry landing resets the car without advancing the player until docking ends',()=>{
  const {race,track,services}=setup();
  track.roam=true;
  race.start();
  race.pause();
  assert.equal(race.teleportTo(6,{stayPaused:true}),true);
  assert.equal(services.world.car.trackIndex,6);
  assert.equal(race.state,'paused');
  const trip=race.trip;
  race.update(.4);
  assert.equal(race.trip,trip);
  race.resume();
  race.update(.4);
  assert.equal(race.state,'racing');
  assert.ok(race.trip>trip);
});

test('ghost interpolation follows the short turn across pi and supports reverse seeking',()=>{
  const root={position:{set(x){this.x=x}},rotation:{}};
  const points=[[0,0,0,0,3],[1,10,0,0,-3],[2,20,0,0,0]];
  const i=showGhost({root},points,1.6);
  assert.equal(i,1);
  assert.equal(root.position.x,16);
  assert.equal(showGhost({root},points,.5,i),0);
  assert.equal(root.position.x,5);
  assert.ok(Math.abs(root.rotation.y-Math.PI)<1e-6);
});

test('failure to persist a new record is visible on both kinds of course',()=>{
  for(const loop of [true,false]){
    const {race,track,services,cross}=setup();
    track.loop=loop;
    let split;
    services.view.split=text=>{split=text};
    services.records.save=()=>false;
    race.start();
    race.update(.2);
    if(loop)cross(10,1);
    cross(5,10);
    cross(10,21);
    assert.match(split,/未保存/);
  }
});

test('only a host can settle a network race and an old results timer cannot reopen the menu',()=>{
  const {race,services,timers,calls}=setup();
  services.network.on=services.network.guest=true;
  services.network.id=17;
  services.grid.build=()=>({list:[{finishTime:10}],raceLaps:1});
  race.start();
  race.update(.2);
  race.time=300;
  race.lap=2;
  race.updateRaceFinish();
  assert.equal(race.state,'racing');
  assert.equal(race.finishDeadline,null);
  race.pause();
  const rows=[{id:17,pos:1,fin:300}];
  race.finishRace(rows);
  race.finishRace(rows);
  assert.equal(race.state,'finished');
  assert.equal(timers.length,1);
  race.start();
  timers[0]();
  assert.equal(calls.includes('results'),false);
});

test('road driving skips circuit gates and arrival, including resets and personal maps',()=>{
  const {race,car,services,track,calls}=setup();
  track.roam=true;
  track.checkpoints=[];
  let steps=0,resets=0;
  Object.assign(services.network,{on:true,guest:true,road:true,resetCar(){resets++}});
  services.roam.online=()=>{steps++;return true};
  services.roam.advance=()=>assert.fail('circuit arrival');
  race.start();
  car.trackIndex=7;
  race.resetCar();
  assert.equal(car.trackIndex,7);
  assert.equal(resets,1);
  race.update(.016);
  race.pause();
  race.update(.016);
  services.network.frozen=true;
  race.update(.016);
  assert.equal(steps,2);
  assert.equal(race.time,0);
  assert.equal(race.penalty,0);
  assert.deepEqual(calls,[]);
});
