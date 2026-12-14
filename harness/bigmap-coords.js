// node harness/bigmap-coords.js
// 坐标传送输入（511 页脚工具行）：解析格式与经纬度↔世界坐标闭式换算的对质。
// 提取 511-bigmap.js 的 SAT_GEO/satFwd/Inv/coordQueryParse 段在裸 vm 里跑——
// 正逆算与 pyproj 的投影对质已在卫星底图侧覆盖（三城往返 <0.1mm），这里守的是
// 输入口径（HUD 整块粘贴 / 裸数歧义 / 无地理参考回退）与往返一致性不随重构漂移。
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('src/js/presentation/hud/511-bigmap.js','utf8');
const slice=src.slice(src.indexOf('const SAT_A='),src.indexOf('let sat={on:false'));
const {SAT_GEO,satUtmFwd,satAeqdFwd,satAeqdInv,satUtmInv,coordQueryParse,coordXZToLatLon,coordLatLonToWorld,coordOutOfBox}=vm.runInNewContext(
  slice+'\n({SAT_GEO,satUtmFwd,satAeqdFwd,satAeqdInv,satUtmInv,coordQueryParse,coordXZToLatLon,coordLatLonToWorld,coordOutOfBox})',
  {JAPAN_AEQ:{lat0:36.5,lon0:137.5},NZ_AEQ:{lat0:-41,lon0:173}});
const E0={},N0={}; // UTM 城市的世界原点=城市中心（与 511 coordGeo/520 HUD 同口径正算偏移）
for(const[id,g]of Object.entries(SAT_GEO))if(g&&g.zone)[E0[id],N0[id]]=satUtmFwd(g.zone,g.lon,g.lat);
const eq=(got,want,msg)=>{ // vm 跨 realm 对象原型不同，逐字段比
  const ok=got&&want&&!!got.world===!!want.world&&got.y===want.y
    &&(want.world?got.x===want.x&&got.z===want.z&&got.lat===undefined&&got.lon===undefined
                 :got.lat===want.lat&&got.lon===want.lon&&got.x===undefined&&got.z===undefined);
  if(!ok)assert.fail(msg+'：got '+JSON.stringify(got)+' want '+JSON.stringify(want));
};

// —— 解析口径 ——
// HUD 整块复制（第一行经纬度+海拔、第二行世界坐标）：x/z 显式前缀优先，两个数指同一点时走世界坐标跳过投影往返
const beijing=SAT_GEO.beijing;
eq(coordQueryParse('X：−30，Z：40',beijing),{world:true,x:-30,z:40},'中文标点');
eq(coordQueryParse('39.908700°, 116.397500° · 海拔 43.5m\nx 123456 · z -234567',beijing),{world:true,x:123456,z:-234567,y:43.5},'HUD 整块粘贴');
eq(coordQueryParse('35.687485°, 139.769492° · 海拔 4.7m',SAT_GEO.japan),{lat:35.687485,lon:139.769492,y:4.7},'按海拔选层');
eq(coordQueryParse('x 205184 z 88047 y 4.7',SAT_GEO.japan),{world:true,x:205184,z:88047,y:4.7},'桥下地面');
eq(coordQueryParse('X=12 Y=−5 Z=7',SAT_GEO.japan),{world:true,x:12,z:7,y:-5},'地下道路');
eq(coordQueryParse('X=0 Z=0 海拔：0米',SAT_GEO.japan),{world:true,x:0,z:0,y:0},'海平面');
assert.equal(coordQueryParse('X 12 Y 34',SAT_GEO.japan),null);
assert.equal(coordQueryParse('X 12 Z 34 Y bad',SAT_GEO.japan),null);
assert.equal(coordQueryParse('X 12 Z 34 Y 999999',SAT_GEO.japan),null);
// 裸两数：有地理参考、数值在地理域内 → 纬度,经度（Google Maps 复制格式）；手敲全角逗号/度符号也认
eq(coordQueryParse('35.6812, 139.7671',SAT_GEO.japan),{lat:35.6812,lon:139.7671},'裸两数当经纬度');
eq(coordQueryParse('35.6812°，139.7671°',SAT_GEO.japan),{lat:35.6812,lon:139.7671},'全角逗号/度符号');
// 裸两数超出地理域 → 世界坐标（城市世界坐标 10 万米级，不可能是经纬度）
eq(coordQueryParse('123456, -234567',beijing),{world:true,x:123456,z:-234567},'大数当世界坐标');
// 无地理参考（拉力/环道 HUD 只报世界坐标）→ 两数一律世界坐标
eq(coordQueryParse('30, 40',null),{world:true,x:30,z:40},'无地理参考回退世界坐标');
// 显式 x/z 前缀（含 = 号、紧凑空格）压过地理域判断
eq(coordQueryParse('x=30 z=40',SAT_GEO.japan),{world:true,x:30,z:40},'x/z 前缀压过域判断');
eq(coordQueryParse('x -123456 · z 234567',SAT_GEO.japan),{world:true,x:-123456,z:234567},'负世界坐标');
// 垃圾输入 → null（确认框不弹，页脚报「没认出坐标」）
assert.equal(coordQueryParse('',beijing),null);
assert.equal(coordQueryParse('在梅田站前',beijing),null);
assert.equal(coordQueryParse('x 12',beijing),null); // 只有 x 没有 z → 不该拿单个数硬凑

