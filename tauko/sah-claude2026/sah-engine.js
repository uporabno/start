// Šahovski motor za Web Worker (0x88, negamax alfa-beta, iterativno poglabljanje).
// Vse je v eni funkciji, da se lahko sestavi v Blob in deluje tudi iz file:// (brez strežnika).
function sahEngine(scope) {
    'use strict';
    const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
    const EP = 1, DOUBLE = 2, CASTLE = 4;
    const MATE = 100000, INF = 1000000;
    const KN = [-33, -31, -18, -14, 14, 18, 31, 33];
    const DIAG = [-17, -15, 15, 17], ORTH = [-16, -1, 1, 16], ALL = [...DIAG, ...ORTH];
    const VAL = [0, 100, 320, 330, 500, 900, 0];

    // ---------- tabele položajev (vrstica 0 = 8. vrsta, gledano z belimi) ----------
    const PST = [null,
        [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
        [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
        [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
        [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
        [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
        [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
    ];
    const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

    // ---------- Zobrist ----------
    let seed = 0x2545F491;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
    const table = n => Int32Array.from({ length: n }, rnd);
    const zpL = table(13 * 128), zpH = table(13 * 128), zcL = table(16), zcH = table(16), zeL = table(128), zeH = table(128);
    const zsL = rnd(), zsH = rnd();

    // ---------- pozicija ----------
    const board = new Int8Array(128);
    let side = 1, castle = 0, ep = -1, half = 0, kingSq = [0, 0], hl = 0, hh = 0;
    let stack = [], reps = new Map();
    const CMASK = new Uint8Array(128).fill(15);
    CMASK[0] = 15 & ~8; CMASK[7] = 15 & ~4; CMASK[4] = 15 & ~12;
    CMASK[112] = 15 & ~2; CMASK[119] = 15 & ~1; CMASK[116] = 15 & ~3;

    const xor = (pc, sq) => { const i = (pc + 6) * 128 + sq; hl ^= zpL[i]; hh ^= zpH[i]; };
    const key = () => (hl >>> 0) + (hh & 0x1fffff) * 4294967296;

    function load(fen) {
        const [rows, turn, cast, eps, hm] = fen.split(' ');
        board.fill(0); hl = 0; hh = 0; stack = [];
        rows.split('/').forEach((row, r) => {
            let f = 0;
            for (const ch of row) {
                if (ch >= '1' && ch <= '8') { f += +ch; continue; }
                const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
                const pc = ch === ch.toLowerCase() ? -t : t, sq = r * 16 + f++;
                board[sq] = pc; xor(pc, sq);
                if (t === K) kingSq[pc > 0 ? 0 : 1] = sq;
            }
        });
        side = turn === 'b' ? -1 : 1;
        castle = (cast.includes('K') ? 1 : 0) | (cast.includes('Q') ? 2 : 0) | (cast.includes('k') ? 4 : 0) | (cast.includes('q') ? 8 : 0);
        ep = eps && eps !== '-' ? (8 - +eps[1]) * 16 + eps.charCodeAt(0) - 97 : -1;
        half = +hm || 0;
        hl ^= zcL[castle]; hh ^= zcH[castle];
        if (ep >= 0) { hl ^= zeL[ep]; hh ^= zeH[ep]; }
        if (side < 0) { hl ^= zsL; hh ^= zsH; }
    }

    function attacked(sq, by) {
        const pawn = by * P;
        for (const d of by > 0 ? [15, 17] : [-15, -17]) { const s = sq + d; if (!(s & 0x88) && board[s] === pawn) return true; }
        for (const d of KN) { const s = sq + d; if (!(s & 0x88) && board[s] === by * N) return true; }
        for (const d of ALL) { const s = sq + d; if (!(s & 0x88) && board[s] === by * K) return true; }
        for (const d of DIAG) for (let s = sq + d; !(s & 0x88); s += d) { const p = board[s]; if (p) { if (p === by * B || p === by * Q) return true; break; } }
        for (const d of ORTH) for (let s = sq + d; !(s & 0x88); s += d) { const p = board[s]; if (p) { if (p === by * R || p === by * Q) return true; break; } }
        return false;
    }
    const inCheck = () => attacked(kingSq[side > 0 ? 0 : 1], -side);

    const mv = (f, t, promo, flag) => f | (t << 7) | (promo << 14) | (flag << 17);
    function gen(capturesOnly) {
        const out = [];
        for (let s = 0; s < 120; s++) {
            if (s & 0x88) { s += 7; continue; }
            const pc = board[s];
            if (pc * side <= 0) continue;
            const type = pc * side;
            if (type === P) {
                const dir = side > 0 ? -16 : 16, last = side > 0 ? 0 : 7, start = side > 0 ? 6 : 1;
                const add = (t, flag) => { if ((t >> 4) === last) for (const pr of [Q, R, B, N]) out.push(mv(s, t, pr, flag)); else out.push(mv(s, t, 0, flag)); };
                const one = s + dir;
                if (!(one & 0x88) && !board[one] && (!capturesOnly || (one >> 4) === last)) {
                    add(one, 0);
                    if ((s >> 4) === start && !board[one + dir] && !capturesOnly) out.push(mv(s, one + dir, 0, DOUBLE));
                }
                for (const t of [one - 1, one + 1]) {
                    if (t & 0x88) continue;
                    if (board[t] * side < 0) add(t, 0);
                    else if (t === ep) out.push(mv(s, t, 0, EP));
                }
            } else if (type === N || type === K) {
                for (const d of type === N ? KN : ALL) {
                    const t = s + d;
                    if (t & 0x88) continue;
                    if (board[t] * side < 0 || (!board[t] && !capturesOnly)) out.push(mv(s, t, 0, 0));
                }
                if (type === K && !capturesOnly) {
                    const home = side > 0 ? 116 : 4, ks = side > 0 ? 1 : 4, qs = side > 0 ? 2 : 8;
                    if (s === home && (castle & (ks | qs)) && !attacked(home, -side)) {
                        if ((castle & ks) && !board[home + 1] && !board[home + 2] && board[home + 3] === side * R && !attacked(home + 1, -side))
                            out.push(mv(s, home + 2, 0, CASTLE));
                        if ((castle & qs) && !board[home - 1] && !board[home - 2] && !board[home - 3] && board[home - 4] === side * R && !attacked(home - 1, -side))
                            out.push(mv(s, home - 2, 0, CASTLE));
                    }
                }
            } else {
                for (const d of type === B ? DIAG : type === R ? ORTH : ALL) {
                    for (let t = s + d; !(t & 0x88); t += d) {
                        if (!board[t]) { if (!capturesOnly) out.push(mv(s, t, 0, 0)); continue; }
                        if (board[t] * side < 0) out.push(mv(s, t, 0, 0));
                        break;
                    }
                }
            }
        }
        return out;
    }

    // naredi potezo; vrne false (in jo takoj prekliče), če pusti kralja v šahu
    function make(m) {
        const f = m & 127, t = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
        const pc = board[f], capSq = (flag & EP) ? t + (side > 0 ? 16 : -16) : t, cap = board[capSq];
        stack.push({ m, cap, capSq, castle, ep, half, hl, hh });
        if (cap) { xor(cap, capSq); board[capSq] = 0; }
        xor(pc, f); board[f] = 0;
        const np = promo ? side * promo : pc;
        board[t] = np; xor(np, t);
        if (pc * side === K) {
            kingSq[side > 0 ? 0 : 1] = t;
            if (flag & CASTLE) {
                const from = t > f ? t + 1 : t - 2, to = t > f ? t - 1 : t + 1, rook = board[from];
                xor(rook, from); board[from] = 0; board[to] = rook; xor(rook, to);
            }
        }
        hl ^= zcL[castle]; hh ^= zcH[castle]; castle &= CMASK[f] & CMASK[t]; hl ^= zcL[castle]; hh ^= zcH[castle];
        if (ep >= 0) { hl ^= zeL[ep]; hh ^= zeH[ep]; }
        ep = (flag & DOUBLE) ? (f + t) >> 1 : -1;
        if (ep >= 0) { hl ^= zeL[ep]; hh ^= zeH[ep]; }
        half = (cap || pc * side === P) ? 0 : half + 1;
        hl ^= zsL; hh ^= zsH;
        const illegal = attacked(kingSq[side > 0 ? 0 : 1], -side);
        side = -side;
        if (illegal) { unmake(); return false; }
        return true;
    }

    function unmake() {
        const u = stack.pop(), m = u.m;
        const f = m & 127, t = (m >> 7) & 127, promo = (m >> 14) & 7, flag = m >> 17;
        side = -side;
        const pc = promo ? side * P : board[t];
        board[f] = pc; board[t] = 0;
        if (u.cap) board[u.capSq] = u.cap;
        if (pc * side === K) {
            kingSq[side > 0 ? 0 : 1] = f;
            if (flag & CASTLE) {
                const from = t > f ? t + 1 : t - 2, to = t > f ? t - 1 : t + 1;
                board[from] = board[to]; board[to] = 0;
            }
        }
        castle = u.castle; ep = u.ep; half = u.half; hl = u.hl; hh = u.hh;
    }

    // ---------- ocena (z vidika igralca na potezi) ----------
    function evaluate() {
        let score = 0, material = 0, wb = 0, bb = 0;
        const pawns = [new Int8Array(10), new Int8Array(10)], list = [];
        for (let s = 0; s < 120; s++) {
            if (s & 0x88) { s += 7; continue; }
            const pc = board[s];
            if (!pc) continue;
            const c = pc > 0 ? 1 : -1, t = pc * c, r = s >> 4, f = s & 7;
            if (t === P) pawns[c > 0 ? 0 : 1][f + 1]++;
            else if (t !== K) material += VAL[t];
            if (t === B) { if (c > 0) wb++; else bb++; }
            if (t !== K) score += c * (VAL[t] + PST[t][(c > 0 ? r : 7 - r) * 8 + f]);
            list.push(s);
        }
        const endgame = material <= 2600;
        for (const s of list) {
            const pc = board[s], c = pc > 0 ? 1 : -1, t = pc * c, r = s >> 4, f = s & 7;
            const rel = c > 0 ? r : 7 - r, own = pawns[c > 0 ? 0 : 1], opp = pawns[c > 0 ? 1 : 0];
            if (t === K) score += c * (endgame ? KING_END : PST[K])[rel * 8 + f];
            else if (t === R && !own[f + 1]) score += c * (opp[f + 1] ? 12 : 24);
            else if (t === P) {
                if (own[f + 1] > 1) score -= c * 12;
                if (!own[f] && !own[f + 2]) score -= c * 12;
                let passed = true;
                for (let rr = r - c; passed && rr > 0 && rr < 7; rr -= c)
                    for (let ff = f - 1; ff <= f + 1; ff++) if (ff >= 0 && ff < 8 && board[rr * 16 + ff] === -c * P) passed = false;
                if (passed) score += c * [0, 90, 60, 40, 25, 15, 10, 0][rel] * (endgame ? 2 : 1);
            }
        }
        if (wb > 1) score += 35;
        if (bb > 1) score -= 35;
        return score * side + 10;
    }

    // ---------- iskanje ----------
    const tt = new Map();
    const history = new Int32Array(128 * 128);
    let killers = [], nodes = 0, deadline = 0;
    const TIMEUP = {};

    function order(moves, ttMove, ply) {
        const k = killers[ply] || [];
        const sc = moves.map(m => {
            if (m === ttMove) return 1e9;
            const t = (m >> 7) & 127, victim = Math.abs(board[t]) || ((m >> 17) & EP ? P : 0), promo = (m >> 14) & 7;
            if (victim || promo) return 1e6 + VAL[victim] * 10 + VAL[promo] - VAL[Math.abs(board[m & 127])] / 10;
            if (m === k[0]) return 9e5;
            if (m === k[1]) return 8e5;
            return history[(m & 127) * 128 + t];
        });
        return moves.map((m, i) => i).sort((a, b) => sc[b] - sc[a]).map(i => moves[i]);
    }

    function tick() { if ((++nodes & 2047) === 0 && Date.now() > deadline) throw TIMEUP; }

    function quiesce(alpha, beta, ply) {
        tick();
        const stand = evaluate();
        if (stand >= beta || ply > 60) return stand;
        if (stand > alpha) alpha = stand;
        let best = stand;
        for (const m of order(gen(true), 0, ply)) {
            const victim = Math.abs(board[(m >> 7) & 127]) || P;
            if (!((m >> 14) & 7) && stand + VAL[victim] + 200 < alpha) continue;
            if (!make(m)) continue;
            const v = -quiesce(-beta, -alpha, ply + 1);
            unmake();
            if (v > best) best = v;
            if (v > alpha) alpha = v;
            if (alpha >= beta) break;
        }
        return best;
    }

    function search(depth, alpha, beta, ply, canNull) {
        const k = key();
        if (half >= 100 || reps.has(k) || stack.some(u => (u.hl >>> 0) + (u.hh & 0x1fffff) * 4294967296 === k)) return 0;
        const check = inCheck();
        if (check) depth++;
        if (depth <= 0) return quiesce(alpha, beta, ply);
        tick();
        const e = tt.get(k);
        if (e && e.depth >= depth && Math.abs(e.score) < MATE - 1000) {
            if (e.flag === 0) return e.score;
            if (e.flag === 1 && e.score >= beta) return e.score;
            if (e.flag === 2 && e.score <= alpha) return e.score;
        }
        // ničelna poteza (ne v šahu in ne v čisti kmečki končnici)
        if (canNull && !check && depth >= 3 && beta < MATE - 1000 && board.some((p, i) => !(i & 0x88) && p * side > P && p * side < K)) {
            const oldEp = ep, oh = hl, oh2 = hh;
            if (ep >= 0) { hl ^= zeL[ep]; hh ^= zeH[ep]; }
            ep = -1; side = -side; hl ^= zsL; hh ^= zsH;
            let v;
            try { v = -search(depth - 3, -beta, -beta + 1, ply + 1, false); }
            finally { side = -side; ep = oldEp; hl = oh; hh = oh2; }
            if (v >= beta) return beta;
        }
        let best = -INF, bestMove = 0, legal = 0;
        const a0 = alpha;
        for (const m of order(gen(false), e ? e.move : 0, ply)) {
            const quiet = !board[(m >> 7) & 127] && !((m >> 14) & 7);
            if (!make(m)) continue;
            legal++;
            let v;
            if (legal === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
            else {
                const reduce = depth >= 3 && legal > 4 && quiet && !check ? 1 : 0;
                v = -search(depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, true);
                if (v > alpha && (reduce || v < beta)) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
            }
            unmake();
            if (v > best) { best = v; bestMove = m; }
            if (v > alpha) alpha = v;
            if (alpha >= beta) {
                if (quiet) {
                    const kl = killers[ply] || (killers[ply] = [0, 0]);
                    if (kl[0] !== m) { kl[1] = kl[0]; kl[0] = m; }
                    history[(m & 127) * 128 + ((m >> 7) & 127)] += depth * depth;
                }
                break;
            }
        }
        if (!legal) return check ? -MATE + ply : 0;
        if (tt.size > 400000) tt.clear();
        tt.set(k, { depth, score: best, move: bestMove, flag: best <= a0 ? 2 : best >= beta ? 1 : 0 });
        return best;
    }

    const legalMoves = () => gen(false).filter(m => { if (!make(m)) return false; unmake(); return true; });
    const sqName = s => 'abcdefgh'[s & 7] + (8 - (s >> 4));
    const toObj = m => ({ from: sqName(m & 127), to: sqName((m >> 7) & 127), promotion: ((m >> 14) & 7) ? 'pnbrqk'[((m >> 14) & 7) - 1] : undefined });

    // Iterativno poglabljanje; report(globina, poteza, ocenaZaBelega, ms, rezultatiKorena)
    function think(fen, maxMs, pastFens, maxDepth, report) {
        load(fen);
        reps = new Map();
        const root = fen.split(' ').slice(0, 4).join(' ');
        for (const f of pastFens || []) {
            if (f.split(' ').slice(0, 4).join(' ') === root) continue;
            const save = fen; load(f); reps.set(key(), 1); load(save);
        }
        const start = Date.now();
        deadline = start + maxMs;
        nodes = 0; killers = []; history.fill(0);
        let moves = legalMoves();
        if (!moves.length) return;
        let scores = moves.map(() => 0);
        for (let depth = 1; depth <= maxDepth; depth++) {
            const res = [];
            let alpha = -INF;
            try {
                if (depth === 2) deadline = start + maxMs;
                for (const m of moves) {
                    make(m);
                    let v;
                    // plitke globine: točne ocene vseh potez (za nižje stopnje)
                    if (depth <= 2 || alpha === -INF) v = -search(depth - 1, -INF, INF, 1, true);
                    else {
                        v = -search(depth - 1, -alpha - 1, -alpha, 1, true);
                        if (v > alpha) v = -search(depth - 1, -INF, -alpha, 1, true);
                    }
                    unmake();
                    res.push({ m, v });
                    if (v > alpha) alpha = v;
                }
            } catch (err) {
                if (err !== TIMEUP) throw err;
                while (stack.length) unmake();
                break;
            }
            res.sort((a, b) => b.v - a.v);
            moves = res.map(x => x.m);
            scores = res.map(x => x.v);
            report(depth, moves[0], scores[0] * side, Date.now() - start, moves, scores);
            if (Math.abs(scores[0]) > MATE - 1000 || Date.now() > deadline) break;
        }
    }

    function perft(depth) {
        if (!depth) return 1;
        let n = 0;
        for (const m of gen(false)) if (make(m)) { n += perft(depth - 1); unmake(); }
        return n;
    }

    // ---------- stopnje in sporočila ----------
    const LEVEL_DEPTH = [0, 1, 2, 3, 5, 7, 10];
    // kratka knjižnica otvoritev, da računalnik ne igra vedno enako
    const BOOK = {
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': 'e2e4 d2d4 g1f3 c2c4',
        'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': 'e7e5 c7c5 e7e6 c7c6',
        'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': 'd7d5 g8f6 e7e6',
        'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b': 'e7e5 g8f6 c7c5',
        'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b': 'd7d5 g8f6 c7c5',
        'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': 'g1f3 b1c3 f1c4',
        'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': 'g1f3 b1c3',
        'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': 'c2c4 g1f3 c1f4'
    };
    scope.sahTest = { perft: (fen, d) => { load(fen); return perft(d); }, think };
    scope.onmessage = e => {
        const { type, fen, maxTime, analysisId, past } = e.data;
        if (type !== 'ANALYZE_LEVEL') return;
        try {
            const book = BOOK[fen.split(' ').slice(0, 2).join(' ')];
            if (book) {
                const list = book.split(' '), m = list[Math.floor(Math.random() * list.length)];
                for (let l = 1; l <= 6; l++)
                    scope.postMessage({ type: 'LEVEL_RESULT', analysisId, level: l, move: { from: m.slice(0, 2), to: m.slice(2) }, ocena: 0.1, cas_ms: 0 });
                scope.postMessage({ type: 'ANALYSIS_COMPLETE', analysisId });
                return;
            }
            let level = 1, last = null;
            const send = (move, score, ms) => {
                scope.postMessage({ type: 'LEVEL_RESULT', analysisId, level: level++, move: toObj(move), ocena: score / 100, cas_ms: ms });
            };
            think(fen, maxTime * 1000, past, LEVEL_DEPTH[6], (depth, move, score, ms, moves, scores) => {
                last = { move, score, ms };
                while (level <= 6 && LEVEL_DEPTH[level] <= depth) {
                    let pick = move;
                    // začetniki včasih izberejo nekoliko slabšo potezo
                    const slack = !e.data.weaken ? 0 : level === 1 ? 150 : level === 2 ? 60 : 0;   // namigi brez napak
                    if (slack && Math.random() < (level === 1 ? 0.45 : 0.25)) {
                        const near = moves.filter((m, i) => scores[i] >= scores[0] - slack);
                        pick = near[Math.floor(Math.random() * near.length)];
                    }
                    send(pick, score, ms);
                }
            });
            // zmanjkalo časa ali mat: preostale stopnje dobijo najboljšo najdeno potezo
            while (last && level <= 6) send(last.move, last.score, last.ms);
            scope.postMessage({ type: 'ANALYSIS_COMPLETE', analysisId });
        } catch (error) {
            scope.postMessage({ type: 'ERROR', analysisId, error: error.message });
        }
    };
}
