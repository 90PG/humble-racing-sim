// 分层手柄触觉仲裁：假执行器记录 playEffect 调用，可控时钟驱动冷却与连续型续期。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHaptics} from '../src/js/application/haptics.mjs';

function rig({throwTrigger=false}={}){
  const calls=[];let t=0;
  const actuator={playEffect(type,opts){
    if(type==='trigger-rumble'&&throwTrigger)throw new Error('not supported');
    calls.push({type,duration:opts.duration,strong:opts.strongMagnitude,weak:opts.weakMagnitude,left:opts.leftTrigger,at:t});
    return Promise.resolve('complete');
  }};
  const pad={connected:true,index:0,id:'DualSense Wireless Controller',mapping:'standard',vibrationActuator:actuator};
  const navigator={getGamepads:()=>[pad]};
  const settings={rumble:true};
  const game={input:{gamepad:pad,state:{brake:0}},race:{state:'racing'},
    car:{speed:0,surface:'tarmac',slip:0,gear:1,shiftT:0,rpm:0,impactSpeed:0,position:{y:0},rb:{v:[0,0,0]}}};
  const h=createHaptics(()=>game,()=>settings,{navigator,performance:{now:()=>t}});
  return {h,calls,game,settings,advance:ms=>{t+=ms}};
}
const rally=game=>{game.car.speed=20;game.car.rpm=0;game.car.surface='tarmac'};

test('collision fires scaled dual-rumble and suppresses the cooldown window',()=>{
  const {h,calls,game,advance}=rig();
  game.car.impactSpeed=9;h.update();
  assert.equal(calls.length,1);
  assert.equal(calls[0].type,'dual-rumble');
  assert.ok(Math.abs(calls[0].strong-.5)<1e-9,String(calls[0]?.strong));
  game.car.impactSpeed=0;h.update();
  assert.equal(calls.length,1); // 一帧至多一条
  advance(50);game.car.impactSpeed=12;h.update();
  assert.equal(calls.length,1,'impact cooldown did not hold');
  advance(200);h.update();
  assert.equal(calls.length,2);
  assert.ok(Math.abs(calls[1].strong-12/18)<1e-9,String(calls[1]?.strong));
});

test('surface rolling scales with surface class and re-arms when expired',()=>{
  const {h,calls,game,advance}=rig();
  rally(game);game.car.surface='gravel';h.update();
  assert.equal(calls[0].duration,240);
  assert.ok(calls[0].strong>.1&&calls[0].strong<=.55,String(calls[0]?.strong));
  game.car.surface='tarmac';advance(300);h.update();
  assert.ok(calls[1].strong<calls[0].strong,'tarmac should rumble less than gravel');
  advance(300);h.update();
  assert.ok(calls.length>=3,'continuous effect did not re-arm');
});

test('slip adds high-frequency roughness on the weak motor',()=>{
  const {h,calls,game,advance}=rig();
  rally(game);game.car.slip=6;h.update();
  assert.ok(calls[0].weak>=.5-1e-9,String(calls[0]?.strong)); // (6-3.5)*.22 → 封顶 .5
  game.car.slip=0;advance(300);h.update();
  assert.ok(calls[1].weak<calls[0].weak,'weak motor should calm down when grip returns');
});

test('engine rpm feeds the weak motor of the continuous channel',()=>{
  const {h,calls,game}=rig();
  game.car.surface='circuit';game.car.speed=2;game.car.rpm=.9;h.update();
  assert.ok(calls[0].weak>=.25,String(calls[0]?.strong));
  assert.ok(calls[0].strong<=.2,String(calls[0]?.strong)); // 低速高转：强马达轻、弱马达重
});

