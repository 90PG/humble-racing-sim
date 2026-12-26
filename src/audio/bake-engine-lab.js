'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const {renderCycle}=require('./engine-lab');
const root=path.resolve(__dirname,'../..');
const loads=[0,.40,1], samples=384, harmonics=48;
const displacement={
  x7g07:2.993,e60535d:2.993,e46330ci:2.979,e46330cd:2.993,e82135i:2.979,e87120i:1.995,cl7:1.998,dc5:1.998,dc5fl:1.998,dc5s:1.998,ep3:1.998,ep3fl:1.998,fd2:1.998,fl5:1.995,eg6:1.595,
  e46325i:2.494,e46330i:2.979,e46325it:2.494,e46330it:2.979,e46325ti:2.494,e46325tilci:2.494,
  e46m3:3.246,e46330cicab:2.979,e46m3cab:3.246,
  r53:1.598,nb1:1.839,nb8:1.839,nc1:1.998,nc2:1.998,nc:1.998,
  nc1rht:1.998,nc2rht:1.998,nc3rht:1.998,
  nd115:1.496,nd120:1.998,nd215:1.496,nd220:1.998,nd315:1.496,nd320:1.998,nd:1.998,nd12r:1.998,nd1rf:1.998,nd2rf:1.998,nd3rf:1.998,gti7:1.984,golf7r:1.984,focusrs:2.261,prado14:3.955,evo3:1.997,
  fit01:1.496,fit08:1.496,fit14:1.496,fit20:1.496,
  r1:.997,cf450sr:.4495,zx820rr:.8188,
  cayman98727:2.687,cayman987:3.387,c6z06:7,vipervx:8.4,f458italia:4.5,f458speciale:4.5,a3rally:2,e90:3,e90323:2.497,m3g80:3,sq7:3.956,x6mf96:4.395,
  gt93:3,tour01:2.5,r32:2.568,r34:2.568,r35:3.799,sport95:2.6,saloon03:5.439,majesta04:4.292,grs184:3.456,
  gtir:1.998,hybrid12:1.5,nhw20:1.5,liftback10:1.8,city13:1.5,zc31s:1.6,utility16:2.5,crv:2.354,
  broncoraptor:3,wrxsti:1.994,wrx:1.998,ek9:1.595,s2000:2,na6:1.597,na8:1.839,gryaris:1.6,gt86:1.998,gr86:2.387,rx8:1.308,sedan05:1.8,pickup15:2.8,hiace200:2.8,van20:2.8,f45tourer:1.5,f60jcw:1.998,
  campervan:2.2,bus:3.0,logtruck:6.6,stocktruck:4.5,milktruck:6.7,containertruck:3.0,tractor:1.318,
  fv2653:12.809,fp1640:10.671,sv650:.645,gsxr750:.75,vstrom650:.645,mt03:.320,monkey125:.123,mc22:.249};
const bases=Array.from({length:harmonics},(_,i)=>Array.from({length:samples},(_,j)=>{
  const phase=2*Math.PI*(i+1)*j/samples;
  return [Math.cos(phase)*2/samples,Math.sin(phase)*2/samples];
}));

function readDefinitions(file,name){
  const source=fs.readFileSync(path.join(root,'src/js',file),'utf8');
  return vm.runInNewContext(source+'\n'+name);
}

