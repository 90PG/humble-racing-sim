// ========== 自由漫游：导航（路网寻路 · 目的地 · 转向提示） ==========
// 大地图（511）点地标 / 导航面板选目的地 → 在城市路网上跑 cityNavPath（061 的 A*），得到一串样点。
// 166 把它铺成地面导航带（贴车道中心、与行车线同一套画法——漫游里的“最佳线路”就是它）；
// 510 在小地图 / 总览 / 大地图上把路线高亮，520 的 HUD 报剩余距离与下一个转弯。
// 纯数据与图算法，不碰 THREE（地面带的网格在 166 建）。跑图时玩家偏离路线会自动重算（Forza 式 reroute）。
// 逻辑在 roam-nav.mjs（经 RallyRuntime 暴露）；本壳把页面态与跨层函数按 deps 惰性注入，
// 并把工厂返回的 API 解构回既有全局名（461/467/480/511/534/550 与台架的裸引用零改动）。
// window.SOAK 仍挂回 window（460 的 roamDrive 与浸泡台架经 window 消费）。
const {
  nav,soakApi,roamExpandPath,roamLaneOffset,roamLanePath,roamJoinCarriageways,roamTightCorners,roamRouteTurns,navNearest,navSetPOI,navRoadLabel,navNormalizeWords,navRoadSearchKey,navSearchTokens,navSearchKeys,navSearchTokenSets,navEditDist,navTokenMatch,navFuzzyKeyRank,navMatchTokensScore,navRoadCandidate,navRoadIndexForTrack,navMatchRoadRank,navSearchRoads,navSearchRoadTarget,navSearchNationArea,navSearchAreaLabel,navRegionTokens,navBuildPlaceIndex,navPackRoadEntries,navMatchRank,navQueryRegionHint,navSearchPlaces,navParseAddressQuery,navPrepareAddrIndex,navAddrPackStreetMap,navMatchAddrStreets,navMatchHouseNumbers,navSearchAddressesAsync,navShouldSearchAsync,navSearchPlacesAsync,navSetTarget,navRouteData,navStationDistance,navApplyRoute,navBypass,cancelPendingNavigation,navDropRoute,navClear,navResetTrack,navUpdate,navArrival,navRefreshHud,navPoiList,soakPick,soakTick
}=RallyRuntime.createRoamNav({
  get game(){try{return game}catch{return undefined}},
  get ROAM(){try{return ROAM}catch{return undefined}},
  get ROAM_ROADS(){try{return ROAM_ROADS}catch{return undefined}},
  get NATIONS(){try{return NATIONS}catch{return undefined}},
  get NZ_SH_REFS(){try{return NZ_SH_REFS}catch{return undefined}},
  get cityNearest(){try{return cityNearest}catch{return undefined}},
  get cityNavPath(){try{return cityNavPath}catch{return undefined}},
  get cityDistrictAt(){try{return cityDistrictAt}catch{return undefined}},
  get samplesNear(){try{return samplesNear}catch{return undefined}},
  get nearestRaw(){try{return nearestRaw}catch{return undefined}},
  get groundHeight(){try{return groundHeight}catch{return undefined}},
  get nationPackRoadIndex(){try{return nationPackRoadIndex}catch{return undefined}},
  get nationReadAddrStreet(){try{return nationReadAddrStreet}catch{return undefined}},
  get navBuildRibbon(){try{return navBuildRibbon}catch{return undefined}},
  get navRemoveRibbon(){try{return navRemoveRibbon}catch{return undefined}},
  t,foldSearchChars,nameAliases,trName,
  get demo(){try{return demo}catch{return undefined}},
  get NATION_TRACKS(){try{return NATION_TRACKS}catch{return undefined}},
  get cityApi(){try{return cityApi}catch{return undefined}},
});
window.SOAK=soakApi;
