import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_BRAND_ORDER, CAR_CATALOG, CAR_FACETS, CAR_GROUPS, CAR_SORTS, carFilterLabel, createCarCatalog} from '../src/js/presentation/hud/car-catalog.mjs';
import {t, setLang} from '../src/js/infrastructure/i18n/index.mjs';

function ids(view) {
  return view.results.map(item => item.id);
}

async function garage() {
  const {GameContext, CAR_ORDER} = await import('../src/js/application/runtime.mjs');
  const game = new GameContext();
  const {CAR_SPECS, CAR_PROTO, engineTorque, upgradeSig} = game.simulation;
  const {createCarUi} = await import('../src/js/presentation/hud/car-ui.mjs');
  const peaks = createCarUi({engineTorque}).specPeaks;
  const browse = createCarCatalog({order:CAR_ORDER, specs:CAR_SPECS, prototypes:CAR_PROTO, peaks, upgradeSig});
  return {game, browse, peaks, order:CAR_ORDER};
}

test('each selectable model is classified and every control has a localized label', async () => {
  for (const lang of ['zh', 'en']) {
    setLang(lang);
    for (const [key, options] of Object.entries({group:CAR_GROUPS, ...CAR_FACETS, sort:CAR_SORTS})) {
      for (const value of options) {
        const name = carFilterLabel(key, value, t);
        assert.ok(name && !/^(cars|menu|carSpec)\.|\{/.test(name), [lang,key,value,name].join(' '));
      }
    }
  }
  const {game, browse, order} = await garage();
  const {results, counts} = browse();
  assert.deepEqual(Object.keys(CAR_CATALOG).sort(), [...order].sort());
  assert.deepEqual(ids(browse()), order);
  for (const {id, group, engine, ...item} of results) {
    assert.ok(CAR_GROUPS.includes(group));
    const spec = game.simulation.CAR_SPECS[id];
    assert.equal(engine === 'electric', !!spec.electric);
    assert.equal(item.drive, spec.drive);
    assert.equal(item.cylinders, spec.bicycle ? 'pedal' : spec.rotors ? 'rotary' : String(spec.cyl));
    for (const [field, options] of Object.entries(CAR_FACETS)) {
      assert.ok(options.includes(field === 'engine' ? engine : item[field]), id + ' ' + field);
    }
  }
  assert.equal(counts.group.all, order.length);
  // 真实品牌序：facet 跟 CAR_BRAND_ORDER；泛化 'bike' 品牌拆归真血统后不再出现
  assert.deepEqual(CAR_FACETS.make, CAR_BRAND_ORDER);
  assert.deepEqual(ids(browse({make:'suzuki'})), ['zc31s','city13','sv650','gsxr750','vstrom650']);
  assert.deepEqual(ids(browse({make:'honda'})), ['cl7','dc5','eg6','ek9','fd2','s2000','fit08','fit14','fit01','fit20','monkey125','mc22']);
  assert.equal(counts.make.bike, undefined);
  assert.deepEqual(ids(browse({group:'utility'})), ['pickup15', 'van20', 'hiace200', 'containertruck', 'bus', 'fv2653', 'fp1640', 'tractor', 'campervan', 'logtruck', 'stocktruck', 'milktruck']);
  assert.deepEqual(ids(browse({group:'bicycle', query:'软尾 MTB'})), ['mtb']);
  assert.deepEqual(ids(browse({query:'半挂'})), ['fv2653','fp1640']);
  assert.deepEqual(ids(browse({group:'bike'})), ['monkey125','mc22','r1','mt03','sv650','gsxr750','vstrom650','cf450sr','zx820rr']);
  assert.deepEqual(ids(browse({query:'650 Adventure'})), ['vstrom650']);
  assert.deepEqual(ids(browse({engine:'hybrid'})), ['hybrid12', 'nhw20', 'liftback10']);
  assert.deepEqual(ids(browse({engine:'electric'})), ['taycan']);
  assert.deepEqual(ids(browse({body:'suv'})), ['sq7', 'x6mf96', 'prado14', 'broncoraptor', 'x7g07', 'f60jcw', 'utility16']);
});

test('JDM GT-R road cars have their showroom output and transmissions', async () => {
  const {game,peaks} = await garage();
  const {CAR_SPECS,engineTorque,totalGearRatio} = game.simulation;
  for(const [id,mass,ps,pR,nm,tR,gears,reverse,final] of [
    ['r32',1430,280,6800,353,4400,[3.214,1.925,1.302,1,.752],3.369,4.111],
    ['sport95',1530,280,6800,367.7,4400,[3.214,1.925,1.302,1,.752],3.369,4.111],
    ['r34',1560,280,6800,392.3,4400,[3.827,2.36,1.685,1.312,1,.793],3.28,3.545],
    ['r35',1740,480,6400,588,3200,[4.056,2.301,1.595,1.248,1.001,.796],3.383,3.7],
  ]){
    const sp=CAR_SPECS[id];
    assert.deepEqual([sp.drive,sp.cyl,sp.mass,sp.gears,sp.final],['awd',6,mass,gears,final],id);
    for(const [i,ratio] of gears.entries())assert.equal(totalGearRatio(sp,i+1),ratio*final,id);
    assert.equal(totalGearRatio(sp,-1),reverse*final,id);
    assert.equal(engineTorque(tR,sp),nm,id);
    // Check the interpolated peak between the garage's 25 rpm samples.
    const powerAt=rpm=>rpm*engineTorque(rpm,sp);
    for(let rpm=sp.idleRpm;rpm<=sp.redline;rpm++){
      assert.ok(powerAt(rpm)<=powerAt(pR),id);
      assert.ok(engineTorque(rpm,sp)<=nm,id);
    }
    assert.deepEqual(peaks(sp),{ps,pR,tQ:Math.round(nm),tR,pKw:ps===480?353:206},id);
  }
  for(let rpm=3200;rpm<=5200;rpm++)assert.equal(engineTorque(rpm,CAR_SPECS.r35),588);
});

test('search matches localized names, prototype codes and aliases independent of UI language', async () => {
  const {browse, order} = await garage();
  for (const lang of ['zh', 'en']) {
    setLang(lang);
    for (const [query, id] of [
      ['宝马 335i', 'e90'], ['BMW323i','e90323'], ['E90 323i M-Sport','e90323'], ['N52B25A','e90323'],
      ['G80 m3', 'm3g80'], ['NA6CE','na6'], ['NA 1.6','na6'], ['NA8', 'na8'], ['NA Spec V','na8'], ['NB1 MX5','nb1'], ['NB2 MX5','nb8'], ['NC1 MX5','nc1'], ['NC3 MX5','nc'], ['ND MX5','nd'], ['ND 2.0','nd'],
      ['X7 30d G07','x7g07'], ['B57','x7g07'],
      ['E60 535D','e60535d'], ['CL7 Euro-R','cl7'], ['mini cooper S R53','r53'], ['E46 330cd','e46330cd'],
      ['E82 135i','e82135i'], ['Golf GTI mk7','gti7'], ['高尔夫GTI','gti7'],
      ['福克斯RS','focusrs'], ['Ford Focus RS','focusrs'], ['Focus Mk3','focusrs'], ['C346','focusrs'],
      ['Golf R','golf7r'], ['Mk7 Golf R','golf7r'], ['高尔夫R','golf7r'], ['Golf7R','golf7r'], ['CJXC','golf7r'],
      ['SQ7 TDI','sq7'], ['987 Cayman S','cayman987'], ['卡曼','cayman987'],
      ['Mazda RX8','rx8'], ['RX-8 Type S','rx8'], ['SE3P','rx8'], ['13B-MSP','rx8'], ['双转子','rx8'],
      ['GT86 2012','gt86'], ['Toyota 86 GT Limited','gt86'], ['ZN6','gt86'], ['GR86 RZ','gr86'], ['ZN8','gr86'],
      ['NHW20','nhw20'], ['Prius Gen 2','nhw20'], ['二代普锐斯','nhw20'], ['普锐斯二代','nhw20'],
      ['ZVW30','liftback10'], ['Prius Gen 3','liftback10'], ['三代普锐斯','liftback10'], ['普锐斯三代','liftback10'],
      ['Toyota Aqua','hybrid12'], ['NHP10','hybrid12'], ['Toyota Prius c','hybrid12'],
      ['prius-c','hybrid12'], ['PriusC','hybrid12'], ['普锐斯 C','hybrid12'],
      ['toyota prado 2014','prado14'], ['霸道','prado14'],
      ['DC5 integra type-r','dc5'], ['EG6 sir','eg6'], ['lan evo mk3','evo3'], ['Pulsar GTIR','gtir'], ['E87 120i','e87120i'],
      ['yamaha R1','r1'], ['CF moto 450R','cf450sr'], ['春风 450SR','cf450sr'], ['ZXmoto 820RR','zx820rr'],
      ['Chaser Tourer V','tour01'], ['Toyota JZX100','tour01'], ['追逐者','tour01'],
      ['GT-R R32','r32'], ['BNR32','r32'], ['GT-R R33','sport95'], ['BNR34','r34'],
      ['GTR34','r34'], ['Vspec','r34'], ['日产 GT-R R35','r35'], ['VR38DETT','r35'], ['zze122', 'sedan05'],
      ['卡罗拉 2008', 'sedan05'], ['Corolla Ascent', 'sedan05'], ['ZRE152R', 'sedan05'],
      ['Dodge Viper VX I','vipervx'], ['蝰蛇','vipervx'], ['SRT Viper','vipervx'],
      ['458 speciale', 'f458speciale'], ['2013 Speciale', 'f458speciale'], ['EK9', 'ek9'], ['FD2R', 'fd2'],
      ['Majesta 186','majesta04'], ['UZS186','majesta04'], ['Crown Athlete','grs184'], ['GRS184','grs184'], ['184皇冠','grs184'],
      ['BMW335i','e90'], ['纯电','taycan'], ['ev','taycan'], ['F45','f45tourer']
    ]) assert.deepEqual(ids(browse({query})), [id], query);
    assert.deepEqual(ids(browse({query:'gtR'})), ['r32','sport95','r34','r35']);
    assert.deepEqual(ids(browse({query:'Skyline'})), ['r32','sport95','r34']);
    assert.deepEqual(ids(browse({query:'皇冠'})), ['grs184','majesta04']);
    assert.deepEqual(ids(browse({query:'ＢＭＷ   Ｅ９０'})), ['e90','e90323']);
    for(const query of ['I6 sedan','六缸轿车']) assert.deepEqual(ids(browse({query})), ['e90','e46325i','e46330i','e90323'],query);
    assert.deepEqual(ids(browse({query:'E90', engine:'na', drive:'rwd', body:'sedan'})), ['e90323']);
    for (const query of ['Mk7','Volkswagen Golf','高尔夫']) assert.deepEqual(ids(browse({query})), ['gti7','golf7r']);
    assert.deepEqual(ids(browse({make:'volkswagen', drive:'awd'})), ['golf7r']);
    assert.deepEqual(ids(browse({query:'WRX 6MT'})), ['wrxsti','wrx']);
    assert.deepEqual(ids(browse({query:'VAB EJ207'})), ['wrxsti']);
    assert.deepEqual(ids(browse({query:'VAG FA20'})), ['wrx']);
    assert.deepEqual(ids(browse({query:'E46'})), [
      'e46330ci','e46330cd','e46325i','e46330i','e46325it','e46330it','e46325ti','e46325tilci',
      'e46m3','e46330cicab','e46m3cab'
    ]);
    assert.deepEqual(ids(browse({query:'330Cd M Sport'})), ['e46330cd']);
    assert.deepEqual(ids(browse({query:'E46 M-Sport'})), ['e46330cd','e46330i','e46330it','e46325tilci','e46330cicab']);
    assert.deepEqual(ids(browse({query:'E46',body:'wagon'})), ['e46325it','e46330it']);
    assert.deepEqual(ids(browse({query:'E46 Compact'})), ['e46325ti','e46325tilci']);
    assert.deepEqual(ids(browse({query:'E46 330ci'})), ['e46330ci','e46330cicab']);
    assert.deepEqual(ids(browse({query:'E46 M3'})), ['e46m3','e46m3cab']);
    assert.deepEqual(ids(browse({query:'E46',body:'convertible'})), ['e46330cicab','e46m3cab']);
    assert.deepEqual(ids(browse({query:'S54B32',body:'convertible'})), ['e46m3cab']);
    assert.deepEqual(ids(browse({query:'E46 三厢'})), ['e46325i','e46330i']);
    assert.deepEqual(ids(browse({query:'NA'})), ['na6','na8']);
    for (const query of ['Miata','MX5','MX-5']) assert.deepEqual(ids(browse({query})), ['na6','na8','nb1','nb8','nc1','nc2','nc','nd']);
    assert.deepEqual(ids(browse({query:'MX5 前期'})), ['nb1','nc1']);
    assert.deepEqual(ids(browse({query:'MX5 后期'})), ['nb8','nc']);
    assert.deepEqual(ids(browse({query:'NB MX5'})), ['nb1','nb8']);
    assert.deepEqual(ids(browse({query:'NC MX5'})), ['nc1','nc2','nc']);
    for (const query of ['思域','honda civic']) assert.deepEqual(ids(browse({query})), ['eg6','ek9','fd2']);
    assert.deepEqual(ids(browse({query:'飞度'})), ['fit08','fit14','fit01','fit20']);
    assert.deepEqual(ids(browse({query:'Fit RS'})), ['fit08','fit14']);
    assert.deepEqual(ids(browse({query:'Fit 1.5L',engine:'na'})), ['fit08','fit14','fit01','fit20']);
    assert.deepEqual(ids(browse({query:'飞度 5MT'})), ['fit08','fit01']);
    assert.deepEqual(ids(browse({query:'Fit 6MT'})), ['fit14']);
    assert.deepEqual(ids(browse({query:'飞度 CVT'})), ['fit20']);
    for (const query of ['普锐斯','Prius','Toyota Prius']) assert.deepEqual(ids(browse({query})), ['nhw20','liftback10']);
    for (const query of ['混动', 'HEV', 'hybrid']) assert.deepEqual(ids(browse({query})), ['hybrid12','nhw20','liftback10']);
    assert.deepEqual(ids(browse({query:'rally'})), ids(browse({group:'rally'})));
    assert.deepEqual(ids(browse({query:'4WD'})), ids(browse({drive:'awd'})));
    assert.deepEqual(ids(browse({query:'3缸'})), ids(browse({cylinders:'3'})));
    assert.deepEqual(ids(browse({query:'  '})), order);
    assert.deepEqual(ids(browse({query:'not-a-car'})), []);
  }
});

test('the NHW20 garage rating uses system power and its own stock setup', async () => {
  const {game, peaks} = await garage();
  const {CAR_SPECS, engineTorque} = game.simulation;
  const sp = CAR_SPECS.nhw20;
  assert.deepEqual([sp.drive, sp.mass], ['fwd', 1250]);
  const {pKw, pR} = peaks(sp);
  assert.deepEqual([pKw, pR], [82, 5000]);
  for (let rpm = sp.idleRpm; rpm <= sp.redline; rpm += 10) {
    assert.ok(engineTorque(rpm, sp) * rpm * Math.PI / 30000 <= 82);
  }
  assert.notEqual(game.settings.setup.nhw20, game.settings.setup.liftback10);
});

test('stock SQ7 reaches its diesel torque and power plateaus at the rated speeds', async () => {
  const {game, peaks} = await garage();
  const {CAR_SPECS, engineTorque} = game.simulation;
  const sp = CAR_SPECS.sq7;
  assert.deepEqual(peaks(sp), {tQ:900,tR:1000,pKw:320,ps:435,pR:3750});
  assert.equal(engineTorque(3250,sp),900);
  for(let rpm=3750;rpm<=5000;rpm++){
    const kw=engineTorque(rpm,sp)*rpm*Math.PI/30000;
    assert.ok(kw>318.5 && kw<=320, 'SQ7 at '+rpm+' rpm');
  }
});

test('production road cars deliver their rated output at the crank and retain their stock driveline', async () => {
  const {game} = await garage();
  const {CAR_SPECS, engineTorque, totalGearRatio} = game.simulation;
  // Market and trim references in 车辆设计规范.md. PS is metric horsepower.
  for (const [id, kg, drive, gears, ps, peakRpm, nm, torqueRpm] of [
    ['vipervx',1556,'rwd',6,649,6200,814,5000],
    ['fit01',1000,'fwd',5,110,5800,143,4800],
    ['fit08',1050,'fwd',5,120,6600,145,4800],
    ['fit14',1070,'fwd',6,132,6600,155,4600],
    ['fit20',1090,'fwd',1,118,6600,142,4300],
    ['e90323',1510,'rwd',6,177,5800,230,3500],
    ['x7g07',2370,'awd',8,265,4000,620,2000],
    ['e60535d',1660,'rwd',6,286,4400,580,1750],
    ['cl7',1390,'fwd',6,220,8000,206,6000],
    ['r53',1140,'fwd',6,170,6000,220,4000],
    ['e46330ci',1400,'rwd',5,231,5900,300,3500],
    ['e46330cd',1540,'rwd',6,204,4000,410,1500],
    ['e46325i',1410,'rwd',5,192,6000,245,3500],
    ['e46330i',1430,'rwd',6,231,5900,300,3500],
    ['e46325it',1460,'rwd',5,192,6000,245,3500],
    ['e46330it',1500,'rwd',6,231,5900,300,3500],
    ['e46325ti',1405,'rwd',5,192,6000,245,3500],
    ['e46325tilci',1405,'rwd',6,192,6000,245,3500],
    ['e46m3',1495,'rwd',6,343,7900,365,4900],
    ['e46330cicab',1600,'rwd',6,231,5900,300,3500],
    ['e46m3cab',1580,'rwd',6,343,7900,365,4900],
    ['e82135i',1485,'rwd',6,306,5800,400,1300],
    ['nb1',1030,'rwd',6,145,6500,163,5000],
    ['nb8',1080,'rwd',6,160,7000,170,5500],
    ['nc2',1120,'rwd',6,170,7000,189,5000],
    ['nc1',1100,'rwd',6,170,6700,189,5000],
    ['nc',1120,'rwd',6,170,7000,189,5000],
    ['nd',1064,'rwd',6,184,7000,205,4000],
    ['gt86',1230,'rwd',6,200,7000,205,6400],
    ['sq7',2330,'awd',8,435,3750,900,1000],
    ['cayman987',1340,'rwd',6,299,6250,340,4400],
    ['rx8',1310,'rwd',6,250,8500,216,5500],
    ['gr86',1270,'rwd',6,235,7000,250,3700],
    ['gti7',1306,'fwd',6,220,4500,350,1500],
    ['focusrs',1524,'awd',6,350,6000,440,2000],
    ['golf7r',1431,'awd',6,300,5550,380,1800],
    ['prado14',2170,'awd',5,276,5600,380,4400],
    ['tour01',1480,'rwd',5,280,6200,378,2400],
    ['grs184',1640,'rwd',6,315,6400,377,4800],
    ['majesta04',1690,'rwd',6,280,5600,430,3400],
    ['fd2',1270,'fwd',6,225,8000,215,6100],
    ['dc5',1180,'fwd',6,220,8000,206,7000],
    ['eg6',1040,'fwd',5,170,7800,157,7300],
    ['wrxsti',1490,'awd',6,308,6400,422,4400],
    ['wrx',1540,'awd',6,300,5600,400,2000],
    ['gtir',1220,'awd',5,230,6400,284,4800],
    ['evo3',1260,'awd',5,270,6250,309,3000],
    ['e87120i',1300,'rwd',6,170,6700,210,4250],
  ]) {
    const sp = CAR_SPECS[id];
    assert.deepEqual([sp.mass, sp.drive, sp.gears.length], [kg, drive, gears], id);
    for (let gear = 2; gear <= gears; gear++) {
      assert.ok(totalGearRatio(sp, gear) < totalGearRatio(sp, gear - 1), id);
    }
    const power = rpm => engineTorque(rpm, sp) * rpm * Math.PI / (30 * 735.49875);
    assert.equal(Math.round(engineTorque(torqueRpm, sp)), nm, id);
    assert.equal(Math.round(power(peakRpm)), ps, id);
    for (let rpm = sp.idleRpm; rpm <= sp.redline; rpm += 10) {
      assert.ok(power(rpm) <= ps + .5 && engineTorque(rpm, sp) <= nm, id + ' at ' + rpm);
    }
  }
});

test('Focus RS Mk3 uses both MMT6 final drives and the sustained EcoBoost curve', async () => {
  const {game,browse,peaks} = await garage();
  const {CAR_SPECS:{focusrs:sp},totalGearRatio,engineTorque} = game.simulation;
  assert.deepEqual(ids(browse({make:'ford',body:'hatch',drive:'awd',engine:'turbo'})),['focusrs']);
  assert.deepEqual(peaks(sp),{tQ:440,tR:2000,pKw:257,ps:350,pR:6000});
  for (const rpm of [2000,3250,4500]) assert.equal(engineTorque(rpm,sp),440);
  for (const [i,ratio] of [3.231,1.952,1.321,1.029,1.129,.943].entries()) {
    assert.equal(totalGearRatio(sp,i+1),ratio*(i<4?4.063:2.955));
  }
  assert.equal(totalGearRatio(sp,-1),1.423*3.231*2.955);
});

test('RX-8 has a separate rotary filter and a six-speed Type S driveline', async () => {
  const {game, browse, peaks} = await garage();
  const sp = game.simulation.CAR_SPECS.rx8;
  assert.deepEqual(ids(browse({cylinders:'rotary', drive:'rwd', engine:'na'})), ['rx8']);
  assert.ok(!ids(browse({cylinders:'4'})).includes('rx8'));
  assert.equal(sp.rotors,2);
  assert.deepEqual(sp.gears,[3.760,2.269,1.539,1.187,1,.843]);
  assert.equal(sp.final,4.444);
  assert.equal(sp.reverseRatio,3.564*sp.final);
  const {pKw,pR} = peaks(sp);
  assert.deepEqual([pKw,pR],[184,8500]);
});

test('Japanese 86s share manual ratios but keep separate setups and engine curves', async () => {
  const {game} = await garage();
  const {CAR_SPECS:{gt86,gr86}, engineTorque, totalGearRatio} = game.simulation;
  assert.notEqual(gt86.gears,gr86.gears);
  for (const sp of [gt86,gr86]) {
    assert.equal(sp.topSpeed*3.6,180);
    assert.equal(totalGearRatio(sp,-1),3.437*4.1);
    for (const [i,ratio] of [3.626,2.188,1.541,1.213,1,.767].entries()) {
      assert.equal(totalGearRatio(sp,i+1),ratio*4.1);
    }
  }
  assert.ok(engineTorque(4000,gt86)<engineTorque(3200,gt86));
  assert.ok(engineTorque(4000,gt86)<engineTorque(5200,gt86));
  assert.equal(engineTorque(6600,gt86),205);
  assert.equal(engineTorque(3700,gr86),250);
});

test('VA gearboxes keep six fixed ratios, reverse and different centre splits', async () => {
  const {game} = await garage();
  const {CAR_SPECS, totalGearRatio, engineTorque} = game.simulation;
  for (const [car, gears, final, reverse, split] of [
    ['wrxsti',[3.636,2.375,1.761,1.346,1.062,.842],3.9,3.545,.41],
    ['wrx',[3.454,1.947,1.296,.972,.780,.666],4.11,3.636,.5],
  ]) {
    const sp = CAR_SPECS[car];
    assert.equal(sp.frontDrive, split);
    assert.equal(totalGearRatio(sp,-1), reverse * final);
    for (const [i,ratio] of gears.entries()) {
      assert.equal(totalGearRatio(sp,i+1,120,.1), ratio * final);
      assert.equal(totalGearRatio(sp,i+1,920,.99), ratio * final);
    }
  }
  for (const rpm of [2000,3500,4800]) assert.equal(engineTorque(rpm,CAR_SPECS.wrx),400);
  assert.ok(engineTorque(2400,CAR_SPECS.wrx) > engineTorque(2400,CAR_SPECS.wrxsti));
  assert.ok(engineTorque(6400,CAR_SPECS.wrxsti) > engineTorque(6400,CAR_SPECS.wrx));
});

test('Fit HOME holds peak-power rpm in D and lowers revs continuously at cruise', async () => {
  const {game} = await garage();
  const {CAR_SPECS, resetPowertrain, stepPowertrain, totalGearRatio} = game.simulation;
  const spec = CAR_SPECS.fit20, car = {spec};
  resetPowertrain(car);
  const run = (kmh, throttle) => {
    for (let i=0; i<240; i++) {
      const accel = stepPowertrain(car, {throttle,brake:0}, kmh/3.6, 1/120);
      assert.ok(Number.isFinite(accel));
      assert.equal(car.shiftT, 0);
    }
    return Math.round(car.rpmVal);
  };
  assert.equal(run(0, 0), 800);
  assert.equal(car.gear, 0);
  for (const speed of [70, 90, 110, 130]) {
    assert.equal(run(speed, 1), 6600);
    assert.equal(car.gear, 1);
  }
  const partial = run(100, .55), cruise = run(100, .2);
  assert.ok(cruise > 1500 && cruise < 2200 && partial > cruise && partial < 6600);
  assert.equal(totalGearRatio(spec, 1, 100, 1), 2.526*4.992);
  assert.equal(totalGearRatio(spec, 1, 1200, 0), .408*4.992);
  run(-10, 0);
  assert.equal(car.gear, -1);
});

test('counts reflect the result of replacing just that criterion', async () => {
  const {browse} = await garage();
  for (const criteria of [{}, {group:'race', drive:'rwd', cylinders:'6'}, {query:'toyota', body:'hatch'}, {drive:'fwd', engine:'electric'}]) {
    const {counts} = browse(criteria);
    for (const [key, options] of Object.entries({group:CAR_GROUPS, ...CAR_FACETS})) {
      for (const value of ['all', ...options]) {
        assert.equal(counts[key][value] || 0, browse({...criteria, [key]:value}).results.length, key + '/' + value);
      }
    }
  }
  assert.deepEqual(ids(browse({group:'race', make:'bmw', drive:'rwd', engine:'turbo', cylinders:'6', body:'sedan', power:'250', weight:'1500', upgrades:'stock'})), ['e90']);
});

test('live upgrades refresh filter membership without rebuilding the catalog', async () => {
  const {browse, game} = await garage();
  const original = browse({query:'gt93'}).results[0];
  assert.equal(original.weight, '1500');
  assert.deepEqual(ids(browse({upgrades:'upgraded'})), []);
  Object.assign(game.settings.upgrades.gt93, {p:3, w:2});
  game.simulation.applySpec('gt93');
  const changed = browse({upgrades:'upgraded', weight:'1200'});
  assert.deepEqual(ids(changed), ['gt93']);
  assert.ok(changed.results[0].ps > original.ps);
  assert.deepEqual(ids(browse({query:'gt93', weight:'1500'})), []);
});

test('bands include their lower bounds, sorting is stable and acceleration runs only on request', () => {
  const order = ['ek9','e90','c6z06','taycan'];
  const specs = Object.fromEntries(order.map((id, i) => [id, {
    id, mass:[1199,1200,1499,2100][i], ps:[149,150,150,600][i],
    time:[null,7,6,3][i], drive:'rwd', cyl:4,
  }]));
  const calls = [];
  const browse = createCarCatalog({order, specs, prototypes:{}, peaks:s => s, upgradeSig:() => '',
    acceleration:(s, surface) => { calls.push([s.id, surface]); return {zeroTo100:s.time} }});
  assert.deepEqual(ids(browse({power:'0', weight:'0'})), ['ek9']);
  assert.deepEqual(ids(browse({power:'150', weight:'1200'})), ['e90', 'c6z06']);
  assert.deepEqual(ids(browse({power:'600', weight:'2100'})), ['taycan']);
  assert.deepEqual(ids(browse({sort:'powerDesc'})), ['taycan','e90','c6z06','ek9']);
  assert.deepEqual(ids(browse({sort:'powerAsc'})), order);
  assert.deepEqual(ids(browse({sort:'heavy'})), [...order].reverse());
  assert.deepEqual(ids(browse({sort:'light'})), order);
  assert.deepEqual(ids(browse({sort:'ratio'})), ['taycan','e90','ek9','c6z06']);
  assert.deepEqual(calls, []);
  assert.deepEqual(ids(browse({sort:'sprint', power:'150'})), ['c6z06','e90']);
  assert.deepEqual(calls, [['e90','tarmac'],['c6z06','tarmac']]);
  assert.deepEqual(ids(browse({sort:'sprint'})), ['taycan','c6z06','e90','ek9']);
  assert.deepEqual(ids(browse()), order);
});

test('NA roadsters have separate factory differentials and restore them after upgrades', async () => {
  const {game, peaks} = await garage();
  const {CAR_SPECS, applySpec} = game.simulation;
  const {na6,na8} = CAR_SPECS;
  assert.deepEqual([peaks(na6).ps,na6.mass,na6.final], [120,940,4.3]);
  assert.deepEqual([peaks(na8).ps,na8.mass,na8.final], [130,990,4.1]);
  const stock = () => {
    assert.equal(na6.diff?.rear, undefined);
    assert.deepEqual(na8.diff.rear, {preload:0,lock:.21,coast:.10});
  };
  stock();
  for (const id of ['na6','na8']) {
    game.settings.upgrades[id].l=1;
    applySpec(id);
    assert.equal(CAR_SPECS[id].diff.rear.lock,.35);
    if(id==='na6')assert.equal(na8.diff.rear.lock,.21);
    else assert.equal(na6.diff?.rear,undefined);
    game.settings.upgrades[id].l=0;
    applySpec(id);
    stock();
  }
});