test('gear shift fires once per shift edge (up=low thump, down=high blip)',()=>{
  const {h,calls,game,advance}=rig();
  rally(game);game.car.speed=30;
  game.car.shiftT=.21;game.car.shiftDir=1;h.update();
  const up=calls.find(c=>c.duration===80);
  assert.ok(up&&up.strong===.45&&up.weak===.15,'upshift should thump the strong motor');
  advance(10);h.update();
  assert.equal(calls.filter(c=>c.duration===80).length,1,'shift edge fired repeatedly');
  game.car.shiftT=0;advance(300);h.update();
  game.car.shiftT=.21;game.car.shiftDir=-1;advance(150);h.update();
  const down=calls.filter(c=>c.duration===80);
  assert.equal(down.length,2);
  assert.ok(down[1].strong===.25&&down[1].weak===.55,'downshift should blip the weak motor');
});

test('landing thud fires on touchdown after fast descent',()=>{
  const {h,calls,game,advance}=rig();
  game.car.speed=10;game.car.rb.v[1]=-6;
  h.update();advance(100);h.update();advance(100);h.update(); // 滞空积累（连续型被压制）
  assert.equal(calls.filter(c=>c.duration===240).length,1,'airborne should suppress surface rumble after the lift-off frame');
  game.car.rb.v[1]=0;advance(30);h.update();
  const land=calls.find(c=>c.duration===110);
  assert.ok(land,'landing thud missing');
  assert.ok(land.strong>=.3&&land.strong<=.85,String(land));
});

test('hard braking pulses trigger motors when supported, and gives up when not',()=>{
  const {h,calls,game,advance}=rig();
  rally(game);game.car.speed=30;game.input.state.brake=.8;
  h.update();
  const trig=calls.find(c=>c.type==='trigger-rumble');
  assert.ok(trig,'trigger-rumble not attempted');
  assert.ok(Math.abs(trig.left-.72)<1e-9,String(trig?.left)); // brake*.9
  advance(300);h.update();
  assert.equal(calls.filter(c=>c.type==='trigger-rumble').length,2,'trigger rumble did not re-arm');
  const bad=rig({throwTrigger:true});
  rally(bad.game);bad.game.car.speed=30;bad.game.input.state.brake=.9;
  bad.h.update();bad.advance(300);bad.h.update();bad.advance(300);bad.h.update();
  assert.equal(bad.calls.filter(c=>c.type==='trigger-rumble').length,0,'failed trigger effect must be cached off');
});

test('menu ticks are throttled and kind-shaped',()=>{
  const {h,calls,advance,game}=rig();
  game.race.state='menu';
  h.tick('move');h.tick('move');
  assert.equal(calls.length,1);
  advance(80);h.tick('confirm');
  assert.equal(calls.length,2);
  assert.equal(calls[0].duration,35);
  assert.equal(calls[1].strong,.3);
});

test('settings.rumble=false silences every channel',()=>{
  const {h,calls,settings,game,advance}=rig();
  settings.rumble=false;
  game.car.impactSpeed=9;rally(game);game.input.state.brake=.9;
  h.update();advance(300);h.update();h.tick('confirm');
  assert.equal(calls.length,0);
});

test('non-racing states only allow menu ticks',()=>{
  const {h,calls,game,advance}=rig();
  game.race.state='paused';
  game.car.impactSpeed=9;rally(game);game.input.state.brake=.9;
  advance(1000);h.update();advance(1000);h.update();
  assert.equal(calls.length,0);
});

test('rumble intensity scales both motors without changing duration',()=>{
  const {settings,h,calls}=rig();
  settings.padStrength=.5;
  h.tick('confirm');
  assert.equal(calls[0].strong,.15);
  assert.equal(calls[0].weak,.21);
  assert.equal(calls[0].duration,60);
});

test('motorcycle fork pressure and rear slip drive distinct motors',()=>{
  const {game,h,advance,calls}=rig();
  rally(game);game.car.spec={bike:{}};
  game.car.rb.forkOffset=-.035;
  h.update();
  assert.ok(calls.at(-1).strong>.35);
  advance(300);
  game.car.rb.forkOffset=0;game.car.rearSlip=-.28;
  h.update();
  assert.ok(calls.at(-1).weak>.5&&calls.at(-1).strong<.1);
  advance(300);
  game.car.spec.bicycle=true;
  h.update();
  assert.ok(calls.at(-1).weak<.1);
});
