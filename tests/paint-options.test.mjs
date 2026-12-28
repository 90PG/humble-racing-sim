import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER, CAR_COLOR_RE, resolveSettings} from '../src/js/application/settings.mjs';
import {createPowertrain} from '../src/js/simulation/vehicle-dynamics/310-car-specs.mjs';
import {CAR_PAINTS} from '../src/js/simulation/vehicle-dynamics/paint-options.mjs';

const {CAR_SPECS}=createPowertrain({});

test('every drivable model has a sourced factory palette and exactly one launch colour',()=>{
  assert.deepEqual(Object.keys(CAR_PAINTS).sort(),[...CAR_ORDER].sort());
  for(const id of CAR_ORDER){
    const entry=CAR_PAINTS[id];
    assert.ok(entry.source,id+' source');
    assert.ok(entry.options.length>0,id+' options');
    assert.equal(entry.options.filter(option=>option.press).length,1,id+' launch colour');
    const ids=new Set(),hexes=new Set();
    for(const option of entry.options){
      assert.ok(option.id&&!ids.has(option.id),id+' unique option id');
      assert.ok(CAR_COLOR_RE.test(option.hex),id+' '+option.id+' hex');
      assert.ok(!hexes.has(option.hex.toLowerCase()),id+' unique option hex');
      assert.ok(option.name.zh&&option.name.en,id+' '+option.id+' names');
      ids.add(option.id);hexes.add(option.hex.toLowerCase());
    }
  }
});

test('vehicle specs expose the same palette and derive their default from its launch colour',()=>{
  for(const id of CAR_ORDER){
    const entry=CAR_PAINTS[id],press=entry.options.find(option=>option.press);
    assert.equal(CAR_SPECS[id].paintOptions,entry.options,id);
    assert.equal(CAR_SPECS[id].paintSource,entry.source,id);
    assert.equal(CAR_SPECS[id].paintColor,parseInt(press.hex.slice(1),16),id);
  }
});

test('1989 Japanese SiR palettes use early paint codes and keep Blade Silver on the CR-X',()=>{
  const common=['NH526M','R72P','NH512Z','NH537M'];
  for(const [id,codes] of [['ef8',[...common,'NH95M']],['ef9',common]]){
    const options=CAR_SPECS[id].paintOptions;
    assert.deepEqual(options.map(o=>o.code).sort(),[...codes].sort(),id);
    assert.equal(options.find(o=>o.press).code,'NH526M',id);
    assert.equal(options.find(o=>o.code==='R72P').name.en,'Torino Red Pearl',id);
    assert.equal(options.find(o=>o.code==='NH512Z').name.en,'New Polar White',id);
  }
});

test('Japanese EP3 revisions default to Championship White with C-package silver on the facelift',()=>{
  const {ep3,ep3fl}=CAR_SPECS;
  assert.deepEqual(ep3.paintOptions.map(p=>p.id),['championship-white','milano-red','nighthawk-black']);
  assert.deepEqual(ep3fl.paintOptions.map(p=>p.id),['championship-white','satin-silver']);
  for(const car of [ep3,ep3fl]){
    for(const option of car.paintOptions){
      assert.equal(option.rimColor,option.press?undefined:'#c3c8cb',option.id);
    }
    assert.equal(car.paintOptions.find(p=>p.press).id,'championship-white');
  }
});

test('B18C Type R paint codes follow the body style and the 96 / 98 revisions',()=>{
  for(const [id,codes] of [
    ['dc2r96',['NH0','NH503P','R81']],['dc2',['NH0','NH592P','NH583M','R81']],
    ['db8r96',['NH0','NH503P','NH583M']],['db8',['NH0','NH592P','NH583M']]
  ]){
    const options=CAR_SPECS[id].paintOptions;
    assert.deepEqual(options.map(o=>o.code),codes,id);
    assert.equal(options.find(o=>o.press).code,id.startsWith('db8')?'NH583M':'NH0',id);
    if(id.startsWith('db8'))assert.equal(options.find(o=>o.code==='NH0').rimColor,'#f1eee3');
  }
  for(const code of ['NH592P','NH583M']){
    assert.equal(CAR_SPECS.dc2.paintOptions.find(o=>o.code===code).rimColor,'#76787c');
  }
});

test('787B factory paint choices restore both colours of the selected livery',()=>{
  const {paintColor,paintOptions}=CAR_SPECS['787b'];
  assert.equal(paintColor,0xff5715);
  assert.deepEqual(paintOptions.map(o=>[o.name.zh,o.hex,o.accent]),[
    ['橙绿','#ff5715','#009448'],['白蓝','#f5f7f5','#0852bb']
  ]);
  const settings=resolveSettings({car:'787b',carColor:{'787b':{paint:paintOptions[1].hex}}},{});
  assert.equal(settings.carColor['787b'].paint,paintOptions[1].hex);
});

