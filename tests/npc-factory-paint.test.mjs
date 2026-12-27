import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,parkedCarPaint} from '../src/js/application/runtime.mjs';

test('AI rivals and parked cars draw exclusively from the model catalogue',()=>{
  const {CAR_SPECS}=new GameContext().simulation;
  const source=readFileSync(new URL('../src/js/application/race/465-rivals.js',import.meta.url),'utf8');
  const {rivalEntry,rivalColorOf}=new Function('CAR_SPECS','CAR_SHAPES','makeCar',
    source+';return {rivalEntry,rivalColorOf}')(CAR_SPECS,CAR_SHAPES,()=>({setType(){}}));
  for(const [type,spec] of Object.entries(CAR_SPECS)){
    const options=spec.paintOptions;
    assert.ok(options?.length,type);
    for(const [index,{hex}] of options.entries()){
      const color=rivalColorOf(index+options.length,type);
      assert.equal(color,hex,type);
      assert.equal(parkedCarPaint(type,(index+.5)/options.length),hex,type);
      const {car}=rivalEntry(type,color,'AI',true);
      assert.equal(car.rivalPaint.factory,true);
      assert.equal(car.rivalPaint.paint,hex);
      assert.ok(car.rivalPaint.roof!=null&&car.rivalPaint.rim!=null,type);
    }
  }
});
