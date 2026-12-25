# Allenamenti

PWA statica (nessun build step) per registrare e seguire gli allenamenti di palestra all'aperto. Interfaccia in italiano, dati salvati localmente nel browser.

## Avvio locale

```bash
cd Allenamenti && python3 -m http.server 8766
```

Poi apri `http://localhost:8766`. Per installarla come app su iPhone serve HTTPS (es. GitHub Pages) oppure l'accesso via LAN (`http://192.168.1.141:8766` sulla stessa Wi-Fi).

## Funzioni

- **Allenamento**: data della seduta (con scorciatoie Oggi/Ieri), ripetizioni per ogni serie di ogni esercizio nell'ordine configurato. Quando tutte le serie hanno lo stesso valore, il campo si compatta automaticamente in `3 × 12`; modificando quel numero si aggiornano tutte le serie, oppure si può scomporre per inserire valori diversi (es. `10, 8, 7`). Numero di serie regolabile per singola seduta, pulsante **S** per segnare una esecuzione semplificata, note facoltative, copia dall'ultima seduta.
- **Guida tecnica**: pallino `i` accanto a ogni esercizio con illustrazione SVG in due fasi (partenza/arrivo), muscoli coinvolti, suggerimenti ed errori da evitare. Funziona offline.
- **Dashboard**: KPI generali, frequenza settimanale con obiettivo 3 volte a settimana e grafico delle ultime 8 settimane, media dei giorni tra le sedute, andamento delle ripetizioni per esercizio (variazione rispetto alla seduta precedente, grafico e miglior serie, badge «semplificato») e archivio completo di tutti i giorni con modifica/eliminazione.
- **Esercizi**: aggiunta, modifica, eliminazione e riordino (frecce ↑ ↓ o trascinamento). L'ordine e le modifiche si riflettono subito nelle altre sezioni. Gli esercizi eliminati restano visibili nello storico delle sedute già salvate.
- **Backup**: esportazione/importazione JSON nella sezione Esercizi.

## Dati storici importati

`historical-data.js` contiene **54 sedute datate** (5 marzo – 13 dicembre 2026) ricostruite dalle tabelle cartacee/fotografate. Vengono caricate alla prima apertura senza sovrascrivere sedute già presenti nella stessa data; gli esercizi storici extra (`Australian pull-up` e `Plank`, quest'ultimo misurato in secondi) seguono i 9 esercizi iniziali e sono anch'essi analizzati nella Dashboard.

Convenzioni adottate durante la trascrizione:

- `"` o cella vuota = ripete serie e ripetizioni della seduta precedente per lo stesso esercizio (propagazione cronologica anche tra fogli consecutivi; le righe con `...` nella data non hanno significato e sono saltate).
- `sempl`, `semp`, `smp`, `sm`, `s` = esecuzione **semplificata** (flag «S» e badge nei resoconti); la `s` nei plank indica invece secondi. `n`, `inv`, `iny`, `g` e `(norm)` sono annotazioni ignorate.
- `/`, `0`, `-`, `O`, `circa 0`, `O, dolor` = esercizio non eseguito (vale 0).
- `1x10,8,7`, `1x10,1x8,1x7`, `10,8,7` = tre serie da 10, 8 e 7 ripetizioni; `3x10` = tre serie da 10.
- `pushup stretti` e `diamond` sono unificati in *Diamond Push Up*; `dip ob!` aveva solo intestazione senza dati.

## Struttura

- `index.html`, `style.css`, `app.js` — app e stato (`localStorage`, chiave `allenamenti_app_v1`)
- `exercises-data.js` — 11 esercizi (9 iniziali + 2 storici), illustrazioni SVG e guide tecniche
- `historical-data.js` — dataset storico delle 54 sedute (`window.ALLENAMENTI_HISTORY`)
- `manifest.webmanifest`, `sw.js`, `icon-*.png`, `apple-touch-icon.png` — supporto PWA/offline

Dopo una modifica ai file dell'app, aggiornare `CACHE_NAME` in `sw.js` prima di distribuire l'aggiornamento, così le PWA già installate non restano sulla versione precedente.
