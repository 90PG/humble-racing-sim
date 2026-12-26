import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {brakeCatalog} from '../src/js/simulation/vehicle-dynamics/brake-catalog.mjs';

test('every model has two brake records and a source ledger entry',()=>{
  const sim=new GameContext().simulation;
  const ledger=readFileSync(new URL('../reference/制动器数据.md',import.meta.url),'utf8').split('\n');
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    const pair=brakeCatalog[id];
    assert.equal(pair?.length,2,id);
    const row=ledger.find(line=>line.startsWith('| `'+id+'` |'));
    assert.ok(row,id);
    for(const [i,a] of pair.entries()){
      assert.match(a.sources,/^D?T?S?P?$/,id);
      if(a.sources)assert.ok(row.includes('](<'),id);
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
  assert.deepEqual(brakeCatalog.e82135i.map(a=>a.pistons),[6,2]);
  assert.deepEqual(brakeCatalog.focusrs.map(a=>a.thickness),[25,11]);
  assert.deepEqual(brakeCatalog.fp1640.map(a=>a.surface),['drum','drum']);
  for(const level of [1,2,0]){
    game.settings.upgrades.focusrs.b=level;
    sim.applySpec('focusrs');
    const [front,rear]=sim.CAR_SPECS.focusrs.wheelFit.axles;
    assert.equal(front.brakeKit,level===2);
    assert.deepEqual(front.brakeInfo,level===2?null:brakeCatalog.focusrs[0]);
    assert.deepEqual(rear.brakeInfo,level===2?null:brakeCatalog.focusrs[1]);
  }
});
