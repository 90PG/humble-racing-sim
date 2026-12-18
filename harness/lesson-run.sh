#!/bin/zsh
# 12 课并行验证器：lesson-run.sh [PAR] —— jobs.txt 每行一个课 id；PAR 可调（与 fleet 并发跑时降档防超订）
export PATH=/opt/homebrew/bin:$PATH
cd "$HOME/racing"
PAR=${1:-12}
xargs -P "$PAR" -L 1 zsh -c 'node lap.js --lesson "$0" --json "out/lesson/$0.json" > "out/lesson/$0.log" 2>&1' < out/lesson/jobs.txt
echo DONE > out/lesson/_done
