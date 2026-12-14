#!/bin/zsh
# 泛化矩阵执行器：jobs.txt 每行 = arm car stage laps hyst seed（'-' = 不传）；-P 10 拉满 10 核，已完成的 JSON 跳过（断点续跑；跳过判定必须先补全种子后缀——旧序对带种子的拉力作业永远查不中，每次重启都整批重跑）。${=H}/${=S} 强制分词：zsh 默认不拆未引用变量，"--seed 4242" 曾整个作为一个 argv 传给 node，probe-control 匹配不上 --seed → 全批随机种子、--hyst 也丢（历史 bang 数据实为默认 hyst .06 而非设计的 .03））
export PATH="$HOME/racing/node26/bin:$PATH" # 钉死台架 node（官方分发包 v26.7.0，与开发机同版本同引擎）：vm 语义/数学 ULP 一致，本地远端数字逐位可比（已对账）
export PATH=/opt/homebrew/bin:$PATH
cd "$HOME/racing"
xargs -P 10 -L 1 zsh -c 'N="$0-$1-$2"; if [ "$5" != "-" ]; then S="--seed $5"; N="$N-s$5"; else S=""; fi; [ -f "out/gen/$N.json" ] && exit 0; if [ "$4" != "-" ]; then H="--hyst $4"; else H=""; fi; node probe-control.js --arm "$0" --car "$1" --stage "$2" --laps "$3" ${=H} ${=S} --quiet --json "out/gen/$N.json" > "out/gen/$N.log" 2>&1' < out/gen/jobs.txt
echo DONE > out/gen/_done
