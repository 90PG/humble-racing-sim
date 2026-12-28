// Physical baseline for each engine variant. Dimensions inherited from the
// vehicle records are acoustic estimates unless an original measurement is cited.
const fs=require('node:fs'),path=require('node:path');
const {vehicles}=require('../../src/js/simulation/vehicle-dynamics/vehicle-records.mjs');
const research=require('./engine-oem-research.cjs');
const root=__dirname,generated=path.join(root,'generated'),dest=path.join(root,'profiles/engines-oem');
const catalog=JSON.parse(fs.readFileSync(path.join(generated,'engine-catalog.json')));
const output={version:3,engines:{},vehicles:catalog.vehicles};
fs.mkdirSync(dest,{recursive:true});
const sets=names=>new Set(names.split(' '));
const phased=sets('M54B30 M54B25 S54B32 S65B40 S85B50 N53B30U0 N53B30O0 N54B30 N52B25 N43B20 S58B30 S68B44 N18B16 B48-CooperS B48-JCW B38A15 BP-VE LF-VE-NC1 LF-VE-NC2 P5-VP PE-VP-ND1 PE-VP-ND2 PE-VP-Spirit PE-VP-12R EA211-1.4 EA888-GTI EA888-R EA888-Rally EcoBoost-2.3 EcoBoost-3.0 1GR-FE F136FB F136FL EJ207 FA20DIT FA20 FA24 M97-2.7 M97-3.4 1NZ-FXE-Aqua 1NZ-FXE-Prius 2ZR-FXE 2ZR-FE M15A M16A M16A-ZC32S K14C L15B L15Z 2AR-FE 1JZ-GTE-VVTi VR38DETT 2GR-FSE 3UZ-FE G16E-GTS');
const highCamPhased=sets('K20A-EuroR K20A-DC5R K20A2-AUNZ K20Z1-AUNZ K20A-EP3 K20A-FD2 K24A K20C1');
const direct=sets('K14C N53B30U0 N53B30O0 N54B30 N43B20 S58B30 S68B44 N18B16 B48-CooperS B48-JCW B38A15 P5-VP PE-VP-ND1 PE-VP-ND2 PE-VP-Spirit PE-VP-12R EA211-1.4 EA888-GTI EA888-R EA888-Rally EcoBoost-2.3 EcoBoost-3.0 F136FB F136FL FA20DIT FA20 FA24 G16E-GTS K20C1 L15B 2GR-FSE');
const parallel=sets('N54B30 S58B30 S68B44 RB26DETT-R32 RB26DETT-R33 RB26DETT-R34 VR38DETT EcoBoost-3.0');
const sequential=sets('M57D30TU2-TOP 2JZ-GTE EA898-4.0TDI OM651');
const vgt=sets('B57D30 M57D30TU 1GD-FTV 6R30T5 OM470 Cummins-B4.5 4JZ1-TCS');
const dpf=sets('M57D30TU2-TOP B57D30 EA898-4.0TDI 1GD-FTV OM651 6R30T5 OM470 Cummins-B4.5 4JZ1-TCS');
const integrated=sets('K14C EA211-1.4 EA888-GTI EA888-R EA888-Rally EcoBoost-2.3 B38A15 B48-CooperS B48-JCW S68B44 N18B16');
const header421=sets('B16B B18C-R96 B18C-R98 B16A F20C K20A-EuroR K20A-DC5R K20A2-AUNZ K20Z1-AUNZ K20A-EP3 K20A-FD2 BP-ZE-NA BP-ZE-NB BP-VE LF-VE-NC1 LF-VE-NC2 P5-VP PE-VP-ND1 PE-VP-ND2 PE-VP-Spirit PE-VP-12R');
const atkinson=sets('1NZ-FXE-Aqua 1NZ-FXE-Prius 2ZR-FXE');
const sohc=sets('W11B16 JC92 M113K L15A-GD L15A-GE L15Z');
const sportCam=sets('S54B32 S65B40 S85B50 F136FB F136FL LS7 Viper-8.4 PE-VP-12R CP4-R1 MC22 GSXR-750 ZXMOTO-820');
const sourceLinks={
  bmw:'https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST501%20Engine%20Technology.pdf',
  m57:'https://www.press.bmwgroup.com/china/article/attachment/T0018854ZH_CN/36978',
  m57service:'https://charm.li/BMW/2009/335d%20Sedan%20%28E90%29%20L6-3.0L%20DSL%20Turbo%20%28M57Y%29/Repair%20and%20Diagnosis/Powertrain%20Management/Fuel%20Delivery%20and%20Air%20Induction/Turbocharger/Description%20and%20Operation/',
  honda:'https://global.honda/en/technical-review/PDF/012-2/012-2_45e.pdf',
  vw:'https://content.datarunners.net/content/SSP/820533.pdf',
  ea211:'https://pdfcoffee.com/ssp-616-audi-12l-and-14l-tfsi-series-ea211-pdf-free.html',
  r1:'https://cdn2.yamaha-motor.eu/prod/product-assets/2016/YZF1000R1/Factsheets/2016-YZF1000R1_en.pdf',
  cf:'https://www.youtube.com/watch?v=ATWA3e4LLJI',
  fa:'https://jdmfsm.info/Auto/Japan/Toyota/86/ZN6%2086%20GT86%20Scion%20FR-S%20%282012-2021%29/2012-2016%2086%20ZN6%20Service%20Manual%20Europe%20%28RM2094E%29/rm2094e/ncf/repair2/html/contents/rm0000055c5004x.html',
  ej:'https://support.haltech.com/portal/en/kb/articles/ej20-engine',
  rotary:'https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2003/2003_no002.pdf',
  s85:'https://motor-fan.jp/article/17276/',
  bcs:'https://www.bcsbelgie.be/nl/Producten/Tractoren/Strike-35',
  m54cam:'https://bmwtuning.co/wp-content/uploads/2023/08/BMW-M54-Training-Doc.pdf',
  motorsport:'https://www.shiftbmw.com/wp-content/uploads/2022/11/03_M-Engines.pdf',
  s54cam:'https://manualzz.com/doc/24791635/bmw-s54-engine-manual',
  m57cam:'https://www.bmwman.ru/en/X5/E53/power-m57/engine/klapany-i-kompensatory-opisanie-konstrukcii',
  bseries:'https://www.phearable.net/information/tech-area/cam-specs.html',
  skyline:'https://www.tomei-p.co.jp/catalogue/cam_rb26/',
  supra:'https://97supraturbo.com/Supra%20Scans/New%20MKiV%20Features.pdf',
  ls7:'https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/order-catalog/Chevrolet_Performance_Catalog.pdf',
  mazda421:'https://www.hexorcism.com/16ND/sh13047/',
  prius:'https://jdmfsm.info/Auto/Japan/Toyota/Prius/XW40%20Prius%2B%20Prius%20v%20Prius%20alpha%20%282011-2020%29/2012-2020%20Prius%20V%20ZVW40%20Service%20Manual%20General%20%28N00280%29/N00280/manual/ncf/contents/NM1000000011WUF.html',

};
const orderByEngine={
  S65B40:[1,5,4,8,7,2,6,3],
  S85B50:[1,6,5,10,2,7,3,8,4,9],
  'Viper-8.4':[1,10,9,4,3,6,5,8,7,2],
  LS7:[1,8,7,2,6,5,4,3],
  F136FB:[1,5,3,7,4,8,2,6],F136FL:[1,5,3,7,4,8,2,6],
  S68B44:[1,5,4,8,6,3,7,2],'EA898-4.0TDI':[1,5,4,8,6,3,7,2],
  M113K:[1,5,4,8,6,3,7,2],'3UZ-FE':[1,8,4,3,6,5,7,2],
  'CP4-R1':[1,3,2,4],'CFMOTO-449':[1,2],'Yamaha-321':[1,2],'Suzuki-645':[1,2],
  '1GR-FE':[1,2,3,4,5,6],'2GR-FSE':[1,2,3,4,5,6],
  'EcoBoost-3.0':[1,4,2,5,3,6], VR38DETT:[1,2,3,4,5,6],
  'M97-2.7':[1,6,2,4,3,5],'M97-3.4':[1,6,2,4,3,5],
};
const uneven={'CP4-R1':[0,270,450,540],'CFMOTO-449':[0,270],'Yamaha-321':[0,180],'Suzuki-645':[0,270],
  'Viper-8.4':[0,90,144,234,288,378,432,522,576,666]};
