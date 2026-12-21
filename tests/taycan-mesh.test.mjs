import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {taycanMesh} from '../src/js/simulation/vehicle-dynamics/taycan-mesh.mjs';

test('Taycan mesh follows blueprint dimensions and face budget',()=>{
  const groups=Object.entries(taycanMesh).filter(([key])=>key!=='xyz'&&key!=='glassNormals');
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

test('Taycan lower door fold rises and narrows towards each rear arch',()=>{
  const {paint,xyz}=taycanMesh;
  for(const side of [-1,1]){
    const points=[...new Set(paint)].map(i=>xyz.slice(3*i,3*i+3))
      .filter(([x,y,z])=>side*x>900&&y>300&&y<460&&Math.abs(z)<950);
    const section=sign=>points.filter(([,,z])=>sign*z>650).sort((a,b)=>a[1]-b[1]);
    const [front,frontInset]=section(1),[rear,rearInset]=section(-1);
    assert.ok(rear[1]>front[1]);
    assert.ok(frontInset[1]-front[1]>rearInset[1]-rear[1]);
    for(const [edge,inset] of [[front,frontInset],[rear,rearInset]]){
      assert.ok(side*(edge[0]-inset[0])>5);
      assert.ok(inset[1]>edge[1]);
    }
  }
});
