import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, GameContext, resolveSettings, exportGarage, previewGarage, garageCompounds} from '../src/js/application/runtime.mjs';

function garage(){
  const settings=resolveSettings(null,{stageCount:1});
  const {simulation:sim}=new GameContext({settings});
  for(const id of CAR_ORDER)sim.applySpec(id);
  const send=id=>exportGarage(settings,sim,id);
  const receive=record=>previewGarage(JSON.stringify(record),settings,sim);
  return {settings,sim,send,receive};
}

test('every model round-trips by stable wheel sizes, without unrelated player data',()=>{
  const {send,receive,sim}=garage();
  assert.equal(garageCompounds.length,sim.TYRE_COMPOUNDS.length);
  for(const id of CAR_ORDER){
    const file=send(id);
    assert.equal(file.format,'feichi.garage');
    assert.equal(file.version,1);
    assert.ok(!('netName' in file||'settings' in file));
    if(file.setup){
      assert.ok(!('setIdx' in file.setup||'rimStep' in file.setup));
      const sizes=sim.wheelSets(sim.SPEC_BASE[id]).map(s=>s.axles.map(a=>a.size).join(' | '));
      assert.equal(new Set(sizes).size,sizes.length,id);
    }
    const result=receive(file);
    assert.deepEqual(result.changes,[],id);
    assert.deepEqual(result.warnings,[],id);
  }
});

test('787B livery and slicks survive a garage share and a save reload',()=>{
  const {send,receive,sim}=garage(),id='787b';
  const file=send(id);
  assert.equal(file.setup.tire,'oem');
  file.paint.paint=sim.CAR_SPECS[id].paintOptions.find(p=>p.id==='white-blue').hex;
  file.setup.tire='slick';
  const {candidate,warnings}=receive(file);
  assert.deepEqual(warnings,[]);
  const restored=resolveSettings(JSON.parse(JSON.stringify(candidate)),{stageCount:1});
  const copy=exportGarage(restored,sim,id);
  assert.equal(copy.paint.paint,'#f5f7f5');
  assert.equal(copy.setup.tire,'slick');
  assert.equal(copy.setup.wheels,'300-640 R18 | 355-710 R18');
});

test('preview does not mutate the garage and approved changes survive save migration',()=>{
  const {send,receive,settings,sim}=garage();
  const before=structuredClone(settings),data=send('nd');
  data.paint.paint='#EE2244';data.appearance.driver=false;
  data.parts.exhaust='titanium';data.appearance.wing='gt';
  data.setup.wheels=sim.wheelSets(sim.SPEC_BASE.nd)[1].axles.map(w=>w.size).join(' | ');
  Object.assign(data.setup,{rimStyle:'twinSix',wF:1,tire:'wet',psi:28.5,ride:-10,arbF:1.2,camF:-1.2});
  Object.assign(data.upgrades,{s:2,p:3});
  const {candidate,warnings}=receive(data);
  assert.deepEqual(settings,before);
  assert.deepEqual(warnings,[]);
  const restored=resolveSettings(JSON.parse(JSON.stringify(candidate)),{stageCount:1});
  const game=new GameContext({settings:restored});
  game.simulation.applySpec('nd');
  assert.equal(restored.setup.nd.setIdx,1);
  assert.equal(restored.car,settings.car);
  assert.deepEqual(restored.setup.e90,settings.setup.e90);
  data.paint.paint='#ee2244';
  assert.deepEqual(exportGarage(restored,game.simulation,'nd'),data);
});

test('retired generic wheel faces never enter saved or shared setups',()=>{
  const {settings,sim,send,receive}=garage();
  for(const id of ['ek9','ek9race','e90']){
    for(const index of [1,2,3,4,5,6]){
      settings.setup[id].rimStyle=index;
      const file=send(id);
      assert.equal(file.setup.rimStyle,'factory');
      file.setup.rimStyle=sim.rimStyles[index];
      const {candidate,warnings}=receive(file);
      assert.equal(candidate.setup[id].rimStyle,0);
      assert.deepEqual(warnings,['setup.rimStyle']);
    }
  }
});

test('future additions, missing keys, renamed cars and invalid fields retain local values',()=>{
  const {settings,receive}=garage();
  settings.carColor.e90={paint:'#abcdef',rim:'#123456'};
  settings.setup.e90.psi=27;
  const result=receive({format:'feichi.garage',version:1,revision:99,car:'i6',futureGroup:{x:1},
    setup:{bias:0.6,tire:'unknown',futureSpring:3,ride:-12,psi:300,setIdx:2},
    paint:{rim:null},appearance:{wing:'missing'},upgrades:{s:1.2}});
  assert.equal(result.id,'e90');
  assert.deepEqual(result.candidate.carColor.e90,{paint:'#abcdef'});
  assert.equal(result.candidate.setup.e90.psi,27);
  assert.equal(result.candidate.setup.e90.bias,0.6);
  assert.equal(result.candidate.setup.e90.ride,0);
  assert.equal(result.changes.length,2);
  assert.equal(result.warnings.length,8);
});

test('refuses unsupported formats, malformed input, impossible brakes and private keys',()=>{
  const {settings,sim,send,receive}=garage();
  const file=send('e90');
  for(const data of [null,[],{},settings,{...file,version:2},{...file,car:'constructor'},{...file,format:'other'}]){
    assert.throws(()=>receive(data));
  }
  for(const text of ['{',' '.repeat(33000), '{"format":"feichi.garage","version":1,"car":"e90","setup":{"__proto__":{"x":1}}}']){
    assert.throws(()=>previewGarage(text,settings,sim));
  }
  const base=sim.SPEC_BASE.e90;
  const small=sim.wheelSets(base).find(s=>!sim.wheelSets(base,true).includes(s));
  file.setup.wheels=small.axles.map(w=>w.size).join(' | ');
  file.upgrades.b=2;
  assert.throws(()=>receive(file),/brakes/);
});

