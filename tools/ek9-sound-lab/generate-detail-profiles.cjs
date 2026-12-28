// Extend the previous OEM calibration without overwriting its profiles or banks.
// Published dimensions are recorded separately from reconstructed acoustic geometry.
const fs = require('node:fs');
const path = require('node:path');
const {vehicles} = require('../../src/js/simulation/vehicle-dynamics/vehicle-records.mjs');
const root = __dirname;
const generated = path.join(root, 'generated');
const catalog = JSON.parse(fs.readFileSync(path.join(generated, 'structure-catalog.json')));
const dest = path.join(root, 'profiles/engines-detail');
const output = {...catalog, version:4, engines:{}};
fs.mkdirSync(dest, {recursive:true});
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round = x => Math.round(x * 1000) / 1000;
const measured = {};
function spec(ids, url, scope, values) {
  for (const id of ids.split(' ')) {
    measured[id] ??= {sources:[], values:{}};
    measured[id].sources.push({url, application:scope});
    Object.assign(measured[id].values, values);
  }
}
spec('M16A-ZC32S','https://www.suzuki.co.jp/release/a/2011/1128/index.html',
  'Production VVT and variable intake. Use estimated cam geometry because comparative lift figures differ', {});
spec('K14C','https://www.globalsuzuki.com/iaa2017/pdf/iaa2017.pdf#page=3',
  'Short intake ports, integrated exhaust manifold, direct injection. No dimensional port drawing or turbine map', {});
spec('B16B', 'https://www.honda.co.jp/factbook/auto/CIVIC/19970822/cv97-006.html',
  'Honda EK9 1997 specifications, high cam at 1 mm; pipe diameter published without wall thickness',
  {highExhaustLiftMm:10.5, highIntakeLiftMm:11.5, intakeValveMm:33, throttleMm:60, pipeDiameterMm:57.2, highTiming:[235,243,107.5,103.5], intakeDuctMm:65});
spec('B16A', 'https://www.honda.co.jp/factbook/auto/CIVIC/19970822/cv97-006.html',
  'Honda B16A comparison column; exact variant may differ',
  {highExhaustLiftMm:9.4, highIntakeLiftMm:10.7, intakeValveMm:33, throttleMm:60, highTiming:[227,240,106.5,105], intakeDuctMm:65});
spec('B18C-R96 B18C-R98', 'https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-005.html',
  'Honda 1995 Integra Type R engine comparison, 98 spec carries common B18C high cam family',
  {highExhaustLiftMm:10.5, highIntakeLiftMm:11.5, intakeValveMm:33, throttleMm:62, highTiming:[235,240,107.5,105], intakeDuctMm:70});
spec('B18C-R96', 'https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-005.html',
  'Honda 96 spec exhaust pipe diameter (wall thickness unreported)', {pipeDiameterMm:57.2});
spec('B18C-R98', 'https://www.honda.co.jp/sportscar/sportscar/integra_type_r/1998-01-29/',
  'Honda 98 spec equal-length stainless exhaust manifold', {equalLengthHeader:true});
spec('K20A-DC5R K20A-DC5-base', 'https://www.honda.co.jp/factbook/auto/INTEGRA/200107/07.html',
  'Honda DC5 iS and Type R comparison', {});
spec('K20A-DC5R', 'https://www.honda.co.jp/factbook/auto/INTEGRA/200107/07.html',
  'DC5R throttle 62 mm; exhaust 54 mm; intake duct 70 mm', {throttleMm:62,pipeDiameterMm:54,intakeDuctMm:70});
spec('K20A-DC5-base', 'https://www.honda.co.jp/factbook/auto/INTEGRA/200107/07.html',
  'DC5 iS throttle 60 mm; exhaust 45 mm; intake duct 58 mm', {throttleMm:60,pipeDiameterMm:45,intakeDuctMm:58});
spec('F20C', 'https://global.honda/jp/tech/engine/car/F20C_S2000_vtec/',
  'Honda F20C intake valve diameter and port area', {intakeValveMm:36});
