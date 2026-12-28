S=$(cd "$(dirname "$0")" && pwd -W); cd "$S"
for x in "met n" "met r" "konec n" "igra n" "adut n"; do set -- $x
python mk3.py s_$1$2.html $1
python - s_$1$2.html $2 <<'P'
import sys
s=open(sys.argv[1],encoding='utf-8').read()
s=s.replace('</head>','<style>.modal,.modal *{animation:none!important}</style></head>',1)
if sys.argv[2]=='n': s=s.replace("window.game.gameSpeed=100;","window.game.gameSpeed=100;el('btnRetro').click();",1)
open(sys.argv[1],'w',encoding='utf-8').write(s)
P
timeout 100 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --mute-audio --allow-file-access-from-files --user-data-dir="$S/profR" --window-size=1400,900 --virtual-time-budget=300000 --screenshot="$S/r_$1$2.png" "file:///$S/s_$1$2.html" 2>&1 | tail -1
done
