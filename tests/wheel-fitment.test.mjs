import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,defaultSetup} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {factoryWheel} from '../src/js/simulation/vehicle-dynamics/wheel-fitment.mjs';
import {resolveSettings,settingsForSave} from '../src/js/application/settings.mjs';

const close=(a,b,label,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,label+' '+a+' vs '+b);

test('E9x M3 keeps staggered rim widths with both 18- and 19-inch tyres',()=>{
  const {CAR_SPECS,wheelSets,rimChoices}=new GameContext().simulation;
  for(const id of ['e90m3','e92m3','e93m3']){
    const sets=wheelSets(CAR_SPECS[id]);
    for(const [step,profile] of [[0,40],[1,35]]){
      const fit=sets.find(s=>s.rimStep===step&&s.wF===0&&s.wR===0);
      assert.ok(fit,id+' rim step '+step);
      for(const [i,w] of fit.axles.entries()){
        const width=i?9.5:8.5;
        assert.deepEqual([w.mm,w.aspect,w.inches,w.j],[i?265:245,profile,18+step,width],id);
        assert.ok(rimChoices(w).includes(width),id+' '+w.size+' '+width+'J');
      }
    }
  }
});

test('all tyre packages and half-inch rims are physically bounded and reversible',()=>{
  const game=new GameContext();
  const {CAR_SPECS,SPEC_BASE,wheelSets,rimChoices,applySpec,setupSig,tyreWidthMm}=game.simulation;
  let count=0;
  for(const [id,sp] of Object.entries(CAR_SPECS)){
    const g=game.settings.setup[id],sets=wheelSets(sp);
    const stock=sets[0],shape=CAR_SHAPES[id],width=Math.max(...shape.body.map(v=>v[1]))*2;
    // 车库可选目录至少两档轮径；房车/拖拉机这类只有单一实用胎规的车允许只登记原厂一套。
    assert.ok(new Set(sets.map(s=>s.rimStep)).size>1||sets.length===1,id+' diameter options');
    const codes=new Set();
    applySpec(id);
    const key=setupSig(id);
    for(const s of sets){
      const k=[s.rimStep,s.wF,s.wR].join('/');
      assert.ok(!codes.has(k),id+' duplicate '+k);
      codes.add(k);
      for(const rimF of rimChoices(s.axles[0]))for(const rimR of rimChoices(s.axles[1])){
        count++;
        Object.assign(g,{rimF,rimR,rimStep:s.rimStep,setIdx:sets.indexOf(s),wF:0,wR:0});
        applySpec(id);
        const {axles,ratioError}=sp.wheelFit;
        assert.ok(ratioError<=(sp.drive==='awd'?.005:.015));
        for(const [i,w] of axles.entries()){
          const base=stock.axles[i],label=id+' '+w.size;
          assert.equal(tyreWidthMm(id,i?'R':'F'),w.mm,label);
          close(w.rimWidth,[rimF,rimR][i]*.0254,label);
          close(w.halfTrack*2,sp.axleTracks[i],label);
          close(w.rimRadius*2,w.inches*.0254,label);
          assert.ok(w.rimWidth<w.width&&w.rimRadius<w.radius,label);
          assert.ok(w.width+2*w.halfTrack<=Math.max(width,base.width+2*base.halfTrack)+1e-8,label);
          if(w.aspect!=null)close(w.radius,w.inches*.0127+w.mm*w.aspect/1e5,label);
          assert.ok(Math.abs(w.radius/base.radius-1)<=.02,label);
          close(w.rolling/(sp.bike?base.radius:SPEC_BASE[id].wheelR),w.radius/base.radius,label);
          assert.ok(w.inertia>0&&Number.isFinite(w.inertia));
          if(w.inches>base.inches)assert.ok(w.radius-w.rimRadius<base.radius-base.rimRadius,label);
        }
        if(!sp.wheelFit.stock)assert.notEqual(setupSig(id),key);
        const first=sp.wheelFit;
        applySpec(id);
        assert.deepEqual(sp.wheelFit,first);
        // 自由胎宽：+2 格只改物理宽度（stock 标记随之失真），轮组套件（半径/轮辋/规格）原地不动
        g.wF=2;
        applySpec(id);
        assert.equal(tyreWidthMm(id,'F'),sp.wheelFit.axles[0].mm+20,id+' free width');
        assert.equal(sp.wheelFit.stock,false);
        g.wF=0;
        applySpec(id);
        assert.deepEqual(sp.wheelFit,first);
      }
    }
    Object.assign(g,{...defaultSetup(),setIdx:0});
    applySpec(id);
    close(sp.wheelR,SPEC_BASE[id].wheelR,id+' restored rolling radius');
    assert.equal(setupSig(id),key);
    assert.equal(sp.wheelFit.stock,true);
  }
  assert.ok(count>500);
});

