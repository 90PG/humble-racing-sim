'use strict';
const path = require('node:path');
const esbuild = require('esbuild');

function bundle(entry, globalName) {
  const result = esbuild.buildSync({
    // The deployment snapshot links node_modules. Keep dependency paths
    // stable so its worker and the preview share the same content hash.
    absWorkingDir:path.join(__dirname,'..'), preserveSymlinks:true,
    entryPoints:[entry], bundle:true, format:'iife', globalName,
    platform:'browser', target:'es2021', charset:'utf8', write:false,
    legalComments:'none', supported:{'inline-script':true},
  });
  return result.outputFiles[0].text;
}

function browserRuntime(){
  const worker=bundle('src/js/infrastructure/physics-worker.mjs');
  const inline=JSON.stringify(worker).replace(/</g,'\\u003c');
  const three=require('node:fs').readFileSync(path.join(__dirname,'../src/vendor/three.js'),'utf8');
  const bed=JSON.stringify('const window=self;\n'+three+'\n'+bundle('src/js/infrastructure/road-bed-worker.mjs')).replace(/</g,'\\u003c');
  return bundle('src/js/application/runtime.mjs','RallyRuntime')+'\nconst PHYSICS_WORKER='+inline+';\nconst ROAD_BED_WORKER='+bed+';\n';
}
module.exports={bundle,browserRuntime};
