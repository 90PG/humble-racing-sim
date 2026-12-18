'use strict';

// Adapted from 发动机声音/engine-lab/dist/{physics,tone,b16b}.mjs.
// The game supplies crank speed and load. Solve a steady operating point here
// without the lab's neutral-speed integrator, controls, or visualization.
const AIR=101325, AIR_RT=287*305, HOT_RT=287*810;
const AIR_SOUND=Math.sqrt(1.4*AIR_RT), HOT_SOUND=Math.sqrt(1.36*287*630);
const TAU=2*Math.PI, CYCLE=720;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const intakeCurve=[0,.19,.38,.55,.65,.70,.72,.72,.72];
const exhaustCurve=[0,.20,.40,.57,.67,.72,.74,.74,.74];
const cam=(angle,[open,close])=>angle<=open||angle>=close?0:Math.sin(Math.PI*(angle-open)/(close-open))**2;
const wrap=angle=>((angle%CYCLE)+CYCLE)%CYCLE;

function piston(angle,r,rod){
  const phase=angle*Math.PI/180, side=r*Math.sin(phase);
  return r*(1-Math.cos(phase))+rod-Math.sqrt(rod*rod-side*side);
}

function portArea(lift,diameter,curve){
  const position=Math.min(curve.length-1,lift/diameter/.05);
  const index=Math.min(curve.length-2,Math.floor(position));
  return Math.PI*.5*diameter**2*(curve[index]+(curve[index+1]-curve[index])*(position-index));
}

function nozzle(area,supply,demand,gasRT,gamma){
  const upstream=Math.max(supply,demand);
  const critical=(2/(gamma+1))**(gamma/(gamma-1));
  const ratio=Math.max(critical,Math.min(supply,demand)/upstream);
  return Math.sign(supply-demand)*area*upstream*
    Math.sqrt(2*gamma/(gasRT*(gamma-1))*(ratio**(2/gamma)-ratio**((gamma+1)/gamma)));
}

function coupledFlow(flow,delta,massPerPascal,rate,impedance){
  if(!flow||!delta)return 0;
  const coupling=impedance*Math.abs(flow/delta);
  const magnitude=Math.abs(flow)*2/(Math.sqrt(4+coupling*coupling)+coupling);
  const equilibrium=Math.abs(delta)*massPerPascal*rate;
  const mean=magnitude>=2*equilibrium?equilibrium:magnitude*(1-magnitude/(4*equilibrium));
  return Math.sign(flow)*mean;
}

class Delay {
  constructor(samples){
    this.samples=clamp(samples,1,32768);
    this.data=new Float64Array(Math.ceil(this.samples)+2);
    this.index=0;
  }
  read(){
    const n=this.data.length, position=(this.index-this.samples+n)%n;
    const i=Math.floor(position),f=position-i;
    return this.data[i]*(1-f)+this.data[(i+1)%n]*f;
  }
  push(value){
    this.data[this.index]=value;
    this.index=(this.index+1)%this.data.length;
  }
}
const section=samples=>({out:new Delay(samples),back:new Delay(samples)});

// Transmission and reflection at an area change use the same junction rule
// as the lab's runner, collector and expansion chamber.
function junction(left,right,leftArea,rightArea){
  return 2*(left*leftArea+right*rightArea)/(leftArea+rightArea);
}

class Tone {
  constructor(rate,modes,echo){
    this.modes=modes.map(([frequency,milliseconds,mix])=>{
      const decay=Math.exp(-1/(rate*milliseconds/1000)),phase=TAU*frequency/rate;
      return {c:decay*Math.cos(phase),s:decay*Math.sin(phase),g:(1-decay)*mix,re:0,im:0};
    });
    this.echo=new Delay(echo*rate);
    this.previous=0;
    this.edgeScale=rate/48000;
  }
  process(pulse){
    const echo=this.echo.read(),edge=(pulse-this.previous)*this.edgeScale;
    this.echo.push(pulse);
    this.previous=pulse;
    let resonance=0;
    for(const mode of this.modes){
      const re=mode.c*mode.re-mode.s*mode.im+pulse*mode.g;
      mode.im=mode.s*mode.re+mode.c*mode.im;
      mode.re=re;
      resonance+=re;
    }
    return .87*pulse+.085*echo+.47*resonance+.26*edge;
  }
}

