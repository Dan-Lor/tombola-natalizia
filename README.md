# Tombola di Natale

Cartellone della tombola per chi conduce: cartelle, premi, estrazione casuale con voce, sfondi di festa. Chi gioca può inquadrare un QR, o aprire un link ricevuto su WhatsApp, e avere le cartelle sul telefono. È una PWA statica: nessuna compilazione e nessun server applicativo; il collegamento con i telefoni passa da Supabase (piano gratuito). Senza rete il cartellone funziona lo stesso, con le cartelle di carta.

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
| `partecipa.html`, `partecipa.js`, `partecipa.css` | App del telefono |
| `telefoni.js` | Pannello QR, richieste e pubblicazione della partita |
| `rete.js`, `rete-config.js` | Collegamento con Supabase (indirizzo e chiave pubblicabile) |
| `dom.js` | Aiuti per la pagina |
| `librerie/` | `@supabase/supabase-js` 2.121.0 e `qrcode-generator` 2.0.4 (licenza MIT) |
| `supabase/` | Schema del database e prova su Postgres locale |

## Come si gioca

In cima alla preparazione si sceglie il modo, prima del primo numero. **Montepremi**: le cartelle si pagano e i premi sono quote dell'incasso. **Premi fissi**: le cartelle sono gratis (con un massimo a testa dal telefono) e ogni premio è un importo o un oggetto scelto da chi conduce.

**Euro finti**: ognuno riceve un budget virtuale quando entra, compra le cartelle dal telefono e le vincite si accreditano da sole; alla fine c'è la classifica della serata. I saldi stanno sul dispositivo di chi conduce.

Su un database già creato vanno applicati una volta, in ordine, `supabase/cambia-nome.sql`, `supabase/premi-fissi.sql` e `supabase/euro-finti.sql`.

## Supabase e la pausa

Il piano gratuito va in pausa dopo circa 7 giorni con poca attività. `.github/workflows/tieni-vivo.yml` scrive e legge il database quattro volte al giorno e fa un commit al mese, perché GitHub spegne le pianificazioni dopo 60 giorni senza attività. Nessuno dei due servizi garantisce il risultato: Supabase non pubblica una soglia e GitHub non precisa che il commit di un automatismo conti. Se lo script fallisce GitHub manda una email; Supabase avvisa circa una settimana prima della pausa; un progetto in pausa si riattiva entro un anno dal pannello Supabase con "Resume project".

**Il giorno prima della festa** apri il cartellone e tocca "Fai entrare con il telefono" per controllare.

## Cambiare la voce

Sostituire i file in `audio/`: `1.mp3` ... `90.mp3`, `ambo.mp3`, `terno.mp3`, `quaterna.mp3`, `quintina.mp3`, `tombola.mp3`, `tombolino.mp3`, `inizio.mp3`, `fine.mp3`. `0.mp3` serve solo per la ripetizione cifra per cifra. Poi aumentare `VERSIONE` in `sw.js`.

## Crediti

Voce generata con [elevenlabs.io](https://elevenlabs.io), piano gratuito: uso non commerciale e citazione obbligatoria. Caratteri Abril Fatface e Figtree (SIL Open Font License 1.1).

## Licenza

Il codice è distribuito con [licenza MIT](LICENSE). Restano fuori, con la propria licenza:

| Cosa | Licenza |
| --- | --- |
| `audio/` | Voce di elevenlabs.io, piano gratuito: solo uso non commerciale, con citazione (vedi `audio/LICENZA.txt`) |
| `fonts/` | SIL Open Font License 1.1 |
| `librerie/` | MIT, dei rispettivi autori (file `LICENZA-*.txt`) |
| `icone/apuliatech.png` | Logo ApuliaTech, tutti i diritti riservati |
