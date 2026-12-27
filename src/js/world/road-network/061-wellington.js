// ——（旧『东京全市』単城配置已退役：東京 = 全国连续世界 47 県之一，CITY_API.japan→NATIONS 接替）——
// —— 惠灵顿配置：Jervois Quay 海滨发车；中心细化区 = CBD + Te Aro 海滨 ——
// 落点必须在路面上：Civic Square 本体离海滨路 ~100m，再往东 +250m 已越过 Jervois Quay 是海港水面，
// 出生会被吸附到 Queens Wharf 的无名便道、车头朝北对着海。[160,-25] 垂距 0.1m 正落在南行主道上（点序朝南=新西兰左行顺行道）。
const WELLINGTON_START=[160,-25];
const WELLINGTON_PLACES=[
  ['市民广场',76,-302],['Courtenay街',417,578],['蒂帕帕',388,412],['火车站',324,-1108],
  ['Karori',-3229,-178],['Miramar',3181,3863],['Makara',-5209,1165],
  ['Khandallah',2312,-4003],['Island Bay',-35,5834]
];
const WELLINGTON_DISTRICTS=[ // 郊区中心作大地图参照点（末四条是 TA 市级导航目的地）
  ['Kilbirnie',1998,3449],['Hataitai',1450,2900],['Newtown',300,1500],['Brooklyn',-700,900],
  ['Kelburn',-500,-1500],['Thorndon',300,-1500],['Wadestown',300,-2100],['Ngaio',1300,-2500],
  ['Johnsonville',1900,-3000],['Tawa',3100,-8000],['Titahi Bay',3602,-19477],['Petone',8445,-6932],
  ['Wainuiomata',14457,-967],['Eastbourne',17759,511],
  ['惠灵顿市',0,-3000],['波里鲁阿',4797,-18729],['下哈特',10878,-6880],['上哈特',24201,-18741]
];
const WELLINGTON_WORLD={
  lakes:[],landmarks:WELLINGTON_LANDMARKS,feats:[],
  regions:[],
  areas:WELLINGTON_DISTRICTS.map(([n,x,z])=>({n,x,z})),
  pois:[...WELLINGTON_LANDMARKS,...WELLINGTON_PLACES.map(([n,x,z])=>({n,x,z})),
    ...WELLINGTON_DISTRICTS.slice(14).map(([n,x,z])=>({n,x,z,district:true}))]
};
CITY_API.wellington=makeCityApi({
  id:'wellington',label:'惠灵顿',world:WELLINGTON_WORLD,start:WELLINGTON_START,
  nationOverlay:{
    nation:'nz',region:'wellington',
    shops:WELLINGTON_SHOPS,
    campus:{n:'Victoria University of Wellington',x:-609,z:323,blocks:WELLINGTON_CAMPUS.map(row=>row[6]).concat(WELLINGTON_MARAE.concat(WELLINGTON_KELBURN).flatMap(m=>m.detailBlocks||m.blocks||[]))},
    // import-wellington.py 使用 EPSG:32660 的真北距。063-imagery 的负北距是
    // Web Mercator 逆算专用值（真北距减 10,000,000），不能直接拿来做 UTM 转换。
    utm:{zone:60,south:true,easting:313781.0698224985,northing:5427052.795877879},
    // LiDAR 格是海平面绝对高程（国会 8.7m✓ 码头 -4.4m✓），别再锚到 900m 粗格——粗格在城区
    // 被 Copernicus DSM（树冠+屋顶）抬高 10~20m，锚过去整座城浮起（Tinakori 路悬空假高架的根因）
    elevationOffset:0,absoluteElevation:true,
  },
  dense:(x,z)=>x>-900&&x<1300&&z>-1400&&z<800, // CBD + Te Aro 海滨
  rings:null,bounds:WELLINGTON_BOUNDS,preview:WELLINGTON_PREVIEW,
  districts:WELLINGTON_DISTRICT_BOUNDARIES,landmarks:WELLINGTON_LANDMARKS,
  buildLandmarks:buildWellingtonLandmarks,
  terrainCredit:['地形与桥面 · LINZ 惠灵顿 1m LiDAR DEM / DSM · CC-BY 4.0','https://www.linz.govt.nz/data/linz-data/linz-data-service'],
  // 卫星版（HD 构建）附加：12 m 城区细网格 + 影像金字塔（主站构建无这些常量，typeof 守卫落空）
  elevFineGrid:typeof WELLINGTON_ELEVATION_FINE_GRID!=='undefined'?WELLINGTON_ELEVATION_FINE_GRID:null,
  elevFineData:typeof WELLINGTON_ELEVATION_FINE_DATA!=='undefined'?WELLINGTON_ELEVATION_FINE_DATA:null,
  elevFineUrl:(window.CITY_WEB_PACKS||{})['wellingtonTerrainFine']||null,
  gzip:WELLINGTON_MAP_GZIP,mapUrl:(window.CITY_WEB_PACKS||{})['wellington'],terrainUrl:(window.CITY_WEB_PACKS||{})['wellingtonTerrain'],elevGrid:WELLINGTON_ELEVATION_GRID,elevData:WELLINGTON_ELEVATION_DATA
});

