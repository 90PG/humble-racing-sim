import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {measureDetails,detailViews} from '../reference/blueprints/Toyota-Chaser-JZX100/docs/measure.mjs';

test('JZX100 matches the common Chaser shell and the Tourer V lamp and bumper profiles',()=>{
  const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
  const T=new Function('window',three+';return window.THREE')({});
  bindThree(T);
  const game=new GameContext();
  game.scene=new T.Scene();
  const {applySpec,CAR_SPECS,resetPowertrain}=game.simulation;
  applySpec('tour01');
  const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()});
  const {shell}=makeCar('tour01',false).models.tour01;
  const measurements=Object.groupBy(measureDetails(shell),r=>r.group);

  // Sample count, mean absolute error, worst error. Compare each view at its
  // own scale. Foreshortened corners and the shadow under the lip are less precise.
  const photos={
    'av-side':[38,5,11],'s-side':[38,4,10],'av-front':[58,6,14],'s-front':[52,5,11],
    's-catalog':[36,10,23],'av-catalog':[36,9,21],'avg-catalog':[45,9,22],
    'tour-glass':[18,8,18],'tour-side-glass':[26,10,21],'tour-back-glass':[34,9,18],
    'tour-mirror':[11,5,10],'tour-head':[24,6,14],'tour-tail':[20,3,10],
    'tour-bumper':[20,7,25],'tour-slots':[43,15,38],'tour-rear-bumper':[19,14,29],
    'ae-nose':[38,6,15],'bf-front':[63,5,16],'bf-quarter':[48,5,16],
    'bf-side':[20,6,12],'bf-tail':[26,3,8],'bf-bumper':[23,4,9]
  };
  const drawings={
    'side-nose':[19,28,50],'top-nose':[17,16,39],
    'front-lights':[28,20,55],'rear-lights':[18,17,36]
  };
  assert.equal(detailViews.length,Object.keys(photos).length+Object.keys(drawings).length);
  for(const {id,pose,group} of detailViews){
    const [count,mean,max]=(pose?photos:drawings)[id];
    const rows=measurements[group];
    assert.equal(rows.length,count,id);
    const error=rows.reduce((sum,r)=>sum+Math.abs(r.delta),0)/count;
    assert.ok(error<=mean,id+' mean error '+error);
    for(const {line,edge,delta} of rows)assert.ok(Math.abs(delta)<=max,id+' '+[line,edge,delta]);
  }
});
