import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';

test('each vehicle uses its own blueprint brake record for both axles',()=>{
  const sim=new GameContext().simulation;
  const root=new URL('../reference/blueprints/',import.meta.url);
  const files=new Map();
  for(const dir of readdirSync(root,{withFileTypes:true})){
    if(!dir.isDirectory())continue;
    const folder=new URL(dir.name+'/',root);
    for(const name of readdirSync(folder)){
      if(!/^brakes(?:-[a-z0-9]+)?\.json$/.test(name))continue;
      const file=new URL(name,folder);
      const record=JSON.parse(readFileSync(file,'utf8'));
      assert.ok(!files.has(record.id),'duplicate brake record '+record.id);
      files.set(record.id,file);
    }
  }
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    const file=files.get(id);
    assert.ok(file,id);
    assert.equal(sp.brakes.id,id);
    assert.deepEqual(sp.brakes,JSON.parse(readFileSync(file,'utf8')),id);
    const {front,rear,note,references}=sp.brakes;
    assert.ok(note&&Array.isArray(references),id);
    for(const ref of references){
      const url=new URL(ref,file);
      // Offline manuals and photos may be excluded from a deployment checkout.
      if(url.protocol==='file:')assert.ok(url.href.startsWith(root.href),id+' '+ref);
      else assert.match(url.protocol,/^https?:$/);
    }
    for(const [i,a] of [front,rear].entries()){
      assert.match(a.sources,/^D?T?S?P?$/,id);
      if(a.sources)assert.ok(references.length,id);
      assert.ok(a.diameter>0,id);
      if(a.sources.includes('P'))assert.ok(a.pistons>0,id);
      if(a.sources.includes('T'))assert.ok(a.thickness>0,id);
      if(a.bores)assert.ok(a.bores.every(mm=>mm>0),id);
      if(a.surface==='drum')assert.equal(a.pistons,0,id);
      assert.equal(sim.factoryWheel(sp,i).discRadius,a.diameter/2000,id);
    }
  }
});

test('axle-specific dimensions and calipers survive pad changes and reset',()=>{
  const game=new GameContext(),sim=game.simulation;
  const {e82135i,focusrs,fp1640}=sim.CAR_SPECS;
  const pair=sp=>[sp.brakes.front,sp.brakes.rear];
  assert.deepEqual(pair(e82135i).map(a=>a.pistons),[6,2]);
  assert.deepEqual(pair(focusrs).map(a=>a.thickness),[25,11]);
  assert.deepEqual(pair(fp1640).map(a=>a.surface),['drum','drum']);
  for(const level of [1,2,0]){
    game.settings.upgrades.focusrs.b=level;
    sim.applySpec('focusrs');
    const [front,rear]=focusrs.wheelFit.axles;
    assert.equal(front.brakeKit,level===2);
    assert.deepEqual(front.brakeInfo,level===2?null:focusrs.brakes.front);
    assert.deepEqual(rear.brakeInfo,level===2?null:focusrs.brakes.rear);
  }
});
