# Tombola di Natale

Cartellone della tombola per chi conduce: cartelle, premi, estrazione casuale con voce, sfondi di festa. È una PWA statica: nessuna compilazione e nessun server applicativo.

- Provare: `npx http-server .` e aprire `http://localhost:8080`
- Test delle regole: `node --test`
- Pubblicare: caricare questa cartella su un qualsiasi hosting statico in HTTPS

| File | Contenuto |
| --- | --- |
| `gioco.js` | Regole: premi, importi, estrazione. Non tocca la pagina, riusabile nella Fase 2 |
| `app.js` | Schermate e flusso |
| `sfondi.js` | Sfondi e particelle |
| `suoni.js`, `audio/` | Voce ed effetti |
| `sw.js`, `manifest.webmanifest` | Installazione e uso senza rete |

## Cambiare la voce

Sostituire i file in `audio/`: `1.mp3` ... `90.mp3`, `ambo.mp3`, `terno.mp3`, `quaterna.mp3`, `quintina.mp3`, `tombola.mp3`, `tombolino.mp3`, `inizio.mp3`, `fine.mp3`. `0.mp3` serve solo per la ripetizione cifra per cifra. Poi aumentare `VERSIONE` in `sw.js`.

## Crediti

Voce generata con [elevenlabs.io](https://elevenlabs.io), piano gratuito: uso non commerciale e citazione obbligatoria. Caratteri Abril Fatface e Figtree (SIL Open Font License 1.1).
