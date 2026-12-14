'use strict';
// Keep the original test drivers usable while production code owns state in GameContext.
const vm=require('node:vm'), path=require('node:path');
function install(context,root){
  const runtime=require(path.join(root,'src/js/application/runtime.mjs'));
  context.RallyRuntime=runtime;
  vm.runInContext(`
    for (const name of ['renderer','scene','camera','sun','track','car','particles','audio','input','race',
      'post','stageIndex','stageDef','stageGroup','ghost','ghostTraj','rivals']) {
      Object.defineProperty(globalThis,name,{
        configurable:true,get(){return game[name]},set(v){game[name]=v}
      });
    }
  `,context);
}
module.exports={install};
