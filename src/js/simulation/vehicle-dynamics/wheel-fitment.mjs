import {registerWheelFaces} from './rim-styles.mjs';
import {CAR_SHAPES} from './body-shapes.mjs';
export {rimStyles, rimDesigns, wheelFace} from './rim-styles.mjs';

// Physical and visual consumers share the vehicle's own blueprint record.
// wheelR is a calibrated rolling radius, not the unloaded tyre radius.
export function applyFactoryWheels(sp){
  const {wheels}=sp;
  if(wheels?.id!==sp.id)throw Error('Missing or mismatched wheels for '+sp.id);
  const {front,rear,compound,rollingRadiusM}=wheels;
  const axles=[front,rear];
  sp.tyreW=axles.map(a=>a.widthMm);
  sp.tyreProfile=axles.map(a=>[a.aspect,a.rimIn]);
  sp.tire=compound;
  sp.wheelR=rollingRadiusM;
  if(sp.dimensions){
    sp.dimensions={...sp.dimensions,tyre:front.marking};
    if(rear.marking!==front.marking)sp.dimensions.rearTyre=rear.marking;
    sp.tyreDiameters=axles.map(a=>a.diameterM??(a.rimIn*25.4+2*a.widthMm*a.aspect/100)/1000);
  }else if(front.diameterM!=null&&rear.diameterM!=null&&front.diameterM!==rear.diameterM){
    sp.tyreDiameters=[front.diameterM,rear.diameterM];
  }else if(front.diameterM!=null)sp.tyreDiameter=front.diameterM;
  registerWheelFaces(wheels);
}

// Wheel choice cannot change the factory brake specification. The kit is
// fictional and never inherits original manufacturers or piston bore sizes.
function carBrakeSpec(sp,i,big,original){
  const {surface,thickness:mm,pistons:model,brand,bores,sources}=original;
  const pistons=big?Math.max(model,i?4:6):model;
  const [angle,span]=sp.caliperArc?.[i]??[i?-Math.PI/2:Math.PI/2,0];
  return {
    surface:big&&surface!=='ceramic'?'vented':surface,thickness:(big?Math.max(model?mm:0,i?26:32):mm)/1000,
    sliding:!big&&(model===1||!!original.sliding),
    sources:big?'':sources,brand:big?null:brand,bores:big?null:bores,
    pistons,angle,span:Math.max(span,.26+.042*pistons)+(big?.035:0),
    color:big?0xd53924:(i===1?sp.rearCaliperColor:null)??sp.caliperColor??0x36444f
  };
}
const barrel=.010,caliper=.023,clearance=.003;
function brakeFit(sp,i,rimRadius,big){
  const original=i?sp.brakes.rear:sp.brakes.front;
  const base=original.diameter/2000;
  // The larger kit is sized once for the original rim. It never shrinks for a smaller wheel.
  const maxRadius=sp.tyreProfile[i][1]*.0127-barrel-caliper-clearance;
  const discRadius=big?Math.min(base+.015,maxRadius):base;
  const innerRadius=rimRadius-barrel;
  const brake=sp.bike||sp.bicycle?null:carBrakeSpec(sp,i,big,original);
  const overhang=brake?.surface==='drum'?0:caliper;
  return {discRadius,innerRadius,brakeSpec:brake,brakeKit:big,
    brakeInfo:big?null:original,brakeGap:innerRadius-discRadius-overhang};
}

function wheel(sp,i,mm,aspect,inches,j,diameter){
  const width=mm/1000,rimRadius=inches*.0254/2;
  const radius=diameter==null?rimRadius+width*aspect/100:diameter/2;
  const size=aspect==null?(sp.wheels.flotation?.mark??'')+' R'+inches:mm+'/'+aspect+' R'+inches;
  return {mm,width,aspect,inches,rimRadius,rimWidth:j*.0254,j,radius,size,halfTrack:sp.axleTracks[i]/2,
    ...brakeFit(sp,i,rimRadius,false)};
}

export function factoryWheel(sp,i){
  const axle=i?sp.wheels.rear:sp.wheels.front;
  const [aspect,inches]=sp.tyreProfile[i];
  const w=wheel(sp,i,sp.tyreW[i],aspect,inches,axle.rimWidthIn,sp.tyreDiameters?.[i]??sp.tyreDiameter);
  // Racing slicks are marked by tread width. Their sidewalls extend beyond the rim.
  if(axle.sectionWidthMm!=null)w.width=axle.sectionWidthMm/1000;
  if(sp.bike||axle.sectionWidthMm!=null)w.fixedRim=true;
  if(axle.marking)w.size=axle.marking;
  if(sp.dimensions){
    w.fixedRim=true;
    // The NNR drawing includes the width across both duals. Other models
    // use a small visual gap, symmetric about the published rear track.
    if(i===1&&sp.dualRear){
      const {rearWidth,tracks}=sp.dimensions;
      w.twinOffset=rearWidth?(rearWidth-tracks[1]-w.mm)/2000:w.width*.55;
    }
  }
  return w;
}

