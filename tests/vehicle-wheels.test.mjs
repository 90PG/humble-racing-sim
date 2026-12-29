import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';

test('each model loads its own wheel record next to the matching brake record',()=>{
  const sim=new GameContext().simulation;
  const root=new URL('../reference/blueprints/',import.meta.url);
  const files=new Map();
  for(const dir of readdirSync(root,{withFileTypes:true})){
    if(!dir.isDirectory())continue;
    const folder=new URL(dir.name+'/',root);
    for(const name of readdirSync(folder)){
      if(!/^brakes(?:-[a-z0-9]+)?\.json$/.test(name))continue;
      const {id}=JSON.parse(readFileSync(new URL(name,folder),'utf8'));
      files.set(id,new URL(name.replace('brakes','wheels'),folder));
    }
  }
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    const wheels=JSON.parse(readFileSync(files.get(id),'utf8'));
    assert.equal(wheels.id,id);
    assert.deepEqual(sp.wheels,wheels,id);
    assert.equal(sp.tire,wheels.compound,id);
    assert.equal(sp.wheelR,wheels.rollingRadiusM,id);
    assert.ok(Array.isArray(wheels.replacements),id);
    for(const [i,a] of [wheels.front,wheels.rear].entries()){
      const w=sim.factoryWheel(sp,i);
      assert.deepEqual([w.mm,w.aspect,w.inches,w.j],[a.widthMm,a.aspect,a.rimIn,a.rimWidthIn],id);
      if(a.marking)assert.equal(w.size,a.marking,id);
      if(a.diameterM)assert.equal(w.radius*2,a.diameterM,id);
    }
    const mini={r53:14,r53jcw:8,r56:20,r56jcw:8,f56:12,f56jcw:5,f60jcw:5};
    const letters=mini[id]?[...'ABCDEFGHIJKLMNOPQRST'.slice(0,mini[id])]:id.startsWith('ek9')||id==='zc32s'||id==='zc33s'?['A']:[...'ABCD'];
    assert.deepEqual(Object.keys(wheels.faces),letters,id);
    for(const [i,letter] of letters.entries()){
      const face=sim.rimDesigns[sim.wheelFace(sp,i===0?0:i+24)];
      assert.deepEqual(face,{...wheels.faces[letter],letter,lugs:wheels.faces.A.lugs},id);
    }
  }
});