test('MINI stripes are optional per trim, survive sharing and never replace paint or wing',()=>{
  const {settings,sim,send,receive}=garage();
  for(const id of ['r53','r53jcw','r56','r56jcw','f56','f56jcw']){
    const file=send(id);
    assert.equal(file.revision,1);
    assert.equal(file.appearance.racingStripe,'none');
    file.paint.roof='#384860';
    file.appearance.wing='none';
    for(const style of ['bonnet','full'])for(const color of ['white','black','red']){
      const stripe=style+'-'+color;
      file.appearance.racingStripe=stripe;
      const {candidate,warnings}=receive(file);
      assert.deepEqual(warnings,[]);
      const restored=resolveSettings(JSON.parse(JSON.stringify(candidate)),{stageCount:1});
      assert.deepEqual(restored.appearance[id],{wing:'none',racingStripe:stripe});
      assert.deepEqual(exportGarage(restored,sim,id),file);
    }
    settings.appearance[id]={wing:'none',racingStripe:'full-white'};
    for(const invalid of ['bonnet-blue','full',true,['full-red']]){
      file.appearance.racingStripe=invalid;
      const {candidate,warnings}=receive(file);
      assert.deepEqual(warnings,['appearance.racingStripe']);
      assert.deepEqual(candidate.appearance[id],settings.appearance[id]);
    }
    delete file.appearance.racingStripe;
    assert.equal(receive(file).candidate.appearance[id].racingStripe,'full-white');
    file.appearance.racingStripe='none';
    assert.deepEqual(receive(file).candidate.appearance[id],{wing:'none'});
  }
  const countryman=send('f60jcw');
  assert.equal(countryman.revision,2);
  assert.equal(countryman.appearance.racingStripe,'none');
  countryman.paint.roof='body';
  countryman.paint.paint='#e8e6df';
  for(const choice of ['sport-black','sport-red','none']){
    countryman.appearance.racingStripe=choice;
    const {candidate,warnings}=receive(countryman);
    assert.deepEqual(warnings,[]);
    const restored=resolveSettings(JSON.parse(JSON.stringify(candidate)),{stageCount:1});
    assert.equal(restored.appearance.f60jcw?.racingStripe??'none',choice);
    assert.deepEqual(restored.carColor.f60jcw,{paint:'#e8e6df',roof:'body'});
    assert.deepEqual(exportGarage(restored,sim,'f60jcw'),countryman);
  }
  for(const invalid of ['full-black','bonnet-red','sport-white']){
    countryman.appearance.racingStripe=invalid;
    assert.deepEqual(receive(countryman).warnings,['appearance.racingStripe']);
  }
  const foreign=send('e90');
  assert.ok(!('racingStripe' in foreign.appearance));
  foreign.appearance.racingStripe='full-black';
  assert.deepEqual(receive(foreign).warnings,['appearance.racingStripe']);
  foreign.paint.roof='body';
  assert.deepEqual(receive(foreign).warnings,['paint.roof','appearance.racingStripe']);
  const restored=resolveSettings({appearance:{f60jcw:foreign.appearance,r56:{racingStripe:'bad'}},
    carColor:{e90:{roof:'body'},f60jcw:{rim:'body'}}},{stageCount:1});
  assert.equal(restored.carColor.e90,undefined);
  assert.equal(restored.carColor.f60jcw,undefined);
  assert.equal(restored.appearance.f60jcw?.racingStripe,undefined);
  assert.equal(restored.appearance.r56?.racingStripe,undefined);
});

test('MINI catalogue wheels keep the matching tyres, casting and finish through share and reload',()=>{
  const {sim,send,receive}=garage();
  for(const id of ['r53','r53jcw','r56','r56jcw','f56','f56jcw','f60jcw']){
    const sp=sim.CAR_SPECS[id],names=new Set();
    for(const [letter,face] of Object.entries(sp.wheels.faces)){
      const style=letter==='A'?'factory':'factory'+letter;
      const file=send(id);
      file.setup.rimStyle=style;
      file.setup.wheels=face.tyre+' | '+face.tyre;
      const {candidate,warnings}=receive(file);
      assert.deepEqual(warnings,[],id+' '+face.oemName);
      const restored=resolveSettings(JSON.parse(JSON.stringify(candidate)),{stageCount:1});
      const copy=exportGarage(restored,sim,id);
      assert.equal(copy.setup.rimStyle,style);
      assert.equal(copy.setup.wheels,file.setup.wheels);
      const design=sim.rimDesigns[sim.wheelFace(sp,restored.setup[id].rimStyle)];
      assert.equal(design.oemName,face.oemName);
      assert.equal(design.lugs,id.startsWith('f')?5:4);
      assert.equal(design.pcd,id.startsWith('f')?.112:.1);
      const tyres=id==='f60jcw'?{18:'225/50 R18',19:'225/45 R19'}:{16:'195/55 R16',17:'205/45 R17',18:'205/40 R18'};
      assert.equal(face.tyre,tyres[face.inches]);
      assert.ok(!names.has(face.oemName));
      names.add(face.oemName);
    }
  }
});
