# novepercento — BOLLE · Story "FUORI ORA"

Storia Instagram animata per l'uscita del singolo **BOLLE** di **novepercento**.

| | |
|---|---|
| File | `out/novepercento_BOLLE_story_v3_IG.mp4` (pronto per Instagram) — v2 precedente: `out/novepercento_BOLLE_story_v2_IG.mp4` |
| Formato | 1080×1920 (9:16), 30 fps, 15 s, H.264 High ~22 Mbps, BT.709, traccia audio AAC muta |
| Poster | `out/novepercento_BOLLE_story_v2_poster.png` · variante BOLLE nero: `out/novepercento_BOLLE_story_v2_poster_nero.png` |
| Safe zone | contenuti tra ~330 px e ~1570 px dall'alto (barre UI di Instagram libere) |

## v4 — due alternative per BOLLE su telato scansionato
Stessa regia della v3, cambia solo il lettering di BOLLE; sfondo = telato da libro scansionato (trama, pieghe, graffi, usura), generato proceduralmente da `prep_paper.py`.
- **A · AMOR** (`--variant amor`): *Antonio* Bold stirato in verticale, rosso pieno stampato sopra la cover; le lettere si stirano dal basso ed escono richiudendosi verso l'alto. → `out/novepercento_BOLLE_story_v4_amor_IG.mp4`
- **B · Anora** (`--variant anora`): *Kaushan Script* inclinato e allungato, pennello secco rosso, dipinto a cavallo del bordo della cover e cancellato all'uscita. → `out/novepercento_BOLLE_story_v4_anora_IG.mp4`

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
