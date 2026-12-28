# Testi spletne igre Lustik 2026

**Mapa je samo za testiranje, igra je ne potrebuje.** Rabi jo Claude, da po spremembi igre preveri, ali vse deluje.

- `node motor-test.js` - pravila in računalniški igralci: 20.000 iger in primerjava težavnosti.
- `bash pozeni.sh sim` - okoli 300 iger prek prave strani (2, 3 in 4 igralci, turneje, prekinitev); v izpisu mora biti `"stNapak":0`. Traja okoli 2 minuti.
- `bash pozeni.sh <cilj> n|r` - posnetek `t_<cilj>_<n|r>.png` (n = nov izgled, r = Retro); cilji so našteti v `mk.py`.

Testne `*.html`, `*.png` in mape `prof*` lahko kadarkoli pobrišeš.
