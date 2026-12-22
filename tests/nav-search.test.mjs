import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {lerp,smooth} from '../src/js/simulation/math.mjs';
import {routeTime} from '../src/js/world/road-network/route-time.mjs';
import {t, trName, nameAliases, foldSearchChars} from '../src/js/infrastructure/i18n/index.mjs';
import {createRoamNav} from '../src/js/world/road-network/roam-nav.mjs';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

function loadNavSandbox(extra={}){
  const ctx={
    window:{},
    Math,Map,Set,WeakMap,Array,Object,Number,String,Float32Array,Float64Array,Int16Array,Uint32Array,Uint8Array,DataView,TextDecoder,
    t,trName,nameAliases,foldSearchChars,RallyRuntime:{routeTime},
    game:{track:null,car:{position:{x:0,y:0,z:0}},race:null,stageDef:null},
    ROAM:{pois:[],areas:[]},
    ROAM_ROADS:[],
    cityApi:null,
    cityDistrictAt:()=>'',
    cityNearest:()=>({index:0,distance:0}),
    cityNavPath:()=>null,
    NATIONS:{},
    NATION_TRACKS:{},
    NZ_SH_REFS:new Map(),
    STAGES:[],
    ...extra,
  };
  vm.createContext(ctx);
  // 060 已是 ESM 工厂：deps 用 getter 转发 ctx 字段（与旧 vm 全局的迟到绑定同语义——测试可以
  // 事后重绑 B.ROAM_ROADS 等），导出的导航 API 挂回 ctx——runInContext 与 ctx.navXxx 调用面都不变
  const roam=createRoamNav({
    get window(){return ctx.window},
    get t(){return ctx.t},get trName(){return ctx.trName},
    get nameAliases(){return ctx.nameAliases},get foldSearchChars(){return ctx.foldSearchChars},
    get game(){return ctx.game},get ROAM(){return ctx.ROAM},get ROAM_ROADS(){return ctx.ROAM_ROADS},
    get NATIONS(){return ctx.NATIONS},get NZ_SH_REFS(){return ctx.NZ_SH_REFS},
    get cityNearest(){return ctx.cityNearest},get cityNavPath(){return ctx.cityNavPath},
    get cityDistrictAt(){return ctx.cityDistrictAt},
    get NATION_TRACKS(){return ctx.NATION_TRACKS},get cityApi(){return ctx.cityApi},
    get demo(){return ctx.demo},
    get navBuildRibbon(){return ctx.navBuildRibbon},get navRemoveRibbon(){return ctx.navRemoveRibbon},
    get nationPackRoadIndex(){return ctx.nationPackRoadIndex},
    get nationReadAddrStreet(){return ctx.nationReadAddrStreet},
  });
  Object.assign(ctx,roam);
  return ctx;
}

function loadNationPackRoadIndex(){
  const src=read('src/js/world/road-network/061-japan.js');
  const start=src.indexOf('function nationPackRoadIndex(');
  const end=src.indexOf('function nationDecodeBlocks(');
  assert.ok(start>0&&end>start,'failed to slice nationPackRoadIndex from 061-japan.js');
  const ctx={Map,Array,Math,Number,String,Uint8Array,DataView,TextDecoder,JSON,NZ_SH_REFS:new Map()};
  vm.createContext(ctx);
  vm.runInContext(src.slice(start,end),ctx,{filename:'061-japan.js'});
  return ctx;
}

test('foldSearchChars and navRoadSearchKey normalize bilingual, kanji variants, diacritics, and SH refs',()=>{
  const B=loadNavSandbox();
  assert.equal(foldSearchChars('東京都沖縄県鈴鹿横浜市渋谷区'),'东京都冲绳县铃鹿横滨市涉谷区');
  assert.equal(B.navRoadSearchKey('東京'),B.navRoadSearchKey('东京'));
  assert.equal(B.navRoadSearchKey('沖縄県'),B.navRoadSearchKey('冲绳县'));
  assert.equal(B.navRoadSearchKey('SH1'),B.navRoadSearchKey('State Highway 1'));
  assert.equal(B.navRoadSearchKey('SH 1'),B.navRoadSearchKey('State Highway 1'));
  assert.equal(B.navRoadSearchKey('Lambton St'),B.navRoadSearchKey('Lambton Street'));
  assert.equal(B.navRoadSearchKey('Whangārei'),B.navRoadSearchKey('whangarei'));
  assert.deepEqual(nameAliases('天空塔'),['天空塔','Sky Tower']);
  assert.deepEqual(nameAliases('皇居'),['皇居','Imperial Palace']);
});

