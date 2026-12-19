import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const renderer=file=>read('js/presentation/three-renderer/'+file);
const origin=new T.Vector3(179599.839785,151.1,-50579.772669);

test('a long navigation ribbon keeps its width, arrow count and shared ends at a distant location',()=>{
  // The first seam coincides with the arrow at station 20.
  const points=Array.from({length:63},(_,i)=>origin.clone().add(new T.Vector3(0,0,i*25.6)));
  const nav={points,route:points.map((_,i)=>i),hd:points.map(()=>0)};
  const game={track:{cityMap:true,roadOf:points.map(()=>1)},stageGroup:new T.Group()};
  const api=vm.runInNewContext(renderer('166-nav-ribbon')+';({navBuildRibbon,navRemoveRibbon})',
    {T,nav,game,asset:(_,make)=>make()});
  api.navBuildRibbon();
  const chunks=nav.mesh.children;
  assert.ok(chunks.length>1);
  let triangles=0,arrows=0,disposed=0,previous;
  for(const mesh of chunks){
    const geo=mesh.geometry,p=geo.attributes.position;
    geo.addEventListener('dispose',()=>disposed++);
    triangles+=geo.index.count/3;
    const vertex=i=>new T.Vector3().fromBufferAttribute(p,i).add(mesh.position);
    let n=0;
    while(n<p.count&&Math.abs(p.getY(n)-origin.y-.056)<.001){
      assert.ok(Math.abs(vertex(n).distanceTo(vertex(n+1))-1.1)<.0001);
      assert.ok(Math.abs(p.getZ(n))<540);
      n+=2;
    }
    if(previous)assert.ok(previous.distanceTo(vertex(0))<.0001);
    previous=vertex(n-2);
    arrows+=(p.count-n)/3;
  }
  assert.equal(arrows,4);
  assert.equal(triangles,2*(points.length-1)+arrows);
  api.navRemoveRibbon();
  assert.equal(disposed,chunks.length);
  assert.equal(game.stageGroup.children.length,0);
});

test('rain, snow and wheel spray stay in place when the camera origin moves',()=>{
  const car={position:origin.clone(),velocity:new T.Vector3(0,0,20),spec:{tw:1.6,wheelbase:2.7,wdF:.5},
    speed:20,lateral:0,wheelspin:0};
  const game={car,camera:{position:origin.clone()},scene:new T.Scene()},weather={snowFraction:0};
  const system=vm.runInNewContext(renderer('470-particles')+';makeParticles()',{
    T,game,weather,settings:{quality:'high'},smooth:x=>Math.max(0,Math.min(1,x)),lerp:(a,b,t)=>a+(b-a)*t
  });
  system.emit(car,new T.Vector3(0,0,1),new T.Vector3(1,0,0),'wet',.1);
  system.rain(.1,1);
  weather.snowFraction=1;
  system.rain(.1,1);
  system.update(.02);
  const positions=()=>game.scene.children.map(mesh=>{
    assert.ok(mesh.visible);
    const p=mesh.geometry.attributes.position;
    const i=mesh===game.scene.children[2]?60:0;
    const v=new T.Vector3().fromBufferAttribute(p,i);
    assert.ok(Math.abs(v.x)<50&&Math.abs(v.z)<50);
    return v.add(mesh.position);
  });
  const before=positions();
  assert.equal(before.length,3);
  game.camera.position.add(new T.Vector3(2.123,1,-3.456));
  system.update(0);
  positions().forEach((p,i)=>assert.ok(before[i].distanceTo(p)<.00001));
});
