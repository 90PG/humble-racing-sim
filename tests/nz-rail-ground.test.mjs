import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nzRailIndex,nzRailTile} from '../src/js/world/streaming/nz-rail.mjs';

const TILE=160;
// One east-west ground line through tile (0,0); 6 m subdivision by nzRailTile.
const pack=()=>({format:'NZRL1',lines:[[7,0,1067,0,20,80,140,80]]});
const tile={ix:0,iz:0,x0:0,z0:0};

function build(environment){
  const geometry=nzRailTile(nzRailIndex(pack(),TILE),tile,environment);
  return geometry?geometry.pos:null;
}
// Ballast top rides railY-.08 and steel tops ride railY+.022, so the vertex
// spread of a well-formed ground span is [railY-.5,railY+.022].
function band(pos,from,to){
  const ys=[];
  for(let k=0;k<pos.length;k+=3)
    if(pos[k]>=from&&pos[k]<=to)ys.push(pos[k+1]);
  assert.ok(ys.length>=6,'no rail vertices sampled in '+from+'..'+to);
  return {min:Math.min(...ys),max:Math.max(...ys)};
}

test('ground-level ballast follows the graded surface the player sees, not raw terrain',()=>{
  // Raw terrain sits at 10 m; a road corridor has graded the ground down to
  // 7 m across x 40..100 (a cutting beside a level crossing).
  const terrain=()=>10,ground=(x,z)=>x>=40&&x<=100?7:terrain(x,z);
  const pos=build({terrain,ground,crossing:()=>Infinity});
  const cut=band(pos,60,80),outside=band(pos,14,26);
  assert.ok(cut.max<7.6,'rail floats '+cut.max.toFixed(2)+' over the graded cut');
  assert.ok(outside.min>9.5,'rail leaves intact terrain');
});

test('the level-crossing override still pins the rail to the pavement',()=>{
  const terrain=()=>10,ground=()=>9;
  const crossing=(x,z,pad)=>Math.abs(x-71)<=4+pad?5:Infinity;
  const pos=build({terrain,ground,crossing});
  const road=band(pos,68,74),clear=band(pos,50,56);
  assert.ok(road.max<5.1,'rail misses the pavement plate');
  assert.ok(clear.min>8.4&&clear.max<9.2,'rail leaves graded ground');
});

test('environments without ground() keep the raw-terrain behaviour',()=>{
  const terrain=()=>10;
  const pos=build({terrain,crossing:()=>Infinity});
  const cut=band(pos,60,80);
  assert.ok(cut.min>9.4&&cut.max<10.3);
});
