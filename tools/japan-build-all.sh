#!/bin/zsh
# 全日本地图一键构建：pbf/DEM 下载（带校验）→ 47 県包 + 全国干线 → 地形 → 索引 → 页面构建。
# 产物 maps/*.gz 不入库（.gitignore）；本脚本幂等，可断点重跑（已有产物自动跳过）。
# 用法: tools/japan-build-all.sh [--force] [--pref <id>] [--skip-download]
set -e
cd "$(dirname "$0")/.."
PY=.map-cache/venv/bin/python
[ -x "$PY" ] || { echo "缺 venv：python3 -m venv .map-cache/venv && .map-cache/venv/bin/pip install osmium pyproj shapely rasterio numpy"; exit 1; }
mkdir -p .map-cache/japan .map-cache/dem maps

FORCE=0; SKIP_DL=0; ONLY_PREF=""
while [ $# -gt 0 ]; do case "$1" in
  --force) FORCE=1;; --skip-download) SKIP_DL=1;; --pref) ONLY_PREF="$2"; shift;; esac; shift; done

# 基础路网与精细轮廓使用同一份分区来源，避免同一地区读到不同的 PBF。
REGIONS=$(node -e "console.log([...new Set(require('./tools/japan-prefectures.json').prefectures.map(p=>p.pbfRegion||p.region))].join(' '))")

download() {
  for r in ${=REGIONS}; do
    f=".map-cache/japan/$r-latest.osm.pbf"
    if [ ! -s "$f" ] || [ "$FORCE" = 1 ]; then
      echo "== 下载 $r"
      curl -fsSL --retry 3 -o "$f" "https://download.geofabrik.de/asia/japan/$r/$r-latest.osm.pbf"
      curl -fsSL --retry 3 -o "$f.md5" "https://download.geofabrik.de/asia/japan/$r/$r-latest.osm.pbf.md5"
    fi
    calc=$(md5 -q "$f"); want=$(cat "$f.md5" | cut -d' ' -f1)
    [ "$calc" = "$want" ] || { echo "MD5 不符: $f"; exit 1; }
  done
}
[ "$SKIP_DL" = 1 ] || download

pref_region() {
  node -e "const p=require('./tools/japan-prefectures.json').prefectures.find(p=>p.id===process.argv[1]); if(!p)process.exit(1); console.log(p.pbfRegion||p.region)" "$1"
}

ALL_PREFS=$(node -e "console.log(JSON.parse(require('fs').readFileSync('tools/japan-prefectures.json')).prefectures.map(p=>p.id).join(' '))")

if [ -n "$ONLY_PREF" ]; then
  PREFS="$ONLY_PREF"
else
  PREFS="$ALL_PREFS"
fi

run_pref() {
  id="$1"; r=$(pref_region "$id")
  pack="maps/jp-$id.gz"
  if [ ! -s "$pack" ] || [ "$FORCE" = 1 ]; then
    echo "== [$id] 导入（$r 域包）"
    "$PY" -I tools/import-japan.py ".map-cache/japan/$r-latest.osm.pbf" --pref "$id"
  else
    echo "== [$id] 包已存在，跳过导入"
  fi
  # RCPK 二进制包的 meta JSON 在解压后的容器里是明文，直接找字段名即可（不必整包解码）
  has_terrain=$("$PY" -I -c "import gzip,sys;
try: print(b'elevGrid' in gzip.decompress(open(sys.argv[1],'rb').read()))
except Exception: print('False')" "$pack" 2>/dev/null)
  if [ ! -s "$pack" ] || [ "$has_terrain" != "True" ] || [ "$FORCE" = 1 ]; then
    echo "== [$id] 地形"
    "$PY" -I tools/japan-terrain.py --pref "$id"
  fi
}

if [ -z "$ONLY_PREF" ]; then
  echo "== 干线分域产出"
  for r in ${=REGIONS}; do
    part="maps/jp-trunk-$r.part.gz"
    [ -s "$part" ] && [ "$FORCE" = 0 ] && { echo "  $r 已存在"; continue; }
    "$PY" -I tools/import-japan.py ".map-cache/japan/$r-latest.osm.pbf" --trunk
  done
  echo "== 干线合并"
  "$PY" -I tools/japan-merge-trunk.py
  if ! gzip -cd maps/jp-trunk.gz | grep -q demGrid 2>/dev/null; then
    echo "== 干线/全国地形（1800m 兜底 + 900m，首跑要下全国 DEM 瓦片，约 3GB）"
    "$PY" -I tools/japan-terrain.py --trunk
  fi
  # 47 県 3 路并发（单只导入 ~2.5GB RAM，4 路会挤内存页； connect_roads 是单核纯 Python 求解）
  for id in ${=PREFS}; do run_pref "$id" & 
    while [ "$(jobs -rp | wc -l)" -ge 3 ]; do sleep 5; done
  done
  wait
else
  run_pref "$ONLY_PREF"
fi

echo "== 建筑轮廓与街道设施"
"$PY" -I tools/build-city-detail.py ${=PREFS}

echo "== 索引"
node tools/japan-index.js
echo "== 构建页面"
node build.js
echo "全日本构建完成"
