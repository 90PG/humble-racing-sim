import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_BRAND_ORDER, CAR_BRAND_REGION, CAR_CATALOG, CAR_FACETS, CAR_FAMILIES, carFamilyId, carModelCards, CAR_GROUPS, CAR_REGION_ORDER, CAR_SORTS, CAR_VIEWS, carFilterLabel, carSections, createCarCatalog} from '../src/js/presentation/hud/car-catalog.mjs';
import {t, setLang} from '../src/js/infrastructure/i18n/index.mjs';

const ndIds = ['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r'];
const rx8Ids = ['rx8base','rx8e','rx8','rx8ms','rx8e06','rx840mt','rx840at','rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat'];
const rfIds = ['nd1rf','nd2rf','nd3rf'];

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

test('the two six-speed Swift Sports have separate cards and factory power peaks', async () => {
  const {game,browse,peaks}=await garage();
  const {CAR_SPECS}=game.simulation;
  for(const lang of ['zh','en']){
    setLang(lang);
    const swifts=browse({query:'Swift Sport'}).results;
    assert.deepEqual(carModelCards(swifts).map(card=>card.id),['zc31s','zc32s','zc33s']);
    assert.deepEqual(ids(browse({query:'Swift Sports'})),['zc31s','zc32s','zc33s']);
    assert.deepEqual(ids(browse({query:'Swift',engine:'turbo'})),['zc33s']);
    for(const [id,query,ps,pKw,pR,tQ,tR] of [
      ['zc32s','ZC32S',136,100,6900,160,4400],
      ['zc33s','K14C',140,103,5500,230,2500]
    ]){
      assert.deepEqual(ids(browse({query})),[id]);
      assert.deepEqual(peaks(CAR_SPECS[id]),{ps,pKw,pR,tQ,tR},id);
      assert.deepEqual([CAR_SPECS[id].drive,CAR_SPECS[id].gears.length],['fwd',6]);
    }
  }
  setLang('zh');
  assert.deepEqual(ids(browse({query:'速翼特'})),['zc32s','zc33s']);
});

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
    assert.equal(item.cylinders, spec.bicycle ? 'pedal' : spec.rotors === 4 ? 'rotary4' : spec.rotors ? 'rotary' : String(spec.cyl));
    for (const [field, options] of Object.entries(CAR_FACETS)) {
      assert.ok(options.includes(field === 'engine' ? engine : item[field]), id + ' ' + field);
    }
  }
  assert.equal(counts.group.all, order.length);
  // 真实品牌序：facet 跟 CAR_BRAND_ORDER；泛化 'bike' 品牌拆归真血统后不再出现
  assert.deepEqual(CAR_FACETS.make, CAR_BRAND_ORDER);
  assert.deepEqual(ids(browse({make:'suzuki'})), ['zc31s','zc32s','zc33s','city13','sv650','gsxr750','vstrom650']);
  assert.deepEqual(ids(browse({make:'honda'})), ['cl7','dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz','ef8','ef9','eg6','ek9','ek9race','ek9fl','ek9flrace','ek9rx','ep3','ep3fl','fd2','fl5','s2000','fit08','fit14','fit01','fit20','crv','monkey125','mc22']);
  assert.equal(counts.make.bike, undefined);
  assert.deepEqual(ids(browse({group:'utility'})), ['pickup15', 'van20', 'hiace200', 'containertruck', 'bus', 'fv2653', 'fp1640', 'tractor', 'campervan', 'logtruck', 'stocktruck', 'milktruck']);
  assert.deepEqual(ids(browse({group:'bicycle', query:'软尾 MTB'})), ['mtb']);
  assert.deepEqual(ids(browse({group:'bicycle', query:'硬尾 Xtrada'})), ['xtrada7']);
  assert.deepEqual(ids(browse({query:'半挂'})), ['fv2653','fp1640']);
  assert.deepEqual(ids(browse({group:'bike'})), ['monkey125','mc22','r1','mt03','sv650','gsxr750','vstrom650','cf450sr','zx820rr']);
  assert.deepEqual(ids(browse({query:'650 Adventure'})), ['vstrom650']);
  assert.deepEqual(ids(browse({engine:'hybrid'})), ['hybrid12', 'nhw20', 'liftback10']);
  assert.deepEqual(ids(browse({engine:'electric'})), ['taycan']);
  assert.deepEqual(ids(browse({body:'suv'})), ['sq7', 'x6mf96', 'prado14', 'broncoraptor', 'x7g07', 'f60jcw', 'utility16', 'crv']);
});

test('the short-wheelbase MINI Cooper S and JCW generations have distinct showroom outputs', async () => {
  const {game,browse,peaks}=await garage();
  for(const lang of ['en','zh']){
    setLang(lang);
    assert.deepEqual(ids(browse({query:'Cooper S'})),['r53','r56','f56']);
    for(const id of ['r53','r56','f56']){
      const cards=carModelCards(browse({query:id}).results);
      assert.equal(cards.length,1,id);
      assert.equal(cards[0].id,id);
      assert.deepEqual(cards[0].versions.map(row=>row.id),[id,id+'jcw']);
      for(const query of [id+' JCW',id+' John Cooper Works',id+'jcw']){
        assert.deepEqual(ids(browse({query})),[id+'jcw'],query);
      }
    }
  }
  for(const [id,ps,pKw,tQ,tR,lo,hi=lo] of [
    ['r53',170,125,220,4000,6000],
    ['r56',184,135,240,1600,5500],
    ['f56',192,141,280,1250,4700,6000],
    ['r53jcw',210,154,245,4500,6950],
    ['r56jcw',211,155,260,1850,6000],
    ['f56jcw',231,170,320,1250,5200,6000],
  ]){
    const spec=game.simulation.CAR_SPECS[id];
    const {pR,...output}=peaks(spec);
    assert.deepEqual(output,{ps,pKw,tQ,tR},id);
    assert.ok(pR>=lo&&pR<=hi,id+' power peak '+pR);
    assert.deepEqual([spec.drive,spec.gears.length],['fwd',6],id);
  }
});

test('E60 groups the 535d and M5 without conflating M5 with M54 and M57 engine codes', async () => {
  const {game,browse,peaks}=await garage();
  for(const lang of ['zh','en']){
    setLang(lang);
    const cards=carModelCards(browse({query:'E60'}).results);
    assert.equal(cards.length,1);
    assert.equal(cards[0].id,'e60m5');
    assert.deepEqual(cards[0].versions.map(row=>row.id),['e60535d','e60m5']);
    for(const query of ['M5','宝马M5','BMW M5','E60 M5','S85B50']){
      assert.deepEqual(ids(browse({query})),['e60m5'],query);
    }
    assert.deepEqual(ids(browse({query:'E60 535d'})),['e60535d']);
    assert.ok(ids(browse({query:'M57'})).includes('e60535d'));
  }
  const {e60535d,e60m5}=game.simulation.CAR_SPECS;
  assert.deepEqual(peaks(e60535d),{ps:286,pKw:210,pR:4400,tQ:580,tR:1750});
  assert.deepEqual(peaks(e60m5),{ps:507,pKw:373,pR:7750,tQ:520,tR:6100});
  assert.deepEqual([e60m5.drive,e60m5.cyl,e60m5.redline,e60m5.final],['rwd',10,8250,3.62]);
  assert.deepEqual(e60m5.gears,[3.985,2.652,1.806,1.392,1.159,1,.833]);
});

