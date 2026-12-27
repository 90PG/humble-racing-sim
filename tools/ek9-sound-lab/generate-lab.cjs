// Build only the EK9 from the game's existing baker, with independent hardware variants.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const root = path.resolve(__dirname, '../..');
const filename = path.join(root, 'src/audio/bake-engine-lab.js');
const {vehicles} = require(path.join(root, 'src/js/simulation/vehicle-dynamics/vehicle-records.mjs'));
const record = vehicles.ek9;
const base = structuredClone(record.engineLab);
const result = {};
for (const [name, intake, exhaust] of [['stock',false,false],['intake',true,false],['exhaust',false,true],['both',true,true]]) {
  Object.assign(record.engineLab, structuredClone(base));
  if(intake) Object.assign(record.engineLab.geometry, {intakeLength:.43, throttle:.064, runner:.044, plenum:.0015});
  if(exhaust) {
    record.engineLab.paths = record.engineLab.paths.map(p => ({...p, primary:.43, secondary:.43, collector:.73, tail:.78, diameter:.040}));
    record.engineLab.geometry = {...record.engineLab.geometry};
  }
  // The original solver embeds chamber length through profileOf; set it explicitly in the isolated module for the sports tail.
  const baker = new Module(filename,module);
  baker.filename = filename;
  baker.paths = module.paths;
  baker._compile(fs.readFileSync(filename,'utf8').replace('if(spec.electric||spec.bicycle)continue;', "if(id!=='ek9')continue;").replace('chamberLength:lab?.closedChamber', exhaust?'chamberLength:.20':'chamberLength:lab?.closedChamber').replace('intakeMix:lab?.intakeMix',intake?'intakeMix:.48':'intakeMix:lab?.intakeMix'),filename);
  result[name]=baker.exports.bakeEngineLab();
}
Object.assign(record.engineLab,base);
fs.mkdirSync(path.join(__dirname,'generated'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'generated/lab.json'),JSON.stringify({variants:result,spec:record.spec,sound:record.sound}));
fs.copyFileSync(path.join(root,'src/js/presentation/audio/473-engine-lab-audio.js'),path.join(__dirname,'engine-lab-voice.js'));
console.log('Engine Lab: four actual baked EK9 profiles');