const oddBank=sets('LS7 3UZ-FE 1GR-FE 2GR-FSE VR38DETT');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=x=>Math.round(x*1000)/1000;
const timingFrom=(intake,exhaust)=>[exhaust[1]-exhaust[0],intake[1]-intake[0],360-(exhaust[0]+exhaust[1])/2,(intake[0]+intake[1])/2-360].map(round);
for(const [id,item] of Object.entries(catalog.engines)){
  const car=vehicles[item.vehicles[0]],sound=car.sound,el=car.engineLab;
  const p=JSON.parse(fs.readFileSync(path.join(root,item.profile)));
  p.fuel??='petrol';p.aspiration??='natural';p.routing??='single';
  const n=p.cylinders,rotary=p.layout==='rotary',diesel=p.fuel==='diesel';
  const evidence={prototype:car.prototype,sourceVehicle:item.vehicles[0],sources:[],timing:'engineering estimate',pipeDimensions:'inherited acoustic estimates; no OEM measured length claimed',firing:'family/architecture convention; individual service data not available for every variant'};
  const add=(key)=>evidence.sources.push(sourceLinks[key]);
  if(/^(M54|M57|S54|S58|S68|N5|N43|B5|B4|B3)/.test(id))add('bmw');
  if(id==='M57D30TU2-TOP'){add('m57');add('m57service');p.boostBar=1.95;}
  if(id==='S85B50'){add('s85');add('motorsport');}
  if(id==='S54B32'){add('s54cam');add('motorsport');}
  if(id.startsWith('M54'))add('m54cam');
  if(id.startsWith('M57'))add('m57cam');
  if(id.startsWith('RB26DETT'))add('skyline');
  if(id==='2JZ-GTE')add('supra');
  if(id==='LS7')add('ls7');
  if(id.startsWith('PE-VP')||id==='P5-VP')add('mazda421');
  if(atkinson.has(id))add('prius');
  if(id==='B16B'||id.startsWith('B18C'))add('bseries');
  if(id.startsWith('K20A')||id==='K24A')add('honda');
  if(id.startsWith('EA888'))add('vw');
  if(id==='EA211-1.4')add('ea211');
  if(id==='CP4-R1')add('r1');
  if(id==='CFMOTO-449')add('cf');
  if(id==='EJ207')add('ej');
  if(id==='FA20'||id==='FA24')add('fa');
  if(id==='13B-MSP')add('rotary');
  if(id==='BCS-1.3-diesel'){add('bcs');p.aspiration='natural';delete p.boostBar;p.dieselInjection='mechanical';p.camshaft='ohv';}
  if(id==='N54B30'){p.boreMm=84;p.displacementCc=2979;}
  if(id==='S58B30'){p.boreMm=84;p.displacementCc=2993;}
  if(id==='B48-JCW'){p.boreMm=82;p.displacementCc=1998;}
  if(id==='B38A15'){p.boreMm=82;p.displacementCc=1499;}
  if(id==='S68B44'){p.boreMm=89;p.compressionRatio=10.5;}
  if(id==='LS7'){p.boreMm=105;p.displacementCc=7011;p.compressionRatio=11;}
  if(id==='Viper-8.4'){p.boreMm=103;p.displacementCc=8382;}
  if(id==='OM470'){p.boreMm=125;p.compressionRatio=18.5;}
  if(id==='6R30T5'){p.boreMm=132;p.compressionRatio=17;}
  if(id==='OM651'){p.boreMm=83;p.displacementCc=2143;p.compressionRatio=16.2;}
  if(id==='4JZ1-TCS'){p.boreMm=95;p.compressionRatio=16;}
  if(id==='3UZ-FE'){p.boreMm=91;p.displacementCc=4292;}
  if(id==='G16E-GTS'){p.boreMm=88;p.displacementCc=1618;}
  if(id==='F136FB'||id==='F136FL'){p.placement='mid';p.boreMm=94;p.displacementCc=4499;}
  if(id.startsWith('M97'))p.placement='mid';
  p.description='Engine structural calibration; see structure-catalog.json for provenance';
  if(p.aspiration==='turbo'){
    p.turboLayout=parallel.has(id)?'twin_parallel':sequential.has(id)?'twin_sequential':'single';
    p.variableGeometry=vgt.has(id);
    p.turboSize=diesel||p.displacementCc<1600?'small':p.displacementCc>=3000?'large':'medium';
    p.boostControl='electronic';
    if(diesel)p.turboRelease='flutter';
    p.turboPipeMm=integrated.has(id)?100:p.layout==='inline'&&n===6?280:200;
  }
  if(diesel){p.egr=id!=='BCS-1.3-diesel';p.particulateFilter=dpf.has(id);}
  if(direct.has(id)&&!diesel)p.fuelSystem='direct';
  if(sohc.has(id))p.camshaft='sohc';
  if(id==='MC22')p.fuelSystem='multi';
  if(id==='B6-ZE')p.valveTiming='fixed';
  const refPipeBefore=p.referencePipeM,refHeaderBefore=p.referenceHeaderM;
  p.referenceIntakeM=round(el.geometry?.intakeLength??el.dimensions?.[3]??sound.lab?.intakeLength??(diesel?.44:n<=2?.24:.30));
  if(rotary){
    // Native rotary algorithm: free of piston cam and firing-order overrides.
    delete p.referenceFiringOrder;delete p.referenceValveTiming;
    p.routing='single';evidence.timing='native rotary ports';evidence.firing=`native rotary ${n} rotors, ${2*n} events per 720 degrees`;
  }else{
    let order=orderByEngine[id]??(p.layout==='boxer'&&n===4?[1,3,2,4]:n===6?[1,5,3,6,2,4]:n===4?[1,3,4,2]:Array.from({length:n},(_,i)=>i+1));
    const degrees=uneven[id]??order.map((_,i)=>720*i/n);
    const dual=(p.layout!=='inline'&&n>=2&&id!=='Suzuki-645')||(p.layout==='inline'&&n===6&&sound.banks?.length===2&&id!=='2JZ-GTE');
    const groups=Array(n).fill(0);
    if(dual)for(let c=1;c<=n;c++){
      // Subaru boxer fours use odd/even numbering; Porsche uses contiguous banks.
      const odd=oddBank.has(id)||(p.layout==='boxer'&&n===4);
      groups[c-1]=odd?(c%2===0?1:0):(c>n/2?1:0);
    }
    p.routing=dual?(p.layout==='inline'?'grouped_inline':'dual'):'single';
    if(['LS7','S65B40','S85B50','M113K','3UZ-FE'].includes(id))p.routing='x';
    p.referenceFiringOrder=order;p.referenceFiringDegrees=degrees;p.referenceExhaustGroups=groups;
    const exhaust=sound.exhaust;
    const header=el.paths?.[0]?.primary??(integrated.has(id)?.12:p.aspiration==='turbo'?.22:header421.has(id)?.42:clamp(exhaust.bank*.37,.16,.95));
    p.referenceHeaderM=Array.from({length:n},(_,i)=>round(el.paths?.[0]?.primary??(refHeaderBefore&&['F136FB','F136FL','LS7'].includes(id)?refHeaderBefore[i]:header*(groups[i]&&exhaust.bankB?exhaust.bankB/exhaust.bank:1))));
    // Equal bank weights by default; the lengths and physical bank grouping
    // provide the differences. Existing calibrated Ferrari pulse weights remain.
    p.referencePulseGain=Array(n).fill(1);p.referenceBankGain=[1,1];
    p.referencePipeM=[0,1].map(bank=>round(clamp((bank?exhaust.bankB??exhaust.bank:exhaust.bank)-header+exhaust.collector+(exhaust.tailpipes?.[bank]??exhaust.tailpipes?.[0]??.58)+(exhaust.muffler??[]).reduce((a,b)=>a+b,0),.75,8.8)));
    if(['M54B30','M54B25','F136FB','F136FL','LS7'].includes(id)&&refPipeBefore)p.referencePipeM=refPipeBefore;
    // Preserve the previously auditioned transfer functions for these engines.
    p.referenceResponse=p.referenceResponse??0;
    // Cam measurements at 1 mm from existing geometry are preferred. Other
    // duration/lift values are explicit engineering estimates by architecture.
    const hc=sound.highCam,low=el.geometry?.intake&&el.geometry?.exhaust;
    const standard=atkinson.has(id)?232:diesel?205:p.aspiration==='turbo'?218:sportCam.has(id)?241:228;
    const lift=round(clamp(p.boreMm*(diesel?.105:p.camshaft==='ohv'?.125:sportCam.has(id)?.127:.112),5.5,14));
    p.camDurationDeg=standard;p.camLiftMm=lift;p.lobeSeparationDeg=atkinson.has(id)?120:diesel?114:p.aspiration==='turbo'?112:109;
    p.valveTiming=hc?(highCamPhased.has(id)?'phased_two_step':'two_step'):phased.has(id)?'phased':'fixed';
    if(['N52B25','N18B16','B48-CooperS','B48-JCW','B38A15','S58B30','S68B44'].includes(id))p.valveTiming='phased';
    if(id==='K20C1')p.valveTiming='phased_two_step';
    if(id.startsWith('EA888'))p.valveTiming='phased';
    p.referenceValveTiming=low?timingFrom(el.geometry.intake,el.geometry.exhaust):[standard,atkinson.has(id)?250:standard+(diesel?0:4),p.lobeSeparationDeg,atkinson.has(id)?128:p.lobeSeparationDeg];
    if(low){p.camLiftMm=round(el.geometry.intake[2]*1000);p.camDurationDeg=Math.round((p.referenceValveTiming[0]+p.referenceValveTiming[1])/2);evidence.timing='existing vehicle geometry (local baseline, not newly measured)';}
    if(hc){
      p.referenceHighValveTiming=timingFrom(hc.intake,hc.exhaust);
      p.referenceCamSwitchRpm=hc.onRpm;
      p.camDurationDeg=Math.round((p.referenceValveTiming[0]+p.referenceHighValveTiming[0])/2);
      p.camLiftMm=round((p.camLiftMm+hc.intake[2]*1000)/2);
      evidence.timing='existing vehicle high-cam events; low cam measured locally only where geometry supplied, otherwise estimated';
    }
    if(id==='K20C1')p.referenceCamSwitchRpm=3500;
    if(id==='F136FB'||id==='F136FL'){p.camDurationDeg=id==='F136FL'?240:236;p.camLiftMm=id==='F136FL'?14.5:13.8;p.referenceValveTiming=[p.camDurationDeg,p.camDurationDeg,116,116];}
    if(id==='LS7'){p.camDurationDeg=221;p.camLiftMm=15.01;p.referenceValveTiming=[230,211,120,120];evidence.timing='GM stock cam 211/230 degrees at .050 inch, .591 inch lift; near-1mm acoustic approximation';}
    if(id.startsWith('M54')){p.camLiftMm=id==='M54B30'?9.7:9.0;p.camDurationDeg=224;p.referenceValveTiming=[218,228,105,110];evidence.timing='BMW M54 B30 9.7 mm lift; duration/centers estimated for acoustic model';}
    if(id==='S54B32'){p.camLiftMm=12;p.camDurationDeg=235;p.referenceValveTiming=[235,235,110,105];evidence.timing='BMW training 12 mm lift and double VANOS; 260-degree published duration, 1 mm conversion estimated';}
    if(id==='S85B50'){p.camDurationDeg=240;p.referenceValveTiming=[236,244,110,112];evidence.timing='BMW training 268/260 degree cam duration; 1 mm conversion and lift estimated';}
    if(id.startsWith('M57')){p.camDurationDeg=222;p.referenceValveTiming=[216,228,114,112];evidence.timing='M57 family published 228 exhaust/240 intake at 0.5 mm; 1 mm conversion and TU/TU2 lift estimated';}
    if(id.startsWith('RB26DETT')){p.camDurationDeg=200;p.camLiftMm=8.43;p.referenceValveTiming=[198,202,125,113];evidence.timing='Tomei factory RB26 240/236 duration, 8.58/8.28 mm lift, 113/125 centers; 1 mm duration estimated';}
    if(id==='B16B'||id.startsWith('B18C-R')){p.referenceHighValveTiming=[235,id==='B16B'||id==='B18C-R98'?243:240,107.5,103.5];evidence.timing='Published OEM high cam duration 235 exhaust, 240–243 intake at 1 mm; existing low cam estimates';}

  }
  if(id==='M57D30TU2-TOP')evidence.turbo='OEM series regulated HP/LP pair; two native unequal turbo plants, multiplied pressure ratios and HP bypass approximation; full OEM interstage mass/thermal maps unavailable';
  else if(id==='EA898-4.0TDI')evidence.turbo='sequential twin turbo; electric auxiliary compressor not modeled';
  else if(p.aspiration==='turbo')evidence.turbo=p.turboLayout+(p.variableGeometry?' variable geometry':'')+'; operating maps modeled, OEM compressor maps unavailable';
  else evidence.turbo=p.aspiration;
  if(header421.has(id))evidence.manifold='4-2-1 equivalent path; individual primary delay and native collector response';
  else if(integrated.has(id))evidence.manifold='integrated or close-coupled short exhaust manifold; effective acoustic length';
  else if(id==='R26B')evidence.manifold='peripheral ports, common collector';
  else evidence.manifold=rotary?'side ports, common collector':p.routing==='single'?'common collector':'two cylinder groups, separate acoustic paths';
  const r=research[id];
  if(!r)throw Error('Missing OEM research for '+id);
  const before=structuredClone(p);
  const {crossBank,twinScroll,relativeExhaustDiameter,camLiftDeltaMm,exhaustDurationDeltaDeg,intakeDurationDeltaDeg,equalHeader,headerLength,referenceHeaderUniformM,exhaustPipeOuterMm,intakePhaseRange,exhaustPhaseRange,...directOverrides}=r.overrides;
  Object.assign(p,directOverrides);
  if(crossBank){
    p.referenceFiringOrder.forEach((c,i)=>p.referenceExhaustGroups[c-1]=i%2);
    p.routing='dual';
  }
  if(equalHeader||referenceHeaderUniformM)p.referenceHeaderM=p.referenceFiringOrder.map(()=>headerLength??referenceHeaderUniformM);
  if(exhaustPipeOuterMm)p.referenceExhaustDiameterM=round((exhaustPipeOuterMm-3)/1000);
  if(relativeExhaustDiameter)p.referenceExhaustDiameterM=round(clamp(.05*Math.sqrt(p.displacementCc/2000),.032,.09)*relativeExhaustDiameter);
  if(camLiftDeltaMm)p.camLiftMm=round(p.camLiftMm+camLiftDeltaMm);
  if(exhaustDurationDeltaDeg||intakeDurationDeltaDeg){
    p.referenceValveTiming[0]+=exhaustDurationDeltaDeg??0;
    p.referenceValveTiming[1]+=intakeDurationDeltaDeg??0;
    p.camDurationDeg=Math.round((p.referenceValveTiming[0]+p.referenceValveTiming[1])/2);
  }
  if(intakePhaseRange!==undefined)p.referenceIntakePhaseDeg=intakePhaseRange;
  if(exhaustPhaseRange!==undefined)p.referenceExhaustPhaseDeg=exhaustPhaseRange;
  if(id==='Viper-8.4')p.valveTiming='phased';
  if(id==='K20C1'){
    if(!p.referenceHighValveTiming){const [ex,inn,ec,ic]=p.referenceValveTiming;p.referenceHighValveTiming=[ex+20,inn,ec,ic];}
    p.referenceHighValveTiming[1]=p.referenceValveTiming[1];
    p.referenceHighValveTiming[3]=p.referenceValveTiming[3];
  }
  if(id.startsWith('M97-')){
    const [ex,inn,ec,ic]=p.referenceValveTiming;
    p.referenceHighValveTiming=[ex,inn+20,ec,ic];
  }
  const applied=Object.fromEntries(Object.entries(p).filter(([k,v])=>JSON.stringify(before[k])!==JSON.stringify(v)).map(([k,v])=>[k,{previous:before[k]??null,current:v}]));
  evidence.sources=[...new Set([...r.sources.map(s=>s.url),...evidence.sources])];
  evidence.oemResearch={...r,applied,limitations:'Published figures are identified in measured. Absolute acoustic lengths, relative size and lobe changes without measurements, phase schedules and turbo size categories are engineering estimates. Twin-scroll topology is documented but separate scroll dynamics are not implemented.',twinScroll:!!twinScroll};
  fs.writeFileSync(path.join(dest,id+'.json'),JSON.stringify(p,null,2)+'\n');
  const extra=id==='M57D30TU2-TOP'?[1350,1500,1800,2850,3050,3250]:id==='M54B30'||id==='M54B25'?[3900,4200]:id==='CP4-R1'?[9850,10150]:id==='R26B'?[5500,6000,6500]:rotary?[5350,5650]:p.referenceCamSwitchRpm?[p.referenceCamSwitchRpm-150,p.referenceCamSwitchRpm+150]:[];
  // The stock 3550 and 4850 rpm rows bracket the two DISA stages with these points.
  if(id==='N53B30O0')extra.push(4200,5500);
  const rpms=[...new Set([...item.rpms,...extra.filter(r=>r>item.rpms[0]&&r<item.rpms.at(-1))])].sort((a,b)=>a-b);
  output.engines[id]={...item,rpms,structureProfile:'profiles/engines-oem/'+id+'.json',evidence,valved:['F136FB','F136FL'].includes(id),firingDegrees:p.referenceFiringDegrees??null,firingOrder:p.referenceFiringOrder??null,valveTiming:p.valveTiming,turboLayout:p.turboLayout??p.aspiration,referenceIntakeM:p.referenceIntakeM,referencePipeM:p.referencePipeM??null,referenceExhaustDiameterM:p.referenceExhaustDiameterM??null,geometry:{displacementCc:p.displacementCc,boreMm:rotary?null:p.boreMm,compressionRatio:p.compressionRatio},cam:{liftMm:p.camLiftMm??null,durationAt1mm:p.referenceValveTiming??null,high:p.referenceHighValveTiming??null,switchRpm:p.referenceCamSwitchRpm??null}};
}
fs.writeFileSync(path.join(generated,'structure-catalog.json'),JSON.stringify(output,null,2)+'\n');
console.log(Object.keys(output.engines).length,'engine structures',Object.keys(output.vehicles).length,'vehicles');