test('E9x groups the four bodies, preserves E90 selection and finds the three S65 cars', async () => {
  const {game,browse}=await garage();
  const {CAR_SPECS}=game.simulation;
  const variants=[
    ['e90323','e90','e90m3'],
    ['e91325i','e91330i','e91335i'],
    ['e92325i','e92330i','e92335i','e92335d','e92m3'],
    ['e93325i','e93330i','e93335i','e93m3']
  ];
  for(const lang of ['zh','en']){
    setLang(lang);
    const rows=browse({query:'E9x'}).results,cards=carModelCards(rows);
    assert.deepEqual(cards.map(card=>card.id),['e90','e91335i','e92m3','e93335i']);
    assert.deepEqual(cards.map(card=>card.versions.map(row=>row.id)),variants);
    for(const [i,group] of variants.entries()){
      for(const id of group)assert.equal(carModelCards(rows,id)[i].id,id);
    }
    for(const query of ['BMW M3 E9x','宝马M3 E9x','S65']){
      assert.deepEqual(ids(browse({query})),['e90m3','e92m3','e93m3'],query);
    }
    assert.deepEqual(ids(browse({query:'E91 Touring'})),variants[1]);
    assert.deepEqual(ids(browse({query:'E91 M3'})),[]);
    for(const query of ['E9x 330i LCI','E9x 330i 后期']){
      assert.deepEqual(ids(browse({query})),['e91330i','e92330i','e93330i']);
    }
    assert.deepEqual(ids(browse({query:'E92 diesel',engine:'turbo'})),['e92335d']);
    assert.deepEqual(ids(browse({query:'E93 双离合'})),['e93m3']);
    assert.deepEqual(ids(browse({query:'N53'})),variants.flat().filter(id=>/3(25|30)i$/.test(id)));
    assert.deepEqual(ids(browse({query:'E92M3'})),['e92m3']);
  }
  const {e90m3,e92m3,e93m3}=CAR_SPECS;
  for(const sp of [e90m3,e92m3,e93m3]){
    assert.deepEqual([sp.cyl,sp.maxRpm,sp.wheelbase],[8,8400,2.761]);
    assert.ok(sp.diff.rear.lock>0&&!sp.diff.front);
  }
  assert.deepEqual(e90m3.gears,[4.78,2.933,2.153,1.678,1.39,1.203,1]);
  assert.deepEqual(e93m3.gears,e90m3.gears);
  assert.deepEqual(e92m3.gears,[4.055,2.369,1.582,1.192,1,.872]);
  assert.deepEqual([e90m3.final,e92m3.final,e93m3.final],[3.154,3.846,3.154]);
  for(const field of ['setup','upgrades']){
    assert.equal(new Set(variants.flat().map(id=>game.settings[field][id])).size,15,field);
  }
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
      ['宝马 E90 335i', 'e90'], ['BMW323i','e90323'], ['E90 323i M-Sport','e90323'], ['N52B25A','e90323'],
      ['G80 m3', 'm3g80'], ['NA6CE','na6'], ['NA 1.6','na6'], ['NA8', 'na8'], ['NA Spec V','na8'], ['NB1 MX5','nb1'], ['NB2 MX5','nb8'], ['NC1 RHT','nc1rht'], ['NC2 RHT','nc2rht'], ['NC3 RHT','nc3rht'], ['ND1 1.5','nd115'], ['ND1 2.0 NZ','nd120'], ['ND2 1.5','nd215'], ['ND2 2.0L NZ','nd220'], ['ND3 1.5','nd315'], ['ND 12R','nd12r'], ['MSR 12R','nd12r'], ['ND5RE','nd315'],
      ['X7 30d G07','x7g07'], ['B57','x7g07'],
      ['E60 535D','e60535d'], ['CL7 Euro-R','cl7'], ['mini cooper S R53','r53'], ['R56 Cooper S','r56'], ['F56 Cooper S','f56'], ['E46 330cd','e46330cd'],
      ['E82 135i','e82135i'], ['Mk7 Golf 1.4 TSI','golf7tsi'], ['高尔夫 1.4T','golf7tsi'], ['Golf GTI mk7','gti7'], ['高尔夫GTI','gti7'],
      ['福克斯RS','focusrs'], ['Ford Focus RS','focusrs'], ['Focus Mk3','focusrs'], ['C346','focusrs'],
      ['Golf R','golf7r'], ['Mk7 Golf R','golf7r'], ['高尔夫R','golf7r'], ['Golf7R','golf7r'], ['CJXC','golf7r'],
      ['SQ7 TDI','sq7'], ['987 Cayman S','cayman987'], ['卡曼 2.7','cayman98727'], ['Cayman 5MT','cayman98727'],
      ['RX-8 2003 Type S','rx8'], ['RX-8 Type RS','rx8rs'], ['Mazdaspeed II','rx8ms'], ['RX-8 4AT','rx8e'],
      ['RX8 2006 Type E','rx8e06'], ['RX8 SPIRIT R 6MT','rx8spirit'], ['RX8 2012 6AT','rx8spiritat'],
      ['GT86 2012','gt86'], ['Toyota 86 GT Limited','gt86'], ['ZN6','gt86'], ['GR86 RZ','gr86'], ['ZN8','gr86'],
      ['NHW20','nhw20'], ['Prius Gen 2','nhw20'], ['二代普锐斯','nhw20'], ['普锐斯二代','nhw20'],
      ['ZVW30','liftback10'], ['Prius Gen 3','liftback10'], ['三代普锐斯','liftback10'], ['普锐斯三代','liftback10'],
      ['Toyota Aqua','hybrid12'], ['NHP10','hybrid12'], ['Toyota Prius c','hybrid12'],
      ['prius-c','hybrid12'], ['PriusC','hybrid12'], ['普锐斯 C','hybrid12'],
      ['toyota prado 2014','prado14'], ['霸道','prado14'],
      ['DC2 Type R 98spec','dc2'], ['DB8 Type-R 96spec','db8r96'], ['E-DB8 5MT 5stud','db8'],
      ['型格 三门 四孔','dc2r96'], ['DC2 前期','dc2r96'], ['DB8 后期','db8'], ['DB8 4-stud','db8r96'],
      ['DC5 integra type-r 2001 JDM','dc5'], ['DC5 type-r AU/NZ','dc5raunz'], ['ABA-DC5 Type-R','dc5fl'], ['DC5 Type-S JDM','dc5s'], ['DC5 Type-S AU/NZ','dc5saunz'], ['Civic EF8','ef8'], ['CRX SiR','ef8'], ['EF9 SiR','ef9'], ['EG6 sir','eg6'], ['lan evo mk3','evo3'], ['Pulsar GTIR','gtir'], ['E87 120i','e87120i'],
      ['yamaha R1','r1'], ['CF moto 450R','cf450sr'], ['春风 450SR','cf450sr'], ['ZXmoto 820RR','zx820rr'],
      ['Chaser Tourer V','tour01'], ['Toyota JZX100','tour01'], ['追逐者','tour01'],
      ['GT-R R32','r32'], ['BNR32','r32'], ['GT-R R33','sport95'], ['BNR34','r34'],
      ['GTR34','r34'], ['Vspec','r34'], ['日产 GT-R R35','r35'], ['GT-R 2008','r35'], ['GTR35','r35'], ['VR38DETT','r35'], ['zze122', 'sedan05'],
      ['卡罗拉 2008', 'sedan05'], ['Corolla Ascent', 'sedan05'], ['ZRE152R', 'sedan05'],
      ['Dodge Viper VX I','vipervx'], ['蝰蛇','vipervx'], ['SRT Viper','vipervx'],
      ['458 speciale', 'f458speciale'], ['2013 Speciale', 'f458speciale'], ['EK9 RX', 'ek9rx'], ['FD2R', 'fd2'],
      ['FL5', 'fl5'], ['6BA-FL5', 'fl5'], ['K20C', 'fl5'], ['FL5 Type R', 'fl5'],
      ['Majesta 186','majesta04'], ['UZS186','majesta04'], ['Crown Athlete','grs184'], ['GRS184','grs184'], ['184皇冠','grs184'],
      ['CRV','crv'], ['CR-V','crv'], ['本田CRV','crv'], ['思威','crv'], ['RM4','crv'],
      ['BMW335i M Sport','e90'], ['纯电','taycan'], ['ev','taycan'], ['F45','f45tourer']
    ]) assert.deepEqual(ids(browse({query})), [id], query);
    assert.deepEqual(ids(browse({query:'gtR'})), ['r32','sport95','r34','r35']);
    assert.deepEqual(ids(browse({query:'Skyline'})), ['r32','sport95','r34']);
    assert.deepEqual(ids(browse({query:'皇冠'})), ['grs184','majesta04']);
    for(const query of ['宝马 335i','BMW335i']){
      assert.deepEqual(ids(browse({query})),['e90','e91335i','e92335i','e93335i']);
    }
    for (const query of ['Mazda RX8','SE3P','13B-MSP','双转子','RENESIS'])
      assert.deepEqual(ids(browse({query})),rx8Ids,query);
    assert.deepEqual(ids(browse({query:'RX-8 Type S'})),['rx8','rx8s08']);
    assert.deepEqual(ids(browse({query:'RX-8 Type E'})),['rx8e','rx8e06','rx8e08']);
    assert.deepEqual(ids(browse({query:'RX-8 40周年'})),['rx840mt','rx840at']);
    assert.deepEqual(ids(browse({query:'RX-8 2012'})),['rx8spirit','rx8spiritat']);
    assert.deepEqual(ids(browse({query:'RX-8 S1'})),rx8Ids.slice(0,7));
    assert.deepEqual(ids(browse({query:'RX-8 后期'})),rx8Ids.slice(7));
    assert.deepEqual(ids(browse({query:'ＢＭＷ   Ｅ９０'})), ['e90','e90323','e90m3']);
    for(const query of ['I6 sedan','六缸轿车']) assert.deepEqual(ids(browse({query})), ['e90','e46325i','e46330i','e90323'],query);
    assert.deepEqual(ids(browse({query:'E90', engine:'na', drive:'rwd', body:'sedan'})), ['e90323','e90m3']);
    for (const query of ['Mk7','Volkswagen Golf','高尔夫']) assert.deepEqual(ids(browse({query})), ['golf7tsi','gti7','golf7r']);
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
    for (const query of ['Miata','MX5','MX-5']) assert.deepEqual(ids(browse({query})), ['na6','na8','nb1','nb8','nc1','nc2','nc','nc1rht','nc2rht','nc3rht',...ndIds,...rfIds]);
    assert.deepEqual(ids(browse({query:'MX5 前期'})), ['nb1','nc1','nc1rht','nd115','nd120','nd1rf']);
    assert.deepEqual(ids(browse({query:'MX5 后期'})), ['nb8','nc','nc3rht','nd315','nd320','nd','nd12r','nd3rf']);
    for (const query of ['ND MX5','Miata ND','马自达 ND']) assert.deepEqual(ids(browse({query})),[...ndIds,...rfIds],query);
    for (const query of ['ＮＤ ２．０','ND2.0','MX5 ND 2.0L']) assert.deepEqual(ids(browse({query})),['nd120','nd220','nd320','nd','nd12r',...rfIds],query);
    assert.deepEqual(ids(browse({query:'ND 1.5'})),['nd115','nd215','nd315']);
    for (const query of ['ND 日规','ND JDM','ND JP']) assert.deepEqual(ids(browse({query})),['nd115','nd215','nd315','nd','nd12r',...rfIds],query);
    for (const query of ['ND 新西兰','ND NZ']) assert.deepEqual(ids(browse({query})),['nd120','nd220','nd320'],query);
    assert.deepEqual(ids(browse({query:'ND Limited'})),['nd120','nd220']);
    assert.deepEqual(ids(browse({query:'ND1 2.0'})),['nd120','nd1rf']);
    assert.deepEqual(ids(browse({query:'ND2 2.0L'})),['nd220','nd2rf']);
    assert.deepEqual(ids(browse({query:'ND3 2.0'})),['nd320','nd','nd12r','nd3rf']);
    for (const query of ['ND MSR','ND Spirit Racing']) assert.deepEqual(ids(browse({query})),['nd','nd12r'],query);
    assert.deepEqual(ids(browse({query:'ND3 2.0 SP'})),['nd320']);
    assert.deepEqual(ids(browse({query:'ND5RC'})),['nd115','nd215']);
    assert.deepEqual(ids(browse({query:'ND 软顶'})),ndIds);
    for (const query of ['ND RF','ND 电动硬顶','RF RS','Retractable Fastback','ND hardtop']) assert.deepEqual(ids(browse({query})),rfIds,query);
    assert.deepEqual(ids(browse({query:'NDERC'})),['nd1rf','nd2rf']);
    assert.deepEqual(ids(browse({query:'NDERE'})),['nd','nd12r','nd3rf']);
    assert.deepEqual(ids(browse({query:'ND 英规'})),[]);
    assert.deepEqual(ids(browse({query:'MX5 改款'})),[...ndIds.slice(2),'nd2rf','nd3rf']);
    for (const query of ['987','Cayman','卡曼']) assert.deepEqual(ids(browse({query})),['cayman98727','cayman987'],query);
    assert.deepEqual(ids(browse({query:'NB MX5'})), ['nb1','nb8']);
    assert.deepEqual(ids(browse({query:'MX5 中期'})), ['nc2','nc2rht','nd215','nd220','nd2rf']);
    for (const query of ['NC MX5','NCEC']) assert.deepEqual(ids(browse({query})), ['nc1','nc2','nc','nc1rht','nc2rht','nc3rht']);
    assert.deepEqual(ids(browse({query:'EP3'})),['ep3','ep3fl']);
    assert.deepEqual(ids(browse({query:'EP3 2001'})),['ep3']);
    assert.deepEqual(ids(browse({query:'EP3 2004'})),['ep3fl']);
    for (const query of ['思域','honda civic']) assert.deepEqual(ids(browse({query})), ['ef8','ef9','eg6','ek9','ek9race','ek9fl','ek9flrace','ek9rx','ep3','ep3fl','fd2','fl5']);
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

