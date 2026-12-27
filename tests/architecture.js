const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const esbuild=require('esbuild');
const {FILES,legacyFiles}=require('../build');
const legacy=new Set(legacyFiles);
assert.equal(new Set(FILES).size,FILES.length,'duplicate build registration');
for(const name of fs.readdirSync(path.resolve(__dirname,'../src/js'),{recursive:true})){
  if(!name.endsWith('.js'))continue;
  const file='src/js/'+name;
  assert.ok(legacy.has(file),file+' missing from build');
  const code=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
  new (require('node:vm').Script)(code,{filename:file});
  if(name.startsWith('simulation/'))assert.doesNotMatch(code,/\b(?:indexedDB|WebSocket|fetch)\s*[.(]/,file);
}
const root=path.resolve(__dirname,'..');
for(const file of FILES)assert.ok(fs.existsSync(path.join(root,file)),file);
const simulation=fs.readdirSync(path.join(root,'src/js/simulation'),{recursive:true})
  .filter(n=>n.endsWith('.mjs')).map(n=>'src/js/simulation/'+n);
assert.ok(simulation.length>=14);
for(const file of simulation){
  const source=fs.readFileSync(path.join(root,file),'utf8').replace(/\/\/[^\n]*/g,'');
  assert.doesNotMatch(source,/\b(window|document|localStorage|THREE|fetch|WebSocket|setTimeout|game)\b|\bT\.|\.updateVisual\(|\$\(/,file);
  assert.doesNotMatch(source,/\bcontext\.(?:car|demo|input|race|scene|renderer|audio|camera)\b/,file);
}
const modules=fs.readdirSync(path.join(root,'src/js'),{recursive:true})
  .filter(name=>name.endsWith('.mjs')).map(name=>'src/js/'+name);
const {metafile}=esbuild.buildSync({
  absWorkingDir:root,entryPoints:modules,outdir:'arch-check',bundle:true,format:'esm',
  write:false,metafile:true,packages:'external'
});
for(const [file,source] of Object.entries(metafile.inputs)){
  for(const dep of source.imports){
    if(file.startsWith('src/js/simulation/')){
      // Vehicle specs also consume static, per-model component records stored with the blueprints.
      const vehicleData=/^src\/js\/simulation\/vehicle-dynamics\/vehicle-records\.mjs$/.test(file) &&
        /^reference\/blueprints\/[^/]+\/(?:brakes|wheels|vehicle)(?:-[a-z0-9]+)?\.json$/.test(dep.path);
      const steeringData=file==='src/js/simulation/vehicle-dynamics/steering-records.mjs' &&
        /^reference\/blueprints\/[^/]+\/steering(?:-[a-z0-9]+)?\.json$/.test(dep.path);
      const generatedCuts=file==='src/js/simulation/vehicle-dynamics/exhaust-cuts.mjs' &&
        /^reference\/blueprints\/[^/]+\/exhaust-cuts(?:-[a-z0-9]+)?\.json$/.test(dep.path);
      assert.ok(vehicleData||steeringData||generatedCuts||dep.path.startsWith('src/js/simulation/'),file+' imports '+dep.path);
    }else if(file.startsWith('src/js/infrastructure/')||file.startsWith('src/js/presentation/')){
      assert.ok(!dep.path.startsWith('src/js/application/'),file+' imports '+dep.path);
    }else if(file.startsWith('src/js/world/')){
      assert.ok(!dep.path.startsWith('src/js/application/')&&!dep.path.startsWith('src/js/presentation/'),file+' imports '+dep.path);
    }
  }
}
for(const name of ['race/controller','driver/player-planner','frame','settings']){
  const file='src/js/application/'+name+'.mjs';
  const source=fs.readFileSync(path.join(root,file),'utf8').replace(/\/\/[^\n]*/g,'');
  assert.doesNotMatch(source,/\b(window|document|localStorage|THREE|WebSocket|game)\b|\$\(/,file);
}
const {crossesGate:gate}=require('../src/js/simulation/index.mjs');
const sample={p:{x:0,z:0},t:{x:0,z:1},r:{x:1,z:0}};
assert.equal(gate(sample,0,-1,{x:0,z:1},1),true);
assert.equal(gate(sample,0,1,{x:0,z:-1},1),false);
assert.equal(gate(sample,3,-1,{x:3,z:1},1),false);
console.log('Architecture checks passed',simulation.length);
