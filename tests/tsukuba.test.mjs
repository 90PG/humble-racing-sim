import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {clamp,lerp,smooth} from '../src/js/simulation/math.mjs';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const world=name=>read('js/world/'+name+'.js');
const source=['track/040-route-circuit','track/110-track','153-tsukuba',
  '154-tsukuba-course','155-tsukuba-facilities'].map(world).join('\n');

// 碰撞和净空检查使用游戏的 Three.js 网格，不需要 WebGL 或浏览器字体。
function build(roam,quality){
  const ctx=new Proxy({measureText:()=>({width:180})},{get:(o,k)=>o[k]??(()=>{})});
  const group=new T.Group(),game={stageGroup:group,renderer:{capabilities:{getMaxAnisotropy:()=>4}}};
  const rails=[],stream={},roads=[];
  const env={game,T,clamp,lerp,smooth,settings:{quality},obstacles:rails,ROAM_ROADS:roads,
    TERRAIN_DIVISIONS:180,TERRAIN_SIZE:1200,CIRCUIT_VENUES:{tsukuba:{model:'tc2000'}},
    document:{createElement:()=>({getContext:()=>ctx})},cityApi:{terrain:()=>0},
    xform:(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z),
    buildRoad(){},buildTerrain(){game.track.terrainContact={getY:()=>2.5}},
    buildScenery(){},placeLake(){},baseHeight:(x,z)=>game.stageDef.base(x,z),
    streamAddObstacles(c){rails.push(...c.obs)},streamRemoveObstacles(){rails.length=0},
    disposeSceneGroup(g){g.removeFromParent()}};
  const stages=world('track/020-default-stages');
  const stage=stages.slice(stages.indexOf("{id:'tsukuba'"),stages.indexOf('// Manfeild'));
  const api=vm.runInNewContext(read('data/nation-tracks.js')+'\n'+source+
    '\n;({makeTrack,streamTsukuba,buildTsukuba,tsukubaRoute,segDistSq,stage:['+stage+'][0],course:NATION_TRACKS.japan.find(t=>t.id==="tsukuba")})',env);
  if(!roam){
    game.stageDef=api.stage;
    api.makeTrack(api.stage);
    api.buildTsukuba(group);
    return {game,group,rails,api};
  }
  const {loop,width}=api.course;
  const samples=[];
  let length=0;
  for(let i=0;i<=loop.length;i++){
    const [x,z]=loop[i%loop.length],p=new T.Vector3(x,.16,z);
    if(i)length+=samples.at(-1).p.distanceTo(p);
    const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
    samples.push({p,length,t:new T.Vector3(b[0]-a[0],0,b[1]-a[1]).normalize()});
  }
  game.track={samples,gates:[],width};
  roads.push({id:11000000000,_start:0,_end:samples.length-1,_ri:0});
  api.streamTsukuba(stream,...api.course.start);
  return {game,group,rails,api,stream};
}

for(const roam of [false,true])test('Tsukuba '+(roam?'Japan':'RT01')+' leaves the racing surface clear',()=>{
  const {game,group,rails,api,stream}=build(roam,roam?'low':'high');
  const {samples,width,gates}=game.track;
  assert.ok(rails.length>0);
  assert.equal(gates.length,2);
  for(const {x,z,r,rail:h} of rails){
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1].p,b=samples[i].p;
      if(Math.abs(x-a.x)>30||Math.abs(z-a.z)>30)continue;
      const d=Math.sqrt(api.segDistSq(x-h.x,z-h.z,x+h.x,z+h.z,a.x,a.z,b.x,b.z));
      assert.ok(d-r>width/2+.45,'rail over pavement near sample '+i);
    }
    if(roam){
      const gap=Math.sqrt(api.segDistSq(x-h.x,z-h.z,x+h.x,z+h.z,217489.9,36093.4,217453,36085));
      assert.ok(gap-r>4.15,'rail across the 8 m access road');
    }
  }
  group.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const gate of gates){
    const {sin,cos}=gate.userData;
    for(const d of [-5.8,0,5.8]){
      ray.set(gate.position.clone().add(new T.Vector3(d*cos,.2,-d*sin)),new T.Vector3(0,1,0));
      const hit=ray.intersectObject(group,true)[0];
      assert.ok(hit&&hit.distance>3.35&&hit.distance<10,'overhead clearance at '+d);
    }
  }
  if(roam){
    const n=rails.length;
    api.streamTsukuba(stream,0,0);
    assert.equal(group.children.length+rails.length+game.track.gates.length,0);
    for(let j=0;j<2;j++)api.streamTsukuba(stream,...api.course.start);
    assert.equal(group.children.length,1);
    assert.equal(rails.length,n);
    assert.equal(game.track.gates.length,2);
  }else{
    assert.ok(Math.abs(game.track.length-2045)<.2);
    const {p,r}=samples[0];
    for(const [name,side] of [['Main grandstand',1],['Pit garages',-1],['Control tower',-1]]){
      const center=new T.Box3().setFromObject(group.getObjectByName(name)).getCenter(new T.Vector3());
      assert.ok(center.sub(p).dot(r)*side>width/2,name+' on the wrong side of the track');
    }
  }
});
