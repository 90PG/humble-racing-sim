#!/bin/zsh
# 能力台架批量执行器：bench-run.sh TAG PAR —— jobs.txt 每行 "car tier"，tier 为 "-" 表示原厂
export PATH=/opt/homebrew/bin:$PATH
cd "$HOME/racing"
TAG=$1
PAR=${2:-10}
xargs -P "$PAR" -L 1 zsh -c 'if [ "$1" = "-" ]; then node lap.js --bench --car "$0" --json "out/'"$TAG"'/$0-stock.json" > "out/'"$TAG"'/$0-stock.log" 2>&1; else node lap.js --bench --car "$0" --upgrades "$1" --json "out/'"$TAG"'/$0-$1.json" > "out/'"$TAG"'/$0-$1.log" 2>&1; fi' < "out/$TAG/jobs.txt"
echo DONE > "out/$TAG/_done"
