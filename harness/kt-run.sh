#!/bin/zsh
# PLAN_KT 扫描执行器：jobs.txt 每行 = KT car stage laps
export PATH=/opt/homebrew/bin:$PATH
cd "$HOME/racing"
xargs -P 8 -L 1 zsh -c 'PLAN_KT="$0" node lap.js --car "$1" --stage "$2" --laps "$3" --quiet --json "out/kt/kt$0-$1-$2.json" > "out/kt/kt$0-$1-$2.log" 2>&1' < out/kt/jobs.txt
echo DONE > out/kt/_done