test('EK9 keeps five independent trims on one card with two body lengths',async()=>{
  const {game,peaks,browse}=await garage();
  const order=['ek9','ek9race','ek9fl','ek9flrace','ek9rx'];
  const rows=browse({query:'EK9'}).results;
  assert.deepEqual(rows.map(row=>row.id),order);
  const cards=carModelCards(rows,'ek9rx');
  assert.equal(cards.length,1);
  assert.equal(cards[0].id,'ek9rx');
  assert.deepEqual(cards[0].versions.map(v=>v.year),[1997,1997,1998,1998,1999]);
  const cars=order.map(id=>game.simulation.CAR_SPECS[id]);
  assert.deepEqual(cars.map(sp=>sp.mass),[1070,1040,1070,1040,1070]);
  assert.deepEqual(cars.map(sp=>sp.bodyLength),[4.18,4.18,4.185,4.185,4.185]);
  for(const sp of cars){
    assert.equal(peaks(sp).ps,185);
    assert.equal(peaks(sp).tQ,160);
    assert.deepEqual(sp.gears,cars[0].gears);
  }
  assert.equal(new Set(cars.map(sp=>sp.torqueCurve)).size,5);
  assert.equal(new Set(order.map(id=>game.settings.setup[id])).size,5);
  assert.equal(new Set(order.map(id=>game.settings.upgrades[id])).size,5);
  assert.deepEqual(ids(browse({query:'EK9 轻量版'})),['ek9race','ek9flrace']);
});

test('CP9A shares the GSR powertrain and keeps searchable versions and separate garage state',async()=>{
  const {game,browse}=await garage();
  const {evo5,evo6}=game.simulation.CAR_SPECS;
  for(const lang of ['zh','en']){
    setLang(lang);
    const {results}=browse({make:'mitsubishi',group:'rally',query:'CP9A',drive:'awd'});
    assert.deepEqual(results.map(v=>v.id),['evo5','evo6']);
    const [card]=carModelCards(results,'evo6');
    assert.equal(card.id,'evo6');
    assert.deepEqual(card.versions.map(v=>[v.id,v.year,v.gearbox,v.market]),
      [['evo5',1998,'5MT','jp'],['evo6',1999,'5MT','jp']]);
    for(const [id,queries] of [
      ['evo3',['Evo III','Evo3']],
      ['evo5',['三菱 进化五代','EV05','Evo 5','Lancer Evolution V','EVO V','evo5']],
      ['evo6',['兰瑟 进化六代','Evo VI','EVO6','Evo 6','CP9A 1999']]
    ])for(const query of queries)assert.deepEqual(ids(browse({query})),[id],lang+' '+query);
  }
  for(const sp of [evo5,evo6]){
    assert.deepEqual(sp.gears,[2.785,1.950,1.407,1.031,.761]);
    assert.equal(sp.final,4.529);
    assert.ok(Math.abs(sp.reverseRatio-3.416*4.529)<1e-6);
    assert.deepEqual(sp.axleTracks,[1.510,1.505]);
    assert.equal(sp.wdF,820/1360);
    assert.equal(sp.frontDrive,.5);
  }
  assert.ok(evo6.rearTravel>evo5.rearTravel);
  assert.notEqual(evo5.torqueCurve,evo6.torqueCurve);
  assert.notEqual(evo5.diff.rear,evo6.diff.rear);
  assert.notEqual(game.settings.setup.evo5,game.settings.setup.evo6);
  assert.notEqual(game.settings.upgrades.evo5,game.settings.upgrades.evo6);
});

