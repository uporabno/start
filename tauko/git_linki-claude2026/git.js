(function () {
    'use strict';

    const main = document.getElementById('main');
    const search = document.getElementById('search');
    const reset = document.getElementById('reset');
    const KEY = 'gitlinki2026.projekti';
    const items = [];               // vsi gumbi: {el, row, col, words}
    let selected = new Set();
    try { selected = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { /* brez shranjevanja */ }

    const clean = s => String(s).replace(/&nbsp;/g, ' ').trim();
    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };

    // povezave.js: Card ... (Btn* NL)* CardEnd  ->  kartice z vrsticami
    const cards = [];
    let card = null, row = [];
    const flush = () => { if (card && row.length) card.rows.push(row); row = []; };
    for (const x of data.povezave) {
        if (x.tip === 'Card') { flush(); card = { ...x, rows: [] }; cards.push(card); }
        else if (x.tip === 'Btn') row.push(x);
        else flush();
    }
    flush();

    function button(b, rowName, col) {
        const off = b.disabled === 'true' || !b.link;
        const e = el(off ? 'span' : 'a', `btn ${b.barva}${off ? ' off' : ''}`, clean(b.text));
        if (!off) { e.href = b.link; e.target = b.link; e.title = b.link; }
        items.push({ el: e, col, off, words: `${rowName} ${col || clean(b.text)}`.toLowerCase() });
        return e;
    }

    // vrstice z enakimi stolpci (največ gumbov) gredo v tabelo, ostale v seznam
    function matrix(rows) {
        const names = rows[0].slice(1).map(b => clean(b.text));
        const split = rows[0].findIndex(b => /2$/.test(b.barva)) - 1;    // tu se začnejo ostali projekti
        const table = el('table');
        const head = table.createTHead().insertRow();
        head.appendChild(el('th'));
        names.forEach((name, i) => {
            if (i === split) head.appendChild(el('th', 'sep'));
            const th = head.appendChild(el('th'));
            const btn = th.appendChild(el('button', '', name));
            btn.dataset.col = name;
            btn.title = `Pokaži samo ${name} (klik za vklop/izklop)`;
        });
        const body = table.createTBody();
        rows.forEach(r => {
            const tr = body.insertRow();
            const rowName = clean(r[0].text);
            tr.insertCell().appendChild(button(r[0], rowName, ''));
            r.slice(1).forEach((b, i) => {
                if (i === split) tr.insertCell().className = 'sep';
                tr.insertCell().appendChild(button(b, rowName, names[i]));
            });
        });
        const wrap = el('div', 'scroll');
        wrap.appendChild(table);
        return wrap;
    }

    cards.forEach(c => {
        const section = el('section');
        const h = el('h2');
        const img = el('img');
        img.src = `../git_linki/img/${c.img}`;
        img.alt = '';
        h.append(img, clean(c.text));
        section.appendChild(h);
        const width = Math.max(...c.rows.map(r => r.length));
        const big = width > 8 ? c.rows.filter(r => r.length === width) : [];
        c.rows.filter(r => !big.includes(r)).forEach(r => {
            const list = el('div', 'list');
            r.forEach(b => list.appendChild(button(b, clean(c.text), '')));
            section.appendChild(list);
        });
        if (big.length) {
            const m = matrix(big);
            if (section.children.length > 1) m.style.marginTop = '10px';
            section.appendChild(m);
        }
        main.appendChild(section);
    });

    const terms = () => search.value.toLowerCase().split(/\s+/).filter(Boolean);
    // vsak iskani izraz mora biti začetek katere od besed (vrstica ali projekt)
    const matches = (item, q) => {
        const words = item.words.split(' ');
        return q.every(t => words.some(w => w.startsWith(t)));
    };

    function update() {
        const q = terms();
        let first = null;
        for (const item of items) {
            const hidden = item.col && selected.size && !selected.has(item.col);
            const hit = q.length && !item.off && matches(item, q);
            item.el.classList.toggle('dim', Boolean(hidden || (q.length && !hit)));
            item.el.classList.remove('hit');
            if (hit && !hidden && !first) first = item;
        }
        if (first) first.el.classList.add('hit');
        for (const btn of main.querySelectorAll('th button')) btn.classList.toggle('on', selected.has(btn.dataset.col));
        reset.hidden = !selected.size;
        return first;
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify([...selected])); } catch (e) { /* brez shranjevanja */ }
        update();
    }

    main.addEventListener('click', e => {
        const col = e.target.dataset && e.target.dataset.col;
        if (!col) return;
        selected.has(col) ? selected.delete(col) : selected.add(col);
        save();
    });
    reset.addEventListener('click', () => { selected.clear(); save(); });
    search.addEventListener('input', update);
    search.addEventListener('keydown', e => {
        if (e.key === 'Escape') { search.value = ''; update(); }
        if (e.key === 'Enter') { const first = update(); if (first) first.el.click(); }
    });
    // začneš tipkati kjerkoli -> iskalnik
    document.addEventListener('keydown', e => {
        if (document.activeElement === document.body && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey) search.focus();
    });

    update();
})();