test('navSearchPlaces searches landmarks, circuits, regions, cities, districts, stations, loaded and nationwide roads',()=>{
  const {nationPackRoadIndex}=loadNationPackRoadIndex();
  const samples=[
    {road:0,p:{x:100,y:0,z:0}},
    {road:0,p:{x:200,y:0,z:0}},
    {road:1,p:{x:300,y:0,z:50}},
    {road:1,p:{x:400,y:0,z:50}},
  ];
  const roads=[
    {id:1001,label:'Lambton Quay',_start:0,_end:1,scn:{},bounds:[100,0,200,0]},
    {id:1002,label:'Northern Motorway',_start:2,_end:3,scn:{},bounds:[300,50,400,50]},
  ];
  const trunk={
    names:['国道1号','東名高速道路','State Highway 1','道路'],
    places:[['大阪市',-182940,199199,2691185],['京都市',-150000,160000,1460000]],
    roads:[
      [9001,0,14,0,1,0,4,[205000,89000,0,0,205100,89000,0,0]],
      [9002,1,20,0,0,1,6,[190000,95000,0,0,190500,95000,0,0]],
      [9003,2,14,0,1,0,4,[175000,-515000,0,0,175100,-515000,0,0]],
    ],
  };
  const NW={
    key:'japan',
    resident:['tokyo'],
    cfg:{index:[
      {id:'tokyo',name:'東京都',capital:'東京',start:[204706,89241],bounds:[180000,70000,220000,110000]},
      {id:'osaka',name:'大阪府',capital:'大阪',start:[-182940,199199],bounds:[-210000,170000,-160000,220000]},
      {id:'okinawa',name:'沖縄県',capital:'那覇',start:[-1000000,1100000],bounds:[-1100000,1000000,-900000,1200000]},
    ]},
    trunk,
    packs:new Map(),
    skins:new Map([['tokyo',{stations:[['新宿',200100,87000],['新宿',200120,87010],['上野',205754,85146]]}]]),
  };
  const B=loadNavSandbox({
    nationPackRoadIndex,
    ROAM:{
      pois:[
        {n:'皇居',x:203484,z:88491,driveX:203600,driveZ:88500},
        {n:'天空塔',x:174967,z:-515914},
      ],
      areas:[{n:'朝阳区',x:3377,z:-1282}],
    },
    ROAM_ROADS:roads,
    cityApi:{districts:[['杉並区',[188000,83000,196000,91000],[],[192289,87087]]]},
    NATIONS:{japan:NW},
    NATION_TRACKS:{japan:[{id:'suzuka',name:'鈴鹿サーキット',short:'鈴鹿',start:[-100000,180000],region:'mie'}]},
  });
  B.game.track={roam:true,cityMap:true,nation:'japan',samples,roads};
  B.game.car={position:{x:0,y:0,z:0}};

  // Landmark via English translation & Chinese original
  assert.equal(B.navSearchPlaces('Imperial Palace')[0].label,'皇居');
  assert.equal(B.navSearchPlaces('皇居')[0].poiIndex,0);
  assert.equal(B.navSearchPlaces('Sky Tower')[0].label,'天空塔');
  assert.equal(B.navSearchPlaces('天空塔')[0].kind,'landmark');

  // Circuit via Simplified Chinese matching Japanese kanji
  const suzuka=B.navSearchPlaces('铃鹿');
  assert.equal(suzuka[0].kind,'circuit');
  assert.equal(suzuka[0].label,'鈴鹿サーキット');

  // Unloaded prefecture via Simplified Chinese & English
  assert.equal(B.navSearchPlaces('冲绳')[0].region,'okinawa');
  assert.equal(B.navSearchPlaces('Okinawa')[0].region,'okinawa');

  // Unloaded nationwide city from N.trunk.places
  const kyoto=B.navSearchPlaces('京都');
  assert.equal(kyoto[0].kind,'city');
  assert.equal(kyoto[0].label,'京都市');

  // District from ROAM.areas & cityApi.districts
  assert.equal(B.navSearchPlaces('Chaoyang')[0].label,'朝阳区');
  assert.equal(B.navSearchPlaces('杉並')[0].kind,'district');

  // Station deduplication (2 nearby 新宿 platforms -> 1 result)
  const shinjuku=B.navSearchPlaces('新宿');
  assert.equal(shinjuku.length,1);
  assert.equal(shinjuku[0].kind,'station');

  // Loaded road & nationwide trunk highway
  const lambton=B.navSearchPlaces('Lambton');
  assert.equal(lambton[0].kind,'road');
  assert.equal(lambton[0].index,0);
  const tomei=B.navSearchPlaces('东名高速');
  assert.equal(tomei[0].kind,'highway');
  assert.equal(tomei[0].label,'東名高速道路');
});

