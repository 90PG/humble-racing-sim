import test from 'node:test';
import assert from 'node:assert/strict';
import {taycanMesh} from '../src/js/simulation/vehicle-dynamics/taycan-mesh.mjs';

test('Taycan mesh follows blueprint dimensions and face budget',()=>{
  const groups=Object.entries(taycanMesh).filter(([key])=>key!=='xyz');
  const triangles=groups.reduce((sum,[,indices])=>sum+indices.length/3,0);
  assert.equal(triangles,476);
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
  assert.equal(Math.max(...xs),.983);
  assert.equal(Math.min(...xs),-.983);
  assert.ok(Math.abs(Math.max(...ys)-1.378)<.002);
  assert.equal(Math.max(...zs),2.463);
  assert.equal(Math.min(...zs),-2.5);
  for(const [,indices] of groups)for(const index of indices)assert.ok(index*3<taycanMesh.xyz.length);
});