test('EP3 revisions share stock ratings but keep independent garage settings',async()=>{
  const {game,peaks,browse}=await garage();
  const {ep3,ep3fl}=game.simulation.CAR_SPECS;
  const revisions=browse({query:'EP3',make:'honda',body:'hatch',drive:'fwd',engine:'na'}).results;
  assert.deepEqual(revisions.map(v=>v.id),['ep3','ep3fl']);
  const [card]=carModelCards(revisions,'ep3fl');
  assert.equal(card.id,'ep3fl');
  assert.deepEqual(card.versions.map(v=>v.year),[2001,2004]);
  for(const sp of [ep3,ep3fl]){
    assert.deepEqual(peaks(sp),{tQ:202,tR:7000,pKw:158,ps:215,pR:8000});
    assert.deepEqual(sp.gears,[3.266,2.130,1.517,1.212,.972,.780]);
    assert.equal(sp.final,4.764);
    assert.equal(sp.wheelbase,2.57);
    assert.deepEqual([0,1].map(axle=>game.simulation.factoryWheel(sp,axle).size),['205/45 R17','205/45 R17']);
  }
  assert.notEqual(ep3.torqueCurve,ep3fl.torqueCurve);
  assert.notEqual(ep3.diff.front,ep3fl.diff.front);
  assert.notEqual(game.settings.setup.ep3,game.settings.setup.ep3fl);
  assert.notEqual(game.settings.upgrades.ep3,game.settings.upgrades.ep3fl);
  assert.deepEqual(ids(browse({query:'EP3 前期'})),['ep3']);
  assert.deepEqual(ids(browse({query:'EP3 后期'})),['ep3fl']);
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
  // Market and trim references in reference/blueprints/车型基准.md. PS is metric horsepower.
  for (const [id, kg, drive, gears, ps, peakRpm, nm, torqueRpm] of [
    ['vipervx',1556,'rwd',6,649,6200,814,5000],
    ['fit01',1000,'fwd',5,110,5800,143,4800],
    ['fit08',1050,'fwd',5,120,6600,145,4800],
    ['fit14',1070,'fwd',6,132,6600,155,4600],
    ['fit20',1090,'fwd',1,118,6600,142,4300],
    ['e90323',1510,'rwd',6,177,5800,230,3500],
    ['e90m3',1700,'rwd',7,420,8300,400,3900],
    ['e91325i',1565,'rwd',6,218,6100,270,2400],
    ['e91330i',1605,'rwd',6,272,6700,320,2750],
    ['e91335i',1705,'rwd',6,306,5800,400,1300],
    ['e92325i',1525,'rwd',6,218,6100,270,2400],
    ['e92330i',1540,'rwd',6,272,6700,320,2750],
    ['e92335i',1600,'rwd',6,306,5800,400,1300],
    ['e92335d',1645,'rwd',6,286,4400,580,1750],
    ['e92m3',1655,'rwd',6,420,8300,400,3900],
    ['e93325i',1760,'rwd',6,218,6100,270,2400],
    ['e93330i',1780,'rwd',6,272,6700,320,2750],
    ['e93335i',1825,'rwd',6,306,5800,400,1300],
    ['e93m3',1905,'rwd',7,420,8300,400,3900],
    ['x7g07',2370,'awd',8,265,4000,620,2000],
    ['e60535d',1660,'rwd',6,286,4400,580,1750],
    ['cl7',1390,'fwd',6,220,8000,206,6000],
    ['r53',1140,'fwd',6,170,6000,220,4000],
    ['r56',1130,'fwd',6,184,5500,240,1600],
    ['f56',1160,'fwd',6,192,6000,280,1250],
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
    ['nc1',1100,'rwd',6,170,6700,189,5000],
    ['nc2',1120,'rwd',6,170,7000,189,5000],
    ['nc',1120,'rwd',6,170,7000,189,5000],
    ['nd115',990,'rwd',6,131,7000,150,4800],
    ['nd120',1033,'rwd',6,160,6000,200,4600],
    ['nd215',990,'rwd',6,132,7000,152,4500],
    ['nd220',1058,'rwd',6,184,7000,205,4000],
    ['nd315',1010,'rwd',6,136,7000,152,4500],
    ['nd320',1064,'rwd',6,184,7000,205,4000],
    ['nd',1070,'rwd',6,184,7000,205,4000],
    ['nd12r',1050,'rwd',6,200,7200,215,4700],
    ['nd1rf',1100,'rwd',6,158,6000,200,4600],
    ['nd2rf',1100,'rwd',6,184,7000,205,4000],
    ['nd3rf',1110,'rwd',6,184,7000,205,4000],
    ['gt86',1230,'rwd',6,200,7000,205,6400],
    ['sq7',2330,'awd',8,435,3750,900,1000],
    ['cayman98727',1300,'rwd',5,248,6500,273,4600],
    ['cayman987',1340,'rwd',6,299,6250,340,4400],
    ['rx8',1310,'rwd',6,250,8500,216,5500],
    ['gr86',1270,'rwd',6,235,7000,250,3700],
    ['golf7tsi',1225,'fwd',6,122,4500,200,1400],
    ['gti7',1306,'fwd',6,220,4500,350,1500],
    ['focusrs',1524,'awd',6,350,6000,440,2000],
    ['golf7r',1431,'awd',6,300,5550,380,1800],
    ['prado14',2170,'awd',5,276,5600,380,4400],
    ['crv',1540,'awd',5,190,7000,222,4400],
    ['tour01',1480,'rwd',5,280,6200,378,2400],
    ['grs184',1640,'rwd',6,315,6400,377,4800],
    ['majesta04',1690,'rwd',6,280,5600,430,3400],
    ['ep3',1190,'fwd',6,215,8000,202,7000],
    ['ep3fl',1190,'fwd',6,215,8000,202,7000],
    ['fd2',1270,'fwd',6,225,8000,215,6100],
    ['fl5',1430,'fwd',6,330,6500,420,2600],
    ['dc2r96',1060,'fwd',5,200,8000,181,7500],
    ['db8r96',1100,'fwd',5,200,8000,181,7500],
    ['dc2',1100,'fwd',5,200,8000,186,6200],
    ['db8',1140,'fwd',5,200,8000,186,6200],
    ['dc5',1180,'fwd',6,220,8000,206,7000],
    ['dc5raunz',1190,'fwd',6,200,7400,192,6000],
    ['dc5fl',1190,'fwd',6,220,8000,206,7000],
    ['dc5is',1170,'fwd',5,160,6500,191,4000],
    ['dc5s',1200,'fwd',5,160,6500,191,4000],
    ['dc5saunz',1230,'fwd',6,209,7800,194,7000],
    ['ef8',970,'fwd',5,160,7600,152,7000],
    ['ef9',990,'fwd',5,160,7600,152,7000],
    ['eg6',1040,'fwd',5,170,7800,157,7300],
    ['gc8wrx',1270,'awd',5,280,6500,338.3,4000],
    ['gc8sti',1270,'awd',5,280,6500,353,4000],
    ['gc8r',1260,'awd',5,280,6500,353,4000],
    ['wrxsti',1490,'awd',6,308,6400,422,4400],
    ['wrx',1540,'awd',6,300,5600,400,2000],
    ['gtir',1220,'awd',5,230,6400,284,4800],
    ['evo5',1360,'awd',5,280,6500,373,3000],
    ['evo6',1360,'awd',5,280,6500,373,3000],
    ['evo3',1260,'awd',5,270,6250,309,3000],
    ['e87120i',1300,'rwd',6,170,6700,210,4250],
  ]) {
    const sp = CAR_SPECS[id];
    assert.deepEqual([sp.mass, sp.drive, sp.gears.length], [kg, drive, gears], id);
    for (let gear = 2; gear <= gears; gear++) {
      assert.ok(totalGearRatio(sp, gear) < totalGearRatio(sp, gear - 1), id);
    }
    const power = rpm => engineTorque(rpm, sp) * rpm * Math.PI / (30 * 735.49875);
    assert.equal(Math.round(engineTorque(torqueRpm, sp)), Math.round(nm), id);
    assert.equal(Math.round(power(peakRpm)), ps, id);
    for (let rpm = sp.idleRpm; rpm <= sp.redline; rpm += 10) {
      assert.ok(power(rpm) <= ps + .5 && engineTorque(rpm, sp) <= nm, id + ' at ' + rpm);
    }
  }
});

test('2022 FL5 uses the JDM K20C plateau, close-ratio manual and front LSD', async () => {
  const {game,browse,peaks}=await garage();
  const {CAR_SPECS:{fl5:sp},engineTorque,totalGearRatio}=game.simulation;
  assert.deepEqual(ids(browse({make:'honda',body:'hatch',drive:'fwd',engine:'turbo',query:'FL5'})),['fl5']);
  assert.deepEqual(peaks(sp),{tQ:420,tR:2600,pKw:243,ps:330,pR:6500});
  for(const rpm of [2600,3250,4000])assert.equal(engineTorque(rpm,sp),420);
  for(const [i,ratio] of [3.625,2.115,1.529,1.125,.911,.734].entries()){
    assert.equal(totalGearRatio(sp,i+1),ratio*3.842);
  }
  assert.equal(totalGearRatio(sp,-1),3.757*3.842);
  assert.equal(sp.topSpeed*3.6,180);
  assert.ok(sp.diff.front.lock>0&&!sp.diff.rear);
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
  assert.deepEqual(ids(browse({cylinders:'rotary', drive:'rwd', engine:'na'})), rx8Ids);
  assert.ok(!ids(browse({cylinders:'4'})).some(id=>rx8Ids.includes(id)));
  assert.equal(CAR_FAMILIES.rx8.cover,'rx8');
  assert.deepEqual(CAR_FAMILIES.rx8.versions.map(([id])=>id),rx8Ids);
  assert.equal(sp.rotors,2);
  assert.deepEqual(sp.gears,[3.760,2.269,1.539,1.187,1,.843]);
  assert.equal(sp.final,4.444);
  assert.equal(sp.reverseRatio,3.564*sp.final);
  const {pKw,pR} = peaks(sp);
  assert.deepEqual([pKw,pR],[184,8500]);
});