spec('N53B30U0 N53B30O0','https://www.docdroid.net/file/download/rbCcAi4/n53-aftersales-training-product-information-pdf.pdf#page=29',
  'BMW N53 training pp. 5, 23, 28. Valve diameters from the 200 kW version and lifts from timing diagram 14, shared within the family.',
  {intakeValveMm:32.4,exhaustValveMm:29,intakeLiftMm:9.9,exhaustLiftMm:9.7});
spec('N52B25','https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST501%20Engine%20Technology.pdf#page=114',
  'N52 Valvetronic II family min/max lift', {intakeLiftMm:9.9,variableIntakeMinMm:.18});
spec('M97-2.7','https://charm.li/Porsche/2007/Cayman%20%28987%29%20F6-2.7L/Repair%20and%20Diagnosis/Engine%2C%20Cooling%20and%20Exhaust/Engine/Timing%20Components/Description%20and%20Operation/',
  '2007 Cayman 2.7 specific service description, intake small/large and exhaust lift',
  {intakeLiftMm:3.6,highIntakeLiftMm:9.35,exhaustLiftMm:9.2,highExhaustLiftMm:9.2});
spec('M97-3.4','https://lemon-manuals.la/Porsche/2007/Cayman%20S%20%28987%29%20F6-3.4L/Repair%20and%20Diagnosis/Engine%2C%20Cooling%20and%20Exhaust/Engine/Description%20and%20Operation/Cylinder%20Head%20and%20Camshaft%20Control/',
  '2007 Cayman S 3.4 specific VarioCam Plus intake lift', {intakeLiftMm:3.6,highIntakeLiftMm:11});
spec('EA888-GTI','https://www.australiancar.reviews/vw-mk-7-golf-gti-chha-chhb-ea888-gen-3/',
  'CHHA/CHHB production turbo dimensions assembled from technical specifications; compressor exducer only',
  {compressorExducerMm:54});
spec('EA888-R','https://darksidedevelopments.com/products/oe-vag-2-0-tfsi-mk7-golf-r-is38-turbocharger-06k145722h-06k145702j.html',
  'OE IS38 assembly 06K145722H/06K145702J, measured by parts specialist',
  {compressorExducerMm:58,turbineInducerMm:54.7});
spec('S58B30','https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-motordetails.html',
  'Competition 1.7 bar relative boost', {boostBar:1.7});
spec('FA20DIT','https://engineprofessional.com/articles/EPQ220_32-33.pdf#page=1',
  'WRX FA20 DIT continuous maximum nominal boost 1.1 bar, temporary overboost excluded',
  {boostBar:1.1});
spec('M57D30TU2-TOP','https://workshop-manuals.com/bmw/5_series_e61/535d_m57tu_tour/6_si_techniques/12__engine_electrical_system_%28m57tu%29/2_sbt__2-stage_turbocharging_e60_e61_e83_e90_e91_e92_m57tu_top_m57tu2_top/',
  'BMW production system limits, high and low pressure physical shaft speed', {maxShaftRpm:205000,secondaryMaxShaftRpm:150000});
spec('OM651','https://manuals-free.com/uploads/files/2022-05/1653458622_mercedes-benz-engine-om-651-service-manual.pdf#page=25',
  'Mercedes-Benz training describes regulated two-stage system and high-speed bypass', {highSpeedBypassRpm:2800});
spec('M54B30','https://bmwtuning.co/wp-content/uploads/2023/08/BMW-M54-Training-Doc.pdf#page=4',
  'BMW M54 B30 intake lobe lift; shorter intake than B25', {intakeLiftMm:9.7});
spec('L15B','https://www.honda.co.jp/factbook/auto/fit/201309/p20.pdf',
  'Honda GK Fit intake and exhaust valve diameters', {intakeValveMm:29,exhaustValveMm:25});
spec('L15Z','https://www.honda.co.jp/Fit/common/pdf/fit_spec_list.pdf',
  'Honda GS4 DOHC L15Z, no actual lobe trace supplied', {});
spec('M16A','https://toda-racing.co.jp/english/m16a-cam-innerkit/',
  'TODA stock cam comparison; duration checking lift unspecified', {intakeLiftMm:8.5,exhaustLiftMm:8.1});