// Bore and stroke (mm), geometric compression, approximate intake path (m).
const engineDimensions={
  sq7:[83,91.4,16,.43],
  cayman98727:[85.5,78,11.3,.29],
  cayman987:[96,78,11.1,.31],
  grs184:[94,83,11.8,.34],
  gt86:[86,86,12.5,.34],gr86:[94,86,12.5,.32],
  wrxsti:[92,75,8,.32],wrx:[86,86,10.6,.34],
  e90323:[82,78.8,10.5,.35],
  x7g07:[84,90,16.5,.41],e60535d:[84,90,16.5,.41],e46330ci:[84,89.6,10.2,.36],e46330cd:[84,90,17,.39],e82135i:[84,89.6,10.2,.33],e87120i:[84,90,12,.34],
  e46325i:[84,75,10.5,.35],e46330i:[84,89.6,10.2,.36],e46325it:[84,75,10.5,.35],e46330it:[84,89.6,10.2,.36],e46325ti:[84,75,10.5,.35],e46325tilci:[84,75,10.5,.35],
  e46m3:[87,91,11.5,.4],e46330cicab:[84,89.6,10.2,.36],e46m3cab:[87,91,11.5,.4],
  cl7:[86,86,11.5,.29],dc5:[86,86,11.5,.265],dc5fl:[86,86,11.5,.265],dc5s:[86,86,9.8,.30],ep3:[86,86,11.5,.265],ep3fl:[86,86,11.5,.265],fd2:[86,86,11.7,.265],fl5:[86,85.9,9.8,.30],eg6:[81,77.4,10.4,.30],r53:[77,85.8,8.3,.28],crv:[87,99,10,.34],
  na6:[78,83.6,9.4,.30],na8:[83,85,9,.31],
  nb1:[83,85,9.5,.31],nb8:[83,85,10.5,.32],nc1:[87.5,83.1,10.8,.34],nc2:[87.5,83.1,10.8,.34],nc:[87.5,83.1,10.8,.34],
  nc1rht:[87.5,83.1,10.8,.34],nc2rht:[87.5,83.1,10.8,.34],nc3rht:[87.5,83.1,10.8,.34],
  nd115:[74.5,85.8,13,.31],nd120:[83.5,91.2,13,.32],
  nd215:[74.5,85.8,13,.31],nd220:[83.5,91.2,13,.33],
  nd315:[74.5,85.8,13,.31],nd320:[83.5,91.2,13,.33],nd:[83.5,91.2,13,.33],nd12r:[83.5,91.2,13,.33],
  nd1rf:[83.5,91.2,13,.33],nd2rf:[83.5,91.2,13,.33],nd3rf:[83.5,91.2,13,.33],
  // 四代飞度均为 1.496 L，缸径 73 × 行程 89.4 mm。L15A、L15B、L15Z 分别采用日规压缩比。
  fit01:[73,89.4,10.4,.28],fit08:[73,89.4,10.4,.28],fit14:[73,89.4,11.5,.28],fit20:[73,89.4,10.6,.28],
  gti7:[82.5,92.8,9.6,.32],golf7r:[82.5,92.8,9.3,.31],focusrs:[87.6,94,9.4,.32],prado14:[94,95,10.4,.40],evo3:[85,88,9,.30],
  r1:[79,50.9,13,.175],cf450sr:[72,55.2,11.5,.205],zx820rr:[80,54.3,13,.186],
  mt03:[68,44.1,11.2,.2],monkey125:[50,63.1,10,.22],mc22:[48.5,33.8,11.5,.14],
  sv650:[81,62.6,11.2,.21],vstrom650:[81,62.6,11.2,.26],gsxr750:[70,48.7,12.5,.17],
  hybrid12:[75,84.7,13.4,.39],nhw20:[75,84.7,13,.42],liftback10:[80.5,88.3,13,.44],
  city13:[78,78,9.5,.29],zc31s:[78,83,11.1,.33],utility16:[90,98,10.4,.42],sedan05:[79,91.5,10,.36],
  pickup15:[92,103.6,15.6,.49],hiace200:[92,103.6,15.6,.51],van20:[92,103.6,15.6,.53],
  r32:[86,73.7,8.5,.29],r34:[86,73.7,8.5,.265],r35:[95.5,88.4,9,.315],
  gt93:[86,86,8.5,.34],tour01:[86,71.5,9,.38],sport95:[86,73.7,8.5,.27],
  saloon03:[97,92,9,.35]
};
function profileOf(id,spec,sound){
  if(['ek9race','ek9fl','ek9flrace','ek9rx'].includes(id))id='ek9';
  // Rotary approximation: one 654 cc chamber per pulse, twice per shaft revolution.
  const litres=displacement[id]/(spec.rotors||spec.cyl);
  if(!Number.isFinite(litres))throw Error('Engine lab displacement missing: '+id);
  // Without measured dimensions, use a near-square cylinder and scale ports by bore.
  const dimensions=engineDimensions[id];
  const square=Math.cbrt(4*litres*.001/Math.PI);
  const bore=dimensions?dimensions[0]/1000:id==='ek9'?.081:id==='s2000'?.087:id==='x6mf96'?.089:square;
  const stroke=dimensions?dimensions[1]/1000:id==='ek9'?.0774:id==='s2000'?.084:id==='x6mf96'?.0883:square;
  const turbo=!!sound.turbo;
  const geometry={bore,stroke,rod:id==='ek9'?.1424:stroke*1.7,compression:id==='ek9'?10.8:turbo?10.5:10.4,
    intakeValve:bore*.40,exhaustValve:bore*.35,throttle:bore*.72,runner:bore*.49,
    plenum:Math.max(.0013,displacement[id]*.0011),intakeLength:.32,
    intake:[348,586,bore*.112],exhaust:[turbo?126:142,370,bore*.106]};
  // Low cam lift curves are effective estimates until cam measurements are available.
  if(id==='ek9')Object.assign(geometry,{intakeValve:.033,exhaustValve:.028,throttle:.060,runner:.041,
    plenum:.0021,intakeLength:.31,intake:[350,570,.0086],exhaust:[145,362,.0078]});
  // Honda R&D Technical Review 11(1), Tables 1 and Fig.16 (Japanese F20C).
  if(dimensions){
    geometry.compression=dimensions[2];
    geometry.intakeLength=dimensions[3];
  }
  if(id==='s2000')Object.assign(geometry,{compression:11.7,intakeValve:.036,exhaustValve:.031});
  const lab=sound.lab;
  if(lab){
    // 94 × 81 mm F136. Speciale brochure p.14 specifies +5% valve lift
    // and 10 mm shorter inlet passages relative to Italia.
    Object.assign(geometry,{bore:.094,stroke:.081,rod:.081*1.7,compression:lab.compression,
      intakeLength:lab.intakeLength,intake:[348,586,.0105*(lab.intakeLift??1)],
      exhaust:[142,370,.0100*(lab.intakeLift??1)]});
  }
  const paths=sound.banks.map(([angles,,delay],i)=>({
    angles:angles.map(angle=>angle+delay),
    primary:(i===1?sound.exhaust.bankB??sound.exhaust.bank:sound.exhaust.bank)*.37,
    secondary:turbo?.22:.36,collector:sound.exhaust.collector*.55,
    tail:sound.exhaust.tailpipes?.[i]??.58,diameter:geometry.bore*.43
  }));
  if(id==='ek9')paths.splice(0,paths.length,...[[0,360],[180,540]].map(angles=>({
    angles,primary:.33,secondary:.36,collector:.66,tail:.58,diameter:.034
  })));
  return {paths,geometry,turbo,mergeTail:id==='ek9'||!!lab?.centralOutlet,
    boostPa:turbo?95000:0,idleRpm:spec.idleRpm,intakeMix:lab?.intakeMix,chamberLength:lab?.closedChamber};
}