test('navSearchPlaces matches NZ motorways via NZ_SH_REFS',()=>{
  const samples=[{road:0,p:{x:10,y:0,z:0}},{road:0,p:{x:50,y:0,z:0}}];
  const roads=[{id:777,label:'Northern Motorway',_start:0,_end:1,scn:{},bounds:[10,0,50,0]}];
  const B=loadNavSandbox({
    ROAM_ROADS:roads,
    NZ_SH_REFS:new Map([[777,'1']]),
  });
  B.game.track={roam:true,cityMap:true,nation:'nz',samples,roads};
  const hits=B.navSearchPlaces('SH1');
  assert.equal(hits.length,1);
  assert.equal(hits[0].label,'Northern Motorway');
  assert.equal(hits[0].index,0);
});

test('NZ scenic landmarks have searchable road approaches and bounded meshes',()=>{
  const ctx=loadNavSandbox({AbortController,lerp,smooth});
  vm.runInContext(read('src/vendor/three.js')+'\nconst T=window.THREE;\n'+
    read('src/data/nz-huka.js')+'\n'+read('src/js/world/terrain/052-landform.js')+'\n'+
    read('src/js/world/170-props-kit.js')+'\n'+read('src/js/world/062-nz-landmarks.js')+
    '\nROAM.pois=NZ_EXTRA_LANDMARKS',ctx);
  ctx.game.track={roam:true,cityMap:true,roads:[],samples:[]};
  for(const [name,query] of [['城堡角灯塔','Castle Point'],['胡卡瀑布','huka fall'],['好牧羊人教堂','Tekapo Church'],['摩拉基大圆石','Moeraki Boulders']]){
    const poi=ctx.ROAM.pois.find(p=>p.n===name);
    for(const q of [query,name]){
      const [hit]=ctx.navSearchPlaces(q);
      assert.equal(ctx.ROAM.pois[hit.poiIndex],poi);
      assert.deepEqual([hit.x,hit.z],[poi.driveX,poi.driveZ]);
    }
    const parts=[];
    ctx.nzLandmarkModel(poi,(geo,color,x,y,z)=>parts.push([geo,color,ctx.xform(x,y,z)]));
    const mesh=ctx.mergeGeo(parts);
    assert(mesh.attributes.position.count>300&&mesh.attributes.position.count<18000);
    for(const attr of Object.values(mesh.attributes))assert(attr.array.every(Number.isFinite));
    mesh.computeBoundingBox();
    assert(Math.abs(mesh.boundingBox.max.y-poi.h)<2);
  }
});

test('a departure that immediately doubles back starts in the intended direction',()=>{
  const B=loadNavSandbox({ROAM_ROADS:[{}]});
  B.game.track={samples:Array.from({length:12},()=>({road:0}))};
  assert.deepEqual(Array.from(B.roamExpandPath([6,10,3])),[6,5,4,3]);
  assert.deepEqual(Array.from(B.roamExpandPath([2,7])),[2,3,4,5,6,7]);
});

test('navSetTarget forwards targetRegion to NW.navEnsure for unloaded regions',()=>{
  let ensured=null;
  const B=loadNavSandbox({
    cityNearest:()=>({index:0,distance:50000}),
    NATIONS:{
      japan:{
        navEnsure(x,z,region){ensured={x,z,region};return new Promise(()=>{})},
      },
    },
  });
  B.game.track={roam:true,cityMap:true,nation:'japan',samples:[{road:0,p:{x:0,y:0,z:0}}],roads:[]};
  B.navSetTarget(-182940,199199,'大阪府',false,-1,null,-1,'osaka');
  assert.deepEqual(ensured,{x:-182940,z:199199,region:'osaka'});
});

