#!/bin/bash
# Build a relocatable, directory-based Mac CLI. No Python install on the target.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo '请在 macOS 上打包。' >&2
  exit 1
fi
out="${1:-.map-cache/nz-map-dist}"
venv=.map-cache/nz-survey-build
py="$venv/bin/python"
if [[ ! -x "$py" ]]; then "${PYTHON:-python3.11}" -m venv "$venv"; fi
if command -v uv >/dev/null; then
  uv pip install --python "$py" -r tools/nz-map-requirements.txt
else
  "$py" -m pip install -r tools/nz-map-requirements.txt
fi
mkdir -p "$out" .map-cache/nz-map-freeze
# The algorithm signature uses exactly these source bytes in both entry points.
args=()
for source in $("$py" -c 'import sys;sys.path.insert(0,"tools");import nz_map;print(*nz_map.MEASUREMENT)'); do
  args+=(--add-data "$PWD/tools/$source:.")
done
"$py" -m PyInstaller --noconfirm --clean --onedir --name nz-map \
  --workpath .map-cache/nz-map-freeze/build --specpath .map-cache/nz-map-freeze \
  --distpath "$out" --collect-all rasterio --collect-all pyproj --collect-all osmium \
  --collect-data certifi --collect-data shapely \
  --add-data "$PWD/tools/nz-regions.json:." --add-data "$PWD/src/data/nz.js:." \
  --add-data "$PWD/tools/nz_streets.py:." "${args[@]}" tools/nz_map.py
# Pyproj and Rasterio ship two builds with the same install name.
# GDAL needs the Rasterio one to read the WebP-compressed LINZ TIFFs.
libs="$out/nz-map/_internal"
if [[ -L "$libs/libtiff.6.dylib" && -f "$libs/rasterio/.dylibs/libtiff.6.dylib" ]]; then
  ln -sfn rasterio/.dylibs/libtiff.6.dylib "$libs/libtiff.6.dylib"
fi
"$out/nz-map/nz-map" selftest
expected="$("$py" tools/nz_map.py --version)"
actual="$("$out/nz-map/nz-map" --version)"
[[ "$expected" == "$actual" ]] || { echo "打包版本与源程序不一致" >&2; exit 1; }
echo "$actual"
"$out/nz-map/nz-map" regions
cp tools/nz-map-builder.md "$out/nz-map/README.md"
sed 's/(nz-map-builder\.md\([#)]\)/(README.md\1/g' tools/nz-map-roadmap.md > "$out/nz-map/nz-map-roadmap.md"
cp tools/nz-map.command "$out/nz-map/"
chmod +x "$out/nz-map/nz-map.command"
"$py" - "$out/nz-map" <<'PY'
from importlib.metadata import distributions
from pathlib import Path
import sys,sysconfig
with (Path(sys.argv[1])/"Third-Party-Notices.txt").open("w",encoding="utf8") as out:
    print("Python",sys.version,file=out)
    print((Path(sysconfig.get_path("stdlib"))/"LICENSE.txt").read_text(),file=out)
    for package in sorted(distributions(),key=lambda d:d.name.lower()):
        if package.name in ("pip","setuptools"):
            continue
        print("\n",package.name,package.version,file=out)
        seen=set()
        for entry in package.files or []:
            if not any(k in entry.name.lower() for k in ("license","copying","notice")):
                continue
            if entry.suffix not in ("",".txt",".md",".TXT",".rst"):
                continue
            text=package.locate_file(entry).read_text(encoding="utf8",errors="replace")
            if text not in seen:
                print(entry,text,sep="\n",file=out)
                seen.add(text)
PY
zip="$out/nz-map-mac-$(uname -m).zip"
ditto -c -k --keepParent --noextattr --noqtn --norsrc "$out/nz-map" "$zip.tmp"
mv -f "$zip.tmp" "$zip"
shasum -a 256 "$zip"
