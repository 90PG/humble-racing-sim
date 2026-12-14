#!/bin/zsh
# 远程批量执行器：fleet-run.sh TAG PAR —— xargs 并行跑 lap.js，完事写 _done
export PATH=/opt/homebrew/bin:$PATH
cd "$HOME/racing"
TAG=$1
PAR=${2:-8}
xargs -P "$PAR" -L 1 zsh -c 'node lap.js --car "$0" --stage "$1" --laps "$2" --quiet --json "out/'"$TAG"'/$0-$1.json" > "out/'"$TAG"'/$0-$1.log" 2>&1${3:+ --upgrades "$3"}' < "out/$TAG/jobs.txt"
echo DONE > "out/$TAG/_done"
