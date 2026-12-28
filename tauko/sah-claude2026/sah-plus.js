'use strict';
/* Ratež šah 2026 – dopolnitve razreda ChessGame iz sah.html.
   chess.js je edini vir resnice: šahovnica, zgodovina in ujete figure se izpeljejo iz njega. */
(() => {
    const G = ChessGame.prototype;
    const orig = {};
    ['init', 'startNewGame', 'renderBoard', 'updateAIAnalysis', 'requestAIAnalysis'].forEach(n => orig[n] = G[n]);
    const SAVE = 'sah2026';
    const $ = id => document.getElementById(id);
    const squareEl = pos => document.querySelector(`.square[data-pos="${pos}"]`);
    const opts = { sound: localStorage.getItem(SAVE + '.zvok') !== '0' };

    /* ---------- zvok (sintetiziran, brez datotek) ---------- */
    let audio;
    function tone(freq, dur, type = 'triangle', vol = .18, delay = 0) {
        if (!opts.sound) return;
        try {
            audio = audio || new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state === 'suspended') audio.resume();
            const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
            o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .6, t + dur);
            g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
            o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
        } catch (e) { /* brez zvoka */ }
    }
    const sounds = {
        move: () => tone(420, .07),
        capture: () => { tone(160, .14, 'square', .14); tone(320, .08, 'triangle', .14, .02); },
        check: () => { tone(880, .12); tone(660, .16, 'triangle', .18, .11); },
        end: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .2, i * .13))
    };

    /* ---------- pomožne ---------- */
    G.isComputer = function (color = this.currentTurn) {
        return this.gameMode === 'cvc' || (color === 'white' ? this.gameMode === 'cvp' : this.gameMode === 'pvc');
    };
    G.pastFens = function () {
        const c = new Chess(), fens = [c.fen()];
        this.chess.history().forEach(san => { c.move(san); fens.push(c.fen()); });
        return fens;
    };
    G.info = function (text) { $('statusInfo').textContent = text; };

    /* ---------- AI worker ---------- */
    G.initAIWorker = function () {
        try {
            const code = sahEngine.toString() + '\nsahEngine(self);';
            const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
            const post = w.postMessage.bind(w);
            w.postMessage = data => {
                this.analysisFen = data.fen;
                post({ ...data, past: this.pastFens(), weaken: this.isComputer() });
            };
            w.onmessage = e => {
                const d = e.data;
                if (d.analysisId !== this.currentAnalysisId) return;
                if (d.type === 'LEVEL_RESULT') {
                    const move = new Chess(this.analysisFen).move(d.move);
                    if (!move) return;
                    this.updateAIAnalysis(d.level, move.san, d.ocena, d.cas_ms);
                    this.info(`AI računa … stopnja ${d.level}/6`);
                } else {
                    this.aiBusy = false;
                    if (d.type === 'ERROR') console.error('AI napaka:', d.error);
                    else this.info(this.gameOverText() || 'Pripravljen');
                }
            };
            this.aiWorker = w;
        } catch (error) {
            console.warn('Web Worker ne deluje:', error);
            this.aiWorker = null;
        }
    };

    G.requestAIAnalysis = function () {
        const over = this.gameOverText();
        if (over || (this.paused && this.isComputer())) {
            this.currentAnalysisId++;
            this.info(over || 'Pavzirano');
            return;
        }
        this.hintSan = null;
        this.drawArrow();
        orig.requestAIAnalysis.call(this);
    };

    G.updateAIAnalysis = function (level, poteza, ocena, ...rest) {
        orig.updateAIAnalysis.call(this, level, poteza, ocena, ...rest);
        if (Math.abs(ocena) > 900) {
            const color = this.currentTurn === 'white' ? 'White' : 'Black';
            $(`aiScore${color}${level}`).textContent = ocena > 0 ? '+mat' : '−mat';
        }
        if (!this.isComputer()) { this.hintSan = poteza; this.drawArrow(); }
        if (this.forcePending && this.aiBest) this.playBest();
    };

    G.showNames = function () {
        $('whitePlayerName').textContent = this.playerNames.white;
        $('blackPlayerName').textContent = this.playerNames.black;
    };

    /* ---------- stanje in poteze ---------- */
    G.sync = function () {
        this.board = this.chess.board().map(row => row.map(p => !p ? ' ' : p.color === 'w' ? p.type.toUpperCase() : p.type));
        this.currentTurn = this.chess.turn() === 'w' ? 'white' : 'black';
        this.moveHistory = this.chess.history({ verbose: true });
        this.capturedWhite = this.moveHistory.filter(m => m.captured && m.color === 'w').map(m => m.captured);
        this.capturedBlack = this.moveHistory.filter(m => m.captured && m.color === 'b').map(m => m.captured.toUpperCase());
        const list = $('moveList');
        list.innerHTML = '<li>Igra se je začela</li>';
        for (let i = 0; i < this.moveHistory.length; i += 2) {
            const li = document.createElement('li');
            li.textContent = `${i / 2 + 1}. ${this.moveHistory[i].san.padEnd(8, ' ')} ${this.moveHistory[i + 1]?.san || ''}`;
            list.appendChild(li);
        }
        list.scrollTop = list.scrollHeight;
        this.selectedSquare = null;
        this.renderBoard();
        document.querySelectorAll('.square').forEach(s => s.classList.remove('selected', 'valid-move'));
        this.updateCapturedPieces();
        this.updateButtons();
        this.showNames();
    };

    G.renderBoard = function () {
        orig.renderBoard.call(this);
        document.querySelectorAll('.square').forEach(s => s.classList.remove('last-move', 'in-check'));
        const last = this.chess.history({ verbose: true }).pop();
        if (last) [last.from, last.to].forEach(p => squareEl(p).classList.add('last-move'));
        if (this.chess.in_check()) {
            const king = this.chess.turn() === 'w' ? 'K' : 'k';
            const piece = document.querySelector(`.piece[data-piece="${king}"]`);
            if (piece) piece.parentElement.classList.add('in-check');
        }
    };

    function slide(from, to) {
        const a = squareEl(from), b = squareEl(to), piece = b && b.querySelector('.piece');
        if (!piece || !piece.animate) return;
        b.style.zIndex = 3;
        piece.animate([
            { transform: `translate(${a.offsetLeft - b.offsetLeft}px,${a.offsetTop - b.offsetTop}px) scale(1)` },
            { transform: `translate(${(a.offsetLeft - b.offsetLeft) / 2}px,${(a.offsetTop - b.offsetTop) / 2}px) scale(1.18)`, offset: .5 },
            { transform: 'translate(0,0) scale(1)' }
        ], { duration: 260, easing: 'ease-in-out' }).onfinish = () => b.style.zIndex = '';
    }

    G.afterMove = function (move, animate) {
        this.currentAnalysisId++;               // zastari tekoči izračun
        this.aiBest = null;
        this.forcePending = false;
        this.sync();
        this.clearAIAnalysis();                 // počisti le igralca, ki je zdaj na potezi
        if (animate) {
            slide(move.from, move.to);
            const rank = move.from[1];
            if (move.flags.includes('k')) slide('h' + rank, 'f' + rank);
            if (move.flags.includes('q')) slide('a' + rank, 'd' + rank);
        }
        const over = this.gameOverText();
        if (over) sounds.end();
        else if (this.chess.in_check()) sounds.check();
        else if (move.captured) sounds.capture();
        else sounds.move();
        this.showBanner(over);
        this.autosave();
        this.info(over || 'Pripravljen');
        clearTimeout(this.requestTimer);
        this.requestTimer = setTimeout(() => this.requestAIAnalysis(), animate ? 280 : 30);
    };

    G.movePiece = function (fromRow, fromCol, toRow, toCol) {
        if (this.isComputer()) return;
        const from = this.getNotation(fromRow, fromCol), to = this.getNotation(toRow, toCol);
        const legal = this.chess.moves({ square: from, verbose: true }).filter(m => m.to === to);
        if (!legal.length) {
            if (from !== to) { this.info('Neveljavna poteza!'); setTimeout(() => this.info('Pripravljen'), 1500); }
            return;
        }
        const dragged = !!this.draggedPiece;
        const play = promotion => {
            this.redoStack = [];
            const move = this.chess.move({ from, to, promotion });
            if (move) this.afterMove(move, !dragged);
        };
        if (legal[0].promotion) this.askPromotion(legal[0].color, play);
        else play('q');
    };

    G.makeComputerMove = function (san) {
        if (this.paused || !this.isComputer()) return;
        const move = this.chess.move(san);
        if (!move) return;
        this.redoStack = [];
        this.afterMove(move, true);
    };

    G.askPromotion = function (color, done) {
        const box = document.createElement('div');
        box.className = 'plus-overlay';
        const side = color === 'w' ? 'white' : 'black';
        box.innerHTML = '<div class="plus-card"><p>Izberi figuro</p>' + [['q', 'queen'], ['r', 'rook'], ['b', 'bishop'], ['n', 'knight']]
            .map(([p, name]) => `<button data-p="${p}"><svg viewBox="0 0 45 45"><use href="#${side}-${name}"></use></svg></button>`).join('') + '</div>';
        box.onclick = e => {
            const b = e.target.closest('button');
            box.remove();
            if (b) done(b.dataset.p);
        };
        $('chessboard').appendChild(box);
    };

    /* ---------- konec igre ---------- */
    G.gameOverText = function () {
        const c = this.chess;
        if (c.in_checkmate()) return `Šah mat – zmaga ${c.turn() === 'w' ? 'črni' : 'beli'}`;
        if (c.in_stalemate()) return 'Pat – remi';
        if (c.in_threefold_repetition()) return 'Trikratna ponovitev – remi';
        if (c.insufficient_material()) return 'Premalo figur – remi';
        if (c.in_draw()) return 'Remi (50 potez)';
        return '';
    };
    G.showBanner = function (text) {
        document.querySelectorAll('.plus-banner').forEach(e => e.remove());
        if (!text) return;
        const b = document.createElement('div');
        b.className = 'plus-banner';
        b.textContent = text;
        b.title = 'Klikni za skritje';
        b.onclick = () => b.remove();
        $('chessboard').appendChild(b);
    };

    /* ---------- gumbi ---------- */
    G.undoMove = function () {
        if (!this.chess.history().length) return;
        const take = () => { const m = this.chess.undo(); if (m) this.redoStack.push(m); };
        take();
        // proti računalniku nazaj do svoje poteze
        if (this.gameMode !== 'cvc' && this.isComputer(this.chess.turn() === 'w' ? 'white' : 'black')) take();
        if (this.gameMode === 'cvc' && !this.paused) this.togglePause();
        this.restate();
    };
    G.redoMove = function () {
        if (!this.redoStack.length) return;
        const put = () => { const m = this.redoStack.pop(); if (m) this.chess.move(m.san); };
        put();
        if (this.gameMode !== 'cvc' && this.isComputer(this.chess.turn() === 'w' ? 'white' : 'black')) put();
        this.restate();
    };
    G.restate = function () {
        this.currentAnalysisId++;
        this.aiBest = null;
        this.forcePending = false;
        this.clearAllAIAnalysis();
        this.sync();
        this.showBanner(this.gameOverText());
        this.autosave();
        this.info('Pripravljen');
        clearTimeout(this.requestTimer);
        this.requestTimer = setTimeout(() => this.requestAIAnalysis(), 150);
    };
    // Prisili: stran na potezi takoj odigra najboljšo doslej najdeno potezo
    // (računalnik prekine razmišljanje, namesto tebe pa odigra predlagano potezo)
    G.forceMove = function () {
        if (this.gameOverText()) return;
        if (this.paused) this.togglePause();
        if (this.aiBest) this.playBest();
        else { this.forcePending = true; this.info('Prisili: čakam na prvo potezo AI…'); }
    };
    G.playBest = function () {
        this.forcePending = false;
        const move = this.chess.move(this.aiBest);
        if (!move) return;
        this.redoStack = [];
        this.afterMove(move, true);
    };
    G.togglePause = function () {
        this.paused = !this.paused;
        $('btnPause').textContent = this.paused ? 'Nadaljuj' : 'Premor';
        if (this.paused && this.isComputer()) { this.currentAnalysisId++; this.info('Pavzirano'); }
        else if (!this.paused) this.requestAIAnalysis();
    };
    G.showHint = function () {
        this.hintOn = !this.hintOn;
        $('btnHint').classList.toggle('on', this.hintOn);
        this.drawArrow();
    };
    G.drawArrow = function () {
        let svg = $('plusArrow');
        if (!svg) {
            $('chessboard').insertAdjacentHTML('beforeend', '<svg id="plusArrow" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>');
            svg = $('plusArrow');
        }
        svg.innerHTML = '';
        if (!this.hintOn || !this.hintSan || this.isComputer()) return;
        const m = new Chess(this.chess.fen()).move(this.hintSan);
        if (!m) return;
        const point = pos => {
            const x = pos.charCodeAt(0) - 97, y = 8 - +pos[1];
            return this.flipped ? [7.5 - x, 7.5 - y] : [x + .5, y + .5];
        };
        const [x1, y1] = point(m.from), [x2, y2] = point(m.to);
        const a = Math.atan2(y2 - y1, x2 - x1), bx = x2 - .38 * Math.cos(a), by = y2 - .38 * Math.sin(a);
        const wx = .22 * Math.sin(a), wy = -.22 * Math.cos(a);
        svg.innerHTML = `<g opacity=".8" fill="#ff8c00"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="#ff8c00" stroke-width=".15" stroke-linecap="round"/>` +
            `<polygon points="${x2},${y2} ${bx + wx},${by + wy} ${bx - wx},${by - wy}"/></g>`;
    };
    G.updateButtons = function () {
        $('btnBack').disabled = !this.chess.history().length;
        $('btnForward').disabled = !this.redoStack.length;
    };

    /* ---------- obračanje šahovnice ---------- */
    G.orient = function (flipped) {
        this.flipped = flipped;
        const reorder = (parent, items, key) => items.sort((a, b) => key(a) - key(b)).forEach(e => parent.appendChild(e));
        const board = $('chessboard');
        reorder(board, [...board.querySelectorAll('.square')], s => (flipped ? -1 : 1) * (+s.dataset.row * 8 + +s.dataset.col));
        document.querySelectorAll('.coord-top,.coord-bottom,.coord-left,.coord-right').forEach(p => {
            const kids = [...p.children];
            kids.forEach((k, i) => { if (k.dataset.i === undefined) k.dataset.i = i; });
            reorder(p, kids, k => (flipped ? -1 : 1) * +k.dataset.i);
        });
        this.drawArrow();
    };

    /* ---------- shranjevanje ---------- */
    G.state = function () {
        return { v: 2, moves: this.chess.history(), mode: this.gameMode, names: this.playerNames, difficulty: this.difficulty };
    };
    G.autosave = function () {
        if (this.unfinished) {                    // prazna nova igra ne sme prepisati zadnje shranjene
            if (!this.chess.history().length) return;
            this.unfinished = false;
            if (this.btnContinue) this.btnContinue.remove();
        }
        try { localStorage.setItem(SAVE, JSON.stringify(this.state())); } catch (e) { /* polna shramba */ }
    };
    G.restore = function (s) {
        const c = new Chess();
        if (s.v === 2) {
            if (!s.moves.every(m => c.move(m))) throw new Error('neveljavne poteze');
        } else {                                  // datoteke iz starejše verzije
            const ok = (s.moveHistory || []).every(m => c.move({ from: this.getNotation(m.from.row, m.from.col), to: this.getNotation(m.to.row, m.to.col), promotion: 'q' }));
            if (!ok) throw new Error('neveljavne poteze');
        }
        this.chess.load_pgn(c.pgn());
        this.gameMode = s.mode || this.gameMode;
        this.playerNames = s.names || this.playerNames;
        this.difficulty = s.difficulty || this.difficulty;
        for (const [name, value] of [['gameMode', this.gameMode], ['difficulty', this.difficulty]]) {
            const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
            if (radio) radio.checked = true;
        }
        $('whiteName').value = this.playerNames.white;
        $('blackName').value = this.playerNames.black;
        this.redoStack = [];
        this.orient(this.gameMode === 'cvp');
        this.restate();
    };
    G.shraniIgro = function () {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(this.state())], { type: 'application/json' }));
        a.download = 'sahovna-igra.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    G.naloziIgro = function () {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = () => {
            const reader = new FileReader();
            reader.onload = () => {
                try { this.restore(JSON.parse(reader.result)); }
                catch (e) { alert('Napaka pri nalaganju igre: ' + e.message); }
            };
            if (input.files[0]) reader.readAsText(input.files[0]);
        };
        input.click();
    };

    /* ---------- začetek ---------- */
    G.startNewGame = async function () {
        this.redoStack = [];
        this.paused = false;
        $('btnPause').textContent = 'Premor';
        clearTimeout(this.requestTimer);
        this.showBanner('');
        await orig.startNewGame.call(this);
        this.orient(this.gameMode === 'cvp');
        this.sync();
        this.autosave();
    };

    G.init = function () {
        this.redoStack = [];
        this.hintOn = false;
        let saved = null; // preden jo prepiše nova igra
        try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { localStorage.removeItem(SAVE); }
        this.unfinished = !!(saved && saved.moves && saved.moves.length);
        orig.init.call(this);

        const hint = $('btnHint');
        const button = (text, title, click) => {
            const b = document.createElement('button');
            b.className = 'btn'; b.textContent = text; b.title = title; b.onclick = () => click(b);
            hint.parentElement.appendChild(b);
        };
        button('Obrni', 'Obrni šahovnico', () => this.orient(!this.flipped));
        button(opts.sound ? '🔊' : '🔇', 'Zvok', b => {
            opts.sound = !opts.sound;
            localStorage.setItem(SAVE + '.zvok', opts.sound ? '1' : '0');
            b.textContent = opts.sound ? '🔊' : '🔇';
            sounds.move();
        });
        document.addEventListener('keydown', e => {
            if (e.target.tagName === 'INPUT') return;
            if (e.key === 'ArrowLeft') this.undoMove();
            else if (e.key === 'ArrowRight') this.redoMove();
        });

        this.updateButtons();
        this.showNames();
        // ob odprtju je vedno nova igra; zadnja nedokončana se nadaljuje samo na gumb, dokler ne narediš poteze
        if (this.unfinished) {
            button('Nadaljuj', 'Nadaljuj zadnjo igro', b => {
                b.remove();
                try { this.restore(saved); } catch (e) { localStorage.removeItem(SAVE); }
            });
            this.btnContinue = hint.parentElement.lastElementChild;
        }
    };
})();
