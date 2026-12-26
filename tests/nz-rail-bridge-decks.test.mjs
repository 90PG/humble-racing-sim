import test from 'node:test';
import assert from 'node:assert/strict';
import {nzRailIndex,nzRailTile} from '../src/js/world/streaming/nz-rail.mjs';

function bridgeProfiles(elevation){
  const railData={format:'NZRL1',lines:[[904075303,1,1067,0,100,20,100,140]]};
  const index=nzRailIndex(railData,160);
  const tile={ix:0,iz:0,x0:0,z0:0};
  return nzRailTile(index,tile,{
    terrain:()=>-0.5,ground:()=>-0.5,crossing:()=>-Infinity,elevation
  });
}

test('Wellington wharf rail bridge uses measured LiDAR deck profile instead of dropping to sea level',()=>{
  const result=bridgeProfiles(()=>undefined);
  assert.deepEqual(Object.fromEntries(result.profiles)[904075303],[8.65,8.35,true]);
  const ys=Array.from(result.pos).filter((_,i)=>i%3===1);
  assert.ok(ys.length>0);
  assert.ok(Math.min(...ys)>7,`rail bridge drops too low: ${Math.min(...ys)}`);
});

test('surveyed rail bridge profiles still override the static fallback',()=>{
  const result=bridgeProfiles(()=>[9.2,9.3,95]);
  assert.deepEqual(Object.fromEntries(result.profiles)[904075303],[9.2,9.3,true]);
});
