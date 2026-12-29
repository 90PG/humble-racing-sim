// The registry is keyed by the actual engine variant; vehicles reference the
// same engine rather than copying its combustion and calibration parameters.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const {vehicles}=require(path.join(root,'src/js/simulation/vehicle-dynamics/vehicle-records.mjs'));
const groups={
  '6R30T5':['fv2653'],'OM470':['fp1640','logtruck','stocktruck','milktruck'],'B57D30':['x7g07'],'S85B50':['e60m5'],
  'M57D30TU2-TOP':['e60535d','e92335d'],'M57D30TU':['e46330cd'],
  'M54B30':['e46330ci','e46330i','e46330it','e46330cicab'],
  'M54B25':['e46325i','e46325it','e46325ti','e46325tilci'],
  'S54B32':['e46m3','e46m3cab'],'S65B40':['e92m3','e90m3','e93m3'],
  'N54B30':['e90','e82135i','e91335i','e92335i','e93335i'],'N52B25':['e90323'],
  'N53B30U0':['e92325i','e91325i','e93325i'],'N53B30O0':['e92330i','e91330i','e93330i'],
  'N43B20':['e87120i'],'S58B30':['m3g80'],'S68B44':['x6mf96'],
  'K20A-EuroR':['cl7'],'W11B16':['r53'],'N18B16':['r56'],'B48-CooperS':['f56'],'B48-JCW':['f60jcw'],'B38A15':['f45tourer'],
  'BP-ZE-NA':['na8'],'BP-ZE-NB':['nb1'],'BP-VE':['nb8'],'B6-ZE':['na6'],
  'LF-VE-NC1':['nc1','nc1rht'],'LF-VE-NC2':['nc2','nc','nc2rht','nc3rht'],
  'P5-VP':['nd115','nd215','nd315'],'PE-VP-ND1':['nd120','nd1rf'],
  'PE-VP-ND2':['nd220','nd320','nd2rf','nd3rf'],'PE-VP-Spirit':['nd'],'PE-VP-12R':['nd12r'],
  'EA211-1.4':['golf7tsi'],'EA888-GTI':['gti7'],'EA888-R':['golf7r'],'EcoBoost-2.3':['focusrs'],
  '1GR-FE':['prado14'],'B18C-R96':['dc2r96','db8r96'],'B18C-R98':['dc2','db8'],
  'K20A-DC5R':['dc5','dc5fl'],'K20A2-AUNZ':['dc5raunz'],'K20Z1-AUNZ':['dc5saunz'],
  'K20A-DC5-base':['dc5is','dc5s'],'B16A':['eg6','ef8','ef9'],'SR20DET':['gtir'],'4G63T-Evo3':['evo3'],
  '4G63T-CP9A':['evo5','evo6'],
  'CP4-R1':['r1'],'CFMOTO-449':['cf450sr'],'ZXMOTO-820':['zx820rr'],'Yamaha-321':['mt03'],
  'JC92':['monkey125'],'MC22':['mc22'],'Suzuki-645':['sv650','vstrom650'],'GSXR-750':['gsxr750'],
  'Viper-8.4':['vipervx'],'LS7':['c6z06'],'F136FB':['f458italia'],'F136FL':['f458speciale'],
  'EA888-Rally':['a3rally'],'EA898-4.0TDI':['sq7'],'EcoBoost-3.0':['broncoraptor'],
  'EJ207':['wrxsti'],'FA20DIT':['wrx'],'K20A-EP3':['ep3','ep3fl'],'K20A-FD2':['fd2'],'K20C1':['fl5'],
  'B16B':['ek9','ek9race','ek9fl','ek9flrace','ek9rx'],'F20C':['s2000'],'G16E-GTS':['gryaris'],
  'FA20':['gt86'],'FA24':['gr86'],'M97-2.7':['cayman98727'],'M97-3.4':['cayman987'],
  '13B-MSP':['rx8','rx8base','rx8e','rx8ms','rx8e06','rx840mt','rx840at','rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat'],'R26B':['787b'],
  '1NZ-FXE-Aqua':['hybrid12'],'1NZ-FXE-Prius':['nhw20'],'2ZR-FXE':['liftback10'],
  'M15A':['city13'],'M16A':['zc31s'],'M16A-ZC32S':['zc32s'],'K14C':['zc33s'],'L15A-GD':['fit01'],'L15A-GE':['fit08'],'L15B':['fit14'],'L15Z':['fit20'],
  '2AR-FE':['utility16'],'K24A':['crv'],'2JZ-GTE':['gt93'],'1JZ-GTE-VVTi':['tour01'],
  'RB26DETT-R32':['r32'],'RB26DETT-R33':['sport95'],'RB26DETT-R34':['r34'],'VR38DETT':['r35'],
  'M113K':['saloon03'],'2GR-FSE':['grs184'],'3UZ-FE':['majesta04'],'2ZR-FE':['sedan05'],
  '1GD-FTV':['pickup15','hiace200','van20'],'OM651':['campervan'],
  'Cummins-B4.5':['bus'],'4JZ1-TCS':['containertruck'],'BCS-1.3-diesel':['tractor'],
};
const boxers=new Set(['wrxsti','wrx','gt86','gr86','cayman98727','cayman987']);
const vEngines=new Set(['e60m5','prado14','sv650','vipervx','f458italia','f458speciale','broncoraptor','r35','grs184']);
const crossPlane=new Set(['e92m3','c6z06','sq7','x6mf96','saloon03','majesta04']);
const boost={e60535d:1.7,e46330cd:1.3,x7g07:1.6,r56:.8,f56:1.0,f60jcw:1.4,e90:.6,e82135i:.6,m3g80:1.7,x6mf96:1.5,gryaris:1.6,wrxsti:1.1,pickup15:1.3,gti7:.8,golf7r:1.2,gt93:.8,r32:.8,r34:1.,sport95:.9,r35:1.};
const reuse={B16B:['ek9','stock'],M54B30:['e46330ci','tuned'],F136FB:['f458italia','tuned'],LS7:['c6z06','reference_ir'], 'EJ207':['wrxsti','stock'],'G16E-GTS':['gryaris','stock'],'Viper-8.4':['vipervx','stock'],'13B-MSP':['rx8','stock'],'1GD-FTV':['pickup15','stock'],JC92:['monkey125','stock'],'CFMOTO-449':['cf450sr','stock']};
const familyOf=engine=>{
  for(const family of ['M54','M57','N53','K20A','B18C','RB26DETT','F136','B48','PE-VP','LF-VE','BP-ZE','1NZ-FXE','EA888','L15A','M16A'])if(engine.startsWith(family))return family;
  return engine;
};
const generated=path.join(__dirname,'generated'),profiles=path.join(__dirname,'profiles/engines');
fs.mkdirSync(profiles,{recursive:true});
const catalog={version:1,engines:{},vehicles:{}};
const fleet=[];
for(const [engine,ids] of Object.entries(groups)){
  const id=ids[0],v=vehicles[id],s=v.spec,el=v.engineLab,sound=v.sound;
  const layout=s.rotors?'rotary':boxers.has(id)?'boxer':crossPlane.has(id)?'cross_plane':vEngines.has(id)?'v':'inline';
  const bore=el.dimensions?.[0]??(el.bore?el.bore*1000:Math.cbrt(4*el.litres*1e6/(Math.PI*(s.cyl||1))));
  const compression=el.dimensions?.[2]??el.geometry?.compression??sound.lab?.compression??(sound.diesel?17:sound.turbo?9.5:10.5);
  const aspiration=['r53','saloon03'].includes(id)?'supercharger':sound.turbo?'turbo':'natural';
  let profile={id:engine,name:engine,description:'Vehicle registry acoustic baseline',cylinders:s.rotors||s.cyl,layout,displacementCc:Math.round(el.litres*1000),
    ...(s.rotors?{}:{boreMm:Math.round(bore)}),redlineRpm:Math.max(...ids.map(i=>vehicles[i].spec.maxRpm)),compressionRatio:compression,
    camshaft:['c6z06','vipervx'].includes(id)?'ohv':['monkey125','r53','fit01'].includes(id)?'sohc':'dohc',
    valveTiming:sound.highCam?'two_step':'fixed',body:'compact',massKg:Math.min(3000,s.mass),rimInch:17,
    drive:'rear',placement:'front',insulation:'standard',exhaust:'stock',airFilter:'stock',pops:'off',
    routing:layout==='inline'?(s.cyl===6&&sound.banks.length===2?'grouped_inline':'single'):layout==='rotary'?'single':'dual',
    aspiration,fuel:sound.diesel?'diesel':'petrol',...(sound.diesel?{dieselInjection:'common_rail'}:{}),
    ...(aspiration==='turbo'?{boostBar:boost[id]??(sound.diesel?1.2:.9)}:{}),
    ...(aspiration==='supercharger'?{superchargerKind:'roots',boostBar:.8}:{}),
  };
  if(id==='zc32s'||id==='zc33s')profile.drive='front';
  if(id.startsWith('e92'))Object.assign(profile,{body:'coupe',rimInch:v.wheels.front.rimIn});
  // Common CP9A GSR. The boost setpoint is an acoustic estimate.
  if(engine==='4G63T-CP9A')Object.assign(profile,{drive:'all',boostBar:1.05});
  if(engine==='R26B')Object.assign(profile,{body:'coupe',placement:'mid',insulation:'stripped',rimInch:18,exhaust:'straight'});
  if(engine==='Cummins-B4.5'){profile.displacementCc=4500;profile.boreMm=107;profile.compressionRatio=17.3}
  if(engine==='4JZ1-TCS'){profile.displacementCc=2999;profile.boreMm=95}
  if(engine==='M54B25'){
    const base=JSON.parse(fs.readFileSync(path.join(__dirname,'profiles/fleet/e46330ci-tuned.rev.json')));
    profile={...base,id:engine,name:engine,displacementCc:2494,compressionRatio:10.5};
  }
  if(engine==='F136FL'){
    const base=JSON.parse(fs.readFileSync(path.join(__dirname,'profiles/fleet/f458italia-reference_ir.rev.json')));
    profile={...base,id:engine,name:engine,compressionRatio:14,camLiftMm:base.camLiftMm*1.05};
  }
  const prior=reuse[engine];
  if(prior){
    const [car,variant]=prior;
    const file=car==='ek9'?'profiles/stock.rev.json':variant==='tuned'&&car==='e46330ci'?'profiles/fleet/e46330ci-tuned.rev.json':variant==='tuned'?'profiles/fleet/f458italia-reference_ir.rev.json':variant==='stock'?'profiles/fleet/'+car+'.rev.json':'profiles/fleet/'+car+'-'+variant+'.rev.json';
    profile={...JSON.parse(fs.readFileSync(path.join(__dirname,file))),id:engine,name:engine};
  }
  fs.writeFileSync(path.join(profiles,engine+'.json'),JSON.stringify(profile,null,2)+'\n');
  const rpmMax=Math.max(...ids.map(i=>vehicles[i].spec.maxRpm)),idle=Math.min(...ids.map(i=>vehicles[i].spec.idleRpm));
  const rpms=[...new Set([idle,...[.32,.5,.68,.83,.955].map(f=>Math.round(rpmMax*f/50)*50)])];
  if(engine==='R26B'||engine==='S65B40')rpms.push(s.redline);
  catalog.engines[engine]={family:familyOf(engine),profile:'profiles/engines/'+engine+'.json',vehicles:ids,rpms,spool:sound.turbo?.spool??null,reuse:prior??null};
  for(const model of ids){
    const rec=vehicles[model],spec=rec.spec;
    catalog.vehicles[model]={engine,acoustics:{intake:rec.engineLab.dimensions?.[3]??null,exhaust:rec.sound.exhaust,placement:rec.engineLab.placement??(rec.sound.lab?.centralOutlet?'mid':'front')}};
    fleet.push({id:model,name:rec.en.name,engine,architecture:(profile.fuel==='diesel'?'柴油 · ':'')+layout+' '+profile.cylinders,layout,idle:spec.idleRpm,redline:spec.redline,maxRpm:spec.maxRpm,
      cylinders:spec.cyl??null,rotors:spec.rotors??null,litres:profile.displacementCc/1000,bore:profile.boreMm??0,compression:profile.compressionRatio,stroke:profile.boreMm?Math.round(profile.displacementCc*1000/(Math.PI*profile.boreMm**2/4*profile.cylinders)*10)/10:null,rpms,mods:engine==='B16B',engineKey:engine});
  }
}
// pack-game-revforge.py derives these banks with audi8y.py, mini_jcw.py and gc8.py.
const packedSeparately=new Set(['gc8wrx','gc8sti','gc8r','a3','s3','rs3','r53jcw','r56jcw','f56jcw']);
const missing=Object.keys(vehicles).filter(id=>vehicles[id].engineLab&&!catalog.vehicles[id]&&!packedSeparately.has(id));
if(missing.length)throw Error('Missing engines: '+missing.join(', '));
fs.writeFileSync(path.join(generated,'engine-catalog.json'),JSON.stringify(catalog,null,2)+'\n');
fs.writeFileSync(path.join(generated,'revforge-fleet.json'),JSON.stringify(fleet,null,2)+'\n');
console.log(fleet.length,'combustion vehicles;',Object.keys(catalog.engines).length,'engine variants');
