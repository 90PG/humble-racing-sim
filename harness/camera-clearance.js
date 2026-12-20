#!/usr/bin/env node
'use strict';

// Geometry-level regression checks for third-person camera obstruction.
// Run with `node harness/camera-clearance.js` from the repository root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({
  AbortController,
  Date,
  Math,
  performance,
  window: {},
  innerWidth: 1280,
  innerHeight: 720,
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/vendor/three.js'), 'utf8'), context);
context.game=context;
context.T = context.window.THREE;
context.CITY_TUNNEL_CLEARANCE = 4.4;
context.CITY_TUNNEL_COVER = 4.85;
context.clamp = (value, min, max) => Math.max(min, Math.min(max, value));
context.lerp = (start, end, amount) => start + (end - start) * amount;
context.camera = new context.T.PerspectiveCamera(70, 1280 / 720, 0.1, 800);
context.camera.near = 0.1;
context.track = {cityMap: false, width: 10, gates: [], samples: []};
context.car = {speed: 0, trackIndex: 0};
context.stream = {chunks: new Map()};
context.race = {state: 'racing'};
context.cameraMode = 0;
context.sun = {position: new context.T.Vector3(), target: {position: new context.T.Vector3(), updateMatrixWorld(){}}};
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/presentation/camera/500-camera.js'), 'utf8'), context);

const T = context.T;
const collisionRadius = 0.22;
const boreUp = vm.runInContext('BORE_UP', context);

function addBox(x, y, z, width, height, depth){
  const geometry = new T.BoxGeometry(width, height, depth);
  const position = new T.Vector3(x, y, z);
  geometry.computeBoundingBox();
  context.stream.chunks.set(`${x}:${y}:${z}`, {ctx: {cameraStructures: [{geometry, position}]}});
  return geometry.boundingBox.clone().translate(position);
}

function assertOutsideBox(position, bounds, description){
  const closest = new T.Vector3(
    context.clamp(position.x, bounds.min.x, bounds.max.x),
    context.clamp(position.y, bounds.min.y, bounds.max.y),
    context.clamp(position.z, bounds.min.z, bounds.max.z),
  );
  assert.ok(position.distanceTo(closest) >= collisionRadius - 0.015, description);
}

function place(desired, anchor){
  vm.runInContext('cameraSnap=true', context);
  context.placeExternalCamera(desired, anchor, 1 / 60, 6, true);
  return context.camera.position.clone();
}

function constrainAttachedCamera(desired, anchor){
  context.camera.position.copy(desired);
  context.anchorForTest = anchor;
  vm.runInContext('constrainCameraPosition(camera.position, anchorForTest, true)', context);
  delete context.anchorForTest;
  return context.camera.position.clone();
}

for(const [x, z] of [[0, 0], [420, -730], [179599.84, -50579.77]]){
  context.stream.chunks.clear();
  const roof = addBox(x, 3.5, z - 4, 18, 0.4, 18);
  const anchor = new T.Vector3(x, 1.05, z);
  const desired = new T.Vector3(x, 4.3, z - 8);
  assertOutsideBox(place(desired, anchor), roof, `camera crossed a roof at ${x},${z}`);

  context.stream.chunks.clear();
  const firstPersonRoof = addBox(x, 3.5, z - 4, 18, 0.4, 18);
  assertOutsideBox(constrainAttachedCamera(desired, anchor), firstPersonRoof,
    `camera crossed a roof in attached mode at ${x},${z}`);
}

context.stream.chunks.clear();
const wall = addBox(97, 4, -14, 0.4, 8, 12);
const wallAnchor = new T.Vector3(100, 1.05, -10);
const wallDesired = new T.Vector3(92, 4, -18);
assertOutsideBox(place(wallDesired, wallAnchor), wall, 'camera crossed a side wall');

context.stream.chunks.clear();
const freeAnchor = new T.Vector3(-250, 1.05, 180);
const freeDesired = new T.Vector3(-255, 4.3, 172);
const freePosition = place(freeDesired, freeAnchor);
assert.ok(freePosition.distanceTo(freeDesired) < 1e-6, 'unobstructed camera offset changed');