test('tyre changes update gearing, steering clearance and per-axle contacts, styling leaves performance unchanged',()=>{
  const game=new GameContext(),sim=game.simulation;
  const id='e90',s=game.settings.setup[id],spec=sim.CAR_SPECS[id];
  sim.applySpec(id);
  const {wheelR}=spec;
  const set=sim.wheelChange(spec,s,'rimStep',1);
  assert.equal(set.axles[0].size,'225/35 R19');
  assert.equal(set.axles[1].size,'255/30 R19');
  s.rimStep=1;
  s.setIdx=sim.wheelSets(spec,false).indexOf(set);
  sim.applySpec(id);
  const sig=sim.setupSig(id),before=structuredClone(spec);
  s.rimStyle=7;
  sim.applySpec(id);
  assert.equal(sim.setupSig(id),sig);
  assert.deepEqual(spec,before);
  const [f,r]=spec.wheelFit.axles;
  assert.notEqual(f.rolling,r.rolling);
  close(spec.wheelR,wheelR*635.6/635.7,'driven radius');
  assert.ok(f.inertia>1&&r.inertia>1);
  const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=> 'tarmac');
  car.speed=18;car.gear=3;
  car.wheelOmega=wheels.map(w=>18/(w.front?f:r).rolling);
  close(sim.drivenWheelRpm(car),18*60/(2*Math.PI*r.rolling),'engine carrier');
  const rb=sim.ensureRb(car);
  close(rb.p[1],spec.cgHeight+f.delta*spec.wdF+r.delta*(1-spec.wdF),'body height');
  for(let i=0;i<120;i++){
    sim.stepVehicleMotion(car,{throttle:.1,brake:0,steer:0},wheels,'tarmac',1/120,{manual:true,abs:true,esc:2,tc:2});
    assert.ok(Number.isFinite(car.speed+car.yawRate+car.wheelspin));
    assert.ok(Math.abs(car.lateral)<.1);
  }
  assert.ok(car.speed>14);
  for(const [i,v] of car.wheelOmega.entries())close(v*spec.wheelFit.axles[i>>1].rolling,car.speed,'rolling speed',.45);
});

test('saved wheel selections and paint survive loading and lessons, invalid combinations fall back',()=>{
  const options={stageCount:1},d=resolveSettings({},options);
  Object.assign(d.setup.e90,{setIdx:5,rimStep:1,rimF:8.5,rimR:9.5,rimStyle:7});
  d.carColor.e90={rim:'#345678'};
  const saved=settingsForSave({...d,setup:{...d.setup,e90:defaultSetup()}},'e90',
    {type:'e90',setup:d.setup.e90,upg:d.upgrades.e90});
  const loaded=resolveSettings(JSON.parse(JSON.stringify(saved)),options);
  assert.deepEqual(loaded.setup.e90,d.setup.e90);
  assert.equal(loaded.carColor.e90.rim,'#345678');
  const g=new GameContext({settings:loaded}),sim=g.simulation;
  sim.applySpec('e90');
  assert.deepEqual(sim.CAR_SPECS.e90.wheelFit.axles.map(w=>w.j),[8.5,9.5]);
  // 越界的目录选择回落出厂套件；越界步数一并清零
  Object.assign(loaded.setup.e90,{setIdx:999,rimStep:3,wF:3,wR:-3,rimF:13,rimR:2});
  sim.applySpec('e90');
  assert.equal(sim.CAR_SPECS.e90.wheelFit.stock,true);
  assert.equal(loaded.setup.e90.wF,0);
  assert.equal(loaded.setup.e90.wR,0);
  const bad=resolveSettings({setup:{e90:{rimStep:1.1,rimF:4.2,rimStyle:1.1,wF:.4}}},options);
  assert.deepEqual(bad.setup.e90,defaultSetup());
  const old=resolveSettings({setup:{e90:{wF:1,wR:1}}},options);
  const legacy=new GameContext({settings:old});
  legacy.simulation.applySpec('e90');
  assert.equal(legacy.simulation.CAR_SPECS.e90.wheelFit.axles[1].size,'265/35 R18');
});