test('remote navigation settles on missing roads, route errors and cancellation',async()=>{
  for(const mode of ['missing','error','cancel']){
    const messages=[];
    let ready=false,calls=0;
    const nz={async navEnsure(){ready=true}};
    const B=loadNavSandbox({
      NATIONS:{nz},console:{warn(){}},
      cityNearest:x=>({index:0,distance:x&&(!ready||mode==='missing')?Infinity:0}),
      cityNavPath(){calls++;throw Error('route failed')},
    });
    B.game.track={roam:true,cityMap:true,nation:'nz'};
    B.game.race={message:s=>messages.push(s)};
    const job=B.navSetTarget(174967,-515914,'Sky Tower',false,-1);
    if(mode==='cancel')B.cancelPendingNavigation();
    await job;
    assert.equal(vm.runInContext('nav.expanding',B),null);
    assert.equal(calls,mode==='error'?1:0);
    assert.equal(messages.length,mode==='cancel'?1:2);
    if(mode!=='cancel')assert.notEqual(messages.at(-1),t('nav.loadingArea'));
  }
});

test('a rolling map handoff follows the forward lane when the route doubles back over itself',()=>{
  const B=loadNavSandbox({navRemoveRibbon(){},navBuildRibbon(){}});
  const nav=vm.runInContext('nav',B);
  const points=[];
  for(let x=0;x>=-60;x-=5)points.push({x,y:0,z:0});
  for(let x=-55;x<=200;x+=5)points.push({x,y:0,z:1.6});
  const route=points.map((_,i)=>i),cum=route.map(i=>5*i);
  const hd=route.map(i=>i<=12?-Math.PI/2:Math.PI/2);
  const roads=[{label:'SH1',w:7.4,rank:1,lanes:2,_start:0,_end:points.length-1}];
  B.ROAM_ROADS=roads;
  B.game.track={nation:'nz',samples:points.map(p=>({p,road:0})),roads,junctionBySample:new Map()};
  const car=B.game.car;
  car.speed=24;car.yaw=Math.PI/2;
  const apply=()=>B.navApplyRoute(route,{x:200,y:0,z:1.6,n:'Town'},-1,null,{points,cum,hd,turns:[],roads:[0]});
  apply();
  assert.equal(nav.ptr,24);
  car.position.x=1;B.navUpdate(.02);
  assert.equal(nav.ptr,24);
  car.speed=0;apply();
  assert.equal(nav.ptr,0);
  car.speed=24;
  for(const p of points.slice(13))p.y=6;
  apply();
  assert.equal(nav.ptr,0);
});

test('late intercity plans cannot replace a newer route or survive cancellation',async()=>{
  const finish=[];
  const nz={navPlan:()=>new Promise(resolve=>finish.push(resolve)),navEnsure:()=>assert.fail('unexpected expansion')};
  const samples=[0,10,20].map(x=>({road:0,p:{x,y:0,z:0}}));
  const roads=[{label:'Start',w:4,lanes:1,_start:0,_end:2}];
  const B=loadNavSandbox({NATIONS:{nz},ROAM_ROADS:roads,navRemoveRibbon(){},navBuildRibbon(){},
    cityNearest:x=>({index:0,distance:x>1000?Infinity:0})});
  const track=B.game.track={roam:true,cityMap:true,cityId:'nz',nation:'nz',samples,roads,junctionBySample:new Map()};
  const nav=vm.runInContext('nav',B);
  const plan=x=>({track,path:[0,2],continuation:{points:[{x:20,z:0},{x,z:0}],distance:x-20}});
  const first=B.navSetTarget(50000,0,'old',false,-1);
  const second=B.navSetTarget(60000,0,'new',false,-1);
  finish[1](plan(60000));await second;
  finish[0](plan(50000));await first;
  assert.equal(nav.goal.n,'new');
  assert.equal(nav.total,60000);
  assert.ok(nav.eta.seconds>1800);
  assert.ok(nav.hud.eta.includes('到达'));
  assert.equal(nav.mapPoints.at(-1).x,60000);
  assert.deepEqual(Array.from(nav.route),[0,1,2]);
  B.game.car.position.x=20;B.navUpdate(.02);
  assert(nav.active,'local handoff is not the destination');
  const third=B.navSetTarget(70000,0,'cancel',false,-1);
  B.navClear();finish[2](plan(70000));await third;
  assert.equal(nav.expanding,null);
  assert.equal(nav.mapPoints,null);
  assert.equal(nav.timing,null);
  assert.equal(nav.eta,null);
  assert.equal(nav.active,false);
});

