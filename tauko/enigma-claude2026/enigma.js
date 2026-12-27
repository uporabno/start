(function () {
    'use strict';

    // Slovar in iskanje tečeta v ozadju (worker), da vnos ne zastaja.
    // Worker je narejen iz Blob-a, zato deluje tudi brez strežnika (file://).
    function searchWorker(self) {
        let words, descs, keys, descsUp, sorted, hits = [];
        const strip = s => s.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

        async function load(b64) {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
            const lines = (await new Response(stream).text()).split('\n');
            words = []; descs = []; keys = []; descsUp = []; sorted = [];
            for (const line of lines) {
                const t = line.indexOf('\t');
                words.push(line.slice(0, t));
                descs.push(line.slice(t + 1));
                keys.push(strip(line.slice(0, t)));
                descsUp.push(line.slice(t + 1).toUpperCase());
            }
        }

        function patternTest(q) {
            let p = q.pattern.toUpperCase().replace(/[._]/g, '?').replace(/%/g, '*').replace(/[^\p{L}\p{N}?*]/gu, '');
            if (q.prefix && p && !p.endsWith('*')) p += '*';
            const len = q.length;
            if (!p && !len) return null;
            const re = p ? new RegExp('^' + p.replace(/\*+/g, '.*').replace(/\?/g, '.') + '$', 'u') : null;
            return k => (!len || k.length === len) && (!re || re.test(k));
        }

        function anagramTest(letters) {
            const all = letters.toUpperCase().replace(/[._]/g, '?').replace(/[^\p{L}\p{N}?]/gu, '');
            if (all.length < 2) return null;
            const need = new Map();
            let jokers = 0;
            for (const c of all) {
                if (c === '?') jokers++;
                else need.set(c, (need.get(c) || 0) + 1);
            }
            return k => {
                if (k.length !== all.length) return false;
                const left = new Map(need);
                let free = jokers;
                for (const c of k) {
                    const n = left.get(c);
                    if (n) left.set(c, n - 1);
                    else if (free) free--;
                    else return false;
                }
                return true;
            };
        }

        function search(q) {
            const byWord = q.mode === 'anagram' ? anagramTest(q.letters) : patternTest(q);
            const terms = q.mode === 'anagram' ? [] : q.words.toUpperCase().split(/\s+/).filter(Boolean);
            hits = [];
            if (!byWord && !terms.length) return false;
            for (let i = 0; i < words.length; i++) {
                if (byWord && !byWord(keys[i])) continue;
                if (terms.length) {
                    const has = t => descsUp[i].includes(t) || (q.inWord && words[i].toUpperCase().includes(t));
                    if (q.op === 'or' ? !terms.some(has) : !terms.every(has)) continue;
                }
                hits.push(i);
            }
            // brez znane dolžine so krajša gesla na vrhu (znotraj iste dolžine po abecedi)
            hits.sort((a, b) => keys[a].length - keys[b].length || a - b);
            // isto geslo z več opisi združimo v eno vrstico
            const groups = new Map();
            for (const i of hits) {
                const w = words[i].toUpperCase();
                if (!groups.has(w)) groups.set(w, []);
                groups.get(w).push(i);
            }
            hits = [...groups.values()];
            return true;
        }

        const rows = (from, n) => hits.slice(from, from + n).map(g => [words[g[0]], [...new Set(g.map(i => descs[i]))], keys[g[0]].length]);

        self.onmessage = async e => {
            const m = e.data;
            try {
                if (m.type === 'load') {
                    await load(m.data);
                    self.postMessage({ type: 'ready', total: words.length });
                } else if (m.type === 'search') {
                    const active = search(m.query);
                    self.postMessage({ type: 'result', id: m.id, active, total: hits.length, rows: rows(0, m.page) });
                } else if (m.type === 'more') {
                    self.postMessage({ type: 'more', id: m.id, rows: rows(m.from, m.page) });
                }
            } catch (err) {
                self.postMessage({ type: 'error', message: String(err) });
            }
        };
    }

    const PAGE = 100;
    const $ = id => document.getElementById(id);
    const worker = new Worker(URL.createObjectURL(new Blob([`(${searchWorker})(self)`], { type: 'text/javascript' })));

    let mode = 'word', ready = false, lastId = 0, shown = 0, total = 0, timer = 0, query = null;

    function readQuery() {
        return {
            mode,
            pattern: $('pattern').value,
            length: parseInt($('length').value, 10) || 0,
            prefix: $('prefix').checked,
            words: $('words').value.trim(),
            op: document.querySelector('input[name=op]:checked').value,
            inWord: $('inWord').checked,
            letters: $('letters').value
        };
    }

    // kvadratki kot v križanki
    function drawCells() {
        const box = $('cells');
        box.textContent = '';
        const p = $('pattern').value.toUpperCase().replace(/[._]/g, '?').replace(/%/g, '*').replace(/[^\p{L}\p{N}?*]/gu, '');
        const chars = [...p];
        const len = parseInt($('length').value, 10) || 0;
        if (!chars.includes('*')) while (chars.length < Math.min(len, 60)) chars.push('?');
        chars.forEach(c => {
            const i = document.createElement('i');
            if (c === '?') i.className = 'blank';
            else if (c === '*') { i.className = 'any'; i.textContent = '…'; }
            else i.textContent = c;
            box.appendChild(i);
        });
    }

    function run(now) {
        drawCells();
        clearTimeout(timer);
        if (!ready) return;
        timer = setTimeout(() => {
            query = readQuery();
            $('count').textContent = 'Iščem …';
            worker.postMessage({ type: 'search', id: ++lastId, query, page: PAGE });
        }, now ? 0 : 250);
    }

    // označi iskane besede v besedilu (brez innerHTML)
    function marked(text, terms) {
        const frag = document.createDocumentFragment();
        const up = text.toUpperCase();
        let pos = 0;
        while (terms.length && up.length === text.length) {
            let at = -1, size = 0;
            for (const t of terms) {
                const i = up.indexOf(t, pos);
                if (i >= 0 && (at < 0 || i < at)) { at = i; size = t.length; }
            }
            if (at < 0) break;
            frag.append(text.slice(pos, at));
            const m = document.createElement('mark');
            m.textContent = text.slice(at, at + size);
            frag.append(m);
            pos = at + size;
        }
        frag.append(text.slice(pos));
        return frag;
    }

    function append(rows) {
        const terms = query.mode === 'anagram' ? [] : query.words.toUpperCase().split(/\s+/).filter(Boolean);
        const frag = document.createDocumentFragment();
        for (const [word, list, len] of rows) {
            const li = document.createElement('li');
            const b = document.createElement('b');
            b.append(word.toUpperCase());
            const small = document.createElement('small');
            small.textContent = `črk: ${len}`;
            b.append(small);
            const span = document.createElement('span');
            list.forEach(desc => {
                const line = document.createElement('div');
                line.append(marked(desc, terms));
                span.append(line);
            });
            li.append(b, span);
            li.dataset.word = word.toUpperCase();
            frag.append(li);
        }
        $('results').append(frag);
        shown += rows.length;
        $('more').hidden = shown >= total;
    }

    worker.onmessage = e => {
        const m = e.data;
        if (m.type === 'ready') {
            ready = true;
            $('status').textContent = `${m.total.toLocaleString('sl')} gesel · pripomoček pri reševanju križank`;
            run(true);
        } else if (m.type === 'result' && m.id === lastId) {
            total = m.total;
            shown = 0;
            $('results').textContent = '';
            $('count').textContent = !m.active ? '' : total ? `Zadetkov: ${total.toLocaleString('sl')}` : 'Ni zadetkov.';
            $('help').hidden = m.active;
            append(m.rows);
        } else if (m.type === 'more' && m.id === lastId) {
            append(m.rows);
        } else if (m.type === 'error') {
            $('status').textContent = 'Napaka: ' + m.message;
        }
    };

    $('form').addEventListener('input', () => run(false));
    $('form').addEventListener('submit', e => e.preventDefault());
    $('form').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); run(true); e.target.blur(); }
    });

    function setMode(m) {
        mode = m;
        for (const btn of $('modes').children) btn.classList.toggle('on', btn.dataset.m === m);
        // črke in opis se lahko kombinirata, zato sta vidna skupaj; vrstni red sledi izbiri
        $('sec-anagram').hidden = m !== 'anagram';
        $('sec-word').hidden = $('sec-desc').hidden = m === 'anagram';
        $('form').insertBefore($(m === 'desc' ? 'sec-desc' : 'sec-word'), $(m === 'desc' ? 'sec-word' : 'sec-desc'));
        $({ word: 'pattern', desc: 'words', anagram: 'letters' }[m]).focus();
        run(true);
    }
    $('modes').addEventListener('click', e => { if (e.target.dataset.m) setMode(e.target.dataset.m); });

    for (const key of document.querySelectorAll('.key')) {
        key.addEventListener('click', () => {
            const i = $('pattern');
            i.setRangeText(key.dataset.k, i.selectionStart, i.selectionEnd, 'end');
            i.focus();
            run(false);
        });
    }

    $('clear').addEventListener('click', () => {
        for (const id of ['pattern', 'length', 'words', 'letters']) $(id).value = '';
        $({ word: 'pattern', desc: 'words', anagram: 'letters' }[mode]).focus();
        run(true);
    });

    $('more').addEventListener('click', () => {
        $('more').hidden = true;
        worker.postMessage({ type: 'more', id: lastId, from: shown, page: PAGE });
    });

    let toastTimer = 0;
    $('results').addEventListener('click', e => {
        const li = e.target.closest('li');
        if (!li || String(getSelection())) return;
        navigator.clipboard?.writeText(li.dataset.word).then(() => {
            $('toast').textContent = `Skopirano: ${li.dataset.word}`;
            $('toast').hidden = false;
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => { $('toast').hidden = true; }, 1500);
        }).catch(() => {});
    });

    if (typeof DecompressionStream === 'undefined') {
        $('status').textContent = 'Ta brskalnik je prestar, posodobi ga.';
    } else {
        worker.postMessage({ type: 'load', data: ENIGMA_DATA });
    }
    $('pattern').focus();
})();