for(const [x, z, tangent, right] of [
  [208776, 97823, new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)],
  [-183620, 199121, new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1)],
]){
  context.track.cityMap = true;
  context.track.spatial = {maxSpan:6};
  context.track.roads = [{structure:-1,boreEnds:[0,10],_start:0,_end:10}];
  context.track.samples = Array.from({length:11},(_,i)=>({
    p: new T.Vector3(x, 8, z).addScaledVector(tangent,(i-5)*6), t: tangent, r: right,
    w: 10, level: -6, road: 0,
  }));
  context.citySamplesNear = ()=>context.track.samples.map((_,i)=>i);
  context.car.trackIndex = 0;
  context.stream.chunks.clear();
  const anchor = new T.Vector3(x, 9.05, z);
  const desired = new T.Vector3(x,25,z).addScaledVector(tangent,-12).addScaledVector(right,6);
  const position = place(desired, anchor);
  assert.ok(position.y <= 8 + boreUp + 1e-6, `camera exceeded a lined bore at ${x},${z}`);
  const relative = position.clone().sub(anchor);
  assert.ok(Math.abs(relative.dot(tangent)+12)<1e-5,'longitudinal camera arm was snapped to a station');
  assert.ok(relative.dot(right)<=5.51,'camera left the side wall');
  context.groundHeight=()=>28;
  context.car.speed=24;
  context.car.yaw=Math.atan2(tangent.x,tangent.z);
  context.race.cameraMode=0;
  vm.runInContext('cameraSnap=true',context);
  let previous;
  for(let frame=0;frame<120;frame++){
    const distance=-13+frame*.4;
    context.car.position=new T.Vector3(x,8,z).addScaledVector(tangent,distance);
    context.car.trackIndex=Math.round(distance/6)+5;
    context.updateCamera(1/60);
    const current=context.camera.position;
    if(previous)assert.ok(previous.distanceTo(current)<.41,'camera jumped when changing nearest station');
    assert.ok(current.y<=8+boreUp,'terrain above tunnel raised camera');
    previous=current.clone();
  }
  const upper=place(new T.Vector3(x,28,z),new T.Vector3(x,25,z));
  assert.equal(upper.y,28,'upper road camera was captured by tunnel');
  context.track.roads[0].clearance=2.65;
  for(const s of context.track.samples)s.rightVerge=.1;
  const low=place(desired,anchor);
  assert.ok(low.y<=10.101,'low roof ignored');
  assert.ok(low.clone().sub(anchor).dot(right)<=4.51,'narrow side exceeded');
  context.groundHeight=(px,pz)=>Math.abs((px-x)*tangent.x+(pz-z)*tangent.z)<=30?28:8;
  const roof=addBox(x,10.85,z,tangent.x?60:12,.4,tangent.z?60:12);
  for(const dir of [-1,1]){
    context.car.yaw=Math.atan2(dir*tangent.x,dir*tangent.z);
    vm.runInContext('cameraSnap=true',context);
    let last,covered=0;
    for(let frame=0;frame<=300;frame++){
      context.car.position=new T.Vector3(x,8,z).addScaledVector(tangent,dir*(frame*.4-55));
      context.updateCamera(1/60);
      const current=context.camera.position;
      if(last)assert.ok(Math.abs(last.y-current.y)<.12,'abrupt change at a low portal');
      assertOutsideBox(current,roof,'camera entered the headwall');
      const along=current.clone().sub(new T.Vector3(x,8,z)).dot(tangent);
      if(Math.abs(along)<30){
        assert.ok(current.y<=10.101,'low portal did not constrain the view');
        covered++;
      }
      last=current.clone();
    }
    assert.ok(covered>=145&&last.y>11.4,'camera failed to cross and recover');
    const outside=new T.Vector3(x,11.5,z).addScaledVector(tangent,dir*34);
    const upperAnchor=outside.clone().addScaledVector(tangent,-dir*7);
    upperAnchor.y=15;
    const above=outside.clone();above.y=17;
    assert.equal(place(above,upperAnchor).y,17,'portal lowered the overpass camera');
    const cross=outside.clone().addScaledVector(right,7);cross.y=9;
    assert.equal(place(outside,cross).y,11.5,'portal lowered a crossing street camera');
  }
}

console.log('Camera clearance checks passed at multiple coordinates and road orientations.');