spec('RB26DETT-R32 RB26DETT-R33 RB26DETT-R34','https://www.tomei-p.co.jp/catalogue/cam_rb26/',
  'Tomei production RB26 cam comparison; advertised duration checking lift unspecified', {intakeLiftMm:8.58,exhaustLiftMm:8.28});
spec('4G63T-Evo3','https://historicdb.fia.com/',
  'Previous FIA CE9A family homologation lift applies as family reference; exact Evo III lobe trace unavailable', {intakeLiftMm:9.5,exhaustLiftMm:9.5});
spec('F136FL','https://brochureshub.com/wp-content/uploads/2020/04/Ferrari_int-458Speciale.pdf#page=12',
  'Ferrari 458 Speciale original brochure, 5% higher valve lift and shorter inlet duct', {relativeCamLift:1.05});
spec('S65B40','https://billswebspace.com/E92M3AftersalesTraining.pdf#page=58',
  'E92 M3 Aftersales Training pp. 48, 52. 256° lobes with exhaust/intake centres at the midpoints of the VANOS ranges.',
  {intakeValveMm:35,exhaustValveMm:30.5,valveLiftMm:11.35,advertisedTiming:[256,256,105,101]});
spec('S54B32','https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST041%20E46%20M%20Complete%20Vehicle.pdf#page=37',
  'BMW S54 intake/exhaust stock peak lift', {intakeLiftMm:12,exhaustLiftMm:12});

// Factory homologation drawings and measured lobes. Rotation angles are camshaft
// degrees; measured valve peak and clearance constrain the rocker conversion.
spec('K20A-EP3','https://historicdb.fia.com/sites/default/files/car_attachment/1601041801/homologation_form_number_5646_group_n.pdf#page=3',
  'Honda N-5646, dismounted high cam lift samples and maximum valve lift with specified clearance',
  {highIntakeLiftMm:11.7,highExhaustLiftMm:10.2,highIntakeClearanceMm:.23,highExhaustClearanceMm:.27});
spec('4G63T-Evo3','https://historicdb.fia.com/sites/default/files/car_attachment/1601050201/homologation_form_number_5469_group_n.pdf#page=14',
  'Mitsubishi N-5469 CE9A normal-evolution lobe trace adopted in 1994; 1995 changes do not list a cam revision', {intakeLiftMm:9.5,exhaustLiftMm:9.5});
spec('4G63T-Evo3','https://historicdb.fia.com/sites/default/files/car_attachment/1601050201/homologation_form_number_5469_group_n.pdf#page=19',
  'Mitsubishi 1995 normal-evolution exhaust pipe between manifold and silencer, wall unspecified', {pipeDiameterMm:60.5});
const cp9a='https://historicdb.fia.com/sites/default/files/car_attachment/1601044202/homologation_form_number_5585_group_a.pdf';
spec('4G63T-CP9A',cp9a+'#page=6',
  'A-5585 §§324,327,328. Single throttle and maximum valve diameters (pp. 6, 8).',
  {throttleMm:60,intakeValveMm:34.2,exhaustValveMm:30.7});
spec('4G63T-CP9A',cp9a+'#page=22',
  'A-5585 §334 base MHI wheel dimensions (pp. 22–23). Two exhaust entries, single turbine.',
  {compressorInducerMm:49,compressorExducerMm:68,turbineInducerMm:56,turbineExducerMm:50.2});
spec('4G63T-CP9A',cp9a+'#page=157',
  'N-5585 §§325–328 (pp. 157–158). Cam lift sampled in shaft degrees. Front pipe wall thickness estimated.',
  {intakeLiftMm:10,exhaustLiftMm:9.5,pipeDiameterMm:60.5});
spec('4G63T-CP9A','https://www.tuningevo.club/manuals/EVO_4-5/1998_Lancer_Evo_4_and_Evo_5_Technical_Information_Manual.pdf#page=121',
  'V GSR 8-19. Intake 21 BTDC / 59 ABDC, exhaust 58 BBDC / 18 ATDC. Nominal centres retained with measured lobes.',
  {advertisedTiming:[256,260,110,109]});