// Conservative game envelope, in inches. Groups use the marked section and
// maximum aspect ratio. Fitment does not change hub offset or nominal track.
const rimWidths={
  175:[[65,5,6]],
  185:[[55,5.5,6.5],[70,5,6]],
  195:[[45,6,7],[55,5.5,7],[65,5.5,6.5],[75,5,5.75],[80,5,6]],
  205:[[45,6.5,7.5],[55,6,7.5],[65,6,7]],
  215:[[40,7,8],[50,7,7.5],[60,6,7.5],[70,6,7]],
  225:[[40,7.5,8.5],[45,7,8.5],[55,6.5,8],[65,6.5,7.5]],
  235:[[35,8,9],[45,8,8.5],[55,7,8],[65,7,8]],
  245:[[30,8.5,9],[40,8,9.5],[50,7.5,9]],
  255:[[35,8.5,10],[45,8.5,9.5],[50,8,9]],
  265:[[40,9,10.5],[65,7.5,9]],
  275:[[40,9.5,10.5],[60,8,9.5],[70,7.5,9.5],[80,7.5,9]],
  285:[[35,9.5,10.5],[60,9,10.5]],
  295:[[35,10,11],[80,9,10.5]],
  305:[[35,10.5,11.5],[75,9.5,11]],
  315:[[30,11,11.5],[65,9.5,11]],
  325:[[30,11.5,12]],335:[[30,11.5,12.5]],
  345:[[30,12,13]],355:[[30,12.5,13.5]]
};
function widthsFor(w){
  if(w.fixedRim)return [w.j];
  const [,min,max]=w.aspect==null?[null,8.5,10]:rimWidths[w.mm].find(([ar])=>ar>=w.aspect);
  const out=[];
  for(let j=min;j<=max;j+=.5){
    if(j*25.4<=w.mm-5)out.push(j);
  }
  return out;
}
function replacement(sp,i,code,base){
  // 24.5 这类半英寸商用车轮辋允许小数直径。
  const [,width,aspect,inches]=/^(\d+)\/(\d+)R(\d+(?:\.\d+)?)$/.exec(code)??[];
  if(!width){
    const float=sp.wheels.flotation;
    const [mark,rim]=code.split('R');
    if(!float||mark.replace('x','×')!==float.mark||!(+rim>0))throw Error('Unknown tyre '+code);
    return wheel(sp,i,base.mm,null,+rim,float.rimWidthIn,sp.tyreDiameter);
  }
  const w=wheel(sp,i,+width,+aspect,+inches,base.j);
  const options=widthsFor(w);
  const aim=sp.wheels.rimWidthByInch?.[inches]??(base.j+Math.round((w.mm-base.mm)/10)*.5);
  w.j=options.reduce((best,j)=>Math.abs(j-aim)<Math.abs(best-aim)?j:best);
  w.rimWidth=w.j*.0254;
  return w;
}

const catalogue=new WeakMap();
export function wheelSets(sp,big=sp.wheelFit?.bigBrakes??false){
  const cached=catalogue.get(sp);
  if(cached)return big?cached.large:cached.standard;
  const stock=[factoryWheel(sp,0),factoryWheel(sp,1)];
  const maxWidth=2*Math.max(...CAR_SHAPES[sp.id].body.map(b=>b[1]));
  const candidates=[stock,...sp.wheels.replacements.map(pair=>{
    const codes=pair.split(' ');
    return stock.map((s,i)=>replacement(sp,i,codes[i]??codes[0],s));
  })];
  const standard=[],keys=new Set();
  function add(f,r){
    const rimStep=f.inches-stock[0].inches;
    if(r.inches-stock[1].inches!==rimStep)return;
    const wF=(f.mm-stock[0].mm)/10,wR=(r.mm-stock[1].mm)/10;
    const key=[rimStep,wF,wR].join('/');
    if(keys.has(key))return;
    // The factory pair is the calibration reference and always fits, even where
    // real stagger (farm tractors) exceeds the replacement consistency rule.
    const stockPair=f===stock[0]&&r===stock[1];
    const axles=[f,r],ratios=axles.map((w,i)=>w.radius/stock[i].radius);
    // Preserve factory stagger by comparing relative changes in circumference.
    const ratioError=Math.abs(ratios[0]/ratios[1]-1);
    if(!stockPair&&ratioError>(sp.drive==='awd'?.005:.015))return;
    if(!stockPair&&axles.some((w,i)=>Math.abs(ratios[i]-1)>.02||w.brakeGap<clearance-1e-9||
        w.width+2*w.halfTrack>Math.max(maxWidth,stock[i].width+2*w.halfTrack)+1e-8))return;
    keys.add(key);
    standard.push({rimStep,wF,wR,axles,ratios,ratioError:stockPair?0:ratioError});
  }
  // Suggested pairs first, followed by compatible mixed pairs.
  for(const [f,r] of candidates)add(f,r);
  for(const [f] of candidates)for(const [,r] of candidates)add(f,r);
  const large=sp.bicycle?standard:standard.filter(s=>s.axles.every((w,i)=>
    brakeFit(sp,i,w.rimRadius,true).brakeGap>=clearance-1e-9));
  if(standard[0]?.axles[0]!==stock[0]||large[0]!==standard[0])throw Error('Stock wheel clearance '+sp.id);
  catalogue.set(sp,{standard,large});
  return big?large:standard;
}

