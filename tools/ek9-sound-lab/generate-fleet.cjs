// Representative operating architectures, all using their real vehicle records.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const root=path.resolve(__dirname,'../..');
const {vehicles}=require(path.join(root,'src/js/simulation/vehicle-dynamics/vehicle-records.mjs'));
const specs=require(path.join(root,'src/js/simulation/vehicle-dynamics/310-car-specs.mjs')).createPowertrain().CAR_SPECS;
const cases=[
  ['ek9','Civic Type R EK9','B16B','高转直四 · VTEC','inline',81,10.8,'compact','front',0,'dohc', 'two_step'],
  ['gryaris','GR Yaris','G16E-GTS','涡轮直三','inline',87.5,10.5,'compact','front',1.6],
  ['wrxsti','WRX STI','EJ207','涡轮水平对置四缸','boxer',92,8,'compact','front',1.1],
  ['e46330ci','BMW 330Ci','M54B30','自然吸气直六','inline',84,10.2,'coupe','front',0],
  ['c6z06','Corvette C6 Z06','LS7','十字曲轴 V8','cross_plane',104.8,11,'coupe','front',0,'ohv'],
  ['f458italia','Ferrari 458','F136','平面曲轴 V8','v',94,12.5,'supercar','mid',0],
  ['vipervx','Viper GTS','8.4L V10','大排量 V10','v',103,10.2,'coupe','front',0,'ohv'],
  ['rx8','Mazda RX-8','13B-MSP','双转子','rotary',0,10,'coupe','front',0],
  ['pickup15','Hilux SR5','1GD-FTV','共轨涡轮柴油直四','inline',92,15.6,'van','front',1.3],
  ['monkey125','Honda Monkey 125','JC92','四冲程单缸','inline',50,10,'retro','front',0,'sohc'],
  ['cf450sr','CFMoto 450SR','449 cc','270° 曲轴并列双缸','inline',72,11.5,'retro','front',0,'dohc']
];
const fleet=[];
const out=path.join(__dirname,'generated/fleet');
const dir=path.join(__dirname,'profiles/fleet');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(dir,{recursive:true});
for(const [id,name,engine,architecture,layout,bore,compression,body,placement,boostBar,camshaft='dohc',valveTiming='fixed'] of cases){
  const vehicle=vehicles[id],spec=specs[id];
  const rev={id, name,description:architecture,cylinders:spec.rotors||spec.cyl,layout,
    displacementCc:Math.round(vehicle.engineLab.litres*1000),...(bore?{boreMm:Math.round(bore)}:{}),
    redlineRpm:spec.maxRpm,compressionRatio:compression,camshaft,valveTiming,body,massKg:spec.mass,
    rimInch:id==='monkey125'?12:id==='cf450sr'?17:17,
    drive:spec.drive==='awd'?'all':spec.drive==='fwd'?'front':'rear',placement,insulation:'standard',
    exhaust:'stock',airFilter:'stock',pops:'off',routing:['cross_plane','v'].includes(layout)?'dual':'single',
    aspiration:boostBar?'turbo':'natural',...(boostBar?{boostBar}:{}),fuel:vehicle.sound.diesel?'diesel':'petrol',
    ...(vehicle.sound.diesel?{dieselInjection:'common_rail'}:{})
  };
  const isBike=id==='monkey125'||id==='cf450sr';
  const rpms=[...new Set([spec.idleRpm,...[.32,.5,.68,.83,.955].map(f=>Math.round(spec.maxRpm*f/50)*50)])];
  const info={id,name,engine,architecture,layout,idle:spec.idleRpm,redline:spec.redline,maxRpm:spec.maxRpm,
    cylinders:spec.cyl??null,rotors:spec.rotors??null,litres:vehicle.engineLab.litres,bore,compression,
    stroke:bore?Math.round(vehicle.engineLab.litres*1e6/(Math.PI*bore*bore/4*spec.cyl)*10)/10:null,
    rpms,boostBar,spool:vehicle.sound.turbo?.spool||null,mods:id==='ek9',
    detail:id==='ek9'?'完整进排气四配置':isBike?'摩托车发动机声学近似，车身辐射结构待校准':'原厂声学近似'};
  fleet.push(info);
  if(id!=='ek9')fs.writeFileSync(path.join(dir,id+'.rev.json'),JSON.stringify(rev,null,2));
}
fs.writeFileSync(path.join(out,'fleet.json'),JSON.stringify(fleet,null,2));
const filename=path.join(root,'src/audio/bake-engine-lab.js');
const moduleCopy=new Module(filename,module);moduleCopy.filename=filename;moduleCopy.paths=module.paths;
moduleCopy._compile(fs.readFileSync(filename,'utf8').replace('if(spec.electric||spec.bicycle)continue;', 'if(!'+JSON.stringify(cases.filter(c=>c[0]!=='ek9').map(c=>c[0]))+'.includes(id))continue;'),filename);
const baked=moduleCopy.exports.bakeEngineLab();
for(const c of fleet.filter(c=>c.id!=='ek9')){
  const dest=path.join(out,c.id);fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'lab.json'),JSON.stringify({variants:{stock:{loads:baked.loads,models:{[c.id]:baked.models[c.id]}}},spec:specs[c.id],sound:vehicles[c.id].sound}));
}
console.log('Fleet baseline',Object.keys(baked.models));
