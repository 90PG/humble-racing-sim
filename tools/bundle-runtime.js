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
    // Vehicle meshes ship in both the runtime and the inline physics worker.
    // Compact their numeric arrays to keep the page under the 25 MiB limit.
    minifyWhitespace:true,
    legalComments:'eof', metafile:true, supported:{'inline-script':true},
  });
  const notices=Object.keys(result.metafile.inputs).some(file=>/node_modules\/(lerc|jsqr|qrcode-generator)\//.test(file))
    ? '/*!\n'+require('node:fs').readFileSync(path.join(__dirname,'../THIRD_PARTY_NOTICES.txt'),'utf8')+'\n*/\n':'';
  return notices+result.outputFiles[0].text;
}

function browserRuntime(){
  const worker=bundle('src/js/infrastructure/physics-worker.mjs');
  const inline=JSON.stringify(worker).replace(/</g,'\\u003c');
  const bed=JSON.stringify('\n'+bundle('src/js/infrastructure/road-bed-worker.mjs')).replace(/</g,'\\u003c');
  return bundle('src/js/application/runtime.mjs','RallyRuntime')+'\nconst PHYSICS_WORKER='+inline+';\nconst ROAD_BED_WORKER="const window=self;\\n"+(globalThis.document?.getElementById?.("three-source")?.textContent||"")+'+bed+';\n';
}
module.exports={bundle,browserRuntime};
