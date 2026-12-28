import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clamp,lerp} from '../src/js/simulation/math.mjs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const shops=new Function('T',read('js/world/062-wellington-landmarks.js')+';return WELLINGTON_SHOPS')(T);
const mount=new Function('T','game','groundHeight','clamp','lerp',`
  const CITY_TUNNEL_CLEARANCE=4.4,stream=null;
  ${read('js/presentation/camera/500-camera.js')}
  return {updateCamera,cameraGround};
`);

function scene(name,position,yaw,terrain,origin={x:0,z:0},rotation=0){
  const site=shops.find(s=>s.n.startsWith(name));
  const parkingDeck=site.parkingContact(origin,rotation,site.datumY);
  const camera=new T.PerspectiveCamera(65,1207/1356,.1,800);
  const car={position,yaw,speed:0};
  const game={camera,car,track:{cityMap:true,parkingDeck,gates:[]},race:{cameraMode:0},sun:new T.DirectionalLight()};
  return {camera,car,...mount(T,game,()=>terrain,clamp,lerp)};
}

function stationary({camera,updateCamera},fps){
  updateCamera(1/fps);
  const first=camera.position.clone();
  for(let i=0;i<fps*2;i++){
    updateCamera(1/fps);
    assert.ok(first.distanceTo(camera.position)<1e-6,'camera moved with stationary car at '+fps+' fps');
  }
  return first;
}

test('Thorndon B1 chase view stays above the parked cars and below the lights',()=>{
  const origin={x:165512.8673,z:-23253.5287};
  for(const fps of [30,60,120]){
    const p=new T.Vector3(165515.48,13.8,-23195.74);
    const view=scene('New World Thorndon',p,29*Math.PI/180,17.81,origin,-.04829755);
    const camera=stationary(view,fps);
    assert.ok(Math.abs(camera.y-p.y-3.25)<1e-6);
    assert.ok(Math.abs(Math.hypot(camera.x-p.x,camera.z-p.z)-7.3)<1e-6);
  }
});

test('low ceilings in stacked garages constrain a stable chase view',()=>{
  for(const [name,x,y,z,rise] of [
    ['Wellington Airport Multi-Level',0,12.94,0,3.14],
    ['Wilson Parking',-10,4.22,19,2.8],
    ['Primeparking',8,8.26,25,3.1],
  ]){
    const p=new T.Vector3(x,y,z);
    const camera=stationary(scene(name,p,0,0),60);
    assert.ok(Math.abs(camera.z-z+7.3)<1e-6,name);
    assert.ok(camera.y>y+1.4&&camera.y<y+rise-.45,name);
  }
});

test('camera clearance follows the occupied level through the Thorndon exit',()=>{
  const p=new T.Vector3(20,13.8,72.5);
  const {cameraGround,car}=scene('New World Thorndon',p,0,17.8);
  function check(x,expected){
    const target=new T.Vector3(x,0,p.z);
    cameraGround(target,p.clone().setY(p.y+1.05),.24,car);
    assert.ok(Math.abs(target.y-expected-.24)<1e-6,[p.y,x,target.y]);
  }
  check(14,13.8);
  p.y=18.35;
  check(14,18.35);
  p.y=23;
  check(14,17.8); // Unrelated road above the garage.
  p.set(36,13.8,72.5);
  check(29,13.8); // Car has left but the camera is still on the apron.
  check(37,17.8);
});

test('camera tracks the Stout ramp in both directions over a full chase distance',()=>{
  const ramp=z=>2.06+3.1*(2+(z-13)/21);
  const p=new T.Vector3(18.5,ramp(23),23);
  const {cameraGround,car}=scene('Primeparking',p,0,0);
  for(const z of [p.z-7.3,p.z+7.3]){
    const target=new T.Vector3(p.x,0,z);
    cameraGround(target,p.clone().setY(p.y+1.05),1.1,car);
    assert.ok(Math.abs(target.y-ramp(z)-1.1)<1e-6);
  }
});
