#!/bin/bash
# Finder / Terminal entry point. Use the same cache for the menu and the CLI.
set -uo pipefail
cd "$(dirname "$0")" || exit 1
if [[ -x "$PWD/nz-map" ]]; then
  builder=("$PWD/nz-map")
elif [[ -x ../.map-cache/nz-survey-build/bin/python && -f nz_map.py ]]; then
  cd .. || exit 1
  builder=("$PWD/.map-cache/nz-survey-build/bin/python" "$PWD/tools/nz_map.py")
else
  echo '未找到生成器。请完整解压 Mac 工具，或在项目中运行 tools/package-nz-map.sh。' >&2
  exit 1
fi
workspace="${NZ_MAP_WORKSPACE:-$PWD}"
cd "$workspace" || exit 1
printf '新西兰道路、街道设施与住宅离线测绘\n工作目录  %s\n地图输出  %s/maps\n' "$PWD" "$PWD"
"${builder[@]}" --version || exit 1
echo '首次规划或生成会下载新西兰 OSM 并建立索引。Ctrl-C 可中断，完成的图块会保留。'
echo '选择目录时请输入项目根目录，缓存和 maps/ 都放在此目录下。'
while true; do
  printf '\n  1  查看缓存与覆盖率       2  按坐标估算下载量\n  3  按坐标生成，临时下载   4  离线重新打包\n  5  校验地图包             6  预览可释放空间\n  7  选择工作目录           8  按大区增量生成\n  9  清理受管原图          10  更新全国灯具与交通规则\n 11  离线更新已有测区      12  导出完整游戏地图 ZIP\n  0  退出\n'
  printf ' 13  刷新全国道路地形并检查覆盖（在游戏项目中运行）\n'
  printf ' 14  联网抽查 16 区主路和桥面\n'
  printf ' 15  联网同步路网、地形、街道设施、已安装测区及抽查（项目根目录）\n'
  read -r -p '选择 > ' option || exit 0
  case "$option" in
    0|q|Q) exit 0;;
    1) args=(status);;
    2|3)
      read -r -p '纬度 经度，例如 -41.210789 174.911159 > ' position || exit 0
      read -r latitude longitude extra <<< "${position//,/ }"
      if [[ -z "$latitude" || -z "$longitude" || -n "$extra" ]]; then
        echo '请输入两个十进制度数。'
        continue
      fi
      read -r -p '半径（米，回车只做坐标所在块）> ' radius || exit 0
      if [[ "$option" = 2 ]]; then args=(plan); else args=(build --temporary); fi
      args+=(--around "$latitude" "$longitude" --radius "${radius:-0}" --limit 8);;
    4) args=(pack);;
    5) args=(verify);;
    6) args=(prune --cache-mib 0 --osm);;
    7)
      read -r -p '工作目录的完整路径 > ' folder || exit 0
      if [[ -d "$folder" && -w "$folder" ]] && cd "$folder"; then
        printf '工作目录  %s\n地图输出  %s/maps\n' "$PWD" "$PWD"
      else echo '请输入已存在且可写的目录。'; fi
      continue;;
    8)
      "${builder[@]}" regions || continue
      read -r -p '大区代号，例如 wellington > ' region || exit 0
      read -r -p '本次最多新增几块（回车 8，需大于 0）> ' limit || exit 0
      limit="${limit:-8}"
      if [[ ! "$limit" =~ ^[1-9][0-9]*$ ]]; then echo '请输入正整数。'; continue; fi
      args=(build --region "$region" --limit "$limit");;
    9)
      "${builder[@]}" prune --cache-mib 0 --osm || continue
      read -r -p '保留索引、目录、测量及地图包。输入 CLEAN 确认清理 > ' confirm || exit 0
      [[ "$confirm" = CLEAN ]] || continue
      args=(prune --cache-mib 0 --osm --apply);;
    10) args=(streets --temporary);;
    11) args=(build --existing --offline --limit 0);;
    12) args=(release);;
    13) args=(terrain);;
    14) args=(build --spot-check);;
    15) args=(update);;
    *) echo '请输入 0 到 15。'; continue;;
  esac
  "${builder[@]}" "${args[@]}" || echo '操作未完成。请查看上方提示。' >&2
done