test('Viper factory rims retain the Rattler, both Venom finishes and the late Sidewinder II split',()=>{
  const {rimDesigns,wheelFace,CAR_SPECS}=new GameContext().simulation;
  const faces=[0,25,26,27].map(index=>rimDesigns[wheelFace(CAR_SPECS.vipervx,index)]);
  const [rattler,polished,painted,track]=faces;
  assert.ok(faces.every(face=>face.lugs===6));
  assert.equal(rattler.count,5);
  assert.ok(!rattler.paired);
  assert.ok(faces.slice(1).every(face=>face.paired&&face.count===6));
  assert.deepEqual(polished.sections,painted.sections);
  assert.ok(polished.machined&&!painted.machined);
  assert.ok(track.sections[2][1]<track.sections[1][1]);
  assert.ok(track.sections.at(-1)[1]>painted.sections.at(-1)[1]);
});

test('each car registers its available original faces and all saved style IDs stay stable',()=>{
  const game=new GameContext(),sim=game.simulation;
  const {rimStyles,rimDesigns,wheelFace,CAR_SPECS}=sim;
  assert.deepEqual(rimStyles.slice(0,7),['factory','five','six','seven','split','multi','rally']);
  assert.equal(new Set(rimStyles).size,rimStyles.length);
  const originals=new Set();
  for(const sp of Object.values(CAR_SPECS)){
    const face=wheelFace(sp,0);
    assert.equal(wheelFace(sp),face);
    assert.equal(wheelFace(sp,999),face);
    for(const [index,name] of rimStyles.entries()){
      if(!name.startsWith('factory'))continue;
      const letter=name.slice(7)||'A';
      const key=wheelFace(sp,index);
      if(!sp.wheels.faces[letter]){
        assert.equal(key,face,sp.id);
        continue;
      }
      assert.equal(rimDesigns[key].letter,letter,sp.id);
      assert.equal(rimDesigns[key].lugs,rimDesigns[face].lugs);
      originals.add(key);
    }
  }
  assert.equal(originals.size,Object.values(CAR_SPECS).reduce((n,sp)=>n+Object.keys(sp.wheels.faces).length,0));
  assert.equal(originals.size+18,Object.keys(rimDesigns).length);
  const brands=new Set();
  const options={stageCount:1},id='e90',setup=game.settings.setup[id];
  sim.applySpec(id);
  const stock=structuredClone(CAR_SPECS[id]),signature=sim.setupSig(id);
  for(const [index,name] of rimStyles.entries()){
    setup.rimStyle=index;
    sim.applySpec(id);
    assert.equal(sim.setupSig(id),signature,name);
    assert.deepEqual(CAR_SPECS[id],stock,name);
    const saved=JSON.parse(JSON.stringify(settingsForSave(game.settings)));
    const restored=resolveSettings(saved,options).setup[id];
    if(index>=1&&index<=6){
      assert.equal(restored.rimStyle,0,name);
      assert.equal(wheelFace(stock,index),wheelFace(stock,0));
      assert.equal(rimDesigns[name],undefined);
      continue;
    }
    assert.equal(restored.rimStyle,index,name);
    if(!originals.has(wheelFace(stock,index)))assert.equal(wheelFace(stock,index),name);
    if(index>6&&index<25){
      assert.ok(rimDesigns[name].brand&&Number.isInteger(rimDesigns[name].color));
      brands.add(rimDesigns[name].brand);
    }
  }
  assert.deepEqual([...brands],['BBS','RAYS','ENKEI','OZ Racing','WORK','YOKOHAMA','RS Watanabe']);
  assert.deepEqual(rimStyles.slice(7,25).map(key=>rimDesigns[key].model),[
    'LM','SUPER-RS','RI-A','RG-R','FI-R','VOLK RACING TE37 SAGA S-plus','VOLK RACING CE28N',
    'VOLK RACING ZE40','VOLK RACING G025','gramLIGHTS 57DR','RPF1','NT03+M','PF01','TS-10',
    'Superturismo GT','MEISTER S1 3P','SUPER ADVAN Racing SA3R','Eight Spoke R'
  ]);
  for(const rimStyle of [-1,.5,rimStyles.length,999,'7']){
    assert.equal(resolveSettings({setup:{e90:{rimStyle}}},options).setup.e90.rimStyle,0);
  }
});