spec('SR20DET','https://historicdb.fia.com/sites/default/files/car_attachment/1731513601/homologation_form_number_5427_group_a.pdf#page=4',
  'Nissan RNN14 homologation: 4 individual throttles, valve head diameters and measured maximum lifts', {intakeLiftMm:10,exhaustLiftMm:10,intakeValveMm:34.2,exhaustValveMm:30.2,throttleMm:45,throttleCount:4});
spec('SR20DET','https://historicdb.fia.com/sites/default/files/car_attachment/1731513601/homologation_form_number_5427_group_a.pdf#page=19',
  'Original Garrett TB2804 homologation impeller drawing: compressor A=46.48, C=60.12 mm; turbine C=53 mm from page 18', {compressorInducerMm:46.48,compressorExducerMm:60.12,turbineInducerMm:53});
spec('SR20DET','https://www.nengun.com/oem/nissan/pulsar-gtir-rnn14/pulsar-gti-r-august-1990-brochure','Original Nissan August 1990 RNN14 brochure, engine compression ratio',{compressionRatio:8.3});
spec('2JZ-GTE','https://97supraturbo.com/wp-content/uploads/2018/05/New-MKiV-Features.pdf#page=83',
  'Toyota 1993 new car features 2JZ-GTE: factory peak lifts and valve opening/closing angles (checking height not specified)', {intakeLiftMm:8.25,exhaustLiftMm:8.4,advertisedTiming:[236,233,114,113.5]});
spec('LF-VE-NC1 LF-VE-NC2','https://www.foxed.ca/rx7manual/manuals/2006%20MX-5%20Service%20Highlights.pdf#page=56',
  'Mazda NC1 service highlights, valve head diameters; NC2 family reference', {intakeValveMm:35,exhaustValveMm:30});
spec('PE-VP-ND1','https://bbrgti.com/blogs/news/bbr-is-proud-to-offer-it-s-bespoke-skyactiv-camshafts-as-a-standalone-product',
  'BBR stock ND1 2.0 cam measured maximum exhaust lift', {exhaustLiftMm:8.05});
spec('2AR-FE','https://toyotaspace.com/wp-content/uploads/2024/11/2AR-FE.pdf#page=59',
  'Toyota RAV4 new features technical manual, Dual VVT-i crankshaft ranges', {intakePhaseRangeDeg:50,exhaustPhaseRangeDeg:40});
spec('GSXR-750','https://suzuki.is/wp-content/uploads/2020/05/pdfpreview-1.pdf#page=13',
  'Suzuki GSX-R750 technical data, manufacturer valve diameter, exhaust corroborated by model launch specification', {intakeValveMm:29,exhaustValveMm:23});
spec('2GR-FSE','https://australiancar.reviews/2gr-fse-lexus-engine/',
  '2GR-FSE technical specification compilation, production exhaust valve lift and head diameter', {exhaustValveMm:32,exhaustLiftMm:10.7});
spec('CFMOTO-449','https://it.scribd.com/document/792623687/WORKSHOP-MANUAL-450SR-CF400-6-6AQV-00WX01-11-SM-20220711-2',
  '450SR workshop manual throttle size', {throttleMm:39});
spec('13B-MSP','https://www.mazda.com/content/dam/mazda/corporate/mazda-com/en/pdf/innovation/monozukuri/technology/tech-review/2003/2003_no002.pdf#page=2',
  'Mazda 2003 RENESIS high-power six-port table and S-DAIS activation bands; shaft angle from combustion TDC',
  {rotaryPortTiming:[220,543,543,875,10.11,585,846,7.81,578,860,6.64], intakeSwitchRpm:[3500,5500,6500,7500]});
