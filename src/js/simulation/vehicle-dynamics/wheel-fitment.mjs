import {CAR_SHAPES} from './body-shapes.mjs';
export {rimStyles, rimDesigns, wheelFace} from './rim-styles.mjs';

// Original rim widths in inches, compatible replacement sizes.
// The optional sizes are game fitments, not claims about manufacturer options.
// A single tyre code applies to both axles. Staggered tyres are listed F then R.
const fitments={
  e60535d:     [7.5,7.5,'235/45R17','245/40R18','225/45R18','245/35R19'],
  cl7:         [7,7,'205/50R17','225/45R17','215/40R18'],
  r53:         [6.5,6.5,'205/50R16','205/45R17','195/50R17'],
  e46330ci:    [8,8,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46330cd:    [7.5,8.5,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46325i:     [7,7,'205/55R16','225/45R17','225/40R18'],
  e46330i:     [7.5,8.5,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46325it:    [7,7,'205/55R16','225/45R17','225/40R18'],
  e46330it:    [7.5,8.5,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46325ti:    [7,7,'205/55R16','225/45R17','225/40R18'],
  e46325tilci: [7.5,8.5,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46m3:       [8,9,'225/45R18 255/40R18','225/40R19 255/35R19','235/35R19 265/30R19'],
  e46330cicab: [7.5,8.5,'215/45R17','225/40R18 255/35R18','225/40R18'],
  e46m3cab:    [8,9,'225/45R18 255/40R18','225/40R19 255/35R19','235/35R19 265/30R19'],
  e82135i:     [7.5,8.5,'215/45R17 245/40R17','225/40R18 245/35R18','225/35R19 245/30R19'],
  nb1:         [6,6,'185/55R15','195/45R16','205/40R16'],
  nb8:         [6.5,6.5,'195/50R16','195/55R15','205/40R17'],
  nc1:         [7,7,'205/50R16','215/45R17','215/40R18'],
  nc2:         [7,7,'205/50R16','215/45R17','215/40R18'],
  nc:          [7,7,'205/50R16','215/45R17','215/40R18'],
  nc1rht:      [7,7,'205/50R16','215/45R17','215/40R18'],
  nc2rht:      [7,7,'205/50R16','215/45R17','215/40R18'],
  nc3rht:      [7,7,'205/50R16','215/45R17','215/40R18'],
  nd115:       [6.5,6.5,'195/55R15','205/45R17','215/40R17'],
  nd120:       [7,7,'205/50R16','215/45R17','215/40R18'],
  nd215:       [6.5,6.5,'195/55R15','205/45R17','215/40R17'],
  nd220:       [7,7,'205/50R16','215/45R17','215/40R18'],
  nd315:       [6.5,6.5,'195/55R15','205/45R17','215/40R17'],
  nd320:       [7,7,'205/50R16','215/45R17','215/40R18'],
  nd:          [7,7,'205/50R16','215/45R17','215/40R18'],
  nd12r:          [7,7,'205/50R16','215/45R17','215/40R18'],
  nd1rf:       [7,7,'205/50R16','215/45R17','215/40R18'],
  nd2rf:       [7,7,'205/50R16','215/45R17','215/40R18'],
  nd3rf:       [7,7,'205/50R16','215/45R17','215/40R18'],
  gti7:        [7.5,7.5,'215/45R17','225/40R18','225/35R19'],
  golf7r:      [7.5,7.5,'235/40R18','225/35R19','235/35R19'],
  focusrs:     [8,8,'235/40R18','245/35R19','245/30R20'],
  prado14:     [7.5,7.5,'275/65R17','265/60R18','265/55R19','265/50R20'],
  dc5:         [7,7,'205/50R17','225/45R17','215/40R18'],
  dc5fl:       [7,7,'205/50R17','225/45R17','215/40R18'],
  dc5s:        [7,7,'205/50R17','225/45R17','215/40R18'],
  eg6:         [6,6,'185/60R15','205/50R15','195/50R16','205/40R17'],
  gtir:        [6,6,'195/50R15','205/50R15','205/45R16'],
  fit01:       [6,6,'175/65R14','185/60R14','195/50R15'],
  fit08:       [6,6,'195/60R15','205/50R16','215/45R16'],
  fit14:       [6,6,'195/60R15','205/50R16','215/45R16'],
  fit20:       [6,6,'185/60R15','175/65R15','195/60R15','195/50R16'],
  evo3:        [6,6,'215/55R15','205/55R16','215/50R16','215/45R17'],
  e87120i:     [7,7,'215/50R16','205/50R17','225/45R17','215/40R18'],
  r1:          [3.5,6],
  cf450sr:     [3,4.5],
  zx820rr:     [3.5,6],
  fv2653:[8.25,8.25],fp1640:[8.25,8.25],
  mtb:[30/25.4,30/25.4],
  mt03:[3,4],monkey125:[2.75,3.5],mc22:[3,4],
  sv650:[3.5,4.5],gsxr750:[3.5,5.5],vstrom650:[2.5,4.25],
  cayman98727: [6.5,8,'235/40R18 265/40R18','235/35R19 265/35R19'],
  cayman987:   [8,9,'235/35R19 265/35R19','245/35R19 275/35R19'],
  vipervx:     [10.5,13,'285/30R18 345/30R19','295/25R19 355/25R20'],
  c6z06:       [9.5,12,'285/35R18 335/30R19','265/35R18 315/30R19','275/30R19 325/25R20'],
  f458italia:  [8.5,10.5,'245/35R20 305/35R20','245/30R21 305/30R21'],
  f458speciale:[9,11,'255/35R20 315/30R20','245/30R21 305/25R21'],
  a3rally:     [7,7,'215/60R15','205/60R16','215/55R16','215/50R17'],
  e90323:      [8,8.5,'225/45R17','225/40R18 255/35R18','235/40R18 265/35R18','225/35R19 255/30R19'],
  e90:         [8,8.5,'225/45R17 255/40R17','225/45R17','235/40R18 265/35R18','225/35R19 255/30R19','235/35R19 265/30R19'],
  m3g80:       [9.5,10.5,'275/40R18 285/35R19','285/35R19 295/30R20','275/30R20 285/25R21'],
  sq7:         [10,10,'285/40R21','285/45R20'],
  x7g07:       [8.5,8.5,'285/45R21','275/40R22'],
  x6mf96:      [10.5,11.5,'285/35R21 305/30R22','295/30R22 315/25R23'],
  taycan:      [9.5,11.5,'255/40R20 285/35R20','255/35R21 295/30R21'],
  broncoraptor:[8.5,8.5,'37x12.50R18','37x12.50R20'],
  wrxsti:      [8.5,8.5,'235/40R18','245/35R19','235/35R19'],
  wrx:         [7.5,7.5,'215/50R17','235/40R18','235/35R19','245/35R19'],
  ep3:         [7,7,'205/50R16','215/45R17','215/40R18'],
  ep3fl:       [7,7,'205/50R16','215/45R17','215/40R18'],
  fd2:         [7.5,7.5,'215/45R17','225/45R17','215/40R18','235/40R18','225/35R19','235/35R19'],
  ek9:         [6,6,'185/60R15','205/50R15','195/50R16','205/45R16','205/40R17'],
  s2000:       [6.5,7.5,'215/55R16 235/50R16','215/45R17 235/40R17','205/50R17 225/45R17'],
  na6:         [5.5,5.5,'195/55R14','185/55R15','195/50R15','195/45R16'],
  na8:         [6,6,'195/55R14','185/55R15','195/50R15','195/45R16'],
  gryaris:     [8,8,'215/40R18','225/35R19'],
  gt86:        [7,7,'205/55R16','225/45R17','215/40R18','225/40R18'],
  rx8:         [8,8,'225/50R17','235/45R18','225/40R19','235/35R19'],
  gr86:        [7.5,7.5,'215/45R17','225/40R18','225/35R19'],
  f45tourer:   [7,7,'215/60R16','205/55R17','225/50R17','225/45R18'],
  f60jcw:      [7.5,7.5,'225/50R18','225/45R19','225/40R20'],
  sedan05:     [6,6,'205/60R15','195/55R16','205/55R16','205/50R17'],
  pickup15:    [7.5,7.5,'265/65R17','275/60R18','265/55R19','275/50R20'],
  hiace200:    [6,6,'215/70R15','205/65R16','215/65R16','215/60R17'],
  van20:       [6.5,6.5,'225/65R16','215/65R17','225/60R17','225/55R18'],
  hybrid12:    [5.5,5.5,'185/60R15','185/55R16','195/50R16','195/45R17'],
  nhw20:       [6,6,'195/60R15','195/55R16','205/50R16','205/45R17'],
  liftback10:  [6,6,'205/60R15','205/55R16','215/45R17'],
  city13:      [5,5,'195/55R15','185/55R16','195/50R16'],
  zc31s:      [6,6,'205/45R16','205/40R17','215/40R17'],
  utility16:   [6.5,6.5,'235/65R17','235/55R18','225/60R18','235/50R19'],
  crv:         [6.5,6.5,'235/65R17','235/55R18','225/60R18','235/50R19'],
  gt93:        [8,9,'235/50R16 255/50R16','235/45R17 255/45R17','225/40R18 255/40R18'],
  tour01:      [6.5,7.5,'215/45R17 235/40R17','225/45R17 245/40R17','215/40R18 245/35R18','225/40R18 255/35R18'],
  r32:         [8,8,'225/45R17','235/45R17','235/40R18','245/35R18'],
  r34:         [9,9,'235/45R17','245/45R17','255/40R18','245/35R19','255/35R19'],
  r35:         [9.5,10.5,'265/40R20 295/35R20','255/35R21 285/30R21','265/35R21 295/30R21'],
  sport95:     [9,9,'235/45R17','255/45R17','245/40R18','255/40R18','245/35R19'],
  saloon03:    [8,9,'235/40R18 255/35R18','245/35R19 265/30R19'],
  grs184:      [8,8,'215/55R17','225/40R19','235/35R20'],
  majesta04:   [7,7,'215/60R16','225/45R18','225/40R19'],
  campervan:   [6.5,6.5],
  bus:         [7.5,7.5],
  logtruck:    [8.25,8.25],
  stocktruck:  [8.25,8.25],
  milktruck:   [8.25,8.25],
  containertruck:[5.5,5.5],
  tractor:     [7,12],
};

// Estimated brake envelopes in mm, front/rear. Rear drums use their housing diameter.
const brakeDiameters={
  e60535d:[348,345],cl7:[300,260],r53:[276,259],e46330ci:[325,320],e46330cd:[325,320],
  e46325i:[300,294],e46330i:[325,320],e46325it:[300,294],e46330it:[325,320],e46325ti:[300,294],e46325tilci:[300,294],
  e46m3:[325,328],e46330cicab:[325,320],e46m3cab:[325,328],
  e82135i:[338,324],nb1:[255,251],nb8:[270,276],nc1:[290,280],nc2:[290,280],nc:[290,280],
  nc1rht:[290,280],nc2rht:[290,280],nc3rht:[290,280],
  nd115:[258,255],nd120:[280,280],nd215:[258,255],nd220:[280,280],nd315:[258,255],nd320:[280,280],nd:[280,280],nd12r:[280,280],
  nd1rf:[280,280],nd2rf:[280,280],nd3rf:[280,280],
  gti7:[312,300],golf7r:[340,310],focusrs:[350,302],prado14:[338,312],dc5:[300,260],dc5fl:[300,260],dc5s:[300,260],eg6:[262,239],
  gtir:[257,258],evo3:[276,284],e87120i:[300,300],r1:[320,220],cf450sr:[320,220],
  fit01:[240,239],fit08:[282,240],fit14:[282,203],fit20:[262,225],
  zx820rr:[320,240],
  cayman98727:[298,299],  cayman987:[318,299],
  vipervx:[355,355],c6z06:[355,340],f458italia:[398,360],f458speciale:[398,360],a3rally:[300,300],
  e90:[348,336],e90323:[300,300],m3g80:[380,370],sq7:[400,370],x7g07:[374,345],x6mf96:[395,380],taycan:[420,410],
  broncoraptor:[350,336],wrxsti:[326,316],wrx:[316,286],ep3:[300,260],ep3fl:[300,260],fd2:[320,282],ek9:[282,260],s2000:[300,282],
  na6:[235,231],na8:[255,251],gryaris:[356,297],gt86:[294,290],gr86:[294,290],rx8:[323,302],f45tourer:[307,280],f60jcw:[335,330],
  sedan05:[255,228],pickup15:[319,295],hiace200:[285,254],van20:[321,295],hybrid12:[255,200],
  nhw20:[255,200],liftback10:[255,259],city13:[258,200],zc31s:[276,278],utility16:[296,281],crv:[293,305],gt93:[296,307],
  r32:[296,297],r34:[324,300],r35:[380,380],
  tour01:[296,291],sport95:[324,300],saloon03:[360,330],
  grs184:[334,310],
  majesta04:[325,315],
  campervan:[300,298],bus:[350,350],
  fv2653:[440,440],fp1640:[440,440],
  mtb:[200,180],
  mt03:[298,220],monkey125:[220,190],mc22:[275,220],
  sv650:[290,240],gsxr750:[310,220],vstrom650:[310,260],
  logtruck:[410,410],stocktruck:[410,410],milktruck:[410,410],containertruck:[310,300],
  tractor:[210,280]
};
const barrel=.010,caliper=.023,clearance=.003;
function brakeFit(sp,i,rimRadius,big){
  const base=brakeDiameters[sp.id][i]/2000;
  // The larger kit is sized once for the original rim. It never shrinks for a smaller wheel.
  const maxRadius=sp.tyreProfile[i][1]*.0127-barrel-caliper-clearance;
  const discRadius=big?Math.min(base+.015,maxRadius):base;
  const innerRadius=rimRadius-barrel;
  return {discRadius,innerRadius,brakeGap:innerRadius-discRadius-caliper};
}

function wheel(sp,i,mm,aspect,inches,j,diameter){
  const width=mm/1000,rimRadius=inches*.0254/2;
  const radius=diameter==null?rimRadius+width*aspect/100:diameter/2;
  const size=(aspect==null?'37×12.50':mm+'/'+aspect)+' R'+inches;
  return {mm,width,aspect,inches,rimRadius,rimWidth:j*.0254,j,radius,size,halfTrack:sp.axleTracks[i]/2,
    ...brakeFit(sp,i,rimRadius,false)};
}

export function factoryWheel(sp,i){
  const [aspect,inches]=sp.tyreProfile[i];
  const w=wheel(sp,i,sp.tyreW[i],aspect,inches,fitments[sp.id][i],sp.tyreDiameters?.[i]??sp.tyreDiameter);
  if(sp.bike)w.fixedRim=true;
  if(sp.bicycle)w.size='29 × 2.4';
  if(sp.dimensions){
    w.size=i===1&&sp.dimensions.rearTyre?sp.dimensions.rearTyre:sp.dimensions.tyre;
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
  265:[[35,9,10.5],[65,7.5,9]],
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
    if(!/^37x12\.50R(18|20)$/.test(code)||base.aspect!=null)throw Error('Unknown tyre '+code);
    return wheel(sp,i,317.5,null,Number(code.slice(-2)),9,sp.tyreDiameter);
  }
  const w=wheel(sp,i,+width,+aspect,+inches,base.j);
  const options=widthsFor(w);
  // SQ7 4M factory widths step from 9J through 9.5J to 10J.
  const aim=sp.id==='sq7'?({20:9,21:9.5})[inches]:base.j+Math.round((w.mm-base.mm)/10)*.5;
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
  const candidates=[stock,...fitments[sp.id].slice(2).map(pair=>{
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
  // The original 1.5W package is 175/65 R14. Matching the sport width would
  // choose the wider 185/60 replacement when switching back to 14 inches.
  if(sp.id==='fit01'&&field==='rimStep'&&target===-1)return matches[0];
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
