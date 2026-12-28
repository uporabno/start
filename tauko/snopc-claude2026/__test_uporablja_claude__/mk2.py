import sys, os
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(os.sep, '/') + '/'
s = open(src + 'index.html', encoding='utf-8').read()
s = s.replace('<head>', '<head><base href="file:///' + src + '">', 1)
s = s.replace('window.game=new SnopecGame();', 'window.game=new SnopecGame();window.GD=gameData;window.AI=ai;window.RU=rules;window.UT=utils;', 1)
s = s.replace('<script>', '''<script>window.Audio=class{constructor(p){(window.zvoki=window.zvoki||[]).push(p)}addEventListener(t,f){if(t==='ended')this.f=f}play(){setTimeout(()=>this.f&&this.f(),1);return Promise.resolve()}};
window.napake=[];window.alert=m=>napake.push('alert '+m);window.onerror=(m,f,l)=>{napake.push(m+' @'+l)};window.addEventListener('unhandledrejection',e=>napake.push('rej '+(e.reason&&e.reason.stack||e.reason)));</script><script>''', 1)
fx = '<script src="fx.js"></script>' if len(sys.argv) > 2 else ''
s = s.replace('<script src="fx.js"></script>', fx + '''<script>
document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>test().catch(e=>{document.body.innerHTML='<pre id=rez>PADEC '+e.stack+'</pre>'}),0));
async function test(){
 const g=window.game,R=[],el=i=>document.getElementById(i),akt=i=>el(i).classList.contains('active');
 const st=window.setTimeout;window.setTimeout=(f,ms,...a)=>st(f,(ms||0)/50,...a);
 const cak=(ms=1)=>new Promise(r=>st(r,ms));
 g.gameSpeed=100;el('chkPrikazujLog').checked=false;
 const tr=(ok,m)=>{if(!ok)napake.push('KRSITEV '+m)};
 const S={iger:0,turnej:0,visi:0,klicZaprti:0,talon:0,kontra:0,konec:0,sort:0,tipi:{},tocke:{},sest:{}};
 let zk=null,tek=null;
 const o1=g.board_Obdelaj_Klic;g.board_Obdelaj_Klic=function(p,c){const r=o1.call(g,p,c);if(r){zk=p;S.klicZaprti++}return r};
 const o2=g.board_Obdelaj_Stih;g.board_Obdelaj_Stih=function(){const I=GD.igra;
   for(let i=0;i<4;i++)tr((GD.karte_miza[i]!==-1)===I.igralec_igra[i],'stih ni poln');
   const b=UT.get_Barva_Karte(GD.karte_miza[I.igralec_zacel_za_stih]);
   for(let i=0;i<4;i++)if(I.igralec_igra[i]&&UT.get_Barva_Karte(GD.karte_miza[i])!==b){tr(AI.get_Max_Karta_V_Barvi(i,b)===-1,'ni priznal barve')}
   o2.call(g)};
 const o4=g.performTalonExchange;g.performTalonExchange=function(p,k){if(k.length)S.talon++;o4.call(g,p,k)};
 const o3=g.board_Obdelaj_Igro;g.board_Obdelaj_Igro=function(){
   if(GD.igra.status===3200)return;
   const I=GD.igra,wn=I.igralec_na_potezi;
   const vse=[...GD.karte_igralec.flat(),...GD.karte_miza,...GD.karte_talon,...GD.stihi.stih.flatMap(x=>x.karte)].filter(k=>k!==-1);
   tr(vse.length===20&&new Set(vse).size===20,'karte '+vse.length);
   if(zk!==null)tr(wn===zk,'klic: zmagovalec '+wn+' namesto '+zk);
   const pred=[...GD.turneja.igralec_tocke];
   o3.call(g);
   const sk=I.igralec_je_v_skupini;
   for(let i=0;i<4;i++)tr(I.igralec_igra[i]===(sk[i]!==-1),'skupina manjka');
   const zac=sk.filter(x=>x===1).length;tr(zac===1||(zac===2&&I.stevilo_igralcev===4),'skupina zacel='+zac);
   if(I.tip_igre===3&&zk===null){const v=g.get_Stevilo_Tock_Skupine_Igralca(wn);tr(v>=66||g.get_Igralec_Stevilo_Kart(wn)===0,'prezgodnji konec '+v)}
   if(I.tip_igre===6&&sk[wn]===1)tr(g.get_Stevilo_Tock_Skupine_Igralca(wn)>=66,'snopc brez 66');
   S.iger++;if(I.tip_igre_kontra)S.kontra++;
   S.tipi[I.tip_igre]=(S.tipi[I.tip_igre]||0)+1;
   const t=el('winPoints').textContent;S.tocke[t.slice(16)]=(S.tocke[t.slice(16)]||0)+1;
   if(!GD.turneja.ena_igra)tr(GD.turneja.igralec_tocke.reduce((a,b)=>a+b,0)>pred.reduce((a,b)=>a+b,0),'turneja ne steje');
 };
 const poteza=()=>{
   if(akt('trumpSelectionOverlay'))el('btnConfirmTrumpOverlay').click();
   else if(akt('gameTypeSelection')){const b=[...document.querySelectorAll('#gameTypeSelection .btn-game-type')].filter(b=>!b.disabled);
      const p=b.find(b=>b.classList.contains('suggested'));(Math.random()<.75?p:b[Math.floor(Math.random()*b.length)]).click()}
   else if(akt('kontraModal'))el(Math.random()<.2?'btnKontra':'btnNoKontra').click();
   else if(akt('talonModal')){if(Math.random()<.2)el('btnBrezTalona').click();else{const c=document.querySelectorAll('#cards-player0 .card');c[0].click();c[1].click();if(Math.random()<.3)el('btnPresortirajPlayer').click(),document.querySelectorAll('#cards-player0 .card')[2].click(),document.querySelectorAll('#cards-player0 .card')[3].click();el('btnConfirmTalon').click()}}
   else if(GD.igra.status===180&&GD.igra.igralec_na_potezi===0&&!GD.igra.igralec_vrgel_karto[0]){
     if(Math.random()<.3){g.presortirajKarte();S.sort++}
     const c=[...document.querySelectorAll('#cards-player0 .card')];tr(c.every(c=>c.onclick),'karte niso klikljive');
     const ok=c.filter(c=>RU.met_Karte_Dovoljen(+c.dataset.cardId));tr(ok.length>0,'ni dovoljene karte');
     if(ok.length)ok[Math.floor(Math.random()*ok.length)].click()}
 };
 const sest=[[1,1,1],[1,1,1],[1,1,0],[1,0,1],[0,1,1],[1,0,0],[0,0,1]];
 for(let n=0;n<NT;n++){
   const s=sest[n%sest.length];s.forEach((x,i)=>el('chkIgralec'+(i+1)).checked=!!x);
   el('selectTveganje').value=String(n%6);el('selectTveganje').dispatchEvent(new Event('change'));
   el('logContent').innerHTML='';
   const brez=n%9===8;zk=null;
   if(brez)el('btnNovaIgra').click();else el('btnNovaTurneja').click();
   let ok=false,tih=0;
   for(let i=0;i<60000;i++){
     if(akt('winOverlay')){const kon=!GD.turneja.ena_igra&&GD.turneja.stevilo_igralcev_trenutno<2;zk=null;tih=0;
       if(kon){tr(GD.turneja.igralec_se_igra.filter(x=>x).length===1,'bunka');tr([0,1,2,3].filter(i=>g.mesto_Igralca(i)==='•').length===1,'mesto bunka')}
       el('btnNextGame').click();
       if(kon){S.turnej++;tr(!el('btnNovaIgra').disabled,'gumbi po turneji');ok=true;break}
       if(GD.turneja.ena_igra&&Math.random()<.4){el('btnKonec').click();el('btnKoncajDa').click();S.konec++;ok=true;break}
     }
     if(n%4===3&&Math.random()<.002){el('btnKonec').click();el('btnKoncajDa').click();S.konec++;const zv=zvoki.length;await cak(60);
       tr(GD.karte_igralec.flat().every(k=>k===-1)&&!akt('trumpSelectionOverlay')&&!akt('gameTypeSelection')&&!akt('kontraModal')&&zvoki.length===zv,'po Konec se dogaja');ok=true;break}
     const k0=GD.stihi.stevilo_stihov+'/'+GD.igra.status+'/'+GD.karte_miza;poteza();await cak();
     tih=k0===GD.stihi.stevilo_stihov+'/'+GD.igra.status+'/'+GD.karte_miza?tih+1:0;if(tih>800)break;
   }
   if(!ok){S.visi++;R.push('VISI: status '+GD.igra.status+' na potezi '+GD.igra.igralec_na_potezi+' igrajo '+GD.igra.igralec_igra+' '+el('logContent').innerText.slice(-400));break}
   const kljuc=1+s.filter(x=>x).length;S.sest[kljuc]=(S.sest[kljuc]||0)+1;
 }
 zvoki=[];el('btnNovaIgra').click();await cak(5);R.push('mesanje ob novi igri: '+zvoki.filter(z=>z.includes('mesanje')).length+'x');
 R.push(JSON.stringify(S));
 const nap={};napake.forEach(x=>nap[x]=(nap[x]||0)+1);R.push('napake: '+JSON.stringify(nap,null,1));
 document.body.innerHTML='<pre id="rez">'+R.join('\\n')+'\\nKONEC</pre>';
}
</script>'''.replace('NT', sys.argv[2] if len(sys.argv) > 2 and sys.argv[2].isdigit() else '260'), 1)
open(sys.argv[1], 'w', encoding='utf-8').write(s)
