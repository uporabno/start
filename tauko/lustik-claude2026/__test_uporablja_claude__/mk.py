"""python mk.py <cilj> <n|r>  -> t_<cilj>_<n|r>.html (testna kopija strani, ki se sama igra)
cilji: sim (celotna simulacija) ali postanek za posnetek: prazno, met, naprej, krog, stih, konec, turneja, lustik, dva, tri, stihi, pomoc, vizitka"""
import sys
cilj,videz=sys.argv[1],sys.argv[2]
s=open('../index.html',encoding='utf-8').read()
s=s.replace('<head>','<head><base href="../">',1)
GLAVA='''<script>
window.napake=[]; window.addEventListener('error',e=>napake.push(e.message)); window.addEventListener('unhandledrejection',e=>napake.push('P '+e.reason));
window.alert=m=>napake.push('alert '+m);
window.Audio=function(){this.addEventListener=(n,f)=>{if(n==='ended')this.f=f};this.play=()=>{setTimeout(()=>this.f&&this.f(),5);return Promise.resolve()}};
</script><style>.modal,.modal *{animation:none!important}</style></head>'''
s=s.replace('</head>',GLAVA,1)
TEST='''<script>
const CILJ="%s",el=i=>document.getElementById(i),spi=ms=>new Promise(r=>setTimeout(r,ms));
addEventListener('DOMContentLoaded',async()=>{
 const g=game,L=Lustik; if("%s"==='n')el('btnRetro').click();
 const porocaj=x=>{document.documentElement.dataset.test=x};
 const kup=(prve,n)=>{const a=prve.slice();for(let k=0;k<(n||32);k++)if(!a.includes(k))a.push(k);return a};
 const klikni=()=>{ if(!g.izbira)return false; const s=g.s;
   if(s.faza==='naprej'&&(g.predlog===L.NI)){el('btnNeGremNaprej').click();return true}
   const c=[...document.querySelectorAll('#cards-player0 .card')].find(c=>+c.dataset.cardId===g.predlog); if(!c){napake.push('predlagane karte ni');return false} c.click(); return true};
 if(CILJ==='sim'){
   const st=window.setTimeout; g.gameSpeed=0; window.setTimeout=f=>st(f,0);
   const iger={},t0=Date.now(); let vsega=0,lustik=0;
   for(const [ime,m] of [['4',[1,1,1,1]],['3',[1,1,0,1]],['3b',[1,0,1,1]],['2',[1,0,1,0]],['2b',[1,1,0,0]]]) for(const tez of ['0','1']) for(let t=0;t<6;t++){
     m.forEach((x,i)=>el('chkIgralec'+i).checked=!!x); el('selectTezavnost').value=tez; el('turnejaIger').value=t===0?12:5;
     el(t%%3===2?'btnNovaIgra':'btnNovaTurneja').click(); let korak=0,mir=0;
     while(true){
       await new Promise(r=>st(r,0));
       if(++korak>200000){napake.push('visi '+ime);break}
       if(el('turnejaWinOverlay').classList.contains('active')){
         const T=g.turneja,vs=T.skupaj.reduce((a,b)=>a+b); if(vs!==90*T.iger)napake.push('vsota turneje '+vs);
         if(el('btnZacetek').disabled)napake.push('zaklenjeno'); el('btnTurnejaKonec').click(); break}
       if(el('winOverlay').classList.contains('active')){
         vsega++; el('btnPocistiLog').click(); if(document.querySelectorAll('.fx-card').length>200)napake.push('leteče karte ostajajo'); if(vsega%%20===0)console.log('iger',vsega,Math.round(performance.now())); if(g.s.lustik!==L.NI)lustik++; const s=g.s;
         if(s.tocke.reduce((a,b)=>a+b)!==90)napake.push('vsota '+s.tocke);
         if(s.lustik===L.NI&&(document.querySelector('.player-cards .card')||el('kupecPanel').style.visibility!=='hidden'))napake.push('ostale karte');
         if(!g.turneja){el('winOverlay').classList.remove('active');el('btnKonec').click();el('btnKoncajDa').click();break}
         el('btnNextGame').click(); continue}
       if(g.s){const vidnih=document.querySelectorAll('.player-cards .card').length+document.querySelectorAll('.table-cards .card').length; if(vidnih>16+12)napake.push('prevec kart '+vidnih)}
       if(g.izbira&&Math.random()<.05){const n=[...document.querySelectorAll('#cards-player0 .card.ne-sme')][0]; if(n){const b=g.s.roke[0].filter(k=>k>=0).length;n.click();if(g.s.roke[0].filter(k=>k>=0).length!==b)napake.push('nedovoljena karta sprejeta')}}
       if(g.izbira&&Math.random()<.02){el('btnPresortirajPlayer').click()}
       klikni();
     }
   }
   // prekinitev sredi igre: po koncu se ne sme zgoditi nič več
   window.setTimeout=st; g.gameSpeed=20; el('btnNovaIgra').click(); await spi(1500); el('btnKonec').click(); el('btnKoncajDa').click(); await spi(400);
   if(g.s||document.querySelector('.player-cards .card')||el('winOverlay').classList.contains('active'))napake.push('po koncu se dogaja');
   porocaj(JSON.stringify({iger:vsega,lustikov:lustik,ms:Date.now()-t0,napake:napake.slice(0,8),stNapak:napake.length})); return;
 }
 g.gameSpeed=300; el('selectTezavnost').value='0';
 const zacni=(m,prve,zacel,ena)=>{m.forEach((x,i)=>el('chkIgralec'+i).checked=!!x);el('radioStart'+zacel).checked=true;
   if(prve){const o=L.noviKup;L.noviKup=n=>{L.noviKup=o;return kup(prve,L.vsehKart(n))}} el(ena?'btnNovaIgra':'btnNovaTurneja').click()};
 const c=(t,b)=>L.TIPI.indexOf(t)*4+b;
 const KROG=[c('9',0),c('9',2),c('A',3),c('Q',3), c('9',1),c('7',1),c('K',2),c('K',3), c('7',0),c('7',2),c('10',0),c('10',3), c('8',0),c('7',3),c('J',2),c('A',2)];
 const do_=async f=>{for(let i=0;i<4000&&!f();i++)await spi(25)};
 const ustavi=async()=>{await spi(900);g.tek++;porocaj('ok '+napake.join('|'))};
 const mig=()=>{if(g.izbira)klikni()};
 if(CILJ==='prazno')return ustavi();
 if(CILJ==='pomoc'){el('btnPomoc').click();return ustavi()} if(CILJ==='vizitka'){el('btnVizitka').click();return ustavi()}
 if(CILJ==='met'){zacni([1,1,1,1],KROG,0);await do_(()=>g.izbira);return ustavi()}
 if(CILJ==='naprej'||CILJ==='krog'){zacni([1,1,1,1],KROG,0);await do_(()=>g.izbira);g.handleCardPlay(0,c('9',0));await do_(()=>g.izbira);if(CILJ==='naprej')return ustavi();
   g.handleCardPlay(0,c('9',1));await do_(()=>g.izbira);g.handleCardPlay(0,c('7',0));g.gameSpeed=2000;await do_(()=>g.s.faza==='poberi');return ustavi()}
 if(CILJ==='lustik'){zacni([1,1,1,1],[c('9',0),c('Q',0),c('K',2),c('8',3),c('9',1),c('Q',1),c('A',2),c('J',3),c('7',2),c('Q',2),c('J',0),c('10',3),c('A',0),c('Q',3),c('J',2),c('K',3)],1);await do_(()=>g.s&&g.s.lustik>=0);await spi(700);g.tek++;return porocaj('ok')}
 const m=CILJ==='dva'?[1,0,1,0]:CILJ==='tri'?[1,1,0,1]:[1,1,1,1];
 g.gameSpeed=60; zacni(m,null,0,CILJ==='dva');
 if(CILJ==='stih'){g.gameSpeed=500;await do_(()=>{mig();return g.skrijNove});await spi(420);g.tek++;return porocaj('ok')}
 if(CILJ==='stihi'){await do_(()=>{mig();return g.s&&g.s.stihi.length>4});g.tek++;el('btnStihi').click();return porocaj('ok')}
 if(CILJ==='dva'||CILJ==='tri'){await do_(()=>{mig();return g.s&&g.s.stihi.length>2&&g.izbira});return ustavi()}
 if(CILJ==='konec'){await do_(()=>{mig();return el('winOverlay').classList.contains('active')});return ustavi()}
 if(CILJ==='turneja'){await do_(()=>{mig();if(el('winOverlay').classList.contains('active'))el('btnNextGame').click();return el('turnejaWinOverlay').classList.contains('active')});return ustavi()}
});
</script></body>'''%(cilj,videz)
i=s.rindex('</body>'); s=s[:i]+TEST+s[i+7:]
open(f't_{cilj}_{videz}.html','w',encoding='utf-8').write(s)
