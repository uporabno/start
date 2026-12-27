(function () {
    'use strict';

    const BASE = '../ck100-claude2026/';
    const $ = id => document.getElementById(id);
    const boats = ck100Data.map(b => ({ ...b, no: parseInt(b.oznaka.replace(/\D/g, ''), 10), found: !!b.datum }));
    const found = boats.filter(b => b.found);

    let filter = 'all', view = 'grid', query = '', shown = [], current = 0;

    // majhna sličica iz thumbs/, če je še ni (nova slika), pa kar slika iz ck100
    const full = b => BASE + b.slika;
    function thumb(b) {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = b.oznaka;
        img.onerror = () => { img.onerror = null; img.src = full(b); };
        img.src = 'thumbs/' + b.slika.split('/').pop().replace('-small', '-thumb');
        return img;
    }

    function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    const dateKey = d => d.split('.').reverse().join('');
    const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    function matches(b) {
        if (filter === 'found' && !b.found) return false;
        if (filter === 'missing' && b.found) return false;
        if (!query) return true;
        const q = plain(query.trim());
        if (/^(ck)?\s*\d{1,3}$/.test(q)) return b.no === parseInt(q.replace(/\D/g, ''), 10);
        return plain(`${b.oznaka} ${b.datum} ${b.lokacija}`).includes(q);
    }

    function header() {
        const pct = Math.round(found.length / boats.length * 100);
        $('ring').style.setProperty('--p', pct);
        $('pct').textContent = pct;
        $('summary').textContent = `Najdenih ${found.length} od ${boats.length} · manjka še ${boats.length - found.length}`;
        const last = [...found].sort((a, b) => dateKey(b.datum).localeCompare(dateKey(a.datum)))[0];
        if (last) $('latest').textContent = `Zadnji ulov: ${last.oznaka}, ${last.datum}, ${last.lokacija}`;
    }

    function render() {
        const main = $('main');
        const list = boats.filter(matches);
        shown = list.filter(b => b.found && b.slika);
        main.textContent = '';
        if (view === 'places') return renderPlaces(main);

        const wrap = el('div', view === 'grid' ? 'grid' : 'cards');
        (view === 'grid' ? list : shown).forEach(b => wrap.appendChild(view === 'grid' ? tile(b) : card(b)));
        main.appendChild(wrap.children.length ? wrap : el('div', 'empty', 'Ni zadetkov.'));
    }

    function tile(b) {
        const photo = b.found && b.slika;
        const t = el(photo ? 'button' : 'div', `tile ${b.found ? 'found' : 'missing'}${b.slika ? '' : ' nophoto'}`);
        t.title = b.found ? `${b.oznaka} · ${b.datum} · ${b.lokacija}` : `${b.oznaka} – še ni najden`;
        if (photo) {
            t.appendChild(thumb(b));
            t.onclick = () => open(shown.indexOf(b));
        }
        t.appendChild(el('span', '', b.no));
        return t;
    }

    function card(b) {
        const c = el('button', 'card');
        const info = el('div');
        info.append(el('b', '', b.oznaka), el('span', '', b.datum), el('p', '', b.lokacija));
        c.append(thumb(b), info);
        c.onclick = () => open(shown.indexOf(b));
        return c;
    }

    function renderPlaces(main) {
        const places = new Map();
        boats.filter(b => b.found && matches(b)).forEach(b => {
            const name = b.lokacija || 'Brez lokacije';
            if (!places.has(name)) places.set(name, []);
            places.get(name).push(b);
        });
        const sorted = [...places].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'sl'));
        const wrap = el('div', 'places');
        sorted.forEach(([name, list]) => {
            const p = el('button', 'place');
            const head = el('header');
            head.append(el('b', '', name), el('b', '', list.length));
            const bar = el('div', 'bar');
            const fill = el('i');
            fill.style.width = list.length / sorted[0][1].length * 100 + '%';
            bar.appendChild(fill);
            p.append(head, bar, el('p', '', list.map(b => b.oznaka).join(' · ')));
            // klik pokaže slike s te lokacije
            p.onclick = () => {
                query = name === 'Brez lokacije' ? '' : name;
                $('search').value = query;
                select('views', 'v', 'gallery');
            };
            wrap.appendChild(p);
        });
        main.appendChild(sorted.length ? wrap : el('div', 'empty', 'Ni zadetkov.'));
    }

    function open(i) {
        current = (i + shown.length) % shown.length;
        const b = shown[current];
        $('box-name').textContent = b.oznaka;
        $('box-info').textContent = `${b.datum} · ${b.lokacija}`;
        $('box-img').src = full(b);
        $('box-img').alt = b.oznaka;
        $('box').hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function close() {
        $('box').hidden = true;
        document.body.style.overflow = '';
    }

    function select(group, key, value) {
        for (const btn of $(group).children) btn.classList.toggle('on', btn.dataset[key] === value);
        if (key === 'f') filter = value; else view = value;
        render();
    }

    $('filters').onclick = e => { if (e.target.dataset.f) select('filters', 'f', e.target.dataset.f); };
    $('views').onclick = e => { if (e.target.dataset.v) select('views', 'v', e.target.dataset.v); };
    $('search').oninput = e => { query = e.target.value; render(); };

    $('box-close').onclick = close;
    $('box-prev').onclick = () => open(current - 1);
    $('box-next').onclick = () => open(current + 1);
    document.addEventListener('keydown', e => {
        if ($('box').hidden) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') open(current - 1);
        if (e.key === 'ArrowRight') open(current + 1);
    });
    // podrsaj levo/desno na telefonu
    let startX = null;
    $('box').addEventListener('touchstart', e => { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    $('box').addEventListener('touchend', e => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 60) open(current + (dx < 0 ? 1 : -1));
        startX = null;
    });

    header();
    render();
})();