test('787B is a five-speed Group C prototype with a distinct four-rotor filter',async()=>{
  const {game,browse,peaks}=await garage();
  const sp=game.simulation.CAR_SPECS['787b'];
  assert.deepEqual(ids(browse({group:'race',body:'prototype',make:'mazda',cylinders:'rotary4'})),['787b']);
  for(const query of ['马自达787B','R26B','四转子','Mazda 787B','Le Mans']){
    assert.ok(ids(browse({query})).includes('787b'),query);
  }
  assert.ok(!ids(browse({cylinders:'4'})).includes('787b'));
  assert.deepEqual([sp.rotors,sp.drive,sp.gears.length,sp.mass],[4,'rwd',5,830]);
  const {ps,pR,tQ,tR}=peaks(sp);
  assert.deepEqual([ps,pR,tQ,tR],[700,9000,608,6500]);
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

test('NC and NC RHT cards each keep three RS years in order and a single match opens the correct trim', async () => {
  const {browse} = await garage();
  const ids=['nc1','nc2','nc','nc1rht','nc2rht','nc3rht'];
  const cards=(query,current)=>carModelCards(browse({query}).results,current);
  const [nc,rht]=cards('NCEC');
  assert.equal(rht.id,'nc3rht');
  assert.equal(nc.id,'nc');
  assert.deepEqual([...nc.versions,...rht.versions].map(v=>[v.id,v.badge,v.year,v.gearbox,v.market]),[
    ['nc1','NC1 RS',2005,'6MT','jp'], ['nc2','NC2 RS',2009,'6MT','jp'], ['nc','NC3 RS',2014,'6MT','jp'],
    ['nc1rht','NC1 RS RHT',2006,'6MT','jp'], ['nc2rht','NC2 RS RHT',2009,'6MT','jp'], ['nc3rht','NC3 RS RHT',2014,'6MT','jp']
  ]);
  for(const [index,id] of ids.entries()){
    const chosen=cards('NCEC',id)[index<3?0:1];
    assert.equal(chosen.id,id);
    assert.deepEqual(chosen.versions.map(v=>v.id),index<3?ids.slice(0,3):ids.slice(3));
    const series='NC'+(index%3+1);
    assert.deepEqual(cards(series,id).map(v=>v.id),[ids[index%3],ids[index%3+3]]);
    const only=cards(series+' '+(index<3?'软顶':'RHT'),'nc');
    assert.equal(only.length,1);
    assert.equal(only[0].id,id);
    assert.equal(only[0].versions,undefined);
  }
});

test('NCEC roadsters keep distinct stock settings and the taller sixth from the 2009 model', async () => {
  const {game} = await garage();
  const {CAR_SPECS, totalGearRatio} = game.simulation;
  for (const id of ['nc1','nc2','nc']) {
    const sp = CAR_SPECS[id];
    assert.equal(sp.bodyLength,id==='nc1'?3.995:4.02);
    assert.deepEqual(sp.axleTracks,[1.49,1.495]);
    assert.equal(totalGearRatio(sp,6),(id==='nc1'?.832:.787)*4.1);
    assert.equal(sp.redline,id==='nc1'?7000:7500);
  }
  assert.notEqual(CAR_SPECS.nc2.gears,CAR_SPECS.nc.gears);
  assert.notEqual(CAR_SPECS.nc2.diff.rear,CAR_SPECS.nc.diff.rear);
});

test('GC8 sedans share a card, the close-ratio Type R coupe has independent settings',async()=>{
  const {game,browse,peaks}=await garage();
  const {CAR_SPECS,engineTorque}=game.simulation;
  const variants=['gc8wrx','gc8sti'];
  for(const lang of ['zh','en']){
    setLang(lang);
    const found=browse({query:'GC8',group:'rally',drive:'awd'});
    assert.deepEqual(ids(found),[...variants,'gc8r']);
    assert.deepEqual(carModelCards(found.results).map(c=>c.id),['gc8sti','gc8r']);
    assert.deepEqual(ids(browse({query:'GC8 STI'})),['gc8sti','gc8r']);
    assert.deepEqual(ids(browse({query:'GC8',body:'sedan'})),variants);
    assert.deepEqual(ids(browse({query:'GC8',body:'coupe'})),['gc8r']);
    assert.deepEqual(ids(browse({query:'GC8G2FD'})),['gc8r']);
  }
  const {gc8r,gc8sti}=CAR_SPECS;
  assert.equal(gc8r.frontDrive,.35);
  assert.deepEqual(gc8r.gears,[3.083,2.062,1.545,1.151,.825]);
  assert.equal(gc8r.final,4.444);
  assert.equal(gc8r.reverseRatio,3.333*4.444);
  assert.ok(gc8r.diff.front.lock>0&&gc8r.diff.rear.lock>gc8sti.diff.rear.lock);
  assert.deepEqual(peaks(gc8r),peaks(gc8sti));
  for(const map of [game.settings.setup,game.settings.upgrades])assert.notEqual(map.gc8r,map.gc8sti);
  for(const [id,torque] of [['gc8wrx',338.3],['gc8sti',353]]){
    const sp=CAR_SPECS[id];
    assert.equal(engineTorque(4000,sp),torque);
    assert.deepEqual(sp.gears,[3.166,1.882,1.296,.972,.738]);
    assert.equal(sp.final,4.444);
    assert.equal(sp.frontDrive,.5);
    assert.deepEqual(peaks(sp),{ps:280,pKw:206,pR:6500,tQ:Math.round(torque),tR:4000});
  }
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

test('carSections buckets the browsable list by brand, class or region without losing cars', async () => {
  for (const lang of ['zh', 'en']) {
    setLang(lang);
    for (const region of CAR_REGION_ORDER) {
      const name = carFilterLabel('region', region, t);
      assert.ok(name && !/^cars\.|\{/.test(name), [lang, region, name].join(' '));
    }
  }
  const {browse, order} = await garage();
  // 地区表必须覆盖全部品牌，按地区分节才不会丢桶
  for (const brand of CAR_BRAND_ORDER) assert.ok(CAR_REGION_ORDER.includes(CAR_BRAND_REGION[brand]), brand);
  const {results} = browse();
  const keys = sections => sections.map(s => s.key);
  for (const view of CAR_VIEWS) {
    const sections = carSections(results, view);
    const flat = sections.flatMap(s => s.items.map(i => i.id));
    assert.deepEqual([...flat].sort(), [...order].sort(), view); // 每辆车恰在一节（不重不漏）
    for (const {key, items} of sections) {
      const at = items.map(i => results.findIndex(r => r.id === i.id));
      assert.deepEqual(at, [...at].sort((a, b) => a - b), view + ' ' + key); // 桶内保持 browse 序
      for (const item of items) { // 每辆车都落在自己的品牌/类别/地区桶里
        const own = view === 'make' ? item.make : view === 'region' ? CAR_BRAND_REGION[item.make] : item.group;
        assert.equal(own, key, view + ' ' + item.id);
      }
    }
    const table = view === 'make' ? CAR_BRAND_ORDER : view === 'region' ? CAR_REGION_ORDER : CAR_GROUPS;
    const at = keys(sections).map(key => table.indexOf(key));
    assert.ok(at.every((v, i) => v >= 0 && (i === 0 || v > at[i - 1])), view + ' 节序跟维度表');
    assert.ok(sections.every(s => s.items.length), view + ' 不出空桶');
  }
  // 组合筛选：拉力车按品牌分节只含拉力品牌（节序仍跟 CAR_BRAND_ORDER）
  const rally = browse({group: 'rally'});
  assert.deepEqual(keys(carSections(rally.results, 'make')), ['audi', 'toyota', 'nissan', 'subaru', 'mitsubishi', 'ford']);
  // 地区档位聚合品牌：日本车最多且排最前
  const regions = carSections(results, 'region');
  assert.equal(regions[0].key, 'japan');
  assert.equal(regions[0].items.length, 110);
  assert.deepEqual(keys(regions), CAR_REGION_ORDER.filter(key => regions.some(s => s.key === key)));
  // 地区档位与品牌/类别筛选可叠加
  assert.deepEqual(keys(carSections(browse({make: 'bmw'}).results, 'region')), ['germany']);
  assert.deepEqual(keys(carSections(browse({group: 'bike'}).results, 'region')), ['japan', 'china']);
});

test('each garage family has one localized card and retains every distinct trim', async () => {
  const {browse,order,game} = await garage();
  const cards = carModelCards(browse().results);
  const expanded = card => card.versions || [card];
  for (const view of CAR_VIEWS) {
    const shown = carSections(cards,view).flatMap(section=>section.items.flatMap(expanded));
    assert.deepEqual(shown.map(v=>v.id).sort(), [...order].sort(),view);
  }
  const registered = new Set();
  for (const [family,{cover,versions}] of Object.entries(CAR_FAMILIES)) {
    const group = cards.filter(card=>card.family===family);
    assert.equal(group.length,1,family);
    assert.equal(group[0].id,cover);
    assert.deepEqual(group[0].versions.map(v=>v.id),versions.map(row=>row[0]));
    for (const lang of ['zh','en']) {
      setLang(lang);
      assert.doesNotMatch(t('cars.family.'+family),/^cars\./);
      for (const [, , , ,market] of versions) if (market) assert.doesNotMatch(t('cars.market.'+market),/^cars\./);
    }
    for (const [id,badge,year,gearbox] of versions) {
      assert.equal(carFamilyId(id),family);
      assert.ok(!registered.has(id) && badge && year && gearbox,id);
      registered.add(id);
      const spec = game.simulation.CAR_SPECS[id];
      assert.equal(Number.parseInt(gearbox),spec.gears.length,id);
      assert.equal(CAR_CATALOG[id].make,CAR_CATALOG[cover].make);
      assert.equal(CAR_CATALOG[id].body,CAR_CATALOG[cover].body);
    }
  }
  assert.equal(cards.length,order.length - registered.size + Object.keys(CAR_FAMILIES).length);
  const show = query => carModelCards(browse({query}).results).map(c=>c.family||c.id);
  assert.deepEqual(show('mx5'),['na','nb','nc','ncrht','nd','ndrf']);
  assert.deepEqual(show('飞度'),['fit08','fit14','fit01','fit20']);
  assert.deepEqual(show('458'),['f458italia','f458speciale']);
  assert.deepEqual(show('Mk7'),['golf7']);
  assert.deepEqual(show('987'),['cayman']);
  assert.deepEqual(show('E90 日规'),['e90323']);
  assert.deepEqual(show('E90 欧规'),['e90']);
});

test('family covers survive switching cars, sorting and temporary filters', async () => {
  const {browse} = await garage();
  const covers = new Map([['nc','nc1'],['ncrht','nc2rht']]);
  const cards = (query,sort,current='c6z06') => carModelCards(browse({query,sort}).results,current,sort,covers);
  for (const sort of ['default','heavy','powerDesc']) {
    const list = cards('NCEC',sort);
    assert.equal(list.find(c=>c.family==='nc').id,'nc1');
    assert.equal(list.find(c=>c.family==='ncrht').id,'nc2rht');
  }
  assert.equal(cards('NC3 RHT')[0].id,'nc3rht');
  assert.equal(cards('RHT')[0].id,'nc2rht');
  assert.equal(cards('RHT','default','nc1rht')[0].id,'nc1rht');
});

test('a trim filter runs before grouping and the selected trim does not change the section or sort order', async () => {
  const {browse,game} = await garage();
  const cards = (params,current) => carModelCards(browse(params).results,current,params.sort);
  for (const current of ['e90','e90323','e90m3']) {
    assert.equal(cards({query:'E90'},current)[0].id,current);
    assert.equal(cards({query:'E90'},current)[0].group,'race');
    const [race] = cards({query:'E90',group:'race'},current);
    assert.equal(race.id,current==='e90323'?'e90':current);
    assert.equal(race.group,'race');
    assert.deepEqual(race.versions.map(v=>v.id),['e90','e90m3']);
    const [only] = cards({query:'E90',group:'street'},current);
    assert.equal(only.id,'e90323');
    assert.equal(only.group,'street');
    assert.equal(only.versions,undefined);
  }
  const [filtered] = cards({query:'ND 1.5'},'nd');
  assert.deepEqual(filtered.versions.map(v=>v.id),['nd115','nd215','nd315']);
  assert.equal(filtered.id,'nd115');
  for (const sort of ['powerAsc','powerDesc','heavy','light','ratio']) {
    const result = browse({sort}).results;
    const list = carModelCards(result,'nd215',sort);
    assert.deepEqual(list.map(v=>v.family||v.id),[...new Set(result.map(v=>carFamilyId(v.id)||v.id))]);
    const nd = list.find(c=>c.family==='nd');
    assert.equal(nd.id,'nd215');
    assert.deepEqual(nd.versions.map(v=>v.id),result.filter(i=>ndIds.includes(i.id)).map(i=>i.id));
  }
  game.settings.upgrades.nd115.p=2;
  game.simulation.applySpec('nd115');
  const [only] = cards({upgrades:'upgraded'});
  assert.equal(only.id,'nd115');
  assert.equal(only.versions,undefined);
  assert.ok(only.ps>131);
  assert.deepEqual(cards({query:'ND',upgrades:'stock'})[0].versions.map(v=>v.id),ndIds.slice(1));
});

test('B18C cards split by body, then by four-stud 96 and five-stud 98 spec.R',async()=>{
  const {game,browse,peaks}=await garage();
  const {CAR_SPECS,applySpec,wheelFace,rimDesigns}=game.simulation;
  const results=query=>browse({query}).results;
  for(const query of ['B18C','Integra 5MT Type R']){
    const cards=carModelCards(results(query));
    assert.deepEqual(cards.map(c=>c.id),['dc2','db8']);
    for(const {family,versions} of cards){
      assert.deepEqual(versions.map(v=>[v.id,v.year,v.gearbox]),[[family+'r96',1995,'5MT'],[family,1998,'5MT']]);
    }
  }
  for(const query of ['96 spec.R','Integra 4stud','B18C 1996','型格 前期 Type R 5MT']){
    assert.deepEqual(results(query).map(v=>v.id),['dc2r96','db8r96'],query);
  }
  for(const query of ['98 spec.R','Integra 5stud','B18C 1998','型格 五孔']){
    assert.deepEqual(results(query).map(v=>v.id),['dc2','db8'],query);
  }
  for(const id of ['dc2','db8']){
    const first=id+'r96',sp=CAR_SPECS[first],late=CAR_SPECS[id];
    assert.deepEqual(results(id+' Type R').map(v=>v.id),[first,id]);
    assert.deepEqual(peaks(sp),{tQ:181,tR:7500,pKw:147,ps:200,pR:8000});
    assert.deepEqual(sp.gears,[3.23,2.105,1.458,1.107,.848]);
    assert.deepEqual([sp.final,sp.reverseRatio,sp.redline,sp.topSpeed],[4.4,3*4.4,8400,50]);
    assert.ok(sp.diff.front.lock>0);
    assert.deepEqual([sp.bodyLength,sp.wheelbase,sp.axleTracks],[late.bodyLength,late.wheelbase,[1.48,1.47]]);
    assert.deepEqual([sp.tyreW,sp.tyreProfile],[[195,195],[[55,15],[55,15]]]);
    assert.deepEqual(sp.paintOptions.map(c=>c.id),['championship-white','granada-black',id==='dc2'?'milano-red':'vogue-silver']);
    const wheel=rimDesigns[wheelFace(sp,0)];
    assert.deepEqual([wheel.count,wheel.lugs,wheel.pcd,wheel.emblem],[8,4,.1143,'H']);
    for(const map of [game.settings.setup,game.settings.upgrades])assert.notEqual(map[first],map[id]);
    game.settings.upgrades[first].s=2;
    applySpec(first);
    assert.deepEqual([sp.travel,late.travel],[.115*.90,.115]);
  }
});

test('98 spec.R couples the B18C to a close-ratio 5MT in two independently tunable bodies',async()=>{
  const {game,browse,peaks}=await garage();
  const {CAR_SPECS:{dc2,db8},applySpec,rimDesigns,wheelFace}=game.simulation;
  const {results}=browse({query:'Integra 1998'});
  assert.deepEqual(results.map(v=>v.id),['dc2','db8']);
  assert.deepEqual(carModelCards(results).map(v=>v.id),['dc2','db8']);
  for(const [sp,body,length,wb] of [[dc2,'coupe',4.38,2.57],[db8,'sedan',4.525,2.62]]){
    assert.deepEqual(ids(browse({query:'B18C 98',body})),[sp.id]);
    assert.deepEqual(peaks(sp),{tQ:186,tR:6200,pKw:147,ps:200,pR:8000});
    assert.deepEqual(sp.gears,[3.23,2.105,1.458,1.034,.787]);
    assert.deepEqual([sp.final,sp.reverseRatio,sp.redline,sp.topSpeed],[4.785,3*4.785,8400,50]);
    assert.ok(sp.diff.front.lock>0);
    assert.deepEqual([sp.bodyLength,sp.wheelbase,sp.axleTracks],[length,wb,[1.48,1.485]]);
    assert.deepEqual([sp.tyreW,sp.tyreProfile],[[215,215],[[45,16],[45,16]]]);
    const wheel=rimDesigns[wheelFace(sp,0)];
    assert.deepEqual([wheel.count,wheel.lugs,wheel.emblem],[10,5,'H']);
    assert.equal(sp.paintOptions.some(p=>p.id==='milano-red'),sp===dc2);
  }
  for(const map of [game.settings.setup,game.settings.upgrades])assert.notEqual(map.dc2,map.db8);
  game.settings.upgrades.db8.s=2;
  applySpec('db8');
  assert.deepEqual([dc2.travel,db8.travel],[.115,.115*.90]);
});

test('DC5 groups three Type Rs, the original iS and both Type S specifications in either language',async()=>{
  const {browse}=await garage();
  const {results}=browse({query:'DC5'});
  assert.deepEqual(results.map(v=>v.id),['dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz']);
  for(const lang of ['zh','en']){
    setLang(lang);
    const [card]=carModelCards(results,'dc5s');
    assert.equal(card.id,'dc5s');
    assert.deepEqual(card.versions.map(v=>[v.id,v.gearbox,v.year,v.market]),[
      ['dc5','6MT',2001,'jp'],['dc5raunz','6MT',2001,'aunz'],['dc5fl','6MT',2004,'jp'],['dc5is','5MT',2001,'jp'],['dc5s','5MT',2004,'jp'],['dc5saunz','6MT',2005,'aunz']]);
    assert.deepEqual(card.versions.slice(3).map(v=>v.badge),lang==='zh'
      ?['iS 前期','Type S 日规','Type S 澳新']:['iS · Pre-facelift','Type S · JDM','Type S · AU/NZ']);
    assert.deepEqual(ids(browse({query:'LA-DC5'})),['dc5','dc5is']);
    for(const query of ['DC5 前期','DC5 pre-facelift','DC5 2001']){
      assert.deepEqual(ids(browse({query})),['dc5','dc5raunz','dc5is'],query);
    }
    for(const query of ['DC5 前期 6MT','DC5 Integra Type-R 2001','DC5 Type R 前期']){
      assert.deepEqual(ids(browse({query})),['dc5','dc5raunz'],query);
    }
    for(const query of ['dc5raunz','DC5 K20A2','DC5 Type R 澳新','DC5 TypeR NZ','DC5 Type-R AUDM','DC5 前期 新西兰']){
      assert.deepEqual(ids(browse({query})),['dc5raunz'],query);
    }
    for(const query of ['DC5 iS','dc5is','LA-DC5 5MT','DC5 前期 5MT','Integra iS','型格 iS']){
      assert.deepEqual(ids(browse({query})),['dc5is'],query);
    }
    assert.deepEqual(ids(browse({query:'型格 前期 5MT'})),['dc2r96','db8r96','dc5is']);
    assert.deepEqual(ids(browse({query:'DC5 5MT'})),['dc5is','dc5s']);
    for(const query of ['DC5 TYPE S','DC5 TYPES','Integra Type-S','型格 Type S']){
      assert.deepEqual(ids(browse({query})),['dc5s','dc5saunz'],query);
    }
    for(const query of ['dc5s','ABA-DC5 5MT','DC5 Type S 日规','DC5 TYPES 日规','DC5 Type S JDM']){
      assert.deepEqual(ids(browse({query})),['dc5s'],query);
    }
    for(const query of ['DC5 澳新','DC5 AU/NZ','Integra AUDM','DC5 NZDM','DC5 NZ','DC5 澳洲','型格 新西兰']){
      assert.deepEqual(ids(browse({query})),['dc5raunz','dc5saunz'],query);
    }
    for(const query of ['dc5saunz','DC5 Type S 6MT','K20Z1','DC5 TYPES NZ','DC5 TYPES AU']){
      assert.deepEqual(ids(browse({query})),['dc5saunz'],query);
    }
    assert.deepEqual(ids(browse({query:'ABA-DC5'})),['dc5fl','dc5s']);
    for(const query of ['DC5 后期','DC5 後期','DC5 facelift','Integra 2005']){
      assert.deepEqual(ids(browse({query})),['dc5fl','dc5s','dc5saunz'],query);
    }
    for(const query of ['DC5 facelift 6MT','Integra 2005 6MT']){
      assert.deepEqual(ids(browse({query})),['dc5fl','dc5saunz'],query);
    }
    assert.equal(carModelCards(results,'dc5saunz')[0].id,'dc5saunz');
  }
});

test('the JDM iS shares the Type S powertrain but keeps its own 15-inch wheels, suspension and setup',async()=>{
  const {game,peaks}=await garage();
  const {CAR_SPECS:{dc5is:sp,dc5s},applySpec,rimDesigns,wheelFace}=game.simulation;
  applySpec(sp.id);
  assert.deepEqual(peaks(sp),{tQ:191,tR:4000,pKw:118,ps:160,pR:6500});
  assert.deepEqual(sp.gears,[3.266,1.88,1.212,.921,.738]);
  assert.deepEqual([sp.final,sp.reverseRatio,sp.redline,sp.topSpeed],[4.388,3.583*4.388,6800,50]);
  assert.equal(sp.diff?.front,undefined);
  assert.deepEqual([sp.mass,sp.bodyLength,sp.wheelbase,sp.axleTracks],[1170,4.385,2.57,[1.485,1.485]]);
  assert.deepEqual([sp.tyreW,sp.tyreProfile],[[195,195],[[65,15],[65,15]]]);
  assert.ok(sp.maxSteer>dc5s.maxSteer && sp.suspK<dc5s.suspK && sp.brakeForce<dc5s.brakeForce);
  const cover=rimDesigns[wheelFace(sp,0)];
  assert.deepEqual([cover.count,cover.channel,cover.pcd,cover.emblem],[5,true,.1143,'H']);
  for(const key of ['gears','torqueCurve','axleTracks'])assert.notEqual(sp[key],dc5s[key],key);
  for(const map of [game.settings.setup,game.settings.upgrades])assert.notEqual(map.dc5is,map.dc5s);
  game.settings.upgrades.dc5is.s=2;
  applySpec(sp.id);
  assert.deepEqual([sp.travel,sp.rearTravel,dc5s.travel,dc5s.rearTravel],[.129*.9,.129*.9,.129,.137]);
});

test('JDM DC5 Type S retains the K20A, 5MT and open differential',async()=>{
  const {game,peaks}=await garage();
  const {CAR_SPECS:{dc5s,dc5fl},applySpec,wheelFace,rimDesigns}=game.simulation;
  applySpec('dc5s');
  assert.deepEqual(peaks(dc5s),{tQ:191,tR:4000,pKw:118,ps:160,pR:6500});
  assert.deepEqual(dc5s.gears,[3.266,1.88,1.212,.921,.738]);
  assert.deepEqual([dc5s.final,dc5s.reverseRatio,dc5s.redline],[4.388,3.583*4.388,6800]);
  assert.equal(dc5s.diff?.front,undefined);
  assert.ok(dc5fl.diff.front.lock>0);
  assert.deepEqual([dc5s.mass,dc5s.bodyLength,dc5s.wheelbase,dc5s.axleTracks],[1200,4.385,2.57,[1.485,1.485]]);
  assert.deepEqual([dc5s.tyreW,dc5s.tyreProfile],[[215,215],[[45,17],[45,17]]]);
  const rim=rimDesigns[wheelFace(dc5s,0)];
  assert.deepEqual([rim.count,!!rim.paired,rim.pcd],[5,false,.1143]);
  assert.deepEqual(dc5s.paintOptions.map(p=>p.id),['blaze-orange','jade-green','magnesium','premium-white',
    'milano-red','nighthawk-black','satin-silver','vivid-blue']);
  for(const obj of [game.settings.setup,game.settings.upgrades])assert.notEqual(obj.dc5s,obj.dc5fl);
  game.settings.upgrades.dc5s.s=2;
  applySpec('dc5s');
  assert.deepEqual([dc5s.travel,dc5s.rearTravel],[.129*.90,.137*.90]);
  assert.deepEqual([dc5fl.travel,dc5fl.rearTravel],[.117,.125]);
});

test('AU/NZ DC5 Type R combines the local K20A2 and brakes with the early Type R gearbox',async()=>{
  const {game,peaks}=await garage();
  const {CAR_SPECS:{dc5,dc5raunz:sp,dc5saunz},applySpec,engineTorque,rimDesigns,wheelFace}=game.simulation;
  applySpec(sp.id);
  assert.deepEqual(peaks(sp),{tQ:192,tR:6000,pKw:147,ps:200,pR:7400});
  assert.ok(engineTorque(6000,sp)>engineTorque(5750,sp));
  assert.deepEqual([sp.redline,sp.maxRpm,sp.speedLimiter],[7900,8200,false]);
  assert.deepEqual([sp.mass,sp.wheelbase,sp.bodyLength,sp.axleTracks],[1190,2.57,4.385,[1.485,1.485]]);
  assert.deepEqual(sp.gears,dc5.gears);
  assert.notDeepEqual(sp.gears.slice(3),dc5saunz.gears.slice(3));
  assert.deepEqual([sp.final,sp.reverseRatio],[4.764,3.583*4.764]);
  assert.ok(sp.diff.front.lock>0);
  assert.equal(dc5saunz.diff?.front,undefined);
  assert.deepEqual([sp.tyreW,sp.tyreProfile,sp.wheels.front.rimWidthIn],[[205,205],[[55,16],[55,16]],6.5]);
  const face=rimDesigns[wheelFace(sp,0)];
  assert.deepEqual([face.count,!!face.paired,face.lugs,face.pcd,face.emblem],[5,false,5,.1143,'H']);
  const {front,rear}=sp.brakes;
  assert.deepEqual([front.diameter,front.thickness,front.pistons,front.bores,front.brand],[300,25,1,[54],null]);
  assert.deepEqual([rear.diameter,rear.thickness,rear.surface],[260,9,'solid']);
  for(const other of [dc5,dc5saunz]){
    for(const key of ['gears','torqueCurve','axleTracks'])assert.notEqual(sp[key],other[key],key);
    for(const obj of [game.settings.setup,game.settings.upgrades])assert.notEqual(obj[sp.id],obj[other.id]);
  }
  game.settings.upgrades[sp.id].s=2;
  applySpec(sp.id);
  assert.deepEqual([sp.travel,dc5.travel,dc5saunz.travel],[.121*.9,.117,.123]);
});

test('AU/NZ DC5 Type S has local K20Z1 peaks, wider upper gears and independent upgrades',async()=>{
  const {game,peaks}=await garage();
  const {CAR_SPECS:{dc5s,dc5saunz:sp,dc5fl},applySpec,engineTorque,wheelFace,rimDesigns}=game.simulation;
  applySpec(sp.id);
  assert.deepEqual(peaks(sp),{tQ:194,tR:7000,pKw:154,ps:209,pR:7800});
  assert.deepEqual([sp.mass,sp.wheelbase,sp.bodyLength,sp.axleTracks],[1230,2.57,4.385,[1.485,1.485]]);
  assert.deepEqual(sp.gears,[3.266,2.13,1.517,1.147,.921,.738]);
  assert.deepEqual([sp.final,sp.reverseRatio,sp.redline],[4.764,3.583*4.764,8100]);
  assert.equal(sp.diff?.front,undefined);
  assert.equal(sp.speedLimiter,false);
  assert.equal(dc5s.topSpeed,180/3.6);
  assert.ok(engineTorque(6000,sp)>engineTorque(5750,sp));
  assert.deepEqual([sp.tyreW,sp.tyreProfile],[[215,215],[[45,17],[45,17]]]);
  const face=rimDesigns[wheelFace(sp,0)];
  assert.deepEqual([face.count,face.lugs,face.emblem],[5,5,'H']);
  for(const obj of [game.settings.setup,game.settings.upgrades]){
    assert.notEqual(obj.dc5saunz,obj.dc5s);
    assert.notEqual(obj.dc5saunz,obj.dc5fl);
  }
  game.settings.upgrades.dc5saunz.s=2;
  applySpec(sp.id);
  assert.deepEqual([sp.travel,sp.rearTravel],[.123*.9,.131*.9]);
  assert.deepEqual([dc5s.travel,dc5fl.travel],[.129,.117]);
});

for(const [id,rpm,second] of [['dc5raunz',7900,2.13],['dc5is',6700,1.88],['dc5s',6700,1.88],['dc5saunz',8100,2.13]])test(id+' drops below the launch revs after the first-to-second shift',async()=>{
  const {game}=await garage();
  const {CAR_SPECS,resetPowertrain,stepPowertrain,totalGearRatio}=game.simulation;
  const spec=CAR_SPECS[id],car={spec};
  resetPowertrain(car);
  car.manualTransmission=true;
  const speed=rpm*Math.PI*spec.wheelR/(30*totalGearRatio(spec,1));
  const run=()=>{
    for(let i=0;i<240;i++)stepPowertrain(car,{throttle:1,brake:0},speed,1/240);
    return [car.gear,Math.round(car.rpmVal)];
  };
  assert.deepEqual(run(),[1,rpm]);
  car.shiftRequest=1;
  assert.deepEqual(run(),[2,Math.round(rpm*second/3.266)]);
});

test('JDM DC5 Type R versions share the stock K20A, with independent equipment and settings',async()=>{
  const {browse,game,peaks}=await garage();
  const {CAR_SPECS:{dc5,dc5fl},applySpec,wheelFace,rimDesigns}=game.simulation;
  assert.deepEqual(ids(browse({query:'DC5 Integra Type-R'})),['dc5','dc5raunz','dc5fl']);
  const {results}=browse({query:'DC5 Integra Type-R JDM'});
  assert.deepEqual(results.map(v=>v.id),['dc5','dc5fl']);
  for(const [query,id] of [['LA-DC5 Type R','dc5'],['DC5 前期 6MT 日规','dc5'],['DC5 Type R 后期','dc5fl'],
    ['DC5 facelift Type-R 6MT','dc5fl'],['DC5 Type-R 後期','dc5fl'],['Integra Type-R 2005 6MT','dc5fl']]){
    assert.deepEqual(ids(browse({query})),[id],query);
  }
  for(const [lang,labels] of [['zh',['Type R 前期','Type R 后期']],['en',['Type R · Pre-facelift','Type R · Facelift']]]){
    setLang(lang);
    const [card]=carModelCards(results,'dc5fl');
    assert.equal(card.id,'dc5fl');
    assert.deepEqual(card.versions.map(v=>v.badge),labels);
    assert.deepEqual(card.versions.map(v=>v.year),[2001,2004]);
  }
  assert.deepEqual(peaks(dc5fl),{tQ:206,tR:7000,pKw:162,ps:220,pR:8000});
  assert.deepEqual(dc5fl.gears,[3.266,2.13,1.517,1.212,.972,.78]);
  assert.equal(dc5fl.final,4.764);
  assert.equal(dc5fl.reverseRatio,3.583*4.764);
  for(const key of ['gears','torqueCurve','diff']){
    assert.deepEqual(dc5[key],dc5fl[key]);
    assert.notEqual(dc5[key],dc5fl[key]);
  }
  const stock=sp=>rimDesigns[wheelFace(sp,0)];
  const colours=['championship-white','milano-red','nighthawk-black','satin-silver'];
  for(const [sp,blue,kg] of [[dc5,'arctic-blue',1180],[dc5fl,'vivid-blue',1190]]){
    assert.deepEqual([sp.mass,sp.bodyLength,sp.wheelbase,sp.axleTracks],[kg,4.385,2.57,[1.49,1.49]]);
    assert.deepEqual([sp.tyreW,sp.tyreProfile,sp.redline],[[215,215],[[45,17],[45,17]],8400]);
    assert.deepEqual([stock(sp).count,stock(sp).paired,stock(sp).pcd],[5,true,.1143]);
    assert.deepEqual(sp.paintOptions.map(p=>p.id),[...colours,blue]);
    const curve=new Map(sp.torqueCurve);
    assert.deepEqual([2000,4000,6000,7000,8400].map(rpm=>curve.get(rpm)),[175,185,200,206,178]);
  }
  for(const obj of [game.settings.setup,game.settings.upgrades])assert.notEqual(obj.dc5,obj.dc5fl);
  game.settings.upgrades.dc5fl.s=2;
  applySpec('dc5fl');
  assert.deepEqual([dc5fl.travel,dc5fl.rearTravel],[.117*.90,.125*.90]);
  assert.equal(dc5.travel,.117);
  game.settings.upgrades.dc5fl.s=0;
  applySpec('dc5fl');
  assert.deepEqual([dc5fl.travel,dc5fl.rearTravel],[.117,.125]);
});

test('ND engines and 987.1 gearboxes keep independent setups and factory differentials', async () => {
  const {game,peaks} = await garage();
  const {CAR_SPECS,applySpec,totalGearRatio} = game.simulation;
  const variants = [...ndIds,...rfIds,'cayman98727','cayman987'];
  for (const dict of [game.settings.setup,game.settings.upgrades,CAR_SPECS]) {
    assert.equal(new Set(variants.map(id=>dict[id])).size, variants.length);
  }
  assert.deepEqual(ndIds.map(id=>CAR_SPECS[id].redline),[7500,6800,7500,7500,7500,7500,7500,7500]);
  assert.deepEqual(ndIds.map(id=>Math.round(CAR_SPECS[id].topSpeed*3.6)),[180,214,180,219,180,219,180,180]);
  assert.deepEqual(ndIds.map(id=>CAR_SPECS[id].rideLift*1000),[5,0,5,0,5,0,15,15]);
  assert.deepEqual(CAR_FAMILIES.nd.versions.map(([, ,year,,market])=>[year,market]),
    [[2015,'jp'],[2016,'nz'],[2019,'jp'],[2021,'nz'],[2024,'jp'],[2026,'nz'],[2025,'jp'],[2025,'jp']]);
  assert.equal(CAR_SPECS.nd.caliperColor,0xba2429);
  assert.deepEqual(ndIds.map(id=>peaks(CAR_SPECS[id]).pR),[7000,6000,7000,7000,7000,7000,7000,7200]);
  assert.deepEqual(CAR_FAMILIES.ndrf.versions.map(([id,,year,box,market])=>[id,year,box,market]),
    [['nd1rf',2016,'6MT','jp'],['nd2rf',2018,'6MT','jp'],['nd3rf',2024,'6MT','jp']]);
  assert.deepEqual(rfIds.map(id=>CAR_SPECS[id].redline),[6800,7500,7500]);
  assert.deepEqual(rfIds.map(id=>Math.round(CAR_SPECS[id].topSpeed*3.6)),[180,180,180]);
  for (const id of [...ndIds,...rfIds]) {
    const sp = CAR_SPECS[id];
    assert.equal(sp.final,2.866);
    assert.equal(totalGearRatio(sp,-1),4.696*sp.final);
    assert.deepEqual(sp.gears,[5.087,2.991,2.035,1.594,1.286,1]);
  }
  const base = CAR_SPECS.cayman98727;
  assert.deepEqual(base.gears,[3.5,2.12,1.43,1.09,.84]);
  assert.equal(totalGearRatio(base,-1),3.44*3.75);
  assert.equal(base.final,3.75);
  assert.deepEqual(peaks(base),{tQ:273,tR:4600,pKw:183,ps:248,pR:6500});
  for (const id of ['nd115','nd215','nd315','cayman98727']) {
    const sp = CAR_SPECS[id];
    assert.equal(sp.diff?.rear,undefined);
    game.settings.upgrades[id].l=1;
    applySpec(id);
    assert.equal(sp.diff.rear.lock,.35);
    game.settings.upgrades[id].l=0;
    applySpec(id);
    assert.equal(sp.diff?.rear,undefined);
  }
  for (const id of ['nd120','nd220','nd320','nd','nd12r',...rfIds]) {
    const {lock,coast} = CAR_SPECS[id].diff.rear;
    if (id==='nd'||id==='nd12r'||id==='nd320'||id==='nd3rf') assert.ok(coast>lock);
    else assert.equal(lock,coast);
  }
});
