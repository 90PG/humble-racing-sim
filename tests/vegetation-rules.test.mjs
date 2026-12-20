import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {polygonClearance,insideRotatedBox,landTreeDensity} from '../src/js/world/streaming/vegetation-rules.mjs';

const rect=(x,z,w,h)=>[x,z,x+w,z,x+w,z+h,x,z+h];
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ≠ '+expected);

test('vegetation polygons report signed distance and preserve holes',()=>{
  const outer=rect(0,0,20,20),hole=rect(7,7,6,6);
  close(polygonClearance(2,10,[outer]),-2);
  close(polygonClearance(-2,10,[outer]),2);
  close(polygonClearance(10,10,[outer,hole]),3);
  close(polygonClearance(5,10,[outer,hole]),-2);
  close(polygonClearance(22,10,[outer,hole],20,0),-2);
});

test('building checks use the rotated footprint and a small margin',()=>{
  const box=[0,0,4,2,8,Math.PI/2];
  assert.equal(insideRotatedBox(.9,0,box),true);
  assert.equal(insideRotatedBox(1.1,0,box),false);
  assert.equal(insideRotatedBox(1.1,0,box,.2),true);
  assert.equal(insideRotatedBox(0,2.1,box),false);
});

test('forest density forms clearings and soft edges while orchards stay regular',()=>{
  assert.equal(landTreeDensity(0,100,.5),0);
  close(landTreeDensity(1,18,.5),.68);
  close(landTreeDensity(1,0,.5),.68*.4);
  assert.ok(landTreeDensity(1,18,.9)>landTreeDensity(1,18,.1));
  close(landTreeDensity(3,18,.1),landTreeDensity(3,18,.9));
  close(landTreeDensity(8,18,.5),.16);
});

test('exact land classification returns its type and distance to the edge',()=>{
  const source=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
  const tile=fs.readFileSync('src/js/world/streaming/212-stream-tile.js','utf8');
  const ctx={TILE:160,T:{Color:class{}},RallyRuntime:{polygonClearance}};
  vm.runInNewContext([
    tile.match(/const tileKey=.*/)[0],
    source.slice(source.indexOf('function cityLandIndex'),source.indexOf('function makeNationWorld'))
  ].join('\n'),ctx);
  const land=ctx.cityLandIndex([
    [0,rect(0,0,100,100)],
    [1,rect(20,20,40,40)]
  ],[{k:'face'},{k:'water'}]);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.cityLandInfoAt(land,10,10))),{id:0,edge:10});
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.cityLandInfoAt(land,30,30))),{id:1,edge:10});
  assert.equal(ctx.cityLandInfoAt(land,110,10).id,-1);
  assert.equal(ctx.cityLandInfoAt(null,10,10).id,-1);
});