const camAngles=[-105,-90,-75,-60,-45,-30,-15,-10,-5,0,5,10,15,30,45,60,75,90,105];
const homologatedLobes={
  'K20A-EP3':[
    {slot:2,peak:10.2,clearance:.27,cam:[0,.2,.3,1.9,3.7,5,5.9,6,6.1,6.2,6.1,6,5.8,4.9,3.4,1.4,.3,.1,0]},
    {slot:3,peak:11.7,clearance:.23,cam:[0,.1,.3,2.1,4.1,5.7,6.7,6.9,7,7,7,6.9,6.7,5.7,4.1,2,.3,.1,0]}
  ],
  '4G63T-CP9A':[
    {slot:0,peak:9.5,clearance:0,cam:[0,0,0,.1,.6,2.5,4.7,5.2,5.4,5.5,5.4,5.2,4.8,2.9,.9,.1,0,0,0]},
    {slot:1,peak:10,clearance:0,cam:[0,0,0,.1,1.1,3.1,5.1,5.5,5.7,5.8,5.7,5.5,5,2.7,.7,0,0,0,0]}
  ],
  '4G63T-Evo3':[
    {slot:0,peak:9.5,clearance:0,cam:[0,0,0,.1,.9,2.8,4.7,5.2,5.4,5.5,5.4,5.1,4.7,2.4,.6,.1,0,0,0]},
    {slot:1,peak:9.5,clearance:0,cam:[0,0,0,.1,.6,2.4,4.7,5.1,5.4,5.5,5.4,5.2,4.7,2.8,.9,.1,0,0,0]}
  ]
};
function interpolate(xs,ys,x){
  const j=xs.findIndex(value=>value>=x);
  if(j<=0)return j===0?ys[0]:ys.at(-1);
  const t=(x-xs[j-1])/(xs[j]-xs[j-1]);
  return ys[j-1]+(ys[j]-ys[j-1])*t;
}
function crossing(xs,ys,level){
  const first=ys.findIndex(v=>v>level);
  const last=ys.findLastIndex(v=>v>level);
  const cross=(a,b)=>xs[a]+(xs[b]-xs[a])*(level-ys[a])/(ys[b]-ys[a]);
  return [cross(first-1,first),cross(last,last+1)];
}
function addMeasuredTrace(p,cam,id){
  const lobes=homologatedLobes[id];
  if(!lobes)return;
  p.referenceCamTrace=Array(132).fill(0);
  p.referenceCamTraceSeatDeg=Array(4).fill(0);
  cam.measuredCamShaftTraces=[];
  for(const lobe of lobes){
    const ratio=(lobe.peak+lobe.clearance)/Math.max(...lobe.cam);
    const signedValve=lobe.cam.map(v=>ratio*v-lobe.clearance);
    const valve=signedValve.map(v=>Math.max(0,v));
    const [start,end]=crossing(camAngles,signedValve,0);
    const [open1,close1]=crossing(camAngles,valve,1);
    const seat=(end-start)*2;
    const duration=(close1-open1)*2;
    const values=Array.from({length:33},(_,i)=>round(Math.max(0,interpolate(camAngles,signedValve,start+(end-start)*i/32))));
    p.referenceCamTrace.splice(lobe.slot*33,33,...values);
    p.referenceCamTraceSeatDeg[lobe.slot]=round(seat);
    const timing=lobe.slot<2?p.referenceValveTiming:p.referenceHighValveTiming;
    timing[lobe.slot%2]=round(Math.max(180,duration));
    cam.measuredCamShaftTraces.push({slot:lobe.slot,camshaftDegrees:camAngles,camLiftMm:lobe.cam,clearanceMm:lobe.clearance,peakValveLiftMm:lobe.peak,modelRockerRatio:round(ratio),reconstructedValveTraceMm:values,seatDurationCrankDeg:round(seat),durationAt1mmCrankDeg:round(duration)});
  }
  cam.model='Manufacturer homologated camshaft lift trace, converted to valve lift with peak height and clearance using estimated constant rocker ratio. Lobe center from prior estimate.';
}