// Thorndon viaduct. The mapped axes are only 9–11 m apart. The game
// decks need 11 m (12.75 m after the merge) plus room for both rails.
// Apply the same local displacement to all arms at each shared node,
// fading out along the approach roads before the next junction.
function wellingtonMotorwayDecks(roads){
  // The Terrace off-ramp splits on a single deck. The sampled left lane
  // climbs a spurious 0.7 m before dropping back onto the street in 7 m.
  // Interpolate along both halves together, preserving both tie-in levels.
  const slip=roads.find(r=>r[0]===1124921993)?.[7];
  const exit=roads.find(r=>r[0]===1124921995)?.[7];
  if(slip&&exit&&slip.at(-1)===exit[3]){
    const stations=[];
    let distance=0;
    for(const p of [slip,exit])for(let i=0;i<p.length;i+=4){
      if(i)distance+=Math.hypot(p[i]-p[i-4],p[i+1]-p[i-3]);
      stations.push([p,i,distance]);
    }
    const start=slip[2],end=exit.at(-2);
    if(distance>0)for(const [p,i,d] of stations)p[i+2]=start+(end-start)*d/distance;
  }
  const north=new Set([5184892,156110106,156110102,426674670,121054828]);
  const south=new Set([5184893,156110101,156110104]);
  for(const [id,,,,,,,p] of roads){
    const sign=north.has(id)?-1:south.has(id)?1:0;
    if(!sign)continue;
    for(let i=0;i<p.length;i+=4){
      const x=p[i];
      const ramp=id===156110102?smooth((x-740)/75):1;
      const approach=(sign<0?smooth((x-256)/48):smooth((x-294)/21))*smooth((1240-x)/95);
      const shift=sign*ramp*approach*(1.65+.65*smooth((x-770)/75)-.9*smooth((x-1040)/105));
      p[i]+=shift*.8;
      p[i+1]+=shift*.6;
    }
  }
}

// Wellington Airport parking maps, ground and level 1. The bare-earth
// survey gives the same elevation to the drop-off deck and pick-up lane.
// Keep at-grade covered ways out of the terrain-cutting tunnel pipeline.
function wellingtonAirportRoads(roads){
  const overrides=new Map();
  const covered=new Set([785001570,1268560780,785001574,1081977211]);
  const upper=new Set([785001537,785001539,785001540,785001541,785001548,
    785001550,785001551,785001553,785001558,785001559,785001560,785001561,
    785001567,1047528895,1053196476,1053232439,1053464780,1096972067,
    1096997956,646187071,646189325,1268560786,1053232438,1096973480,1096972069,
    1096972070,1047528901,1096997957]);
  const deck=9.8;
  const ramp=(start,t)=>start+(deck-start)*Math.max(0,Math.min(1,t));
  for(const row of roads){
    const id=row[0],p=row[7];
    if(!covered.has(id)&&!upper.has(id))continue;
    row[3]=upper.has(id)?1:0;
    overrides.set(id,Object.freeze({site:'WLG',structure:row[3],w:row[2],lanes:row[6]}));
    if(!row[3])continue;
    for(let i=0;i<p.length;i+=4){
      const x=p[i],z=p[i+1];
      let y=deck;
      if(id===785001537||id>=785001539&&id<=785001541)
        y=ramp(4.38,(x+z-7516.2)/112);
      if(id===1047528895||id===1053196476)
        y=ramp(4.48,(z-4451.3)/40.2);
      // Start before the split so the slab clears the arrivals lane.
      if(id===1053232438||id===1096973480||id===1047528901||id===1096997957){
        const station=id===1047528901||id===1096997957?4697.9:z;
        y=station>4756.79?p[i+2]:ramp(4.44,(4756.79-station)/58.89);
      }
      if(id===1096972069||id===1096972070)
        y=ramp(4.47,(3194.9-x)/49.8);
      p[i+2]=y;
    }
  }
  return overrides;
}
