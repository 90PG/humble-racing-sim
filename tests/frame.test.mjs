import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameLoop,scheduleFrame} from '../src/js/application/frame.mjs';

test('animation and timer callbacks can win in either order, once per frame',()=>{
  for(const first of ['animation','timer']){
    let animation,timer;
    const fired=[],cancelled=[];
    scheduleFrame(t=>fired.push(t),50,{
      requestAnimationFrame(fn){animation=fn;return 8},
      setTimeout(fn){timer=fn;return 11},
      clearTimeout:id=>cancelled.push(id),
      cancelAnimationFrame:id=>cancelled.push(id),
      performance:{now:()=>80}
    });
    if(first==='timer')timer();
    animation(60);
    timer();
    assert.deepEqual(fired,[first==='timer'?80:60]);
    assert.deepEqual(cancelled,[11,8]);
  }
});

function loop(){
  const steps=[],errors=[],frames=[];
  const log=name=>()=>steps.push(name);
  const scene={};
  for(const name of ['weather','props','visual','particles','camera','audio','hud','shadow','render'])scene[name]=log(name);
  const services={
    scene,now:0,input:{update:log('input'),end:log('end')},shortcuts:log('keys'),
    race:{state:'racing',update:dt=>steps.push(dt)},
    meter:{time:(_,fn)=>fn(),tick(){}},
    pausedByHost:()=>false,
    replay:{active:false,capture:log('capture'),tick:log('replay')},
    stream:{preview:log('preview'),update:(_,budget)=>steps.push('stream '+budget)},
    schedule:fn=>frames.push(fn),onError:error=>errors.push(error)
  };
  createFrameLoop(services)();
  return {services,steps,errors,frames,tick:now=>frames.shift()(now)};
}

test('pause keeps map loading, replay renders with no live stepping or capture',()=>{
  const {services,steps,tick}=loop();
  services.race.state='paused';
  tick(10);
  assert.deepEqual(steps.splice(0),['input','keys','stream 14','end']);
  services.replay.active=true;
  tick(20);
  assert.deepEqual(steps.splice(0),['replay','camera','preview','shadow','render','end']);
  services.replay.active=false;
  services.race.state='racing';
  tick(1000);
  assert.deepEqual(steps,['input','keys',.05,'weather','visual','capture','props','camera','stream 6',
    'particles','audio','hud','shadow','render','end']);
});

test('a render or input cleanup error cannot terminate the loop',()=>{
  const {services,errors,frames,tick}=loop();
  services.scene.render=()=>{throw Error('render')};
  services.input.end=()=>{throw Error('cleanup')};
  tick(100);
  assert.deepEqual(errors.map(e=>e.message),['render','cleanup']);
  assert.equal(frames.length,1);
});

test('the local road map leaves the shared simulation running while rendering stays frozen',()=>{
  const {services,steps,tick}=loop();
  services.race.state='paused';
  services.race.personalMap=true;
  tick(20);
  assert.deepEqual(steps,['input','keys',.02,'stream 14','end']);
});