test('original B to D selections stay with their own cars across a lesson and save cycle',()=>{
  const settings=resolveSettings({},{stageCount:1});
  const {simulation:sim}=new GameContext({settings});
  const ids=Object.keys(sim.CAR_SPECS);
  for(const [i,id] of ids.entries()){
    settings.setup[id].rimStyle=25+i%3;
    if(i%2)settings.carColor[id]={rim:'#6699cc'};
  }
  const type='e90',stock={type,setup:settings.setup[type],upg:settings.upgrades[type]};
  const lesson={...settings,setup:{...settings.setup,[type]:defaultSetup()}};
  const saved=settingsForSave(lesson,type,stock);
  const restored=resolveSettings(JSON.parse(JSON.stringify(saved)),{stageCount:1});
  for(const [i,id] of ids.entries()){
    const key=sim.wheelFace(sim.CAR_SPECS[id],restored.setup[id].rimStyle);
    assert.equal(key,'oem-'+id+'-'+(sim.CAR_SPECS[id].wheels.faces['BCD'[i%3]]?'BCD'[i%3]:'A'));
    assert.equal(restored.carColor[id]?.rim,settings.carColor[id]?.rim);
  }
});

test('large brake kits fit the stock wheel and reject undersized barrels on either axle',()=>{
  const game=new GameContext(),sim=game.simulation;
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    const setup=game.settings.setup[id],upgrade=game.settings.upgrades[id];
    const all=sim.wheelSets(sp,false),large=sim.wheelSets(sp,true);
    assert.equal(large[0],all[0]);
    upgrade.b=2;
    for(const set of all){
      Object.assign(setup,{rimStep:set.rimStep,setIdx:all.indexOf(set),wF:0,wR:0});
      sim.applySpec(id);
      assert.equal(sim.wheelSets(sp),large);
      assert.equal(sp.wheelFit.stock,!large.includes(set)||set===all[0]);
      for(const [i,axle] of sp.wheelFit.axles.entries()){
        assert.ok(axle.brakeGap>=.003-1e-9,id);
        assert.ok(axle.discRadius>=sim.factoryWheel(sp,i).discRadius,id);
      }
    }
    if(id==='e90'){
      assert.ok(all.some(s=>s.rimStep===-1));
      assert.ok(!large.some(s=>s.rimStep===-1));
    }
  }
});

test('2017 SQ7 TDI defaults to the 46R set and retains both smaller factory sizes',()=>{
  const game=new GameContext();
  const {CAR_SPECS,wheelSets,rimDesigns,wheelFace}=game.simulation;
  const sp=CAR_SPECS.sq7;
  const sets=wheelSets(sp);
  assert.deepEqual(sets.map(s=>s.axles.map(w=>[w.size,w.j])),[
    [['285/35 R22',10],['285/35 R22',10]],
    [['285/40 R21',9.5],['285/40 R21',9.5]],
    [['285/45 R20',9],['285/45 R20',9]]
  ]);
  const wheel=sets[0].axles[0];
  close(wheel.radius*2000,758.3,'SQ7 overall diameter');
  close((wheel.radius-wheel.rimRadius)*1000,99.75,'SQ7 sidewall');
  const face=rimDesigns[wheelFace(sp,0)];
  assert.equal(face.count,5);
  assert.ok(face.centreArm&&face.paired&&face.machined);
  for(const [oldIndex,newIndex] of [[1,1],[2,0]]){
    const saved={setup:{sq7:{rimStep:oldIndex,setIdx:oldIndex,rimStyle:25}}};
    const setup=resolveSettings(saved,{stageCount:1}).setup.sq7;
    assert.equal(setup.setIdx,newIndex);
    assert.equal(setup.rimStep,sets[newIndex].rimStep);
    assert.equal(setup.rimStyle,25);
  }
});