test('nationPackRoadIndex scans real jp-trunk (RCPK v2) and nz-trunk (RCPK v1) packs if present',()=>{
  const {nationPackRoadIndex}=loadNationPackRoadIndex();
  const jpFile=new URL('../maps/jp-trunk.gz',import.meta.url);
  if(fs.existsSync(jpFile)){
    const buf=zlib.gunzipSync(fs.readFileSync(jpFile));
    const u=new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength);
    const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
    const metaLen=dv.getUint32(8,true);
    const meta=JSON.parse(new TextDecoder().decode(u.subarray(12,12+metaLen)));
    const tOff=dv.getUint32(u.length-8,true),n=dv.getUint32(tOff,true),table=[];
    for(let i=0;i<n;i++){
      const o=tOff+4+i*40;
      table.push({b:[dv.getInt32(o,true),dv.getInt32(o+4,true),dv.getInt32(o+8,true),dv.getInt32(o+12,true)],
        rOff:dv.getUint32(o+16,true),bOff:dv.getUint32(o+24,true)});
    }
    const pack=Object.assign({},meta,{_info:{u,table}});
    const indexed=nationPackRoadIndex(pack);
    assert.ok(indexed.length>5000,'expected >5000 unique jp trunk road names, got '+indexed.length);
    const r1=indexed.find(e=>e.label==='国道1号');
    assert.ok(r1&&r1.pts.length>=6,'expected multi-anchor 国道1号 across prefectures');
  }
});

test('fuzzy search supports typos, acronyms, subsequences, and multi-token + area queries',()=>{
  const samples=[
    {road:0,p:{x:100,y:0,z:0}},
    {road:0,p:{x:200,y:0,z:0}},
    {road:1,p:{x:300,y:0,z:50}},
    {road:1,p:{x:400,y:0,z:50}},
  ];
  const roads=[
    {id:1001,label:'Lambton Quay',_start:0,_end:1,scn:{},bounds:[100,0,200,0]},
    {id:1002,label:'Courtenay Place',_start:2,_end:3,scn:{},bounds:[300,50,400,50]},
  ];
  const NW={
    key:'nz',
    resident:['wellington'],
    cfg:{index:[
      {id:'auckland',name:'Auckland',capital:'Auckland',start:[175000,-515000],bounds:[98000,-643000,278000,-459000]},
      {id:'wellington',name:'Wellington',capital:'Wellington',start:[164000,-23000],bounds:[140000,-75000,250000,25000]},
      {id:'canterbury',name:'Canterbury',capital:'Christchurch',start:[-12000,220000],bounds:[-260000,45000,118000,401000]},
      {id:'otago',name:'Otago',capital:'Dunedin',start:[-190000,470000],bounds:[-360000,320000,-90000,580000]},
    ]},
    trunk:{
      names:['State Highway 1'],
      places:[
        ['Auckland',175000,-515000,1500000],
        ['Wellington',164000,-23000,215000],
        ['Christchurch',-12000,220000,380000],
        ['Queenstown',-320000,390000,28000],
      ],
      roads:[[9001,0,14,0,1,0,4,[175000,-515000,0,0,164000,-23000,0,0]]],
    },
    packs:new Map(),
    skins:new Map(),
  };
  const B=loadNavSandbox({
    ROAM:{pois:[{n:'天空塔',x:174967,z:-515914}]},
    ROAM_ROADS:roads,
    NATIONS:{nz:NW},
  });
  B.game.track={roam:true,cityMap:true,nation:'nz',samples,roads};
  B.game.car={position:{x:164000,y:0,z:-23000}};

  // Typo tolerance (missing letter, transposed letters, extra letter)
  assert.equal(B.navSearchPlaces('Welington')[0].label,'Wellington');
  assert.equal(B.navSearchPlaces('Lamton Quay')[0].label,'Lambton Quay');
  assert.equal(B.navSearchPlaces('Quenstown')[0].label,'Queenstown');
  assert.equal(B.navSearchPlaces('Crischurch')[0].label,'Christchurch');
  // Acronym & subsequence
  assert.equal(B.navSearchPlaces('lq')[0].label,'Lambton Quay');
  assert.equal(B.navSearchPlaces('lquay')[0].label,'Lambton Quay');
  assert.equal(B.navSearchPlaces('qtown')[0].label,'Queenstown');
  // Reverse Chinese aliases & airport codes for NZ regions/cities
  assert.equal(B.navSearchPlaces('奥克兰')[0].label,'Auckland');
  assert.equal(B.navSearchPlaces('基督城')[0].label,'Christchurch');
  assert.equal(B.navSearchPlaces('皇后镇')[0].label,'Queenstown');
  assert.equal(B.navSearchPlaces('chch')[0].label,'Christchurch');
  // Multi-token + area cross-matching
  assert.equal(B.navSearchPlaces('奥克兰 天空塔')[0].label,'天空塔');
  assert.equal(B.navSearchPlaces('Auckland Sky Tower')[0].label,'天空塔');
  assert.equal(B.navSearchPlaces('Otago Queenstown')[0].label,'Queenstown');
});

