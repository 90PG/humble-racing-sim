import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {taycanMesh} from '../src/js/simulation/vehicle-dynamics/taycan-mesh.mjs';

test('Taycan mesh follows blueprint dimensions and face budget',()=>{
  const groups=Object.entries(taycanMesh).filter(([key])=>key!=='xyz');
  const triangles=groups.reduce((sum,[,indices])=>sum+indices.length/3,0);
  const docs=new URL('../reference/blueprints/Porsche-Taycan-Y1A/docs/',import.meta.url);
  const stats=JSON.parse(readFileSync(new URL('mesh-stats.json',docs),'utf8'));
  assert.equal(triangles,stats.triangles);
  assert.equal(stats.vertices*3,taycanMesh.xyz.length);
  assert.deepEqual(Object.fromEntries(groups.map(([k,v])=>[k,v.length/3])),stats.groups);
  assert.equal(readFileSync(new URL('taycan-mesh.mjs',docs),'utf8'),
    readFileSync(new URL('../src/js/simulation/vehicle-dynamics/taycan-mesh.mjs',import.meta.url),'utf8'));
  assert.ok(triangles>=450&&triangles<=550);
  assert.equal(taycanMesh.xyz.length%3,0);
  const xs=[],ys=[],zs=[];
  for(const [group,indices] of groups){
    for(const index of indices){
      const i=index*3;
      if(group!=='housing'&&group!=='mirror')xs.push(taycanMesh.xyz[i]);
      ys.push(taycanMesh.xyz[i+1]);
      zs.push(taycanMesh.xyz[i+2]);
    }
  }
  assert.equal(Math.max(...xs),983);
  assert.equal(Math.min(...xs),-983);
  assert.equal(Math.max(...ys),1378);
  assert.equal(Math.max(...zs),2463);
  assert.equal(Math.min(...zs),-2500);
  // Every edge belongs to two triangles with opposite winding, including
  // boundaries between the glazing, frame, body, lamps and wheel tubs.
  const edges=new Map();
  for(const [,indices] of groups){
    for(let i=0;i<indices.length;i++){
      const a=indices[i],b=indices[i%3===2?i-2:i+1];
      assert.ok(Number.isInteger(a)&&a>=0&&a<stats.vertices);
      const key=a+','+b;
      assert.ok(!edges.has(key),key);
      edges.set(key,b+','+a);
    }
  }
  for(const [key,reverse] of edges)assert.ok(edges.has(reverse),key);
});