function renderValvedCycle(profile,sound,openProfile,rpm,load){
  if(!openProfile)return renderCycle(profile,rpm,load,samples);
  const {rpm:start,fade}=sound.exhaust.bypass;
  const valve=(rpm-start)/fade,throttle=(load-.19)/.59;
  const smooth=value=>{const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x)};
  const blend=smooth(valve)*smooth(throttle);
  if(blend===1)return renderCycle(openProfile,rpm,load,samples);
  const quiet=renderCycle(profile,rpm,load,samples);
  if(blend===0)return quiet;
  const open=renderCycle(openProfile,rpm,load,samples);
  return quiet.map((v,i)=>v*(1-blend)+open[i]*blend);
}

// Convert angles checked at 1 mm to the endpoints of the solver's sine-squared
// lift curve. Treating the checked angles as zero lift shortens both events.
function camAtSeat([open,close,lift]){
  const measuredFraction=1-2*Math.asin(Math.sqrt(.001/lift))/Math.PI;
  const extra=(close-open)*(1/measuredFraction-1)/2;
  return [open-extra,close+extra,lift];
}

function harmonicsOf(cycle){
  return bases.flatMap(basis=>{
    let real=0,imag=0;
    for(let i=0;i<cycle.length;i++){
      real+=cycle[i]*basis[i][0];
      imag+=cycle[i]*basis[i][1];
    }
    return [real,imag];
  });
}

function alignFiringPhase(grid,cylinders,reference){
  const fundamental=(cylinders-1)*2;
  const phases=grid.map(row=>row.map(wave=>Math.atan2(wave[fundamental+1],wave[fundamental])));
  for(let i=0;i<grid.length;i++)for(let j=0;j<grid[i].length;j++){
    const previous=reference?reference[i][j]:i?phases[i-1][j]:j?phases[i][j-1]:phases[i][j];
    const delta=phases[i][j]-previous;
    phases[i][j]=previous+Math.atan2(Math.sin(delta),Math.cos(delta));
    const wave=grid[i][j];
    for(let k=0;k<wave.length;k+=2){
      const phase=(k/2+1)*phases[i][j]/cylinders;
      const [real,imag]=[wave[k],wave[k+1]];
      wave[k]=real*Math.cos(phase)+imag*Math.sin(phase);
      wave[k+1]=imag*Math.cos(phase)-real*Math.sin(phase);
    }
  }
  return phases;
}