test('navParseAddressQuery parses NZ house-number formats and ignores highway refs',()=>{
  const B=loadNavSandbox();
  const p1=B.navParseAddressQuery('169 Willis St');
  assert.equal(p1.rawNum,'169');
  assert.equal(p1.num,169);
  assert.equal(p1.suf,'');
  assert.equal(p1.unit,'');
  assert.equal(p1.streetPart,'Willis St');
  assert.equal(p1.streetKey,'willisstreet');
  assert.deepEqual([...p1.streetTokens],['willis','street']);
  assert.equal(B.navParseAddressQuery('296A Dominion Rd').rawNum,'296A');
  assert.equal(B.navParseAddressQuery('1/169 Willis St Wellington').unit,'1');
  assert.equal(B.navParseAddressQuery('1/169 Willis St Wellington').num,169);
  assert.equal(B.navParseAddressQuery('Unit 2, 45 Cuba St').unit,'2');
  assert.equal(B.navParseAddressQuery('Unit 2, 45 Cuba St').num,45);
  assert.equal(B.navParseAddressQuery('Willis Street 169').num,169);
  assert.equal(B.navParseAddressQuery('Willis Street 169A').suf,'A');
  assert.equal(B.navParseAddressQuery('SH 1'),null);
  assert.equal(B.navParseAddressQuery('SH1'),null);
  assert.equal(B.navParseAddressQuery('State Highway 1'),null);
});

