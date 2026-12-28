# Testi spletne igre Šnop'c 2026

**Mapa je samo za testiranje, igra je ne potrebuje.** Rabi jo Claude, da po spremembi igre preveri, ali vse deluje.

Skripte preberejo `../index.html` in naredijo testne kopije v tej mapi (Git Bash, nem Chrome brez okna).

- `python mk2.py t4.html && bash run2.sh t4.html` - simulacija okoli 1300 iger; izpis mora imeti `napake: {}` in `"visi":0`.
- `bash slike.sh` - posnetki `r_metn/metr/konecn/igran/adutn.png` (n = nov izgled, r = Retro).
- `python mk3.py s_X.html <cilj>` - stran, ki se ustavi pri cilju: met, met2, konec, igra, adut, kontra, talon, dva, turneja (pri turneji se test ustavi pri menjavi talona).
- `python lay.py rez l_rez.html` - primerja položaje elementov v obeh izgledih (najprej poženi `slike.sh`).
- `ikona_web.py` - kako je iz Android ikone nastala `snopc-2026.png/.ico` (enkratna, ne poganjaj znova: spreminja tudi html/css).

Testne `*.html`, `*.png` in mape `prof*` lahko kadarkoli pobrišeš.
