# novepercento — BOLLE · Story "FUORI ORA"

Storia Instagram animata per l'uscita del singolo **BOLLE** di **novepercento**.

| | |
|---|---|
| File | `out/novepercento_BOLLE_story_IG.mp4` (43 MB, pronto per Instagram) |
| Formato | 1080×1920 (9:16), 30 fps, 15 s, H.264 High ~22 Mbps, BT.709, traccia audio AAC muta |
| Master | `out/novepercento_BOLLE_story_1080x1920.mp4` (~130 Mbps, non versionato: si rigenera con `render.js`) |
| Poster statico | `out/novepercento_BOLLE_story_poster.png` |
| Safe zone | contenuti tra 270 px e 1640 px dall'alto (barre UI di Instagram libere) |

## Lettering
- **BOLLE**: lettering gonfiabile costruito su misura a "salsicciotti" 3D (riferimento Miu Miu), in rosa gomma da masticare come le bolle della cover. Si gonfia lettera per lettera come una bolla di chewing-gum.
- **novepercento**: firma in inchiostro nero liquido e lucido (riferimento "l'Amore"), base font *Mr Dafoe* (OFL) con rilievo calcolato da distance field e scrittura progressiva.
- **FUORI ORA**: *Unbounded ExtraBold* (OFL) estruso in 3D, crema con spessore rosa. Riga di servizio in *Space Mono*.

## Timeline
0.0 bolla di sapone → 1.0 scoppio → cover che entra ruotando → 1.8 BOLLE si gonfia → 2.7 firma → 3.5 FUORI ORA → hold con camera in parallasse, bolle, caustiche d'acqua, riflesso sulla cover, onde sulle lettere a 8.3 s e 12.9 s.

## Rigenerare
```bash
npm install
pip install scipy scikit-image pillow
python3 prep_assets.py
node render.js --stills 2,6,10 --scale 0.5
node render.js --video out/novepercento_BOLLE_story_1080x1920.mp4
```
Tutto il motion è in `src/main.js` (three.js); `render.js` renderizza frame per frame in Chromium headless e codifica con ffmpeg.