test('NZ nationwide real address packs (NZAD v1) decode & resolve exact house numbers across regions',async()=>{
  const idxFile=new URL('../maps/nz-addr-index.gz',import.meta.url);
  if(!fs.existsSync(idxFile))return;
  const {nationDecodeAddrPack,nationReadAddrStreet}=loadNationPackRoadIndex();
  const rawIndex=JSON.parse(zlib.gunzipSync(fs.readFileSync(idxFile)).toString('utf8'));
  const addrPacks=new Map();
  const loadPack=async rid=>{
    if(addrPacks.has(rid))return addrPacks.get(rid);
    const f=new URL(`../maps/nz-addr-${rid}.gz`,import.meta.url);
    if(!fs.existsSync(f))return null;
    const buf=zlib.gunzipSync(fs.readFileSync(f));
    const ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
    const pack=nationDecodeAddrPack(ab);
    if(pack)addrPacks.set(rid,pack);
    return pack;
  };
  const nzRegions=JSON.parse(read('tools/nz-regions.json')).prefectures;
  const NW={
    key:'nz',
    resident:['wellington'],
    cfg:{index:nzRegions.map(p=>({id:p.id,name:p.name,capital:p.capital,start:[0,0],bounds:[-1e6,-1e6,1e6,1e6]}))},
    trunk:{names:[],places:[],roads:[]},
    packs:new Map(),
    skins:new Map(),
    addrPacks,
    hasAddr:()=>true,
    loadAddrIndex:async()=>rawIndex,
    loadAddrPack:loadPack,
  };
  const B=loadNavSandbox({
    nationDecodeAddrPack,
    nationReadAddrStreet,
    NATIONS:{nz:NW},
  });
  B.game.track={roam:true,cityMap:true,nation:'nz',samples:[{road:0,p:{x:164000,y:0,z:-23000}}],roads:[]};
  B.game.car={position:{x:164000,y:0,z:-23000}}; // car in Wellington

  // 1. Exact Wellington street address
  const h1=await B.navSearchPlacesAsync('169 Willis St',8);
  assert.equal(h1[0].kind,'address');
  assert.equal(h1[0].label,'169 Willis Street');
  assert.equal(h1[0].region,'wellington');
  assert.ok(Number.isFinite(h1[0].x)&&Number.isFinite(h1[0].z));

  // 2. Cross-region Auckland address with Chinese city disambiguation while car is in Wellington
  const h2=await B.navSearchPlacesAsync('204 Quay St 奥克兰',8);
  assert.equal(h2[0].kind,'address');
  assert.equal(h2[0].label,'204 Quay Street');
  assert.equal(h2[0].region,'auckland');

  // 3. Suffix house number + reverse order ("Dominion Rd 296A")
  const h3=await B.navSearchPlacesAsync('Dominion Rd 296A',8);
  assert.equal(h3[0].kind,'address');
  assert.equal(h3[0].label,'296A Dominion Road');
  assert.equal(h3[0].region,'auckland');

  // 4. Typo in street name with house number ("169 Willlis St")
  const h4=await B.navSearchPlacesAsync('169 Willlis St',8);
  assert.equal(h4[0].kind,'address');
  assert.equal(h4[0].label,'169 Willis Street');

  // 5. Unloaded region ordinary street without house number ("Ponsonby Road Auckland")
  const h5=await B.navSearchPlacesAsync('Ponsonby Rd Auckland',8);
  assert.equal(h5[0].kind,'road');
  assert.equal(h5[0].label,'Ponsonby Road');
  assert.equal(h5[0].region,'auckland');

  // 6. Long multi-suburb street + unit/house disambiguation ("100 Colombo St 基督城" -> 101 Colombo Street, not 101/888)
  const h6=await B.navSearchPlacesAsync('100 Colombo St 基督城',8);
  assert.equal(h6[0].kind,'address');
  assert.equal(h6[0].label,'101 Colombo Street');
  assert.equal(h6[0].region,'canterbury');

  // 7. Nationwide suburb/town from addr index (even outside trunk's 20 major cities)
  const h7=await B.navSearchPlacesAsync('皇后镇',8);
  assert.equal(h7[0].label,'Queenstown');
  assert.equal(h7[0].region,'otago');
});


test('a highway number excludes other routes with the same prefix',()=>{
  const B=loadNavSandbox();
  const rank=(road,query)=>B.navMatchRoadRank(B.navRoadSearchKey(road),B.navSearchTokens(road),
    B.navRoadSearchKey(query),B.navSearchTokens(query),null);
  for(const query of ['SH1','State Highway 1']){
    assert.equal(rank('State Highway 1',query),0);
    assert.equal(rank('State Highway 16',query),9);
    assert.equal(rank('SH11',query),9);
  }
});

test('a distant route reacquisition keeps the correct deck and does not skip short branches',()=>{
  const B=loadNavSandbox();
  const nav=vm.runInContext('nav',B);
  const points=Array.from({length:500},(_,i)=>({x:i-300,y:0,z:0}));
  // A viaduct passes exactly above the car. The ground lane is offset.
  for(let i=285;i<=315;i++)points[i].y=9;
  for(let i=390;i<=410;i++)points[i]={x:(i-402)*4,y:0,z:2};
  const route=points.map((_,i)=>i);
  Object.assign(nav,{active:true,ptr:0,points,route,cum:route,hd:route.map(()=>Math.PI/2),total:499,hudT:0});
  B.game.track={nation:'nz',roam:true};
  B.game.car.speed=10;B.game.car.yaw=Math.PI/2;
  B.navUpdate(.02);
  assert.equal(nav.ptr,402);
  nav.ptr=0;B.game.car.position.y=9;
  B.navUpdate(.02);
  assert.equal(nav.ptr,300);
});

test('soak summaries count resets, skips and route departures separately',()=>{
  const {soakApi,game}=loadNavSandbox();
  game.track={samples:[]};
  soakApi.on=true;
  soakApi.cur={dest:{n:'test'},trace:[]};
  for(const kind of ['reset','skip','reset','offroute'])soakApi.log(kind);
  for(const counts of [soakApi.status(),soakApi.cur]){
    assert.equal(counts.resets,2);
    assert.equal(counts.skips,1);
    assert.equal(counts.offroute,1);
  }
});
