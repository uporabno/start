#!/bin/bash
# run.sh stran.html : odpre v nemem brskalniku brez okna in izpiše rezultat
SP=$(cd "$(dirname "$0")" && pwd -W)
B="/c/Program Files/Google/Chrome/Application/chrome.exe"; [ -f "$B" ] || B="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
timeout 280 "$B" --headless=new --mute-audio --disable-gpu --allow-file-access-from-files --user-data-dir="$SP/prof2" --virtual-time-budget=90000000 --dump-dom "file:///$SP/$1" 2>/dev/null | sed -n '/id="rez"/,/<\/pre>/p' | head -60