test('DC5 factory paints follow the six market and trim lists',()=>{
  const typeR=['championship-white','milano-red','nighthawk-black','satin-silver'];
  const local=['vivid-blue','premium-white','nighthawk-black','magnesium','milano-red','blaze-orange'];
  const palettes={
    dc5:[...typeR,'arctic-blue'],dc5raunz:[...typeR,'arctic-blue'],dc5fl:[...typeR,'vivid-blue'],
    dc5is:['satin-silver','nighthawk-black','milano-red','eternal-blue','desert-silver','premium-white'],
    dc5s:[...local,'jade-green','satin-silver'],dc5saunz:local
  };
  const codes={
    'championship-white':'NH0','premium-white':'NH624P','milano-red':'R81','nighthawk-black':'B92P',
    'satin-silver':'NH623M','arctic-blue':'B507P','vivid-blue':'B520P','jade-green':'G523M',
    'blaze-orange':'YR552M',magnesium:'NH675M','desert-silver':'YR534M','eternal-blue':'B96P'
  };
  const shared=new Map();
  for(const [id,expected] of Object.entries(palettes)){
    const paints=CAR_SPECS[id].paintOptions;
    assert.deepEqual(paints.map(p=>p.id).sort(),expected.slice().sort(),id);
    for(const {id:key,hex,name,code} of paints){
      assert.equal(code,codes[key],key);
      if(shared.has(key))assert.deepEqual({hex,name},shared.get(key),key);
      shared.set(key,{hex,name});
    }
  }
  assert.equal(shared.size,12);
  assert.notEqual(shared.get('desert-silver').hex,shared.get('satin-silver').hex);
  assert.notEqual(shared.get('eternal-blue').hex,shared.get('arctic-blue').hex);
  assert.notEqual(shared.get('arctic-blue').hex,shared.get('vivid-blue').hex);
  assert.notEqual(shared.get('championship-white').hex,shared.get('premium-white').hex);
});

test('launch research keeps model-year colours and corrects known legacy defaults',()=>{
  assert.equal(CAR_SPECS.s2000.paintOptions.find(option=>option.press).id,'new-formula-red');
  assert.equal(CAR_SPECS.s2000.paintOptions.length,7);
  assert.deepEqual(CAR_SPECS.s2000.paintOptions.slice(4).map(option=>option.id),['spa-yellow','suzuka-blue','sebring-silver']);
  assert.ok(!CAR_SPECS.s2000.paintOptions.some(option=>['rio-yellow','laguna-blue'].includes(option.id)));
  assert.equal(CAR_SPECS.broncoraptor.paintOptions.find(option=>option.press).id,'code-orange');
  assert.equal(CAR_SPECS.m3g80.paintOptions.find(option=>option.press).id,'isle-of-man-green');
  assert.equal(CAR_SPECS.c6z06.paintOptions.find(option=>option.press).id,'le-mans-blue');
  assert.equal(CAR_SPECS.cl7.paintOptions.find(option=>option.press).id,'arctic-blue');
  assert.deepEqual(CAR_SPECS.vstrom650.paintOptions.map(option=>option.id),['glass-sparkle-black']);
  assert.deepEqual(CAR_SPECS.r1.paintOptions.map(option=>option.id),['deep-purplish-blue']);
});

test('existing custom colour saves are preserved without a palette migration',()=>{
  const settings=resolveSettings({carColor:{s2000:{paint:'#e8b735'},ek9:{paint:'#D92626'}}});
  assert.equal(settings.carColor.s2000.paint,'#e8b735');
  assert.equal(settings.carColor.ek9.paint,'#d92626');
  assert.notEqual(settings.carColor.s2000.paint,'#'+CAR_SPECS.s2000.paintColor.toString(16));
  assert.notEqual(settings.carColor.ek9.paint,'#'+CAR_SPECS.ek9.paintColor.toString(16));
});

test('SQ7 uses the 2017 SQ7-specific paint chart including Sepang and Audi exclusive',()=>{
  const {paintOptions,paintColor}=CAR_SPECS.sq7;
  assert.equal(paintOptions.length,13);
  assert.equal(paintOptions.find(p=>p.press).id,'sepang-blue');
  assert.equal(paintColor,0x2148aa);
  assert.ok(paintOptions.some(p=>p.id==='garnet-red'&&p.hex==='#942532'));
});

test('Mk7 Golf trims use separate launch palettes and exclusive colours',()=>{
  for(const [id,count,launch,exclusive] of [
    ['golf7tsi',10,'pacific-blue','sunset-red'],
    ['gti7',10,'pure-white','carbon-steel-grey'],
    ['golf7r',8,'lapiz-blue','lapiz-blue']
  ]){
    const {options}=CAR_PAINTS[id];
    assert.equal(options.length,count);
    assert.equal(options.find(p=>p.press).id,launch);
    for(const other of ['golf7tsi','gti7','golf7r'])
      assert.equal(CAR_PAINTS[other].options.some(p=>p.id===exclusive),id===other);
  }
});
