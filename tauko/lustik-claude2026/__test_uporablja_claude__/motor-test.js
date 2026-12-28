// node motor-test.js  - pravila, 20.000 iger in primerjava težavnosti
const L = require('../motor.js'), assert = require('assert');
let seme = 12345; const nak = () => (seme = (seme*1103515245+12345) & 0x7fffffff) / 0x7fffffff;
function igra(igrajo, zacel, tez, kup){
  const n = igrajo.filter(Boolean).length, s = L.novaIgra(igrajo, zacel, kup || L.noviKup(n,nak)); let korakov = 0, krogov = 0;
  while (s.faza !== 'konec'){
    assert(++korakov < 200, 'visi');
    if (s.faza === 'poberi'){ krogov = Math.max(krogov, s.krog); L.poberi(s); continue; }
    const p = s.naPotezi; assert(s.igra[p]);
    if (s.faza === 'met' && L.imaLustik(s,p)){ L.razglasiLustik(s,p); break; }
    const k = L.poteza(s,p,tez[p],nak);
    if (k !== L.NI) assert(L.smeVreci(s,p,k));
    L.izvedi(s,p,k);
  }
  const vsota = s.tocke.reduce((a,b) => a+b);
  assert.equal(vsota, 90);
  s.igra.forEach((x,i) => { if (!x) assert.equal(s.tocke[i],0); });
  if (s.lustik === L.NI){
    const v = s.stihi.flatMap(t => t.karte).filter(k => k !== L.NI);
    assert.equal(v.length, L.vsehKart(n)); assert.equal(new Set(v).size, v.length);
  }
  return {s, krogov};
}
const MOZ = [[1,1,1,1],[1,1,1,0],[1,0,1,1],[1,0,1,0],[1,1,0,0],[1,0,0,1]].map(a => a.map(Boolean));
let lustikov = 0; const kr = {};
for (let i = 0; i < 20000; i++){
  const m = MOZ[i%6]; let z; do z = Math.floor(nak()*4) & 3; while (!m[z]);
  const r = igra(m, z, [0,0,0,0]); if (r.s.lustik !== L.NI) lustikov++; kr[r.krogov] = (kr[r.krogov]||0)+1;
}
console.log('20000 iger brez napak; lustikov', lustikov, 'najvec dodatnih krogov', kr);
// ročni primeri: 7♥ za devetko prevzame, začetnik nadaljuje z drugo devetko
{ const c = (t,b) => L.TIPI.indexOf(t)*4+b;
  const kup = [c('9',0),c('7',0),c('9',1),c('K',0),c('Q',0),c('K',1),c('A',0),c('A',1)];
  for (let k = 0; k < 32; k++) if (!kup.includes(k)) kup.push(k);
  const s = L.novaIgra([true,true,false,false],0,kup);
  assert(!L.vrzi(s,1,c('7',0))); assert(L.vrzi(s,0,c('9',0))); assert.equal(s.faza,'met'); assert(L.vrzi(s,1,c('7',0)));
  assert.equal(s.faza,'naprej'); assert.equal(s.naPotezi,0); assert.equal(L.kdoPobere(s),1);
  assert(!L.vrzi(s,0,c('Q',0))); assert(L.vrzi(s,0,c('9',1))); assert(L.vrzi(s,1,c('K',0)));
  assert.equal(s.faza,'poberi'); assert.deepEqual(L.poberi(s),{kdo:0,vrednost:0}); assert.equal(L.stKart(s,0),4); assert.equal(L.stKart(s,1),4);
  const l = L.novaIgra([true,true,false,false],0,[c('8',0),c('K',0),c('8',1),c('K',1),c('8',2),c('Q',1),c('8',3),c('A',0)]);
  assert(L.imaLustik(l,0)); assert(!L.imaLustik(l,1)); console.log('rocni primeri v redu'); }
// kdo je boljši
for (const [ime,a,b] of [['srednja proti lahki',1,0],['tezka proti lahki',2,0],['tezka proti srednji',2,1]])
  for (const m of [MOZ[0],MOZ[3]]){
    let mi = 0, vsi = 0; const N = 300, t0 = Date.now();
    for (let i = 0; i < N; i++){ const j = m[1] ? i%4 : (i%2)*2, tez = [b,b,b,b]; tez[j] = a; let z = m[1] ? (i>>2)&3 : ((i>>1)&1)*2; mi += igra(m,z,tez).s.tocke[j]; vsi += 90; }
    console.log(ime, m.filter(Boolean).length+' igralci: tock na igro', (mi/N).toFixed(1), 'povprecje', 90/m.filter(Boolean).length, (Date.now()-t0)+' ms');
  }
