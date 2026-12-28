#!/bin/bash
# bash pozeni.sh <cilj> [n|r]  - sim izpise rezultat, ostali cilji naredijo posnetek t_<cilj>_<videz>.png
cd "$(dirname "$0")"; S=$(pwd -W); V=${2:-n}; python mk.py $1 $V || exit 1
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
P="--headless=new --mute-audio --allow-file-access-from-files --user-data-dir=$S/prof_$1$V --window-size=1400,900"
if [ $1 = sim ]; then timeout 400 "$CH" $P --virtual-time-budget=3000000 --dump-dom "file:///$S/t_sim_$V.html" 2>/dev/null | grep -o 'data-test="[^"]*"' | sed 's/&quot;/"/g'
else timeout 100 "$CH" $P --virtual-time-budget=120000 --screenshot="$S/t_$1_$V.png" "file:///$S/t_$1_$V.html" 2>&1 | grep -v "^$" | tail -1; fi