function calibrateHarmonics(wave,targets,cylinders){
  // Keep the phase from the flow/pipe solver. Match the measured firing orders
  // and carry its finer harmonics through at the calibrated overall level.
  const fundamental=(cylinders-1)*2;
  const gain=(targets[0]*.0001)/Math.max(1e-6,Math.hypot(wave[fundamental],wave[fundamental+1]));
  const calibrated=wave.map(x=>x*Math.min(gain,2));
  targets.forEach((amplitude,i)=>{
    const k=((i+1)*cylinders-1)*2;
    const phase=Math.atan2(wave[k+1],wave[k]);
    calibrated[k]=amplitude*.0001*Math.cos(phase);
    calibrated[k+1]=amplitude*.0001*Math.sin(phase);
  });
  return calibrated.map(x=>Math.round(x*100000));
}

function bakeEngineLab(){
  const specs=require('../js/simulation/vehicle-dynamics/310-car-specs.mjs').createPowertrain().CAR_SPECS;
  const sounds=readDefinitions('presentation/audio/474-audio.js','ENGINE_SOUND');
  const models={};
  for(const [id,spec] of Object.entries(specs)){
    if(spec.electric||spec.bicycle)continue;
    const sound=sounds[id],profile=profileOf(id,spec,sound);
    const rpms=[spec.idleRpm,...[.30,.50,.70,.87].map(f=>Math.round(spec.redline*f)),spec.maxRpm];
    const highCam=sound.highCam,lab=sound.lab;
    if(highCam)rpms.push(highCam.onRpm);
    if(lab)rpms.push(sound.exhaust.bypass.rpm,sound.exhaust.bypass.rpm+sound.exhaust.bypass.fade,8400);
    rpms.sort((a,b)=>a-b);
    const openProfile=lab?{...profile,mergeTail:false,chamberLength:lab.openChamber,
      paths:profile.paths.map((path,i)=>({...path,tail:sound.exhaust.bypass.tails[i]}))}:null;
    const renderGrid=profile=>rpms.map(rpm=>loads.map(load=>harmonicsOf(renderValvedCycle(profile,sound,openProfile,rpm,load))));
    const grid=renderGrid(profile);
    // A passage through a resonant node can rotate the pressure wave far
    // enough to cancel its neighbor when blended. Align the firing harmonic.
    const pulses=spec.rotors?2*spec.rotors:spec.cyl;
    const phases=alignFiringPhase(grid,pulses);
    let highGrid;
    if(highCam){
      const geometry={...profile.geometry,intake:camAtSeat(highCam.intake),exhaust:camAtSeat(highCam.exhaust)};
      highGrid=renderGrid({...profile,geometry});
      alignFiringPhase(highGrid,pulses,phases);
    }
    // Calibrate one reference gain per engine, retaining the solver's relative
    // magnitude at each operating point. A soft ceiling controls isolated peaks.
    const rms=wave=>Math.sqrt(wave.reduce((power,x)=>power+x*x,0)/2);
    const fullLoad=grid.slice(1).map((row,i)=>rms((highGrid&&rpms[i+1]>=highCam.onRpm?highGrid[i+1]:row).at(-1))).sort((a,b)=>a-b);
    const reference=fullLoad[Math.floor(fullLoad.length/2)];
    if(!(reference>1e-5))throw Error('Engine lab produced a silent engine: '+id);
    const scaleWaves=grid=>grid.flatMap((row,i)=>row.map((wave,j)=>{
      const target=sound.labReference?.[i]?.[j];
      if(target)return calibrateHarmonics(wave,target,pulses);
      const val=rms(wave), relative=val/reference;
      const load=loads[j],rev=rpms[i]/spec.maxRpm;
      const envelope=load===0 ? .075+.13*rev : .19+.81*load;
      // labLevel 按车重锚满负载响度：真实车队满油门响度差 >6dB（F458 远响于 NA Miata），
      // 通用包络会把全车队压进 ±4dB 的假平坦带。锚点=删除旧声浪前实测的经典声道满油门电平
      // （历次按真车听感标定并验收过）：m3g80 −9.2 / wrxsti −8.1 / broncoraptor −10.6 /
      // gryaris −15.7 / f45tourer −18 dBFS；其余车沿用 .16（lab.level 优先，a3rally 另有
      // labReference 逐阶实测标定，不经本系数）。
      const level=(sound.labLevel??lab?.level??.16)*envelope*Math.min(1.4,Math.max(.45,Math.sqrt(relative)));
      return wave.map(coef=>Math.round(100000*coef*level/Math.max(1e-6,val)));
    }));
    models[id]={rpms,waves:scaleWaves(grid)};
    if(highGrid)models[id].highWaves=scaleWaves(highGrid);
  }
  return {loads,models};
}

module.exports={bakeEngineLab};
