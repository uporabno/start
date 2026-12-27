'use strict';
/* The Addams Family – labirint s škatlami (prepis iz Scratcha v HTML5 canvas).
   Mreža 6 vrstic x 7 stolpcev; vhod levo in izhod desno v 3. vrstici (indeks 2). */
(() => {
  const ROWS = 6, COLS = 7, CELL = 40, ENTRY_ROW = 2;
  const OX = 80, OY = 40;                       // središče celice (0,0) v logičnih px (400x280)
  const MOVE_MS = 150, BUMP_MS = 120;
  const DIRS = { u:[-1,0], d:[1,0], l:[0,-1], r:[0,1] };
  const $ = id => document.getElementById(id);
  const cv = $('board'), ctx = cv.getContext('2d');

  /* ---------- shramba ---------- */
  const store = {
    get(k, def){ try { const v = localStorage.getItem('addams.'+k); return v===null?def:JSON.parse(v); } catch(e){ return def; } },
    set(k, v){ try { localStorage.setItem('addams.'+k, JSON.stringify(v)); } catch(e){} }
  };
  const save = { level: store.get('level',1), char: store.get('char','lurch'), best: store.get('best',{}),
                 music: store.get('music',1), sound: store.get('sound',true) };

  /* ---------- slike ---------- */
  const IMGS = {};
  function loadImgs(){
    const names = ['floor','box'];
    for (const c of ['gomez','tish','lurch']) for (const d of 'rdlu') for (const f of '12') names.push(`${c}-${d}${f}`);
    for (let i=1;i<=6;i++) names.push('dynamite-'+i);
    return Promise.all(names.map(n => new Promise(res => {
      const im = new Image(); im.onload = im.onerror = () => res(); im.src = `img/${n}.png`; IMGS[n] = im;
    })));
  }

  /* ---------- zvok ---------- */
  const SFX = {};
  ['step','push','wall','win','cheer','ohoh','pop','hit','bomb1','bomb2','bomb3'].forEach(n => { const a = new Audio(`audio/${n==='push'?'push':n}.wav`); a.preload='auto'; SFX[n]=a; });
  function play(n, vol=1){
    if (!save.sound || !SFX[n]) return;
    const a = SFX[n].cloneNode(); a.volume = vol; a.play().catch(()=>{});
  }
  const MUSIC = [null, new Audio('audio/music-classic.mp3'), new Audio('audio/music-modern.mp3')];
  const MUSIC_NAMES = ['Brez', 'Klasična', 'Moderna'];
  MUSIC.forEach(m => { if (m){ m.loop = true; m.volume = .45; } });
  function applyMusic(){
    MUSIC.forEach((m,i) => { if (m && i !== save.music) m.pause(); });
    const m = MUSIC[save.music]; if (m) m.play().catch(()=>{});
    $('musicLbl').textContent = MUSIC_NAMES[save.music];
  }

  /* ---------- stanje igre ---------- */
  let level = 1, boxes, pr, pc, facing = 'r', moves = 0, history = [], queue = [];
  let anim = null, bump = null, won = false, started = false, walkFlip = false;

  function loadLevel(n, keepToast){
    level = Math.max(1, Math.min(LEVELS.length, n)); save.level = level; store.set('level', level);
    const s = LEVELS[level-1];
    boxes = Array.from({length:ROWS}, (_, r) => Array.from({length:COLS}, (_, c) => s[r*COLS+c] === '1'));
    pr = ENTRY_ROW; pc = -1; facing = 'r'; moves = 0; history = []; queue = []; anim = null; bump = null; won = false;
    hud(); if (!keepToast) toast('');
  }
  const inGrid = (r,c) => r>=0 && r<ROWS && c>=0 && c<COLS;
  const isGate = (r,c) => r===ENTRY_ROW && (c===-1 || c===COLS);

  function hud(){
    $('hudLevel').textContent = level;
    $('hudMoves').textContent = moves;
    const b = save.best[level];
    $('hudBest').textContent = b ? 'rekord ' + b : '';
    $('btnUndo').disabled = !history.length;
  }

  /* ---------- poteza ---------- */
  function tryMove(d){
    if (anim || won || !started) return false;
    facing = d;
    const [dr,dc] = DIRS[d], tr = pr+dr, tc = pc+dc;
    let ok = false, pushed = null;
    if (isGate(tr,tc)) ok = true;
    else if (inGrid(tr,tc)) {
      if (!boxes[tr][tc]) ok = true;
      else {
        const br = tr+dr, bc = tc+dc;
        if (inGrid(br,bc) && !boxes[br][bc]) { ok = true; pushed = {fr:tr, fc:tc, tr:br, tc:bc}; }
      }
    }
    if (!ok) { bump = {t0:performance.now(), d}; play('wall'); return false; }
    history.push({boxes: boxes.map(r => r.slice()), pr, pc, facing: d, moves});
    anim = {t0: performance.now(), fr:pr, fc:pc, tr, tc, pushed};
    walkFlip = !walkFlip;
    play(pushed ? 'push' : 'step', pushed ? .5 : .7);
    return true;
  }

  function finishMove(){
    const a = anim; anim = null;
    if (a.pushed){ boxes[a.pushed.fr][a.pushed.fc] = false; boxes[a.pushed.tr][a.pushed.tc] = true; }
    pr = a.tr; pc = a.tc; moves++;
    hud();
    if (pc === COLS && pr === ENTRY_ROW) levelDone();
  }

  function levelDone(){
    won = true; queue = [];
    const b = save.best[level];
    const rec = !b || moves < b;
    if (rec){ save.best[level] = moves; store.set('best', save.best); }
    play('win');
    if (level % 10 === 0) setTimeout(() => play('cheer'), 300);
    const last = level >= LEVELS.length;
    toast(last ? 'Vse stopnje rešene! 🎉' : `Stopnja ${level} končana · ${moves} potez${rec ? ' · nov rekord!' : ''}`, 1400);
    setTimeout(() => { if (!last) loadLevel(level+1, true); else loadLevel(1); }, 1500);
  }

  function undo(){
    if (anim || won || !history.length) return;
    const h = history.pop();
    boxes = h.boxes; pr = h.pr; pc = h.pc; facing = h.facing; moves = h.moves; queue = [];
    play('pop'); hud();
  }

  function restart(){
    const frames = [2,3,4,5,6,1], snd = ['bomb1','bomb2','bomb2',null,'bomb3',null];
    const img = $('dynImg'); let i = 0;
    $('btnRestart').disabled = true;
    (function step(){
      img.src = `img/dynamite-${frames[i]}.png`; if (snd[i]) play(snd[i]);
      if (++i < frames.length) setTimeout(step, i===5 ? 400 : 90);
      else { $('btnRestart').disabled = false; }
    })();
    setTimeout(() => loadLevel(level), 400);
  }

  /* ---------- vnos ---------- */
  const KEYS = { ArrowUp:'u', ArrowDown:'d', ArrowLeft:'l', ArrowRight:'r', w:'u', s:'d', a:'l', d:'r', W:'u', S:'d', A:'l', D:'r' };
  function enqueue(d){ if (queue.length < 2) queue.push(d); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!started) { if (e.key === 'Enter') startGame(); return; }
    if ($('levelsDlg').classList.contains('show')) { if (e.key === 'Escape') toggleLevels(false); return; }
    const d = KEYS[e.key];
    if (d){ e.preventDefault(); enqueue(d); }
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
    else if (e.key === 'r' || e.key === 'R') restart();
    else if (e.key === 'l' || e.key === 'L') toggleLevels(true);
    else if (e.key === 'm' || e.key === 'M') cycleMusic();
  });
  // poteg s prstom / miško
  let sw = null;
  cv.addEventListener('pointerdown', e => { sw = {x:e.clientX, y:e.clientY}; });
  addEventListener('pointerup', e => {
    if (!sw) return;
    const dx = e.clientX-sw.x, dy = e.clientY-sw.y; sw = null;
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 24) return;
    enqueue(Math.abs(dx) > Math.abs(dy) ? (dx>0?'r':'l') : (dy>0?'d':'u'));
  });
  document.querySelectorAll('#dpad button').forEach(b => {
    let rep = null;
    const go = () => enqueue(b.dataset.d);
    b.addEventListener('pointerdown', e => { e.preventDefault(); go(); rep = setInterval(go, 170); });
    ['pointerup','pointerleave','pointercancel'].forEach(ev => b.addEventListener(ev, () => { clearInterval(rep); }));
  });

  /* ---------- UI ---------- */
  let toastT = null;
  function toast(msg, ms=1800){
    const t = $('toast'); clearTimeout(toastT);
    if (!msg){ t.classList.remove('on'); return; }
    t.textContent = msg; t.classList.add('on'); toastT = setTimeout(() => t.classList.remove('on'), ms);
  }
  function cycleMusic(){ save.music = (save.music+1) % 3; store.set('music', save.music); applyMusic(); }
  $('btnMusic').onclick = cycleMusic;
  $('btnSound').onclick = () => { save.sound = !save.sound; store.set('sound', save.sound); $('btnSound').classList.toggle('off', !save.sound); play('pop'); };
  $('btnUndo').onclick = undo;
  $('btnRestart').onclick = restart;
  $('btnLevels').onclick = () => toggleLevels(true);
  $('btnCloseLevels').onclick = () => toggleLevels(false);
  $('btnChar').onclick = () => { $('intro').classList.add('show'); started = false; };

  function buildLevelGrid(){
    const g = $('levelGrid'); g.innerHTML = '';
    for (let i=1;i<=LEVELS.length;i++){
      const b = document.createElement('button'); b.textContent = i;
      if (save.best[i]) b.classList.add('done');
      if (i === level) b.classList.add('cur');
      b.onclick = () => { toggleLevels(false); loadLevel(i); play('pop'); };
      g.appendChild(b);
    }
  }
  function toggleLevels(on){
    if (on){ buildLevelGrid(); $('levelsDlg').classList.add('show');
      const cur = $('levelGrid').querySelector('.cur'); if (cur) cur.scrollIntoView({block:'center'}); }
    else $('levelsDlg').classList.remove('show');
  }

  /* ---------- začetni zaslon ---------- */
  const charCanvases = [...document.querySelectorAll('.char')];
  function selectChar(c){
    save.char = c; store.set('char', c);
    charCanvases.forEach(b => b.classList.toggle('sel', b.dataset.c === c));
  }
  charCanvases.forEach(b => b.onclick = () => { selectChar(b.dataset.c); play('pop'); });
  let introFrame = 1;
  setInterval(() => {
    introFrame = introFrame === 1 ? 2 : 1;
    charCanvases.forEach(b => {
      const c = b.querySelector('canvas').getContext('2d'); c.clearRect(0,0,160,160);
      const im = IMGS[`${b.dataset.c}-d${b.classList.contains('sel') ? introFrame : 1}`];
      if (im && im.width) c.drawImage(im, 0, 0, 160, 160);
    });
  }, 450);
  function startGame(){
    if (started) return;
    started = true; $('intro').classList.remove('show');
    play('pop'); applyMusic(); hud();
  }
  $('btnPlay').onclick = startGame;

  /* ---------- risanje ---------- */
  function sprite(name, cx, cy){
    const im = IMGS[name]; if (!im || !im.width) return;
    const w = im.width/2, h = im.height/2;          // izvirne slike so 2x
    ctx.drawImage(im, cx - w/2, cy - h/2, w, h);
  }
  const cellX = c => OX + c*CELL, cellY = r => OY + r*CELL;
  const mix = (a,b,t) => a + (b-a)*t;

  function frame(now){
    ctx.setTransform(2,0,0,2,0,0); ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0,0,400,280);
    const im = IMGS.floor; if (im && im.width) ctx.drawImage(im, 8, 8, 384, 264);
    ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
    const tile = (r,c) => { ctx.fillRect(cellX(c)-19, cellY(r)-19, 38, 38); ctx.strokeRect(cellX(c)-19.5, cellY(r)-19.5, 39, 39); };
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) tile(r,c);
    tile(ENTRY_ROW,-1); tile(ENTRY_ROW,COLS);

    let t = 0;
    if (anim){ t = Math.min(1, (now-anim.t0)/MOVE_MS); }
    // škatle
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++){
      if (!boxes[r][c]) continue;
      let x = cellX(c), y = cellY(r);
      if (anim && anim.pushed && anim.pushed.fr===r && anim.pushed.fc===c){
        x = mix(cellX(c), cellX(anim.pushed.tc), t); y = mix(cellY(r), cellY(anim.pushed.tr), t);
      }
      ctx.save(); ctx.shadowColor='rgba(0,0,0,.45)'; ctx.shadowBlur=4; ctx.shadowOffsetY=2;
      sprite('box', x, y); ctx.restore();
    }
    // igralec
    let px = cellX(pc), py = cellY(pr), f = 1;
    if (anim){ px = mix(cellX(anim.fc), cellX(anim.tc), t); py = mix(cellY(anim.fr), cellY(anim.tr), t); f = t < .5 ? 2 : 1; }
    if (bump){
      const bt = (now-bump.t0)/BUMP_MS;
      if (bt >= 1) bump = null;
      else { const k = Math.sin(bt*Math.PI)*4, [dr,dc] = DIRS[bump.d]; px += dc*k; py += dr*k; }
    }
    ctx.save(); ctx.fillStyle='rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(px, py+15, 12, 4, 0, 0, 7); ctx.fill(); ctx.restore();
    sprite(`${save.char}-${facing}${f}`, px, py);

    // izhod – utripajoča puščica
    if (!won){
      ctx.save(); ctx.globalAlpha = .55 + .35*Math.sin(now/260); ctx.fillStyle = '#ffcf3f'; ctx.font = 'bold 16px Georgia';
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('▶', cellX(COLS), cellY(ENTRY_ROW)); ctx.restore();
    }

    // vrsta čakajočih potez
    if (!anim && !won && started && queue.length){ tryMove(queue.shift()); }
    else if (anim && t >= 1){ finishMove(); if (queue.length && !won) tryMove(queue.shift()); }
    requestAnimationFrame(frame);
  }

  /* ---------- zagon ---------- */
  $('btnSound').classList.toggle('off', !save.sound);
  $('musicLbl').textContent = MUSIC_NAMES[save.music];
  loadLevel(save.level, true);
  selectChar(save.char);
  loadImgs().then(() => {
    // Če glasba ni dovoljena brez geste, jo sprožimo ob prvem kliku (Igraj).
    requestAnimationFrame(frame);
  });
  document.addEventListener('visibilitychange', () => {
    const m = MUSIC[save.music]; if (!m) return;
    if (document.hidden) m.pause(); else if (started) m.play().catch(()=>{});
  });
})();
