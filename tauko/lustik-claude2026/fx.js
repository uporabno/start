'use strict';
/* Lustik 2026: 3D animacije metanja, deljenja in pobiranja kart.
   Logike igre ne spreminja: ovije metode objekta window.game in animira kopije kart. */
(() => {
  const BACK = 'images/karte/hrbtna.png';
  const TILT_X = 24;                                  // enak naklon kot .center-area v fx.css
  const tilt = Array(16).fill(0);                     // zasuk karte na mizi: igralec + 4*krog
  const flying = Array(16).fill(false);
  const mesto = (p,r) => $(`#table-card${p} .card[data-krog="${r}"]`);
  const src = id => 'images/karte/karta-' + String(id).padStart(2,'0') + '.png';
  const rnd = (a,b) => a + Math.random()*(b-a);
  const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2;
  const easeOut = t => 1 - Math.pow(1-t,3);
  const lerp = (a,b,t) => a + (b-a)*t;
  const $ = s => document.querySelector(s);
  let layer;

  function center(el){
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width/2, y: r.top + r.height/2, w: r.width, h: r.height };
  }
  function scaleOfPage(){                             // koliko je stran povečana (zoom)
    const b = $('.game-board'); return b ? b.getBoundingClientRect().width / 830 : 1;
  }

  function makeCard(front, w){
    const h = w*96/71;
    const card = document.createElement('div'); card.className = 'fx-card';
    card.style.width = w+'px'; card.style.height = h+'px';
    card.innerHTML = '<div class="fx-inner"><img class="fx-face" src="'+(front||BACK)+'"><img class="fx-face fx-back" src="'+BACK+'"></div>';
    const shadow = document.createElement('div'); shadow.className = 'fx-shadow';
    shadow.style.width = w+'px'; shadow.style.height = h+'px';
    layer.append(shadow, card);
    return { card, shadow, inner: card.firstChild, w, h, remove(){ card.remove(); shadow.remove(); } };
  }

  /* from/to: {x,y,s,rz,rx,flip}; o: {dur, delay, arc, spin, lift, ease} */
  function fly(c, from, to, o){
    const N = 36, card = [], inner = [], shadow = [], e = o.ease || ease;
    for (let i=0;i<=N;i++){
      const t = i/N, k = e(t), air = Math.sin(Math.PI*k);
      const x = lerp(from.x,to.x,k), y = lerp(from.y,to.y,k) - (o.arc||0)*air;
      const s = lerp(from.s,to.s,k) * (1 + (o.lift||0)*air);
      const rz = lerp(from.rz||0,to.rz||0,k) + (o.spin||0)*air;
      const rx = lerp(from.rx||0,to.rx||0,k) + 22*air*(o.lift?1:0);
      card.push({ offset:t, transform:`translate(${x-c.w/2}px,${y-c.h/2}px) perspective(700px) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${s})` });
      inner.push({ offset:t, transform:`rotateY(${lerp(from.flip||0,to.flip||0,easeOut(Math.min(1,t*1.5)))}deg)` });
      const sy = lerp(from.y,to.y,k) + 6 + 30*air*(o.lift?1:0);
      shadow.push({ offset:t, opacity:.42 - .24*air, transform:`translate(${x-c.w/2+10*air}px,${sy-c.h/2}px) rotateZ(${rz}deg) scale(${lerp(from.s,to.s,k)*(1-.12*air)})` });
    }
    const opt = { duration:o.dur, delay:o.delay||0, fill:'both', easing:'linear' };
    c.inner.animate(inner, opt); c.shadow.animate(shadow, opt); c.card.animate(card, opt);
    // časovnik namesto animation.finished: zanesljivo tudi v zavihku v ozadju
    return new Promise(res => setTimeout(res, o.dur + (o.delay||0)));
  }

  function duration(game, factor, min, max){ return Math.max(min, Math.min(max, game.gameSpeed*factor)); }

  /* ---------- metanje karte ---------- */
  function throwCard(game, p, id, from){
    const real = $(`#table-card${p} .card[data-card-id="${id}"]`);
    if (!real || !from) return;
    const r = Number(real.dataset.krog), m = p+4*r, to = center(real), z = scaleOfPage(), w = 71*z;
    const side = p === 1 || p === 3;
    tilt[m] = rnd(-7,7);
    flying[m] = true; real.classList.add('fx-hidden'); real.style.transform = `rotate(${tilt[m]}deg)`;
    const c = makeCard(src(id), w);
    const startRz = side ? (p === 1 ? 90 : -90) : rnd(-4,4);
    const done = () => {
      flying[m] = false; c.remove();
      const now = mesto(p,r); if (now) now.classList.remove('fx-hidden');
    };
    fly(c,
      { x:from.x, y:from.y, s:1, rz:startRz, rx:0, flip: p === 0 ? 0 : 180 },
      { x:to.x, y:to.y, s:1, rz:tilt[m], rx:TILT_X, flip: p === 0 ? 0 : 360 },
      { dur: duration(game,.65,220,620), arc: 70*z, lift: .55, spin: rnd(-28,28) }
    ).then(done);
  }

  /* ---------- pobiranje štiha ---------- */
  function collectTrick(game, snap, winner){
    const z = scaleOfPage(), ind = $('#stih-indicator-'+winner), w = 71*z;
    const home = center($('#table-card'+winner));
    const pile = ind && ind.offsetWidth ? center(ind) : center($('#area-p'+winner));
    const hold = duration(game,.7,100,800), gather = duration(game,.3,90,320), away = duration(game,.55,140,520);
    snap.forEach((s,i) => {
      const c = makeCard(s.img, w);
      if (s.win){ c.card.classList.add('fx-win'); c.card.style.zIndex = 2; }
      const a = { x:s.x, y:s.y, s:1, rz:s.rz, rx:TILT_X, flip:0 };
      const big = s.win ? {...a, s:1.14} : a;
      const mid = { x:home.x + rnd(-5,5), y:home.y + rnd(-5,5), s:1, rz:rnd(-14,14), rx:TILT_X, flip:180 };
      const end = { x:pile.x, y:pile.y, s: Math.min(pile.w, pile.h*71/96)/w || .5, rz:rnd(-6,6), rx:0, flip:180 };
      fly(c, a, big, { dur:hold })
        .then(() => fly(c, big, mid, { dur:gather, delay:i*25, arc:22*z }))
        .then(() => fly(c, mid, end, { dur:away, delay:i*30, arc:55*z, spin: rnd(-40,40) }))
        .then(() => {
          c.remove();
          if (i === snap.length-1 && ind){ ind.classList.remove('fx-bump'); void ind.offsetWidth; ind.classList.add('fx-bump'); }
        });
    });
  }

  /* ---------- deljenje ---------- */
  function handIds(p){ return new Set([...document.querySelectorAll('#cards-player'+p+' .card')].map(e => e.dataset.cardId)); }
  function dealCards(fresh){
    const deck = center($('.kupec-panel-stack')), z = scaleOfPage(), w = 71*z;
    fresh.forEach(({el,p},i) => {
      const to = center(el), side = p === 1 || p === 3;
      el.classList.add('fx-hidden');
      const c = makeCard(p === 0 ? src(el.dataset.cardId) : null, w);
      const show = () => { c.remove(); el.classList.remove('fx-hidden'); };
      fly(c,
        { x:deck.x, y:deck.y, s:1, rz:90+rnd(-6,6), rx:0, flip:180 },
        { x:to.x, y:to.y, s:1, rz: side ? (p === 1 ? 90 : -90) : 0, rx:0, flip: p === 0 ? 0 : 180 },
        { dur:380, delay:i*55, arc:45*z, lift:.3, spin: rnd(-60,60) }
      ).then(show);
    });
  }

  /* ---------- priklop na igro ---------- */
  function hook(game){
    layer = document.createElement('div'); layer.id = 'fx-layer';
    document.documentElement.appendChild(layer);        // izven <body>, da zoom ne premakne koordinat

    const play = game.handleCardPlay.bind(game);
    game.handleCardPlay = function(p, id){
      const el = $(`#cards-player${p} .card[data-card-id="${id}"]`) || $(`#cards-player${p} .card`);
      const from = el ? center(el) : null;
      play(p, id);
      // zavrnjena poteza: karta je še vedno v roki in ni na mizi
      if (p === 0 && el && el.isConnected){ el.classList.remove('fx-deny'); void el.offsetWidth; el.classList.add('fx-deny'); return; }
      throwCard(game, p, id, from);
    };

    const table = game.updateTableCards.bind(game);
    game.updateTableCards = function(){
      table();
      for (let r=0;r<4;r++) for (let p=0;p<4;p++){
        const c = mesto(p,r), m = p+4*r;
        if (!c){ flying[m] = false; continue; }
        c.style.transform = `rotate(${tilt[m]}deg)`;
        if (flying[m]) c.classList.add('fx-hidden');
      }
    };

    const trick = game.board_Obdelaj_Stih.bind(game);
    game.board_Obdelaj_Stih = function(){
      const snap = [], s = game.s, kdo = Lustik.kdoPobere(s);
      for (let r=0;r<4;r++) for (let i=0;i<4;i++){       // po vrsti, kot so bile vržene
        const p = (s.zacel+i)%4, c = mesto(p,r);
        if (c){ const m = center(c); snap.push({ p, img:src(c.dataset.cardId), x:m.x, y:m.y, rz:tilt[p+4*r], drzi:Lustik.drzi(s, Number(c.dataset.cardId)) }); }
      }
      const zadnja = snap.filter(k => k.p === kdo && k.drzi).pop();   // karta, ki je dobila štih
      if (zadnja) zadnja.win = true;
      trick();
      const arrow = $('.puscica.visible');
      if (!arrow || !snap.length) return;
      collectTrick(game, snap, Number(arrow.id.split('-')[1]));
    };

    const display = game.updateDisplay.bind(game);
    game.updateDisplay = function(){
      const before = [0,1,2,3].map(handIds);
      display();
      const fresh = [];
      for (let p=0;p<4;p++)
        document.querySelectorAll('#cards-player'+p+' .card').forEach(el => { if (!before[p].has(el.dataset.cardId)) fresh.push({el,p}); });
      // deli krožno: po ena karta vsakemu igralcu
      const nth = [0,0,0,0];
      fresh.forEach(f => f.n = nth[f.p]++);
      fresh.sort((a,b) => a.n-b.n || a.p-b.p);
      if (fresh.length > 1) dealCards(fresh);
    };
  }

  document.addEventListener('DOMContentLoaded', () => { if (window.game) hook(window.game); });
})();
