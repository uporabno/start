import sys, os
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(os.sep, '/') + '/'
s = open(src + 'index.html', encoding='utf-8').read()
s = s.replace('<head>', '<head><base href="file:///' + src + '">', 1)
s = s.replace('window.game=new SnopecGame();', 'window.game=new SnopecGame();window.GD=gameData;window.RU=rules;', 1)
s = s.replace('<script>', "<script>window.Audio=class{addEventListener(t,f){if(t==='ended')this.f=f}play(){setTimeout(()=>this.f&&this.f(),1);return Promise.resolve()}};</script><script>", 1)
KON = '''<script>
document.addEventListener('DOMContentLoaded',()=>setTimeout(async()=>{
 const el=i=>document.getElementById(i),akt=i=>el(i).classList.contains('active'),cak=ms=>new Promise(r=>setTimeout(r,ms));
 const cilj='CILJ';window.game.gameSpeed=100;
 if(cilj==='talon'){el('chkIgralec2').checked=false;el('radioStart0').checked=true}
 if(cilj==='dva'){el('chkIgralec1').checked=el('chkIgralec3').checked=false;el('radioStart0').checked=true}
 if(cilj==='adut'||cilj==='igra'||cilj==='telefon')el('radioStart0').checked=true;
 if(cilj==='telefon')return;
 if(cilj==='kontra')el('radioStart1').checked=true;
 el('selectTveganje').value='0';el('selectTveganje').dispatchEvent(new Event('change'));
 el(cilj==='turneja'?'btnNovaTurneja':'btnNovaIgra').click();
 for(let i=0;i<6000;i++){
  if(document.querySelector('.predlog'))await cak(600);
  if(cilj==='talon'&&akt('talonModal')){document.querySelectorAll('#cards-player0 .card')[1].click();return}
  if(cilj==='kontra'&&akt('kontraModal'))return;
  if(cilj==='dva'&&GD.stihi.stevilo_stihov===1&&GD.igra.status===180&&GD.igra.igralec_na_potezi===0)return;
  if((cilj==='met'||cilj==='met2')&&GD.igra.status===180&&GD.igra.igralec_na_potezi===0&&GD.igra.igralec_zacel_za_stih!==0&&document.querySelector('.ne-sme'))return;
  if(cilj==='konec'&&akt('winOverlay'))return;
  if(cilj==='turneja'&&akt('winOverlay')){if(GD.turneja.stevilo_igralcev_trenutno<2)return;el('btnNextGame').click()}
  if(akt('trumpSelectionOverlay')){if(cilj==='dvaadut'||cilj==='adut')return;el('btnConfirmTrumpOverlay').click()}
  else if(akt('gameTypeSelection')&&cilj==='igra')return;
  else if(akt('gameTypeSelection'))document.querySelector('#gameTypeSelection .btn-game-type').click();
  else if(akt('kontraModal'))el('btnNoKontra').click();
  else if(GD.igra.status===180&&GD.igra.igralec_na_potezi===0){const c=[...document.querySelectorAll('#cards-player0 .card')].find(c=>c.onclick&&RU.met_Karte_Dovoljen(+c.dataset.cardId));if(c)c.click()}
  await cak(20);
 }
},0));
</script>'''.replace('CILJ', sys.argv[2])
i = s.rindex('</body>')
s = s[:i] + KON + s[i:]
open(sys.argv[1], 'w', encoding='utf-8').write(s)