test('CR-V RM4 24G keeps official 2620 wheelbase, 1565 track and 225/65R17 6.5J wheels in spec and assembled meshes',()=>{
  const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
  const T=new Function('window',three+';return window.THREE')({});
  bindThree(T);
  const game=new GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
  applySpec('crv');
  const sp=CAR_SPECS.crv;
  const {wheelFace,rimDesigns}=game.simulation;
  const stock=rimDesigns[wheelFace(sp,0)];
  assert.equal(stock.count,5);
  assert.equal(stock.paired,true);
  assert.equal(stock.lugPhase,0,'RM4 mounting holes align with the narrow slots');
  const [,middle,tip]=stock.sections;
  assert.ok(tip[2]>middle[2]*1.8,'RM4 blades flare toward the lip');
  assert.ok(stock.sections.every(([,offset,halfWidth])=>offset>halfWidth),'RM4 pairs stay separated');
  close(sp.wheelbase*1000,2620,'CR-V official wheelbase mm');
  close(sp.axleTracks[0]*1000,1565,'CR-V front track mm');
  close(sp.axleTracks[1]*1000,1565,'CR-V rear track mm');
  assert.equal(sp.wheelR,0.36215);
  for(const i of [0,1]){
    const w=factoryWheel(sp,i);
    assert.equal(w.size,'225/65 R17');
    close(w.mm,225,'CR-V tyre section width mm');
    close(w.width,0.225,'CR-V tyre width m');
    assert.equal(w.aspect,65);
    assert.equal(w.inches,17);
    assert.equal(w.j,6.5);
    close(w.rimWidth,6.5*25.4/1000,'CR-V 6.5J rim width m');
    close(w.rimRadius*2000,17*25.4,'CR-V 17-inch rim diameter mm');
    close(w.radius*2000,431.8+2*225*0.65,'CR-V 225/65R17 overall tyre diameter mm');
    close(w.halfTrack*1000,782.5,'CR-V wheel centre-plane half track mm');
  }

  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
    contactShadow:()=>new T.Texture(),
  });
  const model=makeCar('crv',true).models.crv;
  model.wheelsGroup.updateMatrixWorld(true,true);
  const xs=model.wheels.map(w=>w.pivot.position.x),zs=model.wheels.map(w=>w.pivot.position.z);
  close((Math.max(...xs)-Math.min(...xs))*1000,1565,'CR-V assembled wheel pivot track mm',1e-6);
  close((Math.max(...zs)-Math.min(...zs))*1000,2620,'CR-V assembled wheel pivot wheelbase mm',1e-6);
  for(const w of model.wheels){
    close(w.pivot.position.y*1000,362.15,'CR-V wheel centre height above ground mm',1e-6);
    w.pivot.updateWorldMatrix(true,true);
    const inv=new T.Matrix4().copy(w.pivot.matrixWorld).invert();
    let tyre=null,rim=null;
    w.pivot.traverse(n=>{
      if(!n.isMesh)return;
      const col=n.material?.color?.getHex();
      if(col===CAR_SHAPES.crv.rimColor)rim=n;
      else if(col===0x20242a)tyre=n;
    });
    assert.ok(tyre&&rim,'CR-V wheel has tyre and rim meshes');
    for(const [mesh,expW,expD,label] of [[tyre,225,724.3,'tyre'],[rim,165.1,431.8,'rim']]){
      const g=mesh.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld));
      g.computeBoundingBox();
      const size=g.boundingBox.getSize(new T.Vector3());
      close(size.x*1000,expW,`CR-V ${label} width mm`,0.02);
      close(size.y*1000,expD,`CR-V ${label} diameter Y mm`,0.02);
      close(size.z*1000,expD,`CR-V ${label} diameter Z mm`,0.02);
      g.dispose();
    }
  }
});

test('Swift Sport factory alloys align the five studs with ZC32S centre spokes and between ZC33S windows',()=>{
  const {CAR_SPECS,rimDesigns,wheelFace}=new GameContext().simulation;
  for(const id of ['zc32s','zc33s']){
    const spec=CAR_SPECS[id],face=rimDesigns[wheelFace(spec,0)];
    for(const rimStyle of [25,26,27,7,24]){
      const saved={setup:{[id]:{rimStyle}}};
      const restored=resolveSettings(saved,{stageCount:1}).setup[id];
      assert.equal(restored.rimStyle,rimStyle>=25?0:rimStyle,id);
      assert.equal(wheelFace(spec,rimStyle),wheelFace(spec,restored.rimStyle));
    }
    assert.deepEqual([face.count,face.paired,face.lugs,face.pcd,face.emblem],[5,true,5,.1143,'S']);
    assert.equal(face.lugPhase??0,id==='zc32s'?0:.5);
    assert.equal(!!face.machined,id==='zc33s');
    const end=face.centreArm.at(-1)[0];
    if(id==='zc32s'){
      assert.ok(end>1-face.lip);
      assert.ok(face.centreArm.at(-1)[2]>face.sections.at(-1)[2]);
    }else{
      assert.ok(end<.4);
      assert.ok(face.sections.at(-2)[1]>face.sections.at(-1)[1]);
      assert.ok(face.intermediate);
    }
  }
});
