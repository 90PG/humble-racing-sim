#!/bin/zsh
# 新西兰全国地图一键构建：与 japan-build-all.sh 同一条国家无关管线（tools/import-japan.py --registry nz-regions.json）。
# 源 = Geofabrik 新西兰全国包（无域级切分，16 区逐区扫描同一 pbf）；产物 maps/nz-*.gz 不入库。
# 用法: tools/nz-build-all.sh [--force] [--region <id>] [--skip-download]
set -e
cd "$(dirname "$0")/.."
PY=.map-cache/venv/bin/python
REG=tools/nz-regions.json
SURVEY_PY=.map-cache/nz-survey-build/bin/python
SRC=.map-cache/wellington/new-zealand-latest.osm.pbf
[ -x "$PY" ] || { echo "缺 venv：python3 -m venv .map-cache/venv && .map-cache/venv/bin/pip install osmium pyproj shapely rasterio numpy scipy"; exit 1; }
mkdir -p .map-cache/nz .map-cache/wellington maps

FORCE=0; SKIP_DL=0; ONLY=""
while [ $# -gt 0 ]; do case "$1" in
  --force) FORCE=1;; --skip-download) SKIP_DL=1;; --region) ONLY="$2"; shift;; esac; shift; done

if [ "$SKIP_DL" != 1 ] && { [ ! -s "$SRC" ] || [ "$FORCE" = 1 ]; }; then
  echo "== 下载新西兰全国包（389MB）"
  curl -fsSL --retry 3 -o "$SRC" "https://download.geofabrik.de/australia-oceania/new-zealand-latest.osm.pbf"
  curl -fsSL --retry 3 -o "$SRC.md5" "https://download.geofabrik.de/australia-oceania/new-zealand-latest.osm.pbf.md5"
fi
if [ -f "$SRC.md5" ]; then
  calc=$(md5 -q "$SRC"); want=$(cat "$SRC.md5" | cut -d' ' -f1)
  [ "$calc" = "$want" ] || { echo "MD5 不符: $SRC"; exit 1; }
fi

ALL_REGIONS=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$REG')).prefectures.map(p=>p.id).join(' '))")
REGIONS="${ONLY:-$ALL_REGIONS}"

run_region() {
  id="$1"
  pack="maps/nz-$id.gz"
  if [ ! -s "$pack" ] || [ "$FORCE" = 1 ]; then
    echo "== [$id] 导入"
    "$PY" -I tools/import-japan.py "$SRC" --pref "$id" --registry "$REG"
  else
    echo "== [$id] 包已存在，跳过导入"
  fi
  if ! "$PY" -I -c '
import gzip, json, sys
with gzip.open(sys.argv[1], "rb") as f:
    header = f.read(12)
    if header[:4] == b"RCPK":
        meta = json.loads(f.read(int.from_bytes(header[8:], "little")))
    else:
        meta = json.loads(header + f.read())
sys.exit("elevGrid" not in meta)
' "$pack"; then
    echo "== [$id] 地形"
    "$PY" -I tools/japan-terrain.py --pref "$id" --registry "$REG"
  fi
}

if [ -z "$ONLY" ]; then
  echo "== 干线分域产出（NZ 单包：一个 part 覆盖全国）"
  part="maps/nz-trunk-nz.part.gz"
  [ -s "$part" ] && [ "$FORCE" = 0 ] || "$PY" -I tools/import-japan.py "$SRC" --trunk --registry "$REG" --output "$part"
  echo "== 干线合并"
  "$PY" -I tools/japan-merge-trunk.py --glob 'nz-trunk-*.part.gz' --out nz-trunk.gz --cache-dir nz --id nz-trunk --expected-districts 16
  # 16 区 3 路并发
  for id in ${=REGIONS}; do run_region "$id" &
    while [ "$(jobs -rp | wc -l)" -ge 3 ]; do sleep 5; done
  done
  wait
  echo "== 从区域地形合成全国 1800m 和 900m 格"
  "$PY" -I tools/japan-terrain.py --trunk --registry "$REG"
  node harness/nz-road-coordinates.js
else
  run_region "$ONLY"
fi

if [ -z "$ONLY" ] || [ "$ONLY" = "auckland" ]; then
  echo "== Auckland 2024 LINZ 地形和桥面"
  "$PY" tools/import-auckland-survey.py
fi
echo "== 建筑轮廓与街道设施"
"$PY" -I tools/build-city-detail.py ${=REGIONS}
"$PY" -I tools/gen-nz-road-tags.py "$SRC"
if [ -z "$ONLY" ]; then
  echo "== 新西兰全国街道门牌索引"
  "$PY" -I tools/build-nz-addresses.py "$SRC" --registry "$REG"
fi
echo "== 全国路灯、信号灯和受控人行横道"
if [ ! -x "$SURVEY_PY" ]; then
  python3.11 -m venv .map-cache/nz-survey-build
  "$SURVEY_PY" -m pip install -r tools/nz-map-requirements.txt
fi
"$SURVEY_PY" tools/nz_map.py streets --source "$SRC" --offline

echo "== 索引"
# --region 单区重跑时其余区包多半还没生成，索引按试点口径（--allow-partial）跳缺
PARTIAL=""; [ -n "$ONLY" ] && PARTIAL="--allow-partial"
node tools/japan-index.js --registry "$REG" --out src/data/nz.js $PARTIAL
for id in trunk ${=ALL_REGIONS}; do
  if [ ! -s "maps/nz-$id.gz" ]; then
    echo "缺少 $id 区包。备齐全国路网后统一测量跨区隧道。"
    [ -n "$ONLY" ] && exit 0
    exit 1
  fi
done
echo "== LINZ 1m DEM 全国隧道、洞口及引道测量"
if [ "$SKIP_DL" = 1 ]; then
  node tools/nz-tunnel-survey.mjs --offline
else
  node tools/nz-dem-index.mjs
  node tools/nz-tunnel-survey.mjs
fi
node harness/wellington-seams.js --national
node harness/wellington-seams.js --homer
node harness/wellington-seams.js --huka
echo "== 构建页面"
node build.js
echo "新西兰全国构建完成"
