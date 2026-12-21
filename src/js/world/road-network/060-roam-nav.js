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
  get game(){return typeof game===undefined?undefined:game},
  get ROAM(){return typeof ROAM===undefined?undefined:ROAM},
  get ROAM_ROADS(){return typeof ROAM_ROADS===undefined?undefined:ROAM_ROADS},
  get NATIONS(){return typeof NATIONS===undefined?undefined:NATIONS},
  get NZ_SH_REFS(){return typeof NZ_SH_REFS===undefined?undefined:NZ_SH_REFS},
  get cityNearest(){return typeof cityNearest===undefined?undefined:cityNearest},
  get cityNavPath(){return typeof cityNavPath===undefined?undefined:cityNavPath},
  get cityDistrictAt(){return typeof cityDistrictAt===undefined?undefined:cityDistrictAt},
  get samplesNear(){return typeof samplesNear===undefined?undefined:samplesNear},
  get nearestRaw(){return typeof nearestRaw===undefined?undefined:nearestRaw},
  get groundHeight(){return typeof groundHeight===undefined?undefined:groundHeight},
  get nationPackRoadIndex(){return typeof nationPackRoadIndex===undefined?undefined:nationPackRoadIndex},
  get nationReadAddrStreet(){return typeof nationReadAddrStreet===undefined?undefined:nationReadAddrStreet},
  get navBuildRibbon(){return typeof navBuildRibbon===undefined?undefined:navBuildRibbon},
  get navRemoveRibbon(){return typeof navRemoveRibbon===undefined?undefined:navRemoveRibbon},
  t,foldSearchChars,nameAliases,trName,
  get demo(){return typeof demo===undefined?undefined:demo},
  get NATION_TRACKS(){return typeof NATION_TRACKS===undefined?undefined:NATION_TRACKS},
  get cityApi(){return typeof cityApi===undefined?undefined:cityApi},
});
window.SOAK=soakApi;
