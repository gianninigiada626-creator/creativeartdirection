# novepercento — BOLLE · Story "FUORI ORA"

Storia Instagram animata per l'uscita del singolo **BOLLE** di **novepercento**.

| | |
|---|---|
| File | `out/novepercento_BOLLE_story_v3_IG.mp4` (pronto per Instagram) — v2 precedente: `out/novepercento_BOLLE_story_v2_IG.mp4` |
| Formato | 1080×1920 (9:16), 30 fps, 15 s, H.264 High ~22 Mbps, BT.709, traccia audio AAC muta |
| Poster | `out/novepercento_BOLLE_story_v2_poster.png` · variante BOLLE nero: `out/novepercento_BOLLE_story_v2_poster_nero.png` |
| Safe zone | contenuti tra ~330 px e ~1570 px dall'alto (barre UI di Instagram libere) |

## v6 — "fuori ora" sotto Bolle (nessun finale separato)
Come la v5, ma senza uscita: "fuori ora" (corsivo cromo) si scrive sotto "Bolle" con una luce morbida dietro; poi hold con deriva di camera, Bolle che "respira" e due tagli di luce (7.4 s, 11.4 s).
→ `out/novepercento_BOLLE_story_v6_bordeaux_IG.mp4`, `out/novepercento_BOLLE_story_v6_black_IG.mp4` (`--variant logo --bg <bordeaux|black> --fo below`).

## v5 — lettering ufficiali (novepercento + Bolle), bordeaux e nero
Usa i render ufficiali, scontornati da `prep_logos.py` (colore senza aloni, matte, rilievo dalla silhouette + pieghe dall'ombreggiatura, normali).
In scena sono piani a rilievo reale (displacement) con la luce originale come emissione e un clear-coat che fa scorrere riflessi veri.
- "Bolle" nasce dalla bolla di gomma del bambino sulla cover, si gonfia e vola al suo posto; all'uscita sale e va fuori fuoco.
- "novepercento" si scrive in 3D con punta d'inchiostro che si assottiglia.
- La cover esce dallo scoppio sfocata e va a fuoco (rack focus via mip bias). Finale "fuori ora" come la v3.
→ `out/novepercento_BOLLE_story_v5_bordeaux_IG.mp4` (`--variant logo --bg bordeaux`), `out/novepercento_BOLLE_story_v5_black_IG.mp4` (`--variant logo --bg black`).

## v4 — BOLLE stile AMOR
Stessa regia e sfondo bordeaux della v3; cambia solo BOLLE: *Antonio* Bold stirato in verticale, rosso pieno stampato sopra la cover. Le lettere si stirano dal basso ed escono richiudendosi verso l'alto. → `out/novepercento_BOLLE_story_v4_amor_IG.mp4` (`--variant amor`).
Restano nel codice, non usate: la variante a pennello (`--variant anora`) e lo sfondo telato (`--bg paper`, da `prep_paper.py`).

## v3 — finale in corsivo
Atto 1 come la v2 (bolla → cover → BOLLE → firma). A 6.75 s i palloncini di BOLLE vengono lasciati andare e salgono fuori campo, la cover sprofonda nel buio, la firma si ritira. Da 7.85 s **"fuori ora"** resta da solo: corsivo in cromo nero liquido, 3D vero (heightfield), si scrive mentre ruota verso la camera, su un occhio di bue rosso; due tagli di luce attraversano il cromo nel finale.

## Direzione v2 — cinematografica, pulita
- **BOLLE**: palloncini in stagnola in stile Miu Miu (segmenti gonfi schiacciati tra loro, pieghe, cucitura increspata), **bordeaux** lucido. Variante **nero**: `--variant black`.
- **novepercento**: firma in cromo nero liquido (base *Mr Dafoe*, OFL) che si scrive.
- **FUORI ORA**: cromo nero liquido a tratti organici disegnati a mano (riferimento Romy), che "colano" in sequenza. Nient'altro.
- Sfondo bordeaux scuro, nessuna particella. Solo la bolla iniziale che scoppia e diventa la cover.
- Camera: macro sulla bolla → carrellata indietro → deriva lenta; luce che scorre sulle superfici; motion blur reale (4 sotto-frame) nelle parti veloci; grana pellicola.

## Timeline
0.0 bolla → 1.05 scoppio, la cover nasce e ruota in posizione mentre la camera arretra → 2.45 BOLLE si gonfia → 3.25 firma → 3.95 FUORI ORA → hold con camera in deriva e riflessi in movimento.

## Rigenerare
```bash
npm install
pip install scipy scikit-image pillow
python3 prep_assets.py
node render.js --stills 2,6,10 --scale 0.5 [--variant black]
node render.js --video out/master.mp4 [--variant black]
```
Tutto il motion è in `src/main.js` (three.js); `render.js` renderizza frame per frame in Chromium headless e codifica con ffmpeg.
