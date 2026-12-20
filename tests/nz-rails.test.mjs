import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {GameContext} from '../src/js/application/runtime.mjs';

const read=name=>fs.readFileSync(new URL('../src/js/world/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('../../vendor/three')+';return window.THREE')({});
const city=read('road-network/061-city');
const source=[
  read('streaming/200-stream-core'),read('streaming/212-stream-tile'),
  read('road-network/059-openworld-track'),read('road-network/065-nz-highway'),
  city.slice(city.indexOf('function cityEdgeSeparates'),city.indexOf('function cityBlockMaterial'))
].join('\n');

function fixture(branchHeight,access=[],x0=0,z0=0){
  const game=new GameContext(),{COLLISION_CELL}=game.simulation;
  const samples=[],roads=[];
  function road(points,rank){
    const a=samples.length;
    for(const [x,y,z] of points)samples.push({p:{x:x+x0,y,z:z+z0},w:6,r:rank===4?{x:0,z:-1}:{x:1,z:0},level:0,road:roads.length});
    roads.push({_start:a,_end:samples.length-1,rank,structure:0,id:roads.length+1});
  }
  road([[148,0,80],[156,0,80],[164,0,80],[172,0,80]],4);
  if(branchHeight!=null)road([[160,branchHeight,58],[160,branchHeight,80]],6);
  const obstacleGrid=new Map();
  game.track={samples,roads,width:6,nation:'nz',nzShSigns:[],blocks:new Map(),spatial:{maxSpan:22},obstacleGrid};
  const streamState={tiles:new Map(),tileRoot:new T.Group(),obstacleCells:obstacleGrid};
  const api=vm.runInNewContext(source+'\nstream=streamState;({buildNzRoadside,tileUnload})',{
    T,game,streamState,window:{},NZ_SCENIC_ACCESS:access,params:new URLSearchParams(),COLLISION_CELL,CITY_SHOULDER_WIDTH:1.1,
    cityGroundHeight:()=>0,samplesNear:()=>samples.map((_,i)=>i)
  });
  const tiles=[1,0].map(ix=>{
    const tile={ix:ix+Math.floor(x0/160),iz:Math.floor((z0+80)/160),meshes:[],geos:[]};
    api.buildNzRoadside(tile);
    return tile;
  });
  streamState.tileRoot.updateMatrixWorld(true);
  const rails=()=>[...new Set([...obstacleGrid.values()].flat())];
  return {game,rails,tiles,...api};
}

test('a shared fence post and a span crossing the tile boundary each have one owner',()=>{
  const {tiles,rails,tileUnload,buildNzRoadside,game}=fixture();
  const posts=[],spans=[],m=new T.Matrix4();
  for(const t of tiles)for(const mesh of t.meshes)for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    m.premultiply(mesh.matrixWorld);
    const e=m.elements;
    if(Math.abs(e[5]-1.15)<.01)posts.push([e[12],e[14]].join());
    if(Math.abs(e[5]-.07)<.01)spans.push([e[12],e[14]].join());
  }
  assert.equal(posts.length,8);
  assert.equal(new Set(posts).size,8);
  assert.equal(spans.length,6);
  assert.deepEqual(rails().map(o=>[o.x,o.z].join()).sort(),spans.sort());
  tileUnload(tiles[0]);
  assert.deepEqual(rails().map(o=>o.x),[152,152]);
  const reloaded={ix:1,iz:0,meshes:[],geos:[]};
  buildNzRoadside(reloaded);
  assert.equal(rails().length,6);
  tileUnload(tiles[1]);tileUnload(reloaded);
  assert.equal(game.track.obstacleGrid.size,0);
});

test('NZ posts and rails keep sub-millimetre detail across distant tiles while contacts stay in world space',()=>{
  const x0=179520.003,z0=-50720.001;
  const {tiles,rails}=fixture(null,[],x0,z0),m=new T.Matrix4();
  const contacts=rails();
  let posts=0,spans=0;
  for(const t of tiles)for(const mesh of t.meshes)for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    const e=m.elements;
    assert.ok(e[12]>=0&&e[12]<160&&e[14]>=0&&e[14]<160);
    m.premultiply(mesh.matrixWorld);
    if(Math.abs(e[5]-1.15)<.01){
      assert.ok([148,156,164,172].some(x=>Math.abs(x+x0-e[12])<.00002));
      assert.ok(Math.abs(Math.abs(e[14]-z0-80)-4.5)<.00002);
      posts++;
    }else if(Math.abs(e[5]-.07)<.01){
      assert.ok(contacts.some(o=>Math.hypot(o.x-e[12],o.z-e[14])<.00002));
      spans++;
    }
  }
  assert.equal(posts,8);
  assert.equal(spans,6);
  assert.equal(contacts.length,6);
});

test('a scenic entrance clears visible and solid fencing on just one side across tiles',()=>{
  const {tiles,rails}=fixture(null,[{opening:[158,74,162,77]}]);
  assert.equal(rails().length,5);
  assert.deepEqual(rails().filter(o=>o.x===160).map(o=>o.z),[84.5]);
  const m=new T.Matrix4();
  for(const tile of tiles)for(const mesh of tile.meshes)for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    m.premultiply(mesh.matrixWorld);
    const e=m.elements;
    assert(!(e[12]===160&&e[14]===75.5));
  }
});

test('an intersecting branch removes only the obstructing side, with clearance for a separate deck',()=>{
  assert.deepEqual(fixture(0).rails().filter(o=>o.x===160).map(o=>o.z),[84.5]);
  assert.equal(fixture(6).rails().length,6);
});

test('solid rail stops head-on and oblique impacts, permits sliding and ignores other elevations',()=>{
  const {game}=fixture(),sim=game.simulation,sp=sim.CAR_SPECS.c6z06;
  const wheels=sim.vehicleWheels(sp,()=>'tarmac');
  function drive(speed,yaw,y,z=80){
    const car={spec:sp,position:{x:157,y,z},speed,lateral:0,yaw,yawRate:0,steerAngle:0,loadAx:0,loadAy:0,wheelspin:0,reverseHold:0,impactSpeed:0};
    sim.resetPowertrain(car);car.wheelOmega.fill(speed/sp.wheelR);
    for(let i=0;i<24;i++){
      sim.stepVehicleMotion(car,{steer:0,throttle:0,brake:0,handbrake:false},wheels,'tarmac',1/60,
        {manual:true,esc:2,tc:2,abs:true},1,sim.resolveVehicleContacts,()=>({h:y,nx:0,ny:1,nz:0}));
      if(!y)assert.ok(car.position.z>75.5&&car.position.z<84.5);
    }
    return car;
  }
  for(const yaw of [0,Math.PI,.4,-.4]){
    const car=drive(48,yaw,0);
    assert.ok(car.impactSpeed>30);
    assert.equal(car.impactObject,'护栏');
  }
  const brush=drive(19,Math.PI/2-.1,0,83.4);
  assert.ok(brush.impactSpeed>0&&brush.position.x>163);
  for(const y of [-6,6]){
    const car=drive(30,0,y);
    assert.equal(car.impactSpeed,0);
    assert.ok(car.position.z>90);
  }
});