function boostSchedule(car, p) {
  const torque = car.spec.torqueCurve ?? [];
  const peak = Math.max(1, ...torque.map(row=>row[1]));
  const plateau = torque.filter(row=>row[1]>=peak*.90);
  const [onset, spoolEnd] = car.sound.turbo?.spool ?? [p.redlineRpm*.22,p.redlineRpm*.45];
  const full = clamp(plateau[0]?.[0] ?? spoolEnd, onset + 200, p.redlineRpm*.9);
  const taper = clamp(plateau.at(-1)?.[0] ?? p.redlineRpm*.78, full, p.redlineRpm);
  const end = clamp((torque.at(-1)?.[1] ?? peak)/peak + .25,.60,1);
  return [onset,full,taper,end].map(round);
}
function exhaustGeometry(p, car, detail) {
  const ex = car.sound.exhaust;
  const localPath = car.engineLab.paths?.[0];
  const paths = p.routing === 'single' ? 1 : 2;
  const bore = p.referenceExhaustDiameterM || clamp(.05 * Math.sqrt(p.displacementCc / (2000*paths)),.032,.09);
  // Honda specifies diameter without wall thickness. Assume 1.5 mm wall only for acoustic inner diameter.
  p.referenceExhaustDiameterM = round(detail.pipeDiameterMm ? (detail.pipeDiameterMm-3)/1000 : bore);
  const avgHeader = p.referenceHeaderM?.reduce((a,b)=>a+b,0)/p.cylinders || .32;
  if (detail.equalLengthHeader && p.referenceHeaderM) p.referenceHeaderM.fill(round(avgHeader));
  const front = Math.max(.08, localPath?.secondary ?? ex.bank-avgHeader);
  const catalyst = p.aspiration==='turbo' ? .20 : .26;
  const center = Math.max(.07, ex.collector*.62);
  const resonator = Math.max(.06, ex.collector*.18);
  const rear = Math.max(.06, ex.collector*.20);
  const silencer = Math.max(.16,(ex.muffler??[.25,.18]).reduce((a,b)=>a+b,0));
  const tail = localPath?.tail ?? ex.tailpipes?.[0] ?? .58;
  const raw = [front,catalyst,center,resonator,rear,silencer,tail];
  const rawSum = raw.reduce((a,b)=>a+b,0);
  p.referencePipeM ??= [round(rawSum),round(rawSum)];
  const lengths = raw.map(x=>round(x * p.referencePipeM[0]/rawSum));
  const area = Math.PI * p.referenceExhaustDiameterM**2/4;
  const volume = clamp(lengths[5]*area*1000*(p.fuel==='diesel'?8:6),.3,30);
  p.referenceExhaustSegments = [...lengths,round(volume)];
  // Use the physical section model for the new experiment; the previous IR remains audible in A.
  p.referenceResponse = 0;
}
function camGeometry(p, car, detail) {
  if(p.layout==='rotary')return null;
  const geo = car.engineLab.geometry;
  const high = car.sound.highCam;
  const twoStep = p.valveTiming?.includes('two_step');
  const avg = p.camLiftMm || p.boreMm*.115;
  const lowEx = detail.exhaustLiftMm ?? (geo?.exhaust?.[2] ? geo.exhaust[2]*1000 : detail.highExhaustLiftMm ? detail.highExhaustLiftMm*.77 : avg*.95);
  const lowIn = detail.intakeLiftMm ?? (geo?.intake?.[2] ? geo.intake[2]*1000 : detail.highIntakeLiftMm ? detail.highIntakeLiftMm*.77 : avg);
  const highEx = detail.highExhaustLiftMm ?? (high?.exhaust?.[2] ? high.exhaust[2]*1000 : twoStep ? lowEx*1.08 : lowEx);
  const highIn = detail.highIntakeLiftMm ?? (high?.intake?.[2] ? high.intake[2]*1000 : twoStep ? lowIn*1.14 : lowIn);
  const exValve = detail.exhaustValveMm ?? (geo?.exhaustValve ? geo.exhaustValve*1000 : p.boreMm*(p.camshaft==='ohv'?.42:.34));
  const inValve = detail.intakeValveMm ?? (geo?.intakeValve ? geo.intakeValve*1000 : p.boreMm*(p.camshaft==='ohv'?.52:.40));
  const two=['LS7','Viper-8.4','JC92','BCS-1.3-diesel'].includes(p.id);
  const counts=p.id==='M113K'?[1,2]:two?[1,1]:[2,2];
  p.referenceCamGeometry = [lowEx,lowIn,highEx,highIn,exValve,inValve,...counts].map(round);
  if(detail.highTiming)p.referenceHighValveTiming=detail.highTiming;
  if(detail.advertisedTiming){
    p.referenceValveTiming=detail.advertisedTiming.map((x,i)=>i<2 ? round(Math.max(180,x*(1-2*Math.asin(Math.sqrt(1/(i===0?lowEx:lowIn)))/Math.PI))) : x);
  }
  // Porsche intake-only two-step: short-duration small lobe. Exact 1 mm duration remains unknown.
  if(p.id.startsWith('M97-')){
    const old = p.referenceValveTiming;
    p.referenceValveTiming=[old[0],Math.min(old[1],180),old[2],old[3]];
    p.referenceHighValveTiming=[old[0],old[1]+20,old[2],old[3]];
  }
  return {
    lowLiftMm:[lowEx,lowIn].map(round),highLiftMm:[highEx,highIn].map(round),
    valveDiameterMm:[exValve,inValve].map(round),valvesPerCylinder:counts,
    model:'Raised-cosine seat-to-seat lift constrained by 1 mm timing and separate peak lift; curtain area bounded by valve head area. Reconstructed, not a digitized lobe trace.'
  };
}
for(const [id, item] of Object.entries(catalog.engines)){
  const car = vehicles[item.vehicles[0]];
  const p = JSON.parse(fs.readFileSync(path.join(root,item.structureProfile)));
  const existing = item.evidence.oemResearch?.measured ?? {};
  const newInfo = measured[id] ?? {sources:[], values:{}};
  const d = {...existing,...newInfo.values};
  if(id==='B48-CooperS'){
    p.drive='front';
    p.rimInch=car.wheels.front.rimIn;
    // Resolve the torque plateau onset and the 220–250 Hz exhaust resonance.
    item.rpms=[car.spec.idleRpm,1250,1800,2250,2500,3000,3500,4000,4500,5000,5625,car.spec.redline];
  }
  if(d.compressionRatio)p.compressionRatio=d.compressionRatio;
  // Normalize names used by the previous research ledger.
  d.intakeValveMm ??= d.intakeValveDiameterMm;
  d.exhaustValveMm ??= d.exhaustValveDiameterMm;
  d.intakeLiftMm ??= d.valveLiftMm;
  d.exhaustLiftMm ??= d.valveLiftMm;
  if(id==='F136FL'){d.intakeLiftMm=13.8*1.05;d.exhaustLiftMm=13.8*1.05;}
  // Boxer twin-scroll has two upstream pulse groups feeding one turbine/outlet.
  if(item.evidence.oemResearch?.twinScroll&&p.routing!=='single'){
    p.routing='single';
    p.referenceExhaustGroups=p.referenceExhaustGroups.map(()=>0);
    const total=p.referencePipeM.reduce((a,b)=>a+b,0)/2;
    p.referencePipeM=[round(total),round(total)];
  }
  exhaustGeometry(p,car,d);
  if(id==='RB26DETT-R33'){
    // Keep the R33 section resonances. Only adjust the relative arrival time
    // of the two three-cylinder groups, using the R32/R34 path difference.
    const mean=(p.referencePipeM[0]+p.referencePipeM[1])/2;
    const halfDelta=.045/2;
    p.referencePipeM=[mean-halfDelta,mean+halfDelta].map(m=>Number(m.toFixed(4)));
    item.evidence.pipeDimensions='R33 estimated mean path retained. Effective path difference set to 45 mm as on R32 and R34. No measured OEM lengths.';
    // Use the original detail bank gain from the matched A/B audition.
    item.referenceTrim=.6965336886176504;
  }
  const geo = car.engineLab.geometry;
  const runner = geo?.runner ?? clamp(p.boreMm ? p.boreMm*.00049 : .042,.020,.075);
  const throttle = d.throttleMm ? d.throttleMm*Math.sqrt(d.throttleCount??1)/1000 : geo?.throttle ?? clamp(.055*Math.sqrt(p.displacementCc/1600),.022,.092);
  const plenum = geo?.plenum ? geo.plenum*1000 : clamp(p.displacementCc/1000*1.2,.22,16);
  const neck = clamp(p.referenceIntakeM*.75,.09,.55);
  p.referenceIntakeGeometry=[runner,plenum,neck,throttle].map(round);
  const cam=camGeometry(p,car,d);
  if(cam)addMeasuredTrace(p,cam,id);
  if(d.rotaryPortTiming)p.referenceRotaryPorts=d.rotaryPortTiming;
  if(d.intakePhaseRangeDeg!==undefined)p.referenceIntakePhaseDeg=d.intakePhaseRangeDeg;
  if(d.exhaustPhaseRangeDeg!==undefined)p.referenceExhaustPhaseDeg=d.exhaustPhaseRangeDeg;
  if(d.variableIntakeMinMm)p.referenceVariableLiftMinMm=d.variableIntakeMinMm;
  else if(['B38A15','B48-CooperS','B48-JCW','N18B16','S58B30','S68B44'].includes(id))p.referenceVariableLiftMinMm=.4;
  if(cam&&p.referenceVariableLiftMinMm)cam.variableIntakeMinimumMm=p.referenceVariableLiftMinMm;

  if(p.aspiration==='turbo'){
    if(d.boostBar)p.boostBar=d.boostBar;
    p.referenceTurboGeometry=[d.compressorExducerMm??0,d.turbineInducerMm??0,d.maxShaftRpm??0,d.secondaryCompressorExducerMm??0,d.secondaryTurbineInducerMm??0,d.secondaryMaxShaftRpm??0];
    p.referenceBoostSchedule=boostSchedule(car,p);
    p.referenceTwinScroll=!!item.evidence.oemResearch?.twinScroll;
  }
  p.description='Detailed Revforge acoustic calibration; measured and inferred fields in detail-catalog.json';
  const evidence={...item.evidence,sources:[...new Set([...newInfo.sources.map(s=>s.url),...item.evidence.sources])],
    detailedCalibration:{sourceScope:newInfo.sources, inheritedPublished:existing,newPublishedOrSupplierValues:newInfo.values,
      intake:{runnerDiameterM:runner,plenumLitres:plenum,neckM:neck,throttleDiameterM:throttle,provenance:'Existing local geometry where supplied; measured throttle where available; otherwise dimensional engineering estimates.'},
      exhaust:{sections:p.referenceExhaustSegments,sectionOrder:['front','catalyst','center','resonator','rear','silencer','tail','silencerLitres'],innerDiameterM:p.referenceExhaustDiameterM,provenance:'Section lengths derived from existing vehicle acoustic geometry. Pipe diameters published for select variants; wall thickness and silencer volume estimated.'},
      cam,rotaryPorts:p.referenceRotaryPorts??null,turbo:p.aspiration==='turbo'?{shaftGeometry:p.referenceTurboGeometry,boostSchedule:p.referenceBoostSchedule,boostBar:p.boostBar,twinScroll:p.referenceTwinScroll,provenance:'Published geometry/speed limits where nonzero; otherwise native sizing. Full-load torque and spool range used as a proxy for ECU boost schedule; no complete OEM compressor/efficiency maps verified.'}:null}};
  output.engines[id]={...item,geometry:{...item.geometry,compressionRatio:p.compressionRatio},structureProfile:'profiles/engines-detail/'+id+'.json',evidence,referencePipeM:p.referencePipeM,referenceExhaustDiameterM:p.referenceExhaustDiameterM,cam:{...item.cam,durationAt1mm:p.referenceValveTiming??null,high:p.referenceHighValveTiming??null,geometry:cam}, detail:{intake:p.referenceIntakeGeometry,exhaust:p.referenceExhaustSegments,turbo:p.referenceTurboGeometry??null,boostSchedule:p.referenceBoostSchedule??null}};
  fs.writeFileSync(path.join(dest,id+'.json'),JSON.stringify(p,null,2)+'\n');
}
fs.writeFileSync(path.join(generated,'detail-catalog.json'),JSON.stringify(output,null,2)+'\n');
console.log(Object.keys(output.engines).length,'detailed engine profiles');