class OperatingPoint {
  constructor(profile,rpm,load,rate){
    this.rate=rate;
    const {geometry,paths,turbo}=profile;
    this.intakeMix=profile.intakeMix??.30;
    this.turbo=turbo;
    this.r=geometry.stroke/2;
    this.rod=geometry.rod;
    this.area=Math.PI*geometry.bore**2/4;
    this.clearance=this.area*geometry.stroke/(geometry.compression-1);
    this.idle=(1-clamp((rpm-profile.idleRpm)/1200,0,1))*(1-clamp(load/.14,0,1));
    this.opening=.035+.965*load**2-.0265*this.idle;
    this.feedArea=Math.PI*geometry.throttle**2/4*this.opening*.77;
    this.runnerArea=geometry.runner**2;
    this.plenum=geometry.plenum;
    this.pressure=AIR*.8;
    this.boost=turbo?profile.boostPa*clamp((rpm-1400)/1900,0,1)*load**1.6:0;
    this.chargeRT=AIR_RT*(1+.20*this.boost/AIR);
    this.portPressure=AIR+this.boost*.30;
    this.intakeCam=geometry.intake;
    this.exhaustCam=geometry.exhaust;
    this.intakeValve=geometry.intakeValve;
    this.exhaustValve=geometry.exhaustValve;
    this.closingVolume=this.volume(this.intakeCam[1]);
    this.heatVolume=this.volume(.52*55-(12+16*clamp((rpm-1000)/5500,0,1)));
    this.spark=12+16*clamp((rpm-1000)/5500,0,1);
    this.fire=.12+.88*load;
    this.intakeDuct=section(.37*rate/AIR_SOUND);
    this.paths=paths.map(({angles,primary,secondary,collector,tail,diameter})=>{
      const branchArea=diameter**2;
      return {branchArea,secondaryArea:branchArea*1.55,collector,tail,
        secondary:section(secondary*rate/HOT_SOUND),
        branches:angles.map((angle,i)=>({
          angle,inlet:section(geometry.intakeLength*rate/AIR_SOUND),
          outlet:section((primary+i*.012)*rate/HOT_SOUND),
          intakeOpen:false,exhaustOpen:false,intakeMass:0,exhaustMass:0,
          charge:AIR*.8,intakeIncident:0,exhaustIncident:0
        }))
      };
    });
    this.cylinders=this.paths.flatMap(path=>path.branches);
    // The lab's four-two-one example shares one collector. A split tail
    // system keeps two independently loaded paths after the turbochargers.
    const outputs=profile.mergeTail?[this.paths]:this.paths.map(path=>[path]);
    this.outputs=outputs.map(branches=>{
      const {branchArea,collector,tail}=branches[0];
      return {branches,tailArea:branchArea*2.35,chamberArea:branchArea*11,
        collector:section(collector*rate/HOT_SOUND),chamber:section((profile.chamberLength??.39)*rate/HOT_SOUND),
        tail:section(tail*rate/HOT_SOUND)};
    });
    this.intakeTone=new Tone(rate,[[265,24,.75],[690,12,.48],[1320,7,.32]],.0028);
    this.exhaustTone=new Tone(rate,[[122,46,.95],[310,23,.62],[730,11,.40],[1160,7,.22]],.0048);
    this.turbine=1-Math.exp(-TAU*620/rate);
    this.turbineWave=new Float64Array(paths.length);
    this.lastIntake=this.lastTail=this.intakeRadiation=this.tailRadiation=0;
    this.blockLow=this.blockMid=this.blockVoice=0;
    this.radiationPole=Math.exp(-TAU*lerp(24,72,1-this.idle)/rate);
  }

  volume(angle){
    return this.clearance+this.area*piston(angle,this.r,this.rod);
  }

