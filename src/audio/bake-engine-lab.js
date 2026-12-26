'use strict';
const {vehicles}=require('../js/simulation/vehicle-dynamics/vehicle-records.mjs');
const {renderCycle}=require('./engine-lab');
const loads=[0,.40,1], samples=384, harmonics=48;
const bases=Array.from({length:harmonics},(_,i)=>Array.from({length:samples},(_,j)=>{
  const phase=2*Math.PI*(i+1)*j/samples;
  return [Math.cos(phase)*2/samples,Math.sin(phase)*2/samples];
}));

function profileOf(id,spec,sound){
  const engine=vehicles[id].engineLab;
  // Rotary approximation: one 654 cc chamber per pulse, twice per shaft revolution.
  const litres=engine.litres/(spec.rotors||spec.cyl);
  if(!Number.isFinite(litres))throw Error('Engine lab displacement missing: '+id);
  // Without measured dimensions, use a near-square cylinder and scale ports by bore.
  const dimensions=engine.dimensions;
  const square=Math.cbrt(4*litres*.001/Math.PI);
  const bore=dimensions?dimensions[0]/1000:(engine.bore??square);
  const stroke=dimensions?dimensions[1]/1000:(engine.stroke??square);
  const turbo=!!sound.turbo;
  const geometry={bore,stroke,rod:stroke*1.7,compression:turbo?10.5:10.4,
    intakeValve:bore*.40,exhaustValve:bore*.35,throttle:bore*.72,runner:bore*.49,
    plenum:Math.max(.0013,engine.litres*.0011),intakeLength:.32,
    intake:[348,586,bore*.112],exhaust:[turbo?126:142,370,bore*.106]};
  if(dimensions){
    geometry.compression=dimensions[2];
    geometry.intakeLength=dimensions[3];
  }
  Object.assign(geometry,engine.geometry);
  const lab=sound.lab;
  if(lab){
    // 94 × 81 mm F136. Speciale brochure p.14 specifies +5% valve lift
    // and 10 mm shorter inlet passages relative to Italia.
    Object.assign(geometry,{bore:.094,stroke:.081,rod:.081*1.7,compression:lab.compression,
      intakeLength:lab.intakeLength,intake:[348,586,.0105*(lab.intakeLift??1)],
      exhaust:[142,370,.0100*(lab.intakeLift??1)]});
  }
  const paths=engine.paths??sound.banks.map(([angles,,delay],i)=>({
    angles:angles.map(angle=>angle+delay),
    primary:(i===1?sound.exhaust.bankB??sound.exhaust.bank:sound.exhaust.bank)*.37,
    secondary:turbo?.22:.36,collector:sound.exhaust.collector*.55,
    tail:sound.exhaust.tailpipes?.[i]??.58,diameter:geometry.bore*.43
  }));
  return {paths,geometry,turbo,mergeTail:!!engine.mergeTail||!!lab?.centralOutlet,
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
  const models={};
  for(const [id,spec] of Object.entries(specs)){
    if(spec.electric||spec.bicycle)continue;
    const sound=vehicles[id].sound,profile=profileOf(id,spec,sound);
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
