// —— 北京配置：四环内发车，中心细化区 = 城区（数据与 061 旧硬编码同窗）——
const BEIJING_START=[5200,222];
const BEIJING_PLACES=[
  ['国贸',5215,214],['四惠桥',7280,230],['西直门',-3658,-3622],['安贞桥',915,-6498],
  ['公主坟',-7471,68],['永定门',-406,4175],['丽泽桥',-7800,4640],['八达岭',-32093,-49938],
  ['雁栖湖',23999,-53187],['妙峰山',-32575,-18750]
];
const BEIJING_DISTRICTS=[
  ['东城',1085,-2013],['西城',-3210,-263],['朝阳',3377,-1282],['海淀',-8939,-5546],
  ['丰台',-10054,5651],['石景山',-15449,334],['通州',21726,313],['顺义',22017,-26527],
  ['昌平',-14436,-34627],['门头沟',-25819,-3572],['房山',-22438,17796],['大兴',-5455,20305],
  ['怀柔',19723,-45043],['平谷',61268,-25399],['密云',37676,-51606],['延庆',-35786,-61172]
];
const BEIJING_WORLD={
  lakes:[],landmarks:BEIJING_LANDMARKS,feats:[],
  regions:[],
  areas:BEIJING_DISTRICTS.map(([n,x,z])=>({n:n+'区',x,z})),
  pois:[...BEIJING_LANDMARKS,...BEIJING_PLACES.map(([n,x,z])=>({n,x,z})),
    ...BEIJING_DISTRICTS.slice(6).map(([n,x,z])=>({n:n+'区',x,z,district:true}))]
};
CITY_API.beijing=makeCityApi({
  id:'beijing',label:'北京',world:BEIJING_WORLD,start:BEIJING_START,
  dense:(x,z)=>Math.abs(x+2100)<10000&&Math.abs(z)<9500,
  rings:BEIJING_RING_WAYS,bounds:BEIJING_BOUNDS,preview:BEIJING_PREVIEW,
  districts:BEIJING_DISTRICT_BOUNDARIES,landmarks:BEIJING_LANDMARKS,
  buildLandmarks:buildBeijingLandmarks,
  terrainCredit:['地形 · Copernicus DEM GLO-30 · © ESA/Copernicus','https://spacedata.copernicus.eu/'],
  gzip:BEIJING_MAP_GZIP,mapUrl:(window.CITY_WEB_PACKS||{})['beijing'],terrainUrl:(window.CITY_WEB_PACKS||{})['beijingTerrain'],elevGrid:BEIJING_ELEVATION_GRID,elevData:BEIJING_ELEVATION_DATA
});

