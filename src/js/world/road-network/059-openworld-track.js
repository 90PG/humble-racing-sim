// ========== 自由漫游：多路网络共用工具 ==========
// 假东京的程序化路网（TOKYO_ROADS / makeRoamTrack / 纵剖面与桥面配平）已由真实 OSM 数据的
// 北京/东京全市替代（061-city / tools/import-tokyo.py）。留下的这组函数是城市地图与流式
// 布景共用的路网口径：ROAM_ROADS 现在装的是 061 makeCityTrack 组装的真实路网。
let ROAM_ROADS=null; // loadStage 置空，进城市赛段时由 makeCityTrack 换成真实路网
function roamRoadById(id){for(const r of ROAM_ROADS)if(r.id===id)return r;return null}
// 同路的“下一样点”（闭环回绕；跨路返回 -1：画路面 / 接地三角形时绝不把两条路缝成一段）
function nextInRoad(i,track=game.track){
  const s=track.samples[i],r=(track.roads||ROAM_ROADS)[s.road];if(!r)return -1;
  const j=i+1;return j<=r._end?j:(r.loop?r._start:-1);
}
function cityOuterHalfWidth(s,side=0){return (s.w||game.track.width)*.5+(s.section?.inner===side?s.section.shoulder:(side<0?s.leftVerge:side>0?s.rightVerge:null)??s.verge??CITY_SHOULDER_WIDTH)}
// Preserve the crossfall as a shoulder narrows to a seam at a fork.
function cityShoulderDrop(width){return CITY_SHOULDER_DROP*Math.max(0,Math.min(1,width/CITY_SHOULDER_WIDTH))}
function sampleW(i){const s=game.track.samples[i];return s&&s.w||game.track.width}
function roadHalfW(i){return sampleW(i)*.5}
// 每块的场景补丁：以块首样点所属路为准（城市路网 scn 为空对象，等价于不补丁）
function roamPatch(ctx){const rd=ROAM_ROADS[game.track.samples[ctx.a].road];return rd&&rd.scn||{}}
function roamSampleSurface(i,d,track=game.track){
  const s=track.samples[i],edge=track.cityMap?cityOuterHalfWidth(s):s.w*.58;
  // 城市图路外（广场/停车场/楼间空地）按铺装算：城市地图不导入地物覆盖，皇居前广场这类
  // 大铺装面在数据里没有「草地」依据，草地物理（μ.50+滚阻.80）让「看着是广场开起来像草皮」；
  // 拉力/环线等普通赛段照旧草皮（真草地）。日本全国赛段同走 cityMap 通道一并覆盖。
  return d>edge?(track.cityMap?'tarmac':'grass'):s.surf;
}
// 弯道事件：城市地图不做（数据侧没有 chevrons 登记口径），普通赛段照旧
function roamCornerEvents(){
  if(game.track?.cityMap)return [];
  return cornerEvents(.52);
}
