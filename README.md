# Allenamenti

PWA statica (nessun build step) per registrare e seguire gli allenamenti di palestra all'aperto. Interfaccia in italiano, dati salvati localmente nel browser.

## Avvio locale

```bash
cd Allenamenti && python3 -m http.server 8766
```

Poi apri `http://localhost:8766`. Per installarla come app su iPhone serve HTTPS (es. GitHub Pages) oppure l'accesso via LAN (`http://192.168.1.141:8766` sulla stessa Wi-Fi).

## Funzioni

- **Allenamento**: box con l'eventuale nota dell'allenamento precedente, poi data della seduta (Oggi/Ieri). Per ogni serie si sceglie il numero con un selettore a rotella verticale (0–50, stile sveglia iPhone). Se le serie sono uguali si compattano in `3 × 12` (toccando il valore si aggiornano tutte) e si possono scomporre per valori diversi. Per ogni esercizio: record personale (ripetizione massima) visibile accanto al nome, pulsante **S** per segnare l'esecuzione semplificata (se abilitato), pallino **i** per la guida.
- **Guida tecnica**: pallino `i` con illustrazione SVG in due fasi e/o foto personali, muscoli coinvolti, descrizione, suggerimenti ed errori da evitare. Modificabile dalla sezione Esercizi.
- **Dashboard**: KPI generali, frequenza settimanale con obiettivo 3 volte a settimana e grafico scorrevole di tutte le settimane registrate, media dei giorni tra le sedute, **unico grafico dei progressi** che riunisce tutti gli esercizi (linee colorate, selettore «Miglior serie / Totale seduta», pulsante **«Esercizi»** per includere/escludere esercizi dal grafico, legenda per isolare un esercizio, tooltip toccando il grafico, asse secondario in secondi per il Plank) e archivio completo di tutti i giorni.
  - **Scorrimento**: tutti i grafici si aprono sulle date più recenti (lato destro); scorrendo / facendo swipe verso destra si scoprono gradualmente i dati meno recenti.
- **Esercizi**: aggiunta, modifica (nome, serie, record, muscoli, descrizione, suggerimenti, errori, immagini dalla galleria/URL, mostra/nascondi record e tasto S), riordino tramite trascinamento, nascondi/mostra nell'allenamento e eliminazione (gli eliminati finiscono in una sezione in basso e restano nello storico/dashboard finché hanno dati).
  - **Immagini**: dalla galleria del telefono (o con link), con anteprima e pulsante × per rimuovere singole foto oppure l'illustrazione predefinita, e ripristino dell'illustrazione. Le foto vengono ridimensionate/compresse e salvate localmente (max 8 per esercizio, limite ~4 MB complessivi).
- **Backup**: esportazione/importazione JSON. I dati sono salvati solo localmente sul dispositivo (`localStorage`).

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
