'use strict';
/* Lustik 2026: pravila igre in računalniški igralci, po Delphi izvirniku iz 2011 (uRules, uUtil, uThink, uBoard).
   Brez izrisa: stran (index.html) in testi (__test_uporablja_claude__) uporabljajo isti pogon.
   Karta je število 0..35: tip = karta >> 2, barva = karta & 3. */
const Lustik = (() => {
  const NI = -1;
  const T7 = 0, TA = 1, T10 = 2;                      // tipi: 7 A 10 K Q J 9 8 6
  const TIPI = ['7','A','10','K','Q','J','9','8','6'];
  const BARVE = ['♥','♠','♦','♣'];
  const IME_BARVE = ['Srce','Pik','Karo','Križ'];
  const tip = k => k >> 2, barva = k => k & 3;
  const polna = k => tip(k) === TA || tip(k) === T10; // edini karti, ki kaj štejeta
  const vrednost = k => k !== NI && polna(k) ? 10 : 0;
  const pomembnost = k => tip(k) === T7 ? 2 : polna(k) ? 1 : 0;
  const opis = k => IME_BARVE[barva(k)] + ' ' + TIPI[tip(k)];
  const vsehKart = n => n === 3 ? 36 : 32;            // pri treh igralcih so zraven še šestice

  function premesaj(a, nak = Math.random){
    for (let i = a.length-1; i > 0; i--){ const j = Math.floor(nak()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; }
    return a;
  }
  const noviKup = (n, nak) => premesaj(Array.from({length: vsehKart(n)}, (_,i) => i), nak);

  /* faza: 'met' (naPotezi vrže karto), 'naprej' (kdor je začel, se odloči, ali gre še en krog),
           'poberi' (štih je zaključen), 'konec' */
  function novaIgra(igra, zacel, kup){
    const s = { n: igra.filter(Boolean).length, igra: [...igra], kup: [...kup], poz: 0,
      roke: [0,1,2,3].map(() => [NI,NI,NI,NI]), miza: Array(16).fill(NI), krog: 0,
      zacel, naPotezi: zacel, vrgel: [false,false,false,false], faza: 'met',
      tocke: [0,0,0,0], stStihov: [0,0,0,0], zunaj: Array(9).fill(0), stihi: [], lustik: NI };
    dodeli(s, zacel);
    return s;
  }
  const kopija = s => ({ ...s, roke: s.roke.map(r => r.slice()), miza: s.miza.slice(), vrgel: s.vrgel.slice(),
    tocke: s.tocke.slice(), stStihov: s.stStihov.slice(), zunaj: s.zunaj.slice(), stihi: null });

  const naKupu = s => s.kup.length - s.poz;
  const stKart = (s,p) => { let n = 0; for (const k of s.roke[p]) if (k !== NI) n++; return n; };
  const stTipa = (s,p,t) => { let n = 0; for (const k of s.roke[p]) if (k !== NI && tip(k) === t) n++; return n; };
  function naslednji(s,p){ do p = (p+1) & 3; while (!s.igra[p]); return p; }

  // Dopolni roke do štirih kart, po ena karta naokrog; če je kart premalo, dobijo vsi enako.
  function dodeli(s, od){
    const krogov = Math.min(4 - stKart(s,od), Math.floor(naKupu(s)/s.n));
    for (let k = 0; k < krogov; k++)
      for (let i = 0; i < 4; i++){
        const p = (od+i) & 3;
        if (s.igra[p]) s.roke[p][s.roke[p].indexOf(NI)] = s.kup[s.poz++];
      }
    return krogov;
  }

  // Štih dobi zadnji, ki vrže enako karto kot je prva ali sedmico.
  function kdoPobere(s){
    const t = tip(s.miza[s.zacel]); let kdo = s.zacel;
    for (let r = 0; r <= s.krog; r++) for (let i = 0; i < 4; i++){
      const p = (s.zacel+i) & 3, k = s.miza[p+4*r];
      if (k !== NI && (tip(k) === t || tip(k) === T7)) kdo = p;
    }
    return kdo;
  }
  const drzi = (s,k) => tip(k) === T7 || tip(k) === tip(s.miza[s.zacel]);
  // V prvem krogu sme vsak vreči karkoli; za dodatni krog je treba enako karto kot na začetku ali 7.
  const smeVreci = (s,p,k) => s.faza === 'naprej' ? p === s.zacel && drzi(s,k) : s.faza === 'met';
  const dovoljene = (s,p) => s.roke[p].filter(k => k !== NI && smeVreci(s,p,k));

  function imaLustik(s,p){
    const r = s.roke[p], t = tip(r[0]);
    return r[0] !== NI && r[1] !== NI && r[2] !== NI && r[3] !== NI && tip(r[1]) === t && tip(r[2]) === t && tip(r[3]) === t;
  }
  function razglasiLustik(s,p){ s.tocke = [0,0,0,0]; s.tocke[p] = 90; s.lustik = p; s.faza = 'konec'; }

  function vrzi(s,p,k){
    if (p !== s.naPotezi || !s.roke[p].includes(k) || !smeVreci(s,p,k)) return false;
    if (s.faza === 'naprej'){ s.krog++; s.vrgel = [false,false,false,false]; s.faza = 'met'; }
    s.roke[p][s.roke[p].indexOf(k)] = NI;
    s.miza[p+4*s.krog] = k;
    s.vrgel[p] = true;
    s.naPotezi = naslednji(s,p);
    if (s.vrgel[s.naPotezi]){                          // krog je zaključen
      s.naPotezi = s.zacel;
      const lahko = kdoPobere(s) !== s.zacel && s.roke[s.zacel].some(x => x !== NI && drzi(s,x));
      s.faza = lahko ? 'naprej' : 'poberi';
    }
    return true;
  }
  function neNaprej(s){ if (s.faza === 'naprej') s.faza = 'poberi'; }

  function poberi(s){
    const kdo = kdoPobere(s); let v = 0;
    for (const k of s.miza) if (k !== NI){ v += vrednost(k); s.zunaj[tip(k)]++; }
    if (s.stihi) s.stihi.push({ zacel: s.zacel, pobral: kdo, vrednost: v, karte: s.miza.slice() });
    s.tocke[kdo] += v; s.stStihov[kdo]++;
    s.miza = Array(16).fill(NI); s.krog = 0; s.vrgel = [false,false,false,false];
    s.zacel = s.naPotezi = kdo; s.faza = 'met';
    dodeli(s, kdo);
    if (stKart(s,kdo) === 0){ s.tocke[kdo] += 10; s.faza = 'konec'; }
    return { kdo, vrednost: v };
  }
  function zmagovalci(s){
    const m = Math.max(...s.tocke.filter((_,i) => s.igra[i]));
    return [0,1,2,3].filter(i => s.igra[i] && s.tocke[i] === m);
  }

  /* ---------- igralec po pravilih iz Delphija (uThink.pas) ---------- */
  const najdi = (r,f) => { for (const k of r) if (k !== NI && f(k)) return k; return NI; };
  function polniTip(s,p,obratno){
    const a = stTipa(s,p,TA), d = stTipa(s,p,T10);
    if (obratno){ if (!d) return TA; if (!a) return T10; }
    const vec10 = d !== a ? d > a : s.zunaj[T10] > s.zunaj[TA];
    return vec10 !== !!obratno ? T10 : TA;
  }
  function klasicna(s,p){
    const r = s.roke[p]; let k;
    if (s.faza === 'naprej'){                          // dodatni krog: enaka karta kot na začetku, sicer 7
      const t = tip(s.miza[s.zacel]);
      k = najdi(r, x => tip(x) === t);
      return k !== NI ? k : najdi(r, x => tip(x) === T7);
    }
    const prva = s.miza[s.zacel];
    if (p === s.zacel && s.krog === 0){
      k = najdi(r, x => pomembnost(x) === 0 && stTipa(s,p,tip(x)) > 1); if (k !== NI) return k;
      k = najdi(r, x => pomembnost(x) === 0); if (k !== NI) return k;
      const t = polniTip(s,p,false);
      k = najdi(r, x => tip(x) === t); if (k !== NI) return k;
      return najdi(r, () => true);
    }
    if (tip(prva) !== T7){ k = najdi(r, x => tip(x) === tip(prva)); if (k !== NI) return k; }
    k = najdi(r, x => pomembnost(x) === 0 && stTipa(s,p,tip(x)) === 1); if (k !== NI) return k;
    k = najdi(r, x => pomembnost(x) === 0); if (k !== NI) return k;
    if (pomembnost(prva) === 1){ k = najdi(r, x => tip(x) === T7); if (k !== NI) return k; }
    if (pomembnost(prva) === 0){ const t = polniTip(s,p,true); k = najdi(r, x => tip(x) === t); if (k !== NI) return k; }
    k = najdi(r, x => tip(x) === T7); if (k !== NI) return k;
    const t = polniTip(s,p,true);
    return najdi(r, x => tip(x) === t);
  }
  function klasicnaNaprej(s,p){
    if (stTipa(s,p,tip(s.miza[s.zacel])) > 0) return true;
    return stTipa(s,p,T7) > 0 && s.miza.some(k => k !== NI && polna(k));
  }
  // Ena poteza: karta ali NI (ne gre naprej).
  const klasicnaPoteza = (s,p) => s.faza === 'naprej' && !klasicnaNaprej(s,p) ? NI : klasicna(s,p);

  function izvedi(s,p,k){ if (k === NI) neNaprej(s); else vrzi(s,p,k); }
  function doKonca(s){
    while (s.faza !== 'konec'){
      if (s.faza === 'poberi'){ poberi(s); continue; }
      const p = s.naPotezi;
      if (s.faza === 'met' && imaLustik(s,p)){ razglasiLustik(s,p); break; }
      izvedi(s, p, klasicnaPoteza(s,p));
    }
  }

  /* ---------- igralec, ki preigra možnosti ----------
     Ve samo to, kar bi vedel človek: svoje karte, karte na mizi in že pobrane štihe. Neznane karte
     večkrat naključno razdeli, vsako svojo potezo odigra do konca in izbere tisto z največ točkami. */
  function neznane(s,p){
    const videl = new Uint8Array(36);
    for (const k of s.roke[p]) if (k !== NI) videl[k] = 1;
    for (const k of s.miza) if (k !== NI) videl[k] = 1;
    for (const st of s.stihi) for (const k of st.karte) if (k !== NI) videl[k] = 1;
    const a = []; for (let k = 0; k < s.kup.length; k++) if (!videl[k]) a.push(k);
    return a;
  }
  function pametnaPoteza(s,p,poskusov,nak = Math.random){
    const moznosti = [], tipi = new Set();
    for (const k of dovoljene(s,p)) if (!tipi.has(tip(k))){ tipi.add(tip(k)); moznosti.push(k); } // barva ne šteje
    if (s.faza === 'naprej') moznosti.push(NI);
    if (moznosti.length === 1) return moznosti[0];
    const vsota = moznosti.map(() => 0), a = neznane(s,p), drugi = [0,1,2,3].filter(i => i !== p && s.igra[i]);
    for (let v = 0; v < poskusov; v++){
      premesaj(a, nak);
      const svet = kopija(s); let j = 0;
      for (const i of drugi) for (let k = 0; k < 4; k++) if (svet.roke[i][k] !== NI) svet.roke[i][k] = a[j++];
      svet.kup = s.kup.slice(0, s.poz).concat(a.slice(j));
      moznosti.forEach((k,m) => { const t = kopija(svet); izvedi(t,p,k); doKonca(t); vsota[m] += t.tocke[p]; });
    }
    return moznosti[vsota.indexOf(Math.max(...vsota))];
  }
  // tezavnost: 0 lahka (pravila iz leta 2011), 1 srednja, 2 težka
  const POSKUSOV = [0, 12, 150];
  const poteza = (s,p,tezavnost,nak) => tezavnost > 0 ? pametnaPoteza(s,p,POSKUSOV[tezavnost],nak) : klasicnaPoteza(s,p);

  return { NI, TIPI, BARVE, tip, barva, vrednost, opis, vsehKart, noviKup, novaIgra, naKupu, stKart, naslednji, kdoPobere, drzi,
    smeVreci, dovoljene, imaLustik, razglasiLustik, vrzi, neNaprej, poberi, zmagovalci, klasicnaPoteza, pametnaPoteza, poteza, izvedi };
})();
if (typeof module !== 'undefined') module.exports = Lustik;