// —— 换算口径 ——
// 往返一致性（每张有地理参考的图）：经纬度→世界→经纬度 闭合，1e-9° 内（≈0.1mm）
for(const[id,g]of Object.entries(SAT_GEO)){
  if(!g)continue;
  const samples=g.aeqd?[[35.6812,139.7671],[-36.8485,174.7633],[-43.532,172.636]]
                      :[[g.lat,g.lon],[g.lat+.05,g.lon+.05],[g.lat-.04,g.lon-.03]];
  for(const[lat,lon]of samples){
    const{x,z}=coordLatLonToWorld(g,lon,lat,E0[id]||0,N0[id]||0);
    const[lon2,lat2]=coordXZToLatLon(g,x,z,E0[id]||0,N0[id]||0);
    assert.ok(Math.abs(lat2-lat)<1e-9&&Math.abs(lon2-lon)<1e-9,id+' 往返漂移 '+Math.abs(lat2-lat)+'° @ '+lat+','+lon);
  }
}
// 城市中心即原点：北京/惠灵顿中心正算偏移后 x/z≈0；日本/新西兰 aeqd 中心同
for(const[id,g]of Object.entries(SAT_GEO)){
  if(!g)continue;
  const{x,z}=coordLatLonToWorld(g,g.lon,g.lat,E0[id]||0,N0[id]||0);
  assert.ok(Math.abs(x)<.01&&Math.abs(z)<.01,id+' 中心原点漂移 '+x+','+z);
}
// 南半球 UTM 假偏移吃进逆算（惠灵顿 N>1e7）：nz 中心往返已在上面闭合，这里守 x/z→lat/lon 的南纬符号
{
  const g=SAT_GEO.wellington,{x,z}=coordLatLonToWorld(g,174.7762+.02,-41.2865-.02,E0.wellington,N0.wellington);
  const[lon,lat]=coordXZToLatLon(g,x,z,E0.wellington,N0.wellington);
  assert.ok(lat<-41.3&&lon>174.79,'惠灵顿东南方向反算成 '+lat+','+lon);
}
// 范围闸：东京/惠灵顿经纬度互相喂进对方全国图必须拦下；本国点放行
assert.equal(coordOutOfBox(SAT_GEO.japan,35.6812,139.7671),false);
assert.equal(coordOutOfBox(SAT_GEO.japan,-41.2865,174.7762),true,'惠灵顿坐标要被日本范围闸拦下');
assert.equal(coordOutOfBox(SAT_GEO.nz,-41.2865,174.7762),false);
assert.equal(coordOutOfBox(SAT_GEO.nz,35.6812,139.7671),true,'东京坐标要被新西兰范围闸拦下');
// 城市图无 box：范围闸交给样点 bounds（coordJump 的 !track.nation 分支），这里不该误拦
assert.equal(coordOutOfBox(SAT_GEO.beijing,35.6812,139.7671),false);

console.log('坐标传送解析与投影对质通过');