  sample(crank){
    let drawn=0, intakeSum=0, force=0;
    for(const c of this.cylinders){
      const angle=wrap(crank-c.angle),volume=this.volume(angle);
      const inlet=cam(angle,this.intakeCam),outlet=cam(angle,this.exhaustCam);
      const inOpen=inlet>1e-4,outOpen=outlet>1e-4;
      const inBack=c.inlet.back.read()*.94,outBack=c.outlet.back.read()*.96;
      let intakeFlow=0,exhaustFlow=0;
      if(inOpen){
        if(!c.intakeOpen)c.intakeMass=AIR*volume/AIR_RT;
        const port=Math.max(15000,this.pressure+inBack*8200);
        const pocket=c.intakeMass*this.chargeRT/volume;
        const area=portArea(inlet*this.intakeCam[2],this.intakeValve,intakeCurve);
        intakeFlow=coupledFlow(nozzle(area,port,pocket,this.chargeRT,1.4),
          port-pocket,volume/this.chargeRT,this.rate,8200*6.2);
        c.intakeMass=Math.max(.000006,c.intakeMass+intakeFlow/this.rate);
        drawn+=intakeFlow;
      }else if(c.intakeOpen){
        c.charge=clamp(c.intakeMass*AIR_RT/volume,.17*AIR,1.12*AIR+this.boost);
      }
      const compression=c.charge*(this.closingVolume/volume)**1.31;
      const sinceSpark=(angle>540?angle-720:angle)+this.spark;
      const burn=(1-Math.exp(-5*clamp(sinceSpark/55,0,1)**3))/(1-Math.exp(-5));
      const expansion=compression+3.25e6*this.fire*(c.charge/AIR)*
        (this.closingVolume/(this.clearance+this.area*this.r*2))*burn*
        (this.clearance/volume)*(this.heatVolume/volume)**.28;
      const pressure=angle<180
        ? AIR+Math.max(0,expansion-AIR)*Math.exp(-Math.max(0,angle-this.exhaustCam[0])/30)
        : angle<360?AIR+11000*(c.charge/AIR)*outlet:angle<this.intakeCam[1]?c.charge:expansion;
      force+=pressure*this.area;
      if(outOpen){
        if(!c.exhaustOpen)c.exhaustMass=pressure*volume/HOT_RT;
        const pocket=c.exhaustMass*HOT_RT/volume;
        const port=clamp(this.portPressure+outBack*16500,62000,145000+this.boost*.30);
        const area=portArea(outlet*this.exhaustCam[2],this.exhaustValve,exhaustCurve);
        exhaustFlow=coupledFlow(nozzle(area,pocket,port,HOT_RT,1.36),
          pocket-port,volume/HOT_RT,this.rate,16500*5);
        c.exhaustMass=Math.max(0,c.exhaustMass-exhaustFlow/this.rate);
      }
      c.intakeOpen=inOpen;
      c.exhaustOpen=outOpen;
      c.inlet.out.push(-Math.tanh(intakeFlow*6.2)+inBack*(inOpen?.24:.72));
      c.outlet.out.push(Math.tanh(exhaustFlow*5)+outBack*(outOpen?.18:.65));
      c.intakeIncident=c.inlet.out.read()*.95;
      c.exhaustIncident=c.outlet.out.read()*.96;
      intakeSum+=c.intakeIncident;
    }
    const feed=nozzle(this.feedArea,AIR+this.boost,this.pressure,this.chargeRT,1.4);
    this.pressure=clamp(this.pressure+(feed-drawn)*this.chargeRT/(this.rate*this.plenum),18000,1.08*AIR+this.boost);
    const intakeBack=this.intakeDuct.back.read()*.92;
    const ductArea=this.runnerArea*2.4*(.13+.87*this.opening);
    const inletPressure=junction(intakeSum/this.cylinders.length,intakeBack,this.runnerArea*this.cylinders.length,ductArea);
    for(const c of this.cylinders)c.inlet.back.push(inletPressure-c.intakeIncident);
    this.intakeDuct.out.push((inletPressure-intakeBack)*(.34+.66*Math.sqrt(this.opening)));
    const mouth=this.intakeDuct.out.read()*.94;
    this.intakeDuct.back.push(-.71*mouth);
    this.intakeRadiation=mouth-this.lastIntake+.985*this.intakeRadiation;
    this.lastIntake=mouth;
    let tailSum=0;
    for(const [i,path] of this.paths.entries()){
      const {branches,branchArea,secondaryArea,secondary}=path;
      let sum=0;
      for(const c of branches)sum+=c.exhaustIncident;
      const back=secondary.back.read()*.96;
      const combined=junction(sum/branches.length,back,branchArea*branches.length,secondaryArea);
      for(const c of branches)c.outlet.back.push(combined-c.exhaustIncident);
      const wave=combined-back;
      this.turbineWave[i]+=(wave-this.turbineWave[i])*this.turbine;
      secondary.out.push(this.turbo ? .25*wave+.60*this.turbineWave[i] : wave);
      path.incident=secondary.out.read()*.94;
    }
    for(const {branches,tailArea,chamberArea,collector,chamber,tail} of this.outputs){
      let weightedPressure=0,area=0;
      for(const branch of branches){
        weightedPressure+=branch.incident*branch.secondaryArea;
        area+=branch.secondaryArea;
      }
      const collectorBack=collector.back.read()*.94;
      const merge=junction(weightedPressure/area,collectorBack,area,tailArea);
      for(const branch of branches)branch.secondary.back.push(merge-branch.incident);
      collector.out.push(merge-collectorBack);
      const entryWave=collector.out.read()*.94, chamberBack=chamber.back.read()*.90;
      const entry=junction(entryWave,chamberBack,tailArea,chamberArea);
      collector.back.push(entry-entryWave);
      chamber.out.push(entry-chamberBack);
      const wide=chamber.out.read()*.90, reflected=tail.back.read()*.96;
      const exit=junction(wide,reflected,chamberArea,tailArea);
      chamber.back.push(exit-wide);
      tail.out.push(exit-reflected);
      const out=tail.out.read()*.96;
      tail.back.push(-.76*out);
      tailSum+=out;
    }
    this.tailRadiation=tailSum-this.lastTail+this.radiationPole*this.tailRadiation;
    this.lastTail=tailSum;
    const block=force/(this.cylinders.length*5000);
    this.blockLow+=(block-this.blockLow)*clamp(TAU*155/this.rate,0,.9);
    const edge=block-this.blockLow;
    this.blockMid+=(edge-this.blockMid)*clamp(TAU*155/this.rate,0,.9);
    this.blockVoice+=(edge-this.blockMid-this.blockVoice)*clamp(TAU*1250/this.rate,0,.9);
    const intake=this.intakeTone.process(Math.tanh(this.intakeRadiation*2.6));
    const exhaust=this.exhaustTone.process(Math.tanh(this.tailRadiation*2.8/this.outputs.length));
    return this.intakeMix*intake+.68*exhaust+.12*this.idle*this.blockVoice;
  }
}
const lerp=(a,b,t)=>a+(b-a)*t;

// Crank-synchronous capture: the 720° period stays phase-aligned as the game
// blends operating points. Multiple settled cycles retain the pipe response.
function renderCycle(profile,rpm,load,count){
  const rate=rpm*count/120, point=new OperatingPoint(profile,rpm,load,rate);
  const warmCycles=Math.max(6,Math.ceil(rpm*.26/120)), capturedCycles=3;
  const cycle=new Float64Array(count);
  for(let turn=0;turn<warmCycles+capturedCycles;turn++){
    for(let i=0;i<count;i++){
      const value=point.sample(i*CYCLE/count);
      if(!Number.isFinite(value))throw new Error('Engine lab produced a non-finite wave');
      if(turn>=warmCycles)cycle[i]+=value/capturedCycles;
    }
  }
  return cycle;
}
module.exports={renderCycle};
