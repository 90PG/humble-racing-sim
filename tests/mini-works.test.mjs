import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_SHAPES,GameContext} from '../src/js/application/runtime.mjs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';
import banks from '../src/audio/revforge-banks.json' with {type:'json'};

const hatches=['r53','r56','f56'];

test('F60 uses the pre-facelift JCW paint card, linked roof parts and sport decals',()=>{
  const sp=new GameContext().simulation.CAR_SPECS.f60jcw;
  const shape=CAR_SHAPES.f60jcw;
  assert.deepEqual(Object.fromEntries(sp.paintOptions.map(p=>[p.code,p.name.en])),{
    C19:'Rebel Green',B71:'Moonwalk Grey',B15:'Light White',851:'Chili Red',
    C2M:'Island Blue',B22:'British Racing Green',C2K:'Melting Silver',
    B58:'Thunder Grey',A94:'Midnight Black',C24:'MINI Yours Lapisluxury Blue'
  });
  assert.equal(sp.paintOptions.find(p=>p.press).code,'C19');
  assert.deepEqual(shape.roofPaints.map(p=>p.name.en),['Chili Red','Jet Black','Aspen White']);
  assert.equal(shape.roofColor,parseInt(sp.paintOptions.find(p=>p.code==='851').hex.slice(1),16));
  assert.ok(shape.roofMirrors&&shape.roofWing&&shape.blackPillars);
  assert.deepEqual(shape.wingFit.styles,['factory','none']);
  assert.deepEqual(shape.racingStripes.choices,['sport-black','sport-red']);
  assert.deepEqual(shape.racingStripes.codes,{black:'3A7',red:'3A8'});
});

test('F60 has three vehicle wheel choices and two genuine accessory finishes',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.f60jcw;
  const {A,B,C,D,E}=sp.wheels.faces;
  assert.deepEqual([A,B,C,D,E].map(d=>[d.code,d.inches,!!d.accessory]),[
    ['529',18,false],['529',18,false],['523',19,false],['536',19,true],['536',19,true]
  ]);
  assert.equal(CAR_SHAPES.f60jcw.rimColor,A.color);
  assert.deepEqual(A.sections,B.sections);
  assert.deepEqual(A.intermediate,B.intermediate);
  assert.ok(A.intermediate&&A.machined&&C.machined&&!C.intermediate);
  assert.deepEqual(D.sections,E.sections);
  assert.ok(D.hubRingColor&&D.hubRingColor===E.hubRingColor);
  assert.equal(new Set([A,B,C,D,E].map(d=>d.color)).size,5);
  for(const d of [A,B,C,D,E]){
    const set=sim.wheelSets(sp).find(s=>s.axles.every(a=>a.size===d.tyre));
    assert.ok(set.axles.every(a=>a.j===(d.inches===18?7.5:8)));
  }
});

test('the Oxford R53 kit keeps the Cooper S panels. Later Works bumpers are distinct',()=>{
  const {r53,r53jcw,r56,r56jcw,f56,f56jcw}=CAR_SHAPES;
  // Compare assembled coordinates rather than vertex indices. Cutting larger
  // tips can change the indices on an otherwise identical panel.
  const points=(shape,part,end=0)=>shape.mesh[part]
    .map(i=>shape.mesh.xyz.slice(i*3,i*3+3))
    .filter(([,,z])=>!end||end*z>1500)
    .sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
  for(const part of ['paint','head','tail','wing'])assert.deepEqual(points(r53jcw,part),points(r53,part));
  for(const [s,works] of [[r56,r56jcw],[f56,f56jcw]]){
    for(const part of ['glass','head','tail'])assert.deepEqual(points(works,part),points(s,part));
    for(const direction of [-1,1]){
      assert.notDeepEqual(points(works,'paint',direction),points(s,'paint',direction));
    }
  }
  assert.ok(r56jcw.mesh.fog.length&&f56.mesh.fog.length);
  assert.ok(!f56jcw.mesh.fog);
  const depth=shape=>Math.min(...shape.mesh.wing.map(i=>shape.mesh.xyz[i*3+2]));
  assert.ok(depth(f56jcw)<depth(f56));
});

test('Works wheel, brake and induction choices survive vehicle assembly',()=>{
  const sim=new GameContext().simulation;
  for(const [id,rim,lugs,front,rear,pistons] of [
    ['r53jcw','R85',4,294,259,1],['r56jcw','R112',4,316,280,4],['f56jcw','501',5,335,259,4]
  ]){
    const sp=sim.SPEC_BASE[id],face=sp.wheels.faces.A;
    assert.deepEqual([face.code,face.lugs,face.inches],[rim,lugs,17]);
    const wheels=[0,1].map(i=>sim.factoryWheel(sp,i));
    assert.deepEqual(wheels.map(w=>w.discRadius),[front/2000,rear/2000]);
    assert.deepEqual(wheels.map(w=>w.brakeSpec.pistons),[pistons,1]);
    assert.equal(wheels[0].brakeSpec.color===wheels[1].brakeSpec.color,id!=='r53jcw');
    assert.equal(!!vehicles[id].sound.blower,id==='r53jcw');
    assert.equal(!!vehicles[id].sound.turbo,id!=='r53jcw');
  }
});

test('Works audio spans idle to redline, with three loads per speed and no clipped loops',()=>{
  const keys=hatches.flatMap(base=>[banks.vehicles[base],banks.vehicles[base+'jcw']]);
  assert.equal(new Set(keys).size,6);
  for(const base of hatches){
    const id=base+'jcw',sp=vehicles[id].spec;
    const {clips,phaseAligned}=banks.engines[banks.vehicles[id]];
    const original=new Set(banks.engines[banks.vehicles[base]].clips.map(c=>c[2]));
    const speeds=[...new Set(clips.map(c=>c[0]))];
    assert.equal(speeds[0],sp.idleRpm);
    assert.equal(speeds.at(-1),sp.redline);
    assert.equal(!!phaseAligned,base==='f56');
    for(const rpm of speeds){
      const row=clips.filter(c=>c[0]===rpm);
      assert.deepEqual(row.map(c=>c[1]),[.15,.5,1]);
      for(const [,,pcm] of row){
        assert.ok(!original.has(pcm));
        const samples=Int8Array.from(Buffer.from(pcm,'base64'));
        const cycles=samples.length*rpm/(120*banks.sampleRate);
        assert.ok(cycles>1.99&&Math.abs(cycles-Math.round(cycles))<(phaseAligned?1e-9:.002));
        assert.ok(samples.some(s=>s!==0)&&samples.every(s=>Math.abs(s)<127));
      }
    }
  }
});
