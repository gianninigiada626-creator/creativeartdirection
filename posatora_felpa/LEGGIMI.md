# POSATORA: file di stampa felpa

Felpa nera con cappuccio, stampa a 1 colore **bianco**. Grafiche uguali a quelle della maglia, versione con il filo spinato: logo davanti; 60131, foto nell'ovale e filo spinato dietro, senza frase.

| | Fronte | Retro |
|---|---|---|
| Contenuto | Logo POSATORA | 60131 + foto ovale + filo spinato |
| Dimensione stampa | 30,0 × 16,8 cm | 35,0 × 29,5 cm |
| Posizione | centrata, 9 cm sotto l'incrocio del cappuccio (sopra la tasca) | centrata, 12 cm sotto la cucitura del cappuccio |

## Cartelle

- `serigrafia/`: i file da mandare allo stampatore se si stampa in serigrafia.
  - `*_bianco.svg` / `*_bianco.pdf`: vettoriale master. Le forme sono **bianche su sfondo trasparente**, quindi su sfondo bianco sembrano vuote. In Illustrator il gruppo si chiama `INCHIOSTRO_BIANCO`.
  - `*_con-sfondo-NON-STAMPARE.pdf` / `.svg`: lo stesso vettoriale con uno sfondo nero, così la grafica si vede appena si apre il file. Lo sfondo è su un livello separato chiamato `SFONDO MAGLIA - NON STAMPARE` (nell'SVG è il gruppo `SFONDO_NON_STAMPARE`). Va nascosto o eliminato prima della stampa.
  - `*_positivo-pellicola.pdf`: le stesse forme in nero, pronte per la pellicola del telaio.
- `dtg/`: PNG a 300 dpi in misura reale, bianco su trasparente. Il nero della felpa non va stampato.
  - `POSATORA_felpa_retro_DTG_300dpi.png`: identico alla serigrafia (foto a grana).
  - `POSATORA_felpa_retro_DTG_300dpi_foto-sfumata.png`: foto a toni continui, più simile al mockup. È la scelta consigliata se si stampa in DTG.
- `presentazione/`: tavola tecnica A3 (PDF/PNG/SVG) con fronte e retro della felpa, e mockup in PNG.
- `anteprime/`: anteprime rapide delle grafiche su fondo nero.

## Note tecniche

- **Fronte ridotto a 30 cm** (sulla maglia è 35 cm): sulla felpa deve stare sopra la tasca a marsupio e sotto i lacci. Tra il logo e la tasca restano circa 5 cm. I lacci possono cadere sulla parte alta del logo.
- **Retro più in basso** (12 cm invece di 9 cm sotto il colletto), per lasciare spazio al cappuccio quando è abbassato.
- Misure riferite a una taglia L. Le grafiche sono vettoriali: si possono scalare senza perdita di qualità.
- Il tessuto della felpa (garzato o misto cotone/poliestere) va bene per la serigrafia. Per il DTG conviene chiedere allo stampatore se il tessuto è adatto.
- Testi convertiti in tracciati, quindi non servono font installati. Font usato per 60131: **New Rocker** (gratuito su Google Fonts).
- Filo spinato: vettorializzato dal disegno fornito. È bianco pieno con le linee interne nere, leggermente curvato per seguire l'ovale. Spessore minimo del bianco: circa 1,4 mm.
- Foto ovale in serigrafia: i mezzitoni sono resi con una grana stocastica di circa 0,5 mm, stampabile con bianco coprente.
- Logo POSATORA: ricalcato dalla grafica originale, ripulito e con le punte della "A" finale ricostruite.