export function wheelSelection(sp,setup,big=false){
  const sets=wheelSets(sp,big);
  return sets.find(s=>s.rimStep===(setup.rimStep??0)&&s.wF===(setup.wF??0)&&s.wR===(setup.wR??0))??sets[0];
}
export function wheelChange(sp,setup,field,target){
  const sets=wheelSets(sp);
  const matches=sets.filter(s=>s[field]===target&&(field==='rimStep'||s.rimStep===setup.rimStep));
  if(field==='rimStep'&&target===sp.wheels.preferFirstStep)return matches[0];
  const distance=s=>Math.abs(s.wF-setup.wF)+Math.abs(s.wR-setup.wR);
  return matches.sort((a,b)=>distance(a)-distance(b))[0];
}
export function rimChoices(w){
  const choices=widthsFor(w);
  if(!choices.includes(w.j))throw Error('Rim outside fitment range '+w.size+' '+w.j+'J');
  return choices;
}
export function installWheels(sp,base,setup,bigBrakes=false){
  // setIdx 指向标准目录（不受大制动件过滤影响——large 是 standard 的按引用子集，跨 bigBrakes 稳定）；
  // wF/wR 已解耦目录：只是相对已装套件的 ±10mm 自由步数（物理 tyreWidthMm 与视觉 fitCarWheels 同源消费），
  // installWheels 不再归一化写回。
  const standard=wheelSets(base,false),sets=wheelSets(base,bigBrakes);
  let idx=setup.setIdx|0;
  if(setup.setIdx==null||!(idx>=0&&idx<standard.length)){
    // 旧档迁移：老口径把目录偏移存进 wF/wR。按 (rimStep,wF,wR) 找回套件并把步数清零（宽度由套件本身
    // 表达），找不到回落出厂套件——保证旧档宽度不变。setIdx 写入后本分支不再触发
    const old=wheelSelection(base,setup,bigBrakes);
    idx=Math.max(0,standard.indexOf(old));
    setup.wF=0;setup.wR=0;
  }
  let set=standard[idx]??standard[0];
  if(!sets.includes(set))set=sets[0]; // 大制动件滤掉了所选套件：回落出厂（出厂对永在，见 wheelSets 的清障断言）
  Object.assign(setup,{rimStep:set.rimStep,setIdx:standard.indexOf(set)});
  const {ratios}=set;
  const axles=set.axles.map((w,i)=>{
    const field=i?'rimR':'rimF',value=setup[field],choices=rimChoices(w);
    const j=choices.includes(value)?value:w.j;
    setup[field]=j===w.j?0:j;
    const original=factoryWheel(base,i),delta=w.radius-original.radius;
    // Estimate relative rotational inertia with constant material thickness.
    // Hub + driveline 60%, tyre ring 25%, barrel 15%. Cosmetic finishes have no mass.
    const tyreRing=w.width/original.width*ratios[i]**2;
    const barrel=j/original.j*(w.inches/original.inches)**2;
    const inertia=1+.25*(tyreRing-1)+.15*(barrel-1);
    return {...w,...brakeFit(base,i,w.rimRadius,bigBrakes),j,rimWidth:j*.0254,choices,delta,
      ratio:ratios[i],inertia,rolling:sp.bike?w.radius:base.wheelR*ratios[i]};
  });
  const [front,rear]=axles;
  sp.wheelR=sp.drive==='rwd'?rear.rolling:sp.drive==='fwd'?front.rolling:Math.min(front.rolling,rear.rolling);
  sp.wheelFit={axles,bigBrakes,baseRadius:base.wheelR,ratioError:set.ratioError,stock:!set.rimStep&&!setup.setIdx&&!(setup.wF??0)&&!(setup.wR??0)&&!setup.rimF&&!setup.rimR};
}
